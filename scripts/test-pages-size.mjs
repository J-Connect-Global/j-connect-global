import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatPagesSize, measurePages, nearLimit, referenceBytes } from './report-pages-size.mjs';

const root = await mkdtemp(join(tmpdir(), 'jc-size-'));
try {
  assert.equal(nearLimit(949_999_999), false);
  assert.equal(nearLimit(950_000_000), true);
  assert.equal(nearLimit(referenceBytes + 1), true);
  const site = join(root, 'site');
  await mkdir(join(site, 'nested'), { recursive: true });
  await assert.rejects(measurePages(site), /Empty/);
  await writeFile(join(site, 'nested', 'a.WEBP'), Buffer.alloc(17));
  await writeFile(join(site, 'sample.mp3'), Buffer.alloc(12));
  await writeFile(join(site, 'sample.mp4'), Buffer.alloc(33));
  await writeFile(join(site, 'index.html'), '日');
  await writeFile(join(site, '.nojekyll'), '');
  const totals = await measurePages(site);
  assert.deepEqual(totals, { files: 5, bytes: 65, images: 17, audio: 12, video: 33, other: 3 });
  assert.match(formatPagesSize({ ...totals, bytes: referenceBytes + 1 }), /minus total\): -1/);
  const summary = join(root, 'summary');
  const cli = fileURLToPath(new URL('./report-pages-size.mjs', import.meta.url));
  const output = execFileSync(process.execPath, [cli, site], {
    env: { ...process.env, GITHUB_STEP_SUMMARY: summary }, encoding: 'utf8'
  });
  assert.equal(await readFile(summary, 'utf8'), formatPagesSize(totals));
  assert.doesNotMatch(output, /::warning|sample\.mp3|a\.WEBP/);
  if (process.platform !== 'win32') {
    await symlink(root, join(site, 'loop'));
    await assert.rejects(measurePages(site), /non-regular/);
  }
  console.log('Pages publication size tests passed.');
} finally {
  await rm(root, { force: true, recursive: true });
}
