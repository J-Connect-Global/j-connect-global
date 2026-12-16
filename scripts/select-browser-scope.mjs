import { isDeepStrictEqual } from "node:util";
import { parseArticlePhotoCredits } from "./article-photo-credits.mjs";

// Conservative allowlist: anything not proven article-local runs the full suite.
export const ARTICLE_SPEC = "changed-articles.english-edition.mjs";
export const PHOTO_CREDITS = "content/article-photo-credits.json";
const raster = /^assets\/(?:img|images)\/(?:living|events)\/(?:[a-z0-9._-]+\/)*[a-z0-9._-]+\.(?:webp|png|jpe?g)$/;
const routePattern = /^\/germany\/ja\/(?:living|events)\/(?:[a-z0-9-]+\/)+$/;
const hubPattern = /^germany\/(?:ja|en)\/(?:index\.html|(?:living|events)\/(?:index\.html|(?:travel|columns)\/index\.html))$/;
// These generated gallery payloads are loaded only by the Cologne guide.
const galleryArticle = new Map(["ja", "en"].map(locale => [
  `assets/data/cologne-venue-galleries-${locale}.json`,
  `/germany/${locale}/events/cologne-christmas-markets-2026-guide/`
]));
export const registryPaths = ["content/registry/events.json", "content/registry/living.json"];
const articleDateFields = new Set(["last_verified", "last_reviewed_at", "updated_at"]);
const reviewDateFields = new Set(["last_reviewed_at", "next_review_due"]);
const isDate = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);

function onlyReviewDatesChanged(before, after) {
  return before && after && typeof before === "object" && typeof after === "object" &&
    !Array.isArray(before) && !Array.isArray(after) &&
    Object.keys({...before, ...after}).every(key =>
      isDeepStrictEqual(before[key], after[key]) || (reviewDateFields.has(key) && isDate(after[key])));
}
const referenceData = new Set([
  "content/registry/events.json", "content/registry/living.json",
  PHOTO_CREDITS, "data/tourism-route-overviews.json"
]);

export function changedPhotoCreditPaths(before, after) {
  function byPhoto(catalog) {
    return new Map([...parseArticlePhotoCredits(catalog)].map(([file, { files, ...credit }]) =>
      [file.slice(1), credit]));
  }
  const oldCredits = byPhoto(before);
  const newCredits = byPhoto(after);
  return [...new Set([...oldCredits.keys(), ...newCredits.keys()])].filter(file =>
    !isDeepStrictEqual(oldCredits.get(file), newCredits.get(file)));
}

export function parseNameStatus(raw) {
  if (!raw) return [];
  const tokens = raw.split("\0");
  if (tokens.pop() !== "" || tokens.length % 2 !== 0) throw new Error("invalid git name-status");
  const rows = [];
  for (let i = 0; i < tokens.length; i += 2) rows.push({ status: tokens[i], path: tokens[i + 1] });
  return rows;
}

export function classifyBrowserChanges(changes, records, references = {}, indexChanges = {}, creditPaths = null, registryChanges = {}, sitemapChanges = null) {
  const full = reason => ({ mode: "full", reason, routes: [], assets: [], slugs: [], country: false });
  if (!changes.length) return full("empty or broad diff");
  const byPath = new Map(), byRoute = new Map();
  for (const r of records) {
    if (!r.published || !routePattern.test(r.url || "") || !/^\/content\/(?:events|living)\/[a-z0-9/-]+\.md$/.test(r.markdown_path || "")) continue;
    const source = r.markdown_path.slice(1);
    const ja = r.url, en = ja.replace("/ja/", "/en/");
    const route = ja.slice(1);
    for (const p of [source, source.replace(/^content\//, "content/english/").replace(/\.md$/, ".json"),
      route + "index.html", en.slice(1) + "index.html"]) {
      if (byPath.has(p)) return full("ambiguous article registry");
      byPath.set(p, r);
    }
    byRoute.set(ja, r);
    byRoute.set(en, r);
  }
  const touched = new Set(), pages = new Set(), assets = new Set(), indices = [];
  const addArticle = r => { touched.add(r); pages.add(r.url); pages.add(r.url.replace("/ja/", "/en/")); };
  const metadataUrls = [];
  for (const { status, path } of changes) {
    if (status !== "M" && status !== "A") return full("deletion, rename or unsupported status: " + path);
    if (byPath.has(path) && status === "M") addArticle(byPath.get(path));
    else if (raster.test(path)) assets.add(path);
    else if (status === "M" && byRoute.has(galleryArticle.get(path))) addArticle(byRoute.get(galleryArticle.get(path)));
    else if (status === "M" && path === PHOTO_CREDITS && Array.isArray(creditPaths) && creditPaths.every(file => raster.test(file))) {
      for (const file of creditPaths) assets.add(file);
    }
    else if (status === "M" && ["assets/data/search-index.json", "assets/data/search-index-en.json"].includes(path)) indices.push(path);
    else if (status === "M" && registryPaths.includes(path) && Array.isArray(registryChanges[path])) {
      metadataUrls.push(...registryChanges[path]);
    } else if (status === "M" && path === "sitemap.xml" && Array.isArray(sitemapChanges)) {
      metadataUrls.push(...sitemapChanges);
    } else return full("shared or unclassified file: " + path);
  }
  for (const asset of assets) {
    const refs = references[asset];
    if (!Array.isArray(refs) || !refs.length) return full("unresolved asset references: " + asset);
    let articleHtml = false;
    for (const p of refs) {
      if (byPath.has(p)) {
        addArticle(byPath.get(p));
        if (/^germany\/(?:ja|en)\/.+\/index\.html$/.test(p)) articleHtml = true;
      } else if (byRoute.has(galleryArticle.get(p))) {
        addArticle(byRoute.get(galleryArticle.get(p)));
        articleHtml = true;
      } else if (hubPattern.test(p)) {
        pages.add("/" + p.slice(0, -"index.html".length));
      } else if (referenceData.has(p) || p.startsWith("docs/") || p.startsWith("scripts/browser-tests/")) {
        // Metadata and test references are permitted only with a real article HTML reference.
      } else return full("shared or unknown asset consumer: " + p);
    }
    if (!articleHtml) return full("asset not referenced by a published article: " + asset);
  }
  if (!metadataUrls.every(url => byRoute.has(url) && touched.has(byRoute.get(url)))) {
    return full("registry or sitemap changes outside affected articles");
  }
  for (const p of indices) {
    const urls = indexChanges[p];
    if (!Array.isArray(urls) || !urls.every(url => byRoute.has(url) && touched.has(byRoute.get(url)))) {
      return full("search index changes outside affected articles: " + p);
    }
  }
  if (!touched.size || pages.size > 12) return full("no proven article or too many affected routes");
  return {
    mode: "article", reason: "only existing published article content and directly referenced raster assets",
    routes: [...pages].sort().map(url => ({ url, article: byRoute.has(url) })),
    assets: [...assets].sort(),
    slugs: [...new Set([...touched].map(r => r.url.split("/").filter(Boolean).at(-1)))].sort(),
    country: [...touched].some(r => r.guide_scope === "country")
  };
}

// Date-only edits on existing rows can accompany proven article changes.
export function changedRegistryUrls(before, after) {
  if (!Array.isArray(before) || !Array.isArray(after) || before.length !== after.length) return null;
  const ids = new Set(), urls = new Set(), changed = [];
  for (let i = 0; i < before.length; i++) {
    const a = before[i], b = after[i];
    if (!a || !b || typeof a.id !== "string" || a.id !== b.id || ids.has(a.id) ||
        typeof a.url !== "string" || a.url !== b.url || urls.has(a.url)) return null;
    ids.add(a.id);
    urls.add(a.url);
    if (isDeepStrictEqual(a, b)) continue;
    if (!a.published || !b.published || Object.keys({...a, ...b}).some(key =>
      !isDeepStrictEqual(a[key], b[key]) && !(key === "review" ? onlyReviewDatesChanged(a[key], b[key]) : articleDateFields.has(key) && isDate(b[key])))) return null;
    changed.push(b.url);
  }
  return changed;
}

export function changedSitemapLastmodUrls(before, after) {
  // Compare the entire generated XML after masking dates inside recognized URL rows.
  const scan = xml => {
    const dates = new Map();
    const skeleton = xml.replace(/<url>\s*<loc>https:\/\/j-connect-global\.com(\/[^<]+)<\/loc>\s*<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>\s*<\/url>/g,
      (entry, url, date) => {
        if (dates.has(url)) throw new Error("duplicate sitemap URL");
        dates.set(url, date);
        return entry.replace("<lastmod>" + date, "<lastmod>DATE");
      });
    return { dates, skeleton };
  };
  const old = scan(before), next = scan(after);
  if (old.skeleton !== next.skeleton) return null;
  return [...next.dates].filter(([url, date]) => old.dates.get(url) !== date).map(([url]) => url);
}

export function pullRequestDiffBase(parents, expectedHead) {
  const sha = /^[0-9a-f]{40}$/;
  if (parents.length !== 2 || !parents.every(parent => sha.test(parent)) ||
      parents[0] === parents[1] || parents[1] !== expectedHead) return null;
  return parents[0];
}

// A generated index may change only existing rows, in the same order. Any
// insertion, deletion, reorder, unexpected shape or unrelated row forces full CI.
export function changedIndexUrls(before, after) {
  if (!Array.isArray(before) || !Array.isArray(after) || before.length !== after.length) return null;
  const seen = new Set(), changed = [];
  for (let i = 0; i < before.length; i++) {
    const a = before[i], b = after[i];
    if (!a || !b || typeof a.url !== "string" || a.url !== b.url || seen.has(a.url)) return null;
    seen.add(a.url);
    if (JSON.stringify(a) !== JSON.stringify(b)) changed.push(a.url);
  }
  return changed;
}

export function selectTestFiles(plan, specs) {
  const chosen = new Set([ARTICLE_SPEC, "browse-views.desktop.spec.mjs"]);
  for (const [file, contents] of Object.entries(specs)) {
    if (plan.slugs.some(slug => contents.includes(slug)) ||
        plan.assets.some(asset => contents.includes(asset.split("/").at(-1))) ||
        (plan.country && /^country-travel\.(?:desktop|mobile)\.spec\.mjs$/.test(file))) chosen.add(file);
  }
  if ([...chosen].some(file => !(file in specs))) return null;
  return [...chosen].sort();
}
