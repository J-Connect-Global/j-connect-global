# Hamburg Christmas markets — December 2026 editorial review

- BATCH: XMAS-CITIES-20261206
- CITY: hamburg
- ARTICLE_ID: E037
- PR: https://github.com/J-Connect-Global/j-connect-global/pull/676
- Original baseline: main `6f7581d0b05d835a36b0aafa34ee04957860ea10` (includes parallel CI PR #668).
- Updated baseline: main `14529cd` (Aachen #667 and German-learning hub #670 retained).
- The PR body is authoritative for `STATE`, final `TESTED_HEAD`, CI result and six-screen evidence. This record deliberately does not claim that a later head has been tested.
- Integration and production deployment belong to the batch integration owner, PR #678. This city branch must not merge or deploy independently.

## Editorial result

The guide now follows the approved map sequence in five separate numbered sections: ① Rathausmarkt, ② Jungfernstieg, ③ Santa Pauli/Spielbudenplatz, ④ St. Petri, ⑤ Fleetinsel. Each heading has its own location image directly below it and the shared Google Maps control. The original ID, slug, canonical paths and `published_at: 2026-11-01` are retained.

The short Japanese title, December 2026 edition, five seasonal tags, compact actions and small AI-policy link reuse the Cologne/Düsseldorf components. Existing Hamburg JA/EN illustrated maps are retained: the OSM-based locations and geographic relationships were inspected, and the coordinate provenance is not falsely re-dated. The data change only replaces Hamburg's event-source links with the five current organizers and adds a separate event-information check date.

A five-row timetable leads to practical access information, six model routes (first visit, short visit, family, evening lights, nightlife and port sightseeing), five illustrated foods, Pfand and editorial budget ranges, transport, accessibility and FAQs. Walking and spending estimates are explicitly editorial; the baking-ship ticket price is a verified facility price. The dedicated German phrase article is linked once within the body, with the language-correct URL.

## Official-source decisions

Full evidence: [2026-12-06-hamburg-official-sources.md](2026-12-06-hamburg-official-sources.md).

- Preserve the 5 December Fleetinsel organizer correction: **19 November–22 December**, instead of the stale municipal dates.
- Jungfernstieg ends **23 December**; St. Petri starts at **11:00** according to the current organizers.
- Santa Pauli's former Glühweinapotheke has been replaced by **GLÜHWEIN HIMMEL**. The late adult programme, family cautions, payment and ground-surface conditions follow the organizer's current FAQ. No invented blanket 18+ admission rule.
- Flying Santa belongs to venue ①, with the published 16:00/18:00/20:00 times. No precise wind/cancellation threshold was verified; the public guide directs readers to the day's performance notice.
- Past parades are marked past; the 12 and 19 December parades start on Mönckebergstraße. The 6 December Nikolaus visit is explicitly a one-day event.
- Märchenschiffe are moored activity boats, not a sightseeing cruise. The baking activity is 4+, costs €4.50 per child, and has ticket/photography conditions separate from the free market visit.
- Hamburger DOM remains a separate winter funfair ending 6 December. None of the five markets is presented as operating after 23 December.
- The retained period SVG and its exact English label object now agree with all five markets and omit DOM. The SVG is maintained for direct links but not repeated alongside the public timetable.

## Images, rights and dates

Full image-specific record, exact source URLs, capture-date evidence, original SHA-256 values, rejected candidates, processing and AI prompts: [2026-12-06-hamburg-photo-provenance.json](2026-12-06-hamburg-photo-provenance.json).

| Placement | Photographer | Rights | Capture evidence |
| --- | --- | --- | --- |
| Hero: illuminated Rathaus and market entrance | Frank Rietsch | Pexels License | 28 November 2024, Pexels TakenAt/camera metadata |
| ① Rathausmarkt overview, existing image | TH:Korr | CC BY 3.0 | 2010, existing verified source record |
| ① Carousel experience | Niklas Jeromin | Pexels License | Capture year unconfirmed; 2021 upload date is not used as photography date |
| ② White stalls | Andrzej Otrębski | CC BY-SA 4.0 | 19 November 2024, Commons description/metadata |
| ② Alster waterfront experience | Soluvo | CC BY-SA 4.0 | 20 December 2012, Commons/EXIF |
| ③ Santa Pauli | C.Suthorn | CC BY-SA 4.0 | 23 December 2024, source/metadata |
| ⑤ Fleetinsel/Fleethof | Dguendel | CC BY 3.0 option | 11 December 2010, source/EXIF |

Santa Pauli includes the photographer's required three linked credits beside the image (creator, license and original file). Fleetinsel's attribution includes the original title. Its caption describes tents and decorations, not an unseen canal. The carousel's Rathausmarkt location is an editorial inference from surrounding landmarks, documented in the provenance record. It is not labelled as the St. Petri market or a 2026 photograph.

Body photographs keep their original aspect ratios and are resized to 1440/768/480px WebP without upscaling. Only the hero's separate social image is cropped to 1200×630 JPEG. All new images stay under 750KB. The original Pexels source behind the existing `christmas-market-hamburg-square.webp` was verified; its existing credit record is extended rather than losing its earlier uses.

A sufficiently attractive, compatible real photograph of the actual St. Petri market could not be secured after searches across organizer/tourism sources, Mediaserver, Commons, Flickr, Pexels and Pixabay. Venue ④ therefore uses a clearly labelled painted AI illustration; both its caption and alt distinguish it from a documentary photo or exact 2026 stall layout. The restricted Timo Sommer reference photograph is not included in the repository. No actual flying-Santa image is misrepresented: the real carousel photo illustrates the family experience while performance information remains separately sourced.

Fischbrötchen received one new AI food illustration. The other four food illustrations reuse the established common set, with one AI caption below the table. These dishes were checked against Hamburg venue menus/stall listings; they are not all described as Hamburg-only specialities. The approved map, venue ④ and food illustrations retain appropriate AI disclosures.

## Validation and visual-review handoff

- Local standard `npm run build` and `npm run validate` both pass. Validation includes 727 generated HTML files, 594 sitemap URLs, 360/360 English routes, 67/67 English SVG illustrations and 9/9 English raster illustrations. Final-head CI remains a separate release gate; the selective/full classification and quality gates are unchanged.
- Source-scope comparison against updated main confirms that only registry E037 and map city Hamburg change. The final hero, its 2024 caption/Frank Rietsch credit and the matching 1200×630 OG image are checked together. New image files must be staged before building because the existing renderer checks tracked image paths; the final build used the tracked new assets.
- Hamburg-specific Playwright coverage is `scripts/browser-tests/hamburg-guide.english-edition.mjs`: 12 tests across JA/EN × desktop/tablet/mobile, covering compact controls, metadata, five headings/photos/map destinations, food cards and caption, translations, images, overflow, and same-page lightbox keyboard/focus behavior.
- The test attaches header, map, food, full-page and lightbox screenshots per language/viewport. All six rendered layouts must be visually inspected before the PR moves to READY_FOR_INTEGRATION; links and outcomes belong in the PR body with the exact tested head.
- The normal local Playwright Chromium install was attempted once and failed with HTTP 403 `Site Unavailable` from the official CDN. It was not bypassed or retried through another source. GitHub CI supplies the actual browser execution and screenshot evidence.
- The existing JA/EN venue map and revised JA/EN period SVG were separately rendered/inspected for numbering, names, geography and clipping.

## Shared changes and integration notes

Shared authored changes are restricted to E037 in the registry, Hamburg in venue data, the six selected Hamburg photo-source records, Hamburg's listing translations, one general photo-processing translation, the Hamburg period-SVG label object, and this slug in both compact-guide sets. There is no Hamburg-specific global CSS or JavaScript rewrite.

The updated main's Aachen compact slug, renderer aliases, responsive CSS, photo records, translations and generated output must be preserved. Compact sets should be merged as a union. Merge structured source records by article ID, city and photo file path, then run the standard build to regenerate article HTML, related cards, search indexes and sitemap; do not resolve shared generated files by discarding one side wholesale.

Remaining editorial limits are the explicitly labelled St. Petri illustration, unavailable licensed flying-performance photography, unverified ride prices and no published numeric weather-cancellation threshold. They are disclosed or omitted rather than invented. No additional payments, external rights requests, TTS generation, merge to main or production deployment were performed by this city task.
