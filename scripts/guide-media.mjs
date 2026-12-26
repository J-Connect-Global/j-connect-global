import fs from 'node:fs';

const guides = JSON.parse(fs.readFileSync(new URL('../content/guide-media.json', import.meta.url), 'utf8'));

// Apply only to opted-in articles. Keep existing Markdown, translated content and
// source links available without scripting. Old fragments remain valid bookmarks.
export function guideMedia(html, url) {
  const guide = guides[url];
  if (!guide || html.includes('data-guide-media')) return html;
  for (const [old, target] of Object.entries(guide.aliases ?? {})) {
    if (html.includes(`id="${old}"`)) continue;
    const heading = new RegExp(`<h[23][^>]* id="${target}"[^>]*>`);
    if (!heading.test(html) || !/^[\p{L}\p{N}-]+$/u.test(old)) throw Error(`Invalid section alias on ${url}: ${old}`);
    html = html.replace(heading, match => match + `<span class="article-anchor-alias" id="${old}" aria-hidden="true"></span>`);
  }
  if (guide.map && (!html.includes(`src="${guide.map}"`) || !html.includes('class="article-heading-map"'))) {
    throw Error('Missing guide map or destination links on ' + url);
  }
  if (guide.atlas && (!html.includes('class="christmas-atlas-map-panel travel-atlas') || !html.includes('class="article-heading-map"') && !html.includes('travel-spot-number'))) throw Error('Missing travel atlas or destination links on ' + url);
  // Some guides retain external destination links without displaying an overview map.
  if (guide.destinationLinks && !html.includes('class="article-heading-map"')) throw Error('Missing destination links on ' + url);
  if (guide.myMapsId && !/^[A-Za-z0-9_-]+$/.test(guide.myMapsId)) {
    throw Error('Invalid Google My Maps ID on ' + url);
  }
  const myMapsAttribute = guide.myMapsId ? ` data-guide-my-maps="${guide.myMapsId}"` : '';
  const hasVenueStyles = guide.map || guide.atlas || guide.destinationLinks;
  if (hasVenueStyles) html = html.replaceAll('class="article-heading-with-map"', 'class="venue-heading article-heading-with-map"');
  const styles = ['cologne-venue-gallery', ...(hasVenueStyles ? ['cologne-market-visit', 'christmas-guide-venues'] : []), 'guide-media'];
  const links = styles
    .filter(name => !html.includes('href="/assets/css/' + name + '.css?') && !html.includes('href="/assets/css/' + name + '.css"'))
    .map(name => `  <link rel="stylesheet" href="/assets/css/${name}.css">`).join('\n');
  // Use the same apostrophe entity as the photo credit catalogue for author names.
  return html.replaceAll('&#039;', '&#39;').replace('</head>', `${links}
  <script defer src="/assets/js/guide-media.js" data-guide-media="${guide.googleMap === false ? '' : guide.atlas ? 'travel-atlas' : guide.map || ''}"${myMapsAttribute}></script>
</head>`);
}
