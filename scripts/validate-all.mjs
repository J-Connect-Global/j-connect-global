import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const withBuild = process.argv.includes("--build");
const withBrowser = process.argv.includes("--with-browser");
const summaryArgs = process.env.GITHUB_STEP_SUMMARY ? ["--github-summary"] : [];

const steps = [
  ["Advertising release, expiry, consent and private records", "scripts/test-advertising.mjs"],
  ["Date changes, local reporting and bilingual reader tools", "scripts/test-reader-updates.mjs"],
  ["Selective browser CI policy", "scripts/test-select-browser-scope.mjs"],
  ["English illustration localization", "scripts/test-english-illustrations.mjs"],
  ["Christmas map geographic/artifact contracts", "scripts/test-christmas-maps.mjs"],
  ["Front-matter synchronization", "scripts/sync-content-frontmatter.mjs"],
  ["Japanese-first heading terms", "scripts/test-japanese-heading-terms.mjs"],
  ["Editorial content quality", "scripts/validate-editorial-content.mjs"],
  ["Article photo credits", "scripts/validate-article-photo-credits.mjs"],
  ["Article image sequence", "scripts/validate-article-images.mjs"],
  ["Content metadata policy", "scripts/test-content-metadata.mjs"],
  ["Learn German flashcard data", "scripts/test-learn-german-flashcards.mjs"],
  ["German audio playback and budget", "scripts/test-german-audio.mjs"],
  ["News fetcher contract", "scripts/test-news-fetcher.mjs"],
  ["Deployment manifest contract", "scripts/test-deployment-manifest.mjs"],
  ["Android association staging / hidden upload allowlist", "scripts/test-android-assetlinks-staging.mjs"],
  ["IndexNow submission", "scripts/test-indexnow.mjs"],
  ["Accessibility behavior contracts", "scripts/test-accessibility-contracts.mjs"],
  ["Artifact quality validator contracts", "scripts/test-artifact-quality.mjs"],
  ["Tourism usability", "scripts/test-tourism-usability.mjs"],
  ["Community data", "scripts/validate-community.mjs"],
  ["Jobs data", "scripts/validate-jobs.mjs"],
  ["Submission moderation", "scripts/validate-submission-moderation.mjs"],
  ["Public data pipeline", "scripts/test-public-data-pipeline.mjs"],
  ["Public data publication", "scripts/test-public-data-publication.mjs"],
  ["Public data quality unit tests", "scripts/test-public-data-quality.mjs"],
  ["Directory capabilities", "scripts/test-directory-capabilities.mjs"],
  ["Public data quality baseline", "scripts/report-public-data-quality.mjs", "--check-baseline", ...summaryArgs],
  ["Image asset budget", "scripts/image-asset-budget.mjs", "--check", ...summaryArgs],
  ["GAS submissions", "scripts/test-gas-submissions.mjs"],
  ["Letter explainer cost controls", "scripts/test-letter-explainer-cost-controls.mjs"],
  ["My J-Connect account isolation", "scripts/test-my-sync.mjs"],
  ["My J-Connect admin security and analytics", "scripts/test-my-jconnect-admin.mjs"],
  ["Community messaging", "scripts/test-community-messaging.mjs"],
  ["Content registry and output", "scripts/validate-content.mjs"],
  ["Editorial freshness", "scripts/report-content-freshness.mjs", ...summaryArgs],
  ["Travel guide duplication", "scripts/check-travel-guide-duplication.mjs"],
  ["JA layout governance", "scripts/validate-layout.mjs"],
  ["Static site", "scripts/validate-static-site.mjs"],
  ["SEO intent map", "scripts/validate-seo-intents.mjs"],
  ["Site identity", "scripts/validate-site-identity.mjs"],
  ["Production parity markers", "scripts/validate-production-parity.mjs"],
  ["Pages size reporting", "scripts/test-pages-size.mjs"],
  ["Build Pages artifact", "scripts/build-pages-artifact.mjs", "--site-dir", "_site"],
  ["Article length boundaries", "scripts/test-article-length.mjs"],
  ["Bilingual article minimum", "scripts/validate-article-length.mjs"],
  ["Artifact site identity", "scripts/validate-site-identity.mjs", "--site-dir", "_site"],
  ["Crawler-first public list snapshots", "scripts/test-public-list-snapshots.mjs", "--site-dir", "_site"],
  ["Public detail generation", "scripts/test-public-detail-generation.mjs", "--site-dir", "_site"],
  ["Artifact route, accessibility, and budget quality", "scripts/validate-artifact-quality.mjs", "--site-dir", "_site", ...summaryArgs],
  ["Production SEO unit tests", "scripts/test-production-seo.mjs"],
  ["Production SEO artifact", "scripts/validate-production-seo.mjs", "--site-dir", "_site", ...summaryArgs]
];

function run(command, args, label) {
  console.log(`\n[validate] ${label}`);
  const result = spawnSync(command, args, {
    cwd: rootDir,
    stdio: "inherit",
    env: process.env
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

if (withBuild) run(process.execPath, ["scripts/build-site.mjs"], "Build generated site files");
for (const [label, script, ...args] of steps) run(process.execPath, [script, ...args], label);
if (JSON.parse(fs.readFileSync(path.join(rootDir, 'content/english-edition-release.json'), 'utf8')).enabled) {
  run(process.execPath, ['scripts/build-english.mjs', '--check-coverage', '--site-dir', '_site'], 'Complete English edition route and illustration coverage');
}
if (withBrowser) {
  run(
    process.execPath,
    ["node_modules/@playwright/test/cli.js", "test", "--config=playwright.config.mjs"],
    "Browser runtime smoke tests"
  );
}

console.log("\nAll requested validation checks passed.");
