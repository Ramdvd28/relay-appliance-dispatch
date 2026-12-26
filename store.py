import os
from pathlib import Path
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from dotenv import load_dotenv
import psycopg
from psycopg.rows import dict_row
from pymongo import MongoClient
from pymongo.errors import PyMongoError

ROOT = Path(__file__).parent
load_dotenv(ROOT / ".env")
TEST = os.getenv("RELAY_TEST") == "1"
SCHEMA = (
    "relay_test"
    if TEST
    else ("relay_trace" if os.getenv("RELAY_TRACE") == "1" else "relay_demo")
)
URL = os.getenv("DATABASE_URL", "postgresql://relay:relay@127.0.0.1:55432/relay")
client = MongoClient(
    os.getenv("MONGO_URL", "mongodb://127.0.0.1:57017"),
    serverSelectionTimeoutMS=1500,
    socketTimeoutMS=3000,
)
logs = client[SCHEMA].calls


def tomorrow():
    return datetime.now(ZoneInfo("Asia/Kolkata")).date() + timedelta(days=1)


def connect():
    return psycopg.connect(
        URL, options=f"-c search_path={SCHEMA}", row_factory=dict_row, connect_timeout=4
    )


def seed(reset=False):
    with connect() as c:
        c.execute(f"create schema if not exists {SCHEMA}")
        c.execute((ROOT / "001.sql").read_text())
        if reset:
            c.execute(
                "truncate schedule,waiting_list,call_responses,visits,customers,technicians"
            )
            logs.delete_many({})
        if c.execute("select 1 from visits").fetchone():
            return
        for i, name in enumerate(["Aman Rai", "Sara Khan", "Dev Paul"], 1):
            c.execute("insert into technicians values(%s,%s)", (i, name))
        day = tomorrow()
        for i, name in enumerate(
            "Meera Shah|Vikram Rao|Tara Sen|Kabir Das|Nisha Jain|Arjun Roy|Dia Singh|Ravi Dev|Anita Lal|Kiran Joshi|Maya Bose|Neil Soni|Priya Rao|Rohan Nair".split(
                "|"
            )
        ):
            n = i + 1
            c.execute("insert into customers(id,name) values(%s,%s)", (n, name))
            c.execute(
                "insert into visits(id,customer,appliance,area,status,reason) values(%s,%s,%s,%s,%s,%s)",
                (
                    n,
                    n,
                    ["Washer", "Fridge", "Air conditioner", "Microwave", "Dishwasher"][
                        i % 5
                    ],
                    [
                        "Indiranagar",
                        "Koramangala",
                        "Domlur",
                        "Jayanagar",
                        "Ulsoor",
                        "Richmond Town",
                        "HSR Layout",
                    ][i % 7],
                    "Booked" if i < 10 else "Waiting",
                    "Original booking" if i < 10 else "Waiting for an opening",
                ),
            )
            if i < 10:
                c.execute(
                    "insert into schedule values(%s,%s,%s,%s)",
                    (n, i % 3 + 1, day, [9, 11, 14, 16][i // 3]),
                )
            else:
                c.execute(
                    "insert into waiting_list values(%s,%s,%s)",
                    (n, n - 10, n in (12, 13)),
                )


def flush():
    # PostgreSQL outbox tolerates Mongo outages and replay after a partial write.
    try:
        with connect() as c:
            for row in c.execute(
                "select event,result from call_responses where not delivered order by received limit 100 for update skip locked"
            ).fetchall():
                logs.replace_one({"_id": str(row["event"])}, row["result"], upsert=True)
                c.execute(
                    "update call_responses set delivered=true where event=%s",
                    (row["event"],),
                )
        return True
    except PyMongoError:
        return False


if __name__ == "__main__":
    import sys

    seed("--reset-demo" in sys.argv)
    print("Seeded", SCHEMA)
