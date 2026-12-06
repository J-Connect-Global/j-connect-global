# Stuttgart E031 — 3D winter illustrated map (2026-12-06)

STATE: WORKING — artwork composed and visually reviewed; final exact-head CI and six-viewport browser review pending.

- Isolated Batch 2 map-only change from main 36882939d0659f0ec1d5c995ff8b6efeb382e95c. The released Frankfurt/Dresden, Cologne, Düsseldorf, Aachen and Berlin maps are unchanged. No unrelated editorial changes, dates, SEO, photos or URL changes.
- Original AI-generated Stuttgart winter-night scene, with deterministic Japanese/English overlay, matching the first-batch title, colour and marker treatment. Both languages use the same scene and pin tip coordinates: ① (540,839), ② (484,519), ③ (804,294), ④ (1068,594), in 1440 × 960 illustration pixel coordinates (not a geographic projection).
- Verified against audited Stuttgart venue coordinates and original coordinate map: Schlossplatz ③ is north, Schillerplatz ② southwest, Marktplatz ① farther south, Karlsplatz ④ east of ②. No river in this central scene. Neues Schloss, Altes Schloss, Stiftskirche and town hall are stylised landmarks, not measured building models. Buildings, weather, lighting and decorative stalls are illustrative. Exact Google Maps links, all original georeferenced maps and OSM snapshots/verification remain unchanged.
- JA: /assets/images/events/stuttgart-christmas-market-3d-winter-ja-20261206.webp, 1440 × 960, 703014 bytes, SHA-256 8de987a927d9871d83f7da4d9ec69be0a6781b65bb90f7f4d7535f797c4bff95.
- EN: /assets/images/events/stuttgart-christmas-market-3d-winter-en-20261206.webp, 1440 × 960, 714346 bytes, SHA-256 c4920094bc59685a1cafc1c7e140b3df17e6c972dad397ccc27b7f7f7e826d81.
- Both versions inspected at full size; no overlaps or omitted labels; explicit AI illustration/approximate geography disclosure. Initial English footer overlap corrected before committing.
- Pending: standard build, generated-file parity, deterministic validation, CI Playwright, six viewport map and lightbox screenshot inspection, latest-main check, merge and live verification. Hamburg and Nuremberg require acceptable independent artwork before full Batch 2 completion.
