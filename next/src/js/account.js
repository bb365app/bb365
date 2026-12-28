/* The signed-in side of the app: picks that follow the account, team permissions, and what the team adds from the admin panel. */
import { S, V, save, bump, toast, t, now, route } from "./core.js";
import { LIVE, EDITS, fresh0 } from "./db.js";
import { setNames } from "./names.js";
import { session, read, rpc, put, drop, signOut as out } from "./api.js";

/* ---- predictions: always kept on the phone first, then sent to the account ---- */
const k = (s, d) => s + "|" + d; let told = false;
const push = async (show, d, picks) => { if (!S.user || !session()) return; const r = picks.length ? await put("predictions", { user_id: S.user.id, show_id: show, division: d, picks, updated_at: new Date().toISOString() }, "user_id,show_id,division") : await drop("predictions", { user_id: S.user.id, show_id: show, division: d });
  const u = { ...S.unsent }; if (r.ok || r.status === 404) delete u[k(show, d)]; else { u[k(show, d)] = 1; if (!told) { told = true; toast(t("Saved on this phone. It joins your account when the server opens this round.", "حُفظ في هذا الجهاز، ويُضاف إلى حسابك حين يفتح الخادم هذه الجولة.")); } } save({ unsent: u }); };
const later = {};
export const setPicks = (show, d, picks) => { const o = { ...S.rp[show] }; if (picks.length) o[d] = picks; else delete o[d]; save({ rp: { ...S.rp, [show]: o }, rpAt: { ...S.rpAt, [k(show, d)]: Date.now() } }); clearTimeout(later[k(show, d)]); later[k(show, d)] = setTimeout(() => push(show, d, picks), 700); };
const sync = async () => { const r = await read("predictions", `select=show_id,division,picks,updated_at&user_id=eq.${S.user.id}`, true); if (!r.ok || !Array.isArray(r.j)) return; const rp = { ...S.rp }, have = new Set(), at = S.rpAt || {};
  const send = []; r.j.forEach((x) => { const key = k(x.show_id, x.division), mine = (rp[x.show_id] || {})[x.division]; have.add(key); if (mine && mine.length && at[key] > Date.parse(x.updated_at) + 2000) send.push([x.show_id, x.division, mine]); else rp[x.show_id] = { ...rp[x.show_id], [x.division]: x.picks }; });
  Object.entries(rp).forEach(([s, o]) => Object.entries(o || {}).forEach(([d, p]) => { if (Array.isArray(p) && p.length && !have.has(k(s, d))) send.push([s, d, p]); })); save({ rp }); told = true; for (const x of send) await push(...x); told = false; };

/* ---- the team ---- */
export const PERMS = [["results", "Live results", "النتائج المباشرة"], ["streams", "Streams", "البث المباشر"], ["events", "Shows", "البطولات"], ["news", "Headlines", "العناوين"], ["predictions", "Predictions", "التوقعات"], ["members", "Members", "الأعضاء"], ["partners", "Clubs and shop", "الأندية والمتجر"], ["team", "Team", "الفريق"]];
export const can = (p) => !!V.perms && (V.perms.owner || V.perms.perms.includes(p));
export const onTeam = () => !!V.perms;
let permT; export const checkTeam = async () => { if (!S.user || !session()) { V.perms = null; return bump(); } const r = await rpc("my_perms"), j = r.ok && r.j; const L = PERMS.map((x) => x[0]); if (r.ok) V.perms = j && (j.owner === true || (Array.isArray(j.perms) && j.perms.length)) ? { owner: j.owner === true, perms: (j.perms || []).filter((x) => L.includes(x)), ends: j.owner ? null : j.expires_at || null } : null; clearTimeout(permT); if (V.perms && V.perms.ends) { const ms = Date.parse(V.perms.ends) - Date.now(); if (ms > 0 && ms < 2e9) permT = setTimeout(checkTeam, ms + 2000); } bump(); };
export const signedIn = () => { checkTeam(); return sync(); };
export const signOut = () => { out(); V.perms = null; bump(); };

/* ---- what the team adds: streams, live placings, shows, headline edits, Arabic names, partners. Read by everyone. ---- */
const https = (u) => /^https:\/\//.test(u || "");
const T = {
  streams: ["select=event_id,url", (L) => { LIVE.streams = Object.fromEntries(L.filter((x) => https(x.url)).map((x) => [x.event_id, x.url])); }],
  results: ["select=event_id,division,place,athlete,country&order=event_id,division,place", (L) => { const o = {}; L.forEach((x) => { const e = o[x.event_id] || (o[x.event_id] = {}); (e[x.division] || (e[x.division] = [])).push([x.place, String(x.athlete), String(x.country || "")]); }); LIVE.results = o; }],
  team_events: ["select=*&order=start_date", (L) => { LIVE.events = L.map((x) => ({ id: x.id, name: x.name, start: x.start_date, end: x.end_date || x.start_date, place: x.place, divs: x.divs || [], url: x.source_url, src: x.fed || "", about: x.about || "", team: true })); fresh0(); }],
  news_edits: ["select=url,hidden,title_ar", (L) => { Object.keys(EDITS).forEach((x) => delete EDITS[x]); L.forEach((x) => { EDITS[x.url] = x; }); }],
  name_ar: ["select=en,ar", (L) => { LIVE.names = Object.fromEntries(L.map((x) => [x.en, x.ar])); setNames(LIVE.names); }],
  app_flags: ["select=key,on", (L) => { LIVE.flags = Object.fromEntries(L.map((x) => [x.key, !!x.on])); }],
  clubs: ["select=*&order=created_at", (L) => { LIVE.clubs = L; }], products: ["select=*&order=created_at", (L) => { LIVE.products = L; }],
  shows: ["select=id,locks_at", (L) => { LIVE.locks = Object.fromEntries(L.map((x) => [x.id, Date.parse(x.locks_at)])); fresh0(); }],
};
const was = {}; export const pull = async (...names) => { let hit = false; await Promise.all((names.length ? names : Object.keys(T)).map(async (n) => { const [q, f] = T[n]; const r = await read(n, q, n === "clubs" || n === "products"); if (!r.ok || !Array.isArray(r.j)) return; const s = JSON.stringify(r.j); if (was[n] === s) return; was[n] = s; f(r.j); hit = true; })); LIVE.at = now(); if (hit) bump(); };
/* a show page or the live centre asks again every 25 seconds while it is on screen */
export const startLive = () => { pull(); setInterval(() => { if (document.visibilityState === "visible" && ["show", "live"].includes(route()[0])) pull("results", "streams"); }, 25000); document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && now() - LIVE.at > 6e4) pull(); }); if (S.user) signedIn(); };
