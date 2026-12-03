import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync(new URL("../apps-script/letter-explainer/Code.gs", import.meta.url), "utf8");

assert.match(source, /HEAVY_EFFORT\s+任意。既定 medium。/);
assert.match(source, /if \(heavy\) return String\(props\.getProperty\('HEAVY_EFFORT'\) \|\| 'medium'\)\.trim\(\);/);
assert.match(source, /WEB_SEARCH\s+任意。既定 off。/);
assert.match(source, /getProperty\('WEB_SEARCH'\) \|\| 'off'\)\.trim\(\)\.toLowerCase\(\) === 'on'/);
assert.doesNotMatch(source, /WEB_SEARCH.*既定 on|HEAVY_EFFORT.*既定 high|既定はオン/);

console.log("Letter explainer cost-safe defaults passed.");

const {runInNewContext} = await import('node:vm');
const guide = '/germany/en/living/rent-apartment-germany/';
const submitted = [{url:guide,title:'Renting a home in Germany'}];
const chat = runInNewContext(source + '\nleChatForRequest_', {});
const english = chat({locale:'en',sources:JSON.stringify(submitted)});
assert.match(english.system, /Answer in clear English/);
const result = english.sanitize({answer:'Check the deposit.',sources:[
  {url:'https://j-connect-global.com'+guide,title:'Wrong title'}, {url:guide},
  {url:'/germany/en/living/another-guide/'}, {url:'https://example.com/'}
]});
assert.deepEqual(JSON.parse(JSON.stringify(result.sources)), submitted);
assert.match(chat({sources:[]}).system, /日本語で答えます/);
