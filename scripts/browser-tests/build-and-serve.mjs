import path from "node:path";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { buildPagesArtifact } from "../build-pages-artifact.mjs";

const siteDir = path.resolve(process.cwd(), "_site");
if (process.env.CI === "true" && process.env.JCONNECT_CI_REUSE_SITE === "true") {
  // Reuse only the artifact produced and validated earlier in this same job.
  // Never reuse a cross-commit artifact or silently accept a missing manifest.
  const manifest = JSON.parse(await readFile(path.join(siteDir, "deployment-manifest.json"), "utf8"));
  const head = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  if (manifest.schema_version !== 1 || manifest.commit_sha !== head || head !== process.env.GITHUB_SHA) {
    throw new Error("Cannot reuse Pages artifact: exact validated commit does not match.");
  }
  console.log("Reusing validated Pages artifact at " + head);
} else {
  await buildPagesArtifact({ siteDir });
}
process.env.STATIC_ROOT = siteDir;
await import("./static-server.mjs");
