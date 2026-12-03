"""Flag translations that need editorial review before importing a draft catalogue."""
import argparse
import calendar
import json
import re
import unicodedata
from pathlib import Path

VENUES = {
    "ジャンダルメンマルクト": "Gendarmenmarkt",
    "ブライトシャイト広場": "Breitscheidplatz",
    "クルトゥアブラウエライ": "Kulturbrauerei",
    "ルチア市": "Lucia",
}
YEARS = re.compile(r"(?<![0-9])(?:19|20)[0-9]{2}(?![0-9])")
DATES = re.compile(r"(1[0-2]|0?[1-9])月\s*(3[01]|[12][0-9]|0?[1-9])日")
HOURS = re.compile(r"\d{1,2}(?:[:：]\d{2})?\s*[〜～~–－-]\s*\d{1,2}(?:[:：]\d{2})?時")
CLOSED = re.compile(r"\b(?:closed|closure|shut)\b", re.I)


def warnings(source, target):
    source, target = [unicodedata.normalize("NFKC", value) for value in (source, target)]
    for japanese, official in VENUES.items():
        if japanese in source and official.casefold() not in target.casefold():
            yield f"Check venue name: {official}"
    for year in sorted(set(YEARS.findall(source)) - set(YEARS.findall(target))):
        yield f"Missing year or numeric value: {year}"
    for match in DATES.finditer(source):
        month, day = map(int, match.groups())
        name = f"(?:{calendar.month_name[month]}|{calendar.month_abbr[month]}\\.?)"
        ordinal = rf"0?{day}(?:st|nd|rd|th)?"
        date = rf"\b(?:{name}\s+{ordinal}|{ordinal}\s+{name}|0?{day}/0?{month})\b"
        iso = rf"\b\d{{4}}-{month:02}-{day:02}\b"
        if not re.search(f"(?:{date}|{iso})", target, re.I):
            yield f"Check date or date range: {day} {calendar.month_name[month]}"
        # Restrict the comparison to this date's own opening hours and clause.
        ja_clause = re.split(r"[。、;]|\d{1,2}月", source[match.end():], maxsplit=1)[0]
        if HOURS.search(ja_clause) and not re.search(r"休[業館園]|閉[館園]", ja_clause):
            for clause in re.split(r"[.;!?]", target):
                if re.search(date, clause, re.I) and CLOSED.search(clause):
                    yield f"Opening hours presented alongside a closure: {day} {calendar.month_name[month]}"
                    break


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", type=Path)
    args = parser.parse_args()
    files = sorted(args.path.rglob("*.json")) if args.path.is_dir() else [args.path]
    count = 0
    for path in files:
        entries = json.loads(path.read_text())
        for index, (source, target) in enumerate(entries.items(), 1):
            if isinstance(target, str):
                for issue in warnings(source, target):
                    print(f"{path} passage {index}: {issue}")
                    count += 1
    print(f"{len(files)} catalogue(s), {count} item(s) for review")
    return int(bool(count))


if __name__ == "__main__":
    raise SystemExit(main())
