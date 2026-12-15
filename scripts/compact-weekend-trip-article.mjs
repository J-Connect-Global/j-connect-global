import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// This long guide has 33 illustrated destinations. Keep all photos, credits,
// links and prose in the static page while avoiding redundant image markup.
// The standard viewer adds its localized "enlarge" label and dialog at runtime.
const file = fileURLToPath(new URL('../germany/ja/living/duesseldorf-weekend-trips/index.html', import.meta.url));
let html = readFileSync(file, 'utf8');
html = html.replace(/<figure\b[^>]*>[\s\S]*?<\/figure>/g, figure => {
  if (!figure.includes('class="article-inline-figure') || !figure.includes('class="article-inline-image-zoom"')) return figure;
  const image = figure.match(/<img\b[^>]*>/)?.[0];
  if (!image || /[-/]map[-.]/.test(image) || !image.includes('srcset="') || !image.includes('loading="lazy"')) return figure;
  const width = Number(image.match(/\bwidth="(\d+)"/)?.[1]);
  // Only discard <source> elements when they are the same resize candidates
  // already present in the image. Keep art-directed images and maps unchanged.
  const candidates = new Set(image.match(/srcset="([^"]+)"/)[1].split(',').map(s => s.trim().split(/\s+/)[0]));
  const sources = [...figure.matchAll(/<source\b[^>]*srcset="([^"]+)"[^>]*>/g)];
  if (sources.some(m => !candidates.has(m[1]))) return figure;
  let compact = figure.replace(/\s*<source\b[^>]*>\s*/g, '');
  // Retain the picture wrapper for smaller native originals, which the
  // shared reader caps at their true width.
  if (width >= 960) compact = compact.replace(/<\/?picture>/g, '');
  compact = compact.replace(/<a class="article-inline-image-zoom"[^>]*>/, link =>
    link.replace(/ (?:title|aria-label)="[^"]*"/g, '')
      .replace(/ target="_blank" rel="noopener noreferrer"/, ''));
  compact = compact.replace(image, image.replace(/ sizes="[^"]+"/, ' sizes="auto,min(840px,100vw)"'));
  return compact.replace(/\n\s*(?=<)/g, '');
});
// Drop pretty-print indentation without changing inline word boundaries or
// the contents of scripts, styles and preformatted examples.
html = html.replace(/<(script|style|pre|textarea)\b[^>]*>[\s\S]*?<\/\1>|^[ \t]+(?=<)/gm, match => match.startsWith('<') ? match : '');
writeFileSync(file, html);
