/* Prediction scoring: 5 for the winner, 3 for second, 2 for third, and 1 for a man who made the podium in another place. */
import { S, now } from "./core.js";
import { byName, lockAt, DIVS } from "./db.js";
import { slug } from "./names.js";
export const PTS = [5, 3, 2], MAX = 10;
/* the same man under two spellings (the media list and the official one do not always agree) */
export const same = (a, b) => { if (!a || !b) return false; if (a === b || slug(a) === slug(b)) return true; const x = byName(a), y = byName(b); return !!x && !!y && x.id === y.id; };
/* top = the three official names, or for each place every spelling we know */
export const points = (picks, top) => { const T = top.map((x) => (Array.isArray(x) ? x : [x])); const each = [0, 1, 2].map((i) => { const n = picks[i]; if (!n) return 0; if (T[i] && T[i].some((x) => same(x, n))) return PTS[i]; return T.some((x) => x.some((y) => same(y, n))) ? 1 : 0; }); return { each, pts: each.reduce((a, b) => a + b, 0) }; };
export const topOf = (o, d) => { const L = ((o.results || {})[d] || []).filter((r) => r[0] <= 3).sort((a, b) => a[0] - b[0]).map((r) => r[1]); return L.length >= 3 ? L.slice(0, 3) : null; };
export const spellings = (o, d) => { const T = topOf(o, d); return T && T.map((n) => [...new Set([n, ...(o.divs[d] || []).map((x) => x[0]).filter((x) => same(x, n))])]); };
/* what this person picked, matched to the names now on the list */
export const picksOf = (o, d) => { const p = ((S.rp || {})[o.name] || {})[d], L = o.divs[d] || []; return Array.isArray(p) ? p.map((n) => (L.find((x) => same(x[0], n)) || [])[0]).filter(Boolean).slice(0, 3) : []; };
export const divsOf = (o) => DIVS.filter((d) => (o.divs[d] || []).length >= 3);
export const isOpen = (o) => lockAt(o) > now();
/* one round's state for this person: how many divisions are filled, and the points once official placings are in */
export const roundOf = (o) => { const ds = divsOf(o); let pts = 0, max = 0, full = 0, scored = 0; ds.forEach((d) => { const p = picksOf(o, d), T = topOf(o, d); if (p.length === 3) full++; if (T) { scored++; max += MAX; pts += points(p, T).pts; } }); return { ds, n: ds.length, full, scored, pts, max, open: isOpen(o) }; };
