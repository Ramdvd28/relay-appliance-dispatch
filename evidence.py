"""Read the demo stores directly without the web API."""

from store import ROOT, connect, logs
from pprint import pprint

with connect() as db:
    for row in db.execute(
        "select table_name,string_agg(column_name, ', ' order by ordinal_position) as fields from information_schema.columns where table_schema='relay_demo' group by 1"
    ):
        print(row["table_name"], row["fields"])
    sql = (ROOT / "schedule.sql").read_text()
    print(sql)
    for row in db.execute(sql):
        print(*row.values(), sep=" | ")
print("db.calls.findOne()")
pprint(logs.find_one(sort=[("_id", 1)]))
print("db.calls.find({human:true},{status:1,reason:1})")
for doc in logs.find({"human": True}, {"status": 1, "reason": 1}):
    print(doc)
