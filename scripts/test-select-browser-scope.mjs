import test from "node:test";
import assert from "node:assert/strict";
import { classifyBrowserChanges as classify, parseNameStatus, changedIndexUrls, changedPhotoCreditPaths, PHOTO_CREDITS, selectTestFiles, ARTICLE_SPEC, changedRegistryUrls, changedSitemapLastmodUrls, pullRequestDiffBase } from "./select-browser-scope.mjs";

const records = [
  { published: true, url: "/germany/ja/events/koeln/", markdown_path: "/content/events/koeln.md" },
  { published: true, url: "/germany/ja/living/berlin/", markdown_path: "/content/living/berlin.md", guide_scope: "country" },
  { published: false, url: "/germany/ja/events/draft/", markdown_path: "/content/events/draft.md" }
];
const ja = "germany/ja/events/koeln/index.html", en = "germany/en/events/koeln/index.html";
const map = "assets/images/events/koeln-map.webp";
const changed = (path, status = "M") => ({ path, status });
test("NUL-delimited git diff parsing preserves spaces and rejects malformed records", () => {
  assert.deepEqual(parseNameStatus("M\0a b\0A\0x\0"), [changed("a b"), changed("x", "A")]);
  assert.throws(() => parseNameStatus("M\0x"));
});
test("existing article and both generated editions select both routes", () => {
  const p = classify([changed("content/events/koeln.md"), changed("content/english/events/koeln.json"), changed(ja), changed(en)], records);
  assert.equal(p.mode, "article");
  assert.deepEqual(p.routes.map(r => r.url), ["/germany/en/events/koeln/", "/germany/ja/events/koeln/"]);
});
test("raster changes resolve real article consumers even without article changes", () => {
  const p = classify([changed(map)], records, {[map]: [ja, en, "germany/ja/events/index.html", "content/registry/events.json"]});
  assert.equal(p.mode, "article");
  assert.equal(p.routes.length, 3);
  assert.deepEqual(p.assets, [map]);
});
test("an added map with existing article edits selects its actual consumer", () => {
  assert.equal(classify([changed(map, "A"), changed(ja)], records, {[map]: [ja]}).mode, "article");
});
test("unreferenced or shared images, and non-raster changes, fail closed", () => {
  for (const refs of [[], ["docs/example.md"], [ja, "assets/js/shared.js"], [ja, "templates/article.html"]]) {
    assert.equal(classify([changed(map)], records, {[map]: refs}).mode, "full");
  }
  for (const p of ["assets/images/brand/logo.webp", "assets/images/events/map.svg", "assets/images/events/map.gif"]) {
    assert.equal(classify([changed(p)], records).mode, "full");
  }
});
test("shared code, registry, workflow, auth, translation of unknown route and new article force full", () => {
  for (const p of ["assets/css/site.css", "assets/js/site.js", "supabase/schema.sql", "apps-script/Code.gs",
    "content/registry/events.json", ".github/workflows/validate-content.yml", "scripts/browser-tests/cologne-guide.mobile.spec.mjs",
    "content/english/shared.json", "content/events/draft.md", "germany/ja/events/index.html"]) {
    assert.equal(classify([changed(ja), changed(p)], records).mode, "full", p);
  }
  assert.equal(classify([changed("content/events/koeln.md", "A")], records).mode, "full");
  assert.equal(classify([changed(map, "D")], records).mode, "full");
  assert.equal(classify([], records).mode, "full");
});
test("index changes only to existing impacted rows are allowed; reorder and unrelated rows are not", () => {
  const idx = "assets/data/search-index.json";
  const urls = [records[0].url, records[1].url];
  assert.deepEqual(changedIndexUrls([{url:urls[0],title:"a"}], [{url:urls[0],title:"b"}]), [urls[0]]);
  assert.equal(changedIndexUrls([{url:urls[0]}], [{url:urls[1]}]), null);
  assert.equal(changedIndexUrls([], [{url:urls[1]}]), null);
  assert.equal(classify([changed(ja), changed(idx)], records, {}, {[idx]: [urls[0]]}).mode, "article");
  assert.equal(classify([changed(ja), changed(idx)], records, {}, {[idx]: [urls[1]]}).mode, "full");
  assert.equal(classify([changed(ja), changed(idx)], records, {}, {[idx]: null}).mode, "full");
});
test("affected test files, core browse smoke and country-specific suites are retained", () => {
  const p = classify([changed("content/living/berlin.md")], records);
  const specs = {[ARTICLE_SPEC]: "", "browse-views.desktop.spec.mjs": "", "berlin.mobile.spec.mjs": "berlin",
    "country-travel.desktop.spec.mjs": "registry lookup", "country-travel.mobile.spec.mjs": "registry lookup",
    "unrelated.desktop.spec.mjs": "other"};
  assert.deepEqual(selectTestFiles(p, specs), [ "berlin.mobile.spec.mjs", "browse-views.desktop.spec.mjs",
    ARTICLE_SPEC, "country-travel.desktop.spec.mjs", "country-travel.mobile.spec.mjs" ].sort());
  assert.equal(selectTestFiles(p, {}), null);
});
test("large or ambiguous changes are never selective", () => {
  const wide = Array.from({length: 7}, (_, i) => ({published: true, url:"/germany/ja/events/c"+i+"/", markdown_path:"/content/events/c"+i+".md"}));
  assert.equal(classify(wide.map(r => changed(r.markdown_path.slice(1))), wide).mode, "full");
  assert.equal(classify([changed(ja)], [...records, records[0]]).mode, "full");
});

test("many photos with known consumers stay scoped to the article", () => {
  const photos = Array.from({ length: 45 }, (_, i) => `assets/images/events/koeln-${i}.webp`);
  const refs = Object.fromEntries(photos.map(photo => [photo, [ja, en]]));
  const result = classify(photos.map(photo => changed(photo, "A")), records, refs);
  assert.equal(result.mode, "article");
  assert.equal(result.assets.length, 45);
  delete refs[photos[0]];
  assert.equal(classify(photos.map(photo => changed(photo, "A")), records, refs).mode, "full");
});

test("photo credit edits only select consumers of affected photos", () => {
  const catalog = images => ({ schema_version: 1, images });
  const credit = {
    source_name: "Source", source_url: "https://example.com/image", author: "Author",
    license: "CC BY 4.0", license_url: "https://example.com/license", modifications: "Crop"
  };
  const shared = "assets/images/events/another.webp";
  const before = catalog([{ ...credit, files: ["/" + map] }]);
  const after = catalog([{ ...credit, files: ["/" + map, "/" + shared] }]);
  const creditPaths = changedPhotoCreditPaths(before, after);
  const changes = [changed(PHOTO_CREDITS)];
  assert.deepEqual(creditPaths, [shared]);
  assert.equal(classify(changes, records, { [shared]: [ja] }, {}, creditPaths).mode, "article");
  assert.equal(classify(changes, records, { [shared]: [ja, "assets/js/shared.js"] }, {}, creditPaths).mode, "full");
  assert.equal(classify(changes, records).mode, "full");
});

test("Cologne gallery payloads and their image variants resolve the bilingual guide", () => {
  const guide = {
    published: true,
    url: "/germany/ja/events/cologne-christmas-markets-2026-guide/",
    markdown_path: "/content/events/cologne-christmas-markets-2026-guide.md"
  };
  const galleries = ["ja", "en"].map(locale => `assets/data/cologne-venue-galleries-${locale}.json`);
  const result = classify([...galleries.map(file => changed(file)), changed(map, "A")], [guide], {
    [map]: [...galleries, PHOTO_CREDITS]
  });
  assert.equal(result.mode, "article");
  assert.equal(result.routes.length, 2);
  assert.equal(classify([changed("assets/data/other-gallery.json")], [guide]).mode, "full");
});

test("existing article date and sitemap changes are scoped only to proven routes", () => {
  const registry = "content/registry/events.json";
  const article = { ...records[0], id: "E001", updated_at: "2026-12-01", review: { status: "reviewed", last_reviewed_at: "2026-12-01" } };
  const reviewed = { ...article, updated_at: "2026-12-15", review: { ...article.review, last_reviewed_at: "2026-12-15" } };
  assert.equal(changedRegistryUrls([article], [{ ...reviewed, review: { ...reviewed.review, status: "needs_review" } }]), null);
  const urls = changedRegistryUrls([article], [reviewed]);
  assert.deepEqual(urls, [article.url]);
  const sitemap = date => `<urlset><url><loc>https://j-connect-global.com${article.url}</loc><lastmod>${date}</lastmod></url></urlset>`;
  const dates = changedSitemapLastmodUrls(sitemap(article.updated_at), sitemap(reviewed.updated_at));
  assert.deepEqual(dates, [article.url]);
  assert.equal(classify([changed(ja), changed(registry), changed("sitemap.xml")], [reviewed],
    {}, {}, null, { [registry]: urls }, dates).mode, "article");
  assert.equal(classify([changed(registry)], [reviewed],
    {}, {}, null, { [registry]: urls }).mode, "full");
  assert.equal(changedSitemapLastmodUrls(sitemap(article.updated_at), sitemap(reviewed.updated_at)
    .replace(article.url, "/germany/ja/events/other/")), null);
});

test("shared registry changes and row additions fail closed", () => {
  const article = { ...records[0], id: "E001" };
  for (const edit of [{ published: false }, { category: "other" }, { url: "/other/" }, { updated_at: "invalid" }]) {
    assert.equal(changedRegistryUrls([article], [{ ...article, ...edit }]), null);
  }
  assert.equal(changedRegistryUrls([article], [article, { ...article, id: "E002" }]), null);
});

test("PR diff uses the actual first parent only when the second parent is the event head", () => {
  const actualBase = "a".repeat(40), eventHead = "b".repeat(40), unrelated = "c".repeat(40);
  assert.equal(pullRequestDiffBase([actualBase, eventHead], eventHead), actualBase);
  assert.equal(pullRequestDiffBase([actualBase, unrelated], eventHead), null);
  assert.equal(pullRequestDiffBase([actualBase], eventHead), null);
  assert.equal(pullRequestDiffBase([actualBase, eventHead, unrelated], eventHead), null);
});
