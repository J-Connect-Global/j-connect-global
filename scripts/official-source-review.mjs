// The source monitor flags evidence for bilingual review. No automatic publication.
import { createHash } from 'node:crypto';

const digest = value => createHash('sha256').update(value).digest('hex');
const excerptLength = 6000;
const metadata = /(?:\b(?:stand|zuletzt (?:aktualisiert|geändert)|last (?:modified|updated)|seitenstand)\b|最終更新(?:日時|日)?)\s*[:：]?\s*(?:\d{4}-\d{2}-\d{2}|\d{1,2}\.\d{1,2}\.\d{4}|\d{4}年\d{1,2}月\d{1,2}日)(?:(?:T|,?\s+)\d{1,2}:\d{2}(?::[\d.]+)?(?:Z|[+-]\d\d:\d\d)?(?:\s*Uhr)?)?/giu;
const stable = text => text.replace(metadata, ' ').replace(/\s+/g, ' ').trim();

// The v1 cache omitted numbers even in "Anmeldeschluss 15.01.2027".
// Compare the retained excerpt too on migration. Never flag a hash format change by itself.
function oldHash(text) {
  return digest(text.replace(/\b\d{1,2}\.\d{1,2}\.\d{2,4}\b/g, '')
    .replace(/\b\d{4}-\d{2}-\d{2}(T[\d:.+Z-]+)?\b/g, '')
    .replace(/\b\d{1,2}:\d{2}(:\d{2})?\b/g, ''));
}

const dates = /(?<!\d)(?:\d{4}[-/年]\d{1,2}[-/月]\d{1,2}日?|\d{1,2}\.\d{1,2}\.\d{4}|\d{1,2}月\d{1,2}日|\d{1,2} (?:January|February|March|April|May|June|July|August|September|October|November|December)(?: \d{4})?|\d{1,2}\. ?(?:Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)(?: \d{4})?|\d{1,2}\.\d{1,2}\.)(?!\d)/giu;
const times = /(?<!\d)(?:[01]?\d|2[0-4])(?::[0-5]\d(?:\s*Uhr)?|(?:\s*[–-]\s*\d{1,2})?\s*Uhr|時(?!間)(?:\d{1,2}分)?)(?!\d)/giu;
// Keep thousands groups intact on either side of the currency. A final separator
// with one or two digits is decimal, so 1.250,50 € compares equal to €1,250.50.
const valuePattern = '(?:\\d{1,3}(?:[., \\u00a0\\u202f]\\d{3})+|\\d+)(?:[.,]\\d{1,2})?(?!\\d)';
const amounts = new RegExp(
  '(?:€|\\bEUR\\b)\\s*' + valuePattern + '|(?<!\\d)' + valuePattern + '\\s*(?:€|Euro(?:s)?\\b|EUR\\b|ユーロ|%)',
  'giu'
);
export function prices(text) {
  return (text.match(amounts) || []).map(value => {
    const number = value.replace(/[^\d.,]/g, '').replace(/[.,](\d{1,2})$/, ':$1')
      .replace(/[.,]/g, '').replace(':', '.');
    return Number(number) + (value.includes('%') ? '%' : 'EUR');
  }).sort();
}

const exceptions = /(?:\b(?:außer|ausser|ausgenommen|geschlossen|abgesagt|ausgebucht|aufgehoben|vorübergehend geschlossen|sold out|fully booked|ausfall|fällt\s+aus|entfallen|gesperrt|sperrung|verlegt|verschoben|abgesperrt|cancelled|canceled|postponed|suspended|ruhetage?|betriebsferien|entfällt|abweichende|ausnahme|except|exceptions?|excluding|closed|closes?(?= (?:on|\d\d?\b)(?!:))|closures?|closing (?:on|days)|unless|exempt)\b|除く|除き|除い|費別|通行規制|特則|例外|臨時休業|休業|閉庁|休館|完売|受付終了|満席|中止|延期|運休|通行止め|対象外)/giu;
const proposals = /(?:\b(?:voraussichtlich|geplant|noch nicht beschlossen|noch offen|pending approval|subject to approval|entwurf|vorschlag|vorbehaltlich|proposed|planned|expected|draft|tentative)\b|(?<!滞在)予定(?!表)|審議中|承認待ち|見込み|未確定|法案|検討中)/giu;
const tokens = { date: dates, time: times, cost: amounts, exception: exceptions, proposal: proposals };
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);

export const reviewCases = {
  date: ['開始前・当日・終了翌日を確認', 'Check the day before, the effective date and the day after expiry.'],
  time: ['最終受付と閉館、例外時間を区別', 'Separate last admission from closing and holiday hours.'],
  cost: ['料金の対象・単位・免除を確認', 'Check eligible groups, units and exemptions.'],
  exception: ['通常日と例外日の対象窓口を比較', 'Compare ordinary and exceptional dates for the same office or service.'],
  proposal: ['議案・決定・施行を分けて確認', 'Distinguish a proposal, a decision and entry into force.'],
  text: ['原文と日英の要点・本文を照合', 'Compare the source with the summary and body in both languages.']
};

function extract(text) {
  return Object.fromEntries(Object.entries(tokens).map(([field, regex]) =>
    [field, (text.match(regex) || []).map(x => x.toLowerCase().replace(/\s+/g, ' '))]));
}

function snapshotValues(values) {
  // Retain bounded evidence. A digest covers long tables beyond the first 128 values.
  return Object.fromEntries(Object.entries(values).map(([key, list]) =>
    [key, { hash: digest(JSON.stringify(list)), items: list.slice(0, 128), count: list.length }]));
}

function differences(a, b) {
  const count = new Map();
  for (const token of b) count.set(token, (count.get(token) || 0) + 1);
  return a.filter(token => {
    if (!count.get(token)) return true;
    count.set(token, count.get(token) - 1);
    return false;
  }).slice(0, 6);
}

// Generate boundary cases only from complete, unambiguous and valid calendar dates.
// Never infer a missing year or label an unverified date as the effective date.
function boundaryProbes(raw) {
  const match = raw.match(/^(\d{4})[-/年](\d{1,2})[-/月](\d{1,2})日?$/);
  const local = raw.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (!match && !local) return [];
  const [year, month, day] = match ? match.slice(1) : local.slice(1).reverse();
  const dayValue = Date.UTC(+year, +month - 1, +day);
  const current = new Date(dayValue);
  if (current.getUTCDate() !== +day || current.getUTCMonth() !== +month - 1) return [];
  return [-1, 0, 1].map(offset => new Date(dayValue + offset * 86400000).toISOString().slice(0, 10));
}

export function inspectSource(previous, text, checkedAt) {
  const clean = stable(text);
  const state = {
    version: 2, checkedAt, hash: digest(clean), excerpt: text.slice(0, excerptLength),
    evidence: snapshotValues(extract(clean))
  };
  if (!previous?.hash) return { state };
  const migrated = previous.version !== 2;
  const before = stable(previous.excerpt || '');
  if (migrated) {
    const current = stable(state.excerpt);
    if (previous.hash === oldHash(text) && (!previous.excerpt || before === current)) return { state };
  } else if (previous.hash === state.hash) return { state };

  const left = migrated ? snapshotValues(extract(before)) : previous.evidence;
  const right = migrated ? snapshotValues(extract(stable(state.excerpt))) : state.evidence;
  const changes = [];
  for (const key of Object.keys(tokens)) {
    const a = left?.[key], b = right[key];
    if (!a || a.hash === b.hash) continue;
    changes.push({
      key, removed: differences(a.items, b.items), added: differences(b.items, a.items),
      limited: a.count > a.items.length || b.count > b.items.length || migrated
    });
  }
  const fields = changes.length ? changes.map(row => row.key) : ['text'];
  return {
    state,
    review: {
      status: 'needs_review', comparedWith: previous.checkedAt || null,
      scope: migrated ? 'legacy-excerpt' : 'full-text', fields, changes,
      probeDates: [...new Set((changes.find(x => x.key === 'date')?.added || []).flatMap(boundaryProbes))],
      cases: fields.map(field => ({ ja: reviewCases[field][0], en: reviewCases[field][1] }))
    }
  };
}

const months = ['january','february','march','april','may','june','july','august','september','october','november','december'];
const monthPattern = months.join('|');
const sharedMonth = new RegExp('\\b(\\d{1,2})(?: and | to |[–-])(\\d{1,2}) (' + monthPattern + ')\\b', 'gi');
const englishDmy = new RegExp('\\b(\\d{1,2}) (' + monthPattern + ')(?:,? (\\d{4}))?\\b', 'gi');
const englishMdy = new RegExp('\\b(' + monthPattern + ') (\\d{1,2})(?:,? (\\d{4}))?\\b', 'gi');
const pad = n => String(n).padStart(2, '0');
const day = (year, month, date) => (year ? year + '-' : '') + pad(month) + '-' + pad(date);

// Only compare explicit day-to-status pairs. Do not infer the meaning of an
// unlabelled date from its neighbours, or reduce mixed hours to one status.
function dayStatuses(text) {
  const result = new Map();
  function add(date, label) {
    const key = date.slice(-5);
    const value = /^(?:休業|閉庁|休館|定休日|休み|closed)$/i.test(label) ? 'closed' : 'open';
    if (!result.has(key)) result.set(key, value);
    else if (result.get(key) !== value) result.set(key, null);
  }
  for (const [,date, label] of text.matchAll(/(\d{2}-\d{2})(?:\([月火水木金土日]\))?(?:は|のみ)?\s*(休業|閉庁|休館|定休日|休み|営業|開館|開庁)/g)) add(date, label);
  for (const [,label, date] of text.matchAll(/\b(closed|open)\s+(?:on\s+)?((?:\d{4}-)?\d{2}-\d{2})\b/gi)) add(date, label);
  for (const [,date, label] of text.matchAll(/\b((?:\d{4}-)?\d{2}-\d{2})\s*(?::|is|–|-)?\s*\b(closed|open)\b/gi)) add(date, label);
  return result;
}

// Catalogs map each Japanese segment to its English edition. A mismatch is a review
// question, not proof of an error (the next segment can contain the missing detail).
function facts(text) {
  const normal = text.normalize('NFKC')
    .replace(sharedMonth, '$1 $3 and $2 $3')
    .replace(/(\d{1,2})月(\d{1,2})日?[・、〜~–-](\d{1,2})日/g, '$1月$2日、$1月$3日')
    .replace(/(\d{1,2})[〜～~–-](\d{1,2})時(?!間)/g, '$1時〜$2時')
    .replace(/€\s*(\d+)\s*[〜～~–-]\s*(\d+)/g, '€$1〜€$2')
    .replace(/(\d+)\s*[〜～~–-]\s*(\d+)\s*(?:€|ユーロ|euros?)/gi, '€$1〜€$2')
    .replace(englishDmy, (_, d, m, y) => day(y, months.indexOf(m.toLowerCase()) + 1, d))
    .replace(englishMdy, (_, m, d, y) => day(y, months.indexOf(m.toLowerCase()) + 1, d))
    .replace(/(?:(\d{4})年)?(\d{1,2})月(\d{1,2})日/g, (_, y, m, d) => day(y, m, d))
    .replace(/(\d{1,2})時(?!間|台)(?:(\d{1,2})分)?/g, (_, h, m) => pad(h) + ':' + pad(m || 0))
    .replace(/\b(\d{1,2})(?::(\d\d))?\s*([ap])\.?m\.?\b/gi, (_, h, m, half) =>
      pad(Number(h) % 12 + (half.toLowerCase() === 'p' ? 12 : 0)) + ':' + pad(m || 0));
  // The range's year may appear only before the first date in JA or after
  // the last date in EN. Compare calendar days and explicit year sets separately.
  const calendar = normal.match(/(?<![\d-])(?:\d{4}-)?(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])(?![\d-])/g) || [];
  const years = [...new Set(text.match(/(?<!\d)(?:19|20)\d{2}(?!\d)/g) || [])].sort();
  return {
    date: [years, calendar.map(v => v.slice(-5)).sort()],
    time: (normal.match(/\b\d{1,2}:\d\d\b/g) || []).map(v => v.padStart(5, '0')).sort(),
    cost: prices(normal), dayStatuses: dayStatuses(normal),
    exception: Boolean(normal.match(exceptions)), proposal: Boolean(normal.match(proposals))
  };
}

export function reviewCatalog(catalog) {
  const issues = [];
  for (const [ja, en] of Object.entries(catalog)) {
    if (typeof en !== 'string' || !en.trim()) continue;
    const left = facts(ja), right = facts(en);
    const fields = Object.keys(tokens).filter(key => !same(left[key], right[key]));
    for (const [date, status] of left.dayStatuses) {
      const translated = right.dayStatuses.get(date);
      if (status && translated && status !== translated && !fields.includes('exception')) fields.push('exception');
    }
    if (fields.length) issues.push({ fields, ja: ja.slice(0, 250), en: en.slice(0, 250) });
  }
  return issues;
}
