// Home refreshes the public noticeboard and job cards after first paint.
// Apply the same editorial wording used for their pre-rendered counterparts.
(function () {
  const data = JSON.parse(document.getElementById('edition-listing-labels').textContent);
  const routes = new Set(data.routes);
  const communityTaxonomy = data.communityTaxonomy || {};
  function translate(value, labels) {
    const key = value.trim();
    return Object.hasOwn(labels, key) ? value.replace(key, () => labels[key]) : value;
  }
  function update(node) {
    const record = (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement)?.closest('[data-post-id],[data-job-id],[data-public-snapshot-item]');
    if (node.nodeType === Node.TEXT_NODE) {
      const communityBadge = record?.hasAttribute('data-post-id') &&
        node.parentElement.matches('.portal3-community-meta > em, .portal3-card-badges > em');
      if (record && !communityBadge) return;
      const value = translate(node.data, communityBadge ? communityTaxonomy : data.labels);
      if (value !== node.data) node.data = value;
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    for (const attr of ['alt', 'title', 'aria-label']) {
      if (!record && node.hasAttribute(attr)) node.setAttribute(attr, translate(node.getAttribute(attr), data.labels));
    }
    if (node.matches('a[href]')) {
      const url = new URL(node.href);
      if (url.origin === location.origin && routes.has(url.pathname)) {
        url.pathname = url.pathname.replace('/germany/ja/', '/germany/en/');
        node.href = url.href;
      }
    }
    node.childNodes.forEach(update);
  }
  for (const id of ['homeCommunityMini', 'homeCommunityCards', 'homeJobsMini', 'homeJobsCards']) {
    const container = document.getElementById(id);
    if (!container) continue;
    update(container);
    new MutationObserver(changes => {
      for (const change of changes) change.addedNodes.forEach(update);
    }).observe(container, {childList: true, subtree: true});
  }
})();
