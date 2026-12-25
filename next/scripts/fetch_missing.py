"""Top athletes the weekly athletes robot leaves out.

scripts/fetch_athletes.py asks the Fitness Volt database for men only, but some pages there leave the gender field
empty (Samir Bannout, Ramon Rocha Queiroz, Kamal Elgargni...), so those men never reach athletes.json. This script
reads the same list without the filter and keeps an athlete only when his page shows men's divisions and nothing else.

Writes data/athletes_extra.json, in the same shape as athletes.json. One request at a time with a pause.
"""
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import fetch_athletes as fa  # noqa: E402

fa.UA = "Mozilla/5.0 (compatible; results-reader/1.0)"
CHAMPIONS = ["larry-scott", "samir-bannout", "kamal-elgargni", "mike-sommerfeld", "gabriele-andriulli", "ramon-rocha-queiroz"]
DIVS = {"mens-open": 2, "classic-physique": 1, "mens-physique": 1, "mens-wheelchair": 1}  # pages of 100, most wins first
OUT = HERE.parent / "data" / "athletes_extra.json"


def main():
    have = {a["id"] for a in json.loads((ROOT / "athletes.json").read_text(encoding="utf-8"))["athletes"]}
    todo = list(CHAMPIONS)
    for div, pages in DIVS.items():
        for p in range(1, pages + 1):
            page = fa.get(f"{fa.BASE}?division={div}&sort=wins&order=DESC&per_page=100&pg={p}")
            rows = [re.search(r'href="https://fitnessvolt\.com/bodybuilding/athletes/([a-z0-9-]+)/"', r) for r in re.findall(r"<tr\b.*?</tr>", page, flags=re.S)]
            found = list(dict.fromkeys(m.group(1) for m in rows if m))
            new = [s for s in found if s not in have and s not in todo]
            print(div, p, len(found), "rows,", len(new), "to check", flush=True)
            todo += new
    seen = {}
    if OUT.exists():
        seen = {a["id"]: a for a in json.loads(OUT.read_text(encoding="utf-8"))["athletes"]}
    glance, out = fa.glance, []
    for s in todo:
        if s in seen:
            out.append(seen[s])
            continue
        gender = {}

        def spy(text, label):
            v = glance(text, label)
            if label == "Gender":
                gender["v"] = v
                return "Male" if v in ("", "Male") else v
            return v

        fa.glance = spy
        a = fa.athlete(s)
        if not a or (gender.get("v") == "" and not any(r[3].startswith("Men's") for r in a["rows"])):
            continue
        out.append(a)
        print(len(out), a["name"], a["country"], len(a["rows"]), "wins", sum(r[4] == 1 for r in a["rows"]), flush=True)
        OUT.write_text(json.dumps({"updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "source": "Fitness Volt", "athletes": out}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("done", len(out), "of", len(todo))
    return 0


if __name__ == "__main__":
    sys.exit(main())
