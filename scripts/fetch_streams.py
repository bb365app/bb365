"""BB365 streams robot.

Finds official live-stream links for the men's pro shows in events.json and events_manual.json.
Source: NPC News Online (the IFBB Pro League's official news site), which publishes a "Live Stream" post for
the shows it broadcasts. The robot searches those posts, matches each one to a show by its name and year,
and takes the stream link from the post (a YouTube video, or the NPC News player on play.webvideocore.net).

Writes streams_auto.json: {"updated": "...", "source": "NPC News Online", "streams": {"<event id>": {"url", "post"}}}
Links added by hand (the admin panel, or streams.json) always win over the robot's links in the app.
Only shows that are live or start within WINDOW_DAYS are looked at; a show is dropped KEEP_DAYS after it ends.
If nothing can be read, streams_auto.json is left as it is. Uses only the Python standard library.

Test on saved copies:  python scripts/fetch_streams.py --feed saved_feed.xml --post saved_post.html
"""
import html
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "streams_auto.json"
EVENT_FILES = [ROOT / "events.json", ROOT / "events_manual.json"]
FEEDS = [
    "https://npcnewsonline.com/?s=live+stream&feed=rss2",
    "https://npcnewsonline.com/?s=livestream&feed=rss2",
    "https://npcnewsonline.com/feed/",
]
UA = "Mozilla/5.0 (compatible; BB365-streams-bot/1.0; +https://bb365app.github.io/bb365/)"
WINDOW_DAYS = 3
KEEP_DAYS = 2
SKIP_WORDS = {"pro", "show", "the", "of", "and", "ifbb", "npc", "classic", "championships", "championship", "cup", "live", "stream", "livestream", "day", "one", "two", "finals", "prejudging", "friday", "saturday", "sunday"}
STREAM_RX = [
    re.compile(r"https://(?:www\.|m\.)?youtube\.com/(?:watch\?v=|live/|embed/)[\w-]{11}[^\s\"'<>]*"),
    re.compile(r"https://youtu\.be/[\w-]{11}"),
    re.compile(r"https://play\.webvideocore\.net/[^\s\"'<>]+"),
]


def get(url):
    for i in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=45) as r:
                time.sleep(1.0)
                return r.read().decode("utf-8", "replace")
        except Exception as e:  # network trouble: try again, then give up quietly
            print(f"  could not read {url}: {e}")
            time.sleep(3 * (i + 1))
    return None


def words(text):
    t = html.unescape(text).lower().replace("’", "'")
    t = re.sub(r"[^a-z0-9 ]+", " ", t)
    return [w for w in t.split() if w]


def key_words(name):
    """The words that identify a show: 'Saudi Arabia Pro 2026' -> ({'saudi', 'arabia'}, '2026')."""
    ws = words(name)
    year = next((w for w in ws if re.fullmatch(r"20\d\d", w)), "")
    keys = {w for w in ws if w not in SKIP_WORDS and not re.fullmatch(r"20\d\d", w)}
    return keys, year


def parse_day(s):
    try:
        return date.fromisoformat(str(s)[:10])
    except Exception:
        return None


def shows_to_check(today):
    out = []
    for f in EVENT_FILES:
        try:
            data = json.loads(f.read_text(encoding="utf-8"))
        except Exception:
            continue
        for e in data.get("events", []):
            start = parse_day(e.get("start"))
            end = parse_day(e.get("end")) or start
            if not start or not isinstance(e.get("id"), str) or not isinstance(e.get("name"), str):
                continue
            if start - timedelta(days=WINDOW_DAYS) <= today <= end + timedelta(days=KEEP_DAYS):
                keys, year = key_words(e["name"])
                if keys:
                    out.append({"id": e["id"], "name": e["name"], "keys": keys, "year": year or str(start.year), "end": end})
    return out


def stream_posts(feeds_xml):
    """(title, link) of every 'live stream' post in the feeds."""
    seen, out = set(), []
    for xml in feeds_xml:
        for item in re.findall(r"<item>(.*?)</item>", xml or "", flags=re.S):
            t = re.search(r"<title>(.*?)</title>", item, flags=re.S)
            l = re.search(r"<link>(.*?)</link>", item, flags=re.S)
            if not t or not l:
                continue
            title = html.unescape(re.sub(r"<!\[CDATA\[|\]\]>", "", t.group(1))).strip()
            link = html.unescape(l.group(1)).strip()
            if not re.search(r"live\s*-?\s*stream", title, flags=re.I) or not link.startswith("https://npcnewsonline.com/") or link in seen:
                continue
            seen.add(link)
            out.append((title, link))
    return out


def match(show, title):
    ws = set(words(title))
    return show["year"] in ws and show["keys"] <= ws


def stream_link(page):
    page = html.unescape(page or "")
    body = page.split("<article", 1)[-1]  # the post itself, not the site menus
    for rx in STREAM_RX:
        m = rx.search(body)
        if m:
            u = m.group(0).rstrip(".,);")
            emb = re.match(r"https://(?:www\.)?youtube\.com/embed/([\w-]{11})", u)
            return f"https://www.youtube.com/watch?v={emb.group(1)}" if emb else u
    return ""


def main(argv):
    test_feed = argv[argv.index("--feed") + 1] if "--feed" in argv else None
    test_post = argv[argv.index("--post") + 1] if "--post" in argv else None
    today = datetime.now(timezone.utc).date()
    shows = shows_to_check(today)
    try:
        old = json.loads(OUT.read_text(encoding="utf-8")).get("streams", {})
    except Exception:
        old = {}
    live_ids = {s["id"] for s in shows}
    streams = {k: v for k, v in old.items() if k in live_ids}  # drop shows that are over
    if not shows and not test_feed:
        print("No show is live or about to start.")
    else:
        feeds = [Path(test_feed).read_text(encoding="utf-8")] if test_feed else [get(u) for u in FEEDS]
        if not any(feeds):
            print("Could not read NPC News Online; streams_auto.json left as it is.")
            return 0
        posts = stream_posts(feeds)
        print(f"{len(posts)} live-stream posts, {len(shows)} shows to check")
        for s in shows:
            for title, link in posts:
                if not match(s, title):
                    continue
                page = Path(test_post).read_text(encoding="utf-8") if test_post else get(link)
                u = stream_link(page)
                if u:
                    streams[s["id"]] = {"url": u, "post": link}
                    print(f"  {s['name']}: {u}")
                    break
    out = {"updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "source": "NPC News Online", "streams": streams}
    if old == streams and OUT.exists():
        print("No change.")
        return 0
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"Saved {len(streams)} stream links.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
