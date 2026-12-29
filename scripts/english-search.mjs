import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'parse5';

const messages = JSON.parse(fs.readFileSync(new URL('../content/english-ui/search.json', import.meta.url), 'utf8'));

// Localise the static inline search template while retaining the shared ranking and list controls.
export function englishSearchScript(source, rewriteUrl) {
  for (const [original, english] of Object.entries(messages)) {
    if (!source.includes(original)) throw new Error('Search template no longer contains: ' + original);
    source = source.replaceAll(original, () => english);
  }
  return source.replace('/assets/data/search-index.json', '/assets/data/search-index-en.json')
    .replace(/"\/germany\/ja\/[^"]*"/g, value => JSON.stringify(rewriteUrl(JSON.parse(value))))
    .replace('new URLSearchParams(window.location.search)', "new URLSearchParams(location.hash.startsWith('#q=') ? location.hash.slice(1) : location.search)")
    .replace('    renderSearchPage();', "    window.addEventListener('hashchange', renderSearchPage);\n    renderSearchPage();");
}

const indexLabels = {
  ...messages,
  'ニュース・イベント': 'News and events',
  'J-Connect Germanyについて': 'About J-Connect Germany',
  'ホーム': 'Home',
  'REWE Media Center / ©REWE／Christoph Große / 編集目的の利用許諾': 'REWE Media Center / ©REWE/Christoph Große / Licensed for editorial use',
  'in.Stuttgart公式プレスギャラリー / in.Stuttgart / Thomas Niedermüller / 公式プレス写真（編集用途限定）': 'in.Stuttgart official press gallery / in.Stuttgart / Thomas Niedermüller / Official press photograph (editorial use only)',
  'Wikimedia Commons / Mattes（写真）、Iste Praetor（色調整） / Public domain': 'Wikimedia Commons / Mattes (photograph), Iste Praetor (colour adjustment) / Public domain'
};

export function buildEnglishSearchIndex(site, rewriteUrl) {
  const data = path.join(site, 'assets/data');
  const originals = JSON.parse(fs.readFileSync(path.join(data, 'search-index.json'), 'utf8'));
  const entries = [];
  for (const item of originals) {
    const url = rewriteUrl(item.url);
    const file = path.join(site, url, 'index.html');
    if (url === item.url || !fs.existsSync(file)) continue;
    const index = {url, title: '', description: '', category: indexLabels[item.category] || item.category, headings: []};
    const textOf = node => node.value || (node.childNodes || []).map(textOf).join('');
    const html = fs.readFileSync(file, 'utf8');
    const breadGuide = html.includes('reader-pilot--bread');
    function visit(node) {
      // Ignore shared navigation labels. Retain the bread guide's indexed editorial headings.
      const classes = node.attrs?.find(a => a.name === 'class')?.value.split(/\s+/) || [];
      if (node.tagName === 'aside' && (classes.includes('article-sidebar') || classes.includes('toc'))) return;
      if (!breadGuide && (classes.includes('reader-related') || classes.includes('reader-related-footer'))) return;
      if (node.tagName === 'title') index.title = textOf(node).replace(/ \| J-Connect Germany$/, '');
      if (node.tagName === 'h2') index.headings.push(textOf(node).trim());
      if (node.tagName === 'meta' && node.attrs.some(a => a.name === 'name' && a.value === 'description')) {
        index.description = node.attrs.find(a => a.name === 'content')?.value || '';
      }
      for (const child of node.childNodes || []) visit(child);
    }
    visit(parse(html));
    // Search in either language while displaying the English article.
    index.jaTitle = item.title;
    index.tags = item.tags || [];
    index.jaHeadings = (item.headings || []).join(' ');
    if (item.image) index.image = item.image;
    if (item.image_credit) index.image_credit = indexLabels[item.image_credit] || item.image_credit;
    entries.push(index);
  }
  fs.writeFileSync(path.join(data, 'search-index-en.json'), '[\n' + entries.map(item => JSON.stringify(item)).join(',\n') + '\n]\n');
}
