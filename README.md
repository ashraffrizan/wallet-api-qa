# Wallet transfer QA · Can a retry cause a second debit?

[![Wallet API and SQL](https://github.com/ashraffrizan/wallet-api-qa/actions/workflows/wallet.yml/badge.svg?branch=main&event=push)](https://github.com/ashraffrizan/wallet-api-qa/actions/workflows/wallet.yml)

A customer sends **RM30** from wallet A to B and presses retry after a slow response. The same transfer ID should move money just once. This local practice service supports one transfer direction, synthetic balances and integer sen. No real accounts, integrations or payments are involved.

## Verified local results

Postman passed all eight requests and 16 assertions. The SQLite audit confirmed one RM30 transfer and final balances of RM70 for A and RM50 for B. The separate Node suite passed eight API tests and three SQL tests. [Run record](RESULTS.md) · [SQLite audit](evidence/sqlite-audit/audit.json) · [Node transcript](evidence/node-regression/terminal-output.txt)

## Run the repeatable suite

Use Node.js 24. The server, HTTP checks and SQLite database use built-in modules. No npm install is needed.

```powershell
node --test regression.test.js
```

The suite starts its own localhost server on a temporary port and uses a fresh in-memory SQLite database. It reads the eight request definitions from the Postman collection, compares responses against [expected.json](expected.json), checks balances after each transfer attempt and runs three SQL checks.

## GitHub Actions

Use `wallet-api-qa` as the root of its own repository. The [wallet workflow](.github/workflows/wallet.yml) runs on pushes, pull requests and manual dispatch. It uses Ubuntu with Node.js 24 and executes `node --test regression.test.js`. All 11 tests run against the isolated database. The persistent Postman database under `runs/` stays local.

**Verified on GitHub Actions** · All eight API tests and three SQL checks passed. [Verified CI run](https://github.com/ashraffrizan/wallet-api-qa/actions/runs/53127186837)

The repository includes the synthetic audit, SQL snapshot and Node transcript. Original Postman screenshots and generated database files stay in the local archive.

## Run the collection in Postman

1. In this directory run `node server.js`. Keep the terminal open. A new process creates a fresh SQLite file under `runs/` and keeps earlier runs.
2. Import [Wallet.postman_collection.json](Wallet.postman_collection.json) into Postman Desktop. Use the supplied local base URL `http://127.0.0.1:4317` with no environment override.
3. Select the collection, **Run**, **Functional**, **Local**. Run all eight in order, one iteration. Each request checks the HTTP status and JSON response. Save a screenshot or export of your run.
4. In a second terminal in this folder run `node audit.js`. Compare the results with API-08 and retain a copy of `runs/audit.json`. The next audit rewrites that summary.
5. Stop the first server with Ctrl+C. Restart it before rerunning the entire collection. If the starting balances differ, resolve that setup problem before reporting a defect.

Running the Node suite uses its own in-memory database. The audit command reads the latest local server database. Capture the two results separately.

## Acceptance criteria and test data

| ID | Request | Expected HTTP response and effect |
|---|---|---|
| API-01 | GET /wallets | 200. A has RM100, B has RM20, zero transfers. |
| API-02 | POST /transfers, PAY-001, 3000 sen | 201. Move RM30 once. |
| API-03 | Repeat API-02 exactly | 200. Return replayed=true and leave balances unchanged. |
| API-04 | Reuse PAY-001 for 3100 sen | 409. Reject the conflicting ID. |
| API-05 | PAY-002, 0 sen | 400. Reject zero. |
| API-06 | PAY-003, −1 sen | 400. Reject negative values. |
| API-07 | PAY-004, 7001 sen | 422. Reject an amount one sen above the remaining balance. |
| API-08 | GET /wallets | 200. A has RM70, B has RM50, one transfer. |

The HTTP codes above are the contract for this demo. Every rejected request must preserve both balances and the transfer count.

## Integration and acceptance

The API writes to SQLite. [Three independent checks](checks.sql) verify the combined balance, the original transfer row and each final balance. **A combined RM120 alone cannot detect a double debit.** A second transfer could leave A with RM40 and B with RM80 while preserving that total.

| Check | Expected after API-08 |
|---|---|
| SQL-01 | 2 wallets and 12,000 sen in total |
| SQL-02 | 1 row in the ledger, matching PAY-001 for 3,000 sen |
| SQL-03 | 7,000 sen for A and 5,000 sen for B |

**Simulated UAT** · A customer retries the payment and still sees only one debit. Explain your decision using the response, ledger row and individual balances in [RESULTS.md](RESULTS.md).

**Optional SQL Server check** · If you already have a local SQL Server instance, open the generated `runs/snapshot.sql` in a fresh query window. Inspect the synthetic data, then run the script once and compare the three outputs. This checks a copy in temporary tables. The application's database remains SQLite.

**Your additional case** · In a fresh session try sending exactly 10,000 sen. Predict the response, balances and transfer count before the test. Keep this run separate because the standard audit expects the RM30 scenario. Document a differing outcome as a defect only after reproduction.

[Node SQLite](https://nodejs.org/api/sqlite.html) · [Postman Collection Runner](https://learning.postman.com/docs/tests-and-scripts/running-collections/intro-to-collection-runs/configure-collection-run)
