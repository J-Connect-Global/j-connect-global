(() => {
  const map = document.querySelector('[data-cologne-map]');
  if (map) {
    const switches = map.querySelector('[data-map-switches]');
    const modes = [...switches.querySelectorAll('button')];
    const illustration = map.querySelector('[data-map-illustration]');
    const google = map.querySelector('[data-map-google]');
    const media = google.querySelector('[data-map-media]');
    const frame = document.createElement('iframe');
    frame.title = media.getAttribute('aria-label');
    frame.loading = 'lazy';
    frame.referrerPolicy = 'no-referrer';
    const venues = google.querySelector('select');
    const external = google.querySelector('[data-map-external]');
    const language = document.documentElement.lang === 'en' ? 'en' : 'ja';

    function showVenue() {
      const pin = venues.value;
      frame.src = 'https://maps.google.com/maps?' + new URLSearchParams({
        q: pin, z: '16', output: 'embed', hl: language,
      });
      external.href = 'https://www.google.com/maps/search/?' + new URLSearchParams({
        api: '1', query: pin,
      });
    }

    switches.hidden = false;
    venues.addEventListener('change', showVenue);
    for (const button of modes) {
      button.addEventListener('click', () => {
        const showGoogle = button.dataset.mapMode === 'google';
        illustration.hidden = showGoogle;
        google.hidden = !showGoogle;
        for (const mode of modes) mode.setAttribute('aria-pressed', String(mode === button));
        if (showGoogle && !frame.isConnected) {
          showVenue();
          media.append(frame);
        }
      });
    }
  }

  const video = document.querySelector('[data-cologne-video]');
  if (video) {
    const play = video.querySelector('button');
    const media = video.querySelector('[data-src]');
    play.hidden = false;
    play.addEventListener('click', () => {
      const player = document.createElement('iframe');
      player.title = media.getAttribute('aria-label');
      player.referrerPolicy = 'strict-origin-when-cross-origin';
      player.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      player.allowFullscreen = true;
      player.src = media.dataset.src;
      media.append(player);
      media.hidden = false;
      play.hidden = true;
      player.focus();
    }, { once: true });
  }
})();
