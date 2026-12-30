import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { measurePair, minimum } from "./article-length.mjs";

const json = file => JSON.parse(fs.readFileSync(file, "utf8"));
const legacyPath = "scripts/legacy-short-articles.json";
const legacy = json(legacyPath);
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
}

const seen = new Set();
for (const section of ["living", "events", "learn-german"]) {
  for (const row of json("content/registry/" + section + ".json")) {
    if (row.published !== true) continue;
    if (!row.url.startsWith("/germany/ja/")) throw Error("Unexpected article route: " + row.url);
    if (seen.has(row.id)) throw Error("Duplicate article id: " + row.id);
    seen.add(row.id);
    const read = lang => {
      const file = path.join("_site", row.url.replace("/ja/", "/" + lang + "/"), "index.html");
      return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
    };
    const exempt = Object.hasOwn(legacy, row.id) ? legacy[row.id] : [];
    const result = measurePair(row.id, read, exempt);
    rows.push({ ...result, section, url: row.url });
    for (const lang of ["ja", "en"]) {
      const value = result[lang];
      if (value.count === null) errors.push(row.id + " " + lang + ": missing page or .article-body");
      else if (!value.meetsMinimum && !value.legacyException) {
        errors.push(row.id + " " + lang + ": " + value.count + "/" + minimum + " non-whitespace characters");
      }
    }
  }
}
if (!rows.length) throw Error("No published articles found");
for (const id of Object.keys(legacy)) {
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
  console.log(JSON.stringify({ minimum, counts, rows }, null, 2));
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
