/* Athletes, shows, results, rankings and the Olympia race: every number on the screen is counted here from the data files. */
import { DB, S, use, onLoad, now, gulf, today, DAY } from "./core.js";
import { slug, ccAt } from "./names.js";

export const DIVS = ["open", "212", "classic", "physique", "wheelchair"];
export const GULF = ["KW", "SA", "AE", "BH", "QA", "OM"];
export const ARAB = [...GULF, "EG", "IQ", "JO", "LB", "SY", "PS", "YE", "MA", "DZ", "TN", "LY", "SD"];
export const mine = () => S.country.toUpperCase();
export const SRC = {
  ifbb: { name: "IFBB Pro League", kind: "official", url: "https://www.ifbbpro.com/results/" },
  fv: { name: "Fitness Volt", kind: "media", url: "https://fitnessvolt.com/bodybuilding/" },
};

/* ---- people.json ---- */
onLoad("people", (d) => {
  const shows = d.contests.map(([n, y, s, p, sl, off], i) => ({ i, n, y, s, p, id: off ? sl : sl.startsWith(y + "-") || !sl ? sl || slug(n) + "-" + y : sl, slug: sl, off: !!off, url: off ? `https://www.ifbbpro.com/competition/${sl}/` : sl ? `https://fitnessvolt.com/bodybuilding/contests/${sl}/` : SRC.fv.url, src: off ? "ifbb" : "fv" }));
  const people = new Map(d.people.map(([id, name, c, dv, fv, r]) => [id, { id, name, c, div: d.divs[dv], fv: !!fv, r }]));
  const byId = new Map(); shows.forEach((s) => { if (!byId.has(s.id) || s.off) byId.set(s.id, s); });
  return { ...d, shows, people, byId };
});
/* when a result counts as known: the day after a show starts (or, while testing with another date, only what had happened by then) */
const known = (s) => (s.s ? gulf(s.s) + 0.8 * DAY : Date.UTC(s.y, 0, 1)) <= now();
const memo = { at: 0 }; const fresh = () => { const k = today(); if (memo.at !== k) { Object.keys(memo).forEach((x) => delete memo[x]); memo.at = k; } return memo; };
/* a man's record, newest first: [{ s: show, d: division, p: place (0 = no placing recorded) }] */
export const rows = (a) => { const m = fresh(); const c = m.rows || (m.rows = new Map()); let r = c.get(a.id); if (!r) { const P = DB.people; r = []; for (let i = 0; i < a.r.length; i += 3) { const s = P.shows[a.r[i]]; if (known(s)) r.push({ s, d: P.divs[a.r[i + 1]], p: a.r[i + 2] }); } c.set(a.id, r); } return r; };
export const person = (id) => DB.people && DB.people.people.get(id);
export const byName = (n) => { const P = DB.people; if (!P || !n) return null; const k = slug(n); if (P.people.has(k)) return P.people.get(k); const m = P.names || (P.names = new Map([...P.people.values()].map((a) => [slug(a.name).split("-").sort().join(""), a]))); return m.get(k.split("-").sort().join("")) || null; };
export const nPlace = (r, p) => r.reduce((n, x) => n + (x.p === p), 0);
export const statOf = (r) => { const pl = r.filter((x) => x.p); return { w: nPlace(r, 1), s: nPlace(r, 2), t: nPlace(r, 3), n: r.length, pod: pl.filter((x) => x.p < 4).length, best: pl.length ? Math.min(...pl.map((x) => x.p)) : 0, from: r.length ? r[r.length - 1].s.y : 0, to: r.length ? r[0].s.y : 0 }; };
export const divOf = (d) => (DIVS.includes(d) ? d : /212/.test(d) ? "212" : /Classic/.test(d) ? "classic" : /Physique/.test(d) ? "physique" : /Wheelchair/.test(d) ? "wheelchair" : "open");
export const isMasters = (d) => /Masters/.test(d);

/* ---- rankings. The owner's rule: most 1st places, then 2nd, then 3rd, then the best other placing, then how many placings.
   Every show counts the same. Equal records share a number. ---- */
const key = (r) => { const p = r.filter((x) => x.p); return [nPlace(r, 1), nPlace(r, 2), nPlace(r, 3), -(p.length ? Math.min(...p.map((x) => x.p)) : 99), p.length]; };
export const inScope = (c, k) => (k === "world" ? true : k === "gulf" ? GULF.includes(c) : k === "arab" ? ARAB.includes(c) : c === k.toUpperCase());
export const ranks = (scope = "world", { div = "", year = 0 } = {}) => { const m = fresh(), k = `rk|${scope}|${div}|${year}`; if (m[k]) return m[k];
  const L = []; for (const a of DB.people.people.values()) { if (!inScope(a.c, scope)) continue; const r = rows(a).filter((x) => (!div || (x.d === div)) && (!year || x.s.y === year)); if (!r.length || !r.some((x) => x.p)) continue; L.push({ a, r, k: key(r) }); }
  L.sort((x, y) => { for (let i = 0; i < 5; i++) if (x.k[i] !== y.k[i]) return y.k[i] - x.k[i]; return x.a.name.localeCompare(y.a.name); });
  let prev = "", n = 0; L.forEach((x, i) => { const q = x.k.join(); if (q !== prev) { n = i + 1; prev = q; } x.n = n; }); return (m[k] = L); };
export const rankOf = (a, scope, o) => { const h = ranks(scope, o).find((x) => x.a.id === a.id); return h ? h.n : 0; };

/* ---- results of one show ---- */
export const results = (show) => { const P = DB.people; const m = fresh(); if (!m.by) { m.by = new Map(); for (const a of P.people.values()) for (const x of rows(a)) { let o = m.by.get(x.s.i); if (!o) m.by.set(x.s.i, (o = {})); (o[x.d] || (o[x.d] = [])).push({ a, p: x.p }); } m.by.forEach((o) => Object.values(o).forEach((l) => l.sort((x, y) => (x.p || 999) - (y.p || 999) || x.a.name.localeCompare(y.a.name)))); } return m.by.get(show.i) || {}; };
export const recent = (n = 6, f) => { const m = fresh(); const L = m.recent || (m.recent = DB.people.shows.filter((s) => s.off && s.s && known(s)).sort((a, b) => b.s.localeCompare(a.s))); return (f ? L.filter(f) : L).slice(0, n); };
export const mainDiv = (o) => DIVS.find((d) => o[d]) || Object.keys(o)[0];

/* ---- shows on the calendar: the official schedule, plus hand-checked ones it does not list yet ---- */
const title = (n) => n.replace(/\s+20\d\d\b/, "").trim();
const COMP = { kwpro26: "2026-kuwait-pro", olympia26: "2026-joe-weiders-olympia-fitness-performance-weekend", saudipro: "2026-saudi-arabia-pro", indiapro26: "2026-india-pro", austriapro26: "2026-musclecontest-austria-pro" };
export const calendar = () => { if (!DB.events || !DB.events_manual) return []; const m = fresh(); if (m.cal) return m.cal; const by = new Map();
  const put = (e, man) => { if (!e || !e.name || !/^\d{4}-\d\d-\d\d$/.test(e.start || "")) return; const k = slug(e.name), old = by.get(k); const x = { id: String(e.id), n: title(e.name), full: e.name, y: +e.start.slice(0, 4), s: e.start, e: e.end || e.start, p: e.place || "", divs: (e.divs || []).filter((d) => DIVS.includes(d)), url: e.url || "https://www.ifbbpro.com/schedule/", src: man ? e.src || "" : "IFBB Pro League", off: !man, up: true };
    if (old && man) { old.ids.push(x.id); old.alt = { url: x.url, src: x.src }; if (!old.divs.length) old.divs = x.divs; } else by.set(k, { ...x, ids: [x.id] }); };
  (DB.events.events || []).forEach((e) => put(e)); (DB.events_manual.events || []).forEach((e) => put(e, true));
  if (DB.competitors) Object.entries(DB.competitors.events || {}).forEach(([n, o]) => { const k = slug(n); if (o && o.start && !by.has(k) && !comps.has(n)) by.set(k, { id: k, ids: [k], n: title(n), full: n, y: +o.start.slice(0, 4), s: o.start, e: o.start, p: o.place || "", divs: Object.keys(o.divs || {}), url: o.url, src: "IFBB Pro League", off: true, up: true }); });
  return (m.cal = [...by.values()].sort((a, b) => a.s.localeCompare(b.s) || a.n.localeCompare(b.n))); };
const comps = { has: (n) => !DB.competitors.events[n] };
export const ends = (e) => gulf(e.e || e.s) + 1.25 * DAY;
export const upcoming = (f) => { const l = calendar().filter((e) => ends(e) > now()); return f ? l.filter(f) : l; };
export const BIG = /olympia|arnold classic|new york pro|pittsburgh|dubai pro|kuwait pro|saudi|romania muscle/i;
export const isBig = (e) => BIG.test(e.n) && !/masters|qualifier/i.test(e.n);
export const isGulfShow = (e) => GULF.includes(ccAt(e.p));
export const showById = (id) => { id = COMP[id] || id; const up = calendar().find((e) => e.ids.includes(id)); if (up) return up; const P = DB.people; return P ? P.byId.get(id) || null : null; };
/* the same show in other years, by its name */
const core = (n) => slug(title(n)).replace(/\b(ifbb|musclecontest|pro|show|championships?|the|festival|united-kingdom)\b/g, (x) => (x === "united-kingdom" ? "uk" : "")).replace(/-+/g, "-").replace(/^-|-$/g, "");
export const editions = (e) => { const P = DB.people; if (!P) return []; const m = fresh(); const c = m.core || (m.core = P.shows.map((s) => core(s.n))); const k = core(e.n); return k.length < 3 ? [] : P.shows.filter((s, i) => c[i] === k && s.id !== e.id && known(s)).sort((a, b) => b.y - a.y || (b.off - a.off)); };

/* ---- the official competitor list and the hourly official results of the next shows ---- */
export const compOf = (e) => { const C = DB.competitors; if (!C || !e) return null; const n = e.full || `${e.n} ${e.y}`; return C.events[n] ? { name: n, ...C.events[n] } : Object.entries(C.events).map(([k, o]) => ({ name: k, ...o })).find((o) => o.url && o.url === e.url) || null; };
export const rounds = () => (DB.competitors ? Object.entries(DB.competitors.events).map(([name, o]) => ({ name, ...o })).filter((o) => /^\d{4}-\d\d-\d\d$/.test(o.start || "") && Object.values(o.divs || {}).some((l) => l.length)).sort((a, b) => a.start.localeCompare(b.start)) : []);
export const lockAt = (o) => gulf(o.start);

/* ---- the Olympia race ---- */
export const CUT = 20;
export const race = (d) => { const R = DB.race; if (!R) return null; const L = R.divs[d].map(([id, name, c, st, was]) => ({ id, name, c, q: st === "Q", pts: st === "Q" ? 0 : st, was: !!was })); const q = L.filter((x) => x.q); const p = L.filter((x) => !x.q).sort((a, b) => b.pts - a.pts); let prev = -1, n = 0; p.forEach((x, i) => { if (x.pts !== prev) { n = i + 1; prev = x.pts; } x.n = n; }); return { q, p, cut: p.length >= CUT ? p[CUT - 1].pts : 0 }; };
export const raceOf = (id) => { if (!DB.race) return null; for (const d of DIVS) { const r = race(d); const h = r.q.find((x) => x.id === id) || r.p.find((x) => x.id === id); if (h) return { d, ...h, cut: r.cut }; } return null; };
export const raceDivs = { points: ["classic", "physique"], wins: ["open", "212"], both: ["wheelchair"] };

/* ---- two athletes against each other: every show where both were placed in the same division ---- */
export const versus = (a, b) => { const B = new Map(rows(b).filter((x) => x.p).map((x) => [x.s.i + "|" + x.d, x])); return rows(a).filter((x) => x.p && B.has(x.s.i + "|" + x.d)).map((x) => ({ s: x.s, d: x.d, a: x.p, b: B.get(x.s.i + "|" + x.d).p })); };
export const rivals = (a, n = 5) => { const c = new Map(); rows(a).forEach((x) => { if (!x.p) return; (results(x.s)[x.d] || []).forEach((y) => { if (y.a.id === a.id || !y.p) return; const o = c.get(y.a.id) || { a: y.a, n: 0, up: 0 }; o.n++; o.up += x.p < y.p; c.set(y.a.id, o); }); }); return [...c.values()].filter((o) => o.n > 1).sort((x, y) => y.n - x.n || statOf(rows(y.a)).w - statOf(rows(x.a)).w).slice(0, n); };

/* ---- who is hot: podiums of the last 60 days and names in the last two weeks of headlines ---- */
export const trending = (n = 8) => { const m = fresh(); if (m.tr) return m.tr.slice(0, n); const from = now() - 60 * DAY, pts = new Map(); const add = (a, v, w) => { const o = pts.get(a.id) || { a, v: 0, why: [] }; o.v += v; o.why.push(w); pts.set(a.id, o); };
  recent(60, (s) => gulf(s.s) > from).forEach((s) => Object.entries(results(s)).forEach(([d, l]) => l.forEach((x) => { if (x.p && x.p < 4) add(x.a, [0, 6, 3, 2][x.p] * (isBig(s) ? 2 : 1), { s, d, p: x.p }); })));
  const N = DB.news; if (N) N.news.filter((x) => x.ts > now() / 1000 - 14 * 864e2).forEach((x) => mentions(x.t).forEach((a) => add(a, 7, { news: x })));
  return (m.tr = [...pts.values()].sort((x, y) => y.v - x.v || x.a.name.localeCompare(y.a.name))).slice(0, n); };
export const mentions = (text) => { const P = DB.people; if (!P) return []; const s = " " + slug(text).replace(/-/g, " ") + " "; const m = P.men || (P.men = [...P.people.values()].filter((a) => a.id.includes("-") && a.id.length > 7).map((a) => [" " + a.id.replace(/-\d+$/, "").replace(/-/g, " ") + " ", a])); return m.filter(([k]) => s.includes(k)).map(([, a]) => a).filter((a, i, l) => l.findIndex((b) => b.name === a.name) === i); };
export const useDb = () => use("people", "ar", "countries");
