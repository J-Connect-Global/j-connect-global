// The standard Cologne tab controller only displays the panel. Wait for a
// reader to choose Google Maps before sending a request to Google.
(() => {
  const panel = document.querySelector('.ks-panel');
  if (!panel) return;
  const select = panel.querySelector('[data-ks-select]');
  const container = panel.querySelector('[data-ks-frame]');
  const link = panel.querySelector('[data-ks-link]');
  const tab = panel.querySelector('#cologne-map-google-tab');
  function show() {
    const coords = select.value;
    if (container.dataset.point === coords) return;
    const frame = document.createElement('iframe');
    const url = new URL('https://www.google.com/maps');
    url.searchParams.set('q', coords);
    url.searchParams.set('z', '15');
    url.searchParams.set('hl', document.documentElement.lang);
    url.searchParams.set('output', 'embed');
    frame.title = 'Google Maps · ' + select.selectedOptions[0].textContent;
    frame.referrerPolicy = 'no-referrer';
    frame.allowFullscreen = true;
    frame.src = url.href;
    link.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(coords);
    container.replaceChildren(frame);
    container.dataset.point = coords;
  }
  select.addEventListener('change', show);
  new MutationObserver(() => {
    if (tab.getAttribute('aria-selected') === 'true') show();
  }).observe(tab, {attributes:true, attributeFilter:['aria-selected']});
  panel.querySelectorAll('.ks-map a').forEach((pin, index) => {
    pin.addEventListener('click', () => { select.selectedIndex = index; });
  });
})();
