import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";
import { classifyBrowserChanges, parseNameStatus, changedIndexUrls, selectTestFiles, changedPhotoCreditPaths, PHOTO_CREDITS, registryPaths, changedRegistryUrls, changedSitemapLastmodUrls, pullRequestDiffBase } from "./select-browser-scope.mjs";

function git(args, allowed = [0]) {
  const r = spawnSync("git", args, { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
  if (r.error || !allowed.includes(r.status)) throw new Error("git " + args[0] + " failed");
  return r.stdout;
}
const readJson = p => JSON.parse(fs.readFileSync(p, "utf8"));
function full(reason) { return { mode: "full", reason, routes: [], assets: [], slugs: [], country: false }; }
function planBrowserTests() {
  const event = process.env.GITHUB_EVENT_NAME;
  let base = process.env.JCONNECT_CI_BASE_SHA || "";
  const head = git(["rev-parse", "HEAD"]).trim();
  if (!["pull_request", "push"].includes(event) || process.env.JCONNECT_CI_FORCED === "true" ||
      !/^[0-9a-f]{40}$/.test(base) || /^0+$/.test(base) || head !== process.env.GITHUB_SHA) {
    return full("manual/scheduled run, new or forced branch, or unverified diff base");
  }
  try {
    if (event === "pull_request") {
      const parents = git(["show", "-s", "--format=%P", head]).trim().split(/\s+/);
      base = pullRequestDiffBase(parents, process.env.JCONNECT_CI_PR_HEAD_SHA);
      if (!base) return full("could not verify both PR merge parents");
    }
    try { git(["cat-file", "-e", base + "^{commit}"]); }
    catch { git(["fetch", "--no-tags", "--depth=1", "origin", base]); }
    const changes = parseNameStatus(git(["diff", "--name-status", "-z", "--no-renames", base, head, "--"]));
    // Classify only tracked files. A clean deterministic build is checked by CI first.
    const records = ["events", "living"].flatMap(section => readJson("content/registry/" + section + ".json"));
    const refs = Object.create(null), indices = Object.create(null), registries = Object.create(null);
    let sitemap = null;
    const creditPaths = changes.some(change => change.path === PHOTO_CREDITS && change.status === "M")
      ? changedPhotoCreditPaths(JSON.parse(git(["show", base + ":" + PHOTO_CREDITS])), readJson(PHOTO_CREDITS))
      : null;
    const paths = new Set([...changes.map(change => change.path), ...(creditPaths ?? [])]);
    for (const p of paths) {
      if (/^assets\/(?:img|images)\/(?:events|living)\/.+\.(?:webp|png|jpe?g)$/.test(p)) {
        const name = p.split("/").at(-1);
        refs[p] = git(["grep", "-l", "-z", "-F", "-e", name, "--",
          "*.html", "*.md", "*.json", "*.mjs", "*.js", "*.css", "*.svg", "*.yml", "*.yaml", "*.ts", "*.tsx", "*.jsx"], [0, 1]).split("\0").filter(Boolean);
      }
      if (registryPaths.includes(p)) {
        registries[p] = changedRegistryUrls(JSON.parse(git(["show", base + ":" + p])), readJson(p));
      }
      if (p === "sitemap.xml") {
        sitemap = changedSitemapLastmodUrls(git(["show", base + ":" + p]), fs.readFileSync(p, "utf8"));
      }
      if (["assets/data/search-index.json", "assets/data/search-index-en.json"].includes(p)) {
        indices[p] = changedIndexUrls(JSON.parse(git(["show", base + ":" + p])), readJson(p));
      }
    }
    const result = classifyBrowserChanges(changes, records, refs, indices, creditPaths, registries, sitemap);
    if (result.mode === "article" && result.routes.some(r => !fs.existsSync(r.url.slice(1) + "index.html"))) {
      return full("a paired edition or target HTML is missing");
    }
    return result;
  } catch (error) {
    console.warn("Selective CI could not prove scope:", error.message);
    return full("diff or dependency inspection failed");
  }
}

let plan;
try { plan = planBrowserTests(); } catch { plan = full("scope computation failed"); }
const dir = "scripts/browser-tests";
let files = [];
if (plan.mode === "article") {
  try {
    const specs = Object.fromEntries(fs.readdirSync(dir).filter(name => /(?:\.spec\.mjs|english-edition\.mjs)$/.test(name))
      .map(name => [name, fs.readFileSync(path.join(dir, name), "utf8")]));
    files = selectTestFiles(plan, specs);
    if (!files) plan = full("required test spec unavailable");
  } catch { plan = full("could not enumerate test specs"); }
}
const env = { ...process.env };
delete env.JCONNECT_CI_ARTICLE_PLAN;
const summary = ["## Browser test scope", "", "- Mode: " + plan.mode, "- Reason: " + plan.reason];
let temp;
if (plan.mode === "article") {
  temp = fs.mkdtempSync(path.join(os.tmpdir(), "jconnect-ci-scope-"));
  env.JCONNECT_CI_ARTICLE_PLAN = path.join(temp, "plan.json");
  fs.writeFileSync(env.JCONNECT_CI_ARTICLE_PLAN, JSON.stringify(plan), "utf8");
  summary.push("- Routes: " + plan.routes.map(r => r.url).join(", "), "- Assets: " + plan.assets.join(", "), "- Test specs: " + files.join(", "));
}
console.log(summary.join("\n"));
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary.join("\n") + "\n");
const escaped = s => s.replaceAll(".", "\\.");
const args = ["node_modules/@playwright/test/cli.js", "test", "--config=playwright.config.mjs"];
if (plan.mode === "full" && process.env.CI) args.push("--workers=2");
if (plan.mode === "article") args.push(...files.map(file => escaped(file) + "$"));
const run = spawnSync(process.execPath, args, { env, stdio: "inherit" });
if (temp) fs.rmSync(temp, { recursive: true, force: true });
if (run.error) throw run.error;
process.exitCode = run.status ?? 1;
