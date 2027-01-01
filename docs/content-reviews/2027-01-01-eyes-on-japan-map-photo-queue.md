# E045 Düsseldorf Eyes on Japan 2027 — map / photograph handoff (2027-01-01)

This review records the venue map and a separate photograph acquisition queue. The original photograph refresh PR #1835 is unaffected. No new external photo bytes have been acquired. Publication is subject to final CI and live verification.

## Map

Original geographic orientation diagram, JA + EN, 560 × 818. Geographic marker order/placement based on approximate venue property points. River geometry intentionally schematic; no routes, road lines, distance claims, public-transit claims, precise entrances or scale. Four markers and four address rows. Previewed both languages at 343 px wide with Inkscape SVG rasterization and visually checked label fit/readability. EN SVG additionally generated with the existing repo's actual English translation module in an isolated minimal fixture (passed catalogue/translation checks). Full site build/CI is required before merge.

| Local file | Intended repository path |
|---|---|
| `duesseldorf-eyes-on-japan-2027-venues-map-ja.svg` | `assets/images/events/duesseldorf-eyes-on-japan-2027-venues-map.svg` |
| `illustration-labels-20270101045.json` | `content/english-ui/illustration-labels-20270101045.json` |
| `duesseldorf-eyes-on-japan-2027-venues-map-en.svg` | `assets/images/en/events/duesseldorf-eyes-on-japan-2027-venues-map.svg` (generated, not authoritative) |
| `map-ja-mobile.png`, `map-en-mobile.png` | review only |
| `make_map.py` | local design generator, not required in repo |

In `content/events/duesseldorf-eyes-on-japan-2027.md`, insert the illustration after the existing paragraph beginning “Black Boxは旧市街の映画博物館内…”, in the section “会場とアクセス”; retain the existing Stadtmuseum photo and paragraph.

```markdown
![日本映画祭の4会場の位置関係](/assets/images/events/duesseldorf-eyes-on-japan-2027-venues-map.svg "ライン川を挟んだ4会場の位置関係（略図・縮尺なし）。経路は当日の交通案内で確認してください。")
```

Add exactly the following keys (merge into the existing JSON, not replace) to `content/english/events/duesseldorf-eyes-on-japan-2027.json`:
```json
{
  "日本映画祭の4会場の位置関係": "Relative locations of the four Japanese Film Festival venues",
  "ライン川を挟んだ4会場の位置関係（略図・縮尺なし）。経路は当日の交通案内で確認してください。": "Orientation diagram of the four venues on both sides of the Rhine (not to scale). Check current transport information for travel routes."
}
```

Run `npm run build` then `npm run validate` and standard CI/production parity/browser QA for rendered JA and EN pages. The existing `scripts/english-illustrations.mjs` auto-discovers the new illustration-labels catalogue, generates the EN SVG, and changes the English HTML src to /assets/images/en/events/.. automatically. Check new caption exact key segmentation if validation requests it. The generated article pages are checked for exact parity in the standard CI.

### Venue address / location evidence (not entrance coordinates)

| # | Venue/address | Approximate property position used | Primary address evidence | Geographic evidence |
|---|---|---|---|---|
| 1 | Black Box, Filmmuseum, Schulstraße 4, 40213 Düsseldorf | 51.224108, 6.770719 | https://www.duesseldorf.de/int/filmmuseum/english-information | https://commons.wikimedia.org/wiki/Category:Filmmuseum_D%C3%BCsseldorf |
| 2 | Stadtmuseum, Ibach-Saal, Berger Allee 2, 40213 Düsseldorf | 51.222100, 6.769481 | https://www.duesseldorf.de/stadtmuseum/service | https://commons.wikimedia.org/wiki/Category:Stadtmuseum_D%C3%BCsseldorf |
| 3 | Haus der Universität, Schadowplatz 14, 40212 Düsseldorf | 51.226360, 6.781120 | https://www.hdu.hhu.de/kontakt | https://mapcarta.com/W142783059 ; https://gfds.de/locations/haus-der-universitaet-schadowplatz-14-40212-duesseldorf/ (nearby alternate point agrees) |
| 4 | EKŌ-Haus, EKŌ-Saal, Brüggener Weg 6, 40547 Düsseldorf | 51.239255, 6.745444 | https://eko-haus.de/ueber-uns/besucherinfo/ ; https://eko-haus.de/eventmanager/2027-01-19_film-nitaboh/ | https://commons.wikimedia.org/wiki/Category:EK%C5%8C-Haus |

Event official: https://www.dus.emb-japan.go.jp/itpr_ja/eyesonjapan.html . Rhine orientation cross-check: city map https://www.duesseldorf.de/fileadmin/Amt13/nrwtag/NRWTag_Gesamtkarte.pdf#page=2 ; bridge point https://commons.wikimedia.org/wiki/Category:Oberkasseler_Br%C3%BCcke. All geography here is a high-level orientation, not a tracing of third-party artwork.

## Real-photo rights & integration queue

Current article's registered real photos (existing photo credits at `docs/content-reviews/2026-12-12-eyes-on-japan-photo-credits.json`):
- Cover: Frank Vincentz; 2012-10-21; CC BY-SA 3.0; https://commons.wikimedia.org/wiki/File:D%C3%BCsseldorf_-_Schulstra%C3%9Fe_-_Filmmuseum_03_ies.jpg . Repo `assets/img/events/duesseldorf-eyes-on-japan-2027.webp` (1200×675; connector read verified local WebP blob e579beb7333fbcd98187c8821a4b405a699ea188). Existing derivatives `-480w.webp`, `-768w.webp`, `-og.jpg`.
- Body: RalfHuels; 2010-05-14; CC BY-SA 3.0; https://commons.wikimedia.org/wiki/File:Stadtmuseum_D%C3%BCsseldorf_Eingang.jpg . Repo `assets/images/events/duesseldorf-eyes-on-japan-2027-stadtmuseum.webp` (1200×802; connector read verified local WebP blob 4b95a82ce2941904b81af6b8f29cc5627293d862). This counts towards the 8-photo venue gallery below and must not be needlessly duplicated.

Eight gallery photo candidates excluding existing cover (2 per venue, one currently in the repository). Each listed source page was checked for date, author and open reuse licence by web search. The 7 new images are rights-qualified candidates, NOT downloaded, NOT visually reviewed and NOT yet ready for publishing. Download originals through a permitted route, visually validate subject/composition, record exact byte hash and dimensions, convert at sensible widths; include direct page links and licence URLs and note transformations. Do not fetch via unauthorized external network. Earlier photo review mentions originals acquired through read-only public Actions run 48922661545; the parent can consider that known workflow if available and authorized, without extra costs. No actions run in this work.

| # | Suggested file name (under assets/images/events/, unless already present) | Content/caption (date) | Photographer | Licence | Source |
|---|---|---|---|---|---|
| 1 | duesseldorf-eyes-on-japan-2027-filmmuseum-hafen.webp | 旧港側から見た映画博物館 / Film Museum seen from the old harbour (2012-10-21) | Frank Vincentz | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:D%C3%BCsseldorf_-_Alter_Hafen%2BFilmmuseum_01_ies.jpg |
| 2 | duesseldorf-eyes-on-japan-2027-filmmuseum-street.webp | Schulstraßeの映画博物館外観、別角度 / Film Museum exterior on Schulstraße (2012-10-21, visually check distinct from existing cover) | Frank Vincentz | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:D%C3%BCsseldorf_-_Schulstra%C3%9Fe_-_Filmmuseum_01_ies.jpg |
| 3 | duesseldorf-eyes-on-japan-2027-stadtmuseum.webp (existing) | 市立博物館入口 / Stadtmuseum entrance (2010-05-14) | RalfHuels | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:Stadtmuseum_D%C3%BCsseldorf_Eingang.jpg |
| 4 | duesseldorf-eyes-on-japan-2027-stadtmuseum-park.webp | 公園側からの市立博物館 / Stadtmuseum from Speepark (2021-06-18) | Velopilger | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:2021-06-18-Stadtmuseum-D%C3%BCsseldorf-photo1.jpg |
| 5 | duesseldorf-eyes-on-japan-2027-university-building.webp | 現在のHaus der Universitätが入るSchadowplatz 14の建物、開館前の外観 / Building at Schadowplatz 14 before the university venue opened (2011-04-30); don't imply present-day entrance appearance | Jörg Wiegels | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:Gebaeude_Schadowplatz_14_in_Duesseldorf-Stadtmitte,_von_Westen.jpg |
| 6 | duesseldorf-eyes-on-japan-2027-university-gable.webp | Haus der Universitätの建物の破風 / Gable of Haus der Universität (2018-06-05) | Jula2812 | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Giebel_Haus_der_Uniersit%C3%A4t,_Schadowplatz_14,_D%C3%BCsseldorf-Stadtmitte.jpg |
| 7 | duesseldorf-eyes-on-japan-2027-eko-exterior.webp | Brüggener WegのEKŌ-Haus外観 / EKŌ-Haus exterior (2014-07-15) | Frank Vincentz | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:D%C3%BCsseldorf_-_Br%C3%BCggener_Weg_-_EKO-Haus_01_ies.jpg |
| 8 | duesseldorf-eyes-on-japan-2027-eko-exterior-alt.webp | EKŌ-Haus外観の別角度 / Another exterior view of EKŌ-Haus (2014-07-15) | Frank Vincentz | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:D%C3%BCsseldorf_-_Br%C3%BCggener_Weg_-_EKO-Haus_03_ies.jpg |

Licence URLs:
- https://creativecommons.org/licenses/by-sa/3.0/
- https://creativecommons.org/licenses/by-sa/4.0/

Photo section heading and intro:
- 写真で見る4会場 / The four venues in photographs
- 以下は各会場と建物の過去の実写写真です。2027年の映画祭当日の写真ではなく、現在の外観・入口・上映室の状態を保証するものではありません。 / These are archival photographs of the venues and buildings, not photographs of the 2027 festival. They do not guarantee the current appearance, entrance arrangements or screening-room conditions.

Use each photograph's date and individual credit on the same caption/figure, linked source and licence. Maintain CC BY-SA for adapted files and record resizing / file-format conversion. Archive gallery metadata in the existing E045 credit-record schema. No event stills, film posters, venue interiors not verified, generic stock, or AI venue imagery. Avoid duplicating frames visually (reject and find replacements if needed). The 2011 university building shot depicts pre-reopening exterior; do not present as current university entrance. The two EKŌ-Haus shots depict the site, not the EKŌ-Saal.

## Important factual discrepancy: Black Box ticket start time

Official Consulate event webpage and Film Museum/Black Box event listing currently say **11:00** ticket distribution; official programme PDF states **12:00**. A number of article paragraphs, table, generated ticket illustration, caption, and EN catalogue currently state 11:00, so address source conflict consistently; do not silently replace all with 12:00 or assume 11:00 confirmed. The morning sessions in the programme at 11:30 also make 12:00 problematic. Caveat incorporated directly after the main ticket-distribution paragraph:
- 総領事館の公式Web案内とBlack Boxの会場案内は当日11:00からの券配布、公式プログラムPDFは12:00と記載が異なります。特に午前の上映は出発前に窓口へ確認してください。
- The Consulate’s event webpage and Black Box venue listing say tickets are distributed from 11:00 on the screening day; the official programme PDF says 12:00. Confirm with the box office before leaving, particularly for morning screenings.

Sources:
- https://www.dus.emb-japan.go.jp/itpr_ja/eyesonjapan.html
- https://www.dus.emb-japan.go.jp/files/101129902.pdf
- https://filmmuseum-duesseldorf.de/black-box-kino/kinoprogramm/kinoprogramm/eyes-on-japan-20-japanische-filmtage-duesseldorf/eyes-on-japan-20-japanische-filmtage-duesseldorf

No timing details appear in the new venue-map SVG.
