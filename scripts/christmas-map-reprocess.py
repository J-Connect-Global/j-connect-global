#!/usr/bin/env python3
"""Reclassify cached source data and merge audited local OSM extracts losslessly."""
import argparse
import gzip
import hashlib
import importlib.util
import json
from pathlib import Path

module_path=Path(__file__).with_name('christmas-map-fetch.py')
spec=importlib.util.spec_from_file_location('map_fetch',module_path)
fetch=importlib.util.module_from_spec(spec);spec.loader.exec_module(fetch)

parser=argparse.ArgumentParser()
parser.add_argument('--geometry',default='content/christmas-maps/geometry')
parser.add_argument('--cache',required=True)
parser.add_argument('--supplemental')
parser.add_argument('--cities')
args=parser.parse_args()
cache=Path(args.cache)
for file in sorted(Path(args.geometry).glob('*.osm.json')):
    result=json.loads(file.read_text())
    city=result['city']
    if args.cities and city not in args.cities.split(','):continue
    raw_files=[]
    if result['source'].get('query') and result['source']['method'].startswith('Overpass'):
        key=hashlib.sha256(result['source']['query'].encode()).hexdigest()[:16]
        raw_files.append(cache/('overpass-'+key+'.json.gz'))
    for url in result['source']['urls']:
        if '/api/0.6/map?bbox=' in url:
            key=hashlib.sha256(url.encode()).hexdigest()[:16]
            raw_files.append(cache/('api-'+key+'.json.gz'))
        elif '/api/0.6/relation/' in url:
            rid=url.split('/relation/')[1].split('/')[0]
            raw_files.append(cache/('relation-'+rid+'.json.gz'))
    supplemental=list(Path(args.supplemental).glob(city+'-*.json.gz')) if args.supplemental else []
    raw_files+=supplemental
    elements={}
    for raw in dict.fromkeys(raw_files):
        if not raw.exists():raise FileNotFoundError(raw)
        data=json.loads(gzip.decompress(raw.read_bytes()))
        elements.update({(e['type'],e['id']):e for e in data['elements']})
        if raw in supplemental:
            b=data.get('bounds',{})
            if b:
                url=fetch.API+'?bbox='+','.join(str(b[k]) for k in ('minlon','minlat','maxlon','maxlat'))
                if url not in result['source']['urls']:result['source']['urls'].append(url)
    if not elements:raise ValueError('No cached elements for '+city)
    features,pois,missing=fetch.clean_geometry(list(elements.values()),result['bounds'])
    result.update(features=features,pois=pois,incomplete_relations=missing)
    result=fetch.repair_derived(result,cache)
    result['source']['derived_feature_count']=len(result['features'])
    result['source']['derived_sha256']=hashlib.sha256(json.dumps(result['features'],ensure_ascii=False,separators=(',',':')).encode()).hexdigest()
    payload=(json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n').encode()
    file.write_bytes(payload)
    compressed=Path(str(file)+'.gz');compressed.write_bytes(gzip.compress(payload,compresslevel=9,mtime=0))
    print(city,len(result['features']),'features',len(result['incomplete_relations']),'incomplete',len(payload),'raw bytes',compressed.stat().st_size,'gzip bytes',flush=True)
