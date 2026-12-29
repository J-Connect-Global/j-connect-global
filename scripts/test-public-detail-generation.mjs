import assert from "node:assert/strict";
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseFragment } from "parse5";
import { buildEnglishDetails } from "./build-english.mjs";
import { buildJobPosting, generatePublicDetails, isIndexableJob, jobSitemapLastmod } from "./generate-public-details.mjs";
import { publicDetailOutputPath, publicDetailUrl } from "./public-detail-routes.mjs";
import { analyzeContentFreshness, freshnessMarkdown } from "./report-content-freshness.mjs";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fixedNow = new Date("2026-07-16T12:00:00.000Z");

async function exists(file) {
  try { await access(file); return true; } catch { return false; }
}

function payload(items) {
  return {
    api_version: "test",
    source: "test",
    generated_at: fixedNow.toISOString(),
    count: items.length,
    items,
    validation: { generated_count: items.length }
  };
}

function community(id = "post-safe") {
  return {
    id, post_id: id, slug: id, detail_url: publicDetailUrl("community", id),
    status: "active", title: "危険 <script>alert(1)</script>", body: "本文 </script><img src=x onerror=alert(1)>",
    category1: "質問", category2: "生活", country: "Germany", region: "NRW", city: "Düsseldorf",
    image_urls: ["https://cdn.example.com/post.webp"], published_at: "2026-07-10T10:00:00.000Z", updated_at: "", expires_at: ""
  };
}

function job(id = "job-safe", overrides = {}) {
  return {
    id, job_id: id, slug: id, detail_url: publicDetailUrl("jobs", id), status: "active",
    company_name: "Example GmbH", position_title: "Support Engineer", location: "Düsseldorf", city: "Düsseldorf", region: "NRW",
    description: "Customers <b>must not become markup</b>.", job_details: "", summary: "Public role",
    requirements: "Experience", employment_type: "正社員", apply_url: "https://jobs.example.com/apply/123",
    application_url: "https://jobs.example.com/apply/123", apply_method: "", company_url: "https://example.com/",
    published_at: "2026-07-11T10:00:00.000Z", updated_at: "", expires_at: "2026-08-31T23:59:59.000Z",
    salary_min_eur: 50000, salary_max_eur: 65000, salary_currency: "EUR", salary_unit: "YEAR",
    ...overrides
  };
}

async function writeJson(file, value) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

async function createFixture() {
  const siteDir = await mkdtemp(path.join(os.tmpdir(), "jconnect-public-details-"));
  const layout = `<!doctype html><html><body>
<!-- LAYOUT:ja-header:start --><header><a href="/germany/ja/">J-Connect</a></header><!-- LAYOUT:ja-header:end -->
<!-- LAYOUT:ja-footer:start --><footer>Footer</footer><!-- LAYOUT:ja-footer:end -->
</body></html>`;
  await mkdir(path.join(siteDir, "germany", "ja", "community"), { recursive: true });
  await mkdir(path.join(siteDir, "germany", "ja", "jobs"), { recursive: true });
  await mkdir(path.join(siteDir, "germany", "ja", "jobs", "guide"), { recursive: true });
  await writeFile(path.join(siteDir, "germany", "ja", "community", "index.html"), layout, "utf8");
  await writeFile(path.join(siteDir, "germany", "ja", "jobs", "index.html"), layout, "utf8");
  await writeFile(path.join(siteDir, "germany", "ja", "jobs", "guide", "index.html"), "<!doctype html><meta name=\"robots\" content=\"index, follow\"><h1>Guide</h1>", "utf8");
  await writeFile(path.join(siteDir, "index.html"), "<!doctype html><meta name=robots content='index, follow'><h1>Home</h1>", "utf8");
  await mkdir(path.join(siteDir, "assets", "data"), { recursive: true });
  await writeFile(
    path.join(siteDir, "assets", "data", "search-index.json"),
    '[\n{"title":"Guide","url":"/germany/ja/jobs/guide/"}\n]\n',
    "utf8"
  );
  await writeFile(
    path.join(siteDir, "sitemap.xml"),
    "<?xml version=\"1.0\"?><urlset><url><loc>https://j-connect-global.com/</loc><lastmod>2026-07-01</lastmod></url><url><loc>https://j-connect-global.com/germany/ja/jobs/guide/</loc><lastmod>2026-07-16</lastmod></url></urlset>\n",
    "utf8"
  );
  return siteDir;
}

function extractJsonLd(html) {
  const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  return match ? JSON.parse(match[1]) : null;
}

function sitemapEntries(xml) {
  return [...xml.matchAll(/<url>\s*([\s\S]*?)<\/url>/g)].map((match) => {
    const block = match[1];
    return {
      loc: block.match(/<loc>([\s\S]*?)<\/loc>/)?.[1]?.trim() || "",
      lastmod: block.match(/<lastmod>([\s\S]*?)<\/lastmod>/)?.[1]?.trim() || ""
    };
  });
}

function sitemapEntry(entries, loc) {
  return entries.find((entry) => entry.loc === loc);
}

function firstPhotoAlt(html) {
  const image = html.match(/<img id="public-detail-photo-0"(?:[^">]|"[^"]*")*>/)?.[0];
  return image && parseFragment(image).childNodes[0]?.attrs.find(({ name }) => name === "alt")?.value;
}

function assertJobMetadata(html, expectedTitle, expectedDescription, canonical, noindex) {
  const { childNodes } = parseFragment(html.match(/<head>([\s\S]*?)<\/head>/)[1]);
  const element = (tag, name, value) => childNodes.find((node) =>
    node.tagName === tag && node.attrs.some((attr) => attr.name === name && attr.value === value));
  const metadata = (name, value) => element("meta", name, value)?.attrs.find(({ name }) => name === "content")?.value;
  assert.equal(childNodes.find(({ tagName }) => tagName === "title")?.childNodes[0]?.value, expectedTitle);
  assert.equal(metadata("property", "og:title"), expectedTitle);
  assert.equal(metadata("name", "twitter:title"), expectedTitle);
  assert.equal(metadata("name", "description"), expectedDescription);
  assert.equal(metadata("property", "og:description"), expectedDescription);
  assert.equal(metadata("name", "twitter:description"), expectedDescription);
  assert.equal(element("link", "rel", "canonical")?.attrs.find(({ name }) => name === "href")?.value, canonical);
  if (noindex) assert.match(metadata("name", "robots"), /^noindex,\s*follow$/);
}

async function assertProductionArtifact(siteDir) {
  const communityPayload = JSON.parse(await readFile(path.join(siteDir, "assets", "data", "community", "posts.json"), "utf8"));
  const jobsPayload = JSON.parse(await readFile(path.join(siteDir, "assets", "data", "jobs", "jobs.json"), "utf8"));
  const sitemap = await readFile(path.join(siteDir, "sitemap.xml"), "utf8");
  const entries = sitemapEntries(sitemap);
  const sourceEntries = sitemapEntries(await readFile(path.join(rootDir, "sitemap.xml"), "utf8"));
  for (const entry of sourceEntries) {
    const route = new URL(entry.loc).pathname;
    if (
      /^\/germany\/ja\/jobs\/[^/]+\/$/.test(route)
      && !["/germany/ja/jobs/posting/", "/germany/ja/jobs/guide/"].includes(route)
    ) continue;
    assert.deepEqual(sitemapEntry(entries, entry.loc), entry, `artifact must preserve static sitemap entry ${entry.loc}`);
  }
  const notFound = await readFile(path.join(siteDir, "404.html"), "utf8");
  const notFoundMain = notFound.match(/<main\b[^>]*>[\s\S]*?<\/main>/i)?.[0] || "";
  assert.match(notFound, /<html\b[^>]*\blang="ja"/i);
  assert.match(notFound, /<meta name="viewport"/i);
  assert.match(notFound, /<meta name="robots" content="noindex, follow">/i);
  assert.match(notFound, /<title>ページが見つかりません\s*\|\s*J-Connect Germany<\/title>/);
  assert.equal((notFound.match(/<h1(?:\s|>)/gi) || []).length, 1, "root 404 page must have one recovery heading");
  for (const href of [
    "/germany/ja/",
    "/germany/ja/search/",
    "/germany/ja/community/",
    "/germany/ja/living/",
    "/germany/ja/jobs/",
    "/germany/ja/events/",
    "/germany/ja/learn-german/",
    "/germany/ja/contact/"
  ]) {
    assert.match(notFoundMain, new RegExp(`href="${href}"`));
  }
  assert.match(notFound, /<footer class="page-footer">/);
  assert.match(notFound, /class="footer-logo"[^>]*\bwidth="900"[^>]*\bheight="217"/);
  assert.match(notFound, /data-jconnect-theme-init/);
  assert.match(notFound, /data-theme-toggle/);
  assert.equal(/<link\b[^>]*\brel=["']canonical["']/i.test(notFound), false, "root 404 must not canonicalize to a live page");
  assert.equal(/http-equiv=["']refresh|window\.location\.(?:replace|assign)|location\.href\s*=/i.test(notFound), false, "root 404 must not redirect away");
  assert.equal(Boolean(sitemapEntry(entries, "https://j-connect-global.com/404.html")), false, "root 404 must stay out of the sitemap");
  for (const post of communityPayload.items) {
    const route = publicDetailUrl("community", post.id || post.post_id);
    assert.equal(post.detail_url, route);
    const html = await readFile(path.join(siteDir, ...publicDetailOutputPath("community", route, post.id || post.post_id).split("/")), "utf8");
    assert.match(html, /<meta name="robots" content="noindex, follow">/);
    assert.equal((html.match(/<h1(?:\s|>)/g) || []).length, 1);
    assert.ok(html.indexOf("<h1") < html.lastIndexOf("<script src="), "Community SSR content must precede client JavaScript");
    assert.ok(!html.includes("DiscussionForumPosting"));
    assert.match(html, /<meta name="twitter:title"/);
    assert.ok(!sitemap.includes(`https://j-connect-global.com${route}`));
    if (html.includes("data-lightbox-open")) {
      const english = await readFile(path.join(siteDir, route.replace("/ja/", "/en/"), "index.html"), "utf8");
      assert.match(english, /id="public-detail-photo-action" hidden="">Enlarge photo<\/span>/);
      assert.match(english, /aria-labelledby="public-detail-photo-action public-detail-photo-0"/);
      assert.ok(firstPhotoAlt(html), "generated photo must keep its original description");
      assert.equal(firstPhotoAlt(english), firstPhotoAlt(html));
    }
  }
  for (const item of jobsPayload.items) {
    const route = publicDetailUrl("jobs", item.id || item.job_id);
    assert.equal(item.detail_url, route);
    const html = await readFile(path.join(siteDir, ...publicDetailOutputPath("jobs", route, item.id || item.job_id).split("/")), "utf8");
    const shouldIndex = isIndexableJob(item);
    const entry = sitemapEntry(entries, `https://j-connect-global.com${route}`);
    assert.equal(/<meta name="robots" content="index, follow">/.test(html), shouldIndex);
    assert.equal(Boolean(extractJsonLd(html)), Boolean(buildJobPosting(item, `https://j-connect-global.com${route}`)));
    assert.equal(Boolean(entry), shouldIndex);
    if (shouldIndex) assert.equal(entry.lastmod, jobSitemapLastmod(item));
    assert.equal((html.match(/<h1(?:\s|>)/g) || []).length, 1);
    assert.ok(html.indexOf("<h1") < html.lastIndexOf("<script src="), "Jobs SSR content must precede client JavaScript");
    assert.match(html, /<meta name="twitter:description"/);
  }
  for (const route of [
    "germany/ja/jobs/sales-assistant-japanese-duesseldorf/index.html",
    "germany/ja/jobs/it-support-specialist-cologne/index.html",
    "germany/ja/jobs/accounting-staff-munich/index.html"
  ]) {
    const html = await readFile(path.join(siteDir, ...route.split("/")), "utf8");
    assert.match(html, /<meta name="robots" content="noindex, follow">/);
    assert.equal(extractJsonLd(html), null);
  }
}

async function runFixtureTests() {
  const siteDir = await createFixture();
  try {
    const safeCommunity = community();
    safeCommunity.public_replies = [{id:'reply-approved',post_id:safeCommunity.id,nickname:'回答者 <b>safe</b>',body:'回答 </script><img src=x onerror=alert(1)>',reply_to:'',published_at:'2026-07-15T10:00:00Z',is_post_author:true}];
    const indexable = job();
    const incomplete = job("job-incomplete", {
      apply_url: "", application_url: "", apply_method: "", salary_unit: "", salary_currency: ""
    });
    const future = job("job-future", { published_at: "2026-07-18T10:00:00.000Z" });
    const expired = job("job-expired", { expires_at: "2026-07-01T00:00:00.000Z" });
    const sample = job("job-sample", { company_name: "A社 (求人サンプル)" });
    assert.equal(isIndexableJob(sample, fixedNow), false, "sample listings must not be indexable");
    assert.equal(buildJobPosting(sample, "https://j-connect-global.com/germany/ja/jobs/job-sample/", fixedNow), null, "sample listings must not emit JobPosting");
    await writeJson(path.join(siteDir, "assets", "data", "community", "posts.json"), payload([safeCommunity]));
    await writeJson(path.join(siteDir, "assets", "data", "jobs", "jobs.json"), payload([indexable, incomplete, future]));
    const result = await generatePublicDetails({ siteDir, now: fixedNow });
    assert.deepEqual({ community: result.community, jobs: result.jobs, indexableJobs: result.indexableJobs }, { community: 1, jobs: 3, indexableJobs: 2 });

    const communityHtml = await readFile(path.join(siteDir, "germany", "ja", "community", "posts", "post-safe", "index.html"), "utf8");
    assert.ok(!communityHtml.includes("<script>alert(1)</script>"));
    assert.ok(communityHtml.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
    assert.equal((communityHtml.match(/<h1(?:\s|>)/g) || []).length, 1);
    assert.ok(!communityHtml.includes("DiscussionForumPosting"));
    assert.doesNotMatch(communityHtml, /data-cm-private-for/);
    assert.match(communityHtml, /\/germany\/ja\/community\/report\/\?post_id=post-safe/);
    assert.match(communityHtml, /data-public-lightbox/);
    assert.doesNotMatch(communityHtml, /非公開で連絡する|返信・連絡・通報/);
    assert.match(communityHtml, /id="reply-reply-approved"/);
    assert.match(communityHtml, /回答者 &lt;b&gt;safe&lt;\/b&gt;/);
    assert.ok(!communityHtml.includes('<img src=x onerror=alert(1)>'));
    assert.match(communityHtml, /data-community-replies/);

    const jobHtml = await readFile(path.join(siteDir, "germany", "ja", "jobs", "job-safe", "index.html"), "utf8");
    assert.match(jobHtml, /<meta name="robots" content="index, follow">/);
    assert.ok(!jobHtml.includes("Customers <b>must"));
    const posting = extractJsonLd(jobHtml);
    assert.equal(posting["@type"], "JobPosting");
    assert.equal(posting.hiringOrganization.name, "Example GmbH");
    assert.equal(posting.jobLocation.address.addressCountry, "DE");
    assert.equal(posting.baseSalary.currency, "EUR");

    const incompleteHtml = await readFile(path.join(siteDir, "germany", "ja", "jobs", "job-incomplete", "index.html"), "utf8");
    assert.match(incompleteHtml, /<meta name="robots" content="index, follow">/);
    assert.equal(extractJsonLd(incompleteHtml), null);
    assert.match(incompleteHtml, /<strong>給与:<\/strong> <span data-jconnect-original>50,000–65,000 EUR<\/span><span>（支給期間は各求人で確認）<\/span>/);
    assert.ok(!incompleteHtml.includes("公開できる応募方法はありません"));
    assert.ok(!incompleteHtml.includes("検索エンジンへの掲載対象外"));

    const futureHtml = await readFile(path.join(siteDir, "germany", "ja", "jobs", "job-future", "index.html"), "utf8");
    assert.match(futureHtml, /<meta name="robots" content="noindex, follow">/);

    const sitemap = await readFile(path.join(siteDir, "sitemap.xml"), "utf8");
    const entries = sitemapEntries(sitemap);
    assert.deepEqual(sitemapEntry(entries, "https://j-connect-global.com/"), { loc: "https://j-connect-global.com/", lastmod: "2026-07-01" });
    assert.deepEqual(
      entries.filter((entry) => entry.loc.startsWith("https://j-connect-global.com/germany/ja/jobs/")).map((entry) => entry.loc),
      [
        "https://j-connect-global.com/germany/ja/jobs/guide/",
        "https://j-connect-global.com/germany/ja/jobs/job-incomplete/",
        "https://j-connect-global.com/germany/ja/jobs/job-safe/"
      ]
    );
    const searchIndex = JSON.parse(await readFile(path.join(siteDir, "assets", "data", "search-index.json"), "utf8"));
    const searchUrls = searchIndex.map((entry) => entry.url);
    assert.ok(searchUrls.includes("/germany/ja/jobs/guide/"), "static Jobs guide stays in the search index");
    assert.ok(searchUrls.includes("/germany/ja/jobs/job-safe/"), "generated Jobs detail is added to the search index");
    assert.equal(sitemapEntry(entries, "https://j-connect-global.com/germany/ja/jobs/job-safe/")?.lastmod, "2026-07-11");
    assert.equal(sitemapEntry(entries, "https://j-connect-global.com/germany/ja/jobs/job-incomplete/")?.lastmod, "2026-07-11");
    assert.equal(sitemapEntry(entries, "https://j-connect-global.com/germany/ja/jobs/job-future/"), undefined);
    assert.ok(!sitemap.includes("community/posts"));
    assert.equal(jobSitemapLastmod({ last_modified_at: "2026-07-15", updated_at: "2026-07-14", published_at: "2026-07-13", posted_at: "2026-07-12", created_at: "2026-07-11" }), "2026-07-15");
    assert.equal(jobSitemapLastmod({ updated_at: "2026-07-14", published_at: "2026-07-13", posted_at: "2026-07-12", created_at: "2026-07-11" }), "2026-07-14");
    assert.equal(jobSitemapLastmod({ published_at: "2026-07-13", posted_at: "2026-07-12", created_at: "2026-07-11" }), "2026-07-13");
    assert.equal(jobSitemapLastmod({ posted_at: "2026-07-12", created_at: "2026-07-11" }), "2026-07-12");
    assert.equal(jobSitemapLastmod({ created_at: "2026-07-11" }), "2026-07-11");

    await writeJson(path.join(siteDir, "assets", "data", "jobs", "jobs.json"), payload([future, incomplete, indexable]));
    await generatePublicDetails({ siteDir, now: fixedNow });
    assert.equal(await readFile(path.join(siteDir, "sitemap.xml"), "utf8"), sitemap, "sitemap ordering must be stable when Jobs JSON order changes");

    await writeJson(path.join(siteDir, "assets", "data", "jobs", "jobs.json"), payload([expired]));
    await assert.rejects(() => generatePublicDetails({ siteDir, now: fixedNow }), /expired/);

    await writeJson(path.join(siteDir, "assets", "data", "community", "posts.json"), payload([]));
    await writeJson(path.join(siteDir, "assets", "data", "jobs", "jobs.json"), payload([incomplete]));
    await generatePublicDetails({ siteDir, now: fixedNow });
    assert.equal(await exists(path.join(siteDir, "germany", "ja", "community", "posts", "post-safe", "index.html")), false);
    assert.equal(await exists(path.join(siteDir, "germany", "ja", "jobs", "job-safe", "index.html")), false);

    const failureCases = [
      { label: "unsafe ID", communities: [{ ...community(), id: "../escape", post_id: "../escape" }], jobs: [] },
      { label: "private data", communities: [{ ...community(), contact_email: "private@example.com" }], jobs: [] },
      { label: "expired Community", communities: [{ ...community("post-expired"), expires_at: "2026-07-01T00:00:00.000Z" }], jobs: [] },
      { label: "duplicate", communities: [community(), community()], jobs: [] }
    ];
    for (const testCase of failureCases) {
      await writeJson(path.join(siteDir, "assets", "data", "community", "posts.json"), payload(testCase.communities));
      await writeJson(path.join(siteDir, "assets", "data", "jobs", "jobs.json"), payload(testCase.jobs));
      await assert.rejects(() => generatePublicDetails({ siteDir, now: fixedNow }), undefined, testCase.label);
    }
    await writeFile(path.join(siteDir, "assets", "data", "community", "posts.json"), "{ invalid json", "utf8");
    await writeJson(path.join(siteDir, "assets", "data", "jobs", "jobs.json"), payload([]));
    await assert.rejects(() => generatePublicDetails({ siteDir, now: fixedNow }), /invalid JSON/);
    await writeJson(path.join(siteDir, "assets", "data", "community", "posts.json"), { ...payload([community()]), count: 2 });
    await assert.rejects(() => generatePublicDetails({ siteDir, now: fixedNow }), /count does not match/);
    assert.throws(() => publicDetailUrl("jobs", ""));
    assert.equal(
      publicDetailOutputPath("community", publicDetailUrl("community", "投稿-1"), "投稿-1"),
      "germany/ja/community/posts/投稿-1/index.html"
    );
    assert.equal(buildJobPosting(incomplete, `https://j-connect-global.com${incomplete.detail_url}`, fixedNow), null);
  } finally {
    await rm(siteDir, { recursive: true, force: true });
  }
}

async function assertRepositoryPolicies() {
  const workflow = await readFile(path.join(rootDir, ".github", "workflows", "pages-build-deploy.yml"), "utf8");
  const verifyIndex = workflow.indexOf("Verify deployment commit is current main");
  const buildIndex = workflow.indexOf("node scripts/build-pages-artifact.mjs --site-dir _site");
  assert.ok(verifyIndex >= 0 && buildIndex > verifyIndex, "Pages generation must follow the exact-main-SHA check");
  assert.match(workflow, /Recheck deployment commit is current main/);
  assert.match(workflow, /report-content-freshness\.mjs --github-summary/);

  const buildSource = await readFile(path.join(rootDir, "scripts", "build-pages-artifact.mjs"), "utf8");
  assert.ok(buildSource.indexOf("await generatePublicDetails") > buildSource.indexOf("await removeHiddenEntries"), "detail generation must follow the _site copy");

  const home = await readFile(path.join(rootDir, "germany", "ja", "index.html"), "utf8");
  const events = await readFile(path.join(rootDir, "germany", "ja", "events", "index.html"), "utf8");
  const communityShared = await readFile(path.join(rootDir, "assets", "js", "community-shared.js"), "utf8");
  assert.ok(!/最新情報をチェック|掲示板の新着投稿を見る|新着コンテンツ/.test(home));
  assert.ok(!events.includes("最新情報・お知らせ"));
  assert.ok(!communityShared.includes('return "新着"'));

  const freshness = await analyzeContentFreshness({ root: rootDir, now: new Date() });
  assert.deepEqual(freshness.results.map((result) => result.name), ["Living", "Events/News", "Learn German"]);
  assert.ok(freshness.results.every((result) => result.newestPublished !== "—"));
  assert.match(freshnessMarkdown(freshness), /Overdue reviews/);
}

async function assertJobFallbackTranslations() {
  const siteDir = await createFixture();
  try {
    const legacy = job("job-missing-copy", { company_name: "", position_title: "", description: " ", summary: "" });
    const original = job("job-literal-copy", {
      company_name: "公開求人",
      position_title: "求人タイトル未設定",
      description: "仕事内容は未掲載です。",
      summary: "J-Connect Germanyの公開求人情報です。"
    });
    const companyOnly = job("job-company-only", { company_name: "公開求人 | Example & Partners <HQ>", position_title: "", summary: "公開情報と応募先。" });
    const titleOnly = job("job-title-only", { company_name: "", position_title: "求人詳細 | Support & Services", summary: "" });
    await writeJson(path.join(siteDir, "assets", "data", "community", "posts.json"), payload([]));
    await writeJson(path.join(siteDir, "assets", "data", "jobs", "jobs.json"), payload([legacy, original, companyOnly, titleOnly]));
    const { outputPaths } = await generatePublicDetails({ siteDir, now: fixedNow });
    buildEnglishDetails(siteDir, outputPaths);
    const readDetail = (language, id) => readFile(path.join(siteDir, "germany", language, "jobs", id, "index.html"), "utf8");
    const japanese = await readDetail("ja", legacy.id);
    const english = await readDetail("en", legacy.id);
    const literalEnglish = await readDetail("en", original.id);
    assert.match(japanese, /<p class="public-detail-eyebrow">公開求人<\/p>/);
    assert.match(japanese, /<h1>求人タイトル未設定<\/h1>/);
    assert.match(japanese, /<div class="public-detail-copy">仕事内容は未掲載です。<\/div>/);
    assert.match(english, /<p class="public-detail-eyebrow">Job listing<\/p>/);
    assert.match(english, /<h1>Job title not provided<\/h1>/);
    assert.match(english, /<div class="public-detail-copy">No job description has been provided\.<\/div>/);
    assert.match(literalEnglish, /<p class="public-detail-eyebrow" data-jconnect-original="">公開求人<\/p>/);
    assert.match(literalEnglish, /<h1 data-jconnect-original="">求人タイトル未設定<\/h1>/);
    assert.match(literalEnglish, /<div class="public-detail-copy" data-jconnect-original="">仕事内容は未掲載です。<\/div>/);
    const route = (language, id) => `https://j-connect-global.com/germany/${language}/jobs/${id}/`;
    assertJobMetadata(japanese, "求人詳細 | 公開求人 | J-Connect Germany", "J-Connect Germanyの公開求人情報です。",
      route("ja", legacy.id), true);
    assertJobMetadata(english, "Job details | Job listing | J-Connect Germany", "A public job listing on J-Connect Germany.",
      route("en", legacy.id), true);
    assertJobMetadata(literalEnglish, "求人タイトル未設定 | 公開求人 | J-Connect Germany", original.summary,
      route("en", original.id), false);
    assertJobMetadata(await readDetail("en", companyOnly.id), `Job details | ${companyOnly.company_name} | J-Connect Germany`,
      companyOnly.summary, route("en", companyOnly.id), true);
    assertJobMetadata(await readDetail("en", titleOnly.id), `${titleOnly.position_title} | Job listing | J-Connect Germany`,
      titleOnly.description, route("en", titleOnly.id), true);
  } finally {
    await rm(siteDir, { recursive: true, force: true });
  }
}

async function assertCommunityPlannedDates() {
  const siteDir = await createFixture();
  try {
    const cases = [
      ["winter", "availability_date", "2026-01-15T23:00:00.000Z", "2026-01-16"],
      ["summer", "event_date", "2026-07-15T22:00:00.000Z", "2026-07-16"],
      ["date-only", "event_date", "2026-07-15", "2026-07-15"],
      ["event-time", "event_date", "2026-07-15T23:15:00.000Z", "2026-07-15T23:15:00.000Z"],
      ["free-text", "availability_date", "7月の第2週", "7月の第2週"],
      ["without-time-zone", "availability_date", "2026-07-16T00:00:00", "2026-07-16T00:00:00"],
      ["invalid-day", "availability_date", "2026-02-30T23:00:00Z", "2026-02-30T23:00:00Z"],
      ["fractional-time", "event_date", "2026-07-15T22:00:00.001Z", "2026-07-15T22:00:00.001Z"],
      ["explicit-offset", "event_date", "2026-07-16T00:00:00+02:00", "2026-07-16T00:00:00+02:00"]
    ];
    const posts = cases.map(([id, field, value]) => ({ ...community(`post-${id}`), [field]: value }));
    const sourceFile = path.join(siteDir, "assets", "data", "community", "posts.json");
    const communityData = payload(posts);
    await writeJson(sourceFile, communityData);
    await writeJson(path.join(siteDir, "assets", "data", "jobs", "jobs.json"), payload([]));
    const result = await generatePublicDetails({ siteDir, now: fixedNow });
    buildEnglishDetails(siteDir, result.outputPaths);

    for (const [id, , , date] of cases) {
      for (const [lang, label] of [["ja", "予定日:"], ["en", "Planned date:"]]) {
        const html = await readFile(path.join(siteDir, "germany", lang, "community", "posts", `post-${id}`, "index.html"), "utf8");
        const dateField = html.match(new RegExp("<strong>" + label + "</strong> <span data-jconnect-original(?:=\\\"\\\")?>([^<]*)</span>"));
        assert.equal(dateField?.[1], date, `${lang} Community planned date for ${id}`);
      }
    }
    assert.deepEqual(JSON.parse(await readFile(sourceFile, "utf8")), communityData);
  } finally {
    await rm(siteDir, { recursive: true, force: true });
  }
}

await runFixtureTests();
await assertJobFallbackTranslations();
await assertCommunityPlannedDates();
await assertRepositoryPolicies();
const siteArg = process.argv.indexOf("--site-dir");
if (siteArg >= 0 && process.argv[siteArg + 1]) await assertProductionArtifact(path.resolve(process.argv[siteArg + 1]));
console.log("Public detail generation tests passed.");
