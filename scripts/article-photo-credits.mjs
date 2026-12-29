import fs from 'node:fs';
import path from 'node:path';

export function loadArticlePhotoCredits(root) {
  return parseArticlePhotoCredits(JSON.parse(fs.readFileSync(path.join(root, 'content/article-photo-credits.json'), 'utf8')));
}

export function parseArticlePhotoCredits(catalog) {
  if (catalog.schema_version !== 1 || !Array.isArray(catalog.images)) {
    throw new Error('Invalid article photo credit catalog.');
  }
  const credits = new Map();
  for (const image of catalog.images) {
    for (const field of ['source_name', 'source_url', 'author', 'license', 'license_url', 'modifications']) {
      if (typeof image[field] !== 'string' || !image[field].trim()) {
        throw new Error(`Photo credit is missing ${field}.`);
      }
    }
    const urlFields = image.author_url === undefined
      ? ['source_url', 'license_url']
      : ['source_url', 'license_url', 'author_url'];
    for (const field of urlFields) {
      if (new URL(image[field]).protocol !== 'https:') {
        throw new Error(`Photo ${field} must use HTTPS.`);
      }
    }
    if (!Array.isArray(image.files) || !image.files.length) throw new Error('Photo credit has no image files.');
    for (const file of image.files) {
      if (!file.startsWith('/assets/') || file !== path.posix.normalize(file) || credits.has(file)) {
        throw new Error(`Invalid or duplicate photo path: ${file}`);
      }
      credits.set(file, image);
    }
  }
  return credits;
}

export function compactPhotoCredit(credit) {
  if (['CC0', 'Public domain'].includes(credit.license)) {
    return { sourceLabel: credit.license };
  }

  const source = new URL(credit.source_url);
  const title = credit.source_title || (
    /^CC BY(?:-SA)? [23]\./.test(credit.license) &&
    source.hostname === 'commons.wikimedia.org' &&
    source.pathname.startsWith('/wiki/File:')
      ? decodeURIComponent(source.pathname.slice('/wiki/File:'.length)).replace(/\.[^.]+$/, '').replaceAll('_', ' ')
      : ''
  );
  const edits = credit.modifications
    .replace(/。元画像と同じライセンスで掲載。$|（変更した画像を元画像のライセンス条件に従い公開）$/g, '')
    .replace(/3:2にトリミング|横長にトリミング|横長トリミング/g, 'トリミング');
  return { sourceLabel: [credit.author, title].filter(Boolean).join(' · '), edits };
}
