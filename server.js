// Local QA fixture. A can transfer to B. No external service or real account.
const { DatabaseSync } = require('node:sqlite');
const { createServer } = require('node:http');
const { mkdirSync, writeFileSync } = require('node:fs');
const path = require('node:path');

function createWallet(filename = ':memory:') {
  const db = new DatabaseSync(filename);
  db.exec(`
    CREATE TABLE wallets (owner TEXT PRIMARY KEY, balance_sen INTEGER NOT NULL CHECK(balance_sen >= 0)) STRICT;
    CREATE TABLE transfers (request_id TEXT PRIMARY KEY, amount_sen INTEGER NOT NULL CHECK(amount_sen > 0)) STRICT;
    INSERT INTO wallets VALUES ('A', 10000), ('B', 2000);
  `);
  const balance = db.prepare('SELECT balance_sen FROM wallets WHERE owner = ?');
  const lookup = db.prepare('SELECT amount_sen FROM transfers WHERE request_id = ?');
  const rows = db.prepare('SELECT COUNT(*) AS n FROM transfers');
  const record = db.prepare('INSERT INTO transfers VALUES (?, ?)');
  const change = db.prepare('UPDATE wallets SET balance_sen = balance_sen + ? WHERE owner = ?');
  function summary() {
    return {senderSen: balance.get('A').balance_sen, recipientSen: balance.get('B').balance_sen, transfers: rows.get().n};
  }
  function transfer(input) {
    const {requestId, amountSen} = input || {};
    if (typeof requestId !== 'string' || !/^[A-Z0-9-]{1,32}$/.test(requestId) ||
        !Number.isSafeInteger(amountSen) || amountSen < 1) return [400, {error:'INVALID_INPUT'}];
    const prior = lookup.get(requestId);
    if (prior && prior.amount_sen !== amountSen) return [409, {error:'ID_CONFLICT'}];
    if (prior) return [200, {requestId, amountSen, replayed:true}];
    if (summary().senderSen < amountSen) return [422, {error:'INSUFFICIENT_FUNDS'}];
    db.exec('BEGIN IMMEDIATE');
    try {
      change.run(-amountSen, 'A');
      change.run(amountSen, 'B');
      record.run(requestId, amountSen);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    return [201, {requestId, amountSen, replayed:false}];
  }
  const server = createServer(async (req,res) => {
    function send(code, data) {
      res.writeHead(code, {'Content-Type':'application/json', 'Cache-Control':'no-store'});
      res.end(JSON.stringify(data));
    }
    try {
      if (req.method === 'GET' && req.url === '/wallets') return send(200,summary());
      if (req.method !== 'POST' || req.url !== '/transfers') return send(404,{error:'NOT_FOUND'});
      if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') return send(415,{error:'USE_JSON'});
      let raw = '';
      req.setEncoding('utf8');
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 4096) return send(413,{error:'REQUEST_TOO_LARGE'});
      }
      let body;
      try { body = JSON.parse(raw); } catch { return send(400,{error:'INVALID_JSON'}); }
      return send(...transfer(body));
    } catch (err) {
      console.error(err);
      send(500,{error:'SERVER_ERROR'});
    }
  });
  server.once('close', () => db.close());
  return {server,db};
}
module.exports = { createWallet };
if (require.main === module) {
  const runs = path.join(__dirname, 'runs');
  mkdirSync(runs, {recursive:true});
  const name = 'wallet-' + Date.now() + '-' + process.pid + '.sqlite';
  const {server} = createWallet(path.join(runs,name));
  server.once('error', err => { console.error('Could not start local demo on port 4317.', err.code); process.exitCode=1; });
  server.listen(4317,'127.0.0.1', () => {
    writeFileSync(path.join(runs,'latest.txt'), name);
    console.log('New demo at http://127.0.0.1:4317/wallets • ' + name);
    console.log('Run the Postman collection once, then run node audit.js in another terminal.');
  });
}
