(() => {
  const list = document.querySelector('.food-phrase-list');
  const audio = window.JCGermanAudio;
  if (!list || !audio) return;

  let activeButton;
  function reset() {
    activeButton?.setAttribute('aria-pressed', 'false');
    activeButton = null;
  }

  for (const button of list.querySelectorAll('button[data-market-clip]')) {
    const phrase = document.getElementById(button.getAttribute('aria-describedby'));
    if (!phrase) continue;

    button.title = button.getAttribute('aria-label');
    button.addEventListener('click', () => {
      if (activeButton === button) {
        audio.stop();
        reset();
        return;
      }

      reset();
      activeButton = button;
      button.setAttribute('aria-pressed', 'true');
      audio.play(phrase.textContent, {
        remote: () => `/assets/audio/de/${button.dataset.marketClip}.mp3`,
        ended: reset,
        failed: reset
      });
    });
    button.hidden = false;
  }
  window.addEventListener('pagehide', reset);
})();
