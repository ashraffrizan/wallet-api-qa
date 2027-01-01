-- Demo snapshot only. Use a fresh SQL Server query window. Amounts in sen.
CREATE TABLE #wallets (owner varchar(1), balance_sen int);
CREATE TABLE #transfers (request_id varchar(32), amount_sen int);
INSERT INTO #wallets VALUES ('A', 7000);
INSERT INTO #wallets VALUES ('B', 5000);
INSERT INTO #transfers VALUES ('PAY-001', 3000);
-- SQL-01. Both balances must add up to RM120, including after a rejected operation.
SELECT COUNT(*) AS wallets_found, SUM(balance_sen) AS total_sen FROM #wallets;

-- SQL-02. Only the original PAY-001 may be stored. A retry must not add a row.
SELECT COUNT(*) AS transfer_count,
       SUM(CASE WHEN request_id = 'PAY-001' AND amount_sen = 3000 THEN 1 ELSE 0 END) AS matching_rows
FROM #transfers;

-- SQL-03. Verify both final balances independently. A correct total can hide a double debit.
SELECT SUM(CASE WHEN owner = 'A' THEN balance_sen ELSE 0 END) AS sender_sen,
       SUM(CASE WHEN owner = 'B' THEN balance_sen ELSE 0 END) AS recipient_sen
FROM #wallets;

DROP TABLE #transfers;
DROP TABLE #wallets;
