import assert from 'node:assert/strict';
import { headerNewsTopic } from './header-navigation.mjs';
import { findMetadataRegressions } from './check-content-metadata-regression.mjs';
import { mergeRegistryEntryFromFrontMatter, parseFrontMatter } from './sync-content-frontmatter.mjs';

function markdown(fields) {
  return `---\n${Object.entries(fields).map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join('\n')}\n---\n`;
}

const base = markdown({ last_verified: '2026-07-16', updated_at: '2026-07-16' });
const regressed = markdown({ last_verified: '2026-06-29', updated_at: '2026-06-29' });
const advanced = markdown({ last_verified: '2026-07-17', updated_at: '2026-07-16' });
const paths = ['content/example.md'];
const readers = {
  baseRef: 'origin/main',
  paths,
  readBase: () => base
};

assert.deepEqual(
  findMetadataRegressions({ ...readers, readHead: () => regressed }),
  [
    { path: paths[0], field: 'last_verified', base_value: '2026-07-16', head_value: '2026-06-29' },
    { path: paths[0], field: 'updated_at', base_value: '2026-07-16', head_value: '2026-06-29' }
  ]
);
assert.deepEqual(findMetadataRegressions({ ...readers, readHead: () => advanced }), []);
assert.deepEqual(
  findMetadataRegressions({ ...readers, readHead: () => markdown({ last_verified: '2026-07-16' }) }),
  [{ path: paths[0], field: 'updated_at', base_value: '2026-07-16', head_value: '' }]
);
assert.deepEqual(findMetadataRegressions({
  ...readers,
  readHead: () => regressed,
  allowlist: [
    { path: paths[0], field: 'last_verified', base_value: '2026-07-16', head_value: '2026-06-29', reason: 'Documented correction' },
    { path: paths[0], field: 'updated_at', base_value: '2026-07-16', head_value: '2026-06-29', reason: 'Documented correction' }
  ]
}), []);

const frontMatter = parseFrontMatter(`---
id: "L001"
title: "Human-edited title"
slug: "example"
category: "行政手続き"
summary: "Specific summary"
status: "published"
published: true
published_at: "2026-06-01"
updated_at: "2026-07-16"
last_verified: "2026-07-16"
next_review: "2027-07-16"
canonical_url: "/example/"
tags: ["specific","human"]
related_articles: ["related-one"]
official_sources:
  - title: "Current official source"
    url: "https://example.org/current"
---`);
const merged = mergeRegistryEntryFromFrontMatter({
  id: 'L001', title: 'Old registry title', slug: 'example', category: 'old', summary: 'old',
  status: 'published', published: true, published_at: '2026-06-01', updated_at: '2026-06-01',
  last_verified: '2026-06-01', canonical_url: '/example/', tags: ['old'],
  related_articles: [], official_sources: [{ title: 'Stale registry source', url: 'https://example.org/stale' }],
  home_visible: true,
  review: { status: 'reviewed', last_reviewed_at: '2026-06-01', next_review_due: '2027-06-01' }
}, frontMatter);
assert.equal(merged.title, 'Human-edited title');
assert.equal(merged.home_visible, true);
assert.deepEqual(merged.tags, ['specific', 'human']);
assert.deepEqual(merged.official_sources, [
  { title: 'Current official source', url: 'https://example.org/current' }
]);
assert.equal(merged.review.last_reviewed_at, '2026-07-16');
assert.equal(merged.review.next_review_due, '2027-07-16');

// Publication of a housing-benefit reform must not move it out of the Rules filter.
assert.equal(headerNewsTopic({ title: '住宅手当改正案を連邦議会が可決' }), 'admin');
assert.equal(headerNewsTopic({ title: '住宅手当改正法が公布' }), 'admin');

console.log('Content metadata synchronization and regression tests passed.');

// Bulk editing and verification cannot turn old articles into new news.
{
  const { articleArchiveDate, newsArchiveDate, newsHasTopicDate } = await import('./article-archive-dates.mjs');
  const summer = { content_type: 'news', slug: 'europe-heatwave-basic-checks', published_at: '2026-06-28', updated_at: '2026-12-27', last_verified: '2026-12-27' };
  assert.equal(articleArchiveDate(summer), '2026-06-28');
  assert.equal(newsArchiveDate(summer), '2026-06-28');
  assert.equal(newsArchiveDate({ ...summer, published_at: '2026-08-01', updated_at: '2027-01-01' }), '2026-08-01');
  assert.equal(newsArchiveDate({ ...summer, published_at: '' }), '');
  const newMilestone = { content_type: 'news', slug: 'pflegeversicherung-reform-2027', published_at: '2026-10-29', source_updated_at: '2026-12-27' };
  assert.equal(newsArchiveDate(newMilestone), '2026-12-18');
  assert.equal(newsHasTopicDate(newMilestone), true);
  assert.equal(articleArchiveDate(newMilestone), '2026-10-29');
  assert.equal(newsArchiveDate({ ...newMilestone, source_updated_at: '2026-12-10' }), '2026-10-29');
}

// Audit the generated cards in both languages, not only the pure date helper.
{
  const { readFileSync } = await import('node:fs');
  const { articleArchiveDate, newsArchiveDate } = await import('./article-archive-dates.mjs');
  const read = relative => readFileSync(new URL('../' + relative, import.meta.url), 'utf8');
  const entries = ['events', 'living', 'learn-german'].flatMap(type => JSON.parse(read('content/registry/' + type + '.json')));
  const bySlug = new Map(entries.map(item => [item.slug, item]));
  const lookup = card => {
    const path = card.match(/href="\/germany\/(?:ja|en)\/(?:events|living|learn-german)\/(?:news\/|columns\/)?([^"/]+)\/"/)?.[1];
    const item = bySlug.get(path);
    assert.ok(item, 'Unknown article card: ' + path);
    return item;
  };
  const descending = dates => dates.forEach((value, i) => {
    if (i) assert.ok(dates[i - 1] >= value, 'Archive is not chronological: ' + dates[i - 1] + ' < ' + value);
  });
  const attribute = (card, name) => card.match(new RegExp(name + '="([^"]*)"'))?.[1];
  for (const language of ['ja', 'en']) {
    const dir = 'germany/' + language + '/';
    const newsCards = [...read(dir + 'events/index.html').matchAll(/<article\b[^>]*\bdata-news-card\b[\s\S]*?<\/article>/g)].map(match => match[0]);
    assert.ok(newsCards.length > 0);
    const newsDates = newsCards.map(card => {
      const date = newsArchiveDate(lookup(card));
      assert.equal(attribute(card, 'data-news-date'), date);
      assert.equal(attribute(card, 'datetime'), date);
      return date;
    });
    descending(newsDates);
    const livingCards = [...read(dir + 'living/index.html').matchAll(/<article\b[^>]*\bdata-living-card\b[\s\S]*?<\/article>/g)].map(match => match[0]);
    assert.ok(livingCards.length > 0);
    descending(livingCards.map(card => {
      const date = articleArchiveDate(lookup(card));
      assert.equal(attribute(card, 'data-published'), date);
      return date;
    }));
    const phraseCards = [...read(dir + 'learn-german/index.html').matchAll(/<article\b[^>]*\bdata-learn-article-card\b[\s\S]*?<\/article>/g)].map(match => match[0]);
    assert.ok(phraseCards.length > 0);
    for (const card of phraseCards) assert.equal(attribute(card, 'datetime'), articleArchiveDate(lookup(card)));
    const homeCards = [...read(dir + 'index.html').matchAll(/<a class="home-news-item" href="[^"]+">[\s\S]*?<\/a>/g)].map(match => match[0]);
    assert.ok(homeCards.length > 0);
    for (const card of homeCards) assert.equal(attribute(card, 'datetime'), newsArchiveDate(lookup(card)));
  }
  assert.match(read('assets/js/life-guide.js'), /const date = fields\.published;/);
}
