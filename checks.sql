-- SQL-01. Both balances must add up to RM120, including after a rejected operation.
SELECT COUNT(*) AS wallets_found, SUM(balance_sen) AS total_sen FROM wallets;

-- SQL-02. Only the original PAY-001 may be stored. A retry must not add a row.
SELECT COUNT(*) AS transfer_count,
       SUM(CASE WHEN request_id = 'PAY-001' AND amount_sen = 3000 THEN 1 ELSE 0 END) AS matching_rows
FROM transfers;

-- SQL-03. Verify both final balances independently. A correct total can hide a double debit.
SELECT SUM(CASE WHEN owner = 'A' THEN balance_sen ELSE 0 END) AS sender_sen,
       SUM(CASE WHEN owner = 'B' THEN balance_sen ELSE 0 END) AS recipient_sen
FROM wallets;
