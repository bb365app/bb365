/* Athletes, shows, results, rankings and the Olympia race: every number on the screen is counted here from the data files. */
import { DB, S, V, use, onLoad, now, gulf, today, DAY } from "./core.js";
import { slug, ccAt, ccOf } from "./names.js";

export const DIVS = ["open", "212", "classic", "physique", "wheelchair"];
export const GULF = ["KW", "SA", "AE", "BH", "QA", "OM"];
export const ARAB = [...GULF, "EG", "IQ", "JO", "LB", "SY", "PS", "YE", "MA", "DZ", "TN", "LY", "SD"];
export const mine = () => S.country.toUpperCase();
export const SRC = {
  ifbb: { name: "IFBB Pro League", kind: "official", url: "https://www.ifbbpro.com/results/" },
  fv: { name: "Fitness Volt", kind: "media", url: "https://fitnessvolt.com/bodybuilding/" },
};

/* what the team adds from the admin panel (tables in Supabase); empty until the first answer */
export const LIVE = { streams: {}, results: {}, events: [], flags: {}, clubs: [], products: [], names: {}, locks: {}, at: 0 };
export const fresh0 = () => { memo.at = 0; };
/* Amateur men with a page of their own. Their placings are read by hand from the league's amateur results on NPC News Online, so they have
   no professional rows: the rankings and the career tables never count them. Country: from the owner, the results do not print it.
   am: [show, year, page, division, class, place] */
const NPCW = "https://contests.npcnewsonline.com/contests/";
const AM = [
  { id: "ali-alhaddad", name: "Ali Alhaddad", c: "KW", div: "physique", am: [["kwq", 2025, "2025/npc_worldwide_kuwait_pro_qualifier", "physique", "F", 1], ["kwq", 2025, "2025/npc_worldwide_kuwait_pro_qualifier", "physique", "35+", 1]] },
  { id: "bader-aldhafeeri", name: "Bader Aldhafeeri", c: "SA", div: "physique", am: [["bif", 2026, "2026/npc_worldwide_tbjp_british_international_finals", "physique", "C", 1], ["tru", 2023, "2023/npc_worldwide_tru_athlete_games", "physique", "junior", 1], ["tru", 2023, "2023/npc_worldwide_tru_athlete_games", "classic", "junior", 1], ["tru", 2023, "2023/npc_worldwide_tru_athlete_games", "physique", "B", 5], ["tru", 2023, "2023/npc_worldwide_tru_athlete_games", "classic", "B", 8]] },
].map((a) => ({ ...a, fv: false, r: [], am: a.am.map(([k, y, u, d, cl, p]) => ({ k, y, url: NPCW + u, d, cl, p })) }));
/* ---- people.json ---- */
onLoad("foods", (d) => { d.by = Object.fromEntries(d.foods.map((f) => [f.id, f])); });
onLoad("people", (d) => {
  const shows = d.contests.map(([n, y, s, p, sl, off, media, fv], i) => ({ i, m: (media || []).map((k) => d.divs[k]), fv: fv ? `https://fitnessvolt.com/bodybuilding/contests/${fv}/` : "", n, y, s, p, id: off ? sl : sl.startsWith(y + "-") || !sl ? sl || slug(n) + "-" + y : sl, slug: sl, off: !!off, url: off ? `https://www.ifbbpro.com/competition/${sl}/` : sl ? `https://fitnessvolt.com/bodybuilding/contests/${sl}/` : SRC.fv.url, src: off ? "ifbb" : "fv" }));
  const people = new Map(d.people.map(([id, name, c, dv, fv, r]) => [id, { id, name, c, div: d.divs[dv], fv: !!fv, r }])); AM.forEach((a) => { if (!people.has(a.id)) people.set(a.id, a); }); /* once he has a pro record, that record takes over */
  const byId = new Map(); shows.forEach((s) => { if (!byId.has(s.id) || s.off) byId.set(s.id, s); });
  return { ...d, shows, people, byId };
});
/* when a result counts as known: the day after a show starts (or, while testing with another date, only what had happened by then) */
const known = (s) => (s.s ? gulf(s.s) + 0.8 * DAY : Date.UTC(s.y, 0, 1)) <= now();
const memo = { at: 0 }; const fresh = () => { const k = today(); if (memo.at !== k) { Object.keys(memo).forEach((x) => delete memo[x]); memo.at = k; } return memo; };
/* a man's record, newest first: [{ s: show, d: division, p: place (0 = no placing recorded) }] */
export const rows = (a) => { const m = fresh(); const c = m.rows || (m.rows = new Map()); let r = c.get(a.id); if (!r) { const P = DB.people; r = []; for (let i = 0; i < a.r.length; i += 3) { const s = P.shows[a.r[i]]; if (known(s)) r.push({ s, d: P.divs[a.r[i + 1]], p: a.r[i + 2] }); } c.set(a.id, r); } return r; };
export const person = (id) => DB.people && DB.people.people.get(id);
const ALIAS = { "Matheus Menegate": "matheus-menegate-piccioli", "Diogo Montenegro": "diogo-ferreira-montenegro", "Josue Fabiano Barreto Monteiro": "josue-fabiano-barretto-monteiro" };
export const byName = (n) => { if (ALIAS[n] && DB.people) return DB.people.people.get(ALIAS[n]) || null; const P = DB.people; if (!P || !n) return null; const k = slug(n); if (P.people.has(k)) return P.people.get(k); const m = P.names || (P.names = new Map([...P.people.values()].map((a) => [slug(a.name).split("-").sort().join(""), a]))); return m.get(k.split("-").sort().join("")) || null; };
export const nPlace = (r, p) => r.reduce((n, x) => n + (x.p === p), 0);
export const statOf = (r) => { const pl = r.filter((x) => x.p); return { w: nPlace(r, 1), s: nPlace(r, 2), t: nPlace(r, 3), n: r.length, pod: pl.filter((x) => x.p < 4).length, best: pl.length ? Math.min(...pl.map((x) => x.p)) : 0, from: r.length ? r[r.length - 1].s.y : 0, to: r.length ? r[0].s.y : 0 }; };
export const divOf = (d) => (DIVS.includes(d) ? d : /212/.test(d) ? "212" : /Classic/.test(d) ? "classic" : /Physique/.test(d) ? "physique" : /Wheelchair/.test(d) ? "wheelchair" : "open");
export const isMasters = (d) => /Masters/.test(d);
/* is this division of this show on the league's own site? An official show can hold Masters classes that only the media record has */
export const isOff = (s, d) => s.off && !(s.m || []).includes(d);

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
  const put = (e, man) => { if (!e || !e.name || !/^\d{4}-\d\d-\d\d$/.test(e.start || "")) return; const k = slug(e.name), old = by.get(k); const x = { id: String(e.id), n: title(e.name), full: e.name, y: +e.start.slice(0, 4), s: e.start, e: e.end || e.start, p: e.place || "", divs: (e.divs || []).filter((d) => DIVS.includes(d)), url: e.url || "https://www.ifbbpro.com/schedule/", src: man ? e.src || "" : "IFBB Pro League", off: !man, up: true, team: !!e.team, about: e.team ? e.about : "" };
    if (old && man) { old.ids.push(x.id); old.alt = { url: x.url, src: x.src }; if (!old.divs.length) old.divs = x.divs; } else by.set(k, { ...x, ids: [x.id] }); };
  (DB.events.events || []).forEach((e) => put(e)); (DB.events_manual.events || []).forEach((e) => put(e, true)); LIVE.events.forEach((e) => put(e, true));
  if (DB.competitors) Object.entries(DB.competitors.events || {}).forEach(([n, o]) => { const k = slug(n); if (o && o.start && !by.has(k) && !comps.has(n)) by.set(k, { id: k, ids: [k], n: title(n), full: n, y: +o.start.slice(0, 4), s: o.start, e: o.start, p: o.place || "", divs: Object.keys(o.divs || {}), url: o.url, src: "IFBB Pro League", off: true, up: true }); });
  return (m.cal = [...by.values()].sort((a, b) => a.s.localeCompare(b.s) || a.n.localeCompare(b.n))); };
const comps = { has: (n) => !DB.competitors.events[n] };
export const ends = (e) => gulf(e.e || e.s) + 1.25 * DAY;
export const upcoming = (f) => { const l = calendar().filter((e) => ends(e) > now()); return f ? l.filter(f) : l; };
export const BIG = /olympia|arnold classic|new york pro|pittsburgh|dubai pro|kuwait pro|saudi|romania muscle/i;
export const isBig = (e) => BIG.test(e.n) && !/masters|qualifier/i.test(e.n);
export const isGulfShow = (e) => GULF.includes(ccAt(e.p));
/* the same show in other years, by its name */
const core = (n) => slug(title(n)).replace(/\b(ifbb|musclecontest|pro|show|championships?|the|festival|united-kingdom)\b/g, (x) => (x === "united-kingdom" ? "uk" : "")).replace(/-+/g, "-").replace(/^-|-$/g, "");
export const editions = (e) => { const P = DB.people; if (!P) return []; const m = fresh(); const c = m.core || (m.core = P.shows.map((s) => core(s.n))); const k = core(e.n); return k.length < 3 ? [] : P.shows.filter((s, i) => c[i] === k && s.id !== e.id && known(s)).sort((a, b) => b.y - a.y || (b.off - a.off)); };

export const showById = (id) => { id = COMP[id] || id; const P = DB.people, up = calendar().find((e) => e.ids.includes(id)); if (up) { if (ends(up) <= now() && P) { const k = core(up.n), h = P.shows.find((s) => s.off && s.y === up.y && core(s.n) === k && known(s)); if (h) return h; } return up; } const s = P && P.byId.get(id); if (!s) return null; if (known(s)) return s; const k = core(s.n); return calendar().find((e) => e.y === s.y && core(e.n) === k) || null; };

/* ---- the official competitor list and the hourly official results of the next shows ---- */
const seen = (o) => (V.asOf && V.asOf < gulf(o.start, "19:00") ? { ...o, results: {} } : o); // while testing another date, results stay hidden until that evening
export const compOf = (e) => { const C = DB.competitors; if (!C || !e) return null; const n = e.full || `${e.n} ${e.y}`; const h = C.events[n] ? { name: n, ...C.events[n] } : Object.entries(C.events).map(([k, o]) => ({ name: k, ...o })).find((o) => o.url && o.url === e.url); return h ? seen(h) : null; };
const has = (o) => /^\d{4}-\d\d-\d\d$/.test(o.start || "") && Object.values(o.divs || {}).some((l) => l.length);
/* every show with a list of competitors: the league's own list, or before it the line-up the organisers announced */
export const rounds = () => { if (!DB.competitors) return []; const m = fresh(); if (m.rounds) return m.rounds; if (!DB.countries) return []; const L = Object.entries(DB.competitors.events).map(([name, o]) => ({ name, official: true, ...seen(o), divs: Object.fromEntries(Object.entries(o.divs || {}).map(([d, l]) => [d, l.map(([n, c]) => [n, ccOf(c)])])) })).filter(has), K = new Set(L.map((o) => slug(o.name))); if (DB.lineups) Object.entries(DB.lineups.shows).forEach(([name, o]) => { if (!K.has(slug(name)) && has(o)) L.push({ name, official: false, results: {}, ...o, divs: Object.fromEntries(Object.entries(o.divs).map(([d, l]) => [d, l.map(([n, id, c]) => [n, c, id])])) }); }); return (m.rounds = L.sort((a, b) => a.start.localeCompare(b.start))); };
export const lineup = (e) => { const k = slug(e.full || `${e.n} ${e.y}`); return rounds().find((o) => slug(o.name) === k || (o.url && o.url === e.url)) || null; };
export const teamRes = (e) => { for (const i of e.ids || [e.id]) if (LIVE.results[i]) return LIVE.results[i]; return null; };
export const streamOf = (e) => { for (const i of e.ids || [e.id]) { const u = LIVE.streams[i] || (DB.streams || {})[i] || (((DB.streams_auto || {}).streams || {})[i] || {}).url; if (/^https:\/\//.test(u || "")) return u; } return ""; };
export const lockAt = (o) => LIVE.locks[o.name] || gulf(o.start); // the team can move it when a show moves

/* ---- the Olympia race ---- */
export const CUT = 20;
export const race = (d) => { const R = DB.race; if (!R) return null; const L = R.divs[d].map(([id, name, c, st, was]) => ({ id, name, c, q: st === "Q", pts: st === "Q" ? 0 : st, was: !!was })); const q = L.filter((x) => x.q); const p = L.filter((x) => !x.q).sort((a, b) => b.pts - a.pts); let prev = -1, n = 0; p.forEach((x, i) => { if (x.pts !== prev) { n = i + 1; prev = x.pts; } x.n = n; }); return { q, p, cut: p.length >= CUT ? p[CUT - 1].pts : 0 }; };
export const raceOf = (id) => { if (!DB.race) return null; for (const d of DIVS) { const r = race(d); const h = r.q.find((x) => x.id === id) || r.p.find((x) => x.id === id); if (h) return { d, ...h, cut: r.cut }; } return null; };
export const raceDivs = { points: ["classic", "physique"], wins: ["open", "212"], both: ["wheelchair"] };

/* ---- two athletes against each other: every show where both were placed in the same division ---- */
export const versus = (a, b) => { const B = new Map(rows(b).filter((x) => x.p).map((x) => [x.s.i + "|" + x.d, x])); return rows(a).filter((x) => x.p && B.has(x.s.i + "|" + x.d)).map((x) => ({ s: x.s, d: x.d, a: x.p, b: B.get(x.s.i + "|" + x.d).p })); };
export const rivals = (a, n = 5) => { const c = new Map(); rows(a).forEach((x) => { if (!x.p) return; (results(x.s)[x.d] || []).forEach((y) => { if (y.a.id === a.id || !y.p) return; const o = c.get(y.a.id) || { a: y.a, n: 0, up: 0 }; o.n++; o.up += x.p < y.p; c.set(y.a.id, o); }); }); return [...c.values()].filter((o) => o.n > 1).sort((x, y) => y.n - x.n || statOf(rows(y.a)).w - statOf(rows(x.a)).w).slice(0, n); };

/* ---- headlines: the robot's list with the Arabic titles and the team's edits on top ---- */
export const EDITS = {}; // from the admin panel, by link
onLoad("news", (d) => ({ updated: d.updated, items: (d.items || []).filter((x) => x && typeof x.t === "string" && /^https:\/\//.test(x.url || "")).slice(0, 60) }));
export const news = () => { if (!DB.news) return []; const A = (DB.news_ar && DB.news_ar.titles) || {}; return DB.news.items.map((x) => { const e = EDITS[x.url] || {}; return { ...x, ar: e.title_ar || x.ar || A[x.url] || "", hidden: !!e.hidden, kind: x.kind || "news", ts: x.ts || 0 }; }).filter((x) => !x.hidden && x.ts * 1000 <= now() + DAY).sort((a, b) => b.ts - a.ts); };
/* ---- who is hot: podiums of the last 60 days and names in the last two weeks of headlines ---- */
export const trending = (n = 8) => { const m = fresh(); if (m.tr) return m.tr.slice(0, n); const from = now() - 60 * DAY, pts = new Map(); const add = (a, v, w) => { const o = pts.get(a.id) || { a, v: 0, why: [] }; o.v += v; o.why.push(w); pts.set(a.id, o); };
  recent(60, (s) => gulf(s.s) > from).forEach((s) => Object.entries(results(s)).forEach(([d, l]) => l.forEach((x) => { if (x.p && x.p < 4) add(x.a, [0, 6, 3, 2][x.p] * (isBig(s) ? 2 : 1), { s, d, p: x.p }); })));
  const N = DB.news; if (N) N.items.filter((x) => x.ts > now() / 1000 - 14 * 864e2).forEach((x) => mentions(x.t).forEach((a) => add(a, 7, { news: x })));
  return (m.tr = [...pts.values()].sort((x, y) => y.v - x.v || x.a.name.localeCompare(y.a.name))).slice(0, n); };
const seenIn = new Map();
export const mentions = (text) => { if (!DB.people) return []; if (!seenIn.has(text)) seenIn.set(text, named(text)); return seenIn.get(text); };
const named = (text) => { const P = DB.people; const s = " " + slug(text).replace(/-/g, " ") + " "; const m = P.men || (P.men = [...P.people.values()].filter((a) => a.id.includes("-") && a.id.length > 7).map((a) => [" " + a.id.replace(/-\d+$/, "").replace(/-/g, " ") + " ", a])); return m.filter(([k]) => s.includes(k)).map(([, a]) => a).filter((a, i, l) => l.findIndex((b) => b.name === a.name) === i); };
export const useNews = () => { use("news_ar"); return use("news"); };
export const useDb = () => use("people", "ar", "countries");
