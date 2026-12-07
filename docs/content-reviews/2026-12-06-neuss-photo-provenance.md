# E039 Neuss photograph provenance and publication gate (2026-12-06)

STATE: FOUR_PHOTOS_VERIFIED_WITH_PUBLICATION_CAPTIONS
SOURCE_PR: #677
INTEGRATION: #678 / isolated map PR #680 / published rich-guide PR #690

All photographs below are historic **location reference photos**, except the 2007 Christmas market photograph. They must not be labelled as photographs taken at the 2026 market. Local names are repository asset names, not proof of copyright provenance. Before publishing each photo, visually verify the derivative against the source, license/credit, crop and caption in both language editions.

| Local image family | Candidate original / factual date | License evidence | Publication decision |
| --- | --- | --- | --- |
| `neuss-muensterplatz-market-2007*.webp` | [Neuss, Weihnachtsmarkt (2007).jpg](https://commons.wikimedia.org/wiki/File:Neuss,_Weihnachtsmarkt_(2007).jpg); December 2007, author Helmut Wessels (user Confessio) | Wikimedia Commons file page: public domain dedication, includes 2007 camera EXIF | **VERIFIED 2026-12-06**: original and existing WebP visually matched, Public Domain; publish only with explicit 2007 caption |
| `neuss-quirinusmuenster-2025*.webp` | [2025 Quirinusmünster Neuss.jpg](https://commons.wikimedia.org/wiki/File:2025_Quirinusm%C3%BCnster_Neuss.jpg); 16 March 2025, Chris06 | CC BY-SA 4.0 with required credit, license link and modification notice | **VERIFIED 2026-12-06**: original and WebP visually matched, credit + CC BY-SA 4.0 + derivative disclosure added; not a market scene |
| `neuss-racecourse-tribune-2023*.webp` | [Neuss-Rennbahn-Tribuene.jpg](https://commons.wikimedia.org/wiki/File:Neuss-Rennbahn-Tribuene.jpg); 6 June 2023, Solches | CC BY-SA 4.0; source visually matched to resized/cropped WebP derivative | **VERIFIED 2026-12-06** as historic racecourse reference; NOT a 2026 Wetthalle market image |
| `neuss-freithof-square-2025*.webp` | Candidate [2025 Freithof photograph](https://commons.wikimedia.org/wiki/Category:2025_in_Neuss) | Exact file page and terms still to be verified | **HOLD** pending author, license and derivative match |
| `neuss-furth-st-josef-2015*.webp` | [St. Josef (Neuss) (3).jpg](https://commons.wikimedia.org/wiki/File:St._Josef_(Neuss)_(3).jpg); 15 Dec 2015 | Chris06, CC BY-SA 4.0; visually matched original to cropped WebP | **VERIFIED 2026-12-06**; published only as historic church/area reference, with author, license, year and modification statement |
| `neuss-am-konvent-street-2023*.webp` | Candidate Neuss street photograph (2023) | No exact documented original verified yet | **HOLD** pending origin and use rights |
| `neuss-family-experiences-ai-20261206*.webp` | Editorial AI-generated illustration, not photography | Editorial generated asset; verify no real-event claim | Can be used only with explicit AI-illustration label |

The new map files `neuss-christmas-map-2026-ja/en.webp` are OpenStreetMap-derived geography with illustrative AI elements. Attribution is embedded in the raster and the article already credits OSM under ODbL. The exact byte SHA-256 verification was corrected in the Neuss source branch on 2026-12-06; coordinates unchanged. Both maps visually show 1–5 and grey ended #3.

## Official primary sources verified 2026-12-06

- [City of Neuss 2026 listing (updated 2026-12-04)](https://www.neuss.de/news/2026/11/17/neusser-weihnachtsmaerkte-2026): all five calendar entries, locations and hours, including 3–6 December Nikolausmarkt and 5–6/12–13/19–20 December Wetthalle.
- [ZIN Advent am Konvent](https://neuss-city.de/veranstaltung/advent-am-konvent/): 14 Nov to 6 Jan and carousel/food.
- [Wetthalle organiser](https://www.neussfeiert.de/rennbahn-weihnacht): weekend dates, free entry, family programme, Eisstock, raclette and Reibekuchen.

## Publication guardrail

Do not publish the uncredited historic photo families by simply moving them into article HTML. Preserve their original capture year and differentiate an *older photograph of a place* from a verified *photograph of the 2026 market*. User-visible fully enhanced JA and EN guides require build output and 6-screen QA. The isolated #680 map-only branch deliberately excludes these unapproved photos.

## Publication decision after visual source match (2026-12-06)

- Published in JA/EN body: ① 2007 market Public Domain (Helmut Wessels), ③ church 2025 Chris06 CC BY-SA 4.0, ④ St Josef church 2015 Chris06 CC BY-SA 4.0, ⑤ 2023 racecourse Solches CC BY-SA 4.0. All four originals were visually compared with the committed full-size WebP derivatives. Every caption distinguishes historical surroundings from the 2026 market.
- ② cannot use the unverified `neuss-am-konvent-street-2023*` (it depicts Galeria Kaufhof, not the market). A labelled AI family-activities montage is used instead, with no claim that its elements depict Am Konvent.
- HOLD: `neuss-freithof-square-2025*` (spring blossoms, source and license unresolved) and `neuss-am-konvent-street-2023*` (wrong building, origin unresolved). Do not publish these derivatives.
- Generic food artwork reuses existing 4 Cologne AI illustration files. The table labels the artwork as non-photographic and does not claim that every market sells each item.
- Photographic alterations: size reduction, cropping and WebP conversion; original works and derivatives under CC BY-SA 4.0 must retain same-license conditions.

## Post-publication reconciliation (2026-12-07)

- Pages manifest, JA/EN canonical routes and full-site CI verified after PR #690 merged at `e6c58d467e15a46cbafde15a651a59b585dd0509`.
- The 2023 racecourse photo was already explicitly cleared in the 2026-12-06 publication decision at the end of this file; its earlier **Candidate** label is corrected in the table above. This is a documentation reconciliation, not newly granted rights.
- **HOLD remains** for unverified Am Konvent/Galeria Kaufhof and Freithof spring photos; neither is in the published article. No 2026 event photograph has been fabricated or mislabelled.
