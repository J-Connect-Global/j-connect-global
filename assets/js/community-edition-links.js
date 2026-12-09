// Published public records use their original text in either edition.
// A changed record falls back to the current source lookup.
(function () {
  const metadata = document.getElementById('community-edition-links');
  const edition = metadata ? JSON.parse(metadata.textContent) : null;
  const jaLookup = '/germany/ja/community/post/';
  const jaManage = '/germany/ja/community/manage/';
  const enManage = '/germany/en/community/manage/';

  function publicPostUrl(postId, fallback) {
    const id = String(postId || '');
    if (!id) return fallback || '';
    if (edition && Object.hasOwn(edition.posts, id)) return edition.posts[id];
    if (edition && edition.lookup) return edition.lookup + '?id=' + encodeURIComponent(id);
    return fallback || jaLookup + '?id=' + encodeURIComponent(id);
  }

  function managementUrl(value) {
    if (!value) return '';
    try {
      const url = new URL(value, location.origin);
      if (url.origin !== location.origin || ![jaManage, enManage].includes(url.pathname)) return '';
      if (edition && edition.manage && url.pathname === jaManage) url.pathname = enManage;
      return url.pathname + url.search + url.hash;
    } catch (error) {
      return '';
    }
  }

  function displayLabel(value) {
    return edition && Object.hasOwn(edition.labels, value) ? edition.labels[value] : value;
  }

  function displayPostField(post, field, fallback) {
    const raw = post[field] === '' || post[field] == null ? fallback ?? '' : post[field];
    return raw;
  }

  function listingPostUrl(post) {
    const id = String(post.post_id || post.id || post._id || '');
    const pair = edition?.originals?.[id];
    if (pair && pair.title?.source === post.title && pair.body?.source === post.body
        && Object.entries(pair.snapshot || {}).every(([field, source]) => String(post[field] ?? '') === source)) return publicPostUrl(id);
    return (edition?.lookup || jaLookup) + '?id=' + encodeURIComponent(id);
  }

  function postFormUrl() {
    return edition?.lookup || jaLookup;
  }

  window.JConnectCommunityEditionLinks = Object.freeze({publicPostUrl, managementUrl, displayLabel, displayPostField, listingPostUrl, postFormUrl});
})();
