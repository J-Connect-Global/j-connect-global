# Article hero display (JA / EN)

## Scope and defaults

Only `.article-hero-frame > .article-hero-image` is affected. Keep thumbnail/card/OG images, article-header markup, captions, photo credits, source files, responsive srcset and the original-image lightbox unchanged.

- Event detail URLs (excluding news and columns): 3:2.
- Sightseeing and travel guides (existing travel back link or reader breadcrumb): 3:2.
- All other articles, including news, administration, learning and editorial columns: 16:9.
- A fixed-ratio frame reserves the image box before decoding; object-fit: cover preserves the photo's proportions. In original mode, use the image's intrinsic dimensions and no crop. Use dimensioned WebP assets wherever possible.
- SVGs and raster assets with map/diagram/infographic/route-overview naming default to original. Explicitly set original for any other information-bearing hero. Review labels at phone width.

## Optional editorial metadata

Set the values in the existing Markdown front matter (or its existing registry entry when managed there); do not create a second position field.

```yaml
hero_aspect_ratio: "4:3"      # 16:9 | 3:2 | 4:3 | original
hero_image_position: "50% 20%" # existing CSS object-position field; x then y
```

Omit the aspect field to use the category default. Invalid ratios fail the build. Do not select a crop mode for maps unless all information is visible. The same fields are used by both Hero renderers and copied into the EN HTML during the normal build; no separate EN ratio or position is needed. A source-image override applies only to the named image, so replacement photos return to the default unless an explicit metadata override is present.

## First-pass composition review (2026-12-07)

| Photo | Policy | Reason |
| --- | --- | --- |
| UAE Burj Khalifa, Frankfurt Book Fair | original, max 560px desktop frame | Keep vertical landmarks and the complete venue composition; avoid a full-width portrait |
| Jordan, Armenia, Kenya | 4:3 | Preserve rock-carved facade, dome/finial, animal legs; existing Kenya source already clips the animal at the edge |
| Zambia, Zimbabwe | 4:3 | Preserve cliff and waterfall / rainbow |
| Georgia | 4:3 | Keep mountain summit and towers |
| Lesotho, Aachen market | 16:9 | Keep the cone roof and paired entrance figures at the edges |
| Cologne flea market, Düsseldorf Oktoberfest and carnival | 16:9 | Keep the subjects at the left and right edges |
| Cologne East Asian art museum, Art Cologne, Museumsnacht | 16:9 | Keep displayed artworks and visitors in the same frame |
| Essen Motor Show, boot Düsseldorf | 16:9 | Preserve full vehicle/boat silhouettes |
| Turkey | 3:2, 50% 0% | Keep the highest balloon; crop some foreground |
| Egypt | 3:2, 50% 65% | Keep pyramids and foreground road |
| Morocco | 3:2, 50% 100% | Preserve the settlement in the lower third |
| Dresden | original | Full Altmarkt, tower and stalls |
| Munich | original | Preserve the previously approved market composition and existing browser contract |
| Regional cuisine | original (native 2:1, intentional exception) | Keep both plates and the side composition; not a forced panoramic default |
| National warning day | original, max 420px frame | Entire siren and mounting pole; prevent the 66% vertical crop |
| Wild birds, autumn forest | 4:3 | Keep bird tail/feet and forest depth |
| New-year family trips, Europe Christmas cities, NRW winter day trips | 3:2 | Travel composition even under other Living categories |
| Bread, souvenirs, football viewing, certified translation | 3:2 | Preserve bread, multiple subjects, people and paperwork without a tighter crop |

The inventory test reads all published registry routes in both generated languages, checks dimensions/classification, and reports geometry-based crop candidates (>15% of an image dimension). It is not a substitute for checking the composition of each candidate. Source-image composition review includes all 38 tourism articles and 41 event detail articles as of base cca96fe8. Run 47926159292 inventoried 584 bilingual routes and flagged 140 instances (70 Japanese routes). All 70 unique Japanese crop-risk routes have been reviewed against the source image, including the 15 non-event/non-tourism candidates; approved adjustments are recorded above. This is a risk-based review, not a visual inspection of all 292 source photos. The final head must pass CI. Add further source-specific or article metadata exceptions only after inspection.

## QA and release

- `npm run build`, `npm run validate` and standard CI.
- `npx playwright test --config=playwright.config.mjs article-hero-layout.english-edition.mjs`: inventory of published JA/EN routes, representative desktop/tablet/mobile light/dark layouts, metadata overrides, source-image lightbox, and before/after image-decode box reservation.
- Check browser logs for the geometric crop candidate report. The generated source, credit, license and OG metadata must remain unchanged.
- Verify representative production routes and deployment manifest only after successful CI and merge. Do not merge on an incomplete or failing gate.

## Final browser regression fixes
Run 47928351649: 596 passed, 5 failed, 5 skipped. Old desktop/tablet 2:1 test contracts updated to the approved 3:2 and 16:9 rules; Dresden's original-image geometry now measures the inner frame excluding the 1px decorative border and additionally asserts contain. The English Anmeldung mobile page showed 62px document overflow; constrain article grid tracks, allow unbroken text to wrap, and retain a hard horizontal-overflow assertion with diagnostics. Revalidate on latest main. Changes to photo-list images are tracked separately in #708.

Run 47934506654: 606 passed, 1 failed, 5 skipped. The remaining English Anmeldung mobile document overflow fell to 23px. Keep the hard width assertion. Constrain mobile article table wrappers to their own scroll container, keep visually hidden headers in that container (preserve semantics and visible two-column tables), allow long cell content to wrap, and allow narrow audio speed controls to wrap. These are defensive changes for the remaining overflow; actual-page CI must confirm resolution. Additional diagnostics report overflowing descendants, including internal scroll widths.

## Final root-cause fix (2026-12-08)
Combined CI 47943973350: static/shell-budget checks passed, 693 browser tests passed, 11 skipped, 1 failed. Detailed overflow geometry identifies `.letter-tool-cta__button` on English Anmeldung: client width 290px, scroll width 346px because the long English label was forced to `white-space:nowrap` inside a mobile full-width button. Allow normal wrapping and constrain the mobile button width; retain desktop design, text, action URL and all existing no-overflow assertions. Add a direct CTA width/overflow check in the bilingual Anmeldung regression. All 78 dedicated photo-list tests passed in this combined CI; independent #708 CI 47941643601 also succeeded (564 passed, 3 skipped). Do not merge until the new integrated head passes full CI.
