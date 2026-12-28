"""Season results robot.

Reads every competition page of the official IFBB Pro League site for the running season and writes season.json:
the full official placings of every men's pro show (Open, 212, Classic Physique, Men's Physique, Wheelchair).
Women's, masters and amateur classes are not read. Each show keeps the link of its official page.

  {"updated", "source", "sourceUrl", "from", "shows": [{"n": name, "s": start date, "p": place, "u": url,
                                                        "r": {"classic": [[place, name, country], ...]}}]}

Run again any time: shows already read and older than SETTLED_DAYS are kept, only new or recent pages are read.
If nothing can be read, season.json is left as it is. Standard library only.
"""
import json
import re
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ifbb  # noqa: E402

OUT = Path(__file__).resolve().parent.parent / "data" / "season.json"
SITEMAP = "https://www.ifbbpro.com/tribe_events-sitemap.xml"
FROM = "2026-01-01"
SETTLED_DAYS = 21


def main():
    today = datetime.now(timezone.utc).date()
    try:
        old = json.loads(OUT.read_text(encoding="utf-8"))
    except Exception:
        old = {"shows": [], "skip": {}}
    have = {s["u"]: s for s in old.get("shows", [])}
    skip = dict(old.get("skip", {}))  # pages without men's pro results: url -> last look
    urls = re.findall(r"<loc>(https://www\.ifbbpro\.com/competition/[a-z0-9-]+/)</loc>", ifbb.get(SITEMAP))
    years = {str(y) for y in range(int(FROM[:4]), today.year + 1)}
    urls = [u for u in urls if u.split("/competition/")[1][:4] in years and "qualifier" not in u]
    if not urls:
        print("sitemap unreadable; season.json left as it is", file=sys.stderr)
        return 0
    limit = (today - timedelta(days=SETTLED_DAYS)).isoformat()
    n = 0
    for u in urls:
        if u in have and have[u]["s"] < limit:
            continue
        if u in skip and skip[u] > (today - timedelta(days=5)).isoformat():
            continue
        page = ifbb.get(u)
        n += 1
        start = re.search(r'tribe-events-start-date[^>]*title="(\d{4}-\d\d-\d\d)"', page)
        r = ifbb.results(page) if page else {}
        if not start or not r or start.group(1) < FROM or date.fromisoformat(start.group(1)) > today:
            skip[u] = today.isoformat()
            continue
        name = ifbb.clean(re.search(r"<title>(.*?)</title>", page, re.S).group(1)).replace(" - IFBB Pro", "")
        loc = ifbb.clean((re.search(r'tribe-locality">(.*?)</span>', page, re.S) or [None, ""])[1])
        reg = ifbb.clean((re.search(r'tribe-events-abbr tribe-region[^>]*>(.*?)</abbr>', page, re.S) or [None, ""])[1])
        ctry = ifbb.clean((re.search(r'tribe-country-name">(.*?)</span>', page, re.S) or [None, ""])[1])
        place = ", ".join(dict.fromkeys(x for x in (loc, reg, ctry) if x))
        have[u] = {"n": name, "s": start.group(1), "p": place, "u": u, "r": r}
        skip.pop(u, None)
        print(start.group(1), name, "|", place, "|", {d: len(v) for d, v in r.items()}, flush=True)
    if not have:
        print("nothing read; season.json left as it is", file=sys.stderr)
        return 0
    shows = sorted(have.values(), key=lambda s: (s["s"], s["n"]), reverse=True)
    OUT.write_text(json.dumps({"updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "source": "IFBB Pro League",
                               "sourceUrl": "https://www.ifbbpro.com/results/", "from": FROM, "shows": shows, "skip": skip},
                              ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"wrote {OUT.name}: {len(shows)} shows ({n} pages read)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
