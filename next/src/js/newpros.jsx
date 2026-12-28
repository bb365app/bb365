/* New professionals: every man the league lists as a pro card winner, whether or not he has stood on a pro stage yet. */
import { useState } from "preact/hooks";
import { DB, V, ar, t, use, fDate, cnt } from "./core.js";
import { nm, cn, plc, ccAt } from "./names.js";
import { useDb, DIVS, GULF, ARAB, byName } from "./db.js";
import { Ic, Go, Dot, dn, Sec, Btn, Seg, DivSeg, Flag, Src, Need, Empty, Head, Find, Plate, DIV, Fig, Fit, two, rankC } from "./ui.jsx";
import { FollowBtn } from "./bits.jsx";
import { share } from "./share.js";

const nMen = (n) => t(`${n} ${n === 1 ? "man" : "men"}`, cnt(n, ["لاعب واحد", "لاعبان", "لاعبين", "لاعبًا"], ["", ""]));
/* one line per man, newest first; his own page only when the name and the country both agree */
const all = () => { const C = DB.cards; if (C.L) return C.L; return (C.L = C.shows.flatMap(([p, s, wait, M]) => M.map(([n, c, d]) => { const a = byName(n); return { n, c, d, p, s, wait: !!wait, a: a && a.c === c ? a : null }; }))); };
const bare = (s) => s.toLowerCase().replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");
export const findPros = (q) => { const Q = bare(q).split(/\s+/).filter(Boolean); return DB.cards && Q.length ? all().filter((x) => { const s = bare(`${x.n} ${nm(x.n)} ${cn(x.c)}`); return Q.every((w) => s.includes(w)); }) : []; };
export const ProRow = ({ x, full }) => { const inner = <><Flag c={x.c} s={28} /><div><b>{nm(x.n)}</b><small>{cn(x.c)} · {dn(x.d)}{full && ` · ${plc(x.p, 1)} · ${fDate(x.s, false)}`}</small></div></>; return x.a ? <a class="row man" href={"#athlete-" + x.a.id}>{inner}<Go /></a> : <div class="row man">{inner}<Ic n="identification-badge" s={22} c="np-i" /></div>; };

/* the newest men of the Gulf, on the athletes page */
export const NewPros = () => { const C = use("cards"); if (!C) return null; const L = all().filter((x) => GULF.includes(x.c)).slice(0, 4); if (!L.length) return null; return <Sec title={t("New professionals", "محترفون جدد")} sub={t("The latest pro card winners from the Gulf", "أحدث من كسب بطاقة الاحتراف من الخليج")} href="#newpros" more={t("See all", "الكل")}><div class="list">{L.map((x) => <ProRow key={x.n + x.s} x={x} full />)}</div></Sec>; };

/* amateur men with a page of their own */
const amS = (k) => ({ kwq: t("Kuwait Pro Qualifier", "تأهيلية الكويت برو"), bif: t("British International Finals", "النهائيات البريطانية الدولية"), tru: t("Tru Athlete Games", "ألعاب ترو أثليت") })[k];
const amC = (c) => c === "junior" ? t("Juniors", "الناشئون") : c === "35+" ? t("Masters 35+", "فوق 35 سنة") : t(`Class ${c}`, `الفئة ${c}`);
/* his best line, for cards: "Won his class, Kuwait Pro Qualifier 2025" */
export const amBest = (a) => { const w = a.am.find((r) => r.p === 1); return t(`Won his class, ${amS(w.k)} ${w.y}`, `الأول بفئته في ${amS(w.k)} ${w.y}`); };
export const AmPage = ({ a }) => { const name = nm(a.name), R = a.am, d = a.div, n = (p) => R.filter((r) => r.p === p).length, sh = new Set(R.map((r) => r.url)).size, Y = [...new Set(R.map((r) => r.y))];
  return <><div class={"shero ahero b-" + DIV[d].c}><span class="tex" /><Fig n={DIV[d].fig} eager /><div class="shero-in"><p class="s-k">{dn(d, 1)}</p><Fit lines={two(name, 0)} max={innerWidth >= 1000 ? 88 : 64} /><p class="shero-p"><Flag c={a.c} s={26} text /></p></div><i class="s-edge" /></div>
    <div class="pad recd" role="group" aria-label={t("Record", "السجل")}>{[[n(1), "gold", t("wins", "الأول"), 88], [n(2), "silver", t("seconds", "الثاني"), 76], [n(3), "bronze", t("thirds", "الثالث"), 68], [sh, "iron", t("shows", "عدد البطولات"), 60]].map(([x, c, l, z]) => <div key={c}><Plate n={x} c={c} s={z} /><span>{l}</span></div>)}</div>
    <div class="pad btns act"><FollowBtn id={a.id} name={name} /><Btn k="dim" icon="share-network" onClick={() => share({ title: name, text: `${name} · ${dn(d)}`, hash: "athlete-" + a.id, card: { c: DIV[d].c, fig: DIV[d].fig, kick: dn(d, 1), lines: two(name, 0), sub: amBest(a) } })}>{t("Share", "شارك")}</Btn></div>
    <Sec title={t("Show by show", "بطولة ببطولة")} sub={t("Tap a result to open the official page", "اضغط النتيجة لفتح الصفحة الرسمية")}>{Y.map((y) => <div key={y} class="yr"><span class="yr-n n">{y}</span><div class="list">{R.filter((r) => r.y === y).map((r, i) => <a key={i} class="row" href={r.url} target="_blank" rel="noopener">{r.p < 4 ? <Plate n={r.p} c={rankC(r.p)} s={38} /> : <span class="man-n"><span class="n">{r.p}</span></span>}<div><b>{amS(r.k)}</b><small>{dn(r.d)} · {amC(r.cl)}</small></div><Ic n="arrow-square-out" s={18} c="mut" /></a>)}</div></div>)}</Sec>
    <div class="pad srcs"><Src url={R[0].url} kind="official" name="NPC News Online" /><p class="fine">{t("Amateur results. They do not count in the professional rankings.", "نتائج بطولات الهواة، ولا تُحسب في تصنيف المحترفين.")}</p><p class="fine">{t("The painting stands for his division. It is not a picture of him.", "الرسمة تمثّل فئته، وليست صورته الشخصية.")}</p></div></>; };

export const NewProsPage = () => { const ok = useDb(), C = use("cards"); const [k, setK] = useState(V.npk || "gulf"), [d, setD] = useState(""), [q, setQ] = useState(""), [n, setN] = useState(12);
  const title = t("New professionals", "محترفون جدد"); if (!ok || !C) return <><Head title={title} /><Need names={["people", "ar", "countries", "cards"]} /></>;
  const F = q.trim() ? findPros(q) : all().filter((x) => (k === "world" || (k === "gulf" ? GULF : k === "arab" ? ARAB : [k.toUpperCase()]).includes(x.c)) && (!d || x.d === d));
  const G = []; F.forEach((x) => { const g = G[G.length - 1]; if (g && g.p === x.p && g.s === x.s) g.L.push(x); else G.push({ p: x.p, s: x.s, wait: x.wait, L: [x] }); });
  const from = C.shows[C.shows.length - 1][1];
  return <><Head title={title} sub={t("They earned the pro card, so they may now compete as professionals.", "كسبوا بطاقة الاحتراف، وصار من حقهم المنافسة مع المحترفين.")} />
    <div class="pad"><Find label={t("Search by name or country", "ابحث بالاسم أو الدولة")} v={q} on={setQ} />{!q.trim() && <div style={{ paddingTop: "14px" }}><Seg label={t("Region", "النطاق")} v={k} on={(x) => { setK(x); V.npk = x; setN(12); }} items={[["kw", t("Kuwait", "الكويت")], ["sa", t("Saudi Arabia", "السعودية")], ["gulf", t("Gulf", "الخليج")], ["arab", t("Arab world", "العرب")], ["world", t("World", "العالم")]]} /><DivSeg divs={DIVS.filter((v) => all().some((x) => x.d === v))} v={d} on={(x) => { setD(x); setN(12); }} all /></div>}
      <p class="np-n">{nMen(F.length)}{!q.trim() && t(` since ${fDate(from)}`, ` منذ ${fDate(from)}`)}</p></div>
    {G.slice(0, n).map((g) => <section key={g.p + g.s} class="np-g"><h2><Flag c={ccAt(g.p)} s={22} /><span>{plc(g.p, 1)}</span><small>{fDate(g.s)}</small></h2>{g.wait && <p class="fine">{t("A drug-tested show. The league has not published its test results yet.", "بطولة تخضع لفحص المنشطات، ولم ينشر الاتحاد نتائج الفحص بعد.")}</p>}<div class="list">{g.L.map((x) => <ProRow key={x.n + x.d} x={x} />)}</div></section>)}
    {!G.length && <Empty title={t("Nobody here", "لا أحد هنا")} text={t("Try another region or division.", "جرّب نطاقًا أو فئة أخرى.")} />}
    {G.length > n && <div class="pad padt"><Btn k="dim wide" onClick={() => setN(n + 20)}>{t("Show more", "اعرض المزيد")}</Btn></div>}
    <div class="pad srcs"><Src src="ifbb" url={C.url} date={fDate(C.updated.slice(0, 10))} /><p class="fine">{t("The league's own list, men's open classes only. An arrow opens the page of a man who already has pro results.", "قائمة الاتحاد نفسه، للفئات الرجالية المفتوحة فقط. السهم يفتح صفحة من له نتائج احترافية.")}</p></div></>; };
