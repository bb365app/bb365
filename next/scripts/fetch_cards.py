"""Pro card robot.

Reads the official "Pro Card Winners" page of the IFBB Pro League and writes data/cards.json: every man who earned the
right to compete as a professional, with his class, his country and the show where he earned it. Men's classes only.

  {"updated", "url", "shows": [[place, "YYYY-MM-DD", tests still awaited 1 | 0, [[name, country code, division], ...]], ...]}

At natural contests the league marks in red the shows whose drug tests are not back yet; the app says so.
The league may start the page afresh each year, so years no longer on it are kept. A year on the page always replaces ours:
a name the league takes off goes from the app too. If the page can't be read, or shrinks oddly, the file is left as it is.
Standard library only.
"""
import json
import re
import sys
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ifbb  # noqa: E402
from make_data import ISO  # noqa: E402

OUT = Path(__file__).resolve().parent.parent / "data" / "cards.json"
URL = "https://www.ifbbpro.com/pro-card-winners/"
DIVS = {"men's bodybuilding": "open", "men's open bodybuilding": "open", "bodybuilding": "open", "men's 212 bodybuilding": "212", "men's 212": "212", "212 bodybuilding": "212", "classic physique": "classic",
        "men's classic physique": "classic", "men's physique": "physique", "men's wheelchair": "wheelchair", "wheelchair": "wheelchair", "men's wheelchair bodybuilding": "wheelchair"}
WHEN = re.compile(r"^(.*?)\s*[,\u2013\u2014-]\s*([A-Z][a-z]+ \d{1,2}(?:\s*[-\u2013]\s*\d{1,2})?,? 20\d\d)$")


def day(s):
    m = re.match(r"([A-Za-z]+) (\d{1,2}).*?(20\d\d)$", s)
    for f in ("%B %d %Y", "%b %d %Y"):
        try:
            return datetime.strptime(f"{m[1]} {m[2]} {m[3]}", f).strftime("%Y-%m-%d")
        except ValueError:
            pass
    return ""


def parse(page):
    shows, other, odd, cur, div = [], Counter(), [], None, None
    for tr in re.findall(r"(?is)<tr\b.*?</tr>", page):
        cells = [ifbb.clean(c) for c in re.findall(r"(?is)<t[dh]\b[^>]*>(.*?)</t[dh]>", tr)]
        text = " ".join(c for c in cells if c)
        m = WHEN.match(text)
        if m and day(m[2]):
            cur, div = [re.sub(r"\s+,", ",", m[1]).strip(" ,"), day(m[2]), 0, []], None
            shows.append(cur)
        elif not cur or not text or text.upper().startswith("DIVISION"):
            continue
        elif "natural contest" in text.lower():
            cur[2] = 1 if re.search(r"color:\s*(red|#f00|#ff0000)", tr, re.I) else 0
        elif len(cells) >= 3:
            if cells[0]:
                k = cells[0].replace("\u2019", "'").lower()
                div = DIVS.get(k, "")
                if not div:
                    other[cells[0]] += 1
            if div and cells[1]:
                cur[3].append([cells[1], ISO.get(cells[2].lower(), cells[2]), div])
        else:
            odd.append(text)
    return [s for s in shows if s[3]], other, odd


def main():
    page = Path(sys.argv[1]).read_text(encoding="utf-8") if len(sys.argv) > 1 else ifbb.get(URL)
    shows, other, odd = parse(page)
    old = json.loads(OUT.read_text(encoding="utf-8"))["shows"] if OUT.exists() else []
    years = {s[1][:4] for s in shows}
    men = lambda L: sum(len(s[3]) for s in L)  # noqa: E731
    before = [s for s in old if s[1][:4] in years]
    if not shows or men(shows) < .6 * men(before):
        print(f"left as it is: {men(shows)} men read, {men(before)} before", file=sys.stderr)
        return 1
    shows += [s for s in old if s[1][:4] not in years]
    shows.sort(key=lambda s: (s[1], s[0]), reverse=True)
    OUT.write_text(json.dumps({"updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "url": URL, "shows": shows}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"cards.json: {len(shows)} shows, {men(shows)} men, {sum(s[2] for s in shows)} shows awaiting tests; not used: {dict(other)}; odd rows: {odd[:8]}")
    print("no country code:", sorted({p[0] + '|' + p[1] for s in shows for p in s[3] if len(p[1]) != 2})[:20])
    return 0


if __name__ == "__main__":
    sys.exit(main())
