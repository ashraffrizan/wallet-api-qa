const fs = require('node:fs');
const path = require('node:path');
const {DatabaseSync} = require('node:sqlite');
const {isDeepStrictEqual} = require('node:util');
const sql = fs.readFileSync(path.join(__dirname,'checks.sql'),'utf8');
const statements = sql.split(';').map(x=>x.trim()).filter(Boolean);
const expected = [
  {wallets_found:2, total_sen:12000},
  {transfer_count:1, matching_rows:1},
  {sender_sen:7000, recipient_sen:5000}
];
function audit(db) {
  if (statements.length !== expected.length) throw Error('Check the number of SQL statements.');
  return statements.map((q,i)=>{
    const actual = {...db.prepare(q).get()};
    return {id:'SQL-0'+(i+1), expected:expected[i], actual, pass:isDeepStrictEqual(expected[i],actual)};
  });
}
// Optional SQL Server practice. Temp tables hold just this demo's synthetic snapshot.
function tSql(db) {
  const quote = value => "'" + value.replaceAll("'", "''") + "'";
  const out = [
    '-- Demo snapshot only. Use a fresh SQL Server query window. Amounts in sen.',
    'CREATE TABLE #wallets (owner varchar(1), balance_sen int);',
    'CREATE TABLE #transfers (request_id varchar(32), amount_sen int);'
  ];
  for(const row of db.prepare('SELECT * FROM wallets').all()) {
    out.push('INSERT INTO #wallets VALUES (' + quote(row.owner) + ', ' + row.balance_sen + ');');
  }
  for(const row of db.prepare('SELECT * FROM transfers').all()) {
    out.push('INSERT INTO #transfers VALUES (' + quote(row.request_id) + ', ' + row.amount_sen + ');');
  }
  out.push(sql.replace(/FROM (wallets|transfers)\b/g, 'FROM #$1'), 'DROP TABLE #transfers;', 'DROP TABLE #wallets;');
  return out.join('\n')+'\n';
}
module.exports = {audit,tSql};
if(require.main===module) {
  const dir = path.join(__dirname,'runs');
  const pointer = path.join(dir,'latest.txt');
  if (!fs.existsSync(pointer)) throw Error('Start node server.js and run the collection first.');
  const name=fs.readFileSync(pointer,'utf8').trim();
  if (!/^wallet-\d+-\d+\.sqlite$/.test(name)) throw Error('No valid demo database selected.');
  const db=new DatabaseSync(path.join(dir,name), {readOnly:true});
  try {
    db.exec('BEGIN');
    const checks=audit(db);
    console.log('Database',name);
    for (const c of checks) console.log(c.id, c.pass?'PASS':'FAIL','observed',c.actual,'expected',c.expected);
    fs.writeFileSync(path.join(dir,'audit.json'),JSON.stringify({database:name,checkedAt:new Date().toISOString(),checks},null,2)+'\n');
    fs.writeFileSync(path.join(dir,'snapshot.sql'), tSql(db));
    db.exec('COMMIT');
    if(checks.some(c=>!c.pass)) process.exitCode=1;
  } finally {db.close();}
}
