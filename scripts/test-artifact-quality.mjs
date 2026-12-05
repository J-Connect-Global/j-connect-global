import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { validateArtifactQuality } from "./validate-artifact-quality.mjs";

const generousLimits = {
  html_bytes: 100000,
  css_bytes: 100000,
  js_bytes: 100000,
  shell_bytes: 300000
};

function budgetWith(limits = generousLimits) {
  return {
    maximum_crawl_depth: 4,
    templates: Object.fromEntries(
      ["redirect", "portal", "hub", "article", "directory", "detail", "utility"]
        .map((name) => [name, { ...limits }])
    )
  };
}

function write(root, relative, content) {
  const file = path.join(root, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

function page({ title, body, links = "" }) {
  return `<!doctype html>
<html lang="ja"><head><meta name="robots" content="index, follow"><title>${title}</title></head>
<body><a href="#main-content">本文へ移動</a><main id="main-content" tabindex="-1"><h1>${title}</h1>${links}${body || ""}</main></body></html>`;
}

function redirectPage() {
  return `<!doctype html>
<html lang="ja"><head><meta name="robots" content="index, follow"><title>Redirect</title></head>
<body><a href="#main-content">本文へ移動</a><main id="main-content" tabindex="-1">
<h1>Germanyへ移動します</h1><a href="/germany/ja/">Germany</a>
</main></body></html>`;
}

function sitemap(routes) {
  return `<?xml version="1.0"?><urlset>${routes.map((route) => `<url><loc>https://j-connect-global.com${route}</loc></url>`).join("")}</urlset>`;
}

const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), "jconnect-artifact-quality-"));
try {
  const validRoot = path.join(fixtureRoot, "valid");
  write(validRoot, "index.html", redirectPage());
  write(validRoot, "germany/ja/index.html", page({ title: "Germany", links: '<a href="/germany/ja/">Germany home</a><a href="https://www.google.com/maps/search/?api=1&amp;query=K%C3%B6ln">Map</a>' }));
  write(validRoot, "sitemap.xml", sitemap(["/germany/ja/"]));
  const valid = validateArtifactQuality({ siteDir: validRoot, budget: budgetWith() });
  assert.deepEqual(valid.errors, [], `clean fixture should pass:\n${valid.errors.join("\n")}`);


  const mediaRoot = path.join(fixtureRoot, "media");
  const articleRoute = "/germany/ja/events/fixture/";
  const withCommon = html => html.replace("</body>", '<script src="/assets/js/common.js"></script></body>');
  write(mediaRoot, "index.html", redirectPage());
  write(mediaRoot, "germany/ja/index.html", withCommon(page({title:"Germany", links:'<a href="/germany/ja/events/fixture/">Article</a>'})));
  write(mediaRoot, "germany/ja/events/fixture/index.html", withCommon(page({title:"Article", body:'<div class="article-body">Content</div>'})));
  write(mediaRoot, "assets/js/common.js", "/* shared loader */");
  write(mediaRoot, "assets/js/article-image-lightbox.js", "/* article viewer */");
  write(mediaRoot, "assets/css/article-image-lightbox.css", "/* article viewer style */");
  write(mediaRoot, "sitemap.xml", sitemap(["/germany/ja/",articleRoute]));
  const media = validateArtifactQuality({siteDir:mediaRoot,budget:budgetWith()});
  assert.deepEqual(media.errors, [], media.errors.join("\n"));
  const homePage = media.pages.find(p=>p.route==="/germany/ja/");
  const articlePage = media.pages.find(p=>p.route===articleRoute);
  assert.equal(homePage.jsBytes, Buffer.byteLength("/* shared loader */"));
  assert.equal(homePage.cssBytes, 0);
  assert.equal(articlePage.jsBytes, Buffer.byteLength("/* shared loader *//* article viewer */"));
  assert.equal(articlePage.cssBytes, Buffer.byteLength("/* article viewer style */"));
  fs.unlinkSync(path.join(mediaRoot,"assets/js/article-image-lightbox.js"));
  assert.match(validateArtifactQuality({siteDir:mediaRoot,budget:budgetWith()}).errors.join("\n"), /missing local script \/assets\/js\/article-image-lightbox.js/);

  const brokenRoot = path.join(fixtureRoot, "broken");
  write(brokenRoot, "index.html", page({ title: "Global", links: '<a href="/germany/ja/">Germany</a>' }));
  write(
    brokenRoot,
    "germany/ja/index.html",
    page({
      title: "Germany",
      links: '<a href="/missing/">Missing</a><a href="#absent">Fragment</a><a href="https://www.google.com/maps/search/?api=1&amp;amp;query=K%C3%B6ln">Map</a>',
      body: '<div id="duplicate"></div><span id="duplicate"></span><button aria-controls="missing-control">Open</button><img src="/pixel.svg" alt="">'
    })
  );
  write(brokenRoot, "orphan/index.html", page({ title: "Orphan" }));
  write(brokenRoot, "pixel.svg", '<svg width="1" height="1" viewBox="0 0 1 1"></svg>');
  write(brokenRoot, "sitemap.xml", sitemap(["/", "/germany/ja/"]));
  const tiny = { html_bytes: 1, css_bytes: 100000, js_bytes: 100000, shell_bytes: 300000 };
  const broken = validateArtifactQuality({ siteDir: brokenRoot, budget: budgetWith(tiny) });
  const messages = broken.errors.join("\n");
  for (const expected of [
    /broken internal target/,
    /broken fragment/,
    /double-escaped query parameter/,
    /duplicate id values/,
    /aria-controls references missing id/,
    /image lacks intrinsic dimensions/,
    /indexable route is unreachable/,
    /HTML budget exceeded/
  ]) {
    assert.match(messages, expected);
  }
} finally {
  fs.rmSync(fixtureRoot, { recursive: true, force: true });
}

console.log("Artifact quality validator unit tests passed.");
