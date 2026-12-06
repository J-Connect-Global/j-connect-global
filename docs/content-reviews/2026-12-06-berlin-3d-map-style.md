# Berlin E036 — 3D winter illustrated map (2026-12-06)

## Scope and design parity
- Replaces only the **second in-body image** (venue map) of `berlin-christmas-markets-2026-guide`, not the real photographed hero or any venue photograph.
- Winter-night isometric diorama and decorative title/badges visually match J-Connect’s Cologne / Düsseldorf Christmas market guides.
- Five labels and red map badges only: ① Gendarmenmarkt ② Charlottenburg Palace ③ Rotes Rathaus ④ Memorial Church / Breitscheidplatz ⑤ Lucia / Kulturbrauerei.
- North-west/east relationships are **illustrative only**; not a projected geographic map. The scene is fictionalized, including snow, market lights and building placement. It must not be interpreted as a real photograph or a 2026 event photo.
- Japanese and English display assets are distinct; English image labels were manually cross-checked to avoid Japanese copy.
- Original verified JA/EN Mercator coordinate WebPs remain unchanged in `assets/images/events/christmas-maps-2026`, along with audited OSM geometry, location anchors, per-language verification JSON and manifest; no change to five venue lat/lon or Google Maps links.

## Display artifacts
- JA `assets/images/events/berlin-christmas-market-3d-winter-ja-20261206.webp`: 1440 × 960 px, **374,288 bytes**, SHA-256 `f24ffe560aab74e7516d38a105bacc1bdcd662cb2da0e5256a59a4e1f00428ae`.
- EN `assets/images/events/berlin-christmas-market-3d-winter-en-20261206.webp`: 1440 × 960 px, **388,692 bytes**, SHA-256 `43517b3700897f9d6b40c575d8c6bf7b562f090500f6b9c1d2eec4b943611e75`.
- Both assets under 750 KB cap and 1440px width cap. JA/EN localization registered in `content/christmas-maps/image-localizations.json` and checksum-pinned in `content/christmas-maps/venues.json -> berlin.article_display_image`.
- The caption explicitly says AI-generated bird's-eye illustration, approximate locations, false physical scale, fictional snow/decorations, and directs readers to accurate route links. Google Maps venue coordinates and copyright/source attribution remain in the main article.

## Release / QA
- Metadata and original E036 registry, slug, canonical and `published_at` unchanged. Only article text, Berlin English translation keys, map image localization and display metadata, approved-art test, and Berlin browser test change.
- Regenerate committed static site, check `npm run build`, `npm run validate`, final SHA CI and JA/EN × PC/tablet/mobile media/modal visibility. Confirm deployment manifest and live URL including image URLs.
- Temporary build workflow is for branch regeneration only and **must be removed before merge**. PR is an isolated refinement of already-published Berlin; do not merge any other city's work.
