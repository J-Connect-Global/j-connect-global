import { parse, serialize } from "parse5";
import { parse as parseJavaScript } from "acorn";
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildEnglishDetails } from "./build-english.mjs";
import { publishEnglishEdition } from "./english-edition-release.mjs";
import { generatePublicDetails } from "./generate-public-details.mjs";

import { publishUpdates } from "./publish-reader-updates.mjs";
import { publishPwa } from "./pwa.mjs";
import { publishAdvertising } from "./advertising-release.mjs";
import { checkEditorialLanguage } from "./validate-editorial-language.mjs";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceDirectories = ["assets", "germany", "de", "en", "ja", "admin"];
const sourceFiles = [
  "index.html", "404.html", "robots.txt", "llms.txt", "sitemap.xml", "CNAME", "favicon.ico",
  "site.webmanifest", "manifest.json", "browserconfig.xml", "indexnow-key.txt"
];
const rootImagePattern = /\.(?:webp|png|jpe?g|svg)$/i;
export const deploymentManifestFilename = "deployment-manifest.json";

async function existsType(file, type) {
  try {
    const entries = await readdir(path.dirname(file), { withFileTypes: true });
    const entry = entries.find((candidate) => candidate.name === path.basename(file));
    return Boolean(entry && (type === "directory" ? entry.isDirectory() : entry.isFile()));
  } catch {
    return false;
  }
}

async function removeHiddenEntries(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const target = path.join(directory, entry.name);
    if (entry.name.startsWith(".")) {
      await rm(target, { recursive: true, force: true });
    } else if (entry.isDirectory()) {
      await removeHiddenEntries(target);
    }
  }
}

// Edit only literal indentation in whitespace-only text nodes. Retain the line
// break (including between inline links), and never reserialize the document.
const containers = new Set("body header nav main article section aside footer div ul ol li dl form fieldset details figure table thead tbody tfoot tr".split(" "));
const sensitive = new Set("pre code textarea script style template noscript xmp listing plaintext iframe title".split(" "));
// Also compact the exact stock markup whose whitespace cannot be content:
// head metadata, picture's source/img wrappers, and common reader/header
// controls. Keep arbitrary inline prose, custom controls and quote lines out.
const headerMarkupClasses = new Map([
  ["a", new Set(["brand"])],
  ["label", new Set(["search-box"])],
  ["span", new Set(["theme-toggle-track", "theme-toggle-icon", "search-icon", "search-btn-icon"])],
  ["summary", new Set(["header-category-trigger"])],
  ["button", new Set(["search-btn", "theme-toggle"])],
]);
function isSharedMarkupContainer(node, insideHeader) {
  if (node.tagName === "head" || node.tagName === "picture") return true;
  const classes = new Set((node.attrs.find(a => a.name === "class")?.value || "").split(/\s+/));
  if (node.tagName === "a" && node.attrs.some(a => a.name === "data-reader-card") &&
      (classes.has("reader-footer-card") || classes.has("reader-related-card"))) return true;
  const allowed = insideHeader && headerMarkupClasses.get(node.tagName);
  return Boolean(allowed && [...allowed].some(token => classes.has(token)));
}
export function trimArticleIndentation(html, {compactSharedMarkup = true} = {}) {
  const ranges = [];
  function visit(node, insideHeader = false) {
    if (node.tagName && (node.namespaceURI !== "http://www.w3.org/1999/xhtml" ||
        sensitive.has(node.tagName) || node.attrs.some(a => a.name === "contenteditable" ||
          (a.name === "style" && /white-space/i.test(a.value))))) return;
    const header = insideHeader || node.tagName === "header";
    for (const child of node.childNodes || []) {
      if (child.nodeName !== "#text") {
        visit(child, header);
        continue;
      }
      const loc = child.sourceCodeLocation;
      if (!loc || (!containers.has(node.tagName) &&
          !(compactSharedMarkup && node.tagName && isSharedMarkupContainer(node, header)))) continue;
      const {startOffset: start, endOffset: end} = loc;
      if (html[start - 1] !== ">" || html[end] !== "<") continue;
      const raw = html.slice(start, end);
      if (/^[ \t\r\n]+$/.test(raw) && /\n[ \t]+/.test(raw)) {
        ranges.push({start, end, value: raw.replace(/\n[ \t]+/g, "\n")});
      }
    }
  }
  visit(parse(html, {sourceCodeLocationInfo: true}));
  const parts = [];
  let offset = 0;
  for (const {start, end, value} of ranges.sort((a, b) => a.start - b.start)) {
    if (start < offset) return html;
    parts.push(html.slice(offset, start), value);
    offset = end;
  }
  return parts.join("") + html.slice(offset);
}

// Limit compaction to the outlined diagrams tested for pixel parity. Preserve
// all coordinates, command case, IDs, title, description and source files.
export function compactSvgPaths(svg) {
  return svg.replace(/<path\s+d="([0-9., +\-eEMmLlHhVvCcSsQqTtAaZz]+)"\s+id="(path[0-9]+)"\s*\/>/g,
    (_, d, id) => '<path d="' + d.replace(/ *([MmLlHhVvCcSsQqTtAaZz]) */g, "$1") + '" id="' + id + '"/>');
}

async function compactStagedDiagrams(siteDir) {
  let saved = 0;
  for (const relativePath of [
    "assets/images/events/natsu-day-plan.svg",
    "assets/images/learn-german/behoerde-dialogue-route.svg",
    "assets/images/living/anmeldung-route.svg",
    "assets/images/living/bank-account-choice.svg",
    "assets/images/living/birth-procedures-offices-mobile.svg",
    "assets/images/living/birth-procedures-offices.svg",
    "assets/images/living/first-30-days-dependency.svg",
    "assets/images/living/health-insurance-decision.svg",
    "assets/images/living/kita-search-timeline.svg",
    "assets/images/living/moving-timeline.svg",
    "assets/images/living/pregnancy-birth-timeline.svg",
    "assets/images/living/rent-application-pack.svg",
    "assets/images/living/schufa-document-choice.svg",
    "assets/images/living/tax-number-map.svg"
  ]) {
    const file = path.join(siteDir, relativePath);
    if (!await existsType(file, "file")) continue;
    const svg = await readFile(file, "utf8");
    if (svg.includes("\uFFFD") || /<(?:script|style|foreignObject)\b|<!\[CDATA\[/i.test(svg)) continue;
    const compact = compactSvgPaths(svg);
    if (compact.length >= svg.length) continue;
    await writeFile(file, compact, "utf8");
    saved += svg.length - compact.length;
  }
  console.log("Staged SVG path whitespace saved " + saved + " bytes.");
}

// The news hub contains hundreds of repeated card attributes. Remove only
// optional quotes around valid nonempty values, preserving event filter fields.
// Reject any change to the parsed document, including scripts and text nodes.
function compactNewsHub(html) {
  // Keep image markup and document metadata intact for source-based SEO checks.
  const compact = html.replace(/<(?:article|time|div|span|a|h3|p|button|li|ul|summary|details|option|select|h2|section) [^>]+>/g, tag =>
    tag.replace(/ (class|datetime|data-(?!event-(?:format|language|price)=)[a-z-]+|type|role|value|aria-[a-z-]+)="([^"'<>\x60=\s]+)"(?=[ >])/g, " $1=$2"));
  return serialize(parse(compact)) === serialize(parse(html)) ? compact : html;
}

export async function compactStagedArticles(siteDir) {
  let saved = 0, count = 0;
  for (const lang of ["ja", "en"]) {
    // News and columns have one extra path level. Keep the scope explicit
    // so unrelated pages and other nested directories are never traversed.
    for (const section of ["living", "events", "events/news", "events/columns", "learn-german"]) {
      const dir = path.join(siteDir, "germany", lang, section);
      if (!await existsType(dir, "directory")) continue;
      const files = (await readdir(dir, {withFileTypes: true}))
        .filter(item => item.isDirectory())
        .map(item => path.join(dir, item.name, "index.html"));
      // The bilingual news hub also carries every published story card.
      if (section === "events") files.push(path.join(dir, "index.html"));
      for (const file of files) {
        if (!await existsType(file, "file")) continue;
        const html = await readFile(file, "utf8");
        if (!html.includes("<article") || html.includes("\uFFFD")) continue;
        const trimmed = trimArticleIndentation(html);
        const compact = section === "events" && file === path.join(dir, "index.html")
          ? compactNewsHub(trimmed) : trimmed;
        if (compact.length === html.length) continue;
        await writeFile(file, compact, "utf8");
        saved += html.length - compact.length; // Only ASCII indentation and optional quotes removed.
        count++;
      }
    }
  }
  console.log("Staged article indentation: " + count + " pages, " + saved + " bytes saved.");
}

// Only trim indentation in the two media-related scripts, and keep the result
// only if Acorn proves the parsed program (including literal values) is identical.
export function trimMediaScriptIndentation(source) {
  const compact = source.replace(/^[ \t]+/gm, "");
  const ast = text => JSON.stringify(parseJavaScript(text, { ecmaVersion: "latest", sourceType: "script" }),
    (key, value) => key === "start" || key === "end" ? undefined : value);
  try { return ast(source) === ast(compact) ? compact : source; }
  catch { return source; }
}

async function compactStagedMediaScripts(siteDir) {
  for (const name of ["article-analytics.js", "article-image-lightbox.js"]) {
    const file = path.join(siteDir, "assets/js", name);
    if (!await existsType(file, "file")) continue;
    const source = await readFile(file, "utf8");
    const compact = trimMediaScriptIndentation(source);
    if (compact.length < source.length) await writeFile(file, compact, "utf8");
  }
}

export async function buildPagesArtifact({
  siteDir = path.join(rootDir, "_site"),
  now = new Date(),
  commitSha,
  preview = false
} = {}) {
  const resolvedSite = path.resolve(siteDir);
  if (resolvedSite === rootDir || !resolvedSite.startsWith(`${rootDir}${path.sep}`)) {
    throw new Error("Pages artifact directory must be a child of the repository root.");
  }
  await rm(resolvedSite, {
    recursive: true,
    force: true,
    maxRetries: 5,
    retryDelay: 100
  });
  await mkdir(resolvedSite, { recursive: true });

  for (const directory of sourceDirectories) {
    const source = path.join(rootDir, directory);
    if (await existsType(source, "directory")) await cp(source, path.join(resolvedSite, directory), { recursive: true });
  }
  for (const filename of sourceFiles) {
    const source = path.join(rootDir, filename);
    if (await existsType(source, "file")) await cp(source, path.join(resolvedSite, filename));
  }
  for (const entry of await readdir(rootDir, { withFileTypes: true })) {
    if (entry.isFile() && rootImagePattern.test(entry.name)) await cp(path.join(rootDir, entry.name), path.join(resolvedSite, entry.name));
  }
  const publishableKey = process.env.MY_JCONNECT_PUBLISHABLE_KEY;
  if (publishableKey) {
    if (!/^sb_publishable_[\w-]+$/.test(publishableKey)) throw new Error('Expected a Supabase publishable key for My J-Connect.');
    const config = { url: 'https://jbexprjfnwubwcfrtefn.supabase.co', publishableKey, emailOtp:process.env.MY_JCONNECT_EMAIL_OTP_ENABLED === 'true' };
    await writeFile(path.join(resolvedSite, 'assets/data/my-sync.json'), JSON.stringify(config) + '\n', 'utf8');
  }
  await removeHiddenEntries(resolvedSite);
  const resolvedCommitSha = resolveCommitSha(commitSha);
  await writeDeploymentManifest(resolvedSite, { commitSha: resolvedCommitSha, now });

  const generated = await generatePublicDetails({ siteDir: resolvedSite, now });
  buildEnglishDetails(resolvedSite, generated.outputPaths);
  const englishRelease = JSON.parse(await readFile(path.join(rootDir, 'content/english-edition-release.json'), 'utf8'));
  publishEnglishEdition({ siteDir: resolvedSite, catalogDir: path.join(rootDir, 'content/english'), enabled: englishRelease.enabled });
  await publishUpdates(resolvedSite, englishRelease.enabled);
  if (englishRelease.enabled) await publishPwa(resolvedSite);
  await publishAdvertising(resolvedSite, englishRelease.enabled, { preview });
  await compactStagedArticles(resolvedSite);
  await compactStagedDiagrams(resolvedSite);
  await compactStagedMediaScripts(resolvedSite);
  await checkEditorialLanguage(path.join(rootDir, "content"));
  await checkEditorialLanguage(resolvedSite);
  return { siteDir: resolvedSite, commitSha: resolvedCommitSha, ...generated };
}

export function resolveCommitSha(value) {
  const candidate = String(value || process.env.JCONNECT_DEPLOYMENT_SHA || "").trim()
    || execFileSync("git", ["rev-parse", "HEAD"], { cwd: rootDir, encoding: "utf8" }).trim();
  if (!/^[0-9a-f]{40}$/i.test(candidate)) throw new Error("Deployment manifest commit SHA must be a full 40-character Git SHA.");
  return candidate.toLowerCase();
}

export async function writeDeploymentManifest(siteDir, { commitSha, now = new Date() }) {
  const manifest = {
    schema_version: 1,
    commit_sha: resolveCommitSha(commitSha),
    built_at: now.toISOString()
  };
  await writeFile(
    path.join(siteDir, deploymentManifestFilename),
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf8"
  );
  return manifest;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const siteArg = process.argv.indexOf("--site-dir");
  const siteDir = siteArg >= 0 && process.argv[siteArg + 1] ? path.resolve(process.argv[siteArg + 1]) : path.join(rootDir, "_site");
  const commitArg = process.argv.indexOf("--commit-sha");
  const commitSha = commitArg >= 0 ? process.argv[commitArg + 1] : undefined;
  buildPagesArtifact({ siteDir, commitSha }).then((result) => {
    console.log(`Built ${result.siteDir} at ${result.commitSha} with ${result.community} Community and ${result.jobs} Jobs detail pages (${result.indexableJobs} indexable Jobs).`);
  }).catch((error) => {
    console.error(error.stack || error.message);
    process.exitCode = 1;
  });
}
