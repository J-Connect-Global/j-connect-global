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
    const periods = JSON.parse(schedule.dataset.cologneSchedule).map(({ start, end, closed, opensAt, exceptions = [] }) => ({
      start: dayNumber(start), end: dayNumber(end), closures: closed.map(dayNumber), opensAt, exceptions
    }));
    const first = Math.min(...periods.map(period => period.start));
    const last = Math.max(...periods.map(period => period.end));
    const monday = first - (new Date(first * dayMs).getUTCDay() + 6) % 7;
    const visibleDays = last - monday + 1;
    const position = day => day - monday + 1;
    const days = Array.from({ length: visibleDays }, (_, index) => new Date((monday + index) * dayMs));
    const totensonntagDate = '2026-11-22';
    const totensonntag = dayNumber(totensonntagDate);
    const afterChristmas = dayNumber(totensonntagDate.slice(0, 4) + '-12-26');
    const christmas = [...new Set(periods.flatMap(period => period.closures))].filter(day => {
      const date = days[day - monday];
      return date.getUTCMonth() === 11 && [24, 25].includes(date.getUTCDate());
    }).sort((a, b) => a - b);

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
    }

    function addExceptionMarker(track, type, symbol, label, day = totensonntag) {
      const marker = add(track, 'span', `cologne-timeline-marker cologne-timeline-marker--${type}`, symbol);
      marker.style.gridColumn = position(day);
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
      const label = new Intl.DateTimeFormat(locale, { month: 'long', ...year, timeZone: 'UTC' }).format(date);
      add(months, 'span', '', label).style.gridColumn = `${index + 1} / span ${monthSpan}`;
    }
    if (periods.some(period => period.closures.includes(totensonntag) || period.opensAt[totensonntagDate])) {
      const label = add(weeks, 'span', 'cologne-timeline-holiday-label cologne-timeline-november-label', english ? '22 Nov' : '11/22');
      label.style.left = `${(position(totensonntag) - .5) / visibleDays * 100}%`;
      const summary = schedule.querySelector('.cologne-timeline-exceptions');
      add(summary, 'strong', '', english ? '22 Nov (Totensonntag)' : '11/22（日・Totensonntag）');
      const closed = periods.flatMap((period, index) => period.closures.includes(totensonntag)
        ? [String.fromCharCode(0x2460 + index)] : []);
      if (closed.length) {
        const note = add(summary, 'span', 'cologne-timeline-status cologne-timeline-status--closed');
        add(note, 'b', '', '×').setAttribute('aria-hidden', 'true');
        add(note, 'span', '', english ? `Closed all day ${closed.join(' ')}` : `終日休業 ${closed.join(' ')}`);
      }
      const openings = new Map();
      for (const [index, period] of periods.entries()) {
        const time = period.opensAt[totensonntagDate];
        if (!time) continue;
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
      const text = national ? (english ? 'Christmas dates' : 'クリスマス前後') : (english ? 'Closed 24–25 Dec' : '12/24・25 休業');
      const label = add(weeks, 'span', 'cologne-timeline-holiday-label', text);
      label.style.left = `${(position(christmas[0]) - .5 + (christmas.length - 1) / 2) / visibleDays * 100}%`;
    }

    const timetableRows = schedule.querySelectorAll('#cologne-schedule-table tbody tr');
    for (const [index, { start, end, closures, opensAt, exceptions }] of periods.entries()) {
      const source = timetableRows[index];
      const row = body.insertRow();
      const longName = source.cells[0].textContent.trim();
      const shortName = national ? source.querySelector('[data-market-name]').textContent.trim()
        : index === 3 ? (english ? '④ Harbour Market' : '④ 港マーケット') : longName.split(/[（(]/)[0].trim();
      const name = add(row, 'th', '', shortName);
      name.scope = 'row';
      name.id = `cologne-timeline-venue-${index + 1}`;
      const track = add(row.insertCell(), 'div', 'cologne-timeline-track');
      for (const day of new Set([...christmas, ...closures])) addClosure(track, day);

      function addBar(first, last) {
        const begin = days[first - monday];
        const finish = days[last - monday];
        const late = national ? first >= afterChristmas : first > christmas.at(-1);
        const bar = add(track, 'span', late ? 'cologne-timeline-bar cologne-timeline-bar--late' : 'cologne-timeline-bar');
        bar.style.gridColumn = `${position(first)} / ${position(last + 1)}`;
        bar.title = `${shortDate(begin)}–${shortDate(finish)}`;
        bar.setAttribute('role', 'img');
        bar.setAttribute('aria-label', bar.title);
        addTime(bar, begin).setAttribute('aria-hidden', 'true');
        if (late) addTime(bar, finish).setAttribute('aria-hidden', 'true');
      }

      let left = start;
      for (const closed of [...closures.sort((a, b) => a - b), end + 1]) {
        if (closed > left) {
          if (national && left < afterChristmas && closed > afterChristmas) {
            addBar(left, afterChristmas - 1);
            addBar(afterChristmas, closed - 1);
          } else {
            addBar(left, closed - 1);
          }
        }
        left = closed + 1;
      }
      if (closures.includes(totensonntag)) {
        addExceptionMarker(track, 'closed', '×', english ? 'Closed all day on 22 November' : '11月22日は終日休業');
      }
      const opening = opensAt[totensonntagDate];
      if (opening) {
        addExceptionMarker(track, 'opening', '◆', english ? `Opens at ${opening} on 22 November` : `11月22日は${opening}開場`);
      }
      if (national) {
        for (const [date, [type, time]] of exceptions) {
          if (type !== 'short' && type !== 'changed') continue;
          const day = dayNumber(date);
          const label = english ? `Special hours on ${date}` : `${date} 特別営業時間`;
          addExceptionMarker(track, 'opening', '◆', time ? `${label} ${time}` : label, day);
        }
      } else {
        const mapLink = source.cells[3].querySelector('a').cloneNode(true);
        mapLink.setAttribute('aria-describedby', name.id);
        row.insertCell().append(mapLink);
      }
    }
  }

  function renderCityTimeline(schedule) {
    const rows = JSON.parse(schedule.dataset.marketSchedule);
    const chart = schedule.querySelector('.cologne-timeline');
    const timetable = schedule.querySelectorAll('.market-city-hours tbody tr');
    const dayMs = 86_400_000;
    const dayNumber = iso => Date.parse(iso + 'T00:00:00Z') / dayMs;
    const dateForDay = day => new Date(day * dayMs);
    const isoForDay = day => dateForDay(day).toISOString().slice(0, 10);
    const ranges = rows.flatMap(row => row.periods);
    const first = Math.min(...ranges.map(([start]) => dayNumber(start)));
    const last = Math.max(...ranges.map(([, end]) => dayNumber(end)));
    const monday = first - (dateForDay(first).getUTCDay() + 6) % 7;
    const visibleDays = last - monday + 1;
    const position = day => day - monday + 1;
    const english = document.documentElement.lang === 'en';
    const locale = english ? 'en-GB' : 'ja-JP';
    const monthFormat = new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric', timeZone: 'UTC' });
    const shortFormat = new Intl.DateTimeFormat(locale, { month: 'numeric', day: 'numeric', timeZone: 'UTC' });
    const afterChristmas = dayNumber(`${dateForDay(first).getUTCFullYear()}-12-26`);
    chart.style.setProperty('--timeline-days', visibleDays);

    function add(parent, tag, className = '', label = '') {
      const element = document.createElement(tag);
      element.className = className;
      element.textContent = label;
      parent.append(element);
      return element;
    }

    const months = chart.querySelector('.cologne-timeline-months');
    const weeks = chart.querySelector('.cologne-timeline-weeks');
    for (let day = monday; day <= last; day += 7) {
      const label = add(weeks, 'time', '', shortFormat.format(dateForDay(day)));
      label.dateTime = isoForDay(day);
      label.style.gridColumn = `${position(day)} / span ${Math.min(7, last - day + 1)}`;
    }
    for (let day = monday; day <= last;) {
      const date = dateForDay(day);
      const next = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1) / dayMs;
      add(months, 'span', '', monthFormat.format(date)).style.gridColumn = `${position(day)} / ${position(Math.min(last + 1, next))}`;
      day = next;
    }

    const statusLabels = new Map([...schedule.querySelectorAll('.cologne-timeline-legend .market-status')].map(status =>
      [status.className.split('--').at(-1), status.textContent.trim()]));
    for (const [index, { periods, limited, events }] of rows.entries()) {
      const source = timetable[index];
      const row = chart.tBodies[0].insertRow();
      const name = add(row, 'th', '', source.cells[0].textContent.trim());
      name.scope = 'row';
      const track = add(row.insertCell(), 'div', 'cologne-timeline-track');
      const exceptionList = source.querySelector('.market-schedule-exceptions');
      const map = source.cells[4].querySelector('a').cloneNode(true);
      row.insertCell().append(map);

      function addBar(start, end) {
        const late = start >= afterChristmas;
        const style = late ? ' cologne-timeline-bar--late' : '';
        const bar = add(track, 'span', 'cologne-timeline-bar' + style + (limited ? ' market-timeline-limited' : ''));
        bar.style.gridColumn = `${position(start)} / ${position(end + 1)}`;
        const dates = start === end ? isoForDay(start) : `${isoForDay(start)} – ${isoForDay(end)}`;
        const flags = [limited && statusLabels.get('limited'), late && statusLabels.get('late')].filter(Boolean).join(' · ');
        bar.title = flags ? `${dates} · ${flags}` : dates;
        bar.setAttribute('role', 'img');
        bar.setAttribute('aria-label', bar.title);
        bar.dataset.from = isoForDay(start);
        bar.dataset.to = isoForDay(end);
        if (end - start >= 5) add(bar, 'span', '', shortFormat.format(dateForDay(start))).setAttribute('aria-hidden', 'true');
      }

      for (const [from, to] of periods) {
        const start = dayNumber(from);
        const end = dayNumber(to);
        let runStart = start;
        for (let day = start; day <= end + 1; day++) {
          const interruption = ['closed', 'pending'].includes(events[isoForDay(day)]?.[0]);
          if (day !== end + 1 && day !== afterChristmas && !interruption) continue;
          if (runStart < day) addBar(runStart, day - 1);
          runStart = day + Number(interruption);
        }
      }
      for (const [date, [type, time]] of Object.entries(events)) {
        const label = statusLabels.get(type);
        const marker = add(track, 'span', `cologne-timeline-marker market-timeline-marker market-status--${type}`, label.split(' ')[0]);
        marker.style.gridColumn = position(dayNumber(date));
        marker.title = `${date} ${label}${time ? ' ' + time : ''}`;
        marker.setAttribute('role', 'img');
        marker.setAttribute('aria-label', marker.title);
        marker.dataset.date = date;
      }
      if (exceptionList) {
        const details = add(name, 'details', 'market-timeline-details');
        add(details, 'summary', '', english ? 'Exceptions' : '例外日');
        details.append(exceptionList.cloneNode(true));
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

  const citySchedule = document.querySelector('[data-market-schedule]');
  if (citySchedule) {
    renderCityTimeline(citySchedule);
    wireTabs(citySchedule);
  }

  const map = document.querySelector('[data-cologne-map]');
  if (map) {
    showPinInImagePreview(map);
    const media = map.querySelector('[data-map-media]');
    const picker = map.querySelector('[data-market-map-picker]');
    picker?.addEventListener('change', () => {
      const coords = picker.value;
      const frame = media.querySelector('iframe');
      const embedUrl = new URL(frame?.src || media.dataset.src);
      embedUrl.searchParams.set('q', coords);
      media.dataset.src = embedUrl.href;
      if (frame) frame.src = embedUrl.href;
      const link = map.querySelector('[data-map-external]');
      const externalUrl = new URL(link.href);
      externalUrl.searchParams.set('query', coords);
      link.href = externalUrl.href;
    });
    wireTabs(map, mode => {
      if (mode !== 1 || media.firstElementChild) return;
      const frame = document.createElement('iframe');
      frame.title = media.getAttribute('aria-label');
      frame.loading = 'lazy';
      frame.referrerPolicy = 'no-referrer';
      frame.allowFullscreen = true;
      const source = new URL(media.dataset.src);
      source.searchParams.set('hl', document.documentElement.lang);
      frame.src = source.href;
      media.append(frame);
    });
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
