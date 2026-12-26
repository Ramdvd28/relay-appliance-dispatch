from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from psycopg.types.json import Jsonb
from agents import Call, build, outcome, MODEL, suppress
from store import connect, flush, tomorrow, ROOT

app = FastAPI(title="Relay • synthetic simulation")


def backfill(c, old):
    w = c.execute("""select w.visit from waiting_list w join visits v on v.id=w.visit
 join customers u on u.id=v.customer where authorized and not opted_out
 order by priority limit 1 for update""").fetchone()
    if not w:
        return " No authorized replacement."
    n = w["visit"]
    c.execute("delete from waiting_list where visit=%s", (n,))
    c.execute(
        "insert into schedule values(%s,%s,%s,%s)",
        (n, old["technician"], old["day"], old["slot"]),
    )
    c.execute(
        "update visits set status='Filled',version=version+1,reason='First authorized standby for released window.' where id=%s",
        (n,),
    )
    return f" Authorized standby #{n} assigned."


def reserve(c, r, s):
    # All writers for this tiny board serialize after extraction, then recheck versions.
    v = c.execute(
        """select v.*,u.opted_out,s.day,s.technician,s.slot from visits v
 join customers u on v.customer=u.id left join schedule s on s.visit=v.id
 where v.id=%s for update of v,u""",
        (r.visit,),
    ).fetchone()
    if not v:
        raise HTTPException(404, "Unknown visit")
    status = s["status"]
    if status == "Opted out" or suppress(r.text):
        c.execute("update customers set opted_out=true where id=%s", (v["customer"],))
    elif v["opted_out"]:
        return outcome("Blocked", "Contact suppressed. No change.")
    elif status != "Urgent":
        if v["version"] != r.version or v["day"] != tomorrow() or v["human"]:
            return outcome("Blocked", "Stale, unavailable or held visit. No change.")
        if status in ("Invalid key", "No answer"):
            return {}
    result = outcome(status, s["reason"], s["human"])
    if status == "Urgent" and suppress(r.text):
        result["reason"] += " Future calls suppressed."
    if status == "Cancelled":
        c.execute("delete from schedule where visit=%s", (r.visit,))
        result["reason"] += backfill(c, v)
    if status == "Confirmed":
        slot = s["details"]["slot"]
        if slot == v["slot"]:
            if r.key == "3":
                result = outcome(
                    "Review",
                    "Requested time matches current visit. Clarify change.",
                    True,
                )
            else:
                result = outcome("Confirmed", "Confirmed for the original window.")
        else:
            tech = c.execute(
                """select id from technicians where not exists
    (select 1 from schedule where day=%s and slot=%s and technician=technicians.id)
    order by (id=%s) desc,id limit 1""",
                (v["day"], slot, v["technician"]),
            ).fetchone()
            if not tech:
                result = outcome(
                    "Conflict", f"{slot:02}:00 is full. Original window held.", True
                )
            else:
                c.execute(
                    "update schedule set slot=%s,technician=%s where visit=%s",
                    (slot, tech["id"], r.visit),
                )
                result = outcome(
                    "Rescheduled", f"Moved to {slot:02}:00." + backfill(c, v)
                )
    c.execute(
        "update visits set status=%s,reason=%s,human=%s,version=version+1 where id=%s",
        (result["status"], result["reason"], result["human"], r.visit),
    )
    return result


class Replay(Exception):
    pass


def prior(c, r, data):
    row = c.execute(
        "select request,result from call_responses where event=%s", (r.event,)
    ).fetchone()
    if row:
        if row["request"] != data:
            raise HTTPException(409, "Event ID already used for different input")
        return row["result"]


@app.post("/api/call")
def simulate(r: Call):
    data = r.model_dump(mode="json")
    with connect() as c:

        def commit(s):
            c.execute("select pg_advisory_xact_lock(418119)")
            if prior(c, r, data):
                raise Replay()
            return reserve(c, r, s)

        result = prior(c, r, data)
        if not result:
            try:
                result = build(commit).invoke(
                    {"request": data}, config={"run_name": "Relay simulation"}
                )
                result["transcript"] = [
                    "Agent: Press 1 to confirm tomorrow’s visit, 2 to cancel, 3 to reschedule.",
                    f"Customer: {r.key}",
                ]
                if r.key in ("1", "3"):
                    result["transcript"].append(
                        "Agent: What is the problem, nearby landmark and preferred slot?"
                    )
                if r.text:
                    result["transcript"].append(f"Customer: {r.text}")
                result["transcript"].append(
                    "Agent: " + result.get("answer", result["reason"])
                )
                c.execute(
                    "insert into call_responses(event,visit,dtmf,request,result) values(%s,%s,%s,%s,%s)",
                    (r.event, r.visit, r.key, Jsonb(data), Jsonb(result)),
                )
            except Replay:
                result = prior(c, r, data)
    return result | {"synced": flush()}


@app.get("/api/board")
def board():
    synced = flush()
    with connect() as c:
        c.execute("set transaction isolation level repeatable read")

        def rows(q):
            return c.execute(q).fetchall()

        return dict(
            day=tomorrow(),
            model=MODEL,
            synced=synced,
            technicians=rows("select * from technicians order by id"),
            visits=rows("""select v.*,u.name,u.opted_out,s.day,s.technician,s.slot,w.authorized,w.priority
    from visits v join customers u on u.id=v.customer left join schedule s on v.id=s.visit
    left join waiting_list w on v.id=w.visit order by v.id"""),
            calls=[
                r["result"]
                for r in rows(
                    "select result from call_responses order by received desc"
                )
            ],
        )


app.mount("/", StaticFiles(directory=ROOT / "web", html=True))
