/**
 * Newsroom candidate discovery, no credentials, no AI calls, no publication.
 * node scripts/jc-local-news.mjs --live [--previous last.json] > candidate.json
 * node scripts/jc-local-news.mjs --text agenda.txt [--previous last.json]
 * --live uses Poppler pdftotext and the latest meeting's official public PDFs.
 * Use --text with UTF-8 output of pdftotext -layout for offline review.
 * Keep reports outside the published site. Verify decisions in city notices.
 */
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';

const notices = 'https://www.duesseldorf.de/bekanntmachungen';
const origin = new URL(notices).origin;
const categories = [
  ['parking', /bewohnerpark|parkausweis|parkgebühr/i, '住民用駐車許可・駐車料金', 'Resident permits and parking charges'],
  ['waste', /abfall|restmüll|müllabfuhr/i, 'ごみ収集', 'Waste collection'],
  ['certificate', /standesamt|personenstand|personenstands/i, '戸籍局', 'Registry office'],
  ['transit', /mobilität|stadtbahn|straßenbahn|verkehr|radweg|radwege/i, '交通', 'Transport'],
  ['family', /schule|kita\b|kindertages|elternbeitr/i, '教育・子育て', 'Schools and childcare'],
  ['utilities', /abwasser|entwässerung|straßenreinigung/i, '下水道・道路清掃', 'Wastewater and street cleaning'],
  ['housing', /wohnungsbau|wohngeld|wohnberechtigungsschein|wohnraum|mietspiegel|sozialwohnung/i, '住宅・家賃', 'Housing and rents'],
  ['citizen', /aufenthaltstitel|einbürgerung|reisepass|personalausweis|bürgerbüro|bürgeramt|einwohnermelde|ausländerbehörde/i, '市民窓口・外国人局', 'Resident services and immigration office'],
  ['culture', /theater|museum|bibliothek|kultur/i, '文化', 'Culture']
];

// Conservative nearest-example classifier for short public titles outside
// the exact vocabulary. Leave ambiguous cases out of the weekly shortlist.
const examples=[
  ['housing','Bezahlbare Wohnungen schaffen'],['housing','Förderung von Mietwohnungen'],
  ['citizen','Öffnungszeiten der Bürgerdienste'],['citizen','Termine im Einwohnermeldeamt'],
  ['family','Betreuung in Kindergärten'],['family','Ausbau der Ganztagsbetreuung'],
  ['transit','Sperrung von Straßen'],['transit','Änderung der Buslinien'],
  ['waste','Entsorgung von Sperrmüll'],['waste','Abholung der Wertstofftonnen']
];
function words(text){
  return new Set((text.toLowerCase().match(/[a-zäöüß]{4,}/g)||[]).filter(w=>!['eine','einer','eines','sowie','durch'].includes(w)));
}
const prototypes=examples.map(([topic,text])=>[topic,words(text)]);
function closestTopic(title){
  const tokens=words(title);
  const hits=prototypes.map(([topic,sample])=>{
    const shared=[...sample].filter(w=>tokens.has(w)).length;
    return {topic,score:shared>=2?shared/Math.sqrt(tokens.size*sample.size):0};
  }).sort((a,b)=>b.score-a.score);
  const best=hits[0];
  if(best.score<0.6||hits.some(h=>h.topic!==best.topic&&best.score-h.score<0.12))return;
  return categories.find(([key])=>key===best.topic);
}

function validDate(dd, mm, yyyy) {
  const iso = yyyy + '-' + mm + '-' + dd;
  const parsed = new Date(iso);
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === iso ? iso : null;
}

// Restrict downloads to council agenda PDFs, excluding official service of
// personal notices and non-council material carried in the same index.
export function latestDocuments(html) {
  const docs = new Map();
  for (const match of html.matchAll(/<a\b[^>]*?\shref\s*=\s*["']([^"']+)["']/gi)) {
    let url;
    try { url = new URL(match[1], notices); } catch { continue; }
    if (url.origin !== origin || url.username || url.password) continue;
    const item = url.pathname.match(/^\/fileadmin\/Amt13\/bekanntmachungen\/\d{4}\/\d{2}_\d{2}\/(?:\d+_)*(TO|Nachlieferung)_RAT_(\d\d)_?(\d\d)_?(\d{4})[a-z0-9_.-]*\.pdf$/i);
    if (!item) continue;
    const meeting = validDate(item[2], item[3], item[4]);
    if (!meeting) continue;
    const href = origin + url.pathname;
    docs.set(href, { url: href, meeting, supplement: item[1].toUpperCase() !== 'TO' });
  }
  const newest = Array.from(docs.values()).map(d => d.meeting).sort().at(-1);
  return [...docs.values()].filter(d => d.meeting === newest)
    .sort((a, b) => Number(a.supplement) - Number(b.supplement) || a.url.localeCompare(b.url));
}

export function extractAgenda(text, meta = {}) {
  const input = text.normalize('NFC').replace(/\u00ad/g, '').replace(/\r\n?/g, '\n')
    .replace(/^(\s*(?:NÖ\s*)?\d+(?:\.\d+)*)\s*\n\s*(?:\(neu\)\s*)?(?=[A-ZÄÖÜ]{2,9}\/\d{1,5}\/\d{4})/gm, '$1 ')
    .replace(/Tagesordnung\s+((?:nicht)?öffentlicher)\s+Teil/gi, 'Tagesordnung $1 Teil');
  const date = input.match(/(\d{2})\.(\d{2})\.(\d{4})\s+um\s+\d{1,2}:\d{2}/i);
  const meeting = date && validDate(date[1], date[2], date[3]);
  if (!meeting || (meta.meeting && meta.meeting !== meeting)) throw Error('Council meeting date missing or inconsistent');
  const supplement = /Nachlieferung\s+zur\s+Tagesordnung/i.test(input);
  let inPublic = supplement;
  let foundSection = supplement;
  let current = null;
  let skip = false;
  const rows = [];
  for (const raw of input.split('\n')) {
    const line = raw.trim().replace(/\s+/g, ' ');
    if (/^Tagesordnung (nicht)?öffentlicher Teil/i.test(line)) {
      inPublic = !/^Tagesordnung nicht/i.test(line);
      foundSection ||= inPublic;
      current = null;
      skip = false;
      continue;
    }
    if (!inPublic || !line || /^(?:TOP Vorlage|Seite \d|Zeitpunkt der Veröffentlichung|www\.|Dr\.|Oberbürgermeister)/i.test(line)) continue;
    if (/^(?:NÖ|NÖT|Nichtöffentlich)/i.test(line)) {
      current = null;
      skip = /^NÖ$/i.test(line);
      continue;
    }
    const match = line.match(/^(?:Ö\s*)?(\d+(?:\.\d+)*)\s+(?:\(neu\)\s*)?([A-ZÄÖÜ]{2,9}\/\d{1,5}\/\d{4}(?:\/\d+)?)(?:\s+(.*))?$/);
    if (match) {
      current = null;
      if (skip) { skip = false; continue; }
      current = { top: match[1], file: match[2], title: match[3] || '' };
      rows.push(current);
    } else if (/^\d+(?:\.\d+)*\s+\D/.test(line)) {
      current = null;
    } else if (current) {
      current.title += ' ' + line.replace(/^\(neu\)\s*/, '');
    }
  }
  if (!foundSection || !rows.length) throw Error('Public agenda format not recognised; review the PDF manually');
  const entries = [];
  for (const row of rows) {
    const title = row.title.trim();
    const category = categories.find(([, pattern]) => pattern.test(title)) || closestTopic(title);
    if (!category || !title) continue;
    entries.push({
      meeting, top: row.top, file: row.file, title: title.slice(0, 480), url: meta.url || null,
      topic: category[0], ja: category[2], en: category[3],
      status: /zurückgezogen/i.test(title) ? 'withdrawn' : 'agenda-only'
    });
  }
  return entries;
}

export function compareAgenda(rows, previous = []) {
  const id = row => [row.meeting, row.top, row.file].join('|');
  const old = new Map(previous.map(row => [id(row), row]));
  const snapshot = [...new Map(rows.map(row => [id(row), row])).values()];
  const changes = [];
  for (const item of snapshot) {
    const before = old.get(id(item));
    if (before && item.title === before.title && item.status === before.status && item.topic === before.topic) continue;
    const baseId = item.file.split('/').slice(0, 3).join('/');
    const revision = [...previous, ...snapshot].some(row =>
      row.meeting === item.meeting && row.file.split('/').slice(0, 3).join('/') === baseId &&
      Number(row.file.split('/')[3] || 0) < Number(item.file.split('/')[3] || 0));
    const followUp = previous.some(row => row.meeting < item.meeting &&
      row.file.split('/').slice(0, 3).join('/') === baseId);
    changes.push({ ...item, change: before ? 'changed' : revision ? 'revision' : followUp ? 'follow-up' : 'new' });
  }
  return { reviewOnly: true, source: notices, snapshot, changes };
}

async function download(url, maxSize) {
  const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw Error('City document unavailable (' + res.status + ')');
  const chunks = [];
  let size = 0;
  for await (const chunk of res.body) {
    size += chunk.length;
    if (size > maxSize) throw Error('City document size limit exceeded');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export async function collectAgenda() {
  const rows = [];
  const docs = latestDocuments((await download(notices, 4e6)).toString('utf8'));
  if (!docs.length || docs.length > 10 || docs.every(d => d.supplement)) throw Error('Check the council notices page manually');
  for (const doc of docs) {
    const input = await download(doc.url, 12e6);
    if (input.toString('ascii', 0, 5) !== '%PDF-') throw Error('Expected council PDF');
    const result = spawnSync('pdftotext', ['-layout', '-nopgbrk', '-enc', 'UTF-8', '-', '-'],
      { env: { PATH: process.env.PATH, LANG: 'C.UTF-8' }, input, encoding: 'utf8', timeout: 15000, maxBuffer: 3e6 });
    if (result.status !== 0) throw Error('PDF extraction failed. Check Poppler pdftotext.');
    rows.push(...extractAgenda(result.stdout, doc));
  }
  return rows;
}

async function main() {
  const { values } = parseArgs({ options: {
    live: { type: 'boolean' }, text: { type: 'string' }, previous: { type: 'string' }
  } });
  if (!!values.live === !!values.text) throw Error('Choose --live or --text agenda.txt');
  const old = values.previous ? JSON.parse(await readFile(values.previous, 'utf8')).snapshot : [];
  if (!Array.isArray(old)) throw Error('Invalid previous snapshot');
  const rows = values.live ? await collectAgenda() : extractAgenda(await readFile(values.text, 'utf8'));
  console.log(JSON.stringify(compareAgenda(rows, old), null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
