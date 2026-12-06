# Christmas market maps — reproducible geographic composition

## Source of truth

- `venues.json` contains the checked venue coordinates, original place names, public source links, display labels and building illustration anchors. Numbered venue points are always computed from these coordinates. Secondary locations retain the parent market number.
- `geometry/*.osm.json.gz` contains the exact OpenStreetMap geometry used for each city. The compressed snapshots are lossless, deterministic gzip files. Each snapshot records its source API URLs, retrieval time, query where applicable, license and derived geometry hash.
- `sprites.json` identifies the original AI illustration atlas, exact crop and bottom-center anchor. `original_cell` records the supplied atlas cell; normalized crops exclude isolated neighboring artwork. The dedicated Dresden Frauenkirche illustration replaces its first atlas version.
- `verification/*.verification.json` binds each final image to its SHA-256, byte size and dimensions. It records the map projection, geographic bounds, venue pixel positions, label boxes and actual font measurements.

## Three layers

1. **Geography:** north-up EPSG:3857 with the same scale on both axes. Road paths, water outlines, parks and building ground footprints come from OSM. Incomplete polygons are never closed with invented edges. Complete relation geometry is fetched when a bbox response omits polygon members.
2. **Illustrations:** recognizable landmark illustrations are anchored at checked building coordinates. Snow, trees, market huts, lighting and restrained building height effects are decorative. These do not redefine road geometry or the coordinates of numbered markers. Landmark illustration sizes and the decorative building heights are symbolic.
3. **Labels:** numbered pins are projected directly from the venue coordinates. Labels may move to avoid collisions; their leader lines point back to the fixed pins. Japanese and English maps share the same base geography. German place names remain available in both versions.

Optional `title_lines_ja` / `title_lines_en` arrays specify readable line breaks for an individual label; the renderer and map contract require them to reproduce the complete display name without omitted text, and they never change a geographic coordinate.

Berlin uses a city-wide overview of main roads, water and parks, with selected building footprints around the five mapped venues. This is deliberate at the larger city scale; minor roads are consistently omitted from the overview. The complete base geometry is included in its compressed snapshot.

Munich explicitly uses `rendering.min_extrusion_area_px: 12`: smaller buildings retain their exact ground footprints as flat shapes, avoiding subpixel decorative walls. Closely spaced venue markers keep their exact positions and use smaller numbered discs, with radius, stroke and font size recorded in verification. Their label cards retain the full-size numbers.

Cologne uses `rendering.viewport_bounds` to crop its taller fetched extent to the map frame’s aspect ratio. The display bounds remain fully inside the original geographic snapshot, retain all venue and landmark coordinates, and preserve the uniform scale. Verification records both the displayed and original source bounds.

Düsseldorf numbers seven article stops: **1 is the Burgplatz Wheel of Vision**, and **2–7 are the organiser’s six market themes** (Roncalli, Altstadt, Märchen, Kö-Bogen, Schadow and The Winter Village). Each stop declares `kind: attraction` or `kind: market`; `numbering.official_market_count` remains six. Repeated market numbers identify separate parts of the same theme. Stable source IDs and all checked coordinates are retained when display numbers change. Cologne retains the approved numbering 1–8, with HEAVENUE as a supplementary ninth table entry. Neuss’s Freithof event ended on 29 November and is explicitly marked as ended.

Düsseldorf retains Corneliusplatz **Kö on Ice** and **Girardetbrücke** as unnumbered blue supplemental labels. The numbered Wheel of Vision and unnumbered rink use attraction coordinates published by Visit Düsseldorf, independently checked inside the named OSM square polygons. The bridge anchor is the length-weighted midpoint of the actual `bridge=yes` segment in the committed OSM snapshot. Existing Ferris wheel and rink artwork is reused at these anchors. The numbered wheel’s provenance is stored in `venues`, while `supplemental_places` retains the rink and bridge. Verification records projected coordinates, label boxes and font measurements. Bounds, scale and geographic anchors do not move. The map contract checks seven numbered stops, exactly six market themes, both unnumbered sights and non-overlapping labels and marker discs.

`image-localizations.json` explicitly maps each Japanese raster URL to its English counterpart.

Since 6 December 2026, the Cologne and Düsseldorf articles display their approved 3D illustrations, selected by `article_display_image` in `venues.json`. Cologne restores its original artwork; Düsseldorf uses the approved artwork with its seven-stop numbering. Both language editions use each city's Japanese/German-labelled image with translated alternative text and a short caption explaining its approximate geography and linking readers to accurate directions. The original geographic data, all 22 coordinate-map images and their verification records remain stored and fully validated; changing an article selection does not replace them. Düsseldorf’s two coordinate maps are regenerated with the same seven-stop numbering and explicit six-market legend, while preserving the original OSM geometry. Illustration checks verify the selected filename, dimensions, byte size, hash and disclosure independently from the geographic map checks. The Ferris wheel and ice rink remain attractions distinct from the organiser’s six market themes.

## Regenerate the published images

Generation requires Node.js, `sharp`, `@napi-rs/canvas` and the Noto Sans / Noto Serif CJK JP fonts. They are provided by the editing runtime; no production site dependency or paid service is added. Normal site builds consume the committed WebP images and never regenerate or purchase illustrations.

Run from the repository root:

```powershell
node scripts/christmas-map-renderer.mjs --venues content/christmas-maps/venues.json --sprites content/christmas-maps/sprites.json --languages ja,en --out assets/images/events/christmas-maps-2026 --source-out ../research/final-map-rendered --verification-out content/christmas-maps/verification
```

Use `--cities duesseldorf,aachen` to render a subset. Generated native SVG working files stay outside the repository. The renderer accepts the versioned `.osm.json.gz` snapshots directly; an uncompressed working copy is optional. Only `geometry/*.osm.json` working copies and the old `rendered/` previews are ignored by Git.

For a subset, pass `--manifest-out <temporary-path>` and merge only the regenerated city/language entries into the full verification manifest; otherwise the renderer writes a manifest containing just that subset.

The renderer enforces a 1440 × 1100 canvas, a maximum final WebP size of 750,000 bytes, non-overlapping label boxes within the map frame and line widths verified with Skia font metrics. No text is discarded to make a label fit. The asset SHA in the verification file is written only after final encoding.

## Refresh geographic data

Updating geography is a separate editorial operation. The renderer does not access the network. The optional fetcher reads public OSM APIs and records provenance; its raw cache belongs outside the repository. Respect API rate limits and do not replace failed or incomplete data with an invented map. A changed venue coordinate requires geographic review and a new image/verification pair.

```powershell
python scripts/christmas-map-fetch.py --venues content/christmas-maps/venues.json --cache ../research/maps/raw --out content/christmas-maps/geometry --workers 2
```

`christmas-map-reprocess.py` can rebuild derived geometry from cached API responses and supplementary checked local extracts. `christmas-map-normalize-sprites.mjs` deterministically reproduces the stored dominant-artwork crop adjustments. Neither step is needed to reproduce the current published maps from their committed snapshots and crop metadata.

## Attribution

Every exported coordinate map visibly credits **© OpenStreetMap contributors (ODbL)** and identifies the AI illustration layer. OSM license: <https://www.openstreetmap.org/copyright>. The derived geographic snapshots in this directory are distributed under the Open Database License 1.0. The attribution applies to the geographic data; the AI illustration assets are original J-Connect artwork. Official event source links and precise coordinate evidence remain in `venues.json` and the article sources. The separately approved scenic illustrations are not coordinate-map exports and disclose their approximate positions in their article captions.
