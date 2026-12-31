import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { canonicalAndroidAssociation, stageAndroidAssetLinks, assertAndroidAssetLinksUpload } from "./stage-android-assetlinks.mjs";

const root = await mkdtemp(path.join(os.tmpdir(), "jconnect-android-dal-"));
try {
  const sourceRoot = path.join(root,"src"), siteDir = path.join(root,"site");
  await mkdir(path.join(sourceRoot,"config"),{recursive:true});
  await mkdir(siteDir);
  await writeFile(path.join(siteDir,"index.html"),"fixture");
  const opts = {sourceRoot,siteDir};
  assert.equal(await stageAndroidAssetLinks(opts),false);
  assert.equal(await assertAndroidAssetLinksUpload(opts),false);
  // Synthetic certificate ONLY in the temporary fixture. Never publish it.
  const fp = Array.from({length:32},(_,i)=>i.toString(16).padStart(2,"0")).join(":");
  const statement = {relation:["delegate_permission/common.handle_all_urls"],target:{namespace:"android_app",package_name:"com.jconnectglobal.germany",sha256_cert_fingerprints:[fp]}};
  const source = path.join(sourceRoot,"config/android-release-assetlinks.json");
  const target = path.join(siteDir,".well-known/assetlinks.json");
  const raw = JSON.stringify([statement]);
  assert.throws(()=>canonicalAndroidAssociation(JSON.stringify([{...statement,target:{...statement.target,package_name:"com.jconnectglobal.germany.qa"}}])));
  assert.throws(()=>canonicalAndroidAssociation(JSON.stringify([{...statement,target:{...statement.target,sha256_cert_fingerprints:["invalid"]}}])));
  assert.throws(()=>canonicalAndroidAssociation(JSON.stringify([{...statement,extra:"unexpected"}])));
  await writeFile(source,raw);
  assert.equal(await stageAndroidAssetLinks({...opts,preview:true}),false);
  await assert.rejects(readFile(target),{code:"ENOENT"});
  await assert.rejects(assertAndroidAssetLinksUpload(opts),/Missing reviewed association/);
  assert.equal(await stageAndroidAssetLinks(opts),true);
  assert.equal(await readFile(target,"utf8"),canonicalAndroidAssociation(raw));
  assert.equal(await assertAndroidAssetLinksUpload(opts),true);
  await writeFile(path.join(siteDir,".well-known/other.json"),"fixture");
  await assert.rejects(assertAndroidAssetLinksUpload(opts),/Unexpected hidden public entry/);
  await rm(path.join(siteDir,".well-known/other.json"));
  await mkdir(path.join(siteDir,"nested"));
  await writeFile(path.join(siteDir,"nested/.not-public"),"fixture");
  await assert.rejects(assertAndroidAssetLinksUpload(opts),/Unexpected hidden public entry/);
  await rm(path.join(siteDir,"nested/.not-public"));
  await writeFile(target,"[]");
  await assert.rejects(assertAndroidAssetLinksUpload(opts),/Staged association mismatch/);
  await rm(source);
  await assert.rejects(assertAndroidAssetLinksUpload(opts),/Unexpected hidden public entry/);
  await rm(path.join(siteDir,".well-known"),{recursive:true});
  assert.equal(await assertAndroidAssetLinksUpload(opts),false);
  console.log("Android association staging / hidden-file allowlist fixtures passed.");
} finally {
  await rm(root,{recursive:true,force:true});
}
