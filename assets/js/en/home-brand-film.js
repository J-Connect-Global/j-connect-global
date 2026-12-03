(() => {
  const triggers = [...document.querySelectorAll('.home-brand-film, [data-video-dialog]')];
  for (const dialog of document.querySelectorAll('.home-film-dialog')) {
    if (typeof dialog.showModal !== 'function') continue;
    const video = dialog.querySelector('video');
    const closeButton = dialog.querySelector('.home-film-close');
    if (!video || !closeButton) continue;
    let activeTrigger;
    for (const trigger of triggers.filter(el => (el.dataset.videoDialog || 'home-brand-film-dialog') === dialog.id)) {
      trigger.setAttribute('aria-haspopup', 'dialog');
      trigger.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (dialog.open) return;
        activeTrigger = trigger;
        dialog.showModal();
        video.volume = 0.5;
        video.muted = false;
        video.play().catch(() => { /* The native play control remains available. */ });
      });
    }
    function stopVideo() {
      video.pause();
      video.currentTime = 0;
    }
    function closeFilm() {
      stopVideo();
      dialog.close();
      activeTrigger?.focus({ preventScroll: true });
    }
    closeButton.addEventListener('click', closeFilm);
    dialog.addEventListener('click', event => { if (event.target === dialog) closeFilm(); });
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      closeFilm();
    });
    dialog.addEventListener('close', () => {
      if (!dialog.open) stopVideo();
    });
  }
})();
