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
  dialog.querySelector('.home-film-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    video.pause();
    video.currentTime = 0;
    trigger.focus({ preventScroll: true });
  });
})();
