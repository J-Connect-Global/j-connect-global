// Stage only an explicitly reviewed public Android certificate association.
// Never copy the source .well-known directory or enable arbitrary dotfiles.
import assert from "node:assert/strict";
import { appendFile, lstat, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const configName = "config/android-release-assetlinks.json";
const packageName = "com.jconnectglobal.germany";
const relation = "delegate_permission/common.handle_all_urls";
const allowed = ".well-known/assetlinks.json";

function exactKeys(value, expected) {
  assert(value && typeof value === "object" && !Array.isArray(value));
  assert(Object.keys(value).length === expected.length && expected.every(key => Object.hasOwn(value,key)), "Unexpected association fields");
}

export function canonicalAndroidAssociation(raw) {
  assert(Buffer.byteLength(raw, "utf8") <= 4096, "Unexpected association size");
  let parsed;
  try { parsed = JSON.parse(raw); } catch { throw new Error("Invalid association JSON"); }
  assert(Array.isArray(parsed) && parsed.length === 1, "First release requires one statement");
  const statement = parsed[0];
  exactKeys(statement, ["relation", "target"]);
  assert(Array.isArray(statement.relation) && statement.relation.length === 1 && statement.relation[0] === relation, "Unexpected association relation");
  exactKeys(statement.target, ["namespace", "package_name", "sha256_cert_fingerprints"]);
  assert(statement.target.namespace === "android_app", "Unexpected association namespace");
  assert(statement.target.package_name === packageName, "Unexpected association package");
  const fingerprints = statement.target.sha256_cert_fingerprints;
  assert(Array.isArray(fingerprints) && fingerprints.length === 1, "First release requires one reviewed certificate");
  assert(typeof fingerprints[0] === "string" && /^(?:[0-9a-f]{2}:){31}[0-9a-f]{2}$/i.test(fingerprints[0]), "Invalid certificate fingerprint");
  return JSON.stringify([{relation:[relation],target:{namespace:"android_app",package_name:packageName,sha256_cert_fingerprints:[fingerprints[0].toUpperCase()]}}], null, 2) + "\n";
}

async function reviewedConfig(sourceRoot) {
  const file = path.join(sourceRoot, configName);
  let stat;
  try { stat = await lstat(file); }
  catch (error) { if (error.code === "ENOENT") return null; throw error; }
  assert(stat.isFile() && stat.size <= 4096, "Association must be a small regular file");
  assert((await lstat(path.dirname(file))).isDirectory(), "Config directory must not be a symlink");
  return canonicalAndroidAssociation(await readFile(file, "utf8"));
}

export async function stageAndroidAssetLinks({sourceRoot, siteDir, preview = false}) {
  if (preview) return false;
  const json = await reviewedConfig(sourceRoot);
  if (json === null) return false;
  await mkdir(path.join(siteDir, ".well-known"));
  await writeFile(path.join(siteDir, allowed), json, {encoding:"utf8", flag:"wx"});
  return true;
}

// The Pages action dereferences links, so reject symlinks before the archive.
// A hidden directory may exist only at the root and only for this one file.
export async function assertAndroidAssetLinksUpload({sourceRoot, siteDir}) {
  const expected = await reviewedConfig(sourceRoot);
  let seen = false;
  async function walk(directory, relative = "") {
    for (const entry of await readdir(directory, {withFileTypes:true})) {
      const rel = relative ? relative + "/" + entry.name : entry.name;
      const full = path.join(directory, entry.name);
      assert(!entry.isSymbolicLink(), "Symlink is not allowed in public artifact");
      if (entry.name.startsWith(".") || rel.startsWith(".well-known/")) {
        assert(expected !== null, "Unexpected hidden public entry");
        if (rel === ".well-known") {
          assert(entry.isDirectory(), "Expected well-known directory");
        } else {
          assert(rel === allowed && entry.isFile(), "Unexpected hidden public entry");
          assert((await lstat(full)).size <= 4096, "Unexpected association size");
          assert((await readFile(full, "utf8")) === expected, "Staged association mismatch");
          seen = true;
        }
      }
      if (entry.isDirectory()) await walk(full, rel);
      else assert(entry.isFile(), "Unexpected public artifact entry type");
    }
  }
  await walk(siteDir);
  assert.equal(seen, expected !== null, "Missing reviewed association");
  return seen;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const include = await assertAndroidAssetLinksUpload({sourceRoot:root,siteDir:path.join(root,"_site")});
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, "include_hidden_files=" + include + "\n");
  console.log("Public hidden-entry allowlist passed; Android association present: " + include);
}
