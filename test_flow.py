import os

os.environ.update(
    RELAY_TEST="1",
    MODEL="offline",
    LANGSMITH_TRACING="false",
    LANGCHAIN_TRACING_V2="false",
)
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4
import pytest
from fastapi.testclient import TestClient
import store
import agents
from app import app

api = TestClient(app)


@pytest.fixture(autouse=True)
def reset():
    assert store.SCHEMA == "relay_test"
    store.seed(True)


def event(key="1", text="", visit=1, version=0):
    return dict(event=str(uuid4()), visit=visit, version=version, key=key, text=text)


def send(data):
    res = api.post("/api/call", json=data)
    assert res.status_code == 200, res.text
    return res.json()


def board():
    return api.get("/api/board").json()["visits"]


def slots():
    return [(v["id"], v["technician"], v["slot"]) for v in board() if v["slot"]]


@pytest.mark.parametrize(
    "key,text,status,reason",
    [
        ("7", "", "Invalid key", "Invalid key"),
        ("none", "", "No answer", "No answer"),
        ("1", "Actually I will not be home", "Review", "unavailable"),
        ("3", "come sometime after lunch maybe", "Review", "Unclear"),
        ("3", "Fridge leaks, Metro gate, 11:00", "Conflict", "full"),
        ("1", "burning smell", "Urgent", "Stop using"),
        ("1", "How much does repair cost?", "Review", "No supported"),
        ("1", "Do not call me again", "Opted out", "suppressed"),
    ],
)
def test_eight(key, text, status, reason):
    before = slots()
    e = event(key, text)
    result = send(e)
    human = key in ("1", "3")
    assert result["status"] == status and reason in result["reason"]
    assert result["path"] == (
        ["Calling", "Detail", "Decision", "Human"] if human else ["Calling", "Decision"]
    )
    assert result["human"] == human and result["synced"]
    assert slots() == before
    v = board()[0]
    assert v["human"] == human and v["opted_out"] == (status == "Opted out")
    with store.connect() as c:
        row = c.execute("select * from call_responses").fetchone()
        assert row["dtmf"] == key and row["request"] == e and row["delivered"]
        assert store.logs.find_one({"_id": e["event"]}, {"_id": 0}) == row["result"]
    if status == "Opted out":
        assert send(event("2", version=1))["status"] == "Blocked"
    if "cost" in text:
        assert "don’t know" in result["answer"] and not result.get("citation")
    if status == "Urgent":
        assert not result.get("answer")
    print(status, result["reason"])


def test_cancel_retry():
    e = event("2")
    with ThreadPoolExecutor(4) as pool:
        results = list(pool.map(send, [e] * 4))
    assert all(x == results[0] for x in results)
    assert (
        len(slots()) == 10
        and (12, 1, 9) in slots()
        and board()[10]["status"] == "Waiting"
    )
    assert store.logs.count_documents({}) == 1
    assert api.post("/api/call", json=e | {"key": "3"}).status_code == 409
    assert send(event("2"))["status"] == "Blocked"


def test_race():
    with ThreadPoolExecutor(3) as pool:
        results = list(
            pool.map(send, [event("3", "Leak, Gate, 16:00", i) for i in (1, 2, 3)])
        )
    assert sorted(r["status"] for r in results) == [
        "Conflict",
        "Rescheduled",
        "Rescheduled",
    ]
    assert len({r[1:] for r in slots()}) == len(slots()) == 12


def test_hindi():
    assert send(event())["status"] == "Details needed"
    r = send(event("1", "पानी लीक, मंदिर के पास, सुबह 9 बजे", version=1))
    assert r["status"] == "Confirmed" and r["details"]["landmark"] == "मंदिर के पास"


def test_known():
    r = send(event("1", "Inspection fee?"))
    assert r["citation"] == "P1" and "299" in r["answer"]


def test_faq_provider_unavailable(monkeypatch):
    def unavailable():
        raise TimeoutError

    monkeypatch.setattr(agents, "MODEL", "unavailable")
    monkeypatch.setattr(agents, "provider", unavailable)
    r = send(event("1", "What is the inspection fee?"))
    assert r["source"] == "FAQ extract" and r["answer"] == agents.FAQ[0]["answer"]
    assert send(event("1", "Inspection fee and warranty?", 2))["human"]


@pytest.mark.parametrize(
    "text", ["Burning smell, stop calling", "जलने की गंध है, फोन मत करना"]
)
def test_mixed(text):
    before = slots()
    result = send(event("2", text))
    assert result["human"] and result["status"] == "Urgent"
    assert "suppressed" in result["reason"] and board()[0]["opted_out"]
    assert before == slots()
    assert store.logs.find_one({"status": "Urgent", "human": True})


def test_failure(monkeypatch):
    def fail(t):
        raise TimeoutError

    monkeypatch.setattr(agents, "extract", fail)
    assert send(event("1", "Leak, Gate, 09:00"))["human"]


def test_recovery(monkeypatch):
    with monkeypatch.context() as m:

        def fail(*a, **k):
            raise store.PyMongoError()

        m.setattr(type(store.logs), "replace_one", fail)
        assert not send(event("7"))["synced"]
    assert store.flush() and store.logs.count_documents({}) == 1


def test_rollover(monkeypatch):
    import app as service
    from datetime import timedelta

    monkeypatch.setattr(
        service, "tomorrow", lambda: store.tomorrow() + timedelta(days=1)
    )
    before = slots()
    assert send(event("2"))["status"] == "Blocked"
    assert before == slots()
    assert store.logs.find_one({"status": "Blocked", "request.key": "2"})
    assert board()[0]["version"] == 0


@pytest.mark.parametrize("text", ["Actually please keep my booking", "बुकिंग रद्द मत करो"])
def test_cancel_contradiction(text):
    before = board()
    r = send(event("2", text))
    assert r["status"] == "Review" and r["path"][-1] == "Human"
    assert board()[0]["slot"] == before[0]["slot"]
    assert board()[1:] == before[1:]
    assert store.logs.find_one({"request.text": text, "human": True})


@pytest.mark.parametrize(
    "text",
    [
        "What is the inspection fee and how much is the repair?",
        "Inspection fee? Also, is it under warranty?",
        "Does the warranty cover the inspection fee?",
        "जांच शुल्क कितना है और वारंटी है?",
    ],
)
def test_partial_faq(text):
    before = slots()
    r = send(event("1", text))
    assert r["human"] and "don’t know" in r["answer"] and "citation" not in r
    assert slots() == before


@pytest.mark.parametrize(
    ("text", "status"),
    [
        ("No burning smell.", "Review"),
        ("जलने की गंध नहीं है।", "Review"),
        ("No burning smell but I can see sparks", "Urgent"),
    ],
)
def test_hazard_denial(text, status):
    before = slots()
    r = send(event("1", text))
    assert r["human"] and r["status"] == status
    assert slots() == before


def test_training_examples():
    import json

    lines = (store.ROOT / "examples.jsonl").read_text(encoding="utf8").splitlines()
    assert len(lines) == 10
    for line in lines:
        example = json.loads(line)
        assert example["reply"]
        agents.Details.model_validate(example["details"])
