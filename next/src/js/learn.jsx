/* Studies: one number to remember each. Facts: a wall of posters. */
import { useState } from "preact/hooks";
import { ar, t, cnt } from "./core.js";
import { cx, Ic, Head, Seg, Plate, Btn } from "./ui.jsx";
import { STUDIES, FACTS } from "./learn.js";
import { share } from "./share.js";
const L = (x) => t(x[0], x[1]);

export const Studies = ({ arg }) => { const [open, setOpen] = useState(arg || STUDIES[0].id); return <><Head title={t("Studies", "الدراسات")} sub={t("One number to remember from each, and the paper behind it", "رقم واحد تتذكره من كل دراسة، والبحث الذي وراءه")} /><ol class="studs">{STUDIES.map((s) => { const on = open === s.id; return <li key={s.id} class={cx("stud", on && "on")}><button type="button" aria-expanded={on} onClick={() => setOpen(on ? "" : s.id)}><span class={cx("stud-n", "b-" + s.c)}><span class="tex" /><b class="d">{L(s.big)}</b><small>{L(s.u)}</small></span><span class="stud-q"><b class="d">{L(s.q)}</b>{s.isNew && <em>{t("New, 2026", "جديدة 2026")}</em>}</span><Ic n={on ? "caret-up" : "caret-down"} s={22} /></button>
  {on && <div class="stud-b"><p>{L(s.f)}</p><p class="stud-d"><Plate s={24} c="yel" /><b>{L(s.d)}</b></p><p class="mut">{L(s.w)}</p><a class="src" href={s.url} target="_blank" rel="noopener"><Ic n="arrow-square-out" s={17} /><bdi>{s.s}</bdi></a></div>}</li>; })}</ol><section class="sec"><p class="fine">{t("Short summaries in our words. They describe averages, not you. Not medical advice.", "ملخصات قصيرة بكلماتنا. تصف المتوسط ولا تصفك أنت. وليست نصيحة طبية.")}</p></section></>; };

const KIND = { story: ["yel", ["History", "التاريخ"], "win"], rules: ["red", ["The rules", "القوانين"], "open"], body: ["blue", ["Your body", "جسمك"], "classic"], food: ["grn", ["Food", "الأكل"], "press"] };
export const Facts = () => { const [k, setK] = useState(""); const X = FACTS.filter((f) => !k || f[0] === k); return <><Head title={t("Facts", "معلومات")} sub={t("Each one opens its source", "كل معلومة تفتح مصدرها")} /><div class="pad"><Seg label={t("Kind", "النوع")} v={k} on={setK} items={[["", t("All", "الكل")], ...Object.entries(KIND).map(([a, b]) => [a, L(b[1])])]} /></div>
  <div class="wall">{X.map(([kd, big, line, sn, url]) => { const [c, , fig] = KIND[kd]; return <article key={big[0] + kd} class={cx("fact", "b-" + c)}><span class="tex" /><h2 class="d">{L(big)}</h2><p>{L(line)}</p><footer><a class="src" href={url} target="_blank" rel="noopener"><Ic n="arrow-square-out" s={17} /><bdi>{sn}</bdi></a><button type="button" class="ib" aria-label={t("Share", "مشاركة")} onClick={() => share({ title: L(big), text: `${L(big)}. ${L(line)}`, hash: "facts", card: { kind: "plain", c, fig, kick: L(KIND[kd][1]), lines: [L(big)], wrap: L(line) } })}><Ic n="share-network" s={22} /></button></footer></article>; })}</div></>; };
