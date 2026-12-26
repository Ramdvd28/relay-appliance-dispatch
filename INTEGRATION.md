# Relay | Integration design

**Scope**  The local app only simulates text and keypad input. The provider adapter, authentication and delivery workers below describe a future integration. All times use Asia/Kolkata.

```text
Dispatch console ── GET /api/board ─────────────┐
                 └ POST /api/call ────────────┤
                                              ▼
Provider → signed response webhook → inbox → Calling → Detail → Decision
                                    retry       └── skip ───────┘  │
                                            human queue ← reserve ┘
                                                              │
                                        PostgreSQL commit + outbox
                                                              ↓
                                                 MongoDB calls._id
```

**Contract**  A dispatch operator authenticates with a role scoped to a branch. Check contact consent at enqueue and again before dialing. A provider callback would POST /webhooks/responses with provider event ID, visit ID, expected version, digit or timeout, language and synthetic reply. Validate signature, timestamp and replay window against the raw request. Reject invalid signatures with 401. Map provider IDs to stable UUIDs. Acknowledge with 202 only after durable inbox insert. A worker calls the same policy as the simulator. Duplicate payloads replay the prior outcome. Changed payloads on the same ID return 409. Store invalid digits and noanswer as events.

**Records**  PostgreSQL customers → visits → schedule ← technicians. waiting_list links visits to priority and authorization. call_responses holds request, result and delivery flag. Lock, check version and day, update schedule and write event together. The unique technician/day/slot constraint is the final guard. Never fill without internal standby approval. MongoDB calls stores the transcript, extracted fields, route, citation and decision by event ID.

**Recovery**  Roll back SQL failures and retry the same event with bounded exponential backoff and jitter. Alert operations on dead letters. Upsert pending Mongo documents by event ID after commit. Reconcile unsynced IDs periodically. Do not redial after uncertain delivery. Suppress opt-outs even when stale. Route unclear details, danger, unsupported quotes, capacity conflicts and extraction failures to an operator. Hold the original slot until resolved. Only an authorized dispatcher should close a hold with an audited version check. Redact identifiers before tracing and expire raw transcripts per retention policy.
