// Keep Latin word boundaries: ASCII \b would incorrectly find "Kö" in "Kölner".
const untranslated = /(?<![\p{Script=Latin}\p{N}\p{M}_])(?:Hbf|HVV|Kö|Rheinpark|Nordpark|Aquazoo|Marais|Westminster|South Bank|Rynek|Wawel|Kazimierz|Christianshavn|Schnoor)(?![\p{Script=Latin}\p{N}\p{M}_])/iu;
const japaneseNameEnd = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々][ \t]*$/u;
const latinLocalName = /^\p{Script=Latin}[\p{Script=Latin}\p{N}\p{M} \t.'’&,/:+–—-]*$/u;

export function hasUntranslatedHeadingTerm(heading) {
  // A local name is acceptable when it immediately follows a Japanese label,
  // such as ケーボーゲン（Kö-Bogen-Markt）. Other bare occurrences still fail.
  const unpairedText = heading.replace(/（([^（）\n]*)）|\(([^()\n]*)\)/gu, (match, wideName, asciiName, offset) => {
    const name = wideName ?? asciiName;
    return japaneseNameEnd.test(heading.slice(0, offset)) && latinLocalName.test(name)
      ? ' ' : match;
  });
  return untranslated.test(unpairedText);
}
