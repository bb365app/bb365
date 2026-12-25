/* What happened since the last visit to "my corner", worked out on the phone from the data itself. No server follows anyone. */
import { S, DB, now, t, DAY, daysTo, inDays } from "./core.js";
import { rows, person, news, mentions, rounds, lockAt, calendar } from "./db.js";
import { nm, sn, slug } from "./names.js";
import { roundOf, picksOf } from "./score.js";
export const since = () => Math.max(S.seen.corner || 0, now() - 10 * DAY);
export const following = () => (DB.people ? Object.keys(S.follow).filter((k) => S.follow[k]).map(person).filter(Boolean) : []);
export const saved = () => calendar().filter((e) => (e.ids || [e.id]).some((i) => S.remind[i]));
export const notices = (from = since()) => { if (!DB.people || !DB.events) return []; const out = [], on = (k) => S.alerts[k] !== false;
  if (on("results")) following().forEach((a) => rows(a).slice(0, 3).forEach((r) => { const ms = r.s.s ? Date.parse(r.s.s) + DAY : 0; if (r.p && ms > from && ms <= now() + DAY) out.push({ k: "r" + a.id + r.s.id, ic: "trophy", at: ms, t: r.p === 1 ? t(`${a.name} won the ${r.s.n}`, `${nm(a.name)} فاز في ${sn(r.s.n)}`) : t(`${a.name} finished No. ${r.p} at the ${r.s.n}`, `${nm(a.name)} في المركز ${r.p} في ${sn(r.s.n)}`), h: "show-" + r.s.id }); }));
  if (on("news")) news().forEach((x) => { if (x.ts * 1000 > from) mentions(x.t).filter((a) => S.follow[a.id]).slice(0, 1).forEach((a) => out.push({ k: x.url, ic: "newspaper", at: x.ts * 1000, t: S.lang === "ar" ? x.ar || x.t : x.t, url: x.url })); });
  if (on("rounds")) rounds().forEach((o) => { const R = roundOf(o), left = lockAt(o) - now(); if (R.open && left < 3 * DAY && R.full < R.n) out.push({ k: "o" + o.name, ic: "timer", at: now(), t: t(`${o.name}: picks close soon`, `${sn(o.name)}: التوقعات تُغلق قريبًا`), h: "predict-" + slug(o.name) }); else if (!R.open && R.scored && lockAt(o) + DAY > from && R.ds.some((d) => picksOf(o, d).length)) out.push({ k: "s" + o.name, ic: "target", at: lockAt(o) + DAY, t: t(`${o.name}: you scored ${R.pts} of ${R.max}`, `${sn(o.name)}: جمعت ${R.pts} من ${R.max}`), h: "predict-" + slug(o.name) }); });
  if (on("shows")) saved().forEach((e) => { const n = daysTo(e.s); if (n >= 0 && n <= 7) out.push({ k: "d" + e.id, ic: "bell-ringing", at: now(), t: `${sn(e.n)} · ${inDays(e.s)}`, h: "show-" + e.id }); });
  return out.sort((a, b) => b.at - a.at).slice(0, 30); };
