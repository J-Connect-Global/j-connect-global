import json,urllib.parse as up,urllib.request as ur,time,html,re,os
from pathlib import Path
agent='J-Connect-Global travel guides/1.0 (https://j-connect-global.com/; https://github.com/J-Connect-Global/j-connect-global)'
def call(url):
 req=ur.Request(url,headers={'User-Agent':agent})
 with ur.urlopen(req,timeout=22) as r: return r.read()
def plain(t):return html.unescape(re.sub('<[^>]*>','',t)).strip()
def fetch(query):
 url="https://commons.wikimedia.org/w/api.php?"+up.urlencode(dict(action='query',format='json',formatversion=2,prop='imageinfo',iiprop='url|extmetadata|size|timestamp',iiextmetadatafilter='Artist|LicenseShortName|LicenseUrl|ImageDescription|DateTimeOriginal|AttributionRequired|Restrictions',iiurlwidth=250,**query))
 data=json.loads(call(url));out=[]
 for p in data.get("query",{}).get("pages",[]):
  if not p.get('imageinfo'):continue
  info=p['imageinfo'][0]
  ext={k:plain(a.get('value',''))[:300] for k,a in info['extmetadata'].items()}
  if not re.fullmatch('CC (BY|BY-SA) [1-4]\.\d(?: [A-Z]{2})?|CC0|Public domain',ext.get("LicenseShortName",""),re.I) or info['width']<640:continue
  out.append({**ext,'title':p['title'],'url':info['url'],'link':info['descriptionurl'],'thumbnail':info.get('thumburl'),'width':info['width'],'height':info['height']})
 return out

from subprocess import run
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlsplit
choices=json.loads(Path('tools/venues.json').read_text())
selections={}
keys=list(choices)
for i in range(0,len(keys),6):
 group=keys[i:i+6]
 try:
  found=fetch({'titles':'|'.join('File:'+choices[t] for t in group),'redirects':'1'})
  for key in group:
   data=next((p for p in found if p["title"].replace(" ","_")=="File:"+choices[key].replace(" ","_")),None)
   if data:selections[key]=data
   else: print('Unavailable',key,flush=True)
 except Exception as e:print('FAIL',str(e),flush=True)
 time.sleep(1.1)
root=Path('assets/images/events/karneval-2027/venues')
root.mkdir(parents=True,exist_ok=True)
def savephoto(item):
 k,img=item
 if not re.fullmatch('[a-z][0-9][a-z]?',k):raise Exception(k)
 url=img['url'].split('?')[0];assert urlsplit(url).hostname=='upload.wikimedia.org'
 f=Path('/tmp/'+k+'.jpg')
 if (root/(k+'.webp')).exists():return True
 for attempt in range(3):
  try:
   f.write_bytes(call(url))
   run(['convert',str(f)+'[0]','-auto-orient','-strip','-resize','1400x1250>','-quality','83',str(root/(k+'.webp'))],check=True)
   for w in (480,768):
    run(['convert',str(f)+'[0]','-auto-orient','-strip','-resize',str(w)+'x>','-quality','81',str(root/(k+'-'+str(w)+'w.webp'))],check=True)
   f.unlink()
   print('Saved',k,(root/(k+'.webp')).stat().st_size,flush=True)
   time.sleep(1.1)
   return True
  except Exception as e:
   print('image',k,str(e),flush=True)
   if attempt<2: time.sleep(5+attempt*7)
 return False
with ThreadPoolExecutor(2) as pool:
 list(pool.map(savephoto,selections.items()))
Path('tools/selected.json').write_text(json.dumps(selections,ensure_ascii=False))
near={}
for k,center in {'t1':(51.53595,7.46146),'d5':(51.210705,6.775225),'b1':(50.73976,7.11964),'g1':(51.1945,6.43148)}.items():
 try:
  near[k]=fetch(dict(generator='geosearch',ggsnamespace=6,ggscoord=str(center[0])+'|'+str(center[1]),ggsradius=250,ggslimit=28))
 except Exception as e: print('near',k,e)
 time.sleep(1.1)
Path('tools/near.json').write_text(json.dumps(near,ensure_ascii=False))
