/* Names in the reader's language. Data files keep the spelling of the source; this turns it into Arabic. */
import { DB, S } from "./core.js";
const NM = {}; // corrections from the admin panel, by the source's spelling
export const setNames = (o) => { Object.keys(NM).forEach((k) => delete NM[k]); Object.assign(NM, o); memo.clear(); };
const memo = new Map();
const plain = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/’/g, "'");
const PAIR = [["sch", "ش"], ["tch", "تش"], ["sh", "ش"], ["ch", "تش"], ["kh", "خ"], ["gh", "غ"], ["th", "ث"], ["ph", "ف"], ["ck", "ك"], ["qu", "كو"], ["oo", "و"], ["ou", "و"], ["ee", "ي"], ["ea", "ي"], ["ie", "ي"], ["ai", "اي"], ["ay", "اي"], ["ei", "اي"], ["ey", "ي"], ["ow", "او"], ["aw", "او"], ["x", "كس"], ["a", "ا"], ["b", "ب"], ["c", "ك"], ["d", "د"], ["e", "ي"], ["f", "ف"], ["g", "غ"], ["h", "ه"], ["i", "ي"], ["j", "ج"], ["k", "ك"], ["l", "ل"], ["m", "م"], ["n", "ن"], ["o", "و"], ["p", "ب"], ["q", "ق"], ["r", "ر"], ["s", "س"], ["t", "ت"], ["u", "و"], ["v", "ف"], ["w", "و"], ["y", "ي"], ["z", "ز"]];
/* a name part nobody has written yet: letter by letter, so the page never falls back to English */
export const spell = (w) => { let s = w.replace(/[^a-z]/g, "").replace(/([b-df-hj-np-tv-z])\1/g, "$1").replace(/e$/, ""), out = "", first = true;
  while (s) { const [a, b] = PAIR.find(([k]) => s.startsWith(k)) || [s[0], ""]; out += first && /^[aeiou]/.test(a) ? { a: "أ", e: "إي", i: "إي", o: "أو", u: "أو" }[a[0]] : b; first = false; s = s.slice(a.length); } return out; };
const join = (name, A) => { let out = "", prev = "";
  for (const raw of plain(name).split(/[\s\-]+/)) { const tok = raw.replace(/[(),"]/g, ""); if (!tok.replace(/[.']/g, "")) continue; let a = A.parts[tok] || (tok.length < 3 && /^[a-z]\.?$/.test(tok) ? spell(tok) + "." : spell(tok)); if (!a) continue;
    if (prev === "ال" || prev === "عبدال") { a = a.replace(/^ال/, ""); out += a; } else out += (out ? " " : "") + a; prev = a; } return out; };
const via = (kind, en, fn) => { const k = kind + en; let v = memo.get(k); if (v === undefined) memo.set(k, (v = fn())); return v; };
export const nm = (en) => { if (S.lang !== "ar" || !en || /[؀-ۿ]/.test(en)) return en || ""; if (NM[en]) return NM[en]; const A = DB.ar; if (!A) return en; return via("n", en, () => A.names[en] || join(en, A)); };
/* has a person written this name in Arabic, or is it only spelled out letter by letter? */
export const written = (en) => { const A = DB.ar; if (!A || !en || /[؀-ۿ]/.test(en) || NM[en] || A.names[en]) return true; return plain(en).split(/[\s\-]+/).map((x) => x.replace(/[(),"]/g, "")).filter((x) => x.replace(/[.']/g, "").length > 1).every((x) => A.parts[x]); };
/* the last word is enough on a poster; Arabic family names keep their "ال" */
export const last = (en) => { const f = nm(en).split(" "); return f.length < 2 ? f[0] : f.slice(-1)[0].length < 3 ? f.slice(-2).join(" ") : f.slice(-1)[0]; };
const FIXP = { Colombus: "Columbus", Ixmir: "Izmir", Stuttgard: "Stuttgart", Owassa: "Owasso", Manasses: "Manassas", "Viet Nam": "Vietnam", "Russian Federation": "Russia", "United States": "USA", "United Kingdom": "UK", "Slovakia (Slovak Republic)": "Slovakia", "Republic of": "", St: "", Petersburg: "St. Petersburg" };
/* a place the official page itself got wrong: Rosario is in Argentina */
const WRONG = { "Rosario, Brazil": "Rosario, Argentina" };
export const places = (p) => String(WRONG[p] || p || "").split(/\s*,\s*/).filter(Boolean).map((x) => { const e = x in FIXP ? FIXP[x] : x; return !e ? "" : S.lang === "ar" && DB.ar ? DB.ar.places[x] ?? DB.ar.places[e] ?? via("p", e, () => join(e, DB.ar)) : e; }).filter(Boolean);
export const plc = (p, short) => { let a = places(p); if (short && a.length > 2) a = [a[0], a[a.length - 1]]; return [...new Set(a)].join(S.lang === "ar" ? "، " : ", "); };
export const city = (p) => places(p)[0] || "";
/* show names: word by word, brand names stay as people say them */
export const sn = (n) => { if (S.lang !== "ar" || !n || !DB.ar) return n || ""; if (NM[n]) return NM[n]; const A = DB.ar;
  return via("s", n, () => { const low = A.low || (A.low = Object.fromEntries(Object.entries(A.words).map(([k, v]) => [k.toLowerCase(), v])));
    return n.replace(/Pro\/Am/g, "Pro").split(" ").map((w) => { const bare = w.replace(/^[(]|[),]$/g, ""); const a = low[w.toLowerCase()] ?? low[bare.toLowerCase()] ?? A.places[bare]; if (a !== undefined) return a.replace(/[()]/g, ""); if (!/[a-z]/i.test(w)) return w; if (/^[A-Z0-9&]{2,4}$/.test(bare)) return bare; return A.parts[plain(bare)] || spell(plain(bare)); }).filter(Boolean).join(" ").trim().replace(/^(.+?) كأس(?= |$)/, "كأس $1").replace(/ و /g, " و"); }); };
/* countries by code */
export const cn = (c) => { const x = c && DB.countries && DB.countries.c[c]; return x ? x[S.lang === "ar" ? 1 : 0] : ""; };
export const ccOf = (name) => { if (!name || !DB.countries) return ""; const C = DB.countries; if (!C.by) { C.by = {}; Object.entries(C.c).forEach(([k, v]) => { C.by[v[0].toLowerCase()] = k; }); Object.assign(C.by, { "united states": "US", "united kingdom": "GB", "united arab emirates": "AE", korea: "KR", "czech republic": "CZ", "viet nam": "VN", "russian federation": "RU", "slovakia (slovak republic)": "SK", "republic of": "KR", england: "GB", bosnia: "BA", "taiwan, china": "TW", "hong kong, china": "HK", "macau, china": "MO", "bosnia and herzegovina": "BA" }); } return C.by[String(name).trim().toLowerCase()] || ""; };
export const ccAt = (place) => { const a = String(WRONG[place] || place || "").split(/\s*,\s*/); return ccOf(a[a.length - 1]) || (/^[A-Z]{2}$/.test(a[a.length - 1] || "") ? "US" : ""); };
export const slug = (n) => plain(String(n)).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
