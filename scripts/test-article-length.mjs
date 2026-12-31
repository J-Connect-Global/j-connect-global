import assert from "node:assert/strict";
import { bodyLength, bodyLengths, checkPair, measurePair } from "./article-length.mjs";

const page = text => '<header>Outside</header><div class="article-body content">' + text +
  ' <svg><text>label</text></svg><script>hidden</script><span hidden>more</span></div>';
const pair = (ja, en) => lang => lang === "ja" ? page("字".repeat(ja)) : page("x".repeat(en));
assert.equal(bodyLength(page("日　A &amp;\n😊")), 4);
assert.deepEqual(checkPair("new", pair(6000, 6000)), []);
assert.match(checkPair("new", pair(5999, 9000))[0], /ja: 5999/);
assert.match(checkPair("new", pair(9000, 5999))[0], /en: 5999/);
assert.equal(checkPair("old", pair(5999, 5999), ["ja"]).length, 1);
assert.equal(checkPair("missing", lang => lang === "ja" ? null : "<main></main>").length, 2);

const measured = measurePair("migration", pair(5999, 6000), ["ja"]);
assert.deepEqual(measured.ja, {count:5999, previousCount:5999, deficit:1, meetsMinimum:false, legacyException:true});
assert.deepEqual(measured.en, {count:6000, previousCount:6000, deficit:0, meetsMinimum:true, legacyException:false});
assert.equal(measurePair("missing", () => null).ja.count, null);

const padded = page("x".repeat(5999) +
  '<aside class="article-experience-invite">example</aside>' +
  '<div class="article-disclaimer">legal</div>' +
  '<p><a class="article-back-link">back</a></p>' +
  '<nav class="learn-tool-links"><span>next</span></nav>');
assert.deepEqual(bodyLengths(padded), {count:5999, previousCount:6019});
assert.match(checkPair("padded", () => padded)[0], /ja: 5999/);
