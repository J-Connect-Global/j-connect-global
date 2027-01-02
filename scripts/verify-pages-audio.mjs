// Verify the exact bytes staged for public playback against the persistent audio store.
// This is read-only and never synthesizes or transcodes a clip.
import { createHash } from 'node:crypto';
import { lstat, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const digest = data => createHash('sha256').update(data).digest('hex');
async function readRegular(file) {
  const st = await lstat(file);
  if (!st.isFile() || !st.size) throw Error(`Missing or invalid regular file: ${file}`);
  return readFile(file);
}
export async function verifyPagesAudio(site, store) {
  const dir = path.join(site, 'assets/audio/de');
  const catalog = (await readRegular(path.join(dir, 'catalog.js'))).toString('utf8');
  const match = catalog.match(/^window\.JCGermanClips = (\{[^\n]*\});\r?\n/);
  if (!match) throw Error('Invalid staged German audio catalogue');
  const values = Object.values(JSON.parse(match[1]));
  if (!values.length || values.some(v => typeof v !== 'string' || !/^[a-f0-9]{32}$/.test(v))) throw Error('Invalid catalogue clip IDs');
  const clips = new Set(values.map(id => id + '.mp3'));
  const staged = (await readdir(dir)).filter(p => /\.mp3$/i.test(p));
  if (staged.length !== clips.size || staged.some(p => !clips.has(p))) throw Error('Catalogue and staged MP3 set do not match');
  let bytes = 0;
  for (const clip of clips) {
    const a = await readRegular(path.join(dir, clip));
    const b = await readRegular(path.join(store, clip));
    if (a.length !== b.length || digest(a) !== digest(b)) throw Error(`Audio SHA-256 mismatch: ${clip}`);
    bytes += a.length;
  }
  console.log(`Verified ${clips.size} catalogue MP3s against persistent store, SHA-256 matched (${bytes} bytes).`);
  return { clips: clips.size, bytes };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  verifyPagesAudio(process.argv[2], process.argv[3]).catch(e => { console.error(e.message); process.exitCode = 1; });
}
