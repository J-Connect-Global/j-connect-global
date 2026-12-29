// This long guide has 33 illustrated destinations. Keep all photos, credits,
// links and prose in the static page while avoiding redundant image markup.
// The standard viewer adds its localized "enlarge" label and dialog at runtime.
export function compactWeekendTripArticle(html) {
  html = html.replace(/<figure\b[^>]*>[\s\S]*?<\/figure>/g, figure => {
    if (!figure.includes('class="article-inline-figure') || !figure.includes('class="article-inline-image-zoom"')) return figure;
    const image = figure.match(/<img\b[^>]*>/)?.[0];
    if (!image || /[-/]map[-.]/.test(image) || !image.includes('loading="lazy"')) return figure;
    if (!image.includes('srcset="')) return figure.replace(/<a class="article-inline-image-zoom"[^>]*>/, link =>
      link.replace(/ (?:title|aria-label)="[^"]*"/g, '').replace(/ target="_blank" rel="noopener noreferrer"/, ' target="_blank" rel="noreferrer"'));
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
    // Keep the target attribute until the viewer initializes: common.js
    // queues early clicks on a.article-inline-image-zoom[target]. The
    // noreferrer link relation also prevents opener access.
    compact = compact.replace(/<a class="article-inline-image-zoom"[^>]*>/, link =>
      link.replace(/ (?:title|aria-label)="[^"]*"/g, '')
        .replace(/ target="_blank" rel="noopener noreferrer"/, ' target="_blank" rel="noreferrer"'));
    compact = compact.replace(image, image.replace(/ sizes="[^"]+"/, ' sizes="auto,min(840px,100vw)"'));
    return compact.replace(/\n\s*(?=<)/g, '');
  });
  // Unicode in an HTTPS URL is serialized by the browser to the same UTF-8
  // percent-encoded URL. Keep ASCII delimiters encoded, saving repeated bytes
  // in the long guide's 33 location links without changing their destinations.
  html = html.replace(/href="https:\/\/www\.google\.com\/maps\/search\/[^"]+"/g, link =>
    link.replace(/(?:%[89A-F][0-9A-F])+/gi, sequence => {
      try { return decodeURIComponent(sequence); } catch { return sequence; }
    }));
  return compactBlockWhitespace(html);
}

export function compactBlockWhitespace(html) {
  // Drop pretty-print indentation without changing inline word boundaries or
  // the contents of scripts, styles and preformatted examples.
  html = html.replace(/<(script|style|pre|textarea)\b[^>]*>[\s\S]*?<\/\1>|^[ \t]+(?=<)/gm, match => match.startsWith('<') ? match : '');
  // Remove line breaks immediately before block-level HTML elements only.
  html = html.replace(/<(script|style|pre|textarea)\b[^>]*>[\s\S]*?<\/\1>|\n[ \t]*(?=<\/?(?:article|aside|section|div|header|footer|main|nav|h[1-6]|p|ul|ol|li|table|thead|tbody|tr|th|td|figure|figcaption|blockquote|dl|dt|dd)\b)/g, match => match.startsWith('<') ? match : '');
  return html;
}
