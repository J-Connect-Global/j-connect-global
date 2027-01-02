// Static image-only mirror. No TTS, no paid Cloudflare products, no source deletion.
// A verified, pinned manifest is required before changing a staged Pages artifact.
import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, lstat, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MEDIA_ORIGIN = 'https://jconnect-media-germany.pages.dev';
const PREFIXES = ['assets/images/events', 'assets/images/living'];
const MEDIA_MANIFEST = 'media-manifest.json';
const approvedPath = /^\/assets\/images\/(?:events|living)\/(?:[A-Za-z0-9][A-Za-z0-9._-]*\/)*[A-Za-z0-9][A-Za-z0-9._-]*\.webp$/i;
const textExt = /\.(?:html?|css|js|mjs|json|xml|svg|txt|webmanifest|map)$/i;
const token = /(?:https?:\/\/[^\s'"<>(),;]+?\/|(?:\.\.?\/)*\/?)[A-Za-z0-9_./-]*\.webp\b/gi;
const sha = data => createHash('sha256').update(data).digest('hex');

async function walk(dir, base = dir) {
  const files = [];
  for (const ent of await readdir(dir, { withFileTypes: true })) {
    const child = path.join(dir, ent.name);
    if (ent.name.startsWith('.')) continue;
    if (ent.isDirectory()) files.push(...await walk(child, base));
    else if (ent.isFile()) files.push(path.relative(base, child).split(path.sep).join('/'));
    else throw Error(`Unexpected non-regular file in ${dir}`);
  }
  return files;
}
function inside(root, urlPath) {
  if (!approvedPath.test(urlPath) || urlPath.split('/').includes('..')) throw Error(`Invalid mirror path ${urlPath}`);
  const dest = path.resolve(root, '.' + urlPath);
  if (!dest.startsWith(path.resolve(root) + path.sep)) throw Error('Mirror path escapes root');
  return dest;
}
export function parseManifest(raw) {
  const m = JSON.parse(raw);
  if (m.schema !== 1 || !Array.isArray(m.files) || !m.files.length || m.files.length > 19_997) throw Error('Invalid image mirror manifest or free Pages file limit');
  const records = new Map();
  for (const item of m.files) {
    if (!approvedPath.test(item.path) || !Number.isSafeInteger(item.bytes) || item.bytes <= 0 || item.bytes > 25 * 1024 * 1024 || !/^[a-f0-9]{64}$/.test(item.sha256) || records.has(item.path)) throw Error('Invalid or duplicate image mirror entry');
    records.set(item.path, item);
  }
  return records;
}
export async function makeSnapshot(root, out) {
  const resolvedRoot = path.resolve(root), resolvedOut = path.resolve(out);
  if (resolvedOut === resolvedRoot || !resolvedOut.startsWith(resolvedRoot + path.sep) || path.basename(resolvedOut) !== '_media') throw Error('Expected _media output inside repo');
  const records = [];
  await rm(resolvedOut, { recursive: true, force: true });
  await mkdir(resolvedOut, { recursive: true });
  for (const prefix of PREFIXES) {
    for (const rel of await walk(path.join(root, prefix))) {
      const p = '/' + prefix + '/' + rel;
      if (!approvedPath.test(p)) continue;
      const original = inside(root, p);
      if (!(await lstat(original)).isFile()) throw Error(`Not a regular source image ${p}`);
      const data = await readFile(original);
      if (data.subarray(0, 4).toString() !== 'RIFF' || data.subarray(8, 12).toString() !== 'WEBP') throw Error(`Not WebP: ${p}`);
      const target = inside(resolvedOut, p);
      await mkdir(path.dirname(target), { recursive: true });
      await cp(original, target);
      records.push({ path: p, bytes: data.length, sha256: sha(data) });
    }
  }
  records.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  const raw = JSON.stringify({ schema: 1, files: records }) + '\n';
  parseManifest(raw);
  await writeFile(path.join(resolvedOut, MEDIA_MANIFEST), raw);
  await writeFile(path.join(resolvedOut, 'index.html'), '<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>J-Connect image assets</title><p>J-Connect public editorial images.</p>\n');
  // With a 404 page Pages does not fall back to HTML for missing static files.
  await writeFile(path.join(resolvedOut, '404.html'), '<!doctype html><meta name="robots" content="noindex"><title>Not found</title><p>Image not found.</p>\n');
  console.log(JSON.stringify({ files: records.length, bytes: records.reduce((n, r) => n + r.bytes, 0), manifest_sha256: sha(raw) }));
  return raw;
}
function classify(raw) {
  const own = /^https:\/\/(?:www\.)?j-connect-global\.com(?=\/)/i;
  if (own.test(raw)) return raw.replace(own, '');
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
  return null;
}
function tokens(text) { return [...text.matchAll(token)]; }
function imagesInMeta(text) {
  return (text.match(/<meta\b[^>]*>/gi) || []).filter(t => /\b(?:og:image(?::url|:secure_url)?|twitter:image(?::src)?)\b/i.test(t));
}

// Only move explicitly referenced, byte-matching WebP files. Leave SVG subresources,
// social previews, ambiguous relative references and dynamically/unreferenced assets local.
export async function planOffload(site, records, origin = MEDIA_ORIGIN) {
  if (origin !== MEDIA_ORIGIN) throw Error('Unapproved media origin');
  const textFiles = (await walk(site)).filter(p => textExt.test(p) && !p.startsWith('assets/audio/'));
  const protectedPaths = new Set(), referenced = new Set(), names = new Map();
  for (const p of records.keys()) {
    const name = p.split('/').at(-1);
    if (!names.has(name)) names.set(name, []);
    names.get(name).push(p);
  }
  function protect(raw) {
    const direct = classify(raw);
    if (records.has(direct)) protectedPaths.add(direct);
    else for (const p of names.get(raw.split('/').at(-1)) || []) protectedPaths.add(p);
  }
  for (const rel of textFiles) {
    const text = await readFile(path.join(site, rel), 'utf8');
    for (const hit of tokens(text)) {
      const raw = hit[0], exact = classify(raw);
      if (rel.endsWith('.svg') || !exact) protect(raw);
      else if (records.has(exact)) referenced.add(exact);
    }
    if (/\.html?$/i.test(rel)) for (const meta of imagesInMeta(text)) for (const hit of tokens(meta)) protect(hit[0]);
  }
  const chosen = new Map();
  for (const p of referenced) {
    if (protectedPaths.has(p)) continue;
    const rec = records.get(p);
    try {
      const f = inside(site, p);
      const info = await lstat(f);
      if (!info.isFile() || info.size !== rec.bytes || sha(await readFile(f)) !== rec.sha256) continue;
      chosen.set(p, rec);
    } catch (e) { if (e.code !== 'ENOENT') throw e; }
  }
  return { chosen, textFiles, protectedPaths, referenced, removedBytes: [...chosen.values()].reduce((n, r) => n + r.bytes, 0) };
}
export async function applyOffload(site, plan, origin = MEDIA_ORIGIN) {
  if (origin !== MEDIA_ORIGIN || !plan.chosen.size) throw Error('No approved matching media to offload');
  let rewrites = 0;
  for (const rel of plan.textFiles) {
    const file = path.join(site, rel), text = await readFile(file, 'utf8');
    const updated = text.replace(token, raw => {
      const p = classify(raw);
      if (!plan.chosen.has(p)) return raw;
      rewrites++;
      return origin + p;
    });
    if (updated !== text) await writeFile(file, updated, 'utf8');
  }
  // Confirm no selected local paths remain in all scanned texts before removing staged copies.
  for (const rel of plan.textFiles) {
    const data = await readFile(path.join(site, rel), 'utf8');
    for (const hit of tokens(data)) if (plan.chosen.has(classify(hit[0]))) throw Error(`Unrewritten media path in ${rel}`);
  }
  for (const p of plan.chosen.keys()) await rm(inside(site, p));
  console.log(JSON.stringify({ offloaded: plan.chosen.size, bytes: plan.removedBytes, rewrites }));
}
export async function fetchPinnedManifest(origin, expected) {
  if (origin !== MEDIA_ORIGIN || !/^[a-f0-9]{64}$/.test(expected || '')) throw Error('Configure verified media origin and pinned manifest SHA-256 before publication');
  const response = await fetch(origin + '/' + MEDIA_MANIFEST, { redirect: 'error', signal: AbortSignal.timeout(30_000), cache: 'no-store' });
  if (!response.ok) throw Error(`Media manifest HTTP ${response.status}`);
  const raw = await response.text();
  if (sha(raw) !== expected) throw Error('Media manifest digest mismatch; keep existing public site');
  return parseManifest(raw);
}
export async function verifyMirror(origin, records, all = false) {
  if (origin !== MEDIA_ORIGIN) throw Error('Unapproved media origin');
  const sorted = [...records.values()].sort((a,b) => a.path.localeCompare(b.path));
  const subset = all ? sorted : sorted.filter((_, n) => n === 0 || n === sorted.length - 1 || n % Math.max(1, Math.floor(sorted.length / 16)) === 0);
  let checked = 0;
  async function worker() {
    while (true) {
      const rec = subset.pop(); if (!rec) return;
      // A transient CDN or network error must not cause a false pass or an
      // immediate publish failure. Retry a bounded number of times; never
      // accept different bytes or an unapproved response.
      let error;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const response = await fetch(origin + rec.path, { redirect: 'error', signal: AbortSignal.timeout(30_000) });
          const type = response.headers.get('content-type') || '';
          if (!response.ok || !type.toLowerCase().startsWith('image/webp')) throw Error(`Media HTTP/type mismatch ${rec.path} (${response.status}, ${type})`);
          const data = Buffer.from(await response.arrayBuffer());
          if (data.length !== rec.bytes || sha(data) !== rec.sha256) throw Error(`Media bytes mismatch ${rec.path}`);
          error = undefined;
          break;
        } catch (e) {
          error = e;
          if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 750 * 2 ** attempt));
        }
      }
      if (error) throw error;
      checked++;
      if (all && checked % 250 === 0) console.log(`Verified ${checked}/${sorted.length} image responses.`);
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker));
  console.log(`Verified ${checked} image responses byte-for-byte.`);
}
async function main() {
  const [action, ...args] = process.argv.slice(2);
  const get = name => { const i = args.indexOf(name); return i === -1 ? undefined : args[i + 1]; };
  if (action === 'snapshot') return makeSnapshot(ROOT, path.join(ROOT, '_media'));
  const site = path.resolve(get('--site') || '_site');
  if (action === 'audit') {
    const records = parseManifest(await readFile(get('--manifest'), 'utf8'));
    const p = await planOffload(site, records);
    console.log(JSON.stringify({ candidates: records.size, referenced: p.referenced.size, protected: p.protectedPaths.size, offloadable: p.chosen.size, bytes: p.removedBytes }));
    if (args.includes('--apply-local-test')) await applyOffload(site, p);
    return;
  }
  if (!['verify', 'offload'].includes(action)) throw Error('Usage: pages-media.mjs snapshot | audit --site DIR --manifest FILE | verify | offload --site DIR');
  const configuration = JSON.parse(await readFile(path.join(ROOT, 'content/quality-baselines/pages-media.json'), 'utf8'));
  const { origin, manifest_sha256: expected } = configuration;
  const records = await fetchPinnedManifest(origin, expected);
  if (action === 'verify') return verifyMirror(origin, records, args.includes('--all'));
  const p = await planOffload(site, records, origin);
  await verifyMirror(origin, p.chosen);
  await applyOffload(site, p, origin);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(e => { console.error(e.message); process.exitCode = 1; });
