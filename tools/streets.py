# Street references for route editing only. © OpenStreetMap contributors, ODbL 1.0.
# https://www.openstreetmap.org/copyright and https://download.geofabrik.de/
import json,subprocess as sp,os,concurrent.futures as cf,urllib.request as ur,xml.etree.ElementTree as ET
from pathlib import Path
boxes={'koeln':[('cologne','6.929,50.915,6.972,50.951'),('bonn','7.076,50.728,7.13,50.754'),('aachen','6.068,50.76,6.119,50.791')],'duesseldorf':[('duesseldorf','6.76,51.202,6.801,51.24'),('moenchengladbach','6.412,51.176,6.459,51.208')],'arnsberg':[('dortmund','7.445,51.5,7.494,51.546')],'muenster':[('muenster','7.59,51.948,7.65,51.977')]}
Path('tools/streets').mkdir(parents=True,exist_ok=True)
def process(region):
 url='https://download.geofabrik.de/europe/germany/nordrhein-westfalen/'+region+'-regbez-latest.osm.pbf'
 path='/tmp/'+region+'.osm.pbf'
 sp.run(['curl','-sSfL','--retry','2','--max-time','210','-o',path,url],check=True)
 print(region,os.path.getsize(path),flush=True)
 for id,bbox in boxes[region]:
  raw='/tmp/'+id+'.osm.pbf'
  sp.run(['osmium','extract','-s','simple','-b',bbox,'-o',raw,'-O',path],check=True)
  sp.run(['osmium','tags-filter',raw,'w/highway','-o',raw+'.roads.pbf'],check=True)
  ways={}
  for l in sp.Popen(['osmium','export',raw+'.roads.pbf','-f','geojsonseq','--geometry-types=linestring'],stdout=sp.PIPE).stdout:
   f=json.loads(l.lstrip(b'\x1e'));p=f['properties']; name=p.get('name','')
   if not name or not p.get('highway'):continue
   coords=[[round(y,6),round(x,6)] for x,y in f['geometry']['coordinates']]
   ways.setdefault(name,[]).append([p['highway'],coords])
  dest=Path('tools/streets/'+id+'.json')
  dest.write_text(json.dumps(ways,separators=(',',':'),ensure_ascii=False))
  print(id, len(ways),dest.stat().st_size,flush=True)
def capabilities():
 base='https://sgx.geodatenzentrum.de/wms_basemapde?SERVICE=WMS&VERSION=1.3.0&REQUEST='
 xml=ET.fromstring(ur.urlopen(base+'GetCapabilities',timeout=40).read())
 for e in xml.iter():
  if e.tag.split('}')[-1] in ('Name','AccessConstraints','Fees','MaxWidth'):print((e.text or '')[:360],flush=True)
 try:
  r=ur.urlopen(base+'GetMap&LAYERS=de_basemapde_web_raster_farbe&STYLES=&CRS=EPSG:3857&BBOX=752000,6590000,756000,6594000&WIDTH=512&HEIGHT=512&FORMAT=image/png',timeout=40).read();print('test',len(r),r[:75],flush=True)
 except Exception as e: print(e)
with cf.ThreadPoolExecutor(4) as pool:
 for job in cf.as_completed([pool.submit(capabilities)]+[pool.submit(process,k) for k in boxes]):
  if job.exception():print('Problem:',job.exception())
