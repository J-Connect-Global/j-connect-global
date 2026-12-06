# Hamburg Christmas markets — December 2026 editorial review

- BATCH: XMAS-CITIES-20261206
- CITY: hamburg
- ARTICLE_ID: E037
- STATE: WORKING
- Baseline: main `6f7581d` (includes parallel CI PR #668).
- Scope: Japanese article, English dictionary, E037 registry metadata, Hamburg imagery and provenance, and minimal reuse of the compact Christmas guide components.
- Integration and production deployment belong to the batch integration owner. This city branch must not merge or deploy independently.

## Baseline findings

The article has five map venues but only three separate venue sections; St. Petri and Fleetinsel share one section. The hero and waterfront scene are AI illustrations. The existing licensed Rathausmarkt photo is from 2010 and must not illustrate another venue. The date SVG predates the Fleetinsel correction. The header has a long title and November tags. The English dictionary retains obsolete translated passages alongside later corrections.

## Required checks in progress

- Recheck 2026 dates, hours, exceptions and current experiences using original organizer and municipal pages. Preserve the Fleetinsel organizer correction made on 5 December.
- Keep the numbered map correspondence: 1 Rathausmarkt, 2 Jungfernstieg, 3 Santa Pauli, 4 St. Petri, 5 Fleetinsel.
- Separate family recommendations from Santa Pauli's late adult programme; treat Hamburger DOM as a separate funfair.
- Inspect licensed real photo candidates, record authors, exact source images, terms, capture-date evidence and transformations.
- Reuse existing compact header, map links, food illustrations and lightbox. Add only this slug to shared guide sets.
- Build and validate the bilingual output; check JA/EN desktop, tablet and mobile, including screenshots, images, food table, map links, lightbox and overflow.

The final evidence and tested commit will be recorded in the PR before its state changes to READY_FOR_INTEGRATION.
