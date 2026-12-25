/* The gym floor: every tool is a plate in a stack, and says where you stand before you open it. */
import { S, DB, ar, t, use, now, num, today, fDate, daysTo, nDays, cnt } from "./core.js";
import { cx, Ic, Go, Fig, Fit, Btn, Plate } from "./ui.jsx";
import { sn } from "./names.js";
import { showById } from "./db.js";
import { TYPE, planName, minutes, target, sum, slope, kg, n0 } from "./gym.js";
import { todayIs, sessionsLeft } from "./coach.jsx";
import { STUDIES } from "./learn.js";

const isDay = () => S.food.day === today();
/* one short line for each tool, from what this phone already knows */
const LINE = {
  coach: () => { const p = S.coachPlan; if (!p) return t("A weekly plan that fits you, in a minute", "خطة أسبوعية على مقاسك في دقيقة"); const d = p.days[todayIs()]; return d ? t(`Today: ${TYPE[d.t][0]}, about ${minutes(d)} min`, `اليوم: ${TYPE[d.t][1]}، نحو ${minutes(d)} دقيقة`) : t("Rest day", "اليوم راحة"); },
  form: () => { const r = S.form[S.form.length - 1]; return r ? t(`Last set: ${r.s} of 100 on ${fDate(r.d, false)}`, `آخر جولة: ${r.s} من 100 في ${fDate(r.d, false)}`) : t("Film a set, get a score for every rep", "صوّر جولة وخذ درجة لكل عدّة"); },
  onerm: () => { const L = [["bench", t("bench", "بنش")], ["squat", t("squat", "سكوات")], ["dead", t("deadlift", "ديدلفت")]].filter(([k]) => n0(S.orm.best && S.orm.best[k]) > 0); return L.length ? L.map(([k, l]) => `${l} ${kg(S.orm.best[k])}`).join(ar() ? "، " : ", ") + t(" kg", " كجم") : t("Your one-rep max, and how to load the bar", "أقصى وزن لعدّة واحدة، وكيف تحمّل البار"); },
  posing: () => t("The judge calls the pose, you hold it", "الحكم ينادي الوضعية وأنت تثبت"),
  food: () => { use("foods"); const F = DB.foods, T = target(S.body); if (isDay() && F && Object.keys(S.food.items).length) { const k = sum(Object.entries(S.food.items).map(([id, g]) => [F.by[id], g]).filter(([f]) => f))[0]; return T ? t(`${num(k)} of ${num(T.kcal)} kcal today`, `اليوم ${num(k)} من ${num(T.kcal)} سعرة`) : t(`${num(k)} kcal today`, `اليوم ${num(k)} سعرة`); } return t("Write down your day, or get one ready to cook", "سجّل أكلك، أو خذ يومًا جاهزًا"); },
  nutrition: () => { const T = target(S.body); return T ? t(`${num(T.kcal)} kcal and ${num(T.p)} g protein a day`, `${num(T.kcal)} سعرة و${num(T.p)} غ بروتين في اليوم`) : t("Your calories and macros", "سعراتك والبروتين والكارب والدهون"); },
  prep: () => { const p = S.prep, e = p.show && showById(p.show), d = p.date ? daysTo(p.date) : -1; return d >= 0 ? t(`${nDays(d)} to ${e ? sn(e.n) : "your show"}`, `بقي ${nDays(d)} على ${e ? sn(e.n) : "بطولتك"}`) : t("Pick a show and plan your weight week by week", "اختر بطولة وخطط وزنك أسبوعًا بأسبوع"); },
  progress: () => { const L = S.log; if (!L.length) return t("Weight, photos and sets, on this phone only", "الوزن والصور والجولات، على هاتفك فقط"); const w = L[L.length - 1].w, r = L.filter((x) => Date.parse(x.d) > now() - 21 * 864e5); const s = r.length > 2 ? slope(r) * 7 : 0; return `${kg(w)} ${t("kg", "كجم")}${Math.abs(s) >= 0.05 ? t(`, ${s > 0 ? "up" : "down"} ${Math.abs(s).toFixed(1)} a week`, `، ${s > 0 ? "يزيد" : "ينزل"} ${Math.abs(s).toFixed(1)} في الأسبوع`) : ""}`; },
  fat: () => { const h = S.fat.hist, x = h && h[h.length - 1]; return x ? t(`${x.v}% on ${fDate(x.d, false)}`, `${x.v}% في ${fDate(x.d, false)}`) : t("From a tape measure", "بشريط قياس فقط"); },
  studies: () => cnt(STUDIES.length, ["دراسة واحدة", "دراستان", "دراسات بمصادرها", "دراسة بمصادرها"], ["study with its source", "studies with their sources"]),
  facts: () => t("Turn a card, open its source", "اقلب بطاقة وافتح مصدرها"),
};
/* red 25, blue 20, yellow 15, green 10: the heavier the plate, the more you will use it */
export const GROUPS = () => [
  [t("Train", "التمرين"), [["coach", "red", "barbell", t("Coach", "المدرب")], ["form", "blue", "video-camera", t("Form check", "تحليل الأداء")], ["onerm", "yel", "scales", t("One-rep max", "الوزن الأقصى")], ["posing", "grn", "person-arms-spread", t("Posing practice", "تدريب الوضعيات")]]],
  [t("Eat", "الأكل"), [["food", "red", "fork-knife", t("Food diary", "يوميات الأكل")], ["nutrition", "yel", "fire", t("Calories", "حاسبة السعرات")]]],
  [t("Prepare and track", "التجهيز والمتابعة"), [["prep", "blue", "flag-banner", t("Contest prep", "التجهيز للبطولة")], ["progress", "grn", "chart-line-up", t("Progress", "تقدّمك")], ["fat", "wht", "ruler", t("Body fat", "نسبة الدهون")]]],
  [t("Learn", "تعلّم"), [["studies", "yel", "flask", t("Studies", "الدراسات")], ["facts", "wht", "lightbulb", t("Facts", "معلومات")]]],
];
const Slab = ({ k, c, icon, name, i, n }) => <a class={cx("slab", "b-" + c)} href={"#" + k} style={{ "--h": `${104 - i * 9}px`, zIndex: n - i }}><span class="tex" /><Ic n={icon} f s={34 - i * 2} /><span><b class="d">{name}</b><small>{LINE[k]()}</small></span><Go s={22} /></a>;

export const Tools = () => {
  const p = S.coachPlan, d = p && p.days[todayIs()], left = p ? sessionsLeft() : 0, T = d && TYPE[d.t];
  return <><div class="shero b-yel thero"><span class="tex" /><Fig n="dead" eager /><div class="shero-in"><p class="s-k">{d ? t("Today's session", "تمرين اليوم") : t("From the gym floor to the stage", "من صالة الحديد إلى المسرح")}</p><Fit lines={[d ? t(T[0], T[1]) : t("Tools", "الأدوات")]} max={innerWidth >= 1000 ? 130 : 78} /></div><i class="s-edge" /></div>
    <div class="now"><p>{d ? t(`${d.ex.length} exercises, about ${minutes(d)} min`, `${cnt(d.ex.length, ["تمرين", "تمرينان", "تمارين", "تمرينًا"], ["", ""])}، نحو ${minutes(d)} دقيقة`) : p ? t("Rest day. Muscle grows now.", "يوم راحة. العضلة تنمو الآن.") : t("Six questions, one weekly plan.", "ستة أسئلة، وخطة أسبوعية.")}{p && left > 0 && <small>{t(`${left} ${left === 1 ? "session" : "sessions"} left this week`, `بقي ${cnt(left, ["تمرين واحد", "تمرينان", "تمارين", "تمرينًا"], ["", ""])} هذا الأسبوع`)}</small>}</p><Btn href={d ? "#coach-" + todayIs() : "#coach"} icon={d ? "play" : "barbell"}>{d ? t("Start", "ابدأ") : p ? t("My plan", "خطتي") : t("Build my plan", "ابنِ خطتي")}</Btn></div>
    <div class="racks">{GROUPS().map(([g, L]) => <section key={g}><h2>{g}</h2><div class="stack">{L.map(([k, c, ic, n], i) => <Slab key={k} k={k} c={c} icon={ic} name={n} i={i} n={L.length} />)}</div></section>)}</div></>;
};
