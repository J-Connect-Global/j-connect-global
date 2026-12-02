#!/usr/bin/env python3
"""Render north-up destination maps for country articles using Natural Earth 1:50m data.

Usage: python scripts/generate-country-overview-maps.py countries.geojson lakes.geojson
Download the corresponding ne_50m_admin_0_countries.geojson and ne_50m_lakes.geojson
from https://github.com/nvkelso/natural-earth-vector/tree/master/geojson (public domain).
Destination coordinates represent the named city or a representative point within the region.
"""

import argparse
import json
import math
from pathlib import Path
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parents[1]
# Longitude, latitude. Regional destinations use representative locations, not route endpoints.
GUIDES = {
    'namibia': ('NAM', 'ナミビア', [('エトーシャ国立公園', 16.4, -18.9), ('スワコプムント', 14.526, -22.679), ('ヴィントフック', 17.084, -22.56), ('セスリム', 15.79, -24.48)]),
    'armenia': ('ARM', 'アルメニア', [('セヴァン湖', 45.34, 40.325), ('エレバン', 44.515, 40.182), ('ガルニ', 44.73, 40.112), ('ゲガルド', 44.817, 40.14)]),
    'kenya': ('KEN', 'ケニア', [('ナイバシャ', 36.435, -0.717), ('マサイマラ', 35.17, -1.41), ('ナイロビ', 36.822, -1.292), ('アンボセリ', 37.26, -2.65), ('モンバサ', 39.668, -4.043)]),
    'turkey': ('TUR', 'トルコ', [('イスタンブール', 28.978, 41.009), ('カッパドキア', 34.829, 38.644), ('エフェソス', 27.342, 37.939), ('パムッカレ', 29.12, 37.92)]),
    'egypt': ('EGY', 'エジプト', [('カイロ・ギザ', 31.18, 30.02), ('ルクソール', 32.639, 25.687), ('アスワン', 32.899, 24.088), ('紅海沿岸（ハルガダ）', 33.811, 27.257)]),
    'south-africa': ('ZAF', '南アフリカ', [('ヨハネスブルク', 28.048, -26.205), ('クルーガー国立公園', 31.78, -24.39), ('ケープタウン', 18.424, -33.925), ('ガーデンルート（クニスナ）', 23.047, -34.036)]),
    'tanzania': ('TZA', 'タンザニア', [('セレンゲティ', 34.833, -2.333), ('ンゴロンゴロ', 35.583, -3.2), ('キリマンジャロ', 37.355, -3.067), ('ザンジバル', 39.2, -6.165), ('ダルエスサラーム', 39.208, -6.792)]),
    'morocco': ('MAR', 'モロッコ', [('フェズ', -5.0, 34.033), ('マラケシュ', -7.982, 31.63), ('アイット・ベン・ハドゥ', -7.132, 31.048), ('メルズーガ', -4.013, 31.08)]),
    'uae': ('ARE', 'アラブ首長国連邦', [('ドバイ', 55.271, 25.205), ('アブダビ', 54.377, 24.453), ('アル・アイン', 55.761, 24.191)]),
    'jordan': ('JOR', 'ヨルダン', [('ジェラシュ', 35.899, 32.273), ('アンマン', 35.93, 31.952), ('ペトラ', 35.444, 30.328), ('ワディラム', 35.42, 29.575)]),
    'botswana': ('BWA', 'ボツワナ', [('チョベ・カサネ', 25.15, -17.8), ('オカバンゴ', 22.9, -19.2), ('マウン', 23.42, -19.98), ('ツォディロ', 21.755, -18.765)]),
    'zambia': ('ZMB', 'ザンビア', [('南ルアングワ', 31.8, -13.1), ('ルサカ', 28.283, -15.417), ('ローワー・ザンベジ', 29.5, -15.6), ('リビングストン', 25.854, -17.842)]),
    'zimbabwe': ('ZWE', 'ジンバブエ', [('ビクトリアの滝', 25.856, -17.924), ('マナ・プールズ', 29.4, -15.75), ('ハラレ', 31.05, -17.83), ('グレート・ジンバブエ', 30.934, -20.272)]),
    'lesotho': ('LSO', 'レソト', [('マセル', 27.483, -29.316), ('タバ・ボシウ', 27.669, -29.366), ('カッツェ・ダム', 28.505, -29.339), ('セモンコン', 28.05, -29.833), ('セアラバセベ', 29.12, -29.88)]),
    'iran-culture-guide': ('IRN', 'イラン', [('イスファハン', 51.667, 32.655), ('ヤズド', 54.367, 31.897), ('ペルセポリス', 52.891, 29.935), ('シーラーズ', 52.583, 29.591)]),
    'georgia': ('GEO', 'ジョージア', [('トビリシ', 44.793, 41.716), ('ムツヘタ', 44.72, 41.846), ('クタイシ', 42.697, 42.267), ('ズグディディ', 41.87, 42.508), ('メスティア', 42.729, 43.044), ('バトゥミ', 41.636, 41.651)]),
}

# SVG framing and palette shared by every country map.
WIDTH = 800
LEFT, TOP, MAP_W, MAP_H = 24, 108, 752, 520
SEA = '#dcecf4'
LAND = '#f1eee5'
FOCUS = '#c9dcc2'
BORDER = '#899f8a'
INK = '#17394e'
PIN = '#07598c'
WATER_LABELS = {
    'south-africa': [('大西洋', 15.3, -30.8), ('インド洋', 31.0, -33.7)],
    'namibia': [('大西洋', 11.6, -23.2)],
    'tanzania': [('インド洋', 40.7, -7.3)],
    'turkey': [('黒海', 35.1, 43.1), ('地中海', 30.0, 35.9)],
    'egypt': [('地中海', 28.7, 32.6), ('紅海', 36.0, 24.9)],
    'morocco': [('大西洋', -10.6, 32.5)],
    'uae': [('ペルシャ湾', 53.0, 25.55)],
    'georgia': [('黒海', 40.8, 41.9)],
}


def polygons(feature):
    geometry = feature['geometry']
    if geometry['type'] == 'Polygon':
        return [geometry['coordinates']]
    if geometry['type'] == 'MultiPolygon':
        return geometry['coordinates']
    return []


def bounds(points):
    xs, ys = zip(*points)
    return min(xs), min(ys), max(xs), max(ys)


def ring_area(ring):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:]))) / 2


def intersects(a, b):
    return a[0] <= b[2] and a[2] >= b[0] and a[1] <= b[3] and a[3] >= b[1]


def point_in_ring(x, y, ring):
    inside = False
    for a, b in zip(ring, ring[1:]):
        if (a[1] > y) != (b[1] > y):
            at_x = a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])
            if x < at_x:
                inside = not inside
    return inside


def generate_map(slug, code, name, destinations, countries, lakes):
    feature = next(f for f in countries if f['properties']['ADM0_A3'] == code)
    mainland = max(polygons(feature), key=lambda polygon: ring_area(polygon[0]))
    lon0, lat0, lon1, lat1 = bounds(mainland[0] + [[lon, lat] for _, lon, lat in destinations])
    mid_lon, mid_lat = (lon0 + lon1) / 2, (lat0 + lat1) / 2
    lon_factor = math.cos(math.radians(mid_lat))
    span_x, span_y = (lon1 - lon0) * lon_factor, lat1 - lat0
    scale = min((MAP_W - 110) / span_x, (MAP_H - 110) / span_y)
    cx, cy = LEFT + MAP_W / 2, TOP + MAP_H / 2

    def project(lon, lat):
        return cx + (lon - mid_lon) * lon_factor * scale, cy - (lat - mid_lat) * scale

    extent = (mid_lon - MAP_W / (2 * scale * lon_factor), mid_lat - MAP_H / (2 * scale),
              mid_lon + MAP_W / (2 * scale * lon_factor), mid_lat + MAP_H / (2 * scale))

    def geometry_path(f):
        paths = []
        for polygon in polygons(f):
            if not intersects(bounds(polygon[0]), extent):
                continue
            for ring in polygon:
                pts = [project(lon, lat) for lon, lat in ring]
                paths.append('M' + ' '.join(f'{x:.1f},{y:.1f}' for x, y in pts) + 'Z')
        return ' '.join(paths)

    # Use evenly spaced destination numbers. Dense clusters receive a leader line
    # anchored to the real coordinate, so the exact location is never silently shifted.
    anchors = [project(lon, lat) for _, lon, lat in destinations]
    placed = []
    for i, (x, y) in enumerate(anchors):
        options = [(x, y)]
        for distance in (40, 65, 90, 120, 150):
            for angle in (-90, 0, 90, 180, -45, 45, 135, 225):
                options.append((x + distance * math.cos(math.radians(angle)), y + distance * math.sin(math.radians(angle))))
        for mx, my in options:
            if not (LEFT + 25 <= mx <= LEFT + MAP_W - 25 and TOP + 25 <= my <= TOP + MAP_H - 25):
                continue
            if any(math.hypot(mx - px, my - py) < 46 for px, py in placed):
                continue
            if any(j != i and math.hypot(mx - ax, my - ay) < 28 for j, (ax, ay) in enumerate(anchors)):
                continue
            placed.append((mx, my))
            break
        else:
            raise ValueError(f'Cannot place {slug} destination {i + 1} without collision')

    # A two-column legend keeps labels large enough for small screens.
    legend_rows = math.ceil(len(destinations) / 2)
    height = 666 + legend_rows * 52 + 55
    title = f'{name}の主要観光地'
    desc = f'{name}と周辺国、北を上にした地図。' + '、'.join(f'{i + 1} {label}' for i, (label, _, _) in enumerate(destinations)) + '。地図データ Natural Earth。'
    svg = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{WIDTH}" height="{height}" viewBox="0 0 {WIDTH} {height}" role="img" aria-labelledby="map-title map-desc">',
           f'<title id="map-title">{escape(title)}</title>', f'<desc id="map-desc">{escape(desc)}</desc>',
           f'<rect width="{WIDTH}" height="{height}" rx="20" fill="#fff"/>',
           '<defs><clipPath id="map-window"><rect x="24" y="108" width="752" height="520" rx="12"/></clipPath></defs>',
           '<g font-family="Noto Sans JP, Hiragino Kaku Gothic ProN, Meiryo, sans-serif">',
           f'<text x="28" y="55" font-size="34" font-weight="700" fill="{INK}">{escape(title)}</text>',
           f'<text x="30" y="85" font-size="20" fill="#536a78">主な拠点の位置関係</text>',
           f'<rect x="{LEFT}" y="{TOP}" width="{MAP_W}" height="{MAP_H}" rx="12" fill="{SEA}"/>',
           '<g clip-path="url(#map-window)" stroke-linejoin="round">']
    # Draw visible neighbors beneath the destination country.
    for f in sorted(countries, key=lambda x: x is feature):
        d = geometry_path(f)
        if d:
            focus = f is feature
            marker = ' data-country-outline="true"' if focus else ''
            svg.append(f'<path{marker} d="{d}" fill="{FOCUS if focus else LAND}" stroke="{BORDER if focus else "#b3b8ae"}" stroke-width="{1.8 if focus else 1.2}" fill-rule="evenodd"/>')
    for lake in lakes:
        d = geometry_path(lake)
        if d:
            svg.append(f'<path d="{d}" fill="{SEA}" stroke="#b6cfdc" stroke-width=".8" fill-rule="evenodd"/>')
    # Label surrounding countries. Natural Earth's reference label may be outside
    # the cropped map; in that case, find a readable position in the visible area.
    label_boxes = [(742, 139, 34, 34), (100, 592, 72, 30)]

    def label_fits(x, y, half_width):
        if not (LEFT + half_width + 8 < x < LEFT + MAP_W - half_width - 8 and TOP + 26 < y < TOP + MAP_H - 24):
            return False
        if any(abs(x - mx) < half_width + 24 and abs(y - my) < 32 for mx, my in placed + anchors):
            return False
        return not any(abs(x - lx) < half_width + lw + 10 and abs(y - ly) < 15 + lh for lx, ly, lw, lh in label_boxes)

    for f in countries:
        p = f['properties']
        if f is feature or p['LABEL_X'] is None or p['LABEL_Y'] is None:
            continue
        visible = [polygon for polygon in polygons(f) if intersects(bounds(polygon[0]), extent)]
        if not visible:
            continue
        label = p.get('NAME_JA') or p.get('NAME')
        half_width = 10 * len(label)
        origin = project(p['LABEL_X'], p['LABEL_Y'])
        x, y = origin
        if not label_fits(x, y, half_width):
            # Keep the entire fallback label comfortably inside the visible polygon.
            candidates = []
            for x1 in range(LEFT + 40, LEFT + MAP_W - 40, 35):
                for y1 in range(TOP + 28, TOP + MAP_H - 28, 35):
                    if not label_fits(x1, y1, half_width):
                        continue
                    lon = mid_lon + (x1 - cx) / (lon_factor * scale)
                    lat = mid_lat - (y1 - cy) / scale
                    gap = half_width / (lon_factor * scale)
                    if any(all(point_in_ring(lon + offset, lat, polygon[0]) for offset in (-gap, 0, gap)) for polygon in visible):
                        candidates.append((x1, y1))
            if not candidates:
                continue
            x, y = min(candidates, key=lambda point: math.hypot(point[0] - origin[0], point[1] - origin[1]))
        label_boxes.append((x, y, half_width, 15))
        svg.append(f'<text x="{x:.1f}" y="{y:.1f}" text-anchor="middle" font-size="19" font-weight="500" fill="#66766e" paint-order="stroke" stroke="{LAND}" stroke-width="4">{escape(label)}</text>')
    for label, lon, lat in WATER_LABELS.get(slug, []):
        x, y = project(lon, lat)
        if label_fits(x, y, 10 * len(label)):
            svg.append(f'<text x="{x:.1f}" y="{y:.1f}" text-anchor="middle" fill="#527d94" font-size="21" font-style="italic">{escape(label)}</text>')
    # Draw connector lines first, then all numbers above them.
    for (x, y), (mx, my) in zip(anchors, placed):
        if (x, y) != (mx, my):
            svg.append(f'<path d="M{x:.1f},{y:.1f} L{mx:.1f},{my:.1f}" stroke="{PIN}" stroke-width="2.5" fill="none"/><circle cx="{x:.1f}" cy="{y:.1f}" r="5" fill="{PIN}" stroke="#fff" stroke-width="1.5"/>')
    for i, (x, y) in enumerate(placed, 1):
        svg.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="20" fill="{PIN}" stroke="#fff" stroke-width="3"/><text x="{x:.1f}" y="{y + 8:.1f}" font-size="24" font-weight="700" text-anchor="middle" fill="#fff">{i}</text>')
    svg.append('</g>')
    # Orientation and local scale. Latitude uses approximately 111 km per degree.
    svg += [f'<rect x="{LEFT}" y="{TOP}" width="{MAP_W}" height="{MAP_H}" rx="12" fill="none" stroke="#b7c8ce" stroke-width="1.5"/>',
            '<g transform="translate(742 139)"><circle r="24" fill="#fff" stroke="#c8d6db"/><path d="M0 -15 L-7 6 L0 2 L7 6 Z" fill="#17394e"/><text x="0" y="19" font-size="14" font-weight="700" fill="#17394e" text-anchor="middle">N</text></g>']
    km_options = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000]
    km = min(km_options, key=lambda k: abs(k * scale / 111 - 104))
    line = km * scale / 111
    svg += [f'<g transform="translate(45 582)"><rect x="-9" y="-11" width="{max(90, line + 19):.1f}" height="40" rx="6" fill="#fff" fill-opacity=".92"/><path d="M0 5H{line:.1f} M0 0V10 M{line:.1f} 0V10" stroke="{INK}" stroke-width="2.5"/><text x="{line / 2:.1f}" y="25" font-size="16" text-anchor="middle" fill="{INK}">約{km} km</text></g>',
            f'<rect x="32" y="646" width="19" height="19" rx="3" fill="{FOCUS}" stroke="{BORDER}"/><text x="60" y="662" fill="{INK}" font-size="20">{escape(name)}</text>']
    for i, (label, _, _) in enumerate(destinations):
        x = 33 + 380 * (i % 2)
        y = 699 + 52 * (i // 2)
        # Long Japanese names retain a legible font while fitting their own column.
        font_size = 23 if len(label) <= 13 else 21
        svg.append(f'<circle cx="{x + 15}" cy="{y}" r="16" fill="{PIN}"/><text x="{x + 15}" y="{y + 7}" font-size="20" font-weight="700" text-anchor="middle" fill="#fff">{i + 1}</text><text x="{x + 42}" y="{y + 7}" font-size="{font_size}" fill="{INK}" font-weight="600">{escape(label)}</text>')
    svg += [f'<path d="M28 {height - 43}H772" stroke="#d5dfe2"/>',
            f'<text x="30" y="{height - 16}" font-size="17" fill="#637985">地図データ：Natural Earth（概略）</text>',
            f'<text x="769" y="{height - 16}" text-anchor="end" font-size="17" fill="#637985">J-Connect</text>', '</g>', '</svg>']
    target = ROOT / 'assets/images/living' / f'{slug}-route-overview.svg'
    target.write_text('\n'.join(svg) + '\n', encoding='utf-8')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('countries', type=Path)
    parser.add_argument('lakes', type=Path)
    args = parser.parse_args()
    countries = json.loads(args.countries.read_text(encoding='utf-8'))['features']
    lakes = json.loads(args.lakes.read_text(encoding='utf-8'))['features']
    for slug, (code, name, destinations) in GUIDES.items():
        generate_map(slug, code, name, destinations, countries, lakes)


if __name__ == '__main__':
    main()
