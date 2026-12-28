/* The first minute: the name comes up in the stage light, then account, language and favourites. */
import { useEffect, useState } from "preact/hooks";
import { S, DB, ar, t, save, go, use } from "./core.js";
import { cx, Ic, Plate, Fig, Btn, Word, Flag, Loading, Fit } from "./ui.jsx";
import { useDb } from "./db.js";
import { BRAND } from "./brand.js";
import { Door, Suggest, setLang } from "./me.jsx";

export const Welcome = () => { const [step, set] = useState("hello"); useDb(); use("countries"); const end = () => { save({ suDone: true, langSet: true }); if (location.hash && location.hash !== "#home") go("home"); scrollTo(0, 0); }; useEffect(() => { document.body.classList.add("inwel"); scrollTo(0, 0); return () => document.body.classList.remove("inwel"); }, [step]);
  if (step === "hello") return <div class="wel b-yel"><img class="wel-i" src="img/g1.jpg" alt="" /><i class="wel-s1" /><button type="button" class="wel-l" lang={ar() ? "en" : "ar"} onClick={() => save({ lang: ar() ? "en" : "ar" })}>{ar() ? "English" : "العربية"}</button>
    <div class="wel-t"><h1><Word /></h1></div>
    <div class="wel-b"><p class="d">{t("Every show. Every placing. Every champion.", "كل بطولة. كل مركز. كل بطل.")}</p><Btn k="wide" onClick={() => set("up")}>{t("Create an account", "أنشئ حسابًا")}</Btn><Btn k="wide dim" onClick={() => set("in")}>{t("I have an account", "لدي حساب")}</Btn><button type="button" class="wel-s" onClick={() => set("lang")}>{t("Look around first", "أتصفح أولًا")}</button></div></div>;
  if (step === "up" || step === "in") return <div class="wel2"><header><button type="button" class="ib" aria-label={t("Back", "رجوع")} onClick={() => set("hello")}><Ic n={ar() ? "arrow-right" : "arrow-left"} /></button><Word /></header><div class="wel-in"><h1>{step === "up" ? t("Join the crowd", "انضم إلينا") : t("Welcome back", "أهلًا بعودتك")}</h1><Door up={step === "up"} done={() => set("lang")} /><button type="button" class="wel-s" onClick={() => set("lang")}>{t("Skip for now", "تخطَّ الآن")}</button></div></div>;
  if (step === "lang") return <div class="wel-g">{[["ar", "العربية", "كل شيء بالعربي، حتى أسماء اللاعبين", "yel", "open"], ["en", "English", "Everything in English", "blue", "side"]].map(([k, l, s, c, f]) => <button key={k} type="button" lang={k} dir={k === "ar" ? "rtl" : "ltr"} class={cx("blk b-" + c, S.lang === k && "on")} onClick={() => { setLang(k); set("fav"); }}><span class="tex" /><Fig n={f} eager /><span><b class="d">{l}</b><small>{s}</small></span></button>)}</div>;
  const n = Object.values(S.follow).filter(Boolean).length;
  return <div class="wel2"><header><button type="button" class="ib" aria-label={t("Back", "رجوع")} onClick={() => set("lang")}><Ic n={ar() ? "arrow-right" : "arrow-left"} /></button><Word /></header><div class="wel-in wide"><h1>{t("Who's your man?", "من بطلك؟")}</h1><p class="mut">{t("Follow a few. Their results and stories come to you.", "تابع من تحب، وتصلك نتائجهم وأخبارهم.")}</p>{DB.people ? <Suggest /> : <Loading />}</div><div class="wel-go"><Btn k="wide" onClick={end}>{n ? t(`Start with ${n}`, `ابدأ (${n})`) : t("Start", "ابدأ")}</Btn></div></div>; };
