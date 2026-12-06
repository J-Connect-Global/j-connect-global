import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { englishIllustrationUrl, englishIllustrationSrcset, checkEnglishIllustrations } from './english-illustrations.mjs';

const origin = 'https://j-connect-global.com';
const map = (city, edition) => `/assets/images/events/christmas-maps-2026/${city}-christmas-map-2026-${edition}.webp`;
const ja = map('cologne', 'ja');
const en = map('cologne', 'en');
const svg = '/assets/images/living/uae-route-overview.svg';
const englishSvg = '/assets/images/en/living/uae-route-overview.svg';

test('all eleven Christmas maps use their explicit English raster assets', () => {
  for (const city of ['duesseldorf', 'cologne', 'aachen', 'neuss', 'frankfurt', 'nuremberg', 'dresden', 'stuttgart', 'munich', 'berlin', 'hamburg']) {
    assert.equal(englishIllustrationUrl(map(city, 'ja')), map(city, 'en'));
    assert.equal(englishIllustrationUrl(map(city, 'en')), map(city, 'en'));
  }
});

test('relative and canonical absolute raster URLs preserve query and fragment suffixes', () => {
  for (const prefix of ['', origin]) {
    for (const suffix of ['', '?v=20261205', '#venues', '?v=2&size=1440#venues', '#venues?detail=1']) {
      assert.equal(englishIllustrationUrl(prefix + ja + suffix), prefix + en + suffix);
    }
  }
});

test('foreign origins and noncanonical absolute URLs are left untouched', () => {
  for (const prefix of ['https://example.com', 'https://j-connect-global.com.example.com', 'https://j-connect-global.com@example.com', 'http://j-connect-global.com', '//j-connect-global.com']) {
    const url = prefix + ja + '?v=1#venues';
    assert.equal(englishIllustrationUrl(url), url);
  }
});

test('SVG catalogues retain their current translation and unknown images remain unchanged', () => {
  assert.equal(englishIllustrationUrl(svg + '?v=1#route'), englishSvg + '?v=1#route');
  assert.equal(englishIllustrationUrl(origin + svg), origin + englishSvg);
  for (const url of [englishSvg, '/assets/images/living/uncatalogued-map.svg', '/assets/images/events/unrelated-ja.webp']) {
    assert.equal(englishIllustrationUrl(url), url);
  }
});

test('srcset localizes raster and SVG candidates without changing descriptors, suffixes or spacing', () => {
  const foreign = 'https://example.com' + ja;
  const original = ` ${ja}?v=1,2#venues 1440w,\n${origin + ja} 2x, ${svg}?theme=dark#route 1x, ${foreign} 480w, data:image/png;base64,AAAA 1x`;
  const expected = ` ${en}?v=1,2#venues 1440w,\n${origin + en} 2x, ${englishSvg}?theme=dark#route 1x, ${foreign} 480w, data:image/png;base64,AAAA 1x`;
  assert.equal(englishIllustrationSrcset(original), expected);
});

test('srcset preserves commas inside URL suffixes and handles tightly separated descriptors', () => {
  const suffix = '?fallbacks=first,' + ja + '#venues';
  assert.equal(englishIllustrationSrcset(`${ja + suffix} 1440w,${svg} 2x, ${ja}, ${en} 1x`),
    `${en + suffix} 1440w,${englishSvg} 2x, ${en}, ${en} 1x`);
  assert.equal(englishIllustrationSrcset(' \n'), ' \n');
});

function fixture(t, html, assets = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jconnect-english-images-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, 'germany/en'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'germany/en/index.html'), html);
  for (const [url, contents] of Object.entries(assets)) {
    const file = path.join(dir, url);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, contents);
  }
  return dir;
}

test('English output checks raster existence separately from SVG label parsing', t => {
  const dir = fixture(t, `<a href="${en}#venues"><img src="${en}?v=1" srcset="${origin + en}?fallbacks=first,${ja} 1440w"></a><img src="${englishSvg}">`, {
    [en]: Buffer.from([0x52, 0x49, 0x46, 0x46, 0xff, 0x00, 0xfe]),
    [englishSvg]: '<svg><text>Venues</text></svg>'
  });
  assert.doesNotThrow(() => checkEnglishIllustrations(dir));
});

test('English output rejects Japanese raster paths in responsive sources', t => {
  const dir = fixture(t, `<img src="${en}" srcset="${origin + ja}?v=1 1440w">`, { [en]: 'raster fixture' });
  assert.throws(() => checkEnglishIllustrations(dir), /Untranslated raster illustrations/);
});

test('English output rejects a missing localized raster asset', t => {
  const dir = fixture(t, `<img src="${en}">`);
  assert.throws(() => checkEnglishIllustrations(dir), /Missing English raster illustration/);
});
