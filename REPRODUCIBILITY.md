# Clean archive verification | 26 December 2026

**Environment.** Windows, CPython 3.11.9, pip 24.0, native PostgreSQL 18 and MongoDB 8.0.12 on loopback. The two database servers were already running. No Docker or hosted CI execution was attempted. This verifies installation and local execution from Git exports, without a remote clone.

**Fresh installation.** Exported 88561a0 with git archive, extracted to a separate scratch folder and created a fresh venv outside both directories. No .env file or application dependencies were copied. Pip used its local distribution cache. Running the following from the extracted tree with the new interpreter succeeded.

```text
python -m pip install -r requirements.txt
python -m pip check
python -X utf8 -m pytest -vs --tb=short
```

Pip reported no broken requirements. The initial archive passed 27 tests in 39.09 seconds. The suite forces offline extraction and disables tracing, using a dedicated relay_test schema and Mongo database. The tests reset only their synthetic records.

**Second export.** A live browser check intermittently refused a known inspection fee, even though retrieval found P1. The exact provider failure was not established. Commit 562cdd4 added a fallback to the approved FAQ text for a unique complete match and a provider-outage regression test. Exported this revision to a second empty directory. The requirements files were byte-identical (SHA-256 7774457a9fa21c5d98584ee40247f3118048a52c6b83669aa257f0b467343861). Reused the newly installed interpreter, reran pip check and pytest without an .env file. See [results](RESULTS.md) and [captured test output](tests.log.txt). The later visual refresh changed the web assets, screenshots, documentation and Chrome smoke test. The Python service, SQL and dependency pins are unchanged.

**Browser verification.** On the local live server, the extended Chrome smoke check recorded an invalid digit, verified the inspection fee, retained the booking when key 2 was paired with “Actually please keep my booking” and refused a mixed inspection and warranty question. The revised smoke script now covers all four. It also checks mobile navigation, search and review filtering using an isolated offline test server. The final board was reset to zero events with database synchronization healthy.

**Packaging.** Generate the review ZIP from tracked files with git archive. Keep local settings and the private workspace links outside any submission. A clean install needs no vendor credentials until live mode is requested.
