"""Build the reviewed My Maps import bundle without touching published files.
Run from repo root: python3 scripts/prepare-tourism-import.py OUTPUT.zip
Fetches only pinned GitHub blobs for J-Connect. Does not publish maps.
"""
import base64
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sys
from urllib.parse import unquote, urlsplit
from urllib.request import urlopen
import xml.etree.ElementTree as ET
import zipfile

# PR, KML, immutable blob. Article links verified against 0526c66319606d2f3699330ad4d2add8b1bac355.
SOURCES = [
 [
  967,
  "cologne-city-guide.kml",
  "b0653e0bce31e7016bf9ba3943edd7b4867b7c7a"
 ],
 [
  1193,
  "aachen-day-trip.kml",
  "5704c66df40031811bb0097c317c2a49a6fa177f"
 ],
 [
  1193,
  "bad-wildungen-weekend-trip.kml",
  "ccdbb9a241f61d5418ae191510cf8d0eff985f10"
 ],
 [
  1193,
  "berlin-weekend-trip.kml",
  "412e16e1e1f6108c86b0d7ca4a00fad1a4dc0525"
 ],
 [
  1193,
  "bremen-weekend-trip.kml",
  "34558e1f36503c3bfbcae752d0c67e03b008fdd3"
 ],
 [
  1193,
  "duesseldorf-city-guide.kml",
  "291700dfef213a214826cafaa2fa79a5fd6010d1"
 ],
 [
  1193,
  "hamburg-weekend-trip.kml",
  "c77367f2be95051611c21041591f40881bec7543"
 ],
 [
  1193,
  "nrw-nature-relax-guide.kml",
  "dde52512140e553d6a8399f108349b26f0a936a6"
 ],
 [
  1203,
  "cologne-family-trip.kml",
  "407ff8134ce2c35d30ccaa3d9aa5767da9938f77"
 ],
 [
  1203,
  "duesseldorf-family-trip.kml",
  "f31bb8ce3b9f9c0e2208071a88b815428fba0c87"
 ],
 [
  1203,
  "munich-weekend-trip.kml",
  "2cd16badf926708bf6ac78b5c5f3ca09a4c7500b"
 ],
 [
  1203,
  "rhine-river-relax-guide.kml",
  "b7e4e485c02009f9a03152a3306b4f3e983bd1d7"
 ],
 [
  1211,
  "brussels-weekend-trip.kml",
  "88720bf275e0a97986e5e92edae6f0fa2a0b3912"
 ],
 [
  1211,
  "krakow-weekend-trip.kml",
  "5054373fa7977afbfd9813ce23412954a663d385"
 ],
 [
  1211,
  "prague-weekend-trip.kml",
  "223dc9ca9f2ee9724e8569947514f46e779ad87f"
 ],
 [
  1212,
  "copenhagen-weekend-trip.kml",
  "33a27e92ed60b361cb444db360f914f3fa9ce2c1"
 ],
 [
  1212,
  "london-weekend-trip.kml",
  "b84e70412cccef2e8dfdf1f0259bc44d7e2ffc10"
 ],
 [
  1212,
  "paris-weekend-trip.kml",
  "2c61f42533f212987204363bd6d2d0f411887706"
 ],
 [
  1214,
  "amsterdam-weekend-trip.kml",
  "ad59e9414e638d8ed0002d213f803e6e326f5d52"
 ],
 [
  1214,
  "strasbourg-weekend-trip.kml",
  "b5f7c39d26046daeac65ef09498a79235aa09ace"
 ],
 [
  1214,
  "warsaw-weekend-trip.kml",
  "73a2e47045e8f5365a4df81b33f1955fb53afb66"
 ],
 [
  1408,
  "duesseldorf-weekend-trips-day-trips.kml",
  "c9ad9e4005de3bb450c2ca32d69209398bc9e970"
 ],
 [
  1408,
  "duesseldorf-weekend-trips-one-night.kml",
  "65fe2a5ef046187c0d6eee5d5855046b9ea637ad"
 ],
 [
  1408,
  "duesseldorf-weekend-trips-two-nights.kml",
  "a07ed0ac8a152aaf65772a632ad1dc5f59207d00"
 ],
 [
  1409,
  "armenia-travel-guide-country-overview.kml",
  "7abb52989998ec949c698931d71c661c3cd505ce"
 ],
 [
  1409,
  "botswana-travel-guide-country-overview.kml",
  "98087bd13e9793fa40b03a52e4a5b6b8f03c8c6a"
 ],
 [
  1409,
  "egypt-travel-guide-country-overview.kml",
  "0f25e8076bb67c878c7069a52ecf772c858aa9af"
 ],
 [
  1409,
  "georgia-travel-guide-country-overview.kml",
  "1349c584eacf4eb16bd3a71884272992717cd5e8"
 ],
 [
  1409,
  "iran-culture-guide-country-overview.kml",
  "5ba66f8557436218fe76bd1d69d6bc78b162bff3"
 ],
 [
  1409,
  "jordan-travel-guide-country-overview.kml",
  "fb58831a214bf03deb436dc08951c81045b46e46"
 ],
 [
  1409,
  "kenya-travel-guide-country-overview.kml",
  "c19e72c956dcbe12ba22cd0545370f5c11c826c4"
 ],
 [
  1409,
  "lesotho-travel-guide-country-overview.kml",
  "a7458ef8477cc20ec83577e4bcf4b8bdf9ed6060"
 ],
 [
  1409,
  "morocco-travel-guide-country-overview.kml",
  "56b577797edffa99e7f23434319487e95f894993"
 ],
 [
  1409,
  "namibia-travel-guide-country-overview.kml",
  "29276f9b98e158df29b06d52f89dff89ce5e88f8"
 ],
 [
  1409,
  "south-africa-travel-guide-country-overview.kml",
  "98a1f2783394e1e26c4d76f42ad3dc0d552b585c"
 ],
 [
  1409,
  "tanzania-travel-guide-country-overview.kml",
  "b5718d4f4bec1059fe26e3ae62fbecd389624672"
 ],
 [
  1409,
  "turkey-travel-guide-country-overview.kml",
  "c54e22f602f9339f25448d03e38a2157ff1f9166"
 ],
 [
  1409,
  "uae-travel-guide-country-overview.kml",
  "22f9351ccea533a4c88e2d70000dfe8a81475f4b"
 ],
 [
  1409,
  "zambia-travel-guide-country-overview.kml",
  "e2f55bffde6cb5a15a3ab0183ab026fd2bb77ccd"
 ],
 [
  1409,
  "zimbabwe-travel-guide-country-overview.kml",
  "5951cee13561c97233440db8c8d235fb81628a39"
 ],
 [
  1424,
  "germany-therme-spa-guide.kml",
  "2bb03da2dad8de51c8e561bb4fde7c5d3af9df1b"
 ]
]

class Anchors(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()

    def handle_starttag(self, tag, attrs):
        self.ids.add(dict(attrs).get("id"))


def fetch(sha):
    url = f"https://api.github.com/repos/J-Connect-Global/j-connect-global/git/blobs/{sha}"
    with urlopen(url, timeout=30) as data:
        return base64.b64decode(json.load(data)["content"])


def prepare(read=fetch):
    files, pages, total = {}, {}, 0
    for pr, name, sha in SOURCES:
        data = read(sha)
        if hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest() != sha:
            raise ValueError(f"Unexpected blob for {name}")
        points = ET.fromstring(data).findall(".//{*}Placemark")
        seen = set()
        for pin in points:
            x, y, *_ = map(float, pin.findtext(".//{*}coordinates").split(","))
            if not (-180 <= x <= 180 and -90 <= y <= 90) or (x,y) in seen:
                raise ValueError(f"Invalid or duplicate point in {name}")
            seen.add((x,y))
            desc = pin.findtext("{*}description")
            for lang in ("ja", "en"):
                prefix = "https://j-connect-global.com/germany/" + lang + "/"
                links = [urlsplit(v) for v in re.findall(r'href="([^"]+)"', desc) if v.startswith(prefix)]
                if len(links) != 1 or not re.fullmatch(r"/germany/(ja|en)/[a-z0-9/-]+/", links[0].path):
                    raise ValueError(f"Missing or ambiguous {lang} URL for {name}")
                url = links[0]
                if url.path not in pages:
                    parser = Anchors()
                    parser.feed(Path(url.path[1:], "index.html").read_text(encoding="utf-8"))
                    pages[url.path] = parser.ids
                if unquote(url.fragment) not in pages[url.path]:
                    raise ValueError(f"Missing anchor {url.geturl()}")
        total += len(points)
        files[f"PR-{pr}/{name}"] = data
    if (len(files), total, len(pages)) != (41, 242, 78):
        raise ValueError("Unexpected map or page count")
    return files


if __name__ == "__main__":
    candidate = prepare()
    with zipfile.ZipFile(sys.argv[1], "x", zipfile.ZIP_DEFLATED) as out:
        for key, raw in candidate.items():
            out.writestr(key, raw)
    print("Validated 41 layers, 242 points, 484 article links. No publication.")
