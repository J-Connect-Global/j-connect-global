import assert from 'node:assert/strict';
import test from 'node:test';
import { hasUntranslatedHeadingTerm } from './japanese-heading-terms.mjs';

test('Japanese-first labels may include the parenthesized local name', () => {
  for (const heading of [
    '### ④ ケーボーゲンのマーケット（Kö-Bogen-Markt）：街の建築と手仕事 [Google マップ](https://www.google.com/maps/search/?api=1&query=51.2276,6.7834)',
    '### スケート：コルネリウス広場（Corneliusplatz）のケー・オン・アイス（Kö on Ice）',
    '## ケー（Kö）の街歩き',
    '## 中央駅（Hbf）からの移動',
    '## 中央駅 (Hbf) への行き方',
    '## ハンブルク交通連合（HVV）の乗車券',
    '## ライン公園（Rheinpark）を歩く',
    '## 南岸（South Bank）の散歩'
  ]) assert.equal(hasUntranslatedHeadingTerm(heading), false, heading);
});

test('Every existing untranslated term is still rejected when bare or next to Japanese text', () => {
  for (const term of ['Hbf', 'HVV', 'Kö', 'Rheinpark', 'Nordpark', 'Aquazoo', 'Marais', 'Westminster', 'South Bank', 'Rynek', 'Wawel', 'Kazimierz', 'Christianshavn', 'Schnoor']) {
    for (const heading of [`## ${term}`, `## ${term}への行き方`, `## 観光：${term}`]) {
      assert.equal(hasUntranslatedHeadingTerm(heading), true, heading);
    }
  }
});

test('English-first or unlabeled parentheses do not satisfy Japanese-first headings', () => {
  for (const heading of [
    '### Kö-Bogen-Markt（ケーボーゲンのマーケット）',
    '### Kö on Ice（ケー・オン・アイス）',
    '## Kö（ケーニヒスアレー）の歩き方',
    '## （Kö on Ice）',
    '## Guide (Kö on Ice)',
    '## スケート：（Kö on Ice）',
    '## 2026（Kö on Ice）'
  ]) assert.equal(hasUntranslatedHeadingTerm(heading), true, heading);
});

test('A paired local name does not exempt other untranslated terms or malformed names', () => {
  for (const heading of [
    '## 中央駅（Hbf）からKöへ',
    '## ケー（Kö）とHVVの案内',
    '## 中央駅（Hbf：乗り換え案内）',
    '## ケーボーゲン（Kö-Bogen-Markt',
    '## ケーボーゲン（Kö-Bogen-Markt)'
  ]) assert.equal(hasUntranslatedHeadingTerm(heading), true, heading);
});

test('Unicode Latin boundaries still distinguish Kö from Kölner and Köln', () => {
  for (const heading of ['## Kölner Dom', '## KÖLNER DOM', '## Köln', '### ケルン大聖堂前（Kölner Dom）']) {
    assert.equal(hasUntranslatedHeadingTerm(heading), false, heading);
  }
  assert.equal(hasUntranslatedHeadingTerm('## Kölner DomとKö'), true);
});
