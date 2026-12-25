/* Headlines: the newest story as a poster, then day by day. Every line opens the article on the site that wrote it. */
import { useState } from "preact/hooks";
import { S, DB, ar, t, today, now, fDate, wday, ago, DAY, failed } from "./core.js";
import { cx, Ic, Go, Plate, DIV, Fig, Seg, Sec, Src, Head, Need, Empty, Flag, Btn } from "./ui.jsx";
import { useDb, useNews, news, mentions, divOf } from "./db.js";
import { nm } from "./names.js";
import { isF } from "./bits.jsx";

/* arguments of the season, each checked by hand against the story it links to */
const FV = "Fitness Volt";
const DEBATES = [
  { a: ["Samson Dauda", "samson-dauda"], b: ["Nick Walker", "nick-walker"], d: "2026-09-27", url: "https://fitnessvolt.com/2026-mr-olympia-scorecard-explained/", h: ["Won the finals, lost the Olympia", "فاز بالنهائي وخسر الأولمبيا"], p: ["Dauda scored 5 in the finals, the best round of the night. Walker's lead from prejudging still gave him the title, 18 points to 20. The lower score wins.", "نال داودا 5 نقاط في النهائي، وهي أفضل جولة تلك الليلة. لكن تقدّم ووكر في التحكيم الأولي منحه اللقب: 18 مقابل 20، والأقل يفوز."] },
  { a: ["Dorian Yates", "dorian-yates"], b: [["A viral quote", "تصريح متداول"]], d: "2026-10-02", url: "https://fitnessvolt.com/dorian-yates-had-nick-walker-winning-2026-mr-olympia/", h: ["“That's the opposite of what I think”", "ييتس يرد: عكس رأيي تمامًا"], p: ["The six-time Mr. Olympia says a quote going round online turned his view upside down. Walker had his vote, for his conditioning.", "يقول بطل الأولمبيا ست مرات إن تصريحًا انتشر باسمه قلب رأيه، وإن صوته كان لووكر لجاهزيته."] },
  { a: ["Lee Priest", "lee-priest"], b: [["The China Pro judges", "حكام تشاينا برو"]], d: "2026-07-27", url: "https://fitnessvolt.com/?p=309584", h: ["“Daylight robbery”", "«سرقة في وضح النهار»"], p: ["Priest says James Hollingshead was robbed at the 2026 China Pro, where Behrooz Tabani won by six points.", "يرى لي بريست أن جيمس هولينغسهيد ظُلم في تشاينا برو 2026، حيث فاز بهروز تباني بفارق ست نقاط."] },
];
const L = () => (ar() ? 1 : 0), who = ([n]) => (Array.isArray(n) ? n[L()] : nm(n));
const Debate = ({ x }) => <article class="deb"><div class="deb-v"><span class="blk b-red"><span class="tex" /><b class="d">{who(x.a)}</b></span><i class="d">{t("v", "ضد")}</i><span class="blk b-blue"><span class="tex" /><b class="d">{who(x.b)}</b></span></div><h3>{x.h[L()]}</h3><p>{x.p[L()]}</p><Src name={FV} kind="media" url={x.url} date={fDate(x.d)} /></article>;

const dayOf = (x) => new Date(x.ts * 1000 + 108e5).toISOString().slice(0, 10);
const dayName = (d) => { const n = Math.round((Date.parse(today()) - Date.parse(d)) / DAY); return n <= 0 ? t("Today", "اليوم") : n === 1 ? t("Yesterday", "أمس") : `${wday(d)}${ar() ? "، " : ", "}${fDate(d, false)}`; };
const say = (x) => (ar() ? x.ar || x.t : x.t);
const Tags = ({ x }) => { const M = mentions(x.t).slice(0, 3); return M.length ? <span class="tags">{M.map((a) => <a key={a.id} href={"#athlete-" + a.id}><Flag c={a.c} s={18} />{nm(a.name)}</a>)}</span> : null; };
const Item = ({ x }) => <li class="it"><a href={x.url} target="_blank" rel="noopener"><b dir="auto">{say(x)}</b><small><bdi>{x.src}</bdi> · {ago(x.ts * 1000)}<Ic n="arrow-square-out" s={14} /></small></a><Tags x={x} /></li>;
const Lead = ({ x }) => { const a = mentions(x.t)[0], d = a ? divOf(a.div) : "", c = d ? DIV[d].c : "yel"; return <a class={cx("lead2 blk edge b-" + c)} href={x.url} target="_blank" rel="noopener"><span class="tex" /><Fig n={d ? DIV[d].fig : x.kind === "drama" ? "most" : "cross"} eager /><span class="lead2-b"><b class="d" dir="auto">{say(x)}</b>{ar() && x.ar && <bdi class="orig" dir="ltr">{x.t}</bdi>}<Src name={x.src} kind="media" date={ago(x.ts * 1000)} /></span></a>; };

export const News = () => { const people = useDb(), D = useNews(); const [k, setK] = useState("all"); if (!D) return <><Head back={false} title={t("Headlines", "العناوين")} /><Need names={["news"]} /></>;
  const all = news(), mine = people ? all.filter((x) => mentions(x.t).some((a) => isF(a.id))) : [], any = Object.values(S.follow).some(Boolean); const N = k === "mine" ? mine : k === "drama" ? all.filter((x) => x.kind === "drama") : k === "result" ? all.filter((x) => x.kind === "result" || /results?|scorecard/i.test(x.t)) : all;
  const top = N.find((x) => people && mentions(x.t).length) || N[0], rest = N.filter((x) => x !== top), days = [...new Set(rest.map(dayOf))];
  return <><Head back={false} title={t("Headlines", "العناوين")} sub={t(`From the sites that cover the sport. Checked ${ago(Date.parse(D.updated)).toLowerCase()}.`, `من المواقع التي تغطي الرياضة. آخر فحص ${ago(Date.parse(D.updated))}.`)} />
    <div class="pad"><Seg label={t("Show", "اعرض")} v={k} on={setK} items={[["all", t("All", "الكل")], ["mine", t("My athletes", "لاعبوك")], ["result", t("Results", "نتائج")], ["drama", t("Debates", "جدل")]]} /></div>
    {k === "mine" && !mine.length ? <Empty fig="side" title={any ? t("Nothing new about them", "لا جديد عنهم الآن") : t("You don't follow anyone yet", "لا تتابع أحدًا بعد")} text={any ? t("Stories that name your athletes gather here.", "تجتمع هنا الأخبار التي تذكر لاعبيك.") : t("Follow a few athletes and their stories gather here.", "تابع لاعبين وتجتمع أخبارهم هنا.")}><Btn href="#athletes">{t("Find athletes", "اختر لاعبين")}</Btn></Empty>
      : <>{top && <Lead x={top} />}{top && <div class="pad"><Tags x={top} /></div>}{days.map((d) => <section key={d} class="sec dayn"><h2>{dayName(d)}</h2><ul>{rest.filter((x) => dayOf(x) === d).map((x) => <Item key={x.url} x={x} />)}</ul></section>)}</>}
    {(k === "drama" || k === "all") && <Sec title={t("Arguments of the season", "خلافات الموسم")} sub={t("Who said what, and where it was reported.", "من قال ماذا، وأين نُشر.")}>{DEBATES.map((x) => <Debate key={x.url} x={x} />)}</Sec>}
    {k === "result" && <div class="pad padt"><Btn k="dim" href="#archive">{t("Official results by show", "النتائج الرسمية بالبطولة")}</Btn></div>}
    <div class="pad padt"><p class="fine">{t("We show the headline only; the article belongs to its publisher. Arabic headlines are our translation.", "نعرض العنوان فقط، والمقال ملك ناشره. العناوين العربية من ترجمتنا.")}</p></div></>; };
