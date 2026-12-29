import assert from 'node:assert/strict';
import { flushFlashcardEdits } from './flashcard-sync-queue.mjs';
let account = 'A';
const edits = Array.from({length:17635}, (_, i) => ({owner:'A', id:String(i)}));
edits.push({owner:'B',id:'0'});
const saved = new Set();
let calls = 0;
const opts = {owner:'A', activeOwner:()=>account, edits,
  send:async (owner, page) => {
    calls++;
    assert.ok(page.length <= 100 && page.every(edit => edit.owner === owner));
    if (calls === 1) edits.push({owner:'A',id:'late'});
    return {owner,ids:page.map(edit=>edit.id)};
  },
  acknowledge:async (owner, ids) => {assert.equal(owner,'A'); ids.forEach(id=>saved.add(id));}
};
assert.equal(await flushFlashcardEdits(opts),17635);
assert.equal(calls,177);
assert.equal(saved.size,17635);
assert.ok(!saved.has('late'));
saved.clear();
await assert.rejects(flushFlashcardEdits({...opts,send:async()=>{throw Error('offline')}}),/offline/);
await assert.rejects(flushFlashcardEdits({...opts,send:async()=>({owner:'A', ids:[]})}), /Unconfirmed/);
await assert.rejects(flushFlashcardEdits({...opts,edits:[edits[0],edits[0]]}),/Invalid edit/);
assert.equal(await flushFlashcardEdits({...opts,send:async (...args)=>{account='B';return opts.send(...args)}}),0);
assert.equal(saved.size,0);
