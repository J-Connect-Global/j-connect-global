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
  if not re.fullmatch('CC (BY|BY-SA) [1-4]\.0|CC0|Public domain',ext.get("LicenseShortName",""),re.I) or info['width']<640:continue
  out.append({**ext,'title':p['title'],'url':info['url'],'link':info['descriptionurl'],'thumbnail':info.get('thumburl'),'width':info['width'],'height':info['height']})
 return out

queries="""c1 Köln Severinstorburg Karneval
c2 Köln Heumarkt Karneval
c3 Köln Rathenauplatz
c4 Köln Neumarkt Karneval
c5 Köln Alter Markt Karneval
d1 Düsseldorf Herzogstraße Corneliusstraße
d2 Düsseldorf Königsallee Karneval
d3 Düsseldorf Rathaus Hoppeditz
d4 Düsseldorf Carlsplatz
d5 Düsseldorf Bilker Allee Elisabethstraße
b1 Rathaus Beuel
b2 Rathaus Bad Godesberg
b3 Bonn Münsterplatz
b4 Bonn Rathaus Rosenmontag
a1 Aachen Katschhof
a2 Theater Aachen
a3 Aachen Münsterplatz
a4 Aachen Markt Karneval
m1 Münster Schlossplatz
m2 Münster Aegidiistraße
m3 Münster Ludgeristraße
m4 Münster Prinzipalmarkt Rosenmontag
t1 Dortmund Festplatz Eberstraße
t2 Dortmund Friedensplatz
t3 Dortmund Alter Markt Karussell
t4 Dortmund Europabrunnen
g1 Mönchengladbach Alter Markt
g2 Mönchengladbach Minto
g3 Mönchengladbach Europaplatz
g4 Mönchengladbach Rathaus Abtei
t3b Dortmund Alter Markt
m4b Münster Prinzipalmarkt
c4b Neumarkt Köln
c2b Heumarkt Köln
d1b Düsseldorf Herzogstraße
d5b Düsseldorf Bilker Allee
t1b Dortmund Eberstraße
b1b Weiberfastnacht Beuel
g1b Veilchendienstagszug Mönchengladbach
h1 Kölner Rosenmontagszug 19. Jahrhundert
h2 Nubbelverbrennung"""
out={}
for i,line in enumerate(queries.splitlines()):
 k,t=line.split(" ",1)
 try:
  out[k]=fetch(dict(generator='search',gsrnamespace=6,gsrsearch=t+' filetype:bitmap',gsrlimit=10))
  print(k,len(out[k]),flush=True)
 except Exception as e:
  print('Search error',e,flush=True)
  if i>=2 and not out:break
 time.sleep(1.35)
Path("tools/candidates.json").write_text(json.dumps(out,ensure_ascii=False))
