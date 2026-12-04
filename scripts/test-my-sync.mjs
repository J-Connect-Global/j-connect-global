import assert from 'node:assert/strict';
import {database} from './test-support/my-sync-db.mjs';
const store = await database();
try {
  const a = await store.session(), b = await store.session();
  const run = (who,...args) => store.as(who,'select public.my_jconnect_sync($1,$2) as result',args);
  await assert.rejects(run(a,-1,null),/Consent required/);
  for (const who of [a,b]) await store.as(who,"select public.my_jconnect_consent('2026-12-03')");
  assert.equal((await run(a,0,{"t:one":{title:'私のタスク'}})).accepted,true);
  assert.equal((await run(a,0,{})).accepted,false);
  assert.deepEqual((await run(b,-1,null)).items,{});
  assert.equal((await run(a,1,null)).items,null);
  await assert.rejects(run(null,0,{}),/permission denied/);
  await assert.rejects(store.as(a,'select items from my_jconnect.documents'),/permission denied/);
  await assert.rejects(run({...a,session_id:b.session_id},-1,null),/Session ended/);
  assert.equal((await run(b,0,{other:true})).accepted,true);
  await store.as(a,'select public.my_jconnect_delete()');
  await assert.rejects(run(a,0,{}),/Session ended/);
  assert.deepEqual((await run(b,-1,null)).items,{other:true});
  assert.equal((await store.db.query('select count(*)::int as n from my_jconnect.documents')).rows[0].n,1);
  console.log('My J-Connect SQL: isolated owners, anonymous denial, compare-and-swap, session binding and cascading erasure passed.');
} finally { await store.db.close(); }
