import { parse } from "parse5";

export const minimum = 6000;

export function bodyLength(html) {
  const skip = new Set(["script", "style", "svg", "template", "noscript"]);
  const parts = [];
  let found = false;
  function walk(node, inside) {
    if (skip.has(node.tagName) || node.attrs?.some(a => a.name === "hidden")) return;
    if (node.attrs?.some(a => a.name === "class" && a.value.split(/\s+/u).includes("article-body"))) {
      inside = true;
      found = true;
    }
    if (inside && node.nodeName === "#text") parts.push(node.value);
    for (const child of node.childNodes || []) walk(child, inside);
  }
  walk(parse(html), false);
  return found ? Array.from(parts.join("").replace(/\s/gu, "")).length : null;
}

export function checkPair(id, read, exempt = []) {
  const failures = [];
  for (const lang of ["ja", "en"]) {
    const html = read(lang);
    const count = html == null ? null : bodyLength(html);
    if (count === null) failures.push(id + " " + lang + ": missing page or .article-body");
    else if (count < minimum && !exempt.includes(lang)) {
      failures.push(id + " " + lang + ": " + count + "/" + minimum + " non-whitespace characters");
    }
  }
  return failures;
}
