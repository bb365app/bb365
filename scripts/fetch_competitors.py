"""BB365 competitors robot.

For every upcoming men's pro show in events.json (starting within WINDOW_DAYS), finds the show's page on the
official IFBB Pro League site and reads its Competitor List. After a show, reads the official Results on the
same page, so predictions are scored from the official placings.

Writes competitors.json:
  {"updated": "...", "source": "IFBB Pro League",
   "events": {"<event name as in events.json>": {"url", "start", "divs": {"212": [[name, country], ...]},
                                                 "results": {"212": [[place, name, country], ...]}}}}
Only the open men's classes are used (Open, 212, Classic Physique, Men's Physique, Wheelchair); women's,
masters and other classes are skipped. A show is kept for KEEP_DAYS after it starts so its results can arrive.
If nothing can be read, competitors.json is left as it is. Uses only the Python standard library.
"""
import html
import json
import re
import sys
import time
import urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "competitors.json"
EVENTS = ROOT / "events.json"
SITEMAP = "https://www.ifbbpro.com/tribe_events-sitemap.xml"
UA = "Mozilla/5.0 (compatible; BB365-results-bot/1.0; +https://bb365app.github.io/bb365/)"
WINDOW_DAYS = 14   # read competitor lists for shows starting within two weeks
KEEP_DAYS = 14     # keep a show this long after it starts, waiting for its results
SKIP_WORDS = {"pro", "show", "the", "of", "and", "ifbb"}
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]


def get(url):
    for i in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=45) as r:
                time.sleep(1.0)
                return r.read().decode("utf-8", "ignore")
        except Exception as e:  # network hiccup: wait and try again
            err = e
            time.sleep(4 * (i + 1))
    print(f"failed {url}: {err}", file=sys.stderr)
    return ""


def clean(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s or ""))).strip()


def division(label):
    """App division id for an official class name, or None for classes we do not use."""
    u = label.upper().replace("\u2019", "'")
    parts = re.split(r"\s[\u2013-]\s", u)
    cls = parts[-1] if len(parts) > 1 else "OPEN"  # "MEN'S CLASSIC PHYSIQUE – OPEN": the class after the dash
    if cls.strip() != "OPEN" or re.search(r"BIKINI|FIGURE|WELLNESS|WOMEN|FITNESS|MS\.?\s", u):
        return None  # only the open class of the men's divisions
    if "WHEELCHAIR" in u:
        return "wheelchair"
    if "212" in u:
        return "212"
    if "CLASSIC" in u:
        return "classic"
    if "PHYSIQUE" in u:
        return "physique"
    if "BODYBUILDING" in u:
        return "open"
    return None


def parse_page(page):
    """Competitor list and results, by division."""
    divs, results = {}, {}
    for table in re.findall(r'<table id="mwCompetitorListTable".*?</table>', page, flags=re.S):  # one table per class
        cur = None
        for tr in re.findall(r"<tr\b.*?</tr>", table, flags=re.S):
            if 'class="className"' in tr:
                cur = division(clean(tr))
                if cur:
                    divs.setdefault(cur, [])
            elif cur and 'columnHeaders' not in tr:
                cells = [clean(c) for c in re.findall(r"<td\b.*?</td>", tr, flags=re.S)]
                if len(cells) >= 2 and cells[0]:
                    divs[cur].append([cells[0], cells[1]])
    for t in re.findall(r'<table id="mwResultListTable_Desktop".*?</table>', page, flags=re.S):
        head = re.search(r'class="className"[^>]*>(.*?)</td>', t, flags=re.S)
        d = division(clean(head.group(1))) if head else None
        if not d:
            continue
        rows = []
        for tr in re.findall(r"<tr\b.*?</tr>", t, flags=re.S):
            name = re.findall(r'class="compDetails">(.*?)</td>', tr, flags=re.S)
            place = re.search(r'class="placingValue">(.*?)</td>', tr, flags=re.S)
            if len(name) >= 2 and place and clean(place.group(1)).isdigit():
                rows.append([int(clean(place.group(1))), clean(name[0]), clean(name[1])])
        if rows:
            results[d] = sorted(rows)
    return divs, results


def long_date(iso):
    d = date.fromisoformat(iso)
    return f"{MONTHS[d.month - 1]} {d.day}, {d.year}"


def find_page(name, start, urls):
    """The competition page whose slug carries the show's words and whose text names its start date."""
    year = start[:4]
    words = [w for w in re.sub(r"[^a-z0-9 ]", " ", name.lower()).split() if w not in SKIP_WORDS and w != year]
    cands = [u for u in urls if f"/{year}-" in u and all(w in u for w in words) and not re.search(r"qualifier|regional|championship|amateur", u)]
    for u in sorted(cands, key=len)[:8]:
        page = get(u)
        if page and (start in page or long_date(start) in page):  # the page states its start date one way or the other
            return u, page
    return None, ""


def main():
    today = datetime.now(timezone.utc).date()
    try:
        events = json.loads(EVENTS.read_text(encoding="utf-8")).get("events", [])
    except Exception as e:
        print(f"events.json unreadable: {e}", file=sys.stderr)
        return 1
    try:
        old = json.loads(OUT.read_text(encoding="utf-8")).get("events", {})
    except Exception:
        old = {}
    targets = {}
    for e in events:
        s = e.get("start", "")
        if re.match(r"^\d{4}-\d\d-\d\d$", s) and 0 <= (date.fromisoformat(s) - today).days <= WINDOW_DAYS:
            for show in e.get("shows") or [e["name"]]:
                targets[show] = {"start": s, "url": (old.get(show) or {}).get("url")}
    for name, o in old.items():  # shows already run: keep looking for their results
        if name not in targets and o.get("start") and (today - date.fromisoformat(o["start"])).days <= KEEP_DAYS:
            targets[name] = {"start": o["start"], "url": o.get("url")}
    if not targets:
        print("no shows in the window")
    sitemap = get(SITEMAP)
    urls = re.findall(r"<loc>(https://www\.ifbbpro\.com/competition/[a-z0-9-]+/)</loc>", sitemap)
    out = {}
    for name, t in sorted(targets.items(), key=lambda x: x[1]["start"]):
        url, page = (t["url"], get(t["url"])) if t["url"] else find_page(name, t["start"], urls)
        if not page:
            if name in old:
                out[name] = old[name]
            print(f"{name}: page not found")
            continue
        divs, results = parse_page(page)
        prev = old.get(name, {})
        out[name] = {"url": url, "start": t["start"], "divs": divs or prev.get("divs", {}), "results": results or prev.get("results", {})}
        print(f"{name}: {url} | " + ", ".join(f"{d} {len(v)}" for d, v in divs.items()) + (f" | results {', '.join(results)}" if results else ""))
    if not out and old:
        print("nothing read; competitors.json left as it is", file=sys.stderr)
        return 0
    data = {"updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "source": "IFBB Pro League", "events": out}
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"wrote {OUT.name}: {len(out)} shows")
    return 0


if __name__ == "__main__":
    sys.exit(main())
