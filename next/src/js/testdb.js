/* Preview only: a tiny stand-in for the account server. It keeps test accounts, test leagues and admin edits inside this
   browser and nowhere else, and it follows the same rules as the real database (who may write what, and when a round closes).
   The published app never loads this file. */
import { DB, S, now, t, load } from "./core.js";
import { rounds, lockAt, DIVS } from "./db.js";
import { spellings, points } from "./score.js";
import { pickThree } from "./model.js";
import { byName } from "./db.js";

const BOX = "bb-test-server"; let D = null;
const iso = (ms = Date.now()) => new Date(ms).toISOString(), uid = () => "t" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const rnd = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; };
const code = () => Array.from({ length: 6 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("");
const keep = () => { try { localStorage.setItem(BOX, JSON.stringify(D)); } catch { /* full: the session still works */ } };
const OWNER = "t-owner", ME = "t-member";
/* eight test members with picks for every round that has a list, so tables and scoring can be tried */
const seed = async () => { await Promise.all([load("people"), load("competitors"), load("lineups"), load("countries")]); const names = ["مالك التجربة", "عضو التجربة", ...Array.from({ length: 6 }, (_, i) => `تجربة ${i + 1}`)], ids = [OWNER, ME, ...Array.from({ length: 6 }, (_, i) => "t-bot" + (i + 1))];
  D = { v: 3, users: ids.map((id, i) => ({ id, email: (i ? (i > 1 ? "test" + (i - 1) : "member") : "owner") + "@example.com", name: names[i], at: iso(Date.UTC(2026, 10, 1 + i)) })), profiles: ids.map((id, i) => ({ id, name: names[i], country: ["kw", "kw", "kw", "sa", "ae", "kw", "sa", "om"][i], lang: "ar", blocked: false })), staff: [{ user_id: OWNER, is_owner: true, perms: [], at: iso(), expires_at: null }],
    shows: [], predictions: [], streams: [], results: [], team_events: [], news_edits: [], name_ar: [], clubs: [], products: [], app_flags: [{ key: "clubs_tab", on: false }, { key: "shop_tab", on: false }], leagues: [], league_members: [], round_results: [] };
  for (const o of rounds()) { D.shows.push({ id: o.name, locks_at: iso(Date.parse(o.start + "T00:00:00+03:00")) }); for (const d of DIVS) { const L = o.divs[d]; if (!L || L.length < 3) continue; const pid = L.map(([n, , id]) => id || (byName(n) || {}).id || null), top = pickThree(pid, d, Date.parse(o.start)).map((x) => L[x.i][0]); ids.slice(2).forEach((u) => { const r = rnd(u + o.name + d), pool = L.map((x) => x[0]), p = []; while (p.length < 3) { const n = r() < 0.55 ? top[Math.floor(r() * 3)] : pool[Math.floor(r() * pool.length)]; if (!p.includes(n)) p.push(n); } D.predictions.push({ user_id: u, show_id: o.name, division: d, picks: p, updated_at: iso(Date.UTC(2026, 11, 1)) }); }); } }
  D.leagues.push({ id: "t-league", name: "دوري التجربة", code: "TEST24", owner: "t-bot1", created_at: iso(Date.UTC(2026, 10, 20)) }); ids.slice(1).forEach((u) => D.league_members.push({ league_id: "t-league", user_id: u, joined_at: iso(Date.UTC(2026, 10, 21)) })); keep(); };
const ready = async () => { if (D) return; try { const x = JSON.parse(localStorage.getItem(BOX) || "null"); if (x && x.v === 3) D = x; } catch { /* start again */ } if (!D) await seed(); };
export const wipe = () => { D = null; localStorage.removeItem(BOX); };
export const TEST = { owner: "owner@example.com", member: "member@example.com" };

const ok = (j = null, status = 200) => ({ ok: true, status, j }), no = (status, message) => ({ ok: false, status, j: { message } });
const staff = (u) => D.staff.find((x) => x.user_id === u && (x.is_owner || !x.expires_at || Date.parse(x.expires_at) > Date.now()));
const has = (u, p) => { const s = u && staff(u); return !!s && (s.is_owner || s.perms.includes(p)); };
const open = (s) => { const x = D.shows.find((y) => y.id === s); return !!x && now() < Date.parse(x.locks_at); };
const WRITE = { streams: ["streams"], results: ["results"], team_events: ["events"], news_edits: ["news"], name_ar: ["results", "news"], clubs: ["partners"], products: ["partners"], app_flags: ["partners"] };
const may = (tb, u, row) => (tb === "predictions" ? row.user_id === u && open(row.show_id) : tb === "profiles" ? row.id === u : (WRITE[tb] || []).some((p) => has(u, p)));
/* scores: official placings the team confirmed, else the ones already on the official page */
const top3 = (show, d) => { const m = D.round_results.find((x) => x.show_id === show && x.division === d); if (m) return m.top; const o = rounds().find((x) => x.name === show); return o && now() > lockAt(o) ? spellings(o, d) : null; };
const tally = (u, since = 0) => D.predictions.filter((x) => x.user_id === u && !open(x.show_id)).reduce((a, x) => { const s = D.shows.find((y) => y.id === x.show_id); if (!s || Date.parse(s.locks_at) < since) return a; const T = top3(x.show_id, x.division); if (!T) return a; const p = points(x.picks, T); a.points += p.pts; a.exact += p.each.filter((n) => n > 1).length; a.rounds.add(x.show_id); return a; }, { points: 0, exact: 0, rounds: new Set() });
/* the season is the calendar year of the newest scored round */
const season = () => { const L = D.shows.filter((s) => !open(s.id) && DIVS.some((d) => top3(s.id, d))).map((s) => Date.parse(s.locks_at)); return L.length ? Date.UTC(new Date(Math.max(...L) + 108e5).getUTCFullYear(), 0, 1) - 108e5 : 0; };
const place = (L) => { L.sort((a, b) => b.points - a.points || b.exact - a.exact || a.name.localeCompare(b.name)); let pv = "", n = 0; L.forEach((x, i) => { const q = x.points + "|" + x.exact; if (q !== pv) { n = i + 1; pv = q; } x.place = n; }); return L; };
const line = (u, me, since) => { const p = D.profiles.find((x) => x.id === u) || {}, s = tally(u, since); return { user_id: u, name: p.name || "", country: p.country || "", points: s.points, exact: s.exact, rounds: s.rounds.size, me: u === me }; };
const table = (l, me) => place(D.league_members.filter((x) => x.league_id === l.id).map((x) => ({ ...line(x.user_id, me, Date.parse(l.created_at)), owner: x.user_id === l.owner })));
const inL = (id, u) => D.league_members.some((x) => x.league_id === id && x.user_id === u);

const RPC = {
  my_perms: (a, u) => { const s = u && staff(u); return s ? { owner: s.is_owner, perms: s.perms, expires_at: s.expires_at } : { owner: false, perms: [] }; },
  delete_me: (a, u) => { ["users", "profiles"].forEach((k) => { D[k] = D[k].filter((x) => x.id !== u); }); ["predictions", "staff", "league_members"].forEach((k) => { D[k] = D[k].filter((x) => x.user_id !== u); }); return null; },
  staff_list: (a, u) => (has(u, "team") ? D.staff.map((s) => ({ email: (D.users.find((x) => x.id === s.user_id) || {}).email, is_owner: s.is_owner, perms: s.perms, added_at: s.at, expires_at: s.expires_at })) : null),
  staff_set: (a, u) => { if (!has(u, "team")) return null; const m = D.users.find((x) => x.email === String(a.member_email).trim().toLowerCase()); if (!m) return "no_account"; const s = D.staff.find((x) => x.user_id === m.id); if (s && s.is_owner) return "is_owner"; if (m.id === u) return "is_self"; if (!a.new_perms.length) { D.staff = D.staff.filter((x) => x.user_id !== m.id); return "removed"; } const ends = a.hours === 0 ? (s ? s.expires_at : null) : a.hours ? iso(Date.now() + a.hours * 36e5) : null; if (s) Object.assign(s, { perms: a.new_perms, expires_at: ends }); else D.staff.push({ user_id: m.id, is_owner: false, perms: a.new_perms, at: iso(), expires_at: ends }); return "ok"; },
  staff_remove: (a, u) => { if (!has(u, "team")) return null; const m = D.users.find((x) => x.email === a.member_email); D.staff = D.staff.filter((x) => x.is_owner || !m || x.user_id !== m.id); return "ok"; },
  member_find: (a, u) => (has(u, "members") ? D.users.filter((x) => { const q = String(a.q || "").toLowerCase(); return !q || x.email.includes(q) || x.name.toLowerCase().includes(q); }).map((x) => { const p = D.profiles.find((y) => y.id === x.id) || {}; return { id: x.id, email: x.email, name: p.name, blocked: !!p.blocked, joined: x.at, picks: D.predictions.filter((y) => y.user_id === x.id).length, team: D.staff.some((y) => y.user_id === x.id) }; }) : null),
  member_rename: (a, u) => guard(a.uid, u, () => { const n = String(a.new_name || "").trim().slice(0, 40); if (n.length < 2) return "bad_name"; D.profiles.find((x) => x.id === a.uid).name = n; return "ok"; }),
  member_block: (a, u) => guard(a.uid, u, () => { D.profiles.find((x) => x.id === a.uid).blocked = !!a.on_off; return "ok"; }),
  member_delete: (a, u) => guard(a.uid, u, () => { RPC.delete_me(a, a.uid); return "ok"; }),
  show_lock_set: (a, u) => { if (!has(u, "predictions")) return null; const s = D.shows.find((x) => x.id === a.show); if (!s) return "no_show"; const ms = Date.parse(a.closes); if (!(ms < Date.now() + 63072e6)) return "bad_time"; s.locks_at = iso(ms); return "ok"; },
  round_open: (a, u) => { if (!has(u, "predictions")) return null; if (!D.shows.some((x) => x.id === a.show)) { D.shows.push({ id: a.show, locks_at: iso(Date.parse(a.closes)) }); return "ok"; } return "exists"; },
  round_score: (a, u) => { if (!has(u, "predictions")) return null; if (!D.shows.some((y) => y.id === a.show)) return { error: "no_show" }; if (open(a.show)) return { error: "still_open" }; const x = D.round_results.find((y) => y.show_id === a.show && y.division === a.division), row = { show_id: a.show, division: a.division, top: [a.first, a.second, a.third] }; if (x) Object.assign(x, row); else D.round_results.push(row); return { ok: true, members: D.predictions.filter((y) => y.show_id === a.show && y.division === a.division).length }; },
  rounds_scored: () => D.round_results.map((x) => ({ show_id: x.show_id, division: x.division })),
  league_create: (a, u) => { const n = String(a.league_name || "").trim(); if (!u) return { error: "sign_in" }; if (n.length < 2 || n.length > 40) return { error: "bad_name" }; if (D.leagues.filter((x) => x.owner === u).length >= 10) return { error: "too_many" }; const l = { id: uid(), name: n, code: code(), owner: u, created_at: iso(Math.min(now(), Date.now())) }; D.leagues.push(l); D.league_members.push({ league_id: l.id, user_id: u, joined_at: iso() }); return { id: l.id, name: l.name, code: l.code }; },
  league_join: (a, u) => { if (!u) return { error: "sign_in" }; const l = D.leagues.find((x) => x.code === String(a.join_code || "").trim().toUpperCase()); if (!l) return { error: "no_league" }; if (!inL(l.id, u)) D.league_members.push({ league_id: l.id, user_id: u, joined_at: iso() }); return { id: l.id, name: l.name }; },
  league_leave: (a, u) => { D.league_members = D.league_members.filter((x) => !(x.league_id === a.league && x.user_id === u)); const l = D.leagues.find((x) => x.id === a.league), left = D.league_members.filter((x) => x.league_id === a.league); if (l && !left.length) D.leagues = D.leagues.filter((x) => x !== l); else if (l && l.owner === u) l.owner = left[0].user_id; return "ok"; },
  league_rename: (a, u) => { const l = D.leagues.find((x) => x.id === a.league); if (!l || l.owner !== u) return "not_owner"; const n = String(a.new_name || "").trim(); if (n.length < 2 || n.length > 40) return "bad_name"; l.name = n; return "ok"; },
  league_kick: (a, u) => { const l = D.leagues.find((x) => x.id === a.league); if (!l || l.owner !== u || a.member === u) return "not_owner"; D.league_members = D.league_members.filter((x) => !(x.league_id === l.id && x.user_id === a.member)); l.code = code(); return "ok"; },
  league_new_code: (a, u) => { const l = D.leagues.find((x) => x.id === a.league); if (!l || l.owner !== u) return "not_owner"; return (l.code = code()); },
  my_leagues: (a, u) => D.leagues.filter((l) => inL(l.id, u)).map((l) => { const T = table(l, u), m = T.find((x) => x.me); return { id: l.id, name: l.name, code: l.code, owner: l.owner === u, members: T.length, place: m.place, points: m.points }; }),
  league_table: (a, u) => { const l = D.leagues.find((x) => x.id === a.league); return l && inL(l.id, u) ? table(l, u) : null; },
  league_picks: (a, u) => { const l = D.leagues.find((x) => x.id === a.league); if (!l || !inL(l.id, u) || open(a.show)) return []; return D.predictions.filter((x) => x.show_id === a.show && inL(l.id, x.user_id)).map((x) => { const T = top3(x.show_id, x.division); return { user_id: x.user_id, name: (D.profiles.find((y) => y.id === x.user_id) || {}).name, division: x.division, picks: x.picks, points: T ? points(x.picks, T).pts : null }; }); },
  leaderboard: (a, u) => place(D.profiles.filter((p) => !a.area || p.country === a.area).map((p) => line(p.id, u, season())).filter((x) => x.rounds)).slice(0, 100),
  test_fill: (a) => { ["t-bot1", "t-bot2", "t-bot3", "t-bot4"].forEach((b) => { if (!inL(a.league, b)) D.league_members.push({ league_id: a.league, user_id: b, joined_at: iso() }); }); const l = D.leagues.find((x) => x.id === a.league); if (l) l.created_at = iso(Date.UTC(2026, 10, 20)); return "ok"; },
};
const guard = (id, u, f) => { if (!has(u, "members")) return null; if (id === u) return "is_self"; if (D.staff.some((x) => x.user_id === id)) return "is_team"; if (!D.users.some((x) => x.id === id)) return "no_account"; return f(); };
const KEYS = { predictions: ["user_id", "show_id", "division"], streams: ["event_id"], results: ["event_id", "division", "place"], news_edits: ["url"], name_ar: ["en"], team_events: ["id"], clubs: ["id"], products: ["id"], app_flags: ["key"], profiles: ["id"], shows: ["id"] };

export const answer = async (path, opt, u) => { await ready(); await new Promise((r) => setTimeout(r, 160)); const m = opt.method || "GET"; let b = opt.body; if (typeof b === "string") b = JSON.parse(b || "{}"); const r = work(path, m, b, opt, u); if (m !== "GET") keep(); return r; };
const work = (path, m, b, opt, u) => { const [p, q = ""] = path.split("?"), Q = new URLSearchParams(q);
  if (p === "/auth/v1/logout") return ok();
  if (p === "/auth/v1/signup") { if (D.users.some((x) => x.email === b.email)) return no(422, "User already registered"); const n = { id: uid(), email: b.email, name: b.data.name, at: iso() }; D.users.push(n); D.profiles.push({ id: n.id, name: n.name, country: S.country, lang: S.lang, blocked: false }); return ok(auth(n)); }
  if (p === "/auth/v1/token") { const n = D.users.find((x) => x.email === b.email); if (!n) return no(400, "Invalid login credentials"); if ((D.profiles.find((x) => x.id === n.id) || {}).blocked) return no(400, "User is banned"); return ok(auth(n)); }
  if (p.startsWith("/storage/")) return ok({ url: URL.createObjectURL(b) });
  if (p.startsWith("/rest/v1/rpc/")) { const f = RPC[p.slice(13)]; if (!f) return no(404, "no function"); const j = f(b, u); return j === null && p !== "/rest/v1/rpc/delete_me" ? no(400, "not allowed") : ok(j); }
  const tb = p.slice(9), T = D[tb]; if (!T) return no(404, "no table"); const W = [...Q].filter(([k, v]) => /^eq\./.test(v)).map(([k, v]) => [k, v.slice(3)]), hit = (x) => W.every(([k, v]) => String(x[k]) === v);
  if (m === "GET") { let L = T.filter(hit); if (tb === "predictions") L = L.filter((x) => x.user_id === u || !open(x.show_id)); if (tb === "clubs" || tb === "products") L = L.filter((x) => x.visible !== false || has(u, "partners")); const o = (Q.get("order") || "").split(",").filter(Boolean).map((x) => x.split(".")); L = [...L].sort((a, c) => { for (const [k, d] of o) if (a[k] !== c[k]) return (a[k] < c[k] ? -1 : 1) * (d === "desc" ? -1 : 1); return 0; }); return ok(JSON.parse(JSON.stringify(L))); }
  if (m === "POST") { const L = Array.isArray(b) ? b : [b]; for (const x of L) if (!may(tb, u, x)) return no(403, "new row violates row-level security policy"); const K = KEYS[tb]; L.forEach((x) => { const row = { ...(tb === "clubs" || tb === "products" ? { id: crypto.randomUUID ? crypto.randomUUID() : uid(), visible: true, created_at: iso() } : {}), ...x }; const i = T.findIndex((y) => K.every((k) => y[k] === row[k])); if (i >= 0) T[i] = { ...T[i], ...row }; else T.push(row); }); return ok(null, 201); }
  const L = T.filter(hit); if (L.some((x) => !may(tb, u, x)) || (!L.length && !may(tb, u, {}) && tb !== "predictions")) return no(403, "not allowed");
  if (m === "PATCH") { L.forEach((x) => Object.assign(x, b)); return ok(JSON.parse(JSON.stringify(L))); }
  if (m === "DELETE") { D[tb] = T.filter((x) => !hit(x)); return ok(null, 204); } return no(405, "method"); };
const auth = (n) => ({ access_token: "test", refresh_token: "test", expires_at: 9999999999, user: { id: n.id, email: n.email, user_metadata: { name: (D.profiles.find((x) => x.id === n.id) || n).name } } });
