# Relay | Appliance dispatch

A local take-home simulation for ten reservations, three technicians and four standby customers. Every name, area pairing, price and event is synthetic. No dialer, real booking, messaging or paid integration. Use synthetic text only. AI assistance from OpenAI Codex covered implementation, tests, UI, setup and documentation. The candidate must review the work and present it in their own words.

[Results](RESULTS.md) · [Integration design](INTEGRATION.md) · [Demo & review](REHEARSAL.md) · [Training rows](examples.jsonl)

## Start locally

Python 3.11, Docker Compose v2 and free local ports 55432, 57017 and 8176. From the repository in PowerShell:

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env -NoClobber
docker compose up -d --wait
python store.py
python -m uvicorn app:app --host 127.0.0.1 --port 8176
```

On Unix use `source .venv/bin/activate` and `cp -n .env.example .env`. Visit [Relay](http://127.0.0.1:8176/) and [API docs](http://127.0.0.1:8176/docs). Alternatively use dedicated native PostgreSQL and MongoDB instances via DATABASE_URL and MONGO_URL. PostgreSQL needs a database and a role allowed to create schemas. Compose credentials are disposable local defaults. Keep the unauthenticated demo bound to loopback.

**Tomorrow changes at midnight IST.** The idempotent seed preserves existing records. For a fresh rehearsal or a stale date, stop writes and run `python store.py --reset-demo`, then refresh. This clears synthetic demo history and recreates the ten visits for tomorrow. Never point this at shared application stores. Tests reset only relay_test. Private trace replay resets only relay_trace.

## Operate the simulator

Pick a visit. Enter a DTMF key or select No answer, then run. For 1 or 3 you can send an empty reply to see the follow-up, then submit details. Offline mode accepts a comma-separated **problem, landmark, time**, for example `Washer leaking, Gate 4, 09:00` or `पानी लीक, मंदिर के पास, सुबह 9 बजे`. It also recognizes selected free-text risks and questions. Unknown or incomplete detail goes to review. Enter 7 in the key field to test invalid input.

The day has four two-hour windows starting 09, 11, 14 and 16 IST. A pending or held visit consumes capacity. Check the human inbox before dispatch. A dispatcher must resolve holds outside this demo. The first eligible standby is #12 because #11 lacks mock approval. Approved standby customers accept any released window. Existing empty windows are left open. All technicians are assumed interchangeable, with travel included in a window.

## Flow and data ownership

```mermaid
flowchart LR
  A[Calling] -->|1 or 3 or safety signal| B[Detail]
  A -->|2 or invalid or timeout| C[Decision]
  B -->|question| R[FAQ retrieval and evidence check]
  R --> C
  B -->|typed details| C
  C --> D[Reserve under SQL lock]
  D -->|unclear or unsafe or full| H[Human queue]
  D -->|clear| F[Finish]
  H --> E[Commit event and schedule]
  F --> E
  E --> M[Upsert Mongo audit by event ID]
```

* [agents.py](agents.py) compiles a LangGraph StateGraph per request so its reserve node uses the request's transaction. State carries the input, route, details, citation and outcome. Deterministic danger and suppression checks precede model calls. Urgent cases get a generic stop-use message and professional referral. An opt-out suppresses future calls without cancelling the visit.
* [faq.json](faq.json) is the entire synthetic corpus. A LangChain runnable retrieves topic matches. Live mode asks Gemini to quote a supported answer via a typed schema. Only an exact source match may pass. Offline mode returns a single matching extract directly. If live quoting fails or changes the answer, a unique full-question match returns that same approved extract and labels it FAQ extract. Missing, conflicting or unverified evidence produces an explicit unknown and human review. Topic rules are deliberately narrow and cannot resolve arbitrary paraphrases or mixed requests reliably.
* [app.py](app.py) serializes writes with one transaction-scoped advisory lock for this small board. Reads happen again after acquiring it. UUID replay returns the stored result. Changed payloads using that UUID yield 409. Stale ordinary events are logged as blocked. Safety signals take precedence. A race can duplicate extraction work but cannot commit a second assignment. The schedule's visit primary key and unique technician/day/slot constraint independently enforce exclusivity. Failed moves preserve the original slot.
* [001.sql](001.sql) and [store.py](store.py) keep relational invariants, consent, versions and the response outbox in PostgreSQL. MongoDB holds flexible per-event transcripts, extracted JSON, route and reason. A post-commit sync replaces by UUID and retries undelivered rows on calls or refresh. The SQL event copy supports replay during outages. There is no cross-store atomicity. Board history comes from SQL. In production use a background worker, pagination and narrower locks.

## Optional live mode

Set MODEL=gemini-3.1-flash-lite and GOOGLE_API_KEY in the ignored .env using a dedicated [AI Studio](https://aistudio.google.com/api-keys) free-tier project. Restart. Hindi and English natural replies are sent to Gemini. Missing credentials or extraction errors route to review. A fresh clone defaults to offline rules.

For optional [LangSmith](https://smith.langchain.com) use a workspace personal API key, LANGSMITH_API_KEY, LANGSMITH_PROJECT=shramii-synthetic and the workspace endpoint. AWS US uses https://aws.api.smith.langchain.com. Set LANGSMITH_WORKSPACE_ID for a multi-workspace key if needed. Only enable LANGSMITH_TRACING=true for synthetic sessions. Tracing sends inputs and outputs to the private project. Never record the settings file on screen.

`python -X utf8 trace_demo.py --private` explicitly enables tracing for four fixed synthetic examples and uses Gemini 3.1 Flash-Lite by default. It checks the saved run status through LangSmith. It intentionally exercises a 404. Private URLs require workspace access. Review content and approve external sharing separately.

## Verify

```powershell
python -X utf8 -m pytest -vs
python -X utf8 evidence.py
```

The first command runs real database integration tests with deterministic extraction. The second reads the demo tables, executes [schedule.sql](schedule.sql) and queries MongoDB. For optional browser checks run the server with a fresh seed, install Node 22 and Chrome, then run `npm install --no-save --package-lock=false playwright-core@1.66.1` and `node smoke.cjs`. The smoke test writes four synthetic responses and captures three PNGs. CI starts both Compose services for pytest.

Interface references include [Jobber scheduling](https://www.getjobber.com/features/scheduling/), [dispatch](https://www.getjobber.com/features/service-dispatch-software/), [dashboard](https://www.getjobber.com/features/dashboard/) and [Linear triage](https://linear.app/changelog/2021-06-29-linear-release-and-issue-triage). Relay uses original HTML, CSS, SVG and JavaScript with no frontend build step.

### Conservative input handling

Key 2 with an empty reply cancels. Any accompanying text holds the slot for human verification, with explicit danger or opt-out taking priority. A standalone “No burning smell” goes to clarification. Longer statements containing danger words may still trigger urgent review. This deliberately favors caution and can produce false positives. Offline retrieval recognizes a small set of complete English and Hindi fee and hours questions. Unsupported clauses, warranty requests and mixed questions cause refusal even if a phrase matches. No general semantic search is implied.

### Schedule workspace

The schedule uses a separate color for each technician and a dark fill for the selected visit. Select a visit to see the call simulator. On smaller screens use Back or Escape to return. Press / or select the search icon to find a visit. Waiting list and Human review have their own filters. The 13:00–14:00 gap is shown as a break. Visual references included [Pinterest calendar layouts](https://in.pinterest.com/search/pins/?q=calendar%20schedule%20dashboard%20ui). The street scene and icons are original SVGs. DM Sans is bundled with its [license](web/DM-Sans-LICENSE.txt).
