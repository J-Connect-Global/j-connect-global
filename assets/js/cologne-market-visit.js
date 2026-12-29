(() => {
  function wireTabs(widget, onChange = () => {}) {
    const switches = widget.querySelector('[role="tablist"]');
    const tabs = [...switches.querySelectorAll('[role="tab"]')];
    const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));

    function activate(tab) {
      for (const [index, control] of tabs.entries()) {
        const selected = control === tab;
        control.setAttribute('aria-selected', String(selected));
        control.tabIndex = selected ? 0 : -1;
        panels[index].hidden = !selected;
      }
      onChange(tabs.indexOf(tab));
    }

    activate(tabs.find(tab => tab.getAttribute('aria-selected') === 'true') || tabs[0]);
    switches.hidden = false;
    for (const [index, tab] of tabs.entries()) {
      tab.addEventListener('click', () => activate(tab));
      tab.addEventListener('keydown', event => {
        const targets = { ArrowLeft: tabs[1 - index], ArrowRight: tabs[1 - index], Home: tabs[0], End: tabs[1] };
        const target = targets[event.key];
        if (!target) return;
        event.preventDefault();
        target.focus();
        activate(target);
      });
    }
  }

  function renderTimeline(schedule) {
    const chart = schedule.querySelector('.cologne-timeline');
    const body = chart.tBodies[0];
    if (body.rows.length) return;

    const national = schedule.hasAttribute('data-atlas-schedule');
    const english = document.documentElement.lang === 'en';
    const locale = english ? 'en-GB' : 'ja-JP';
    const dayMs = 86_400_000;
    const dayNumber = iso => Date.parse(iso + 'T00:00:00Z') / dayMs;
    const rows = JSON.parse(schedule.dataset.cologneSchedule).map(({ periods, exceptions, ...row }) => ({
      ...row,
      periods: periods.map(([start, end]) => [dayNumber(start), dayNumber(end)]),
      exceptions: new Map(exceptions.map(([date, value]) => [dayNumber(date), value]))
    }));
    const ranges = rows.flatMap(row => row.periods);
    const first = Math.min(...ranges.map(([start]) => start));
    const last = Math.max(...ranges.map(([, end]) => end));
    const monday = first - (new Date(first * dayMs).getUTCDay() + 6) % 7;
    const visibleDays = last - monday + 1;
    const position = day => day - monday + 1;
    const days = Array.from({ length: visibleDays }, (_, index) => new Date((monday + index) * dayMs));
    const year = days[0].getUTCFullYear();
    const totensonntag = dayNumber(`${year}-11-22`);
    const afterChristmas = dayNumber(`${year}-12-26`);
    const christmas = [24, 25].map(day => dayNumber(`${year}-12-${day}`)).filter(day =>
      rows.some(row => row.exceptions.get(day)?.[0] === 'closed'));
    const statusLabels = {
      closed: [ '×', english ? 'Closed all day' : '終日休業' ],
      opening: [ '◆', english ? 'Opens at' : '開場時間変更' ],
      short: [ '◆', english ? 'Shorter hours' : '短縮営業' ],
      changed: [ '◇', english ? 'Special hours' : '特別営業時間' ],
      pending: [ '?', english ? 'Special hours unconfirmed' : '特別営業時間未確認' ]
    };

    function add(parent, tag, className = '', label = '') {
      const element = document.createElement(tag);
      if (className) element.className = className;
      if (label) element.textContent = label;
      parent.append(element);
      return element;
    }

    function addClosure(parent, day) {
      const closed = add(parent, 'span', 'cologne-timeline-closed');
      closed.style.gridColumn = position(day);
      closed.setAttribute('aria-hidden', 'true');
      closed.dataset.date = days[day - monday].toISOString().slice(0, 10);
    }

    function addExceptionMarker(track, type, symbol, label, day, status) {
      const marker = add(track, 'span', `cologne-timeline-marker cologne-timeline-marker--${type}`, symbol);
      marker.style.gridColumn = position(day);
      marker.dataset.date = days[day - monday].toISOString().slice(0, 10);
      marker.dataset.status = status;
      marker.title = label;
      marker.setAttribute('role', 'img');
      marker.setAttribute('aria-label', label);
    }

    const shortDate = date => `${date.getUTCMonth() + 1}/${date.getUTCDate()}`;
    function addTime(parent, date) {
      const label = add(parent, 'time', '', shortDate(date));
      label.dateTime = date.toISOString().slice(0, 10);
      return label;
    }

    chart.style.setProperty('--timeline-days', visibleDays);
    chart.style.setProperty('--timeline-track-min', `${visibleDays * 8}px`);
    const months = chart.querySelector('.cologne-timeline-months');
    const weeks = chart.querySelector('.cologne-timeline-weeks');
    christmas.forEach(day => addClosure(weeks, day));
    for (const [index, date] of days.entries()) {
      if (index % 7 === 0) {
        addTime(weeks, date).style.gridColumn = `${index + 1} / span ${Math.min(7, visibleDays - index)}`;
      }
      if (index > 0 && date.getUTCMonth() === days[index - 1].getUTCMonth()) continue;
      const nextMonth = days.findIndex((entry, offset) => offset > index && entry.getUTCMonth() !== date.getUTCMonth());
      const monthSpan = (nextMonth < 0 ? visibleDays : nextMonth) - index;
      const year = date.getUTCFullYear() === days[0].getUTCFullYear() ? {} : { year: 'numeric' };
      const full = new Intl.DateTimeFormat(locale, { month: 'long', ...year, timeZone: 'UTC' }).format(date);
      const short = english ? new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' }).format(date) : `${date.getUTCMonth() + 1}月`;
      const label = add(months, 'span', '', monthSpan < 6 ? short : full);
      label.title = full;
      label.setAttribute('aria-label', full);
      label.style.gridColumn = `${index + 1} / span ${monthSpan}`;
    }
    if (rows.some(row => row.exceptions.has(totensonntag))) {
      const label = add(weeks, 'span', 'cologne-timeline-holiday-label cologne-timeline-november-label', english ? '22 Nov' : '11/22');
      label.style.left = `${(position(totensonntag) - .5) / visibleDays * 100}%`;
      const summary = schedule.querySelector('.cologne-timeline-exceptions');
      add(summary, 'strong', '', english ? '22 Nov (Totensonntag)' : '11/22（日・Totensonntag）');
      const closed = rows.flatMap((row, index) => row.exceptions.get(totensonntag)?.[0] === 'closed'
        ? [String.fromCharCode(0x2460 + index)] : []);
      if (closed.length) {
        const note = add(summary, 'span', 'cologne-timeline-status cologne-timeline-status--closed');
        add(note, 'b', '', '×').setAttribute('aria-hidden', 'true');
        add(note, 'span', '', english ? `Closed all day ${closed.join(' ')}` : `終日休業 ${closed.join(' ')}`);
      }
      const openings = new Map();
      for (const [index, row] of rows.entries()) {
        const [type, time] = row.exceptions.get(totensonntag) || [];
        if (!['opening', 'short', 'changed'].includes(type) || !time?.match(/^\d{2}:\d{2}$/)) continue;
        const names = openings.get(time) || [];
        names.push(String.fromCharCode(0x2460 + index));
        openings.set(time, names);
      }
      for (const [time, numbers] of openings) {
        const note = add(summary, 'span', 'cologne-timeline-status cologne-timeline-status--opening');
        add(note, 'b', '', '◆').setAttribute('aria-hidden', 'true');
        add(note, 'span', '', english ? `Opens at ${time} ${numbers.join(' ')}` : `${time}開場 ${numbers.join(' ')}`);
      }
    }

    if (christmas.length) {
      const dates = christmas.map(day => days[day - monday].getUTCDate()).join('–');
      const text = national ? (english ? 'Christmas dates' : 'クリスマス前後')
        : (english ? `Closures ${dates} Dec` : `12/${dates.replace('–', '・')} 休業`);
      const label = add(weeks, 'span', 'cologne-timeline-holiday-label', text);
      label.style.left = `${(position(christmas[0]) - .5 + (christmas.length - 1) / 2) / visibleDays * 100}%`;
    }

    const timetableRows = schedule.querySelectorAll('#cologne-schedule-table tbody tr');
    for (const [index, { periods, exceptions, limited, label }] of rows.entries()) {
      const source = timetableRows[index];
      const row = body.insertRow();
      const longName = source.cells[0].textContent.trim();
      const shortName = national ? source.querySelector('[data-market-name]').textContent.trim()
        : label?.[english ? 'en' : 'ja'] || longName.split(/[（(]/)[0].trim();
      const name = add(row, 'th', '', shortName);
      name.scope = 'row';
      name.id = `cologne-timeline-venue-${index + 1}`;
      const track = add(row.insertCell(), 'div', 'cologne-timeline-track');
      for (const [day, [status]] of exceptions) {
        if (status === 'closed') addClosure(track, day);
      }

      function addBar(first, last) {
        const begin = days[first - monday];
        const finish = days[last - monday];
        const late = first >= afterChristmas;
        const bar = add(track, 'span', 'cologne-timeline-bar'
          + (late ? ' cologne-timeline-bar--late' : '') + (limited ? ' market-timeline-limited' : ''));
        bar.style.gridColumn = `${position(first)} / ${position(last + 1)}`;
        bar.title = first === last ? shortDate(begin) : `${shortDate(begin)}–${shortDate(finish)}`;
        bar.dataset.from = begin.toISOString().slice(0, 10);
        bar.dataset.to = finish.toISOString().slice(0, 10);
        bar.setAttribute('role', 'img');
        bar.setAttribute('aria-label', bar.title);
        if (last - first >= 3) addTime(bar, begin).setAttribute('aria-hidden', 'true');
        if (late && last - first >= 7) addTime(bar, finish).setAttribute('aria-hidden', 'true');
      }

      for (const [start, end] of periods) {
        let open = start;
        for (let day = start; day <= end + 1; day++) {
          const unavailable = ['closed', 'pending'].includes(exceptions.get(day)?.[0]);
          if (day !== end + 1 && day !== afterChristmas && !unavailable) continue;
          if (open < day) addBar(open, day - 1);
          open = day + Number(unavailable);
        }
      }
      for (const [day, [type, time]] of exceptions) {
        if (type === 'closed' && day !== totensonntag) continue;
        const status = statusLabels[type];
        if (!status) continue;
        const [symbol, text] = status;
        const date = shortDate(days[day - monday]);
        const label = `${date} ${text}${time ? ' ' + time : ''}`;
        addExceptionMarker(track, type === 'closed' ? 'closed' : 'opening', symbol, label, day, type);
      }
      if (!national) {
        const mapLink = source.cells[3].querySelector('a').cloneNode(true);
        mapLink.setAttribute('aria-describedby', name.id);
        row.insertCell().append(mapLink);
      }
    }
  }

  function showPinInImagePreview(map) {
    const pin = map.querySelector('[data-article-image-overlay]');
    if (!pin) return;
    const fullImage = pin.closest('a').href;
    const overlay = document.createElement('div');
    overlay.className = 'cologne-lightbox-overlay';
    overlay.append(pin.cloneNode(true));

    function connect() {
      const canvas = document.querySelector('#jc-article-image-dialog .jc-article-lightbox-canvas');
      if (!canvas) return false;

      function align() {
        const image = canvas.querySelector('img');
        if (!image || image.hidden || image.src !== fullImage) return;
        if (overlay.parentElement !== canvas) canvas.append(overlay);
        const bounds = image.getBoundingClientRect();
        const canvasBounds = canvas.getBoundingClientRect();
        overlay.style.left = `${bounds.left - canvasBounds.left}px`;
        overlay.style.top = `${bounds.top - canvasBounds.top}px`;
        overlay.style.width = `${bounds.width}px`;
        overlay.style.height = `${bounds.height}px`;
      }

      new MutationObserver(align).observe(canvas, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
      if ('ResizeObserver' in window) new ResizeObserver(align).observe(canvas);
      align();
      return true;
    }

    if (!connect()) {
      const observer = new MutationObserver(() => {
        if (connect()) observer.disconnect();
      });
      observer.observe(document.body, { childList: true });
    }
  }

  function marketMapViewport(bounds, width, height) {
    const [south, west, north, east] = bounds.split(',').map(Number);
    const projectLatitude = latitude => Math.asinh(Math.tan(latitude * Math.PI / 180));
    const bottom = projectLatitude(south);
    const top = projectLatitude(north);
    const latitude = Math.atan(Math.sinh((top + bottom) / 2)) * 180 / Math.PI;
    const longitude = (west + east) / 2;
    // Reserve room for the My Maps header, controls and numbered pins.
    const horizontalScale = (width - 72) * 360 / (256 * (east - west));
    const verticalScale = (height - 160) * 2 * Math.PI / (256 * (top - bottom));
    const zoom = Math.min(17, Math.floor(Math.log2(Math.min(horizontalScale, verticalScale))));
    return { ll: `${latitude.toFixed(6)},${longitude.toFixed(6)}`, z: String(zoom) };
  }

  const pronunciation = document.querySelector('.cologne-phrases');
  const germanAudio = window.JCGermanAudio;
  if (pronunciation && germanAudio) {
    let activeButton;
    function resetPronunciation() {
      activeButton?.setAttribute('aria-pressed', 'false');
      activeButton = null;
    }
    for (const button of pronunciation.querySelectorAll('button[data-cologne-audio]')) {
      const phrase = document.getElementById(button.getAttribute('aria-describedby'));
      button.title = button.getAttribute('aria-label');
      button.addEventListener('click', () => {
        if (activeButton === button) {
          germanAudio.stop();
          resetPronunciation();
          return;
        }
        resetPronunciation();
        activeButton = button;
        button.setAttribute('aria-pressed', 'true');
        germanAudio.play(phrase.textContent, {
          remote: () => `/assets/audio/de/${button.dataset.cologneAudio}.mp3`,
          ended: resetPronunciation,
          failed: resetPronunciation
        });
      });
      button.hidden = false;
    }
    window.addEventListener('pagehide', resetPronunciation);
  }

  const schedule = document.querySelector('[data-cologne-schedule]');
  if (schedule) {
    renderTimeline(schedule);
    wireTabs(schedule);
  }

  const map = document.querySelector('[data-cologne-map]');
  if (map) {
    showPinInImagePreview(map);
    const media = map.querySelector('[data-map-media]');
    wireTabs(map, mode => {
      if (mode !== 1 || !media || media.firstElementChild) return;
      const frame = document.createElement('iframe');
      frame.title = media.getAttribute('aria-label');
      frame.loading = 'lazy';
      frame.referrerPolicy = 'no-referrer';
      frame.allowFullscreen = true;
      media.append(frame);
      const source = new URL(media.dataset.src);
      const external = map.querySelector('[data-map-external]');
      const viewer = new URL(external.href);
      const viewport = marketMapViewport(media.dataset.mapBounds, frame.clientWidth, frame.clientHeight);
      for (const [key, value] of Object.entries({ ...viewport, hl: document.documentElement.lang })) {
        source.searchParams.set(key, value);
        viewer.searchParams.set(key, value);
      }
      frame.src = source.href;
      external.href = viewer.href;
    });
  }

  for (const image of document.querySelectorAll('.cologne-food-figure img')) {
    const zoom = document.createElement('a');
    zoom.className = 'article-inline-image-zoom';
    zoom.href = image.getAttribute('src');
    image.replaceWith(zoom);
    zoom.append(image);
  }

  const video = document.querySelector('[data-cologne-video]');
  if (video) {
    const media = video.querySelector('[data-src]');

    function loadVideo() {
      const player = document.createElement('iframe');
      player.title = media.getAttribute('aria-label');
      player.referrerPolicy = 'strict-origin-when-cross-origin';
      player.allow = 'encrypted-media; picture-in-picture; fullscreen';
      player.allowFullscreen = true;
      player.src = media.dataset.src;
      media.append(player);
    }

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        loadVideo();
      }, { rootMargin: '200px' });
      observer.observe(media);
    } else {
      loadVideo();
    }
  }
})();
