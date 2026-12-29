// Reuse the same viewer and keyboard navigation as the venue galleries. The
// supporting photos are present in the article, not in a remote JSON fragment.
import { mount } from './cologne-venue-gallery.js';

export function mountGuide({ groups, ...options }) {
  const viewer = mount({ ...options, groups: [] });
  for (const group of groups) {
    const [, ...photos] = group.querySelectorAll(':scope > figure');
    const strip = document.createElement('div');
    strip.className = 'cologne-gallery-previews';
    strip.style.setProperty('--columns', Math.min(4, photos.length));
    photos.forEach((photo, i) => {
      if (i >= 4) photo.dataset.galleryOverflow = '';
      if (i === 3 && photos.length > 4) {
        const more = photos.length - 3;
        const badge = document.createElement('span');
        badge.className = 'cologne-gallery-count';
        badge.dataset.galleryMore = more;
        badge.textContent = '+' + more;
        badge.setAttribute('aria-hidden', 'true');
        const link = photo.querySelector('a.article-inline-image-zoom');
        link.setAttribute('aria-label', options.en ? `View ${more} more photos` : `残り${more}枚の写真を見る`);
        link.append(badge);
      }
      strip.append(photo);
    });
    group.classList.remove('article-editorial-photo-gallery', 'article-link-grid');
    group.classList.add('is-gallery-ready', 'guide-gallery');
    group.dataset.articleGallery = 'inline';
    group.append(strip);
  }
  return viewer;
}
