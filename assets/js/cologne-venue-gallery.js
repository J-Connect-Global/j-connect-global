export function mount({ groups, dialog, toolbar, fit, showImage, enhanceTrigger, en }) {
  const count = document.createElement('span');
  count.className = 'jc-article-gallery-position';
  count.setAttribute('role', 'status');
  const caption = document.createElement('div');
  caption.className = 'jc-article-gallery-caption';
  dialog.append(caption);

  function arrow(text, label) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = text;
    button.title = label;
    button.setAttribute('aria-label', label);
    return button;
  }
  const previous = arrow('‹', en ? 'Previous photo' : '前の写真');
  const next = arrow('›', en ? 'Next photo' : '次の写真');
  toolbar.insertBefore(previous, fit);
  toolbar.insertBefore(count, fit);
  toolbar.insertBefore(next, fit);

  let photos = [];
  let position = 0;
  let selectedTrigger;
  function select(trigger) {
    selectedTrigger = trigger;
    const group = trigger?.closest('.is-gallery-ready[data-article-gallery]');
    photos = group ? [...group.querySelectorAll('a.article-inline-image-zoom')] : [];
    position = photos.indexOf(trigger);
    const note = position >= 0 ? trigger.closest('figure')?.querySelector('figcaption') : null;
    caption.replaceChildren(...(note ? Array.from(note.childNodes, node => node.cloneNode(true)) : []));
    caption.hidden = !note;
    previous.hidden = count.hidden = next.hidden = photos.length < 2;
    count.textContent = photos.length ? `${position + 1} / ${photos.length}` : '';
  }
  select();
  function step(direction) {
    if (photos.length < 2) return;
    showImage(photos[(position + direction + photos.length) % photos.length]);
  }
  previous.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  dialog.addEventListener('keydown', event => {
    if (photos.length < 2 || dialog.classList.contains('is-actual-size') || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    step(event.key === 'ArrowLeft' ? -1 : 1);
  });

  async function loadGalleries() {
    // The local build writes these fragments with the same renderer as article figures.
    const asset = groups[0].dataset.galleryAsset || 'cologne-venue-galleries';
    const response = await fetch(`/assets/data/${asset}-${en ? 'en' : 'ja'}.json`);
    if (!response.ok) return;
    const galleries = await response.json();
    const sheet = document.createElement('link');
    sheet.rel = 'stylesheet';
    sheet.href = '/assets/css/cologne-venue-gallery.css';
    const styled = new Promise(resolve => {
      sheet.addEventListener('load', () => resolve(true), { once: true });
      sheet.addEventListener('error', () => resolve(false), { once: true });
    });
    document.head.append(sheet);
    if (await styled) return galleries;
  }

  let galleryRequest;
  async function loadThumbnails(group) {
    galleryRequest ||= loadGalleries();
    const galleries = await galleryRequest;
    const index = group.dataset.articleGallery.split(':').at(-1);
    const markup = galleries?.[index];
    if (!markup) return;
    const template = document.createElement('template');
    template.innerHTML = markup;
    for (const link of template.content.querySelectorAll('a.article-inline-image-zoom')) {
      const more = Number(link.querySelector('[data-gallery-more]')?.dataset.galleryMore);
      const label = more ? en ? `View ${more} more photos` : `残り${more}枚の写真を見る` : '';
      link.removeAttribute('target');
      enhanceTrigger(link, label);
    }
    group.classList.add('is-gallery-ready');
    group.append(template.content);
    if (dialog.open && selectedTrigger?.closest('[data-article-gallery]') === group) {
      select(selectedTrigger);
    }
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries.filter(entry => entry.isIntersecting)) {
        observer.unobserve(entry.target);
        loadThumbnails(entry.target).catch(() => {});
      }
    }, { rootMargin: '800px 0px' });
    for (const group of groups) observer.observe(group);
  } else {
    for (const group of groups) loadThumbnails(group).catch(() => {});
  }

  return { select };
}
