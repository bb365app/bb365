/* State, language, dates, routing and the data files. Everything the app remembers stays in the same place, under the same
   names, as the version that is live today, so people keep what they saved. */
import { useState, useEffect } from "preact/hooks";

export const PREVIEW = __PREVIEW__;
const KEY = "bb365-demo-v2";
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const saved = read(KEY) || {};
const obj = (v, d = {}) => (v && typeof v === "object" && !Array.isArray(v) ? v : d);
const arr = (v) => (Array.isArray(v) ? v : []);

const ZONES = { "Asia/Kuwait": "kw", "Asia/Riyadh": "sa", "Asia/Dubai": "ae", "Asia/Bahrain": "bh", "Asia/Qatar": "qa", "Asia/Muscat": "om" };
const zone = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { return ""; } })();
const region = () => { const m = (navigator.languages || [navigator.language || ""]).join(" ").match(/-(KW|SA|AE|BH|QA|OM)\b/i); return m ? m[1].toLowerCase() : ""; };
export const COUNTRIES = ["kw", "sa", "ae", "bh", "qa", "om"];
const firstLang = () => (/^Asia\/(Kuwait|Riyadh|Dubai|Bahrain|Qatar|Muscat|Baghdad|Amman|Beirut|Damascus|Aden|Hebron|Gaza)|^Africa\/(Cairo|Tripoli|Tunis|Algiers|Casablanca|Khartoum)/.test(zone) || /^ar/i.test(navigator.language || "") ? "ar" : "en");

/* What is kept. `saved` is spread first so keys this version does not use are written back untouched. */
const fill = (saved) => ({
  ...saved,
  countryManual: !!saved.countryManual && COUNTRIES.includes(saved.country), country: saved.countryManual && COUNTRIES.includes(saved.country) ? saved.country : ZONES[zone] || region() || "kw",
  lang: saved.lang === "ar" || saved.lang === "en" ? saved.lang : firstLang(),
  langSet: !!saved.langSet || (!!saved.lang && !!saved.suDone), suDone: !!saved.suDone,
  user: saved.user && saved.user.id ? saved.user : null,
  follow: obj(saved.follow), remind: obj(saved.remind), rp: obj(saved.rp), picks: obj(saved.picks), seen: obj(saved.seen),
  body: { age: "", weight: "", height: "", bf: "", act: "1.55", goal: "1", ...obj(saved.body), sex: "m" },
  prep: { date: "", weight: "", stage: "", ...obj(saved.prep) }, log: arr(saved.log), photos: arr(saved.photos), wkdone: obj(saved.wkdone),
  coach: { goal: "muscle", level: "inter", days: 4, mins: 60, equip: "gym", focus: [], avoid: [], ...obj(saved.coach) }, coachPlan: saved.coachPlan || null,
  food: obj(saved.food).v === 2 && obj(saved.food.items, null) ? saved.food : { v: 2, day: "", items: {} },
  alerts: { shows: true, results: true, follow: true, news: true, ...obj(saved.alerts) },
  skin: saved.skin === "chalk" ? "chalk" : "iron", quiz: obj(saved.quiz), replay: obj(saved.replay), duels: obj(saved.duels), rpAt: obj(saved.rpAt), unsent: obj(saved.unsent), meal: obj(saved.meal), orm: obj(saved.orm), fat: obj(saved.fat), marks: obj(saved.marks), lifts: obj(saved.lifts), gymDays: obj(saved.gymDays), eaten: obj(saved.eaten), posing: obj(saved.posing), form: arr(saved.form), brand: saved.brand || "",
});
export const S = fill(saved);
/* "delete what this phone keeps": everything goes except the language, the look and the country */
export const forget = () => { const k = { lang: S.lang, skin: S.skin, countryManual: S.countryManual, country: S.country, langSet: true, suDone: true, brand: S.brand }; Object.keys(S).forEach((x) => delete S[x]); Object.assign(S, fill(k)); try { indexedDB.deleteDatabase("bb365-photos"); } catch { /* no photo store */ } save(); };
/* Lives only while the app is open. */
export const V = { sheet: null, toast: null, asOf: PREVIEW ? read("tm") || 0 : 0, perms: null, online: true };

let tick = () => {};
export const bump = () => tick();
export const useApp = () => { const [, set] = useState(0); useEffect(() => { tick = () => set((n) => n + 1); return () => { tick = () => {}; }; }, []); };
export const save = (patch) => { if (patch) Object.assign(S, patch); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode: nothing to keep */ } bump(); };
export const view = (patch) => { Object.assign(V, patch); bump(); };
let toastT; export const toast = (text, act) => { clearTimeout(toastT); view({ toast: { text, act, k: Date.now() } }); toastT = setTimeout(() => view({ toast: null }), act ? 6000 : 3200); };

/* ---- language ---- */
export const ar = () => S.lang === "ar";
export const t = (en, a) => (S.lang === "ar" ? a : en);
export const applyLook = () => { const d = document.documentElement; d.lang = S.lang; d.dir = ar() ? "rtl" : "ltr"; d.dataset.skin = S.skin; const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = S.skin === "chalk" ? "#f6f5f1" : "#0d0d0e"; };
/* Arabic counts: one, two, 3–10, 11+ */
export const cnt = (n, [one, two, few, many], [e1, en]) => (!ar() ? `${n} ${n === 1 ? e1 : en}` : n === 1 ? one : n === 2 ? two : n % 100 >= 3 && n % 100 <= 10 ? `${n} ${few}` : `${n} ${many}`);
export const nDays = (n) => cnt(n, ["يوم واحد", "يومان", "أيام", "يومًا"], ["day", "days"]);
export const nPts = (n) => cnt(n, ["نقطة واحدة", "نقطتان", "نقاط", "نقطة"], ["point", "points"]);
export const nShows = (n) => cnt(n, ["بطولة واحدة", "بطولتان", "بطولات", "بطولة"], ["show", "shows"]);
export const nAths = (n) => cnt(n, ["لاعب واحد", "لاعبان", "لاعبين", "لاعبًا"], ["athlete", "athletes"]);
export const nWins = (n) => cnt(n, ["فوز واحد", "فوزان", "مرات فوز", "مرة فوز"], ["win", "wins"]);
export const ord = (n) => (ar() ? ["", "الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس", "السابع", "الثامن", "التاسع", "العاشر"][n] || `رقم ${n}` : n + (n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th"));

/* ---- time ---- */
export const DAY = 864e5;
export const now = () => V.asOf || Date.now();
/* show days are counted in Gulf time */
export const gulf = (iso, h = "00:00") => Date.parse(`${iso}T${h}:00+03:00`);
export const today = () => new Date(now() + 3 * 36e5).toISOString().slice(0, 10);
const MON = [["Jan", "يناير"], ["Feb", "فبراير"], ["Mar", "مارس"], ["Apr", "أبريل"], ["May", "مايو"], ["Jun", "يونيو"], ["Jul", "يوليو"], ["Aug", "أغسطس"], ["Sep", "سبتمبر"], ["Oct", "أكتوبر"], ["Nov", "نوفمبر"], ["Dec", "ديسمبر"]];
const WD = [["Sun", "الأحد"], ["Mon", "الاثنين"], ["Tue", "الثلاثاء"], ["Wed", "الأربعاء"], ["Thu", "الخميس"], ["Fri", "الجمعة"], ["Sat", "السبت"]];
const L = () => (ar() ? 1 : 0);
export const month = (i) => MON[i][L()];
const part = (iso) => iso.split("-").map(Number);
export const fDate = (iso, yr = true) => { if (!iso) return ""; const [y, m, d] = part(iso); return ar() ? `${d} ${month(m - 1)}${yr ? " " + y : ""}` : `${month(m - 1)} ${d}${yr ? ", " + y : ""}`; };
export const fRange = (a, b, yr = true) => { if (!b || a === b) return fDate(a, yr); const [y, m, d] = part(a), [, m2, d2] = part(b); return m === m2 ? (ar() ? `${d}–${d2} ${month(m - 1)}${yr ? " " + y : ""}` : `${month(m - 1)} ${d}–${d2}${yr ? ", " + y : ""}`) : `${fDate(a, false)} – ${fDate(b, yr)}`; };
export const wdayN = (n) => WD[n % 7][L()];
export const wday = (iso) => wdayN(new Date(iso + "T12:00:00Z").getUTCDay());
export const daysTo = (iso) => Math.round((gulf(iso) - gulf(today())) / DAY);
/* whole days still to go until midnight in the Gulf on the day, the same number the countdown shows */
export const daysLeft = (iso) => { const n = daysTo(iso); return n < 2 ? n : Math.floor((gulf(iso) - now()) / DAY); };
export const inDays = (iso) => { const n = daysTo(iso), l = daysLeft(iso); return n < 0 ? "" : n === 0 ? t("Today", "اليوم") : n === 1 ? t("Tomorrow", "غدًا") : n === 2 ? t("In 2 days", "بعد غد") : t(`In ${l} days`, l === 2 ? "بعد يومين" : `بعد ${nDays(l)}`); };
export const ago = (ts) => { const s = Math.max(0, (now() - ts) / 1000); const u = (n, a, e) => (ar() ? `قبل ${cnt(n, a, e)}` : `${cnt(n, a, e)} ago`);
  return s < 90 ? t("Just now", "الآن") : s < 5400 ? u(Math.round(s / 60), ["دقيقة", "دقيقتين", "دقائق", "دقيقة"], ["minute", "minutes"]) : s < 129600 ? u(Math.round(s / 3600), ["ساعة", "ساعتين", "ساعات", "ساعة"], ["hour", "hours"]) : s < 86400 * 27 ? u(Math.round(s / 86400), ["يوم", "يومين", "أيام", "يوم"], ["day", "days"]) : fDate(new Date(ts).toISOString().slice(0, 10)); };
export const num = (n, d = 0) => Number(n).toLocaleString("en-US", { maximumFractionDigits: d });

/* ---- addresses: #name or #name-id, so an old link still opens ---- */
const OLD = { alerts: "corner", plan: "coach", group: "leagues", bodyfat: "fat", organizer: "admin", events: "shows", event: "show", profile: "me", groups: "leagues", rankings: "ranks", signup: "join", splash: "home", lang: "welcome", tickets: "me", register: "shows", live: "live", board: "live" };
export const route = () => { let h = ""; try { h = decodeURIComponent(location.hash.slice(1)); } catch { /* a broken link opens home */ } const i = h.indexOf("-"); const n = i < 0 ? h : h.slice(0, i); return [OLD[n] || n || "home", i < 0 ? "" : h.slice(i + 1)]; };
export const go = (h) => { location.hash = h; };
const spots = new Map(); let here = location.hash, back = false;
export const goBack = () => { if (history.length > 1) history.back(); else go("home"); };
addEventListener("popstate", () => { back = true; });
export const useRoute = () => { useEffect(() => {
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  const f = () => { spots.set(here, V.lastY || 0); const to = location.hash; const same = to === here; here = to; V.sheet = null; bump(); if (!same) requestAnimationFrame(() => { scrollTo(0, back ? spots.get(to) || 0 : 0); back = false; const h = document.querySelector("[data-focus]"); if (h && !V.first) h.focus({ preventScroll: true }); V.first = false; }); };
  const y = () => { V.lastY = scrollY; };
  addEventListener("hashchange", f); addEventListener("scroll", y, { passive: true }); return () => { removeEventListener("hashchange", f); removeEventListener("scroll", y); }; }, []); };

/* ---- data files ---- */
export const DB = {}, ERR = {}; const busy = {}, ready = {};
export const onLoad = (name, fn) => { ready[name] = fn; };
export const fetchJson = async (file) => { const r = await fetch("data/" + file + ".json", { cache: "no-cache" }); if (!r.ok) throw new Error(`${file} ${r.status}`); return r.json(); };
export const load = (name) => DB[name] ? Promise.resolve(DB[name]) : busy[name] || (busy[name] = fetchJson(name).then((d) => { DB[name] = ready[name] ? ready[name](d) || d : d; delete ERR[name]; }).catch((e) => { ERR[name] = e; }).then(() => { delete busy[name]; bump(); return DB[name]; }));
/* use("people") gives the data, or null while it is on its way; the screen draws itself again when it lands */
export const use = (...names) => { let ok = true; names.forEach((n) => { if (!DB[n]) { ok = false; if (!ERR[n]) load(n); } }); return ok ? (names.length > 1 ? names.map((n) => DB[n]) : DB[names[0]]) : null; };
export const failed = (...names) => names.some((n) => ERR[n]);
export const retry = () => { Object.keys(ERR).forEach((n) => { delete ERR[n]; load(n); }); bump(); };
addEventListener("online", () => { V.online = true; retry(); }); addEventListener("offline", () => view({ online: false }));
