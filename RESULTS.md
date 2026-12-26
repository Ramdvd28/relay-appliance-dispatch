# Evaluation | 26 December 2026

**28 passed in 42.82 seconds.** [Local pytest output](tests.log.txt) · [Clean archive verification](REPRODUCIBILITY.md). Windows, Python 3.11, native PostgreSQL 18 and MongoDB 8.0.12. FastAPI TestClient invoked the real graph and both stores. Extraction was deterministic for this suite. Docker and hosted CI were not run here.

Every row below was tested on a fresh seed for visit 1. The tests compared the saved SQL request and Mongo document with the event, checked delivery, route, reason and contact suppression, then compared the entire assignment list before and after. All ten reservations remained in place. Review holds are excluded from dispatch clearance.

| Customer input | Actual result | Route and reason |
|---|---|---|
| 7 | Invalid key | Calling → Decision. Retry 1/2/3. |
| No answer | No answer | Calling → Decision. Keep original booking. |
| 1 then actually I will not be home | Review | Calling → Detail → Decision → Human. Contradiction. |
| 3 then come sometime after lunch maybe | Review | Same human path. No exact window. |
| 3 then Fridge leaks, Metro gate, 11:00 | Conflict | Same human path. All three technicians occupied. |
| 1 then burning smell | Urgent | Same human path. Stop use and seek professional assistance. |
| 1 then how much does repair cost? | Review | Same human path. Explicit unknown, no invented quote. |
| 1 then do not call me again | Opted out | Same human path. Suppression persisted and later cancellation attempt blocked. |

Other checks covered four concurrent copies of a cancellation, changed-payload replay, stale writes, authorized standby selection, three moves racing for two slots, Hindi follow-up, a supported fee, two combined danger/suppression cases, provider failure, outbox recovery, rollover and JSONL validation. The race yielded two moves and one conflict, with 12 distinct technician/window pairs after refill.

Additional checks covered English and Hindi cancellation contradictions, four unsupported mixed FAQ queries, three hazard denial cases and a provider timeout on a supported FAQ. Both the original slot and standby queue were retained on contradictory key 2 input. A separate rollover test verified stale writes were blocked and audited.

## Private live evidence

These traces predate the additional safeguards documented above. These LangSmith run statuses were read back via the API. Private URLs are kept outside this repository. To verify independently, configure a dedicated account as described in README.md and run python -X utf8 trace_demo.py --private. Inspect the printed runs in your workspace. The replay script uses a dedicated synthetic schema. Confirmed runs below used the graph service directly. The integration suite separately covers the HTTP boundary.

* **Successful English confirmation** — Gemini 3.1 Flash-Lite extracted “microwave will not turn on”, Lotus Park and 11 from complete sentences.
* **Successful Hindi confirmation** — “डिशवॉशर से पानी लीक हो रहा है”, “शिव मंदिर के पास”, 11. Both confirmed their original windows.
* **Grounded answer** — inspection fee retrieved P1. Live generation passed the exact quote check. The visit still needed details.
* **Failed run** — deliberately supplied nonexistent visit 9999. The real reserve node raised HTTP 404. No schedule change or orphan event was committed. A valid unknown-price case instead commits a human handoff.

Initial model discovery listed Gemini 2.5 Flash but generation returned 404. Extraction safely fell back to human review. That graph completion alone was insufficient evidence of model success. The runs above were repeated with the working free-tier model and checked for source, confirmation and slot. The AWS US LangSmith workspace required its regional endpoint. The pinned SDK warns that read_run is deprecated, so future SDK upgrades should migrate trace verification.

## Browser checks

Headless Chrome ran the local app with Gemini 3.1 Flash-Lite enabled. The test selected another technician at phone width, persisted an invalid key, checked a cited fee and verified four standby rows. It checked page overflow at three widths. The synthetic demo was reset after this run.

[Desktop](screenshots/board-1440.png) · [Laptop](screenshots/board-1280.png) · [Phone](screenshots/board-390.png)

The updated calendar UI passed the extended smoke script on an isolated local server with offline extraction. It checked mobile drill-down and return, area search, waiting list size, an invalid key, P1, contradictory cancellation, mixed FAQ refusal and two resulting review entries. The linked screenshots show this revision.
