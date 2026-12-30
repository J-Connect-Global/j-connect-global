import { parse } from "parse5";

export const minimum = 6000;

// These delivery controls are inserted by renderReaderLayout after the
// editorial prose; they never contribute to the 6,000-character requirement.
const boilerplateClasses = new Set([
  "article-experience-invite", "article-disclaimer",
  "article-back-link", "learn-tool-links",
]);

export function bodyLengths(html) {
  const skip = new Set(["script", "style", "svg", "template", "noscript"]);
  const editorialParts = [];
  const previousParts = [];
  let found = false;
  function walk(node, inside, boilerplate) {
    if (skip.has(node.tagName) || node.attrs?.some(a => a.name === "hidden")) return;
    const classes = node.attrs?.find(a => a.name === "class")?.value.split(/\s+/u) || [];
    if (classes.includes("article-body")) {
      inside = true;
      found = true;
    }
    const excluded = boilerplate || classes.some(name => boilerplateClasses.has(name));
    if (inside && node.nodeName === "#text") {
      previousParts.push(node.value);
      if (!excluded) editorialParts.push(node.value);
    }
    for (const child of node.childNodes || []) walk(child, inside, excluded);
  }
  walk(parse(html), false, false);
  const length = parts => Array.from(parts.join("").replace(/\s/gu, "")).length;
  return found ? { count: length(editorialParts), previousCount: length(previousParts) } : null;
}

export function bodyLength(html) {
  return bodyLengths(html)?.count ?? null;
}

export function measurePair(id, read, exempt = []) {
  const values = {};
  for (const lang of ["ja", "en"]) {
    const html = read(lang);
    const measured = html == null ? null : bodyLengths(html);
    const count = measured?.count ?? null;
    values[lang] = {
      count,
      previousCount: measured?.previousCount ?? null,
      deficit: count === null ? null : Math.max(0, minimum - count),
      meetsMinimum: count !== null && count >= minimum,
      legacyException: exempt.includes(lang),
    };
  }
  return { id, ...values };
}

export function checkPair(id, read, exempt = []) {
  const row = measurePair(id, read, exempt);
  const failures = [];
  for (const lang of ["ja", "en"]) {
    const value = row[lang];
    if (value.count === null) failures.push(id + " " + lang + ": missing page or .article-body");
    else if (!value.meetsMinimum && !value.legacyException) {
      failures.push(id + " " + lang + ": " + value.count + "/" + minimum + " non-whitespace characters");
    }
  }
  return failures;
}
