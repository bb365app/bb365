/* The gym floor: every tool, and says where you stand before you open it. */
import { PartnerRows } from "./partners.jsx";
import { S, DB, ar, t, use, now, num, today, fDate, daysTo, daysLeft, nDays, cnt } from "./core.js";
import { Go, Head } from "./ui.jsx";
import { ToolCard } from "./toolcard.jsx";
import { sn } from "./names.js";
import { showById } from "./db.js";
import { TYPE, planName, minutes, target, sum, slope, kg, n0 } from "./gym.js";
import { todayIs, sessionsLeft } from "./coach.jsx";
import { STUDIES } from "./learn.js";

const isDay = () => S.food.day === today();
/* one short line for a tool, from what this phone already knows; empty: the card says what the tool does */
const LINE = {
  coach: () => { const p = S.coachPlan; if (!p) return ""; const d = p.days[todayIs()]; return d ? t(`Today: ${TYPE[d.t][0]}, about ${minutes(d)} min`, `اليوم: ${TYPE[d.t][1]}، نحو ${minutes(d)} دقيقة`) : t("Rest day", "اليوم راحة"); },
  form: () => { const r = S.form[S.form.length - 1]; return r ? t(`Last set: ${r.s} of 100 on ${fDate(r.d, false)}`, `آخر جولة: ${r.s} من 100 في ${fDate(r.d, false)}`) : ""; },
  onerm: () => { const L = [["bench", t("bench", "بنش")], ["squat", t("squat", "سكوات")], ["dead", t("deadlift", "ديدلفت")]].filter(([k]) => n0(S.orm.best && S.orm.best[k]) > 0); return L.length ? L.map(([k, l]) => `${l} ${kg(S.orm.best[k])}`).join(ar() ? "، " : ", ") + t(" kg", " كجم") : ""; },
  food: () => { use("foods"); const F = DB.foods, T = target(S.body); if (isDay() && F && Object.keys(S.food.items).length) { const k = sum(Object.entries(S.food.items).map(([id, g]) => [F.by[id], g]).filter(([f]) => f))[0]; return T ? t(`${num(k)} of ${num(T.kcal)} kcal today`, `اليوم ${num(k)} من ${num(T.kcal)} سعرة`) : t(`${num(k)} kcal today`, `اليوم ${num(k)} سعرة`); } return ""; },
  nutrition: () => { const T = target(S.body); return T ? t(`${num(T.kcal)} kcal and ${num(T.p)} g protein a day`, `${num(T.kcal)} سعرة و${num(T.p)} غ بروتين في اليوم`) : ""; },
  prep: () => { const p = S.prep, e = p.show && showById(p.show), d = p.date ? daysLeft(p.date) : -1; return d >= 0 ? t(`${nDays(d)} to ${e ? sn(e.n) : "your show"}`, `بقي ${nDays(d)} على ${e ? sn(e.n) : "بطولتك"}`) : ""; },
  progress: () => { const L = S.log; if (!L.length) return ""; const w = L[L.length - 1].w, r = L.filter((x) => Date.parse(x.d) > now() - 21 * 864e5); const s = r.length > 2 ? slope(r) * 7 : 0; return `${kg(w)} ${t("kg", "كجم")}${Math.abs(s) >= 0.05 ? t(`, ${s > 0 ? "up" : "down"} ${Math.abs(s).toFixed(1)} a week`, `، ${s > 0 ? "يزيد" : "ينزل"} ${Math.abs(s).toFixed(1)} في الأسبوع`) : ""}`; },
  fat: () => { const h = S.fat.hist, x = h && h[h.length - 1]; return x ? t(`${x.v}% on ${fDate(x.d, false)}`, `${x.v}% في ${fDate(x.d, false)}`) : ""; },
  studies: () => cnt(STUDIES.length, ["دراسة واحدة", "دراستان", "دراسات", "دراسة"], ["study", "studies"]),
};
export const GROUPS = () => [[t("Train", "التمرين"), ["coach", "form", "onerm", "posing"]], [t("Eat", "الأكل"), ["food", "nutrition"]], [t("Prepare and track", "التجهيز والمتابعة"), ["prep", "progress", "fat"]], [t("Learn", "تعلّم"), ["studies", "facts"]]];
export const Tools = () => {
  const p = S.coachPlan, d = p && p.days[todayIs()], left = p ? sessionsLeft() : 0, T = d && TYPE[d.t];
  return <><Head title={t("Tools", "الأدوات")} back={false} />
    <a class="plan" href={d ? "#coach-" + todayIs() : "#coach"}><span><b>{d ? t(`Start: ${T[0]}`, `ابدأ: ${T[1]}`) : p ? t("My plan", "خطتي") : t("Build my plan", "ابنِ خطتي")}</b><small>{d ? t(`${d.ex.length} exercises, about ${minutes(d)} min`, `${cnt(d.ex.length, ["تمرين", "تمرينان", "تمارين", "تمرينًا"], ["", ""])}، نحو ${minutes(d)} دقيقة`) : p ? t("Rest day. Muscle grows now.", "يوم راحة. العضلة تنمو الآن.") : t("Six questions, one weekly plan", "ستة أسئلة، وخطة أسبوعية")}{p && left > 0 && <> · {t(`${left} ${left === 1 ? "session" : "sessions"} left this week`, `بقي ${cnt(left, ["تمرين واحد", "تمرينان", "تمارين", "تمرينًا"], ["", ""])} هذا الأسبوع`)}</>}</small></span><Go s={20} /></a>
    {GROUPS().map(([g, L]) => <section key={g} class="sec tsec"><h2>{g}</h2><div class="tgrid">{L.map((k) => <ToolCard key={k} k={k} line={LINE[k] && LINE[k]()} />)}</div></section>)}<PartnerRows /></>;
};
