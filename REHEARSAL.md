# Three-minute walkthrough

Before recording, review the code and results yourself. Use OBS or Loom with a single window or clean desktop. Hide credentials, unrelated tabs and notifications. On a new day reset the synthetic seed as documented. Run pytest in advance. Open the board, 001.sql, schedule.sql, a terminal and both verified private runs. Use your own voice and explain what AI assisted with.

| Clock | Action |
|---|---|
| 0:00–0:20 | Show ten reserved windows, three technicians and four standby entries. Point out the two open windows and explain the simulation boundary. |
| 0:20–0:55 | Visit 1, key 1. In live mode say through text “My washer leaks. I live near Lotus Park. Come at 9 am.” Offline use “Washer leaks, Lotus Park, 09:00”. Expand history. Show Calling → Detail → Decision, extracted JSON and source. |
| 0:55–1:20 | Visit 2, key 2. Show #12 filling its window and explain why #11 is skipped. Visit 3, key 1, “Burning smell”. Show the generic safety response and the human hold. |
| 1:20–1:42 | Visit 4, ask “Inspection fee?” and point to P1. Then ask “How much will the repair cost?” Show refusal and the review reason. |
| 1:42–2:18 | Open 001.sql at the unique constraint. Show schedule.sql. Run python -X utf8 evidence.py. Show technician order, retained holds, a Mongo document and human cases. |
| 2:18–2:45 | Show the eight named pytest rows and race test. Open both trace tabs and distinguish an exception from a business handoff. |
| 2:45–3:00 | Show the webhook design, name one limitation and disclose AI assistance. Stop before three minutes. |

## Review practice

1. Trace an event from FastAPI to MongoDB. Which write is authoritative and when is it committed?
2. If two calls race for one slot, which lock, version and database constraint defend separate invariants?
3. Why might simultaneous retries incur two model calls but only one booking?
4. Explain the difference between holding capacity, confirming dispatch and cancelling. What happens when the customer changes their mind?
5. Why can an opt-out override a stale version? How does danger coexist with suppression?
6. Show one exact Hindi extraction, one ambiguity and a model failure. Why is a Pydantic schema insufficient to prove truth?
7. Explain the FAQ retrieval threshold, source quote check and why a repair quote cannot be inferred from inspection fees.
8. What happens if Mongo is down after SQL commit? What if the process crashes after Mongo upsert?
9. Why is a human handoff a successful graph run? What made the missing-visit trace fail?
10. What would you add for production? Consider authenticated webhooks, signed replay protection, travel time, credentials, redaction, queue ownership and date rollover.

Rehearse answering with code open. Describe only work you actually reviewed and ran. Do not claim independent authorship.
