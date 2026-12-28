"""Arabic for everything the app shows by name: data/ar.json.

  names   whole names written by hand (the live app's list + names_fix.txt)
  parts   one entry per name part ("andrew" -> "أندرو"), so a new athlete is readable the day he appears
  places  cities, states and countries as the sources write them
  words   the words show names are made of

The app joins them (src/js/names.js). The admin panel can still correct any single name.
"""
import json
import re
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
DATA = HERE.parent / "data"


def pairs(f):
    return dict(x.split("=", 1) for l in (HERE / f).read_text(encoding="utf-8").splitlines() for x in l.split("|") if "=" in x)


def norm(t):
    return "".join(c for c in unicodedata.normalize("NFD", t.lower()) if not unicodedata.combining(c)).replace("’", "'")


def split(n):
    return [t for t in re.split(r"[\s\-]+", norm(n)) if t.strip(".'(),\"")]


def main():
    old = json.loads((HERE.parent.parent / "athletes_ar.json").read_text(encoding="utf-8"))
    known = defaultdict(Counter)
    for en, ar in old["names"].items():
        a, b = split(en), re.split(r"[\s\-]+", ar)
        if len(a) == len(b):
            for x, y in zip(a, b):
                known[x][y] += 1
    parts = {k: v.most_common(1)[0][0] for k, v in known.items()}
    parts.update({k: re.sub(r"^عبد_ال", "عبدال", v).replace("_", " ") for k, v in pairs("names_ar.txt").items()})
    parts.update({"al": "ال", "el": "ال", "abdul": "عبدال", "aziz": "عزيز", "murshedi": "المرشدي", "de": "دي", "van": "فان", "der": "دير", "jr": "جونيور", "jr.": "جونيور"})
    parts = {k: v for k, v in sorted(parts.items()) if k not in {"(andrew", "jacked)"}}
    names = {**old["names"], **pairs("names_fix.txt")}
    words = {**old["words"], **pairs("words_ar.txt")}
    words = {k: v for k, v in words.items() if k != v}
    (DATA / "ar.json").write_text(json.dumps({"names": names, "parts": parts, "places": pairs("places_ar.txt"), "words": words, "divs": old["divisions"]}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(len(names), "names,", len(parts), "parts,", len(words), "words,", (DATA / "ar.json").stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
