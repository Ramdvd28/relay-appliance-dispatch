"""Explicit private smoke test. No public sharing. Run with --private only."""

import os, sys, time, uuid

if __name__ != "__main__" or sys.argv[1:] != ["--private"]:
    raise SystemExit("Explicit --private required")
os.environ.update(
    LANGSMITH_TRACING="true",
    LANGSMITH_PROJECT="shramii-synthetic",
    MODEL=os.getenv("MODEL", "gemini-3.1-flash-lite"),
    RELAY_TRACE="1",
    RELAY_TEST="0",
)
from app import simulate, Call
import store
from fastapi import HTTPException
from langsmith import Client, traceable
from langchain_core.tracers.langchain import wait_for_all_tracers

client = Client()
list(client.list_projects(limit=1))
assert store.SCHEMA == "relay_trace"
store.seed(reset=True)


@traceable(name="Synthetic dispatch")
def run(visit, text):
    return simulate(
        Call(event=uuid.uuid4(), visit=visit, version=0, key="1", text=text)
    )


for visit, text in [
    (4, "The microwave will not turn on. I live next to Lotus Park. Come at 11 am."),
    (5, "डिशवॉशर से पानी लीक हो रहा है। घर शिव मंदिर के पास है। सुबह 11 बजे आइए।"),
    (6, "What is the inspection fee?"),
    (9999, "How much does a repair cost?"),
]:
    rid = uuid.uuid4()
    try:
        result = run(visit, text, langsmith_extra={"run_id": rid, "client": client})
        print(
            visit,
            result.get("source"),
            result.get("details"),
            result["status"],
            result.get("citation"),
        )
    except HTTPException as ex:
        if ex.status_code != 404 or visit != 9999:
            raise
    wait_for_all_tracers()
    client.flush()
    for i in range(12):
        try:
            record = client.read_run(rid)
            if record.end_time:
                break
        except Exception:
            if i == 11:
                raise
        time.sleep(2)
    assert bool(record.error) == (visit == 9999) and record.end_time
    print(record.status, record.url)
    if visit in (4, 5):
        assert (
            result["source"] == os.environ["MODEL"] and result["status"] == "Confirmed"
        )
        assert result["details"]["slot"] == 11
    if visit == 6:
        assert result.get("citation") == "P1"
