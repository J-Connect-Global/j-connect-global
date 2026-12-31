import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { compactSvgPaths, compactStagedArticles, trimArticleIndentation, writeDeploymentManifest } from "./build-pages-artifact.mjs";
import { verifyDeploymentSha } from "./verify-deployment-sha.mjs";

const diagram = '<path\n d="m 1,2 l -3.4 5e-2 Z"\n id="path10" />';
const reduced = '<path d="m1,2l-3.4 5e-2Z" id="path10"/>';
assert.equal(compactSvgPaths(diagram), reduced);
assert.equal(compactSvgPaths(reduced), reduced);
const untouched = '<title>m 1 Z</title><path d="M 1 2" fill="red" id="path4"/>';
assert.equal(compactSvgPaths(untouched), untouched);

// Protect text content, script data, attributes, and preformatted or editable
// subtrees while exercising the same staged transformation as production.
const protectedMarkup = [
  '<pre><div>\n    <b> text </b></div></pre>',
  '<code><div>\n    <span> x </span></div></code>',
  '<script type="application/ld+json">\n  {"name":"文  字"}\n</script>',
  '<script>const text = "<div>\\n   <b>";</script>',
  '<style>\n    div { white-space: normal }\n</style>',
  '<textarea>\n    A  B\n</textarea>',
  '<template><div>\n   <span>text</span></div></template>',
  '<div style="white-space: pre-wrap">\n    <a>保持</a></div>',
  '<div contenteditable>\n    <b>edit</b></div>',
  '<div data-label=">\n    <">\n  本文  A  B\n   <i>末尾</i></div>',
  '<div>&nbsp;\n   <img alt="行  間"></div>',
  '<svg><text>\n    x</text></svg>',
  '<!-- <div>\n   <img> -->'
].join("");
const article = '<article>\n    <div>👪</div>\r\n\t<a href="/ja/">日本語</a>\n    <a href="/en/">English</a> ' +
  protectedMarkup + '\n    </article>';
const compact = '<article>\n<div>👪</div>\r\n<a href="/ja/">日本語</a>\n<a href="/en/">English</a> ' +
  protectedMarkup + '\n</article>';
assert.equal(trimArticleIndentation(article), compact);
assert.equal(trimArticleIndentation(compact), compact);
assert.equal(Buffer.byteLength(article) - Buffer.byteLength(compact), 13);
// Only the common wrappers are eligible; ordinary inline content and editable
// or preformatted subtrees keep the original indentation.
const sharedMarkup = '<!doctype html><html><head>\n    <meta charset="utf-8">\n    <title>Title</title>\n    </head><body>' +
  '<header><a class="brand">\n    <img alt="Brand">\n    <span>Site</span>\n    </a>' +
  '<label class="search-box">\n    <span>Search</span>\n    <input>\n    </label></header>' +
  '<main><a class="reader-related-card" data-reader-card>\n    <div>Card</div>\n    <div>Text</div>\n    </a>' +
  '<picture>\n    <source media="(max-width: 600px)">\n    <img alt="Picture">\n    </picture>' +
  '<a class="reader-related-card">\n    <span>Preserve</span>\n    </a>' +
  '<p><span>\n    <b>Inline</b>\n    <i>Prose</i>\n    </span></p>' +
  '<div style="white-space: pre"><a data-reader-card class="reader-footer-card">\n    <div>Exact</div>\n    </a></div>' +
  '<label class="search-box">\n    <span>Custom</span>\n    </label></main></body></html>';
const sharedExpected = sharedMarkup
  .replace('<head>\n    ', '<head>\n').replace('charset="utf-8">\n    ', 'charset="utf-8">\n').replace('</title>\n    ', '</title>\n')
  .replace('<a class="brand">\n    ', '<a class="brand">\n').replace('alt="Brand">\n    ', 'alt="Brand">\n').replace('<span>Site</span>\n    ', '<span>Site</span>\n')
  .replace('<label class="search-box">\n    ', '<label class="search-box">\n').replace('<span>Search</span>\n    ', '<span>Search</span>\n').replace('<input>\n    ', '<input>\n')
  .replace('data-reader-card>\n    ', 'data-reader-card>\n').replace('<div>Card</div>\n    ', '<div>Card</div>\n').replace('<div>Text</div>\n    ', '<div>Text</div>\n')
  .replace('<picture>\n    ', '<picture>\n').replace('media="(max-width: 600px)">\n    ', 'media="(max-width: 600px)">\n').replace('alt="Picture">\n    ', 'alt="Picture">\n');
assert.equal(trimArticleIndentation(sharedMarkup, {compactSharedMarkup: false}), sharedMarkup);
assert.equal(trimArticleIndentation(sharedMarkup), sharedExpected);
assert.equal(trimArticleIndentation(sharedExpected), sharedExpected);
console.log("Staged article whitespace tests passed.");

const expectedSha = "a".repeat(40);
const staleSha = "b".repeat(40);
const builtAt = new Date("2026-07-23T10:00:00.000Z");
const tempDir = await mkdtemp(path.join(os.tmpdir(), "jconnect-deployment-"));
try {
  const cases = [
    ["ja/events", article, compact],
    ["en/events", article, compact],
    ["ja/living", article, null],
    ["ja/events/news/story", article, compact],
    ["en/events/columns/story", article, compact],
    ["en/events/news/not-an-article", "<main>\n   <p>List</p></main>", null],
    ["ja/events/columns/damaged", article + "\uFFFD", null],
    ["ja/learn-german/hospital-phrases", article, compact],
    ["en/learn-german/telephone-phrases", article, compact],
    ["ja/learn-german", article, null],
    ["en/learn-german/flashcards", "<main>\n   <div>Cards</div></main>", null],
    ["ja/learn-german/tools/deck", article, null],
    ["ja/living/routes/family", article, null],
    ["en/advertising/example", article, null]
  ];
  for (const [route, html] of cases) {
    const dir = path.join(tempDir, "germany", route);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "index.html"), html);
  }
  await compactStagedArticles(tempDir);
  for (const [route, original, expected] of cases) {
    assert.equal(await readFile(path.join(tempDir, "germany", route, "index.html"), "utf8"),
      expected ?? original, route);
  }

  await writeDeploymentManifest(tempDir, { commitSha: expectedSha, now: builtAt });
  assert.deepEqual(
    JSON.parse(await readFile(path.join(tempDir, "deployment-manifest.json"), "utf8")),
    { schema_version: 1, commit_sha: expectedSha, built_at: builtAt.toISOString() }
  );
} finally {
  await rm(tempDir, { recursive: true, force: true });
}

let calls = 0;
const manifest = await verifyDeploymentSha({
  expectedSha,
  attempts: 2,
  delayMs: 0,
  sleepImpl: async () => {},
  fetchImpl: async () => {
    calls += 1;
    return {
      ok: true,
      status: 200,
      json: async () => ({
        schema_version: 1,
        commit_sha: calls === 1 ? staleSha : expectedSha,
        built_at: builtAt.toISOString()
      })
    };
  }
});
assert.equal(calls, 2);
assert.equal(manifest.commit_sha, expectedSha);

await assert.rejects(
  verifyDeploymentSha({
    expectedSha,
    fetchImpl: async () => ({ ok: false, status: 404, json: async () => ({}) })
  }),
  /HTTP 404/
);
await assert.rejects(
  verifyDeploymentSha({
    expectedSha,
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      json: async () => ({ schema_version: 1, commit_sha: staleSha, built_at: builtAt.toISOString() })
    })
  }),
  /Stale GitHub Pages deployment/
);

console.log("Deployment manifest validation passed.");
