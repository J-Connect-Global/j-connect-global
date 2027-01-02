// Aggregate only regular file bytes in the prepared Pages tree. Never follow links.
// https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
import { appendFile, lstat, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Use a conservative decimal comparison. GitHub does not report remaining space here.
export const referenceBytes = 1_000_000_000;
export const nearLimit = bytes => bytes >= referenceBytes * 0.90;
export const exceedsLimit = bytes => bytes > referenceBytes;
export async function measurePages(dir) {
  const totals = { files: 0, bytes: 0, images: 0, audio: 0, video: 0, other: 0 };
  const pending = [dir];
  while (pending.length) {
    const current = pending.pop();
    if (!(await lstat(current)).isDirectory()) throw Error('Expected a Pages directory');
    for (const entry of await readdir(current, { withFileTypes: true })) {
      const file = join(current, entry.name);
      if (entry.isDirectory()) {
        pending.push(file);
        continue;
      }
      if (!entry.isFile()) throw Error('Cannot measure a non-regular Pages entry');
      const { size } = await lstat(file);
      const kind = /\.(avif|gif|ico|jpe?g|png|svg|webp)$/i.test(file) ? 'images'
        : /\.(aac|m4a|mp3|ogg|wav)$/i.test(file) ? 'audio'
        : /\.(mp4|webm|mov)$/i.test(file) ? 'video' : 'other';
      totals.files++;
      totals.bytes += size;
      totals[kind] += size;
    }
  }
  if (!totals.files) throw Error('Empty Pages directory');
  return totals;
}

export function formatPagesSize(totals) {
  const delta = referenceBytes - totals.bytes;
  const lines = [
    '## Pages publication size',
    '',
    'Uncompressed file bytes in the staged site before upload.',
    '',
    '- Files: ' + totals.files,
    '- Total bytes: ' + totals.bytes,
    '- Images: ' + totals.images + ', audio: ' + totals.audio + ', video: ' + totals.video + ', other: ' + totals.other,
    '- Difference from 1,000,000,000 bytes (reference minus total): ' + delta,
    '',
    'The comparison uses decimal GB. Actual host quota remaining is unknown.',
    '[GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)'
  ];
  return lines.join('\n') + '\n';
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const totals = await measurePages(process.argv[2]);
  const summary = formatPagesSize(totals);
  console.log(summary);
  // Warn at 90%; production must not upload more than 1 decimal GB.
  if (nearLimit(totals.bytes)) {
    console.log('::warning title=Pages size::Staged site uses ' + totals.bytes +
      ' bytes. Check capacity before adding media.');
  }
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, summary);
  if (process.argv.includes('--enforce') && exceedsLimit(totals.bytes)) {
    console.error('::error title=Pages capacity::Publication blocked: ' + totals.bytes + ' bytes exceeds ' + referenceBytes);
    process.exitCode = 1;
  }
}
