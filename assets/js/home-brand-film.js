(() => {
  const trigger = document.querySelector('.home-brand-film');
  const dialog = document.querySelector('#home-brand-film-dialog');
  if (!trigger || !dialog || typeof dialog.showModal !== 'function') return;
  const video = dialog.querySelector('video');
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (dialog.open) return;
    dialog.showModal();
    video.volume = 0.5;
    video.muted = false;
    video.play().catch(() => { /* The native play control remains available. */ });
  });
  function stopVideo() {
    video.pause();
    video.currentTime = 0;
  }
  function closeFilm() {
    stopVideo();
    dialog.close();
    trigger.focus({ preventScroll: true });
  }
  dialog.querySelector('.home-film-close').addEventListener('click', closeFilm);
  dialog.addEventListener('click', event => { if (event.target === dialog) closeFilm(); });
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    closeFilm();
  });
  dialog.addEventListener('close', () => {
    if (!dialog.open) stopVideo();
  });
})();
