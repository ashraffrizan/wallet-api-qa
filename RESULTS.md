# Wallet run record

**Stage 7 complete** · The portfolio owner ran the Wallet QA collection in Postman on 1 January 2027 at 3:24:53 PM Malaysia time against `http://127.0.0.1:4317`. Postman used no environment override.

## Postman results

**8 of 8 requests passed** and **16 of 16 assertions passed**, with 0 failed, 0 skipped and 0 errors. The run used 1 iteration, took 2.127 seconds and reported an average response time of 19 ms. Each request passed both its HTTP status and JSON response checks.

| Case | HTTP status | Verified API outcome |
|---|---:|---|
| API-01 | 200 | Opening balances were RM100 for A and RM20 for B, with zero transfers. |
| API-02 | 201 | PAY-001 submitted an RM30 transfer and returned `replayed: false`. |
| API-03 | 200 | The identical retry returned `replayed: true` for PAY-001. |
| API-04 | 409 | Reusing PAY-001 for RM31 returned `ID_CONFLICT`. |
| API-05 | 400 | A zero amount returned `INVALID_INPUT`. |
| API-06 | 400 | A negative amount returned `INVALID_INPUT`. |
| API-07 | 422 | RM70.01 returned `INSUFFICIENT_FUNDS`. |
| API-08 | 200 | Final balances were RM70 for A and RM50 for B, with one transfer. |

API-03 and API-08 together show that the retry did not cause a second debit in this run. The final response also matches the net effect of the original RM30 transfer after the rejected requests.

- Local Postman runner evidence · `evidence/postman/postman-api-01-to-04.png` and `evidence/postman/postman-api-05-to-08.png`

## SQLite audit

**Stage 8 complete** · The portfolio owner ran the read-only audit against `wallet-1798785204531-20780.sqlite` on 1 January 2027 at 3:46:47 PM Malaysia time. All three SQL checks passed.

| Check | Result | Observed |
|---|---|---|
| SQL-01 | Pass | 2 wallets with a combined balance of 12,000 sen (RM120). |
| SQL-02 | Pass | 1 transfer row, matching `PAY-001` for 3,000 sen (RM30). |
| SQL-03 | Pass | Wallet A held 7,000 sen (RM70). Wallet B held 5,000 sen (RM50). |

The stored balances and transfer count match API-08. The single `PAY-001` row confirms that the retry in API-03 did not create a second transfer.

- [SQLite audit results](evidence/sqlite-audit/audit.json)
- [SQL Server snapshot of the same synthetic data](evidence/sqlite-audit/snapshot.sql)

The snapshot was archived. SQL Server execution is outside this audit.

## Node integration and regression

**Stage 9 complete** · The portfolio owner ran `node --test regression.test.js`. The suite uses a fresh in-memory SQLite database and a separate local HTTP server.

**Verified transcript** · 8 of 8 API tests and 3 of 3 SQL tests passed. The run took 312.2791 ms, with 0 failed, cancelled, skipped or todo. All eleven case names and totals matched the suite. [Terminal transcript](evidence/node-regression/terminal-output.txt)

## Pending checks

| Evidence | Observation |
|---|---|
| Node version and commit | Unrecorded for the Postman run. |
| Simulated UAT | Pending review of the verified Postman and SQLite evidence. |
| New scenario | Pending. |
| Decision and limits | Pending final review. The run covered sequential requests on the local API. |
| Contribution | The portfolio owner ran Postman and the SQLite audit and captured the Postman screenshots. AI verified and archived the evidence and recorded the results. |

For unexpected behaviour, record input, steps, expected and observed responses, DB state, severity, priority, evidence and retest status. If nothing failed, report that fact and the scope you covered.
