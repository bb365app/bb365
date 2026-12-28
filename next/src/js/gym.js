/* Gym maths: the plan builder, bar loading, calories, meals, body fat and contest prep.
   Nothing here draws a screen, so scripts/check_gym.mjs can test every number. */
import { t, ar } from "./core.js";

export const n0 = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };
const to = (x, s) => Math.round(x / s) * s;
export const kg = (x) => String(Math.round(x * 100) / 100);

/* ---- the coach ---- */
export const MUSCLE = { chest: ["Chest", "الصدر"], back: ["Back", "الظهر"], shoulders: ["Shoulders", "الأكتاف"], arms: ["Arms", "الذراعان"], legs: ["Legs", "الأرجل"], glutes: ["Glutes", "المؤخرة"], abs: ["Abs", "البطن"] };
export const COACH = {
  goal: [["muscle", "Build muscle", "بناء العضلات"], ["fat", "Lose fat", "خسارة الدهون"], ["strength", "Get stronger", "زيادة القوة"], ["prep", "Contest prep", "تجهيز لبطولة"]],
  level: [["beg", "Beginner", "مبتدئ"], ["inter", "Intermediate", "متوسط"], ["adv", "Advanced", "متقدم"]],
  equip: [["gym", "Full gym", "نادٍ كامل"], ["db", "Dumbbells", "دمبلز فقط"], ["home", "At home", "في البيت بدون أدوات"]],
  avoid: [["lowerback", "Lower back", "أسفل الظهر"], ["knees", "Knees", "الركبتان"], ["shoulders", "Shoulders", "الكتفان"]],
};
/* name: [Arabic, how it is loaded]. bar and leg: barbell, dumb: one dumbbell, stack: machine or cable, own: body weight, time: seconds */
export const MOVES = {
  "Back squat": ["سكوات خلفي", "leg"], "Front squat": ["سكوات أمامي", "leg"], "Hack squat": ["هاك سكوات", "stack"], "Goblet squat": ["سكوات جوبلت", "dumb"], "Bulgarian split squat": ["سكوات بلغاري", "own"], "Leg press": ["دفع الأرجل", "stack"], "Walking lunge": ["طعن متحرك", "dumb"], "Reverse lunge": ["طعن خلفي", "own"], "Leg extension": ["مد الأرجل", "stack"], "Step-up": ["صعود على البوكس", "own"], "Leg curl": ["ثني الأرجل", "stack"], "Seated leg curl": ["ثني الأرجل جالسًا", "stack"], "Dumbbell leg curl": ["ثني الأرجل بالدمبل", "dumb"], "Sliding leg curl": ["ثني الأرجل بالانزلاق", "own"], "Standing calf raise": ["سمانة وقوف", "stack"], "Seated calf raise": ["سمانة جلوس", "stack"], "Dumbbell calf raise": ["سمانة بالدمبل", "dumb"], "Single-leg calf raise": ["سمانة برجل واحدة", "own"],
  "Romanian deadlift": ["ديدلفت روماني", "leg"], Deadlift: ["ديدلفت", "leg"], "Dumbbell Romanian deadlift": ["ديدلفت روماني بالدمبل", "dumb"], "Single-leg hip hinge": ["انحناء الورك برجل واحدة", "own"], "Hip thrust": ["هيب ثرست", "leg"], "Dumbbell hip thrust": ["هيب ثرست بالدمبل", "dumb"], "Glute bridge": ["جسر المؤخرة", "own"], "Hip abduction machine": ["جهاز إبعاد الورك", "stack"], "Banded side walk": ["مشي جانبي بالمطاط", "own"],
  "Barbell bench press": ["بنش برس بالبار", "bar"], "Dumbbell bench press": ["بنش برس بالدمبل", "dumb"], "Machine chest press": ["جهاز ضغط الصدر", "stack"], "Floor press": ["ضغط من الأرض", "dumb"], "Push-up": ["تمرين الضغط", "own"], "Incline push-up": ["ضغط مائل على كرسي", "own"], "Decline push-up": ["ضغط والقدمان مرفوعتان", "own"], "Incline dumbbell press": ["ضغط مائل بالدمبل", "dumb"], "Incline barbell press": ["ضغط مائل بالبار", "bar"], "Cable fly": ["تفتيح بالكيبل", "stack"], "Dumbbell fly": ["تفتيح بالدمبل", "dumb"], "Pec deck": ["جهاز الفراشة", "stack"], Dip: ["ديبس", "own"],
  "Overhead press": ["ضغط أكتاف بالبار", "bar"], "Seated dumbbell shoulder press": ["ضغط أكتاف بالدمبل جالسًا", "dumb"], "Machine shoulder press": ["جهاز ضغط الأكتاف", "stack"], "Landmine press": ["ضغط لاند ماين", "bar"], "Pike push-up": ["ضغط بايك", "own"], "Cable lateral raise": ["رفرفة جانبية بالكيبل", "stack"], "Dumbbell lateral raise": ["رفرفة جانبية بالدمبل", "dumb"], "Band lateral raise": ["رفرفة جانبية بالمطاط", "own"], "Face pull": ["فيس بول", "stack"], "Rear delt fly": ["رفرفة كتف خلفي", "dumb"], "Reverse pec deck": ["جهاز الكتف الخلفي", "stack"], "Band pull-apart": ["سحب المطاط للجانبين", "own"],
  "Barbell row": ["تجديف بالبار", "bar"], "T-bar row": ["تجديف تي بار", "bar"], "One-arm dumbbell row": ["تجديف بالدمبل بيد واحدة", "dumb"], "Seated cable row": ["تجديف بالكيبل جالسًا", "stack"], "Chest-supported dumbbell row": ["تجديف بالدمبل والصدر مسنود", "dumb"], "Inverted row": ["تجديف مقلوب", "own"], "Band row": ["تجديف بالمطاط", "own"], "Lat pulldown": ["سحب أمامي", "stack"], "Dumbbell pullover": ["بول أوفر بالدمبل", "dumb"], "Pull-up": ["عقلة", "own"], "Chin-up": ["عقلة بقبضة معكوسة", "own"],
  "Barbell curl": ["بايسبس بالبار", "bar"], "Dumbbell curl": ["بايسبس بالدمبل", "dumb"], "Cable curl": ["بايسبس بالكيبل", "stack"], "Preacher curl": ["بايسبس بريتشر", "bar"], "Band curl": ["بايسبس بالمطاط", "own"], "Hammer curl": ["هامر كيرل", "dumb"], "Band hammer curl": ["هامر كيرل بالمطاط", "own"], "Rope pushdown": ["ترايسبس بالحبل", "stack"], "Overhead triceps extension": ["ترايسبس فوق الرأس", "dumb"], "Skull crusher": ["سكل كرشر", "dumb"], "Bench dip": ["ترايسبس على الكرسي", "own"], "Close-grip push-up": ["ضغط بقبضة ضيقة", "own"],
  "Cable crunch": ["كرنش بالكيبل", "stack"], "Hanging leg raise": ["رفع الأرجل معلقًا", "own"], "Dead bug": ["ديد بغ", "own"], Plank: ["بلانك", "time"], "Bike intervals": ["فترات على الدراجة", "time"], "Jump rope intervals": ["فترات نط الحبل", "time"], "Posing practice": ["تدريب الاستعراض", "time"],
};
export const move = (n) => (ar() && MOVES[n] ? MOVES[n][0] : n);
export const loadOf = (n) => (MOVES[n] ? MOVES[n][1] : "stack");
/* one slot of a training day: m muscle, c compound lift, then the exercise for a gym, for dumbbells and for home,
   what replaces it when a joint hurts (same three places), and other exercises that do the same work */
const SLOT = {
  squat: { m: "legs", c: 1, x: ["Back squat", "Goblet squat", "Bulgarian split squat"], knees: ["Hip thrust", "Hip thrust", "Glute bridge"], lowerback: ["Leg press", "Goblet squat", "Bulgarian split squat"], alt: ["Front squat", "Hack squat", "Leg press"] },
  hinge: { m: "glutes", c: 1, x: ["Romanian deadlift", "Dumbbell Romanian deadlift", "Single-leg hip hinge"], lowerback: ["Hip thrust", "Glute bridge", "Glute bridge"], alt: ["Deadlift", "Hip thrust"] },
  hpush: { m: "chest", c: 1, x: ["Barbell bench press", "Dumbbell bench press", "Push-up"], shoulders: ["Machine chest press", "Floor press", "Incline push-up"], alt: ["Machine chest press", "Dip"] },
  ipush: { m: "chest", c: 1, x: ["Incline dumbbell press", "Incline dumbbell press", "Decline push-up"], shoulders: ["Cable fly", "Dumbbell fly", "Incline push-up"], alt: ["Incline barbell press", "Cable fly", "Pec deck"] },
  vpush: { m: "shoulders", c: 1, x: ["Overhead press", "Seated dumbbell shoulder press", "Pike push-up"], shoulders: ["Landmine press", "Dumbbell lateral raise", "Band lateral raise"], alt: ["Machine shoulder press"] },
  hpull: { m: "back", c: 1, x: ["Barbell row", "One-arm dumbbell row", "Inverted row"], lowerback: ["Seated cable row", "Chest-supported dumbbell row", "Inverted row"], alt: ["T-bar row", "Chest-supported dumbbell row"] },
  vpull: { m: "back", c: 1, x: ["Lat pulldown", "Dumbbell pullover", "Pull-up"], alt: ["Pull-up", "Chin-up"] },
  row2: { m: "back", c: 0, x: ["Seated cable row", "Chest-supported dumbbell row", "Band row"], alt: ["T-bar row"] },
  lateral: { m: "shoulders", c: 0, x: ["Cable lateral raise", "Dumbbell lateral raise", "Band lateral raise"] },
  reardelt: { m: "shoulders", c: 0, x: ["Face pull", "Rear delt fly", "Band pull-apart"], alt: ["Reverse pec deck"] },
  biceps: { m: "arms", c: 0, x: ["Barbell curl", "Dumbbell curl", "Band curl"], alt: ["Cable curl", "Preacher curl"] },
  biceps2: { m: "arms", c: 0, x: ["Hammer curl", "Hammer curl", "Band hammer curl"], alt: ["Cable curl"] },
  triceps: { m: "arms", c: 0, x: ["Rope pushdown", "Overhead triceps extension", "Bench dip"], shoulders: ["Rope pushdown", "Skull crusher", "Close-grip push-up"], alt: ["Dip"] },
  triceps2: { m: "arms", c: 0, x: ["Overhead triceps extension", "Skull crusher", "Close-grip push-up"], alt: ["Rope pushdown"] },
  legpress: { m: "legs", c: 1, x: ["Leg press", "Walking lunge", "Reverse lunge"], knees: ["Hip thrust", "Glute bridge", "Glute bridge"], alt: ["Hack squat", "Walking lunge"] },
  legext: { m: "legs", c: 0, x: ["Leg extension", "Step-up", "Step-up"], knees: ["Hip abduction machine", "Banded side walk", "Banded side walk"] },
  legcurl: { m: "legs", c: 0, x: ["Leg curl", "Dumbbell leg curl", "Sliding leg curl"], alt: ["Seated leg curl"] },
  calves: { m: "legs", c: 0, x: ["Standing calf raise", "Dumbbell calf raise", "Single-leg calf raise"], alt: ["Seated calf raise"] },
  glute: { m: "glutes", c: 1, x: ["Hip thrust", "Dumbbell hip thrust", "Glute bridge"], alt: ["Hip abduction machine"] },
  core: { m: "abs", c: 0, x: ["Cable crunch", "Dead bug", "Plank"], alt: ["Hanging leg raise", "Plank"] },
};
const EQ = { gym: 0, db: 1, home: 2 };
/* what a day trains, heaviest work first */
const DAYS = {
  full: ["squat", "hpush", "hpull", "vpush", "hinge", "vpull", "biceps", "triceps", "core"], fullB: ["hinge", "ipush", "vpull", "legpress", "lateral", "row2", "triceps", "biceps", "core"],
  upper: ["hpush", "hpull", "vpush", "vpull", "ipush", "lateral", "biceps", "triceps", "reardelt"], lower: ["squat", "hinge", "legpress", "legcurl", "calves", "core", "legext", "glute"],
  push: ["hpush", "ipush", "vpush", "lateral", "triceps", "triceps2", "core"], pull: ["vpull", "hpull", "row2", "reardelt", "biceps", "biceps2", "core"], legs: ["squat", "hinge", "legpress", "legcurl", "legext", "calves", "glute"],
};
const ALL = Object.keys(MUSCLE), FITS = { upper: ["chest", "back", "shoulders", "arms", "abs"], lower: ["legs", "glutes", "abs"], push: ["chest", "shoulders", "arms", "abs"], pull: ["back", "arms", "abs"], legs: ["legs", "glutes", "abs"], full: ALL, fullB: ALL };
const EXTRA = { chest: "ipush", back: "row2", shoulders: "lateral", arms: "biceps2", legs: "legext", glutes: "glute", abs: "core" };
/* seven days from the first training day of the week */
export const SPLIT = {
  3: { name: "Full body", ar: "الجسم كامل", days: ["full", null, "fullB", null, "full", null, null] },
  4: { name: "Upper / Lower", ar: "علوي وسفلي", days: ["upper", "lower", null, "upper", "lower", null, null] },
  5: { name: "Upper / Lower + Push Pull Legs", ar: "علوي وسفلي، ثم دفع وسحب وأرجل", days: ["upper", "lower", null, "push", "pull", "legs", null] },
  6: { name: "Push Pull Legs", ar: "دفع وسحب وأرجل", days: ["push", "pull", "legs", "push", "pull", "legs", null] },
};
export const TYPE = { full: ["Full body A", "الجسم كامل A", "yel", "open"], fullB: ["Full body B", "الجسم كامل B", "grn", "classic"], upper: ["Upper", "علوي", "red", "most"], lower: ["Lower", "سفلي", "blue", "squat"], push: ["Push", "دفع", "red", "press"], pull: ["Pull", "سحب", "blue", "d212"], legs: ["Legs", "أرجل", "yel", "squat"] };
export const planName = (p) => { const s = Object.values(SPLIT).find((x) => x.name === p.name); return s ? t(s.name, s.ar) : p.name; };
const COUNT = { 45: 5, 60: 6, 75: 7, 90: 8 };
/* sets, reps and rest for one exercise; rank is its place in the day */
export const dose = (goal, level, compound, rank) => {
  let r;
  if (goal === "strength") r = compound ? (rank === 0 ? [5, "3–5", "3 min"] : [4, "5–8", "2–3 min"]) : [3, "8–12", "90 s"];
  else if (goal === "fat" || goal === "prep") r = compound ? [3, "8–12", "90 s"] : [3, "12–15", "60 s"];
  else r = compound ? [rank < 2 ? 4 : 3, "6–10", "2–3 min"] : [3, "10–15", "60–90 s"];
  if (level === "beg") r[0] = Math.max(2, r[0] - 1);
  if (level === "adv" && compound && rank < 2) r[0] += 1;
  return r;
};
/* the plan is saved in the shape the live version already uses: an exercise is [name, "4 × 6–10", rest, muscle, sets] */
export const buildPlan = (c) => {
  const split = SPLIT[c.days] || SPLIT[4], eq = EQ[c.equip] || 0;
  const days = split.days.map((type) => {
    if (!type) return null;
    const slots = DAYS[type].slice(0, COUNT[c.mins] || 6);
    c.focus.forEach((m) => { if (FITS[type].includes(m) && !slots.includes(EXTRA[m]) && slots.filter((s) => SLOT[s].m === m).length < 2) slots.push(EXTRA[m]); });
    const seen = new Set(), ex = [];
    slots.forEach((s, i) => {
      const L = SLOT[s]; let name = L.x[eq]; c.avoid.forEach((a) => { if (L[a]) name = L[a][eq]; });
      if (seen.has(name)) return; seen.add(name);
      const [sets0, reps, rest] = dose(c.goal, c.level, L.c, i), sets = sets0 + (c.focus.includes(L.m) ? 1 : 0);
      ex.push([name, name === "Plank" ? `${sets} × 45 s` : `${sets} × ${reps}`, rest, L.m, sets]);
    });
    if (c.goal === "fat" || c.goal === "prep") ex.push([c.equip === "gym" ? "Bike intervals" : "Jump rope intervals", "8 × 30 s", "60 s", null, 0]);
    if (c.goal === "prep" && ["legs", "lower", "fullB"].includes(type)) ex.push(["Posing practice", "5 × 1 min", "30 s", null, 0]);
    return { t: type, label: TYPE[type][0], ex };
  });
  return { name: split.name, days, vol: volume(days) };
};
export const volume = (days) => { const v = {}; ALL.forEach((m) => { v[m] = 0; }); days.forEach((d) => d && d.ex.forEach((x) => { if (x[3]) v[x[3]] += x[4]; })); return v; };
/* other exercises that can stand in for this one, without the joints to go easy on */
export const swaps = (name, c) => {
  const eq = EQ[c.equip] || 0, out = new Set(); const hurt = new Set();
  Object.values(SLOT).forEach((L) => c.avoid.forEach((a) => { if (L[a]) { hurt.add(L.x[eq]); (L.alt || []).forEach((n) => hurt.add(n)); } }));
  Object.values(SLOT).forEach((L) => { const own = [...L.x, ...(L.alt || [])]; if (!own.includes(name) && !["knees", "lowerback", "shoulders"].some((a) => L[a] && L[a].includes(name))) return; (eq === 0 ? own : L.x.slice(eq)).forEach((n) => out.add(n)); c.avoid.forEach((a) => L[a] && L[a].slice(eq, eq + 1).forEach((n) => out.add(n))); });
  out.delete(name); return [...out].filter((n) => !hurt.has(n)).slice(0, 7);
};
export const split = (sr) => { const [a, b] = sr.split(" × "), m = b.match(/^(\d+)(?:–(\d+))?(.*)$/); return { sets: +a, lo: +m[1], hi: +(m[2] || m[1]), unit: m[3].trim() }; };
export const restSec = (r) => { const m = r.match(/(\d+)(?:–(\d+))?\s*(min|s)/); if (!m) return 90; const v = m[2] ? (+m[1] + +m[2]) / 2 : +m[1]; return m[3] === "min" ? v * 60 : v; };
export const restText = (r) => (ar() ? r.replace("3 min", "3 دقائق").replace("min", "دقائق").replace(/ s$/, " ثانية") : r);
/* warm-up, 40 seconds a set and the rests */
export const minutes = (d) => Math.round((480 + d.ex.reduce((n, [, sr, rest]) => { const x = split(sr), one = x.unit === "s" ? x.lo : x.unit === "min" ? x.lo * 60 : 40; return n + x.sets * (one + restSec(rest)); }, 0)) / 300) * 5;

/* ---- how heavy today? Double progression: first more reps, then more weight ---- */
const STEP = { bar: 2.5, leg: 5, dumb: 2, stack: 2.5 };
export const oneRep = (w, r) => { if (!(w > 0 && r >= 1)) return 0; if (r === 1) return w; return (w * (1 + r / 30) + (w * 36) / (37 - Math.min(r, 36))) / 2; };
const LIFT_OF = { "Barbell bench press": "bench", "Back squat": "squat", Deadlift: "dead", "Overhead press": "press" };
/* log: past sessions of this exercise, newest last, each {d, s: [[kg, reps], …]}; best: one-rep max of the four big lifts */
export const nextLoad = (name, sr, log = [], best = {}) => {
  const kind = loadOf(name), { lo, hi, unit } = split(sr); if (kind === "time" || unit) return null; const last = log[log.length - 1], step = STEP[kind];
  if (last && last.s.length) {
    const top = Math.max(...last.s.map((s) => s[0])), at = last.s.filter((s) => s[0] === top), low = Math.min(...at.map((s) => s[1]));
    if (kind === "own" && !top) return { w: 0, r: low >= hi ? hi : low + 1, why: low >= hi ? "harder" : "rep", last };
    if (low >= hi) return { w: kind === "own" ? to(top + 2.5, 2.5) : to(top + step, step === 2 ? 1 : 1.25), r: lo, why: "up", last };
    if (at[0][1] < lo) return { w: Math.max(0, to(top * 0.95, step === 2 ? 1 : 1.25)), r: lo, why: "down", last };
    return { w: top, r: Math.min(hi, low + 1), why: "rep", last };
  }
  const m = best[LIFT_OF[name]]; if (m > 0) return { w: to(m / (1 + (hi + 2) / 30), 2.5), r: hi, why: "max" };
  return null;
};
export const tons = (sets) => sets.reduce((n, [w, r]) => n + w * r, 0);

/* ---- the bar: which plates go on each side; off: kilos that no plate can make ---- */
export const PLATES = [[25, "red"], [20, "blue"], [15, "yel"], [10, "grn"], [5, "wht"], [2.5, "iron"], [1.25, "iron"]];
export const loadBar = (total, bar = 20, have = PLATES.map((p) => p[0])) => { let left = (total - bar) / 2; const side = []; if (left < 0) return { side, off: total - bar, low: true }; PLATES.forEach(([w, c]) => { if (!have.includes(w)) return; while (left >= w - 1e-9) { side.push([w, c]); left -= w; } }); return { side, off: Math.round(left * 200) / 100 }; };
export const PERCENT = [[100, 1], [95, 2], [90, 4], [85, 6], [80, 8], [75, 10], [70, 12], [65, 15]];

/* ---- calories ---- */
export const ACTIVITY = [["1.2", "Mostly sitting", "جلوس أغلب اليوم", "little training", "تمرين قليل"], ["1.375", "Light", "خفيف", "training 1–3 days a week", "تمرين 1–3 أيام في الأسبوع"], ["1.55", "Moderate", "متوسط", "training 3–5 days a week", "تمرين 3–5 أيام في الأسبوع"], ["1.725", "High", "عالٍ", "training 6–7 days a week", "تمرين 6–7 أيام في الأسبوع"], ["1.9", "Athlete", "رياضي", "hard training twice a day", "تمرين قوي مرتين في اليوم"]];
export const GOALS = [["0.8", "Cut", "تنشيف", "20% under", "أقل بـ 20%"], ["1", "Hold", "ثبات", "same weight", "نفس الوزن"], ["1.1", "Lean bulk", "زيادة نظيفة", "10% over", "أكثر بـ 10%"], ["1.15", "Bulk", "تضخيم", "15% over", "أكثر بـ 15%"]];
const PROTEIN = { 0.8: 2.3, 1: 2, 1.1: 2, 1.15: 1.8 };
export const body = (b) => {
  const w = n0(b.weight), h = n0(b.height), a = n0(b.age), bf = n0(b.bf);
  if (!(a >= 15 && a <= 90 && w >= 30 && w <= 250 && h >= 120 && h <= 230)) return null;
  const lean = bf >= 3 && bf <= 60, rest = lean ? 370 + 21.6 * w * (1 - bf / 100) : 10 * w + 6.25 * h - 5 * a + 5;
  return { w, rest, burn: rest * parseFloat(b.act), how: lean ? "Katch-McArdle" : "Mifflin-St Jeor" };
};
/* burn: what the body really uses a day, when the diary knows it (see trueBurn) */
export const target = (b, burn) => { const s = body(b); if (!s) return null; const day = burn || s.burn, kcal = day * parseFloat(b.goal), p = s.w * PROTEIN[parseFloat(b.goal)], f = Math.max((kcal * 0.25) / 9, s.w * 0.7), c = Math.max(0, (kcal - p * 4 - f * 9) / 4); return { ...s, day, kcal, p, c, f, per: PROTEIN[parseFloat(b.goal)], water: s.w * 0.035, fib: (kcal / 1000) * 14 }; };
/* calories in, and what the scale did about it. eaten {day: {k}}, log [{d, w}]: needs 10 written days across two weeks */
export const trueBurn = (eaten, log, today) => {
  const DAY = 864e5, T = Date.parse(today), from = T - 28 * DAY, D = Object.entries(eaten || {}).filter(([d, x]) => Date.parse(d) >= from && Date.parse(d) < T && x.k > 800);
  const W = (log || []).filter((x) => Date.parse(x.d) >= from); if (D.length < 10 || W.length < 4) return null; const span = (Date.parse(W[W.length - 1].d) - Date.parse(W[0].d)) / DAY; if (span < 13) return null;
  const kgDay = slope(W) , avg = D.reduce((n, [, x]) => n + x.k, 0) / D.length, burn = avg - kgDay * 7700; return burn > 1000 && burn < 7000 ? { burn, avg, week: kgDay * 7, days: D.length } : null;
};
/* kilos a day, from the straight line that fits every weigh-in best */
export const slope = (log) => { const x = log.map((p) => Date.parse(p.d) / 864e5), y = log.map((p) => p.w), n = x.length, mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n; let up = 0, dn = 0; x.forEach((v, i) => { up += (v - mx) * (y[i] - my); dn += (v - mx) ** 2; }); return dn ? up / dn : 0; };

/* ---- food: v = [kcal, protein, carbs, fat, fibre] in 100 g ---- */
export const sum = (items) => items.reduce((T, [f, g]) => T.map((x, i) => x + ((f.v[i] || 0) * g) / 100), [0, 0, 0, 0, 0]);
const solve3 = (A, b) => { const M = A.map((r, i) => [...r, b[i]]); for (let i = 0; i < 3; i++) { let p = i; for (let k = i + 1; k < 3; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k; [M[i], M[p]] = [M[p], M[i]]; if (Math.abs(M[i][i]) < 1e-9) return null; for (let k = 0; k < 3; k++) if (k !== i) { const q = M[k][i] / M[i][i]; for (let j = i; j < 4; j++) M[k][j] -= q * M[i][j]; } } return M.map((r, i) => r[3] / r[i]); };
/* grams of a protein food, a starch and a fat that meet protein, carbs and fat together, after what is already on the plate */
export const portions = (P, C, F, want, fixed = []) => {
  const base = sum(fixed), need = [1, 2, 3].map((i) => want[i] - base[i]); const L = [P, C, F], A = [1, 2, 3].map((i) => L.map((f) => (f ? f.v[i] / 100 : 0))); L.forEach((f, k) => { if (!f) A.forEach((r, i) => { r[k] = i === k ? 1 : 0; }); });
  let g = solve3(A, need) || [0, 0, 0]; const top = [450, 600, 60];
  /* a negative amount means another food already brings enough of it */
  if (g.some((x) => x < 0)) { const drop = g.map((x) => x < 0); const q = [0, 1, 2].map((k) => (drop[k] || !L[k] ? 0 : Math.max(0, need[k]) / (L[k].v[k + 1] / 100))); if (!drop[0] && P && C && !drop[1]) { const pc = C.v[1] / 100, cp = P.v[2] / 100, a = P.v[1] / 100, d = C.v[2] / 100, det = a * d - pc * cp; q[0] = Math.max(0, (need[0] * d - need[1] * pc) / det); q[1] = Math.max(0, (need[1] * a - need[0] * cp) / det); } g = q; }
  return g.map((x, i) => (L[i] ? Math.max(0, Math.min(top[i], to(x, i === 2 ? 1 : 5))) : 0));
};

/* ---- body fat: the US Navy tape method, for men ---- */
export const FATZ = [[6, "Essential fat", "الحد الأدنى"], [14, "Athlete", "رياضي"], [18, "Fit", "لائق"], [25, "Average", "متوسط"], [40, "Above average", "فوق المتوسط"]];
export const bodyFat = (h, neck, waist) => { if (!(h >= 120 && h <= 230 && neck > 20 && waist > 40)) return null; const d = waist - neck; if (d <= 0) return { bad: true }; const bf = 495 / (1.0324 - 0.19077 * Math.log10(d) + 0.15456 * Math.log10(h)) - 450; return bf >= 2 && bf <= 60 ? { bf, zone: FATZ.findIndex((z) => bf < z[0]) < 0 ? 4 : FATZ.findIndex((z) => bf < z[0]) } : { bad: true }; };

/* ---- contest prep ---- */
export const prep = ({ weight, stage, days }) => {
  const w = n0(weight), s = n0(stage), weeks = Math.max(0, Math.ceil(days / 7)), cut = Math.min(weeks, 20);
  const phase = days < 0 ? "past" : days === 0 ? "show" : days <= 7 ? "peak" : weeks <= 8 ? "final" : weeks <= 20 ? "cut" : "off";
  const o = { days, weeks, cut, phase }; if (!(w >= 30 && s >= 30) || days <= 7) return o; if (w <= s) return { ...o, none: true };
  const lose = w - s, week = lose / cut, rate = (week / w) * 100; return { ...o, w, s, lose, week, rate, pace: rate > 1 ? "fast" : rate >= 0.5 ? "good" : "slow", at: (k) => (k >= cut ? w : w - (lose * (cut - k)) / cut) };
};
/* best estimated single on a list of logged sessions */
export const peak = (L) => Math.max(0, ...L.flatMap((x) => x.s.map(([w, r]) => oneRep(w, Math.min(r, 15)))));
