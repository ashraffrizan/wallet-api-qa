const {test, before, after} = require('node:test');
const {once} = require('node:events');
const assert = require('node:assert/strict');
const {createWallet} = require('./server');
const {audit} = require('./audit');
const collection = require('./Wallet.postman_collection.json');
const cases = require('./expected.json');
const {server, db} = createWallet();
let base;
before(async()=>{
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = 'http://127.0.0.1:' + server.address().port;
  assert.equal(collection.item.length, cases.length);
});
after(()=>new Promise(resolve => server.close(resolve)));
// Use the actual request definitions. All HTTP calls stay on the isolated local server.
for (const [i, entry] of collection.item.entries()) {
  test(entry.name, async () => {
    const {request} = entry;
    const expected = cases[i];
    assert.equal(entry.name.split(' ')[0],expected.id);
    const response = await fetch(base + '/' + request.url.path.join('/'), {
      method:request.method, body:request.body?.raw,
      headers: Object.fromEntries(request.header.map(h=>[h.key,h.value]))
    });
    assert.equal(response.status, expected.status);
    assert.match(response.headers.get('content-type'),/^application\/json/);
    assert.deepEqual(await response.json(), expected.body);
    if(i >= 1) {
      // Check state after each step. A later correction could mask an earlier defect.
      const state=await fetch(base + '/wallets');
      assert.deepEqual(await state.json(), {senderSen:7000,recipientSen:5000,transfers:1});
    }
  });
}
for(let k=0;k<3;k++){
  test('SQL-0'+(k+1)+' • reconcile final data',()=>{
    const c=audit(db)[k];
    assert.deepEqual(c.actual,c.expected);
  });
}
