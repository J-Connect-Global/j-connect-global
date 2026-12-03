// Only reviewed, currently published detail routes may be selected for an
// English edition. A new or unreviewed post retains its existing public URL.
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

  window.JConnectCommunityEditionLinks = Object.freeze({publicPostUrl, managementUrl, displayLabel});
})();
