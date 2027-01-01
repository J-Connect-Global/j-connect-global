import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export const packageName = 'com.jconnectglobal.germany';
export const assetLinksUrl = 'https://j-connect-global.com/.well-known/assetlinks.json';
const relation = 'delegate_permission/common.handle_all_urls';

export function normalizeFingerprint(value) {
  assert(typeof value === 'string', 'Expected public SHA-256 certificate fingerprint');
  assert(/^(?:[0-9a-f]{64}|(?:[0-9a-f]{2}:){31}[0-9a-f]{2})$/i.test(value), 'Invalid public certificate fingerprint');
  return value.replace(/:/g, '').toUpperCase().match(/../g).join(':');
}

export function verifyAssetLinks(statements, expected, {candidate = false} = {}) {
  const fingerprint = normalizeFingerprint(expected);
  assert(Array.isArray(statements), 'Expected JSON statement array');
  const matches = statements.filter(s => s?.target?.namespace === 'android_app' && s.target.package_name === packageName && Array.isArray(s.relation) && s.relation.includes(relation));
  assert(matches.length > 0, 'No production package association');
  assert(!statements.some(s => s?.target?.namespace === 'android_app' && s.target.package_name === packageName + '.qa'), 'QA package must not be associated in production');
  const fingerprints = matches.flatMap(s => {
    assert(Array.isArray(s.target.sha256_cert_fingerprints) && s.target.sha256_cert_fingerprints.length, 'Missing certificate fingerprints');
    return s.target.sha256_cert_fingerprints.map(normalizeFingerprint);
  });
  assert(fingerprints.includes(fingerprint), 'Release certificate is not associated');
  if (candidate) {
    assert(statements.length === 1 && matches.length === 1 && fingerprints.length === 1, 'New candidate must contain only one production certificate statement');
  }
  return true;
}

export async function verifyLiveAssetLinks(expected, fetchImpl = fetch) {
  const fingerprint = normalizeFingerprint(expected);
  const response = await fetchImpl(assetLinksUrl, {redirect:'error', cache:'no-store', credentials:'omit', signal:AbortSignal.timeout(15000)});
  assert.equal(response.status, 200, 'Expected HTTPS 200');
  assert(response.url === assetLinksUrl && !response.redirected, 'Unexpected assetlinks URL or redirect');
  assert(/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type') || ''), 'Expected application/json');
  verifyAssetLinks(await response.json(), fingerprint);
  return true;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [mode, fingerprint, file] = process.argv.slice(2);
  try {
    assert((mode === 'candidate' && file) || (mode === 'live' && !file), 'Usage: node android/verify-assetlinks.mjs candidate <public SHA-256> <JSON file> | live <public SHA-256>');
    if (mode === 'candidate') verifyAssetLinks(JSON.parse(await readFile(file, 'utf8')), fingerprint, {candidate:true});
    else await verifyLiveAssetLinks(fingerprint);
    console.log('Digital Asset Links verification passed (' + mode + '); this does not prove on-device TWA behavior or release signing.');
  } catch (error) {
    console.error('Digital Asset Links verification failed: ' + error.message);
    process.exitCode = 1;
  }
}
