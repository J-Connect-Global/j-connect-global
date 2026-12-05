#!/usr/bin/env python3
"""Cache exact OSM geometry for the Christmas map renderer (no inferred roads).

Public, read-only API requests. Raw snapshots stay outside the repository; the
small derived geometry is committed together with ODbL attribution/provenance.
"""
import argparse
import concurrent.futures
import datetime
import gzip
import hashlib
import json
import math
from pathlib import Path
import time
import urllib.error
import urllib.parse
import urllib.request

R = 6378137.0
MAP_RATIO = 1380 / 835
USER_AGENT = 'J-Connect-Global Christmas map editorial/1.0 (contact@j-connect-global.com)'
API = 'https://api.openstreetmap.org/api/0.6/map'
OVERPASS = 'https://lz4.overpass-api.de/api/interpreter'
KEEP_TAGS = {'name', 'name:de', 'name:en', 'name:ja', 'highway', 'waterway', 'water', 'natural', 'landuse',
             'leisure', 'building', 'building:levels', 'height', 'roof:shape', 'roof:colour',
             'railway', 'bridge', 'tunnel', 'width', 'type', 'amenity', 'historic', 'tourism',
             'addr:street', 'addr:housenumber', 'place', 'wikidata'}
KEEP_TAGS.update({'area', 'area:highway', 'surface'})

def project(lon, lat):
    return R * math.radians(lon), R * math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))

def unproject(x, y):
    return math.degrees(x / R), math.degrees(2 * math.atan(math.exp(y / R)) - math.pi / 2)

def point(p):
    return float(p.get('lon', p.get('longitude'))), float(p.get('lat', p.get('latitude')))

def bounds_for_city(city):
    if city.get('map_bounds'):
        return city['map_bounds']
    points = []
    for v in city.get('venues', []) + city.get('landmarks', []):
        try:
            points.append(project(*point(v)))
            points.extend(project(*point(a)) for a in v.get('secondary_anchors', []))
        except (ValueError, TypeError):
            pass
    if not points:
        raise ValueError('No coordinates for ' + city.get('city', city.get('id', '?')))
    xs, ys = zip(*points)
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    center_lat = unproject(cx, cy)[1]
    cos = math.cos(math.radians(center_lat))
    # Equal Mercator x/y scale. Padding accommodates titles without moving pins.
    width = max((max(xs) - min(xs)) * 1.65, 900 / cos)
    height = max((max(ys) - min(ys)) * 1.65, 545 / cos)
    width = max(width, height * MAP_RATIO)
    height = width / MAP_RATIO
    west, south = unproject(cx - width / 2, cy - height / 2)
    east, north = unproject(cx + width / 2, cy + height / 2)
    return {'west': round(west, 7), 'south': round(south, 7), 'east': round(east, 7), 'north': round(north, 7)}

def request_json(url, body=None, timeout=100):
    headers = {'User-Agent': USER_AGENT, 'Accept': 'application/json', 'Accept-Encoding': 'gzip'}
    if body is not None:
        headers['Content-Type'] = 'application/x-www-form-urlencoded'
    req = urllib.request.Request(url, data=body, headers=headers)
    with urllib.request.urlopen(req, timeout=timeout) as response:
        data = response.read()
        if response.headers.get('Content-Encoding') == 'gzip':
            data = gzip.decompress(data)
    parsed = json.loads(data)
    if not isinstance(parsed.get('elements'), list):
        raise ValueError('OSM response has no element array')
    if parsed.get('remark'):
        raise ValueError(parsed['remark'])
    return data, parsed

def osm_bbox(bbox, cache_dir):
    query = ','.join(str(bbox[k]) for k in ('west', 'south', 'east', 'north'))
    url = API + '?bbox=' + query
    key = hashlib.sha256(url.encode()).hexdigest()[:16]
    cached = cache_dir / ('api-' + key + '.json.gz')
    if cached.exists():
        raw = gzip.decompress(cached.read_bytes())
        return json.loads(raw), url
    raw, data = request_json(url, timeout=90)
    cached.write_bytes(gzip.compress(raw, 6))
    return data, url

def query_overpass(bbox, cache_dir):
    b = ','.join(str(bbox[k]) for k in ('south', 'west', 'north', 'east'))
    q = ('[out:json][timeout:85][maxsize:268435456];('
         f'way["highway"]({b});way["building"]({b});relation["building"]({b});'
         f'way["natural"="water"]({b});relation["natural"="water"]({b});'
         f'way["waterway"~"^(river|canal|stream)$"]({b});'
         f'way["leisure"="park"]({b});relation["leisure"="park"]({b});'
         f'way["natural"="wood"]({b});'
         f'way["landuse"~"^(grass|forest|recreation_ground)$"]({b});'
         f'way["railway"~"^(rail|tram)$"]({b});'
         f'node["place"="square"]({b});node["historic"]({b});'
         f'way["place"="square"]({b});relation["place"="square"]({b});'
         f'way["area:highway"]({b});relation["area:highway"]({b});'
         ');out geom;')
    key = hashlib.sha256(q.encode()).hexdigest()[:16]
    cached = cache_dir / ('overpass-' + key + '.json.gz')
    if cached.exists():
        return json.loads(gzip.decompress(cached.read_bytes())), OVERPASS, q
    raw, data = request_json(OVERPASS, urllib.parse.urlencode({'data': q}).encode(), timeout=115)
    cached.write_bytes(gzip.compress(raw, 6))
    return data, OVERPASS, q

def subdivide(b):
    x, y = (b['west'] + b['east']) / 2, (b['south'] + b['north']) / 2
    return [dict(west=w, south=s, east=e, north=n) for w, e in [(b['west'], x), (x, b['east'])]
            for s, n in [(b['south'], y), (y, b['north'])]]

def fetch_tiled(bbox, cache_dir, depth=0):
    try:
        data, url = osm_bbox(bbox, cache_dir)
        return data['elements'], [url]
    except (urllib.error.HTTPError, TimeoutError, ValueError) as error:
        if isinstance(error, urllib.error.HTTPError) and error.code == 429:
            raise RuntimeError('OSM rate limit: stop requests and honor Retry-After before resuming') from error
        if depth >= 4:
            raise RuntimeError(f'OSM bbox failed at depth {depth}: {error}') from error
        elements, urls = [], []
        for tile in subdivide(bbox):
            time.sleep(.25)
            e, u = fetch_tiled(tile, cache_dir, depth + 1)
            elements.extend(e)
            urls.extend(u)
        return elements, urls

def feature_kind(tags):
    if tags.get('building') and tags.get('building') != 'no':
        return 'building'
    if tags.get('natural') == 'water' or tags.get('waterway') == 'riverbank':
        return 'water'
    if tags.get('leisure') == 'park' or tags.get('natural') == 'wood' or tags.get('landuse') in {'grass','forest','recreation_ground'}:
        return 'park'
    if tags.get('place') == 'square' or tags.get('area:highway') or (tags.get('highway') == 'pedestrian' and tags.get('area') == 'yes'):
        return 'plaza'
    if tags.get('highway'):
        return 'road'
    if tags.get('waterway') in {'river','canal','stream'}:
        return 'waterline'
    if tags.get('railway') in {'rail','tram'}:
        return 'rail'
    return None

def stitch(segments):
    """Join actual connected way segments. Never invent polygon closing edges."""
    pending = [list(s) for s in segments if len(s) > 1]
    rings, unfinished = [], []
    while pending:
        ring = pending.pop(0)
        while ring[0] != ring[-1]:
            found = False
            for i, seg in enumerate(pending):
                if ring[-1] == seg[0]: ring += seg[1:]
                elif ring[-1] == seg[-1]: ring += list(reversed(seg[:-1]))
                elif ring[0] == seg[-1]: ring = seg[:-1] + ring
                elif ring[0] == seg[0]: ring = list(reversed(seg[1:])) + ring
                else: continue
                pending.pop(i)
                found = True
                break
            if not found: break
        (rings if ring[0] == ring[-1] else unfinished).append(ring)
    return rings, unfinished

def clean_geometry(elements, bbox):
    indexed = {(e['type'], e['id']): e for e in elements}
    nodes = {e['id']: [round(e['lon'], 7), round(e['lat'], 7)] for e in indexed.values() if e['type'] == 'node'}
    def coords(e):
        if e.get('geometry'):
            return [[round(p['lon'],7), round(p['lat'],7)] for p in e['geometry'] if p is not None]
        return [nodes[n] for n in e.get('nodes',[]) if n in nodes]
    features, poi, missing = [], [], []
    relation_way_ids = set()
    for e in indexed.values():
        t = e.get('tags', {})
        k = feature_kind(t)
        if e['type'] == 'relation' and k in {'water','park','building','plaza'} and t.get('type') == 'multipolygon':
            outer, inner = [], []
            for member in e.get('members', []):
                if member.get('type') != 'way': continue
                geometry = coords(member) or coords(indexed.get(('way',member['ref']), {}))
                if not geometry:
                    missing.append({'relation':e['id'],'way':member['ref'],'kind':k})
                    continue
                (inner if member.get('role') == 'inner' else outer).append(geometry)
                relation_way_ids.add(member['ref'])
            rings, gaps = stitch(outer)
            holes, holes_gaps = stitch(inner)
            if rings:
                features.append({'id':'r'+str(e['id']),'kind':k,'tags':{a:b for a,b in t.items() if a in KEEP_TAGS},'rings':rings+holes})
            if gaps or holes_gaps:
                missing.append({'relation':e['id'],'kind':k,'unclosed_segments':len(gaps)+len(holes_gaps)})
    for e in indexed.values():
        t = e.get('tags',{})
        if e['type'] == 'node' and t.get('name') and (t.get('historic') or t.get('place') == 'square' or t.get('tourism') or t.get('amenity') in {'place_of_worship','townhall'}):
            poi.append({'id':'n'+str(e['id']),'coordinates':nodes[e['id']],'tags':{a:b for a,b in t.items() if a in KEEP_TAGS}})
        if e['type'] != 'way': continue
        kind = feature_kind(t)
        if not kind: continue
        geometry = coords(e)
        if len(geometry) < 2: continue
        closed = geometry[0] == geometry[-1]
        if kind in {'water','park','building','plaza'}:
            if e['id'] in relation_way_ids: continue
            if not closed: continue
            f = {'rings':[geometry]}
        else:
            f = {'line':geometry}
        features.append({'id':'w'+str(e['id']),'kind':kind,'tags':{a:b for a,b in t.items() if a in KEEP_TAGS},**f})
    return features, poi, missing

def repair_derived(result, cache_dir):
    """Fetch complete referenced multipolygons instead of drawing missing banks."""
    missing = result.get('incomplete_relations', [])
    if not missing:
        return result
    successful = set()
    supplemental = []
    for relation_id in sorted({m['relation'] for m in missing}):
        url = f'https://api.openstreetmap.org/api/0.6/relation/{relation_id}/full.json'
        cached = cache_dir / f'relation-{relation_id}.json.gz'
        try:
            if cached.exists():
                raw = gzip.decompress(cached.read_bytes())
                data = json.loads(raw)
            else:
                raw, data = request_json(url, timeout=90)
                cached.write_bytes(gzip.compress(raw, 6))
                time.sleep(.2)
            supplemental.extend(data['elements'])
            successful.add(relation_id)
            result['source']['urls'].append(url)
        except Exception as error:
            print(result['city'] + ': incomplete relation ' + str(relation_id) + ': ' + str(error), flush=True)
    extra, poi, unresolved = clean_geometry(supplemental, result['bounds'])
    replace_ids = {f['id'] for f in extra}
    result['features'] = [f for f in result['features'] if f['id'] not in replace_ids] + extra
    result['pois'] += poi
    result['incomplete_relations'] = [m for m in missing if m['relation'] not in successful] + unresolved
    return result

def fetch_city(city, out_dir, cache_dir, force=False):
    cid = city.get('id', city.get('city'))
    bbox = bounds_for_city(city)
    dest = out_dir / (cid + '.osm.json')
    if dest.exists() and not force:
        previous = json.loads(dest.read_text())
        b = previous['bounds']
        if all(abs(b[k] - bbox[k]) < .000001 for k in b):
            if previous.get('incomplete_relations'):
                previous = repair_derived(previous, cache_dir)
                dest.write_text(json.dumps(previous,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
            print(cid + ': cached geometry', flush=True)
            return {'city':cid,'status':'cached','path':str(dest)}
    print(cid + ': fetching ' + json.dumps(bbox), flush=True)
    urls, query, elements, method = [], None, None, 'Overpass out geom'
    try:
        data, endpoint, query = query_overpass(bbox, cache_dir)
        urls = [endpoint]
        elements = data['elements']
    except Exception as error:
        print(cid + ': Overpass unavailable ('+str(error)+'); using official OSM bbox API', flush=True)
        method = 'OSM map API, losslessly merged bbox tiles'
        elements, urls = fetch_tiled(bbox, cache_dir)
    features, poi, missing = clean_geometry(elements,bbox)
    result = {'schema_version':1,'city':cid,'bounds':bbox,'projection':'EPSG:3857','source':{
        'name':'OpenStreetMap','attribution':'© OpenStreetMap contributors','license':'ODbL 1.0',
        'license_url':'https://www.openstreetmap.org/copyright','method':method,'urls':urls,
        'query':query,'retrieved_at':datetime.datetime.now(datetime.timezone.utc).isoformat(),
        'element_count':len(elements)},'features':features,'pois':poi,'incomplete_relations':missing}
    # Never silently fill incomplete water polygons. Missing relations are explicit.
    result = repair_derived(result, cache_dir)
    dest.write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
    print(cid+': '+str(len(features))+' features, '+str(len(missing))+' incomplete relation parts; '+str(dest.stat().st_size)+' bytes',flush=True)
    return {'city':cid,'status':'fetched','path':str(dest),'features':len(features),'incomplete':len(missing)}

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--venues',required=True)
    parser.add_argument('--out',default='content/christmas-maps/geometry')
    parser.add_argument('--cache',required=True)
    parser.add_argument('--cities')
    parser.add_argument('--workers',type=int,default=2)
    parser.add_argument('--force',action='store_true')
    args=parser.parse_args()
    out,cache=Path(args.out),Path(args.cache)
    out.mkdir(parents=True,exist_ok=True);cache.mkdir(parents=True,exist_ok=True)
    cities=json.loads(Path(args.venues).read_text(encoding='utf-8'))['cities']
    if args.cities: cities=[c for c in cities if c.get('id',c.get('city')) in args.cities.split(',')]
    with concurrent.futures.ThreadPoolExecutor(max_workers=min(2,args.workers)) as pool:
        futures={pool.submit(fetch_city,c,out,cache,args.force):c for c in cities}
        for f in concurrent.futures.as_completed(futures):
            try: print(json.dumps(f.result(),ensure_ascii=False),flush=True)
            except Exception as e: print(json.dumps({'city':futures[f].get('city'),'error':str(e)}),flush=True)

if __name__=='__main__': main()
