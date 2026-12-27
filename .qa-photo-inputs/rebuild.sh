#!/usr/bin/env bash
# QA-only branch helper. Never merge this file or the altered package script.
set -euo pipefail
test "${GITHUB_ACTIONS:-}" = true
test "${GITHUB_HEAD_REF:-}" = qa/rebuild-t020-photos-20261227
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
python3 -m venv "$tmp/venv"
"$tmp/venv/bin/python" -m pip install --disable-pip-version-check --only-binary=:all: Pillow==12.0.0
"$tmp/venv/bin/python" - <<'PY'
import base64, subprocess
from pathlib import Path
from PIL import Image, ImageOps
sources = sorted(Path('.qa-photo-inputs').glob('*.jpg'))
assert len(sources) == 5, sources
for source in sources:
    with Image.open(source) as raw:
        original = ImageOps.exif_transpose(raw).convert('RGB')
    for width in (0, 768, 480):
        dest = Path('assets/images/living') / (source.stem + (f'-{width}w' if width else '') + '.webp')
        assert not dest.exists(), dest
        resized = original if width == 0 else original.resize((width, round(original.height * width / original.width)), Image.Resampling.LANCZOS)
        resized.save(dest, format='WEBP', quality=82, method=6)
        with Image.open(dest) as check:
            assert check.format == 'WEBP'
            assert check.size == resized.size
        data = base64.b64encode(dest.read_bytes()).decode()
        sha = subprocess.check_output(['git', 'hash-object', str(dest)]).decode().strip()
        print('E002_BEGIN', str(dest), sha, resized.width, resized.height)
        for i in range(0, len(data), 3000): print('E002_CHUNK', data[i:i+3000])
        print('E002_END', str(dest))
PY
