"""Joins the two result sources into one small file for the app: data/people.json.

  * season.json    official placings of the running season, from the IFBB Pro League site
  * athletes.json  career records from the Fitness Volt database (a media database, not an official one)

When both have the same placing, the official one is kept. The two sources spell some names differently, so athletes are
matched in two steps: the same name, or the same place in the same division of the same show with a similar name.

  {"updated", "sources": [...],
   "divs":     ["open", "212", "classic", "physique", "wheelchair", "Men's Physique (Masters 40+)", ...],
   "contests": [[name, year, "YYYY-MM-DD" | "", place, link part, official 1 | 0], ...],
   "people":   [[id, name, country code, division index, has a Fitness Volt page 1 | 0, [contest, division, place | 0, ...]], ...]}

Standard library only.
"""
import json
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from datetime import datetime, timezone
from difflib import SequenceMatcher
from pathlib import Path

HERE = Path(__file__).resolve().parent
DATA = HERE.parent / "data"
ROOT = HERE.parent.parent
KNOWN_AS = {"andrew-jacked": "Andrew Jacked"}  # the stage name people know
APART = {"ahmed-mohamed"}  # one name, more than one man: one page per show
SAME = {}  # checked by hand: two spellings, one man
TWIN = {"2026-marrakech-pro": "2026-marrekech-pro", "huanji-china-pro-hangzhou-2026": "2026-huanji-china-pro-6"}  # one show, two addresses
MAIN = {"Men's Open Bodybuilding": "open", "Men's 212 Bodybuilding": "212", "Men's Classic Physique": "classic", "Men's Physique": "physique", "Men's Wheelchair": "wheelchair", "Wheelchair": "wheelchair"}
ISO = {}
for part in """Netherlands Antilles CW|Malawi MW|USA US|United States US|UK GB|United Kingdom GB|England GB|Scotland GB|Wales GB|Northern Ireland GB|Kuwait KW|Saudi Arabia SA|UAE AE|United Arab Emirates AE|Bahrain BH|Oman OM|Qatar QA|Brazil BR|China CN|Taiwan, China TW|Taiwan TW|Hong Kong, China HK|Hong Kong HK|Macau, China MO|Macau MO|Germany DE|South Korea KR|Korea KR|Italy IT|Spain ES|Canada CA|Japan JP|Mexico MX|India IN|France FR|Netherlands NL|Poland PL|Portugal PT|Russia RU|Ukraine UA|Romania RO|Bulgaria BG|Czech Republic CZ|Czechia CZ|Slovakia SK|Slovenia SI|Croatia HR|Serbia RS|Bosnia and Herzegovina BA|Bosnia & Herzegovina BA|Montenegro ME|North Macedonia MK|Macedonia MK|Albania AL|Kosovo XK|Greece GR|Cyprus CY|Turkey TR|Turkiye TR|Türkiye TR|Hungary HU|Austria AT|Switzerland CH|Belgium BE|Luxembourg LU|Ireland IE|Denmark DK|Sweden SE|Norway NO|Finland FI|Iceland IS|Estonia EE|Latvia LV|Lithuania LT|Belarus BY|Moldova MD|Georgia GE|Armenia AM|Azerbaijan AZ|Kazakhstan KZ|Uzbekistan UZ|Kyrgyzstan KG|Tajikistan TJ|Turkmenistan TM|Mongolia MN|Iran IR|Iraq IQ|Syria SY|Lebanon LB|Jordan JO|Palestine PS|Israel IL|Yemen YE|Egypt EG|Libya LY|Tunisia TN|Algeria DZ|Morocco MA|Sudan SD|South Sudan SS|Mauritania MR|Somalia SO|Ethiopia ET|Eritrea ER|Kenya KE|Uganda UG|Tanzania TZ|Rwanda RW|Nigeria NG|Ghana GH|Ivory Coast CI|Cote d'Ivoire CI|Senegal SN|Mali ML|Cameroon CM|Congo CG|Democratic Republic of the Congo CD|DR Congo CD|Angola AO|Benin BJ|Togo TG|Gambia GM|Guinea GN|Sierra Leone SL|Liberia LR|Burkina Faso BF|Niger NE|Gabon GA|Zambia ZM|Zimbabwe ZW|Botswana BW|Namibia NA|Mozambique MZ|Madagascar MG|Mauritius MU|Seychelles SC|Cape Verde CV|South Africa ZA|Australia AU|New Zealand NZ|Fiji FJ|Samoa WS|Tonga TO|Tahiti PF|French Polynesia PF|New Caledonia NC|Guam GU|Papua New Guinea PG|Philippines PH|Indonesia ID|Malaysia MY|Singapore SG|Thailand TH|Vietnam VN|Cambodia KH|Laos LA|Myanmar MM|Brunei BN|Sri Lanka LK|Nepal NP|Bangladesh BD|Pakistan PK|Afghanistan AF|Maldives MV|Bhutan BT|Argentina AR|Chile CL|Colombia CO|Peru PE|Venezuela VE|Ecuador EC|Bolivia BO|Paraguay PY|Uruguay UY|Guyana GY|Suriname SR|French Guiana GF|Panama PA|Costa Rica CR|Guatemala GT|Honduras HN|El Salvador SV|Nicaragua NI|Belize BZ|Dominican Republic DO|Puerto Rico PR|Cuba CU|Jamaica JM|Haiti HT|Bahamas BS|Barbados BB|Trinidad and Tobago TT|Trinidad & Tobago TT|Saint Lucia LC|St. Lucia LC|Grenada GD|Dominica DM|Antigua and Barbuda AG|Saint Vincent and the Grenadines VC|St. Vincent VC|Saint Kitts and Nevis KN|Aruba AW|Curacao CW|Curaçao CW|Bermuda BM|Cayman Islands KY|US Virgin Islands VI|U.S. Virgin Islands VI|Virgin Islands VI|British Virgin Islands VG|Martinique MQ|Guadeloupe GP|Reunion RE|Malta MT|Monaco MC|Andorra AD|San Marino SM|Liechtenstein LI|Turks and Caicos TC|Sint Maarten SX""".split("|"):
    n, c = part.rsplit(" ", 1)
    ISO[n.lower()] = c


def aslug(n):
    n = unicodedata.normalize("NFD", str(n).lower())
    return re.sub(r"[^a-z0-9]+", "-", "".join(c for c in n if not unicodedata.combining(c))).strip("-")


TIDY = [(r"^\d{4}\s+", ""), (r"Joe Weider.s OLYMPIA Fitness & Performance Weekend", "Mr. Olympia"), (r"^(IFBB|Musclecontet)\s+", lambda m: "" if m[1] == "IFBB" else "Musclecontest "),
        (r"^(212|Classic Physique|Men.s Physique|Wheelchair) Olympia$", "Mr. Olympia"), (r"^Olympia - Masters$|^Masters Olympia Pro$", "Masters Olympia"), (r"Arnold Classic XXXVIII", "Arnold Classic"),
        (r"\s+Pro (Show|Championships?|Supershow)$", " Pro"), (r"Grishini", "Grishina"), (r"\s+", " ")]


def tidy(name):
    for a, b in TIDY:
        name = re.sub(a, b, name.strip())
    return name.strip()


def words(name):
    n = aslug(re.sub(r"\b(19|20)\d\d\b", "", name)).split("-")
    return {w for w in n if w not in {"pro", "show", "the", "of", "and", "ifbb", "s", "championships", "championship", "weekend", "joe", "weider", "fitness", "performance"}}


def like(a, b):
    x, y = aslug(a).split("-"), aslug(b).split("-")
    share = len(set(x) & set(y)) / max(1, min(len(x), len(y)))
    return max(share, SequenceMatcher(None, "".join(sorted(x)), "".join(sorted(y))).ratio())


def main():
    season = json.loads((DATA / "season.json").read_text(encoding="utf-8"))
    fv = json.loads((ROOT / "athletes.json").read_text(encoding="utf-8"))
    extra = DATA / "athletes_extra.json"
    if extra.exists():
        have = {a["id"] for a in fv["athletes"]}
        fv["athletes"] += [a for a in json.loads(extra.read_text(encoding="utf-8"))["athletes"] if a["id"] not in have]
    unknown = Counter()

    def iso(c):
        k = ISO.get(str(c or "").strip().lower(), "")
        if c and not k:
            unknown[c] += 1
        return k

    divs = ["open", "212", "classic", "physique", "wheelchair"]
    dix = {d: i for i, d in enumerate(divs)}

    def div(d):
        d = re.sub(r"\((?:Ifbb )?Pro ?(.*?)\)$", r"(\1)", d).replace(" ()", "").replace("Men's Wheelchair (Bodybuilding)", "Men's Wheelchair")
        d = MAIN.get(d, d)
        if d not in dix:
            dix[d] = len(divs)
            divs.append(d)
        return dix[d]

    contests, cix = [], {}

    def contest(key, row):
        if key not in cix:
            cix[key] = len(contests)
            contests.append(row)
        return cix[key]

    people = {}
    # 1. Fitness Volt careers
    fvc = defaultdict(list)  # (year, slug) -> [(div, place, athlete id)]
    for a in fv["athletes"]:
        rows = []
        for y, c, slug, d, pl in a["rows"]:
            y = int(y)
            rows.append([(y, slug or aslug(c)), tidy(c), y, slug or "", div(d), pl if isinstance(pl, int) and pl > 0 else 0])
            fvc[(y, slug or aslug(c))].append((div(d), rows[-1][5], a["id"], c))
        people[a["id"]] = {"id": a["id"], "name": KNOWN_AS.get(a["id"], a["name"]), "c": iso(a.get("country")), "d": a.get("div", ""), "fv": 1, "fvrows": rows, "rows": []}
    # 2. which Fitness Volt contest is which official show
    link, alias = {}, {}  # Fitness Volt (year, slug) -> official slug; official spelling -> athlete
    shows = season["shows"]
    off = lambda s: s["u"].rstrip("/").rsplit("/", 1)[1]
    bag = lambda t: frozenset(t.split("-")) - {"and", "the", ""}
    exact = {off(s): [k for k in fvc if k[0] == int(s["s"][:4]) and (bag(k[1]) == bag(off(s)) or TWIN.get(k[1]) == off(s))] for s in shows}
    taken = {k for v in exact.values() for k in v}
    for s in shows:
        y, w = int(s["s"][:4]), words(s["n"])
        place = {(dix[d], r[0]): r[1] for d, rr in s["r"].items() for r in rr}
        byname = {(dix[d], aslug(r[1])): r[0] for d, rr in s["r"].items() for r in rr}
        hits, best = exact[off(s)], None
        for key, rr in fvc.items():
            if hits or key[0] != y or key in link or key in taken:
                continue
            hit = sum(1 for d, p, i, c in rr if p and (d, p) in place and like(people[i]["name"], place[(d, p)]) > .72)
            w2 = words(rr[0][3])
            score = hit / max(1, len(rr)) + len(w & w2) / max(1, len(w | w2))
            if hit and score > 1.0 and (not best or score > best[0]):
                best = (score, key)
        for key in hits or ([best[1]] if best else []):
            link[key] = off(s)
            for d, p, i, c in fvc[key]:
                o = place.get((d, p)) if p else None
                if o and aslug(o) != i and (d, aslug(people[i]["name"])) not in byname and like(people[i]["name"], o) > .55:
                    alias[aslug(o)] = i
    # the same man under two spellings: same country and the same letters
    flat = lambda n: re.sub(r"[^a-z]", "", aslug(n))
    near = []
    fvn = defaultdict(list)
    for i, p in people.items():
        fvn[p["c"]].append((flat(p["name"]), sorted(aslug(p["name"]).split("-")), i, p["name"]))
    for n, c in {(r[1], iso(r[2])) for s in shows for rr in s["r"].values() for r in rr}:
        k = aslug(n)
        if k in people or k in alias:
            continue
        for f, w, i, name in fvn[c] + (fvn[""] if c else []):
            if f == flat(n) or w == sorted(k.split("-")):
                alias[k] = i
            elif SequenceMatcher(None, f, flat(n)).ratio() > .86:
                near.append(f"{n} ~ {name} [{c}]")
    alias.update({a: b for a, b in SAME.items() if b in people})
    # 3. official rows
    for s in shows:
        slug = s["u"].rstrip("/").rsplit("/", 1)[1]
        k = contest(("o", slug), [tidy(s["n"]), int(s["s"][:4]), s["s"], s["p"], slug, 1])
        for d, rr in s["r"].items():
            for pl, n, c in rr:
                i = alias.get(aslug(n), aslug(n))
                if i in APART:
                    i = f"{i}-{slug}"
                p = people.setdefault(i, {"id": i, "name": n, "c": "", "d": "", "fv": 0, "rows": []})
                p["c"] = iso(c) or p["c"]
                p["rows"].append([k, dix[d], pl])
    # 4. the rest of the careers
    for p in people.values():
        for key, name, y, slug, d, pl in p.get("fvrows", []):
            if key in link and (p["id"] in APART or d in {r[1] for r in p["rows"] if contests[r[0]][4] == link[key]}):
                continue
            p["rows"].append([contest(("f",) + key, [name, y, "", "", slug, 0]), d, pl])
    out = []
    order = lambda r: (contests[r[0]][2] or f"{contests[r[0]][1]}-00-00", -r[0])
    for p in people.values():
        if not p["rows"]:
            continue
        p["rows"].sort(key=order, reverse=True)
        main_div = MAIN.get(p["d"])
        if main_div is None:
            main_div = Counter(r[1] for r in p["rows"]).most_common(1)[0][0]
        else:
            main_div = dix[main_div]
        out.append([p["id"], p["name"], p["c"], main_div, p["fv"], [x for r in p["rows"] for x in r]])
    out.sort(key=lambda p: p[0])
    data = {"updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "sources": [{"id": "ifbb", "name": "IFBB Pro League", "url": "https://www.ifbbpro.com/results/", "official": 1, "updated": season["updated"]},
                        {"id": "fv", "name": "Fitness Volt", "url": "https://fitnessvolt.com/bodybuilding/athletes/", "official": 0, "updated": fv.get("updated", "")}],
            "divs": divs, "contests": contests, "people": out}
    # the Olympia race, with each man's page
    race = json.loads((DATA / "olympia.json").read_text(encoding="utf-8"))
    byc, lost = defaultdict(list), []
    for p in out:
        byc[p[2]].append(p)
    for d, rows in race["divs"].items():
        for r in rows:
            k = alias.get(aslug(r[0]), aslug(r[0]))
            c = iso(r[1])
            if k not in people:
                near = max(((SequenceMatcher(None, flat(r[0]), flat(p[1])).ratio(), p[0]) for p in byc[c]), default=(0, ""))
                k = near[1] if near[0] > .84 else ""
                if not k:
                    lost.append(r[0])
            r[:] = [k, r[0], c, r[2], r[3]]
    (DATA / "race.json").write_text(json.dumps(race, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("race: no page for", lost)
    (DATA / "people.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"people.json: {len(out)} athletes, {len(contests)} contests, {sum(len(p[5]) // 3 for p in out)} placings; {len(set(link.values()))}/{len(shows)} official shows matched, {len(alias)} names joined")
    print("joined:", list(alias.items()))
    print("alike, not joined:", near)
    if unknown:
        print("countries without a code:", dict(unknown), file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
