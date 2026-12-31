import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { measurePair, minimum } from "./article-length.mjs";

const json = file => JSON.parse(fs.readFileSync(file, "utf8"));
const legacyPath = "scripts/legacy-short-articles.json";
const legacy = json(legacyPath);
const layoutPath = "scripts/legacy-layout-adjusted-articles.json";
const layoutSnapshot = json(layoutPath);
const layoutLegacy = layoutSnapshot.editions;
const errors = [];
const rows = [];
const report = process.argv.includes("--report");
const args = process.argv.indexOf("--base-ref");
if (args >= 0 && !process.argv[args + 1]) throw Error("--base-ref requires a fetched git reference");
const baseRef = args >= 0 ? process.argv[args + 1] :
  (process.env.GITHUB_EVENT_NAME === "pull_request" && process.env.GITHUB_BASE_REF
    ? "origin/" + process.env.GITHUB_BASE_REF : "");

if (legacy === null || typeof legacy !== "object" || Array.isArray(legacy)) throw Error("Invalid legacy exception mapping");
for (const [id, langs] of Object.entries(legacy)) {
  if (!Array.isArray(langs) || !langs.length || new Set(langs).size !== langs.length ||
      langs.some(lang => lang !== "ja" && lang !== "en")) throw Error("Invalid legacy exception for " + id);
}

if (layoutSnapshot.schemaVersion !== 1 || !/^[0-9a-f]{40}$/u.test(layoutSnapshot.baselineCommit) ||
    !layoutLegacy || typeof layoutLegacy !== "object" || Array.isArray(layoutLegacy)) {
  throw Error("Invalid layout-adjusted exception mapping");
}
for (const [id, editions] of Object.entries(layoutLegacy)) {
  if (!editions || typeof editions !== "object" || Array.isArray(editions) || !Object.keys(editions).length) {
    throw Error("Invalid layout-adjusted exception for " + id);
  }
  for (const [lang, baseline] of Object.entries(editions)) {
    if (!["ja", "en"].includes(lang) || !baseline ||
        !Number.isInteger(baseline.previousCount) || baseline.previousCount < minimum ||
        !Number.isInteger(baseline.count) || baseline.count < 0 || baseline.count >= minimum ||
        legacy[id]?.includes(lang)) throw Error("Invalid layout-adjusted exception for " + id + " " + lang);
  }
}

// CI already fetches the PR base before validation. Only the initial migration
// may introduce the baseline; subsequent PRs may remove entries but not add them.
if (baseRef) {
  execFileSync("git", ["rev-parse", "--verify", baseRef], { stdio: "ignore" });
  const found = execFileSync("git", ["ls-tree", "--name-only", baseRef, "--", legacyPath], { encoding: "utf8" }).trim();
  if (found) {
    const prior = JSON.parse(execFileSync("git", ["show", baseRef + ":" + legacyPath], { encoding: "utf8" }));
    for (const [id, langs] of Object.entries(legacy)) {
      for (const lang of langs) {
        if (!Object.hasOwn(prior, id) || !prior[id].includes(lang)) {
          errors.push(id + " " + lang + ": newly added legacy exception is forbidden");
        }
      }
    }
  }
  const layoutFound = execFileSync("git", ["ls-tree", "--name-only", baseRef, "--", layoutPath], { encoding: "utf8" }).trim();
  if (layoutFound) {
    const priorSnapshot = JSON.parse(execFileSync("git", ["show", baseRef + ":" + layoutPath], { encoding: "utf8" }));
    if (priorSnapshot.baselineCommit !== layoutSnapshot.baselineCommit) errors.push("Layout migration baseline commit must not change");
    for (const [id, editions] of Object.entries(layoutLegacy)) {
      for (const [lang, baseline] of Object.entries(editions)) {
        const old = priorSnapshot.editions[id]?.[lang];
        if (!old || old.count !== baseline.count || old.previousCount !== baseline.previousCount) {
          errors.push(id + " " + lang + ": newly added or changed layout-adjusted legacy exception is forbidden");
        }
      }
    }
  }
}

const seen = new Set();
for (const section of ["living", "events", "learn-german"]) {
  for (const row of json("content/registry/" + section + ".json")) {
    if (row.published !== true) continue;
    if (!row.url.startsWith("/germany/ja/")) throw Error("Unexpected article route: " + row.url);
    if (seen.has(row.id)) throw Error("Duplicate article id: " + row.id);
    seen.add(row.id);
    const htmlBlobs = {};
    const read = lang => {
      const file = path.join("_site", row.url.replace("/ja/", "/" + lang + "/"), "index.html");
      const html = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
      if (html !== null) htmlBlobs[lang] = createHash("sha256").update(html).digest("hex");
      return html;
    };
    const oldExempt = Object.hasOwn(legacy, row.id) ? legacy[row.id] : [];
    const adjusted = Object.hasOwn(layoutLegacy, row.id) ? layoutLegacy[row.id] : {};
    const exempt = [...oldExempt, ...Object.keys(adjusted)];
    const result = measurePair(row.id, read, exempt);
    rows.push({ ...result, section, url: row.url });
    for (const lang of ["ja", "en"]) {
      const value = result[lang];
      value.layoutAdjustmentException = Object.hasOwn(adjusted, lang);
      value.htmlSha256 = htmlBlobs[lang] ?? null;
      if (value.layoutAdjustmentException && value.count !== null && !value.meetsMinimum &&
          (value.count < adjusted[lang].count || value.previousCount < minimum)) {
        errors.push(row.id + " " + lang + ": layout-adjusted legacy edition fell below its migration baseline");
      }
      if (value.count === null) errors.push(row.id + " " + lang + ": missing page or .article-body");
      else if (!value.meetsMinimum && !value.legacyException) {
        errors.push(row.id + " " + lang + ": " + value.count + "/" + minimum + " non-whitespace characters");
      }
    }
  }
}
if (!rows.length) throw Error("No published articles found");
for (const id of new Set([...Object.keys(legacy), ...Object.keys(layoutLegacy)])) {
  if (!seen.has(id)) errors.push(id + ": legacy exception is not a published article");
}
const counts = {
  articlePairs: rows.length,
  pages: rows.length * 2,
  bothMeetMinimum: rows.filter(row => row.ja.meetsMinimum && row.en.meetsMinimum).length,
  missingPages: rows.reduce((n, row) => n + ["ja", "en"].filter(lang => row[lang].count === null).length, 0),
  jaBelowMinimum: rows.filter(row => row.ja.deficit > 0).length,
  enBelowMinimum: rows.filter(row => row.en.deficit > 0).length,
  staleExceptions: rows.flatMap(row => ["ja", "en"].filter(lang =>
    row[lang].legacyException && row[lang].meetsMinimum).map(lang => ({ id: row.id, lang }))),
};
if (report) {
  // Exception flags only describe transitional CI behavior. Every shortage
  // is reported and must remain visible to the quality ledger.
  let gitHead = process.env.GITHUB_SHA || null;
  try { gitHead = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(); } catch {}
  console.log(JSON.stringify({ schemaVersion: 2, gitHead, minimum, counts, rows }, null, 2));
} else {
  console.log("Checked " + counts.articlePairs + " article pairs for the 6,000-character minimum.");
  console.log("Both meet: " + counts.bothMeetMinimum + "; JA below: " + counts.jaBelowMinimum +
    "; EN below: " + counts.enBelowMinimum + "; missing pages: " + counts.missingPages);
  for (const item of counts.staleExceptions) {
    console.warn(item.id + " " + item.lang + ": meets minimum; remove stale legacy exception in the next coordinated update");
  }
}
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
}
