import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { trimArticleIndentation, writeDeploymentManifest } from "./build-pages-artifact.mjs";
import { verifyDeploymentSha } from "./verify-deployment-sha.mjs";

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
console.log("Staged article whitespace tests passed.");

const expectedSha = "a".repeat(40);
const staleSha = "b".repeat(40);
const builtAt = new Date("2026-07-23T10:00:00.000Z");
const tempDir = await mkdtemp(path.join(os.tmpdir(), "jconnect-deployment-"));
try {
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
