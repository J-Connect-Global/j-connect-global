// Article chronology must never be driven by a generic edit or verification date.
// A news explainer may acquire a later, materially new milestone; use an explicit
// dated event already documented in the article, not the day a batch was edited.
// These are editorial subject dates, not replacements for datePublished.
const NEWS_MILESTONES = Object.freeze({
  'sugar-drink-tax-germany-2027': '2026-12-18', // Bundesrat resolution described in the lead.
  'pflegeversicherung-reform-2027': '2026-12-18', // Bundesrat procedure completed.
  'germany-rent-law-reform-furnished-2026': '2026-12-17', // Bundestag vote.
  'wohngeld-reform-2027': '2026-12-23', // Law published.
  'germany-inflation-october-2026': '2026-11-17', // Correction to the official October statistic.
  'health-insurance-zusatzbeitrag-2027': '2026-10-30' // Official announcement.
});

export function articleArchiveDate(item) {
  const date = String(item?.published_at || '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '';
}

export function newsHasTopicDate(item) {
  const publication = articleArchiveDate(item);
  const event = NEWS_MILESTONES[item?.slug];
  // The documented milestone must have occurred and been covered by the article.
  const updated = String(item?.source_updated_at || item?.updated_at || '').slice(0, 10);
  return Boolean(item?.content_type === 'news' && publication && event && event > publication && event <= updated);
}

export function newsArchiveDate(item) {
  return newsHasTopicDate(item) ? NEWS_MILESTONES[item.slug] : articleArchiveDate(item);
}
