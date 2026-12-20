const BASE = 'https://j-connect-global.com';
const directoryRoutes = { community: 'community/post/', jobs: 'jobs/detail/' };

export function directoryBookmarkPath(section, id) {
  if (!Object.hasOwn(directoryRoutes, section) || typeof id !== 'string' ||
      !id || id.length > 200 || /[\s\u0000-\u001f/?#\\]/u.test(id)) return '';
  return '/germany/ja/' + directoryRoutes[section] + '?' + new URLSearchParams({id});
}

export function bookmarkPath(value, origin = BASE) {
  if (typeof value !== 'string' || !value) return '';
  try {
    const url = new URL(value, origin);
    if (url.origin !== origin && url.origin !== BASE) return '';
    const match = url.pathname.match(/^\/germany\/(?:ja|en)\/([^/]+)\/(.+)\/$/);
    if (!match) return '';
    const [, section, slug] = match;
    if ((section === 'community' && slug === 'post') || (section === 'jobs' && slug === 'detail')) {
      return directoryBookmarkPath(section, url.searchParams.get('id'));
    }
    if (section === 'community' && /^posts\/[^/]+$/.test(slug)) {
      return directoryBookmarkPath(section, decodeURIComponent(slug.slice(6)));
    }
    if (section === 'jobs' && !slug.includes('/') && !['posting','guide'].includes(slug)) {
      return directoryBookmarkPath(section, decodeURIComponent(slug));
    }
    return ['events','living','learn-german'].includes(section) ? '/germany/ja/' + section + '/' + slug + '/' : '';
  } catch { return ''; }
}
