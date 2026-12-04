import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'acorn';
import { buildEnglishConversationVariants, buildEnglishDecks, learningLabel, learningTemplate } from './english-learning.mjs';

const root = new URL('../', import.meta.url);
const assets = JSON.parse(fs.readFileSync(new URL('content/english-ui/scripts.json', root), 'utf8'));
const labels = JSON.parse(fs.readFileSync(new URL('content/english-ui/labels.json', root), 'utf8'));
const published = new Set(assets.map(name => '/assets/js/' + name));

export function englishScriptUrl(url) {
  const [pathname] = url.split('?');
  return published.has(pathname) ? url.replace('/assets/js/', '/assets/js/en/') : url;
}

// Only string literals are replaced. JavaScript expressions, regular expressions and user input remain intact.
export function localizeScript(source, translate, translateTemplate) {
  const tree = parse(source, { ecmaVersion: 'latest', sourceType: 'module', allowReturnOutsideFunction: true });
  const edits = [];
  function visit(node, parent) {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'Literal' && typeof node.value === 'string') {
      const replacement = translate(englishScriptUrl(node.value));
      if (replacement !== node.value) edits.push([node.start, node.end, JSON.stringify(replacement).replaceAll('<', '\\u003c')]);
    } else if (node.type === 'TemplateElement' && translateTemplate) {
      const replacement = translateTemplate(node.value.raw, parent, node);
      if (replacement !== node.value.raw) edits.push([node.start, node.end, replacement]);
    } else {
      for (const child of Object.values(node)) {
        if (Array.isArray(child)) child.forEach(entry => visit(entry, node));
        else if (child && typeof child === 'object') visit(child, node);
      }
    }
  }
  visit(tree);
  for (const [start, end, value] of edits.sort((a, b) => b[0] - a[0])) source = source.slice(0, start) + value + source.slice(end);
  return source;
}

export function buildEnglishScripts(output, rewriteUrl, inventory = false) {
  const missing = new Set();
  for (const name of assets) {
    const learning = /^learn-german(?:\.js|-article\.js|-original-tools\.js|-flashcards(?:-[a-z]+)?\.js)$/.test(name);
    const source = fs.readFileSync(new URL('assets/js/' + name, root), 'utf8');
    const result = localizeScript(source, value => {
      if (['learn-german-article.js', 'learn-german-conversations.js'].includes(name) && value.startsWith('/assets/data/learn-german/conversation-variants.json')) {
        return value.replace('conversation-variants.json', 'conversation-variants-en.json');
      }
      if (learning && learningLabel(value) !== undefined) return learningLabel(value);
      if (Object.hasOwn(labels, value)) return labels[value];
      if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(value)) missing.add(value);
      return rewriteUrl(value);
    }, learning ? learningTemplate : undefined);
    if (!inventory && !missing.size) {
      const file = path.join(output, 'assets/js/en', name);
      fs.mkdirSync(path.dirname(file), {recursive: true});
      fs.writeFileSync(file, result);
    }
  }
  if (inventory) return [...missing];
  if (missing.size) throw new Error('Untranslated script labels: ' + JSON.stringify([...missing]));
  buildEnglishDecks(output);
  buildEnglishConversationVariants(output);
}
