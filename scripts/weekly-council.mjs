// Feed editorial leads into the existing weekly report. Never publish agenda text.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { compareAgenda, latestDocuments, collectAgenda } from './jc-local-news.mjs';

const key = '@council-duesseldorf-v1';
const notices = 'https://www.duesseldorf.de/bekanntmachungen';
const execute = promisify(execFile);
const digest = value => createHash('sha256').update(value).digest('hex');
const heading = '\n## デュッセルドルフの市議会 / Düsseldorf council\n\n[公示一覧 / Official notices](' + notices + ')　';
const topics = {
  waste: 'ごみ収集 / Waste', parking: '駐車 / Parking', certificate: '戸籍局 / Registry',
  transit: '交通 / Transport', utilities: '公共サービス / Utilities', culture: '文化 / Culture',
  housing: '住宅・家賃 / Housing and rents', citizen: '市民窓口・外国人局 / Resident services and immigration office',
  family: '教育・子育て / Education and childcare'
};

// Pass only the executable search path and locale to the extractor. Never log
// subprocess errors or output. Either could contain text from the source PDF.
async function collect() {
  const env = { PATH: process.env.PATH, LANG: 'C.UTF-8' };
  try { await execute('pdftotext', ['-v'], { env, timeout: 3000 }); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const res = await fetch(notices, {redirect:'error', signal: AbortSignal.timeout(15000)});
    if (!res.ok) throw Error();
    const parts = [];
    let bytes = 0;
    for await (const chunk of res.body) {
      if ((bytes += chunk.length) > 4000000) throw Error();
      parts.push(chunk);
    }
    const docs = latestDocuments(Buffer.concat(parts).toString('utf8'));
    if (!docs.some(d => !d.supplement) || docs.length > 10) throw Error();
    return { documents: docs };
  }
  return { rows: await collectAgenda() };
}

function redact({meeting, file, top, topic, title, status}) {
  if (!/^\d{4}-\d\d-\d\d$/.test(meeting) || !/^[A-ZÄÖÜ]{2,9}\/\d{1,5}\/\d{4}(?:\/\d+)?$/.test(file)
      || !/^\d+(?:\.\d+)*$/.test(top) || !Object.hasOwn(topics, topic) || typeof title !== 'string'
      || !['agenda-only', 'withdrawn'].includes(status)) throw Error();
  return { meeting, file, top, topic, status, title: digest(title) };
}

export async function weeklyCouncil(previous, nextState, report, read = collect) {
  const old = previous[key] || {};
  if (previous[key]) nextState[key] = old;
  try {
    const { rows, documents } = await read();
    if (documents) {
      // No Poppler on runner. Detect new PDF links, retaining the last full comparison.
      const id = digest(JSON.stringify(documents));
      const meeting = documents[0].meeting;
      if (!/^\d{4}-\d\d-\d\d$/.test(meeting)) throw Error();
      nextState[key] = { ...old, documentId: id };
      report.council = { status: 'index-only', meeting, count: documents.length };
      return old.documentId === id ? '' : heading + meeting +
        '　新しい公示。PDFを手動確認してください。 / New listing. Check PDFs manually (pdftotext unavailable).\n';
    }
    if (!Array.isArray(rows)) throw Error();
    if (!rows.length) {
      report.council = { status: 'no-matching-topics' };
      return '';
    }
    const {snapshot, changes} = compareAgenda(rows.map(redact), old.snapshot);
    const leads = changes.map(({ title, ...row }) => row);
    nextState[key] = { snapshot };
    report.council = { status: 'review-only', changes: leads };
    if (!leads.length) return '';
    const lines = leads.slice(0, 15).map(row =>
      '- [ ] ' + row.meeting + ' · TOP ' + row.top + ' · ' + row.file + ' · ' + topics[row.topic] +
      ' · ' + (row.status === 'withdrawn' ? '取下げ / Withdrawn' : row.change));
    if (leads.length > lines.length) lines.push('ほか / More in city notices · ' + (leads.length - lines.length));
    return heading + '議題の確認候補（決定前を含む） / Agenda items for review, not confirmed decisions.\n\n' +
      lines.join('\n') + '\n';
  } catch {
    // No zero-change signal or replacement snapshot on partial or failed fetches.
    report.council = { status: 'unavailable' };
    return heading + '取得・照合できません。 / Check unavailable. Previous snapshot retained.\n';
  }
}
