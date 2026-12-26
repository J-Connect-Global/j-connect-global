import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { weeklyCouncil } from './weekly-council.mjs';
import { runCheck } from './check-official-sources.mjs';

const row = {meeting:'2026-12-17', file:'OVA/082/2026/2', top:'31', topic:'parking',
  title:'Residents @private private@example.org', url:'https://example.invalid/secret', status:'agenda-only'};
const get = (rows, previous = {}) => {
  const state = {}, report = {};
  return weeklyCouncil(previous, state, report, async () => ({rows})).then(message => ({message,state,report}));
};

test('titles, source fields and names stay out of cache, reports and repeated runs', async () => {
  const first = await get([row]);
  assert.match(first.message, /Parking/);
  assert.doesNotMatch(JSON.stringify(first), /private|example|secret/);
  assert.doesNotMatch(JSON.stringify(first.report), /title/);
  assert.equal((await get([row], first.state)).message, '');
  assert.match((await get([{...row,title:'Correction'}], first.state)).message, /changed/);
  assert.match((await get([{...row,file:'OVA\/082\/2026\/3'}], first.state)).message, /revision/);
  assert.match((await get([{...row,status:'withdrawn'}], first.state)).message, /Withdrawn/);
});

test('missing PDF utility checks new links and preserves detailed cache', async () => {
  const first = await get([row]);
  const index = async () => ({documents:[{meeting:row.meeting,url:row.url}]});
  const state = {}, report = {};
  const message = await weeklyCouncil(first.state, state, report, index);
  assert.equal(report.council.status, 'index-only');
  assert.match(message, /Check PDFs/);
  assert.doesNotMatch(JSON.stringify({message,state,report}), /secret/);
  assert.equal(await weeklyCouncil(state, {}, {}, index), '');
  assert.equal((await get([row], state)).message,'');
});

test('failed retrieval, empty result, and untrusted fields preserve the previous state', async () => {
  const {state:old} = await get([row]);
  const state = {};
  const message = await weeklyCouncil(old, state, {}, async () => { throw Error('private@example.org'); });
  assert.doesNotMatch(message, /private|example/);
  assert.deepEqual(state, old);
  assert.deepEqual((await get([],old)).state, old);
  const tampered = await get([{...row,file:'bad @mention'}],old);
  assert.deepEqual(tampered.state, old);
  assert.equal(tampered.report.council.status,'unavailable');
  assert.doesNotMatch(tampered.message, /@mention/);
});

test('weekly queue reports council changes alone and keeps title, report limits and offline behaviour', async t => {
  const base = mkdtempSync(join(tmpdir(), 'jccouncil-'));
  t.after(() => rmSync(base, {recursive:true,force:true}));
  mkdirSync(join(base,'content'));
  const opts = {base,state:join(base,'state.json'), report:join(base,'review.md'), read:()=>assert.fail()};
  const rows = Array.from({length:300},(_,i)=>({...row,top:String(i+1)}));
  const councilRead = async () => ({rows});
  await runCheck({...opts, auditOnly:true, councilRead:()=>assert.fail()});
  assert.equal(existsSync(opts.state),false);
  const result = await runCheck({...opts,councilRead});
  const markdown = readFileSync(opts.report,'utf8');
  assert.match(markdown,/^公式情報の更新チェック（.*）\n\n/);
  assert.ok(markdown.length < 62000);
  assert.equal(result.council.changes.length,300);
  assert.match(markdown,/285/);
  assert.doesNotMatch(markdown,/private|secret/);
  const cache = readFileSync(opts.state, 'utf8');
  await runCheck({...opts,councilRead:async()=>{throw Error('secret');}});
  assert.equal(cache,readFileSync(opts.state,'utf8'));
  assert.doesNotMatch(readFileSync(opts.report,'utf8'), /secret/);
  await runCheck({...opts,councilRead});
  assert.equal(existsSync(opts.report),false);
});

import { checkBlankForm } from './weekly-blank-form.mjs';
test('NRW form notice checks only public issuer PDFs and treats ambiguity as unavailable',async () => {
  const report={};
  const link='/sites/default/files/2026-09/Antrag%20auf%20Elterngeld%20NEU.pdf';
  let calls=0;
  const fake = href => async u=>{
    if(u.endsWith('/de/elterngeld'))return Buffer.from('<a href="'+href+'">Form</a>');
    calls++;
    assert.equal(u,'https://www.familienportal.nrw'+link);
    return Buffer.from('%PDF-different blank');
  };
  assert.match(await checkBlankForm(report,fake('https://example.invalid'+link)),/Could not verify/);
  assert.match(await checkBlankForm(report,fake(link)),/Compare the public/);
  assert.equal(report.form.status,'compare-required');
  assert.equal(calls,1);
});
test('annex link loss is independent of changes to the main form',async()=>{
  const report={};
  const page='<a href="/sites/default/files/2026-09/Antrag%20auf%20Elterngeld.pdf"></a><a href="/sites/default/files/2024-03/Gewinnermittlung%20nach%20Geburt%20BEEG%20NRW%20Stand%20April%202024.pdf"></a>';
  await checkBlankForm(report,async u=>Buffer.from(u.endsWith('.pdf')?'%PDF-new':page));
  assert.deepEqual(report.annexes.map(a=>a.status),['compare-required','link-missing','link-missing','link-missing']);
});
