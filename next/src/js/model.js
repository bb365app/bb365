/* The numbers' own prediction. Every placing we have, oldest first, moves a rating up or down: beating a strong man counts for
   more than beating a new one (the same idea as chess ratings). For a round it only uses shows that ended before it. */
import { DB, DAY } from "./core.js";
import { isMasters } from "./db.js";

const START = 1500, K = 58, SCALE = 400;
const when = (s) => (s.s ? Date.parse(s.s) : Date.UTC(s.y, 11, 31));
let flow = null; // every scored line-up: { at, d, l: [[id, place], …] }
const lines = () => { const P = DB.people; if (flow && flow.P === P) return flow.L; const by = new Map(); for (const a of P.people.values()) for (let i = 0; i < a.r.length; i += 3) { const p = a.r[i + 2]; if (!p) continue; const s = P.shows[a.r[i]], d = P.divs[a.r[i + 1]]; if (isMasters(d)) continue; const k = s.i + "|" + d; let o = by.get(k); if (!o) by.set(k, (o = { at: when(s), i: s.i, d, l: [] })); o.l.push([a.id, p]); }
  const L = [...by.values()].filter((o) => o.l.length > 1).sort((a, b) => a.at - b.at || a.i - b.i); flow = { P, L }; return L; };
/* ratings of one division just before a moment */
export const ratings = (d, before = Infinity) => { const R = new Map(), N = new Map(); for (const o of lines()) { if (o.at >= before) break; if (o.d !== d) continue; const n = o.l.length, k = K / Math.sqrt(n - 1), old = o.l.map(([id]) => R.get(id) ?? START); o.l.forEach(([id, p], i) => { let g = 0; for (let j = 0; j < n; j++) if (j !== i) { const q = o.l[j][1]; g += (p < q ? 1 : p > q ? 0 : 0.5) - 1 / (1 + 10 ** ((old[j] - old[i]) / SCALE)); } R.set(id, old[i] + k * g); N.set(id, (N.get(id) || 0) + 1); }); } return { R, N }; };
/* the chance of each man to win and to reach the podium (Plackett–Luce over the ratings, worked out exactly for three places) */
export const odds = (ids, d, before) => { const { R, N } = ratings(d, before); const w = ids.map((id) => 10 ** (((id && R.get(id)) ?? START - 60) / SCALE)), T = w.reduce((a, b) => a + b, 0); const win = w.map((x) => x / T), pod = win.slice(); const n = ids.length;
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { if (b === a) continue; const p = win[a] * (w[b] / (T - w[a])); pod[b] += p; if (n > 2) for (let c = 0; c < n; c++) if (c !== a && c !== b) pod[c] += p * (w[c] / (T - w[a] - w[b])); }
  return ids.map((id, i) => ({ id, win: win[i], pod: Math.min(1, pod[i]), n: (id && N.get(id)) || 0, r: (id && R.get(id)) ?? 0 })); };
/* the three men the numbers would put on the podium, in order */
export const pickThree = (ids, d, before) => odds(ids, d, before).map((x, i) => ({ ...x, i })).sort((a, b) => b.win - a.win || a.i - b.i).slice(0, 3);
export { DAY };
