import fs from "node:fs";
import path from "node:path";
import { checkPair } from "./article-length.mjs";

const json = file => JSON.parse(fs.readFileSync(file, "utf8"));
// Frozen on 2026-12-30. Only remove exemptions when an older edition is expanded.
const legacy = json("scripts/legacy-short-articles.json");
const errors = [];
let checked = 0;
for (const section of ["living", "events", "learn-german"]) {
  for (const row of json("content/registry/" + section + ".json")) {
    if (!row.published && row.status !== "published") continue;
    if (!row.url.startsWith("/germany/ja/")) throw Error("Unexpected article route: " + row.url);
    const read = lang => {
      const file = path.join("_site", row.url.replace("/ja/", "/" + lang + "/"), "index.html");
      return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
    };
    errors.push(...checkPair(row.id, read, Object.hasOwn(legacy, row.id) ? legacy[row.id] : []));
    checked++;
  }
}
if (!checked) throw Error("No published articles found");
console.log("Checked " + checked + " article pairs for the 6,000-character minimum.");
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
}
