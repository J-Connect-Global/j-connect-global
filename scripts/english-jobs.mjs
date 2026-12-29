import { parse } from 'acorn';

// Replace a site-formatted numeric label or append a site-authored period
// note. Escaped employer-supplied labels are kept verbatim.
export function localizePublicJobsPay(snapshot) {
  return snapshot.replace(/(<(span|b) class="(?:jobs-card-meta-value|portal3-job-pay)") data-english-pay-(label|note)="([^"]*)">([^<]*)<\/\2>/g,
    (_, prefix, tag, kind, englishCopy, original) => `${prefix}>${kind === 'label' ? englishCopy : original + englishCopy}</${tag}>`);
}

// Translate authored UI literals without changing filter terms, API values or
// expressions interpolating employer-supplied text into template strings.
export function localizeListingScript(source, translate, fragments, preserve = () => false) {
  const tree = parse(source, { ecmaVersion: 'latest' });
  const edits = [];
  const substitutions = Object.entries(fragments).sort(([a],[b]) => b.length - a.length);
  function visit(node) {
    if (!node || typeof node !== 'object' || preserve(node)) return;
    if (node.type === 'Property' && !node.computed) {
      if (node.key.name !== 'terms') visit(node.value);
      return;
    }
    if (node.type === 'Property' && node.key.name === 'terms') return;
    if (node.type === 'CallExpression' && node.callee.property?.name === 'includes') return;
    if (node.type === 'Literal' && typeof node.value === 'string') {
      const value = translate(node.value);
      if (value !== node.value || value.includes('<')) {
        edits.push([node.start, node.end, JSON.stringify(value).replaceAll('<', '\\u003c')]);
      }
    } else if (node.type === 'TemplateElement') {
      let raw = node.value.raw.replace(/\\u([0-9a-f]{4})/gi, (s, n) => {
        const c = String.fromCharCode(parseInt(n, 16));
        return /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(c) ? c : s;
      });
      for (const [from, to] of substitutions) raw = raw.replaceAll(from, to);
      if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(raw)) {
        throw new Error('Unreviewed job listing template: ' + raw.slice(0, 250));
      }
      if (raw !== node.value.raw) edits.push([node.start, node.end, raw]);
    } else {
      for (const child of Object.values(node)) {
        if (Array.isArray(child)) child.forEach(visit);
        else if (child && typeof child === 'object') visit(child);
      }
    }
  }
  visit(tree);
  for (const [start, end, value] of edits.sort((a,b) => b[0] - a[0])) {
    source = source.slice(0, start) + value + source.slice(end);
  }
  return source;
}
