#!/usr/bin/env python3
"""Stage only already reviewed Munich E035 contents on an up-to-date main checkout.

Invocation: cd site && python ../helper/scripts/one-shot-integrate-munich.py ../source
No generated files are copied; npm run build regenerates them from the merged sources.
Abort on missing paths or unexpected conflicting newer E035.
"""
import copy
import json
import re
import shutil
import sys
from pathlib import Path

SLUG = "munich-christmas-markets-2026-guide"
if len(sys.argv) != 2:
    raise SystemExit("Required argument: path to reviewed Munich branch checkout")
SOURCE = Path(sys.argv[1]).resolve()
DEST = Path.cwd().resolve()
if not (SOURCE / "content/events" / (SLUG + ".md")).is_file():
    raise RuntimeError("The reviewed source checkout lacks Munich E035 article")

def load(path):
    return json.loads(path.read_text(encoding="utf-8"))

def save(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

def copy_file(relative):
    src = SOURCE / relative
    if not src.is_file():
        raise FileNotFoundError(src)
    dst = DEST / relative
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, dst)

# Only article-specific authored source, reviewed media, and its own QA assets.
individual = [
    "content/events/" + SLUG + ".md",
    "content/english/events/" + SLUG + ".json",
    "scripts/browser-tests/munich-guide.english-edition.mjs",
]
for relative in individual:
    copy_file(relative)

photos = list((SOURCE / "assets/images/events").glob("munich-*20261206*.webp"))
covers = list((SOURCE / "assets/img/events").glob("munich-christmas-market-hero-20261206*"))
docs = list((SOURCE / "docs/content-reviews").glob("2026-12-06-munich-*"))
if len(photos) < 30 or len(covers) < 3 or len(docs) < 5:
    raise RuntimeError(f"Incomplete existing PR assets: photos={len(photos)}, hero={len(covers)}, docs={len(docs)}")
for file in [*photos, *covers, *docs]:
    copy_file(file.relative_to(SOURCE))
print(f"COPIED Munich only: {len(photos)} venue/food photos, {len(covers)} cover variants, {len(docs)} evidence docs.")

# Merge the single E035 registry record, and explicitly preserve every other record.
registry_path = Path("content/registry/events.json")
current = load(registry_path)
candidate = load(SOURCE / registry_path)
old = next(x for x in current if x.get("id") == "E035")
new = next(x for x in candidate if x.get("id") == "E035")
if old.get("slug") != SLUG or new.get("slug") != SLUG:
    raise RuntimeError("E035 slug changed unexpectedly")
old_verified = old.get("last_verified", "")
new_verified = new.get("last_verified", "")
if old_verified > new_verified:
    raise RuntimeError(f"Main E035 ({old_verified}) newer than reviewed source ({new_verified}); stop")
if old.get("title") == new.get("title") and old.get("image_url") == new.get("image_url"):
    print("Registry E035 already matches source title and cover; ensuring other detail fields.")
idx = next(i for i,rec in enumerate(current) if rec.get("id") == "E035")
original_other = [copy.deepcopy(x) for x in current if x.get("id") != "E035"]
current[idx] = new
if [x for x in current if x.get("id") != "E035"] != original_other:
    raise RuntimeError("A non-Munich registry record would change")
save(registry_path, current)

# Merge only city=munich in the existing map ledger. Keep global counts, all other cities and coordinates unchanged.
map_path = Path("content/christmas-maps/venues.json")
main_maps, source_maps = load(map_path), load(SOURCE / map_path)
mi = next(i for i,c in enumerate(main_maps["cities"]) if c.get("city") == "munich")
sc = next(c for c in source_maps["cities"] if c.get("city") == "munich")
if len(sc.get("venues", [])) != 7:
    raise RuntimeError("Expected 7 Munich map pins")
main_maps["cities"][mi] = sc
save(map_path, main_maps)

# Do not overwrite another city's press/image licensing records.
credits_path = Path("content/article-photo-credits.json")
main_credits, source_credits = load(credits_path), load(SOURCE / credits_path)
def is_munich_e035(entry):
    return any("/munich-" in path and "20261206" in path for path in entry.get("files", []))
additions = [x for x in source_credits["images"] if is_munich_e035(x)]
if len(additions) < 10:
    raise RuntimeError(f"Munich credit records unexpectedly incomplete: {len(additions)}")
tracked = set(p for rec in additions for p in rec.get("files", []))
unrelated = [x for x in main_credits["images"] if not tracked.intersection(x.get("files", []))]
main_credits["images"] = unrelated + additions
save(credits_path, main_credits)
print(f"MERGED {len(additions)} Munich credit entries; preserved {len(unrelated)} existing others")

# Only E035 listing title / hero alt / summary keys; preserve other city translations.
listing_path = Path("content/english/events.json")
listing_main = load(listing_path)
listing_candidate = load(SOURCE / listing_path)
required = [new["title"], new["summary"], new["image_alt"]]
for key in required:
    if key not in listing_candidate:
        raise RuntimeError(f"Missing E035 English listing translation: {key}")
    listing_main[key] = listing_candidate[key]
save(listing_path, listing_main)

# Add Munich to both compact guide sets, preserving all other city slugs already present in fresh main.
for path in [Path("scripts/build-content.mjs"), Path("scripts/validate-content.mjs")]:
    s = path.read_text(encoding="utf-8")
    match = re.search(r"const COMPACT_CHRISTMAS_GUIDES = new Set\(\[([\s\S]*?)\]\);", s)
    if not match:
        raise RuntimeError(f"Compact-guide set missing: {path}")
    slugs = re.findall(r"'([^']+)'", match.group(1))
    if SLUG not in slugs:
        slugs.append(SLUG)
        new_set = "const COMPACT_CHRISTMAS_GUIDES = new Set([\n" + ",\n".join(f"  '{slug}'" for slug in slugs) + "\n]);"
        s = s[:match.start()] + new_set + s[match.end():]
        path.write_text(s, encoding="utf-8")
    print(f"COMPACT {path}: {len(slugs)} preserved guide IDs")

# Preserve the existing shared CSS; add only two Munich-specific cover selectors.
css_path = Path("assets/css/jconnect-ui.css")
css = css_path.read_text(encoding="utf-8")
if 'munich-christmas-market-hero-20261206.webp' not in css:
    marker = "  .article-image-caption{"
    insertion = '''  /* Retain the full original Munich market image rather than cropping its top and stalls. */
  .article-hero-frame:has(> img[src$="/munich-christmas-market-hero-20261206.webp"]){
    aspect-ratio:auto;
  }
  .article-hero-frame > img[src$="/munich-christmas-market-hero-20261206.webp"]{
    min-height:0;
    height:auto;
  }

'''
    if marker not in css:
        raise RuntimeError("Munich CSS insertion target not found")
    css_path.write_text(css.replace(marker, insertion + marker, 1), encoding="utf-8")

print("Staged content: all E035-authored files, 7 venue pins, shared JSON merge, compact guide, cover CSS.")
