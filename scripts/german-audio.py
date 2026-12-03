"""Plan German learning audio and generate only missing, content-addressed MP3s."""
import argparse
import hashlib
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
import unicodedata
import urllib.parse
import urllib.request
import shutil
import time
import base64

ROOT = Path(__file__).resolve().parents[1]
DECKS = Path("assets/data/learn-german/flashcards")
# Existing B2–C2 entries are a later migration. New and edited material is included at every level.
BASE = "ba0b8f29abed1f0bd99ff508779990b1c3704270"
VOICES = {"standard": "de-DE-Chirp3-HD-Charon", "dialogue": "de-DE-Chirp3-HD-Kore"}


def normalize(text):
    return " ".join(unicodedata.normalize("NFC", text).split())


class ArticlePhrases(HTMLParser):
    def __init__(self):
        super().__init__()
        self.phrases = []
        self.end_tag = None
        self.own = False
        self.voice_role = None
        self.spoken = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "li":
            self.own = "is-own" in attrs.get("class", "").split()
        if "data-learn-de" in attrs:
            self.end_tag = tag
            self.parts = []
            self.voice_role = attrs.get("data-learn-voice")
            self.spoken = attrs.get("data-learn-spoken")

    def handle_data(self, data):
        if self.end_tag:
            self.parts.append(data)

    def handle_endtag(self, tag):
        if self.end_tag == tag:
            role = self.voice_role if self.voice_role in VOICES else ("dialogue" if self.own else "standard")
            self.phrases.append((role, self.spoken if self.spoken else "".join(self.parts)))
            self.end_tag = None
            self.voice_role = None
            self.spoken = None
        if tag == "li":
            self.own = False


def inventory(include_existing_advanced=False):
    entries = {}
    def add(role, text):
        text = normalize(text)
        if text:
            spoken = re.sub(r"\[[^\]]+\]", "…", text)
            voice = VOICES[role]
            key = hashlib.sha256((voice + "\0" + spoken).encode()).hexdigest()[:32]
            entries[role + ":" + text] = (key, voice, spoken)

    for page in sorted((ROOT / "germany").rglob("index.html")):
        html = page.read_text()
        if "data-learn-de" in html:
            parser = ArticlePhrases()
            parser.feed(html)
            for role, phrase in parser.phrases:
                add(role, phrase)
    for level in ("a1", "a2", "b1", "b2", "c1", "c2"):
        path = DECKS / f"cards-{level}.json"
        baseline = {}
        if not include_existing_advanced and level in ("b2", "c1", "c2"):
            data = subprocess.check_output(["git", "show", f"{BASE}:{path.as_posix()}"], cwd=ROOT)
            baseline = {card["card_id"]: card for card in json.loads(data)["cards"]}
        for card in json.loads((ROOT / path).read_text())["cards"]:
            for field in ("display_de", "example_de"):
                value = card.get(field, "")
                if value and baseline.get(card["card_id"], {}).get(field) != value:
                    add("standard", value)
    return entries


def atomic(path, data):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as handle:
        handle.write(data)
    os.replace(handle.name, path)


def verify_mp3(data):
    if len(data) < 100 or not (data.startswith(b"ID3") or data[0] == 255 and data[1] & 224 == 224):
        raise ValueError("TTS returned invalid MP3 data")


def endpoint():
    url = os.environ.get("GERMAN_AUDIO_ENDPOINT", "")
    if not re.fullmatch(r"https://script\.google\.com/macros/s/[a-zA-Z0-9_-]+/exec", url):
        raise ValueError("Set the German audio web app deployment URL")
    return url


class MonthlyLimitReached(RuntimeError):
    pass


def generate_batch(items, store):
    body = {"mode": "editorial", "token": os.environ["GERMAN_AUDIO_EDITORIAL_TOKEN"],
            "items": json.dumps([{"voice": voice, "text": text} for _, (voice, text) in items])}
    request = urllib.request.Request(endpoint(), urllib.parse.urlencode(body).encode())
    with urllib.request.urlopen(request, timeout=90) as reply:
        result = json.load(reply)
    if result.get("code") == "LIMIT":
        raise MonthlyLimitReached("Monthly audio allowance reached")
    responses = result.get("audio", [])
    if len(responses) != len(items):
        raise RuntimeError("Audio service declined batch: " + str(result.get("code", "unknown")))
    for (key, _), encoded in zip(items, responses):
        if encoded:
            data = base64.b64decode(encoded, validate=True)
            verify_mp3(data)
            atomic(store / (key + ".mp3"), data)
    if not result.get("ok"):
        raise RuntimeError("Incomplete audio batch; successful clips have been kept")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["plan", "generate", "publish"])
    parser.add_argument("--store", type=Path, default=ROOT / "assets/audio/de")
    parser.add_argument("--limit", type=int, default=0, help="Pre-reserved character allowance for this invocation")
    parser.add_argument("--migration-limit", type=int, default=0, help="Additional character allowance for existing B2–C2 audio")
    args = parser.parse_args()
    required = inventory()
    entries = inventory(include_existing_advanced=True)
    unique = {key: (voice, spoken) for key, voice, spoken in entries.values()}
    required_keys = {key for key, _, _ in required.values()}
    missing = {}
    for key, item in unique.items():
        path = args.store / (key + ".mp3")
        if path.exists():
            verify_mp3(path.read_bytes())
        else:
            missing[key] = item
    required_missing = {key: item for key, item in missing.items() if key in required_keys}
    count = sum(len(text) for _, text in required_missing.values())
    optional_count = sum(len(text) for key, (_, text) in missing.items() if key not in required_keys)
    print(json.dumps({"clips": len(unique), "missing": len(missing), "characters": count, "migration_characters": optional_count}), flush=True)
    if args.action == "plan":
        return
    if args.action == "generate":
        if count > args.limit:
            parser.error("Missing clips exceed the reserved character allowance")
        args.store.mkdir(parents=True, exist_ok=True)
        jobs = list(required_missing.items())
        for start in range(0, len(jobs), 10):
            generate_batch(jobs[start:start + 10], args.store)
            if start + 10 < len(jobs):
                time.sleep(3)  # Keep the initial migration below 200 requests/minute.
        # Historical cards migrate in batches; ordinary content keeps its mandatory publication gate.
        allowance = min(args.migration_limit, args.limit - count)
        pending = []
        for key, item in missing.items():
            if key in required_keys:
                continue
            size = len(item[1])
            if size > allowance:
                break
            pending.append((key, item))
            allowance -= size
        for start in range(0, len(pending), 10):
            try:
                generate_batch(pending[start:start + 10], args.store)
            except MonthlyLimitReached:
                print("Historical migration paused at monthly allowance.", flush=True)
                break
            if start + 10 < len(pending):
                time.sleep(3)
        return
    if required_missing:
        parser.error("Publication requires a playable MP3 for every target")
    dest = ROOT / "assets/audio/de"
    for key in unique.keys() - missing.keys():
        source = args.store / (key + ".mp3")
        if source.resolve().parent != dest.resolve():
            shutil.copyfile(source, dest / source.name)
    files = {text: clip[0] for text, clip in entries.items() if clip[0] not in missing}
    atomic(dest / "catalog.js", ("window.JCGermanClips = " + json.dumps(files, ensure_ascii=False) + ";\nwindow.JCGermanAudioEndpoint = " + json.dumps(endpoint()) + ";\n").encode())


if __name__ == "__main__":
    main()
