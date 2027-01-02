import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, writeFile, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseManifest, planOffload, applyOffload, MEDIA_ORIGIN, makeSnapshot, verifyMirror } from './pages-media.mjs';
import { verifyPagesAudio } from './verify-pages-audio.mjs';
import { trimMediaScriptIndentation } from './build-pages-artifact.mjs';

assert.equal(trimMediaScriptIndentation('function f(){\n  return true;\n}'), 'function f(){\nreturn true;\n}');
assert.equal(trimMediaScriptIndentation('const s = `x\n  y`;'), 'const s = `x\n  y`;');

const tmp = await mkdtemp(path.join(tmpdir(), 'jconnect-media-test-'));
const site = path.join(tmp, 'site');
async function put(file, content) { await mkdir(path.dirname(file), { recursive: true }); await writeFile(file, content); }
const image = Buffer.from('RIFF0000WEBP-test-data');
const prefix = '/assets/images/events/';
const names = ['photo.webp', 'photo-480w.webp', 'social.webp', 'svg-dependent.webp', 'relative.webp', 'changed.webp', 'unreferenced.webp', 'unrelated-domain.webp'];
const hash = data => createHash('sha256').update(data).digest('hex');
const records = names.map(name => ({ path: prefix + name, bytes: image.length, sha256: hash(image) }));
try {
  const raw = JSON.stringify({ schema: 1, files: records });
  const manifest = parseManifest(raw);
  assert.throws(() => parseManifest(JSON.stringify({ schema: 1, files: [{ ...records[0], path: '/assets/audio/de/photo.webp' }] })), /Invalid/);
  assert.throws(() => parseManifest(JSON.stringify({ schema: 1, files: [records[0], records[0]] })), /duplicate/);
  for (const name of names) await put(path.join(site, '.' + prefix + name), name === 'changed.webp' ? Buffer.from('changed') : image);
  const html = `<meta property="og:image" content="https://j-connect-global.com${prefix}social.webp">\n<a href="${prefix}photo.webp"><img src="${prefix}photo.webp" srcset="${prefix}photo-480w.webp 480w, ${prefix}photo.webp 960w"></a>\n<img src="${prefix}social.webp"><img src="${prefix}svg-dependent.webp"><img src="${prefix}relative.webp"><img src="${prefix}changed.webp"><img src="https://other.invalid${prefix}unrelated-domain.webp">`;
  await put(path.join(site, 'index.html'), html);
  await put(path.join(site, 'child', 'index.html'), '<img src="../assets/images/events/relative.webp">');
  await put(path.join(site, 'art.svg'), `<svg><image href="${prefix}svg-dependent.webp"/></svg>`);
  await put(path.join(site, 'gallery.json'), JSON.stringify({ image: prefix + 'photo.webp', external: 'https://j-connect-global.com' + prefix + 'photo.webp' }));
  const plan = await planOffload(site, manifest);
  assert.deepEqual([...plan.chosen.keys()].sort(), [prefix + 'photo-480w.webp', prefix + 'photo.webp']);
  assert.equal(plan.removedBytes, image.length * 2);
  await assert.rejects(applyOffload(site, plan, 'https://unapproved.invalid'), /No approved/);
  await applyOffload(site, plan);
  const result = await readFile(path.join(site, 'index.html'), 'utf8');
  assert.match(result, /https:\/\/jconnect-media-germany\.pages\.dev\/assets\/images\/events\/photo\.webp/);
  assert.match(result, /https:\/\/j-connect-global\.com\/assets\/images\/events\/social\.webp/);
  const g = JSON.parse(await readFile(path.join(site, 'gallery.json'), 'utf8'));
  assert.equal(g.image, MEDIA_ORIGIN + prefix + 'photo.webp');
  assert.equal(g.external, g.image);
  await assert.rejects(stat(path.join(site, '.' + prefix + 'photo.webp')), /ENOENT/);
  for (const name of names.filter(n => !n.startsWith('photo'))) assert.ok((await stat(path.join(site, '.' + prefix + name))).isFile());
  const snapshotRoot = path.join(tmp, 'snapshot');
  await put(path.join(snapshotRoot, '.' + prefix + 'one.webp'), image);
  await mkdir(path.join(snapshotRoot, 'assets/images/living'), { recursive: true });
  const snapshot = await makeSnapshot(snapshotRoot, path.join(snapshotRoot, '_media'));
  assert.equal(parseManifest(snapshot).size, 1);
  assert.deepEqual(await readFile(path.join(snapshotRoot, '_media', '.' + prefix + 'one.webp')), image);

  // Transient CDN errors are retried, but a successful response must contain the exact bytes.
  const realFetch = globalThis.fetch;
  try {
    let calls = 0;
    globalThis.fetch = async () => ++calls === 1
      ? new Response('temporary error', {status: 503})
      : new Response(image, {headers: {'content-type': 'image/webp'}});
    await verifyMirror(MEDIA_ORIGIN, new Map([[records[0].path, records[0]]]), true);
    assert.equal(calls, 2);
    globalThis.fetch = async () => new Response('different bytes', {headers: {'content-type': 'image/webp'}});
    await assert.rejects(verifyMirror(MEDIA_ORIGIN, new Map([[records[0].path, records[0]]]), true), /Media bytes mismatch/);
  } finally { globalThis.fetch = realFetch; }

  const store = path.join(tmp, 'store'), audioDir = path.join(site, 'assets/audio/de'), id = 'a'.repeat(32), mp3 = id + '.mp3';
  await put(path.join(audioDir, 'catalog.js'), `window.JCGermanClips = {"standard:Hallo":"${id}"};\nwindow.JCGermanAudioEndpoint = "";\n`);
  await put(path.join(audioDir, mp3), 'unchanged mp3 bytes');
  await put(path.join(store, mp3), 'unchanged mp3 bytes');
  assert.deepEqual(await verifyPagesAudio(site, store), { clips: 1, bytes: 19 });
  await writeFile(path.join(audioDir, mp3), 'different mp3 bytes');
  await assert.rejects(verifyPagesAudio(site, store), /SHA-256 mismatch/);
  console.log('Static Pages image mirror and audio integrity gate tests passed.');
} finally { await rm(tmp, { recursive: true, force: true }); }
