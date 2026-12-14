# Photo-list image visibility
2026-12-07. User reported images cut in photo-list mode across the site.

Root cause: common category and Living photo-list frames used a 3.1:1 desktop aspect ratio with object-fit:cover, and 1.52 on phones. A normal 16:9 photograph lost about 43% of its vertical composition on desktop. Search results also cropped non-16:9 images.

New policy: fixed 16:9 photo-list frames on all breakpoints, object-fit:contain so the entire source is displayed, with theme-aware neutral background for portrait and other nonstandard ratios. Applies to JA/EN Living, travel hub and all four entry pages, news, events, columns, learning articles/routes/resources and search. Grid cover behavior and photo-free compact mode remain unchanged. No source images, Hero image styling, metadata, credits or URLs are changed.

Browser regression test: photo-list-image-fit.english-edition.mjs (three existing viewport projects, two editions, light/dark, switching list/grid/compact). CI and deployment evidence required before release.
