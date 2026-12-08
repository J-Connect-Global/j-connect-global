import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { SITEMAP_EXCLUSIONS, validateProductionSeo, socialPreviewProblems } from "./validate-production-seo.mjs";
import { publishEnglishEdition } from "./english-edition-release.mjs";

const ORIGIN = "https://j-connect-global.com";

function indexedPage(canonical, robots = "index, follow") {
  return `<!doctype html>
<html lang="ja"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>SEO fixture</title>
<meta name="description" content="SEO validation fixture">
<meta name="robots" content="${robots}">
<link rel="canonical" href="${canonical}">
<meta property="og:title" content="SEO fixture">
<meta property="og:description" content="SEO validation fixture">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${ORIGIN}/image.webp">
<meta property="og:type" content="website">
<meta property="og:site_name" content="J-Connect Germany">
<meta property="og:locale" content="ja_JP">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="SEO fixture">
<meta name="twitter:description" content="SEO validation fixture">
<meta name="twitter:image" content="${ORIGIN}/image.webp">
</head><body><main><h1>SEO fixture</h1></main></body></html>`;
}

function regionalPage() {
  return indexedPage(`${ORIGIN}/germany/ja/`).replace(
    `<link rel="canonical" href="${ORIGIN}/germany/ja/">`,
    `<link rel="canonical" href="${ORIGIN}/germany/ja/">
<link rel="alternate" hreflang="ja" href="${ORIGIN}/germany/ja/">
<link rel="alternate" hreflang="x-default" href="${ORIGIN}/germany/ja/">`
  );
}

function rootRedirectPage({ refreshTarget = `${ORIGIN}/germany/ja/` } = {}) {
  return `<!doctype html>
<html lang="ja"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>J-Connect Germanyへ移動します</title>
<meta name="description" content="Germany portal redirect fixture">
<meta name="robots" content="index, follow">
<meta http-equiv="refresh" content="0; url=${refreshTarget}">
<link rel="canonical" href="${ORIGIN}/germany/ja/">
<meta property="og:title" content="Redirect fixture">
<meta property="og:description" content="Germany portal redirect fixture">
<meta property="og:url" content="${ORIGIN}/germany/ja/">
<meta property="og:image" content="${ORIGIN}/image.webp">
<meta property="og:type" content="website">
<meta property="og:site_name" content="J-Connect Global">
<meta property="og:locale" content="ja_JP">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Redirect fixture">
<meta name="twitter:description" content="Germany portal redirect fixture">
<meta name="twitter:image" content="${ORIGIN}/image.webp">
<link rel="icon" href="/favicon.ico">
<script>
var destination = "${ORIGIN}/germany/ja/";
var suffix = window.location.search + window.location.hash;
window.location.replace(destination + suffix);
</script>
</head><body>
<a href="#main-content">本文へ移動</a>
<main id="main-content" tabindex="-1">
<h1>J-Connect Germanyへ移動します。</h1>
<a href="/germany/ja/">ドイツ向け日本語版を開く</a>
</main>
</body></html>`;
}

async function writePage(siteDir, route, html) {
  const segments = route.replace(/^\/+|\/+$/g, "").split("/").filter(Boolean);
  const file = path.join(siteDir, ...segments, "index.html");
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, html, "utf8");
}

function sitemap(entries) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.map(({ loc, lastmod = "" }) => `  <url><loc>${loc}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</url>`).join("\n")}
</urlset>\n`;
}

const job = {
  id: "job-ok",
  job_id: "job-ok",
  detail_url: "/germany/ja/jobs/job-ok/",
  status: "active",
  company_name: "Example GmbH",
  position_title: "Support Engineer",
  description: "A complete public role description.",
  location: "Düsseldorf",
  published_at: "2026-07-01T00:00:00.000Z",
  last_modified_at: "2026-07-15T00:00:00.000Z",
  expires_at: ""
};

const jobUrl = `${ORIGIN}${job.detail_url}`;
const rootUrl = `${ORIGIN}/`;
const germanyUrl = `${ORIGIN}/germany/ja/`;
const staticUrl = `${ORIGIN}/germany/ja/in-sitemap/`;
const unlistedUrl = `${ORIGIN}/germany/ja/unlisted/`;
const originalExclusions = [...SITEMAP_EXCLUSIONS.entries()];

const siteDir = await mkdtemp(path.join(os.tmpdir(), "jconnect-production-seo-"));
try {
  // Exercise an actual editorial OG asset against the production validator.
  const socialFile = path.join(siteDir, "germany/ja/living/preview-fixture/index.html");
  const socialUrl = ORIGIN + "/germany/ja/living/preview-fixture/";
  const socialHtml = indexedPage(socialUrl)
    .replace('property="og:type" content="website"', 'property="og:type" content="article"')
    .replaceAll(ORIGIN + "/image.webp", ORIGIN + "/assets/img/hero-og.jpg");
  const checkSocial = (html = socialHtml) => socialPreviewProblems({ html, file: socialFile, siteDir });
  assert.ok((await checkSocial()).some(error => error.includes("missing or unreadable")));
  const socialAsset = path.join(siteDir, "assets/img/hero-og.jpg");
  await mkdir(path.dirname(socialAsset), { recursive: true });
  // Minimal synthetic JPEG SOF header, used only to test format/dimension parsing.
  const jpegHeader = Buffer.from([0xff,0xd8,0xff,0xc0,0x00,0x11,0x08,0x02,0x76,0x04,0xb0,0x03,0x01,0x11,0x00,0x02,0x11,0x00,0x03,0x11,0x00,0xff,0xd9]);
  await writeFile(socialAsset, jpegHeader);
  assert.deepEqual(await checkSocial(), []);
  const wideJpeg = Buffer.from(jpegHeader);
  wideJpeg.writeUInt16BE(675, 7);
  const withDimensions = height => socialHtml.replace('</head>', '<meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="' + height + '"></head>');
  await writeFile(socialAsset, wideJpeg);
  assert.deepEqual(await checkSocial(withDimensions(675)), []);
  assert.ok((await checkSocial(withDimensions(630))).some(error => error.includes("og:image:height")));
  await writeFile(socialAsset, jpegHeader);
  assert.ok((await checkSocial(socialHtml.replace("https://j-connect-global.com/assets/img/hero-og.jpg", "/assets/img/hero-og.jpg"))).some(error => error.includes("absolute HTTPS")));
  await writeFile(socialAsset, Buffer.concat([jpegHeader, Buffer.alloc(600_000)]));
  assert.ok((await checkSocial()).some(error => error.includes("under 600 KB")));
  await writeFile(socialAsset, Buffer.from("invalid image"));
  assert.ok((await checkSocial()).some(error => error.includes("readable landscape JPEG")));
  await rm(socialAsset);

  await writePage(siteDir, "/", rootRedirectPage());
  await writePage(siteDir, "/germany/ja/", regionalPage());
  await writePage(siteDir, "/germany/ja/in-sitemap/", indexedPage(staticUrl));
  await writePage(siteDir, job.detail_url, indexedPage(jobUrl));
  await mkdir(path.join(siteDir, "assets", "data", "jobs"), { recursive: true });
  await writeFile(path.join(siteDir, "assets", "data", "jobs", "jobs.json"), `${JSON.stringify({ count: 1, items: [job] })}\n`, "utf8");
  await writeFile(path.join(siteDir, "sitemap.xml"), sitemap([
    { loc: germanyUrl, lastmod: "2026-07-30" },
    { loc: staticUrl, lastmod: "2026-07-01" },
    { loc: jobUrl, lastmod: "2026-07-15" }
  ]), "utf8");

  let result = await validateProductionSeo({ siteDir });
  assert.deepEqual(result.errors, []);
  assert.equal(result.indexable_pages, 3);
  assert.equal(result.indexable_jobs, 1);

  await writePage(siteDir, "/", rootRedirectPage({ refreshTarget: rootUrl }));
  result = await validateProductionSeo({ siteDir });
  assert.ok(result.errors.some((error) => error.includes("zero-second meta refresh")));
  await writePage(siteDir, "/", rootRedirectPage());

  await writeFile(path.join(siteDir, "sitemap.xml"), sitemap([
    { loc: rootUrl, lastmod: "2026-07-30" },
    { loc: germanyUrl, lastmod: "2026-07-30" },
    { loc: staticUrl, lastmod: "2026-07-01" },
    { loc: jobUrl, lastmod: "2026-07-15" }
  ]), "utf8");
  result = await validateProductionSeo({ siteDir });
  assert.ok(result.errors.some((error) => error.includes("must exclude the domain root")));

  await writeFile(path.join(siteDir, "sitemap.xml"), sitemap([
    { loc: germanyUrl, lastmod: "2026-07-30" },
    { loc: staticUrl, lastmod: "2026-07-01" },
    { loc: jobUrl, lastmod: "2026-07-15" }
  ]), "utf8");
  await writePage(siteDir, "/germany/ja/", `${regionalPage()}<script>window.location.replace("/")</script>`);
  result = await validateProductionSeo({ siteDir });
  assert.ok(result.errors.some((error) => error.includes("Germany home must not redirect")));
  await writePage(siteDir, "/germany/ja/", regionalPage());

  await writePage(siteDir, "/germany/ja/unlisted/", indexedPage(unlistedUrl));
  result = await validateProductionSeo({ siteDir });
  assert.ok(result.errors.some((error) => error.includes("canonical index, follow URL is missing from sitemap.xml") && error.includes(unlistedUrl)));

  SITEMAP_EXCLUSIONS.set(unlistedUrl, "Synthetic fixture for explicit exclusion coverage.");
  result = await validateProductionSeo({ siteDir });
  assert.deepEqual(result.errors, []);
  SITEMAP_EXCLUSIONS.delete(unlistedUrl);

  await writePage(siteDir, "/germany/ja/unlisted/", indexedPage(unlistedUrl, "noindex, follow"));
  result = await validateProductionSeo({ siteDir });
  assert.deepEqual(result.errors, []);

  await writeFile(path.join(siteDir, "sitemap.xml"), sitemap([
    { loc: germanyUrl, lastmod: "2026-07-30" },
    { loc: staticUrl, lastmod: "2026-07-01" },
    { loc: jobUrl, lastmod: "2026-07-14" }
  ]), "utf8");
  result = await validateProductionSeo({ siteDir });
  assert.ok(result.errors.some((error) => error.includes("sitemap lastmod must be 2026-07-15") && error.includes(jobUrl)));

  // Verify the gated all-route English publication against a complete fixture.
  const jaEntries = [
    { loc: germanyUrl, lastmod: "2026-07-30" },
    { loc: staticUrl, lastmod: "2026-07-01" },
    { loc: jobUrl, lastmod: "2026-07-15" }
  ];
  const originalSitemap = sitemap(jaEntries);
  await writeFile(path.join(siteDir, "sitemap.xml"), originalSitemap, "utf8");
  const catalogDir = path.join(siteDir, 'catalogues');
  await mkdir(catalogDir, { recursive: true });
  assert.deepEqual(publishEnglishEdition({ siteDir, catalogDir, enabled: false }), { enabled: false });
  assert.throws(() => publishEnglishEdition({ siteDir, catalogDir, enabled: true }), /4 untranslated route/);
  assert.equal(await readFile(path.join(siteDir, 'sitemap.xml'), 'utf8'), originalSitemap);

  for (const route of ['/germany/ja/', '/germany/ja/in-sitemap/', job.detail_url, '/germany/ja/unlisted/']) {
    const en = route.replace('/ja/', '/en/');
    await writePage(siteDir, en, indexedPage(ORIGIN + en, 'noindex, follow').replace('lang="ja"', 'lang="en"'));
    const key = route.slice('/germany/ja/'.length).replace(/\/$/, '') || 'index';
    const file = path.join(catalogDir, key + '.json');
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, '{}', 'utf8');
  }
  const duplicateRobots = indexedPage(staticUrl.replace('/ja/', '/en/'), 'noindex, follow').replace('lang="ja"', 'lang="en"');
  await writePage(siteDir, '/germany/en/in-sitemap/', duplicateRobots.replace('</head>', '<meta name="robots" content="noindex, follow"></head>'));
  assert.throws(() => publishEnglishEdition({ siteDir, catalogDir, enabled: true }), /exactly one robots tag/);
  assert.equal(await readFile(path.join(siteDir, 'sitemap.xml'), 'utf8'), originalSitemap);
  await writePage(siteDir, '/germany/en/in-sitemap/', duplicateRobots);
  const excludedEnglish = indexedPage(unlistedUrl.replace('/ja/', '/en/'), 'noindex, follow').replace('lang="ja"', 'lang="en"');
  await writePage(siteDir, '/germany/en/unlisted/', excludedEnglish.replace('noindex, follow', 'follow'));
  assert.throws(() => publishEnglishEdition({ siteDir, catalogDir, enabled: true }), /must explicitly remain noindex/);
  assert.equal(await readFile(path.join(siteDir, 'sitemap.xml'), 'utf8'), originalSitemap);
  await writePage(siteDir, '/germany/en/unlisted/', excludedEnglish);
  assert.deepEqual(publishEnglishEdition({ siteDir, catalogDir, enabled: true }), { enabled: true, routes: 4, indexed: 3 });
  result = await validateProductionSeo({ siteDir });
  assert.deepEqual(result.errors, []);
  assert.equal(result.indexable_pages, 6);
  assert.match(await readFile(path.join(siteDir, 'index.html'), 'utf8'), /<a href="\/germany\/en\/">/);
  const releasedSitemap = await readFile(path.join(siteDir, 'sitemap.xml'), 'utf8');
  assert.ok(!releasedSitemap.includes('/germany/en/unlisted/'));
  assert.ok((await readFile(path.join(siteDir, 'germany/en/unlisted/index.html'), 'utf8')).includes('noindex, follow'));

  // If a translated sitemap page loses reciprocity or is removed, release validation fails.
  const englishStatic = path.join(siteDir, 'germany/en/in-sitemap/index.html');
  await writeFile(englishStatic, indexedPage(staticUrl.replace('/ja/', '/en/')).replace('lang="ja"', 'lang="en"'), 'utf8');
  result = await validateProductionSeo({ siteDir });
  assert.ok(result.errors.some((error) => error.includes('reciprocal hreflang is incomplete')));
} finally {
  SITEMAP_EXCLUSIONS.clear();
  for (const [canonical, reason] of originalExclusions) SITEMAP_EXCLUSIONS.set(canonical, reason);
  await rm(siteDir, { recursive: true, force: true });
}

console.log("Production SEO validator tests passed.");
