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
  const grid = panel.nextElementSibling;
  if (grid?.classList.contains('ks-cities')) {
    const english = document.documentElement.lang === 'en';
    const choices = [
      ['全都市','All cities',[]],
      ['1月30日（土）','Sat 30 Jan',[1]],
      ['1月31日（日）','Sun 31 Jan',[6]],
      ['2月4日（木）','Thu 4 Feb',[1,2,3,4,6,7]],
      ['2月5日（金）','Fri 5 Feb',[4,6]],
      ['2月6日（土）','Sat 6 Feb',[1,2,6]],
      ['2月7日（日）','Sun 7 Feb',[1,2,3,4,6]],
      ['2月8日（月）','Mon 8 Feb',[1,2,3,4,5,6,7]],
      ['2月9日（火）','Tue 9 Feb',[1,2,7]]
    ];
    const controls = document.createElement('div');
    controls.className = 'ks-filter';
    controls.setAttribute('role','group');
    controls.setAttribute('aria-label',english ? 'Filter featured events by day' : '日付で主な行事を絞り込む');
    const count = document.createElement('span');
    count.setAttribute('role','status');
    function filter(index) {
      const [, , ids] = choices[index];
      Array.from(grid.children).forEach((el,k)=>{el.hidden = ids.length > 0 && !ids.includes(k+1);});
      controls.querySelectorAll('button').forEach((el,k)=>el.setAttribute('aria-pressed',String(k===index)));
      const n = ids.length || grid.children.length;
      count.textContent = english ? n + (n===1?' city':' cities') : n + '都市';
    }
    choices.forEach(([ja,en],k)=>{
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = english ? en : ja;
      button.addEventListener('click',()=>filter(k));
      controls.append(button);
    });
    controls.append(count);
    grid.before(controls);
    filter(0);
    panel.querySelectorAll('.ks-map a').forEach(pin=>pin.addEventListener('click',()=>filter(0)));
    window.addEventListener('hashchange',()=>{if (location.hash.startsWith('#ks-')) filter(0);});
  }
  panel.querySelectorAll('.ks-map a').forEach((pin, index) => {
    pin.addEventListener('click', () => { select.selectedIndex = index; });
  });
})();
