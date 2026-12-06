#!/usr/bin/env python3
"""One-time, strictly scoped Munich E035 archive-photo correction.

Runs on a GitHub Actions runner against the pre-existing Munich PR checkout.
Do not reuse it for another city or merge this helper branch into main.
"""
import hashlib
import io
import json
from pathlib import Path
from urllib.request import Request, urlopen

from PIL import Image, ImageOps

ROOT = Path.cwd()
ARCHIVE = (
    "https://upload.wikimedia.org/wikipedia/commons/archive/4/4b/"
    "20260330210742%21Kripperlmarkt_2025_vor_dem_Alten_Peter.jpg"
)
TARGET_BASE = "assets/images/events/munich-kripperlmarkt-20261206"
META_PATH = Path("docs/content-reviews/2026-12-06-munich-photo-sources.json")
CREDITS_PATH = Path("content/article-photo-credits.json")
GUIDE_PATH = Path("docs/content-reviews/2026-12-06-munich-december-guide.md")
LICENSE = "https://creativecommons.org/licenses/by-sa/3.0/"

req = Request(ARCHIVE, headers={"User-Agent": "J-Connect-Editorial-ArchiveVerification/1.0 (website editorial)"})
with urlopen(req, timeout=60) as response:
    original = response.read(10_000_000)
if not (400_000 < len(original) < 10_000_000):
    raise ValueError(f"Unexpected archive size: {len(original)} bytes")

source_sha = hashlib.sha256(original).hexdigest()
raw_img = Image.open(io.BytesIO(original))
img = ImageOps.exif_transpose(raw_img).convert("RGB")
if img.size != (1848, 3454):
    raise ValueError(f"Wrong historical version: expected (1848, 3454), got {img.size}")

variants = []
for width, suffix in [(1440, ""), (768, "-768w"), (480, "-480w")]:
    height = round(img.height * width / img.width)
    resized = img.resize((width, height), Image.Resampling.LANCZOS)
    path = ROOT / f"{TARGET_BASE}{suffix}.webp"
    path.parent.mkdir(parents=True, exist_ok=True)
    quality = 85
    while True:
        resized.save(path, format="WEBP", quality=quality, method=6)
        if path.stat().st_size <= 750_000 or quality <= 65:
            break
        quality -= 5
    if path.stat().st_size > 750_000:
        raise ValueError(f"Image exceeds asset budget: {path} {path.stat().st_size}")
    variants.append({
        "file": "/" + path.relative_to(ROOT).as_posix(),
        "width": width,
        "height": height,
        "bytes": path.stat().st_size,
        "quality": quality
    })

def write_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

data = json.loads(META_PATH.read_text(encoding="utf-8"))
photo = next(x for x in data["images"] if x.get("role") == "venue_2")
if photo.get("author") != "Richard Huber" or photo.get("license") != "CC BY-SA 3.0":
    raise ValueError("Current attribution changed: refuse to overwrite")
photo["original_image_url"] = ARCHIVE
photo["downloaded_image_url"] = ARCHIVE
photo["capture_date"] = "2025-12-13"
photo["archive_upload_timestamp_utc"] = "2025-12-17T22:02:00Z"
photo["archive_revision_note"] = (
    "First Commons revision, uploaded 2025-12-17 22:02 UTC, "
    "before the 2026-03-30 Verbesserungen edit. The historical "
    "1848x3454 photo shows an ordinary dark sky, not a composited star field."
)
photo["downloaded_dimensions"] = [1848, 3454]
photo["source_sha256"] = source_sha
photo["variants"] = variants
photo["visual_review"] = (
    "Photographic first revision of 2025-12-17: genuine Petersplatz nativity stalls "
    "beside St Peter's church under the unaltered dark night sky; no synthetic stars, "
    "new objects, colour grading or scene recreation. Portrait orientation retained."
)
photo["capture_date_basis"] = (
    "The Wikimedia Commons history for this photograph explicitly states "
    "13 December 2025 as capture date; 17 Dec 2025 is the first upload date, "
    "not the capture date."
)
photo["modifications"] = (
    "2025年12月17日公開の原版から縦横比を保って縮小・WebP変換のみ。"
    "背景・人物・照明の創作や色調改変なし。CC BY-SA 3.0を継承。"
)
photo["license_url"] = LICENSE

# Preserve press-photo capture years only where there is primary evidence.
pink = next(x for x in data["images"] if x.get("role") == "venue_6")
if pink.get("capture_date") is not None:
    raise ValueError("Pink Christmas press photo has an unsupported capture year")
pink["required_credit"] = "Foto: Pink Christmas"
pink["required_credit_en"] = "Photo: Pink Christmas"
pink["capture_date_basis"] = (
    "No date for this individual photograph is published by the rights holder; "
    "the 2026 event year and the file download date are NOT capture dates."
)
schwabing = next(x for x in data["images"] if x.get("role") == "venue_7")
if schwabing.get("required_credit") != "© Schwabinger Weihnachtsmarkt · Foto: Thomas Gießner":
    raise ValueError("Unexpected Schwabing attribution, refusing to weaken source credit")
schwabing["required_credit_en"] = "© Schwabinger Weihnachtsmarkt · Photo: Thomas Gießner"
write_json(META_PATH, data)

credits = json.loads(CREDITS_PATH.read_text(encoding="utf-8"))
record = next(x for x in credits["images"] if f"/{TARGET_BASE}.webp" in x.get("files", []))
if record.get("author") != "Richard Huber":
    raise ValueError("Unexpected article photo credit")
record["source_url"] = "https://commons.wikimedia.org/wiki/File:Kripperlmarkt_2025_vor_dem_Alten_Peter.jpg"
record["license"] = "CC BY-SA 3.0"
record["license_url"] = LICENSE
record["modifications"] = photo["modifications"]
# The visible author and source credits for press photographs must remain intact.
pink_credit = next(x for x in credits["images"] if "/assets/images/events/munich-pink-christmas-20261206.webp" in x.get("files", []))
schwabing_credit = next(x for x in credits["images"] if "/assets/images/events/munich-schwabing-20261206.webp" in x.get("files", []))
if pink_credit.get("author") != "Foto: Pink Christmas":
    raise ValueError(f"Unexpected Pink Christmas visible photo credit: {pink_credit.get('author')}")
if "© Schwabinger Weihnachtsmarkt" not in schwabing_credit.get("author", ""):
    raise ValueError("Missing organizer credit for Schwabing")
write_json(CREDITS_PATH, credits)

guide = GUIDE_PATH.read_text(encoding="utf-8")
old = (
    "**②は差し替え作業中。** 最終目視でRichard Huber作品の現行更新版に強い星空・人物加工が見られたため、記録写真としては採用しない。"
    "旧版の正規取得または利用条件の明確な別の実写を確認して差し替える。現在の作業版を最終写真承認済みとは扱わない。"
)
new = (
    "**②の写真差し替え済み。** Richard Huberが2025年12月13日に撮影し、2025年12月17日22:02 UTCにアップロードした"
    "初版（1848×3454）をWikimedia Commonsの履歴から取得。2026年3月30日の強い加工がある更新版は破棄。"
    "人工的な星空や人物追加を行わず、元の縦横比のまま1440／768／480pxへ縮小・WebP変換のみ。"
    "元版SHA-256、各寸法と容量、原典、CC BY-SA 3.0のクレジット・改変情報は写真台帳に記録。"
    "主催者写真はPink Christmasの指定表記「Foto: Pink Christmas」（EN: 「Photo: Pink Christmas」）と"
    "Schwabingの「© Schwabinger Weihnachtsmarkt · Foto: Thomas Gießner」を保持。"
    "Pinkの撮影年は未確認のままで、2026年とは表示しない。最終HEADのCI・6画面検証は別途実行してからREADYとする。"
)
if old not in guide:
    raise ValueError("Cannot locate earlier photo-blocker note; don't blindly rewrite guide")
guide = guide.replace(old, new)
GUIDE_PATH.write_text(guide, encoding="utf-8")
print("ARCHIVAL_PHOTO_SHA256", source_sha)
print("ARCHIVAL_PHOTO_DIMENSIONS", img.size)
print("VARIANTS", json.dumps(variants))
print("CREDITS", pink_credit["author"], schwabing_credit["author"])
