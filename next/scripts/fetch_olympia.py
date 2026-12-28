"""Olympia race robot.

Reads the official "2027 Olympia Qualified Athletes & Point Standings" page of the IFBB Pro League and writes olympia.json:
who has qualified and who has how many points, for the men's divisions only.

  {"updated", "year", "from", "to", "url", "rulesUrl", "divs": {"open": [[name, country, "Q" | points, winner?], ...]}}

If the page cannot be read or parsed, olympia.json is left as it is. Standard library only.
"""
import html
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ifbb  # noqa: E402

OUT = Path(__file__).resolve().parent.parent / "data" / "olympia.json"
YEAR = 2027
URL = f"https://www.ifbbpro.com/{YEAR}-olympia-qualified-athletes-point-standings/"
RULES = f"https://www.ifbbpro.com/{YEAR}-olympia-qualification-system/"
HEADS = {"mr olympia": "open", "212 olympia": "212", "classic physique olympia": "classic", "men's physique olympia": "physique", "wheelchair olympia": "wheelchair"}


def lines(page):
    t = re.sub(r"(?is)<(script|style|noscript|svg|head)\b.*?</\1>", " ", page)
    t = re.sub(r"(?i)<(br|/p|/li|/tr|/h\d|/div|/td|/th)[^>]*>", "\n", t)
    return [x for x in (re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", l))).strip() for l in t.split("\n")) if x]


def main():
    L = lines(ifbb.get(URL))
    divs, i = {}, 0
    norm = lambda s: s.lower().replace("\u2019", "'").strip()
    while i < len(L):
        d = HEADS.get(norm(L[i]))
        if d and d not in divs:
            j = i + 1
            while j < len(L) and j < i + 4 and L[j].upper() != "NAME":
                j += 1
            if j < len(L) and L[j].upper() == "NAME" and L[j + 1].upper() == "COUNTRY":
                pts = L[j + 2].upper().startswith("QUALIFIED")
                j += 3 if pts else 2
                rows, step = [], 3 if pts else 2
                while j + step - 1 < len(L):
                    row = L[j:j + step]
                    if row[0].startswith("*") or norm(row[0]) in HEADS or re.search(r"olympia$", norm(row[0])):
                        break
                    q = "Q" if not pts or norm(row[2]).startswith("qualified") else int(row[2]) if row[2].isdigit() else None
                    if q is None:
                        break
                    rows.append([row[0].strip("* "), row[1], q, 1 if row[0].rstrip().endswith("*") and not row[0].rstrip().endswith("**") else 0])
                    j += step
                if rows:
                    divs[d] = rows
                    i = j
                    continue
        i += 1
    if len(divs) < 4:
        print(f"page not understood ({list(divs)}); olympia.json left as it is", file=sys.stderr)
        return 0
    OUT.write_text(json.dumps({"updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "source": "IFBB Pro League", "year": YEAR,
                               "from": "2026-08-31", "to": "2027-09-12", "url": URL, "rulesUrl": RULES, "divs": divs}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("wrote olympia.json:", {d: (sum(r[2] == "Q" for r in v), len(v)) for d, v in divs.items()})
    return 0


if __name__ == "__main__":
    sys.exit(main())
