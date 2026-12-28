"""Shared helpers for the robots that read the official IFBB Pro League site (standard library only)."""
import html
import re
import sys
import time
import urllib.request

UA = "Mozilla/5.0 (compatible; results-reader/1.0)"
PAUSE = 1.2  # seconds between requests: one page at a time


def get(url, tries=3):
    err = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=45) as r:
                time.sleep(PAUSE)
                return r.read().decode("utf-8", "ignore")
        except Exception as e:  # network hiccup: wait and try again
            err = e
            time.sleep(4 * (i + 1))
    print(f"failed {url}: {err}", file=sys.stderr)
    return ""


def clean(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s or ""))).strip()


def division(label):
    """App division id for an official class name; None for the classes the app does not use (men's open classes only)."""
    u = label.upper().replace("\u2019", "'")
    parts = re.split(r"\s[\u2013-]\s", u)
    cls = parts[-1] if len(parts) > 1 else "OPEN"
    if cls.strip() != "OPEN" or re.search(r"BIKINI|FIGURE|WELLNESS|WOMEN|FITNESS|FIT MODEL|MS\.?\s", u):
        return None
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


def results(page):
    """Official placings on a competition page: {division: [[place, name, country], ...]}."""
    out = {}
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
            out[d] = sorted(rows)
    return out
