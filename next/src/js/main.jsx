import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import { S, V, DB, PREVIEW, ar, t, useApp, useRoute, route, applyLook, load, bump } from "./core.js";
import { cx, Ic, Plate, Mark, Word, SheetHost, ToastHost, Loading, Empty, Btn, Fail } from "./ui.jsx";
import { BRAND } from "./brand.js";
import { Home, Aside } from "./home.jsx";
import { Shows, Show, Live, Archive, Champs } from "./shows.jsx";
import { NewProsPage } from "./newpros.jsx";
import { Athletes, Athlete, Compare, Ranks, Radar, Race } from "./athletes.jsx";
import { Predict, Replay, Duel } from "./predict.jsx";
import { Leagues, League } from "./leagues.jsx";
import { Quiz } from "./quizpage.jsx";
import { startLive, onTeam } from "./account.js";
import { Clubs, Shop, openPlaces } from "./partners.jsx";
import { News } from "./news.jsx";
import { Search } from "./search.jsx";
import { Me, Corner, Prefs, Join } from "./me.jsx";
import { Welcome } from "./welcome.jsx";
import { Sources, About, Privacy, Terms } from "./legal.jsx";
import { notices } from "./notice.js";

/* the gym tools arrive in their own file, fetched quietly once the first screen is up */
let GYM = null, gymWait = null; const gym = () => gymWait || (gymWait = import("./floor.js").then((m) => { GYM = m; bump(); }).catch(() => { gymWait = null; GYM = GYM || false; bump(); }));
const tool = (n) => (p) => { useEffect(() => { gym(); }, []); if (GYM) { const C = GYM[n]; return <C {...p} />; } return GYM === false ? <><div class="head" /><Fail /></> : <><div class="head" /><Loading /></>; };
const FLOOR = Object.fromEntries(Object.entries({ tools: "Tools", coach: "Coach", form: "Form", onerm: "OneRep", posing: "Posing", food: "Food", nutrition: "Calories", prep: "Prep", progress: "Progress", fat: "Fat", studies: "Studies", facts: "Facts" }).map(([k, n]) => [k, tool(n)]));

/* the team's panel comes only when someone opens it */
let ADM = null; const Admin = (p) => { const [bad, set] = useState(false); useEffect(() => { if (!ADM) import("./admin.jsx").then((m) => { ADM = m; bump(); }).catch(() => set(true)); }, []); return ADM ? <ADM.Admin {...p} /> : <><div class="head" />{bad ? <Fail /> : <Loading />}</>; };

const TABS = () => [["home", "house", t("Home", "الرئيسية")], ["shows", "calendar-dots", t("Shows", "البطولات")], ["predict", "target", t("Predict", "توقّع")], ["athletes", "person-arms-spread", t("Athletes", "اللاعبون")], ["tools", "barbell", t("Tools", "الأدوات")]];
const IN = { home: 0, news: 0, live: 1, shows: 1, show: 1, archive: 1, champs: 1, predict: 2, replay: 2, leagues: 2, league: 2, quiz: 2, duel: 2, athletes: 3, athlete: 3, compare: 3, ranks: 3, radar: 3, newpros: 3, race: 3, tools: 4, coach: 4, form: 4, food: 4, nutrition: 4, onerm: 4, posing: 4, fat: 4, prep: 4, progress: 4, studies: 4, facts: 4, clubs: 4, shop: 4 };
const R = { home: Home, shows: Shows, show: Show, live: Live, archive: Archive, champs: Champs, athletes: Athletes, athlete: Athlete, compare: Compare, ranks: Ranks, radar: Radar, newpros: NewProsPage, race: Race, predict: Predict, replay: Replay, duel: Duel, leagues: Leagues, league: League, quiz: Quiz, news: News, search: Search, me: Me, corner: Corner, prefs: Prefs, join: Join, sources: Sources, about: About, privacy: Privacy, terms: Terms, admin: Admin, clubs: Clubs, shop: Shop, ...FLOOR };

const Brand = ({ s = 34 }) => <a class="logo" href="#home" aria-label={BRAND().name}><Word /></a>;
const Top = ({ name }) => { const [up, setUp] = useState(true); const f = () => { const h = document.querySelector(".hero,.shero"); setUp(!!h && scrollY < h.offsetHeight - 190); if (h && h.matches(".shero")) document.documentElement.style.setProperty("--over", getComputedStyle(h).getPropertyValue("--on")); }; useEffect(f); useEffect(() => { addEventListener("scroll", f, { passive: true }); return () => removeEventListener("scroll", f); }, []);
  return <header class={cx("top", up && "over")}><Brand /><a class="ib" href="#search" aria-label={t("Search", "بحث")}><Ic n="magnifying-glass" s={25} /></a><a class="ib me-b" href="#me" aria-label={t("My account", "حسابي")}><Ic n="user-circle" s={28} f={!!S.user} />{hasNew() && <i class="nd" />}</a></header>; };
const Tabs = ({ i }) => { const T = TABS(); return <nav class="tabs" style={{ "--n": T.length, "--i": Math.max(0, i) }} aria-label={t("Main", "التنقل الرئيسي")}>{T.map(([k, ic, l], n) => <a key={k} href={"#" + k} aria-current={n === i ? "page" : undefined}><Ic n={ic} f={n === i} s={25} /><span>{l}</span></a>)}</nav>; };
const Side = ({ i, name }) => { const T = TABS(); return <div class="side"><Brand s={42} /><nav class="main" aria-label={t("Main", "التنقل الرئيسي")}>{T.map(([k, ic, l], n) => <a key={k} href={"#" + k} aria-current={n === i ? "page" : undefined}><i><Ic n={ic} f s={23} /></i>{l}</a>)}</nav><nav class="sub">{[["search", "magnifying-glass", t("Search", "بحث")], ["news", "newspaper", t("Headlines", "العناوين")], ["me", "user-circle", t("My account", "حسابي")], ...openPlaces(), onTeam() && ["admin", "shield-check", t("Admin panel", "لوحة الإدارة")]].filter(Boolean).map(([k, ic, l]) => <a key={k} href={"#" + k} aria-current={name === k ? "page" : undefined}><Ic n={ic} s={22} />{l}</a>)}</nav></div>; };
const Foot = () => <footer class="foot"><Brand s={28} /><p>{t("Official results come from the IFBB Pro League site. Older records and headlines come from the named media, with a link on each.", "النتائج الرسمية من موقع الاتحاد الاحترافي IFBB Pro League. السجلات الأقدم والعناوين من وسائل الإعلام المذكورة، ومع كل منها رابطه.")}</p><nav>{[["sources", t("Sources", "المصادر")], ["about", t("About", "عن التطبيق")], ["privacy", t("Privacy", "الخصوصية")], ["terms", t("Terms", "الشروط")]].map(([k, l]) => <a key={k} href={"#" + k}>{l}</a>)}</nav></footer>;
const Lost = () => <><div class="head" /><Empty fig="cross" title={t("This page isn't here", "هذه الصفحة غير موجودة")} text={t("The link is old or mistyped.", "الرابط قديم أو فيه خطأ.")}><Btn href="#home">{t("Go home", "إلى الرئيسية")}</Btn></Empty></>;

/* a yellow dot when something happened to the athletes and shows this person follows */
const hasNew = () => { try { return notices().length > 0; } catch { return false; } };
const App = () => { useApp(); useRoute(); applyLook(); const [name, arg] = route(); if (name === "welcome" || (!S.suDone && name === "home")) return <><Welcome /><ToastHost /></>; const Page = R[name] || Lost; const i = IN[name] ?? -1;
  return <><div class="wrap"><Side i={i} name={name} /><div><Top name={name} />{!V.online && <p class="off"><Ic n="wifi-slash" s={18} />{t("You're offline. Showing what was loaded.", "لا يوجد اتصال. نعرض ما تم تحميله.")}</p>}<main id="main" key={name + arg} class={i === 4 ? "t-gym" : undefined}>{name === "home" ? <Page arg={arg} /> : <div class="page"><div><Page arg={arg} /></div><Aside /></div>}<Foot /></main></div></div><Tabs i={i} /><SheetHost /><ToastHost /></>; };

document.title = BRAND().name;
const root = document.getElementById("app"); root.textContent = ""; render(<App />, root); startLive(); setTimeout(gym, 2500);
if (PREVIEW || location.hostname === "localhost") window.__app = { S, V, DB, bump };
