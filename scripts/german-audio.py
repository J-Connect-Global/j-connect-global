"""Plan German learning audio and generate only missing, content-addressed MP3s."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from itertools import zip_longest
from http.client import IncompleteRead, RemoteDisconnected
import hashlib
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
import unicodedata
import urllib.error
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
        if "data-learn-de" in attrs and "data-learn-device-speech" not in attrs:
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


def inventory(include_existing_advanced=False, levels=("a1", "a2", "b1", "b2", "c1", "c2"), articles=True):
    entries = {}
    def add(role, text):
        text = normalize(text)
        if text:
            spoken = re.sub(r"\[[^\]]+\]", "…", text)
            voice = VOICES[role]
            key = hashlib.sha256((voice + "\0" + spoken).encode()).hexdigest()[:32]
            entries[role + ":" + text] = (key, voice, spoken)

    for page in sorted((ROOT / "germany").rglob("index.html")) if articles else ():
        html = page.read_text()
        if "data-learn-de" in html:
            parser = ArticlePhrases()
            parser.feed(html)
            for role, phrase in parser.phrases:
                add(role, phrase)
    if articles:
        variant_catalogue = ROOT / "assets/data/learn-german/conversation-variants.json"
        for sets in json.loads(variant_catalogue.read_text()).values():
            for variant in sets:
                for turn in variant["turns"]:
                    add(turn["voice"], turn["de"])
    for level in levels:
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
    # Google returns raw Layer III frames. Check every frame boundary, including the tail.
    pos = 0
    frames = 0
    if data.startswith(b"ID3") and len(data) >= 10:
        if any(byte > 127 for byte in data[6:10]):
            raise ValueError("Invalid ID3 length")
        pos = 10 + sum(byte << shift for byte, shift in zip(data[6:10], (21, 14, 7, 0)))
    while pos < len(data):
        header = data[pos:pos + 4]
        if len(header) != 4 or header[0] != 255 or header[1] & 0xE6 != 0xE2:
            raise ValueError("Invalid MPEG Layer III frame")
        version = (header[1] >> 3) & 3
        rate_index = (header[2] >> 2) & 3
        bitrate_index = header[2] >> 4
        if version == 1 or rate_index == 3 or bitrate_index in (0, 15):
            raise ValueError("Invalid MP3 sample rate or bitrate")
        rates = (0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320) if version == 3 else (
            0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160)
        hz = (44100, 48000, 32000)[rate_index] // {3: 1, 2: 2, 0: 4}[version]
        pos += (144000 if version == 3 else 72000) * rates[bitrate_index] // hz + ((header[2] >> 1) & 1)
        frames += 1
    if frames < 2 or pos != len(data):
        raise ValueError("Truncated or empty MP3")


def decode_group(paths):
    # Small groups amortize decoder startup. Isolate an offending file on failure.
    result = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-xerror", "-f", "mp3", "-i",
                             "pipe:0", "-f", "null", "-"], input=b"".join(p.read_bytes() for p in paths),
                            stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    if result.returncode or result.stderr:
        if len(paths) == 1:
            raise ValueError(f"Undecodable MP3: {paths[0].name}")
        mid = len(paths) // 2
        decode_group(paths[:mid])
        decode_group(paths[mid:])


def endpoint():
    url = os.environ.get("GERMAN_AUDIO_ENDPOINT", "")
    if not re.fullmatch(r"https://script\.google\.com/macros/s/[a-zA-Z0-9_-]+/exec", url):
        raise ValueError("Set the German audio web app deployment URL")
    return url


class MonthlyLimitReached(RuntimeError):
    pass


class TemporaryAudioError(RuntimeError):
    pass


def generate_batch(items, store):
    body = {"mode": "editorial", "token": os.environ["GERMAN_AUDIO_EDITORIAL_TOKEN"],
            "items": json.dumps([{"voice": voice, "text": text} for _, (voice, text) in items])}
    request = urllib.request.Request(endpoint(), urllib.parse.urlencode(body).encode())
    try:
        with urllib.request.urlopen(request, timeout=90) as reply:
            result = json.load(reply)
    except urllib.error.HTTPError as error:
        if error.code not in (408, 429) and not 500 <= error.code < 600:
            raise
        raise TemporaryAudioError(f"Audio endpoint returned HTTP {error.code}") from error
    except (urllib.error.URLError, TimeoutError, IncompleteRead, RemoteDisconnected, json.JSONDecodeError) as error:
        raise TemporaryAudioError("Audio response was interrupted") from error
    if result.get("code") == "UNAVAILABLE":
        raise TemporaryAudioError("Audio service unavailable")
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
    if not result.get("ok") or not all(responses):
        raise TemporaryAudioError("Incomplete audio batch; successful clips have been kept")


def checkpoint(store):
    subprocess.run(["git", "-C", store, "add", "--", "*.mp3"], check=True)
    if subprocess.run(["git", "-C", store, "diff", "--cached", "--quiet"]).returncode == 1:
        subprocess.run(["git", "-C", store, "-c", "user.name=github-actions", "-c",
                        "user.email=github-actions@users.noreply.github.com", "commit", "-qm",
                        "Checkpoint German learning audio"], check=True)
        subprocess.run(["git", "-C", store, "push", "origin", "HEAD:refs/heads/german-audio-store"], check=True)


def generate_with_retries(items, store):
    pending = items
    for attempt in range(4):
        try:
            generate_batch(pending, store)
            return attempt > 0
        except TemporaryAudioError:
            if attempt == 3:
                raise
            missing = []
            for item in pending:
                try:
                    verify_mp3((store / (item[0] + ".mp3")).read_bytes())
                except (FileNotFoundError, ValueError):
                    missing.append(item)
            if not missing:
                return True
            pending = missing
            delay = 15 * 2 ** attempt
            print(f"Retrying {len(pending)} missing clips in {delay}s.", flush=True)
            time.sleep(delay)


def generate(jobs, store, persist):
    # Each Apps Script request fans out to ten clips. Share a single pace across three requests.
    with ThreadPoolExecutor(max_workers=3) as pool:
        last_save = time.monotonic()
        for start in range(0, len(jobs), 30):
            begin = time.monotonic()
            wave = jobs[start:start + 30]
            futures = [pool.submit(generate_with_retries, wave[i:i + 10], store) for i in range(0, len(wave), 10)]
            retried = [future.result() for future in futures]
            if persist and time.monotonic() - last_save >= 90:
                checkpoint(store)
                last_save = time.monotonic()
            if start + 30 < len(jobs):
                elapsed = 0 if any(retried) else time.monotonic() - begin
                time.sleep(max(0, 11 - elapsed))


def advanced_jobs(missing, required_keys, allowance):
    levels = [inventory(True, (level,), False).values() for level in ("b2", "c1", "c2")]
    jobs = []
    used = set(required_keys)
    for row in zip_longest(*levels):
        for clip in row:
            if not clip:
                continue
            key, _, spoken = clip
            if key not in missing or key in used or len(spoken) > allowance:
                continue
            jobs.append((key, missing[key]))
            used.add(key)
            allowance -= len(spoken)
    return jobs


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["plan", "generate", "publish"])
    parser.add_argument("--store", type=Path, default=ROOT / "assets/audio/de")
    parser.add_argument("--limit", type=int, default=0, help="Pre-reserved character allowance for this invocation")
    parser.add_argument("--migration-limit", type=int, default=0, help="Additional character allowance for existing B2–C2 audio")
    parser.add_argument("--checkpoint", action="store_true", help="Push durable progress to the audio store during generation")
    parser.add_argument("--allow-missing-required", action="store_true", help="Publish available clips when the monthly quota is exhausted; missing clips use browser speech")
    args = parser.parse_args()
    required = inventory()
    entries = inventory(include_existing_advanced=True)
    unique = {key: (voice, spoken) for key, voice, spoken in entries.values()}
    required_keys = {key for key, _, _ in required.values()}
    missing = {}
    for key, item in unique.items():
        path = args.store / (key + ".mp3")
        if path.exists():
            try:
                verify_mp3(path.read_bytes())
                continue
            except ValueError:
                print(f"Damaged clip requires regeneration: {key}", flush=True)
        missing[key] = item
    completed = args.store / ".advanced-migration-complete"
    if completed.exists():
        required_keys.update(unique)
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
        try:
            generate(list(required_missing.items()), args.store, args.checkpoint)
        except MonthlyLimitReached:
            print("Monthly audio allowance reached while generating required clips; retry after the allowance resets.", flush=True)
            raise SystemExit(75)
        pending = advanced_jobs(missing, required_keys, min(args.migration_limit, args.limit - count))
        try:
            generate(pending, args.store, args.checkpoint)
        except MonthlyLimitReached:
            print("Historical migration paused at the server allowance.", flush=True)
        except TemporaryAudioError:
            print("Historical migration paused after retries; saved clips will be published.", flush=True)
        if args.checkpoint and (pending or required_missing):
            checkpoint(args.store)
        return
    if required_missing and not args.allow_missing_required:
        parser.error("Publication requires a playable MP3 for every target")
    if required_missing:
        print(f"Monthly quota fallback: {len(required_missing)} required clips will use browser speech until generation resumes.", flush=True)
    dest = ROOT / "assets/audio/de"
    ready = sorted(unique.keys() - missing.keys())
    for i in range(0, len(ready), 128):
        decode_group([args.store / (key + ".mp3") for key in ready[i:i + 128]])
    for key in ready:
        source = args.store / (key + ".mp3")
        if source.resolve().parent != dest.resolve():
            shutil.copyfile(source, dest / source.name)
    files = {text: clip[0] for text, clip in entries.items() if clip[0] not in missing}
    atomic(dest / "catalog.js", ("window.JCGermanClips = " + json.dumps(files, ensure_ascii=False) + ";\nwindow.JCGermanAudioEndpoint = " + json.dumps(endpoint()) + ";\n").encode())


if __name__ == "__main__":
    main()
