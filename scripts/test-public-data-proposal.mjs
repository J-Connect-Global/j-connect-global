import assert from 'node:assert/strict';
import { PUBLIC_DATA_FILES, proposePublicData } from './propose-public-data.mjs';

const repo = 'example/jconnect';
const base = 'a'.repeat(40);
const candidate = 'b'.repeat(40);
const branch = 'automation/public-data-sync-123-1';
const older = 'automation/public-data-sync-99-1';
const owned = { number: 42, head: { repo: { full_name: repo }, ref: older, sha: candidate } };
const files = ['assets/data/community/posts.json', 'germany/ja/index.html'];
const env = { GITHUB_REPOSITORY: repo, GITHUB_REF: 'refs/heads/main', GITHUB_RUN_ID: '123', GITHUB_RUN_ATTEMPT: '1' };

function fixture(options = {}) {
  const calls = [];
  let queueReads = 0;
  let pushSeen = false;
  const run = (cmd, args) => {
    calls.push([cmd, ...args]);
    const [a,b,c,d,e] = args;
    if (cmd === process.execPath) {
      assert.ok(['scripts/sync-public-data.mjs', 'scripts/render-public-list-snapshots.mjs'].includes(a));
      if (options.generationError) throw Error('source validation failed');
      return '';
    }
    if (cmd === 'gh') {
      if (b === '--paginate') {
        assert.equal(c, '--slurp');
        if (options.readError) throw Error('API read denied');
        if (d.includes('state=open')) {
          queueReads++;
          return JSON.stringify([options.pending || (options.latePending && queueReads > 1 ? [owned] : [])]);
        }
        assert.ok(d.includes('state=all'));
        return JSON.stringify([options.history || []]);
      }
      assert.equal(b, '--method');
      assert.equal(c, 'POST');
      assert.equal(d, 'repos/' + repo + '/pulls');
      assert.ok(args.includes('head=' + branch));
      assert.ok(args.includes('base=main'));
      assert.ok(pushSeen);
      if (options.denied) throw Error('PR creation not permitted');
      return JSON.stringify({ number: 43, html_url: 'https://github.com/example/jconnect/pull/43' });
    }
    assert.equal(cmd, 'git');
    if (a === 'status') return options.dirty ? ' M README.md' : '';
    if (a === 'fetch' || a === 'checkout' || a === 'config' || a === 'commit') return '';
    if (a === 'rev-parse') return base;
    if (a === 'ls-files') return options.untracked || '';
    if (a === 'diff' && b === '--name-status') return options.changes ?? files.map(f => 'M\t' + f).join('\n');
    if (a === 'diff' && b === '--cached') return options.staged ?? files.join('\n');
    if (a === 'diff' && b === '--name-only') return '';
    if (a === 'ls-remote' && b === '--heads') return options.orphan ? candidate + '\trefs/heads/' + older : '';
    if (a === 'ls-remote' && b === '--exit-code') return (options.advanced ? candidate : base) + '\trefs/heads/main';
    if (a === 'add') { assert.deepEqual(args, ['add', '--', ...files]); return ''; }
    if (a === 'push') {
      assert.deepEqual(args, ['push', 'origin', 'HEAD:refs/heads/' + branch]);
      pushSeen = true;
      return '';
    }
    throw Error('Unexpected command ' + [cmd, ...args].join(' '));
  };
  return {
    calls,
    run: (overrides = {}) => proposePublicData({ env: { ...env, ...overrides }, run, log: () => {} }),
    wrote: () => calls.some(([cmd,a,b]) => cmd === 'git' && a === 'push' || cmd === 'gh' && a === 'api' && b === '--method')
  };
}

assert.equal(PUBLIC_DATA_FILES.length, 10);
assert.equal(new Set(PUBLIC_DATA_FILES).size, 10);
let f = fixture({ pending: [owned] });
assert.equal(f.run().status, 'deferred');
assert.equal(f.calls.length, 1);
f = fixture({ changes: '' });
assert.equal(f.run().status, 'unchanged');
assert.equal(f.wrote(), false);
f = fixture();
assert.deepEqual(f.run(), { status: 'proposed', branch, number: 43 });
assert.equal(f.wrote(), true);
f = fixture({ pending: [{ ...owned, head: { ...owned.head, repo: { full_name: 'fork/jconnect' } } }] });
assert.equal(f.run().status, 'proposed');
f = fixture({ orphan: true, history: [owned] });
assert.equal(f.run().status, 'proposed');
for (const [options, expected] of [
  [{ dirty: true }, /clean/],
  [{ untracked: 'private.json' }, /untracked/],
  [{ changes: 'M\tREADME.md' }, /Unexpected generated/],
  [{ changes: 'D\t' + files[0] }, /Unexpected generated/],
  [{ staged: 'README.md' }, /Staged content/],
  [{ orphan: true }, /Unresolved proposal branch/],
  [{ generationError: true }, /source validation failed/],
  [{ readError: true }, /API read denied/]
]) {
  f = fixture(options);
  assert.throws(() => f.run(), expected);
  assert.equal(f.wrote(), false);
}
for (const options of [{ latePending: true }, { advanced: true }]) {
  f = fixture(options);
  assert.equal(f.run().status, 'deferred');
  assert.equal(f.wrote(), false);
}
f = fixture({ denied: true });
assert.throws(() => f.run(), /PR creation not permitted/);
assert.equal(f.calls.filter(([cmd,a]) => cmd === 'git' && a === 'push').length, 1);
f = fixture();
assert.throws(() => f.run({ GITHUB_REF: 'refs/heads/qa' }), /trusted main/);
assert.equal(f.calls.length, 0);
console.log('Public data proposal tests passed: trusted context, no-op, allowed paths, one pending PR, main advancement, orphan recovery guard, and denied permissions.');
