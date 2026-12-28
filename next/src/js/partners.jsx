/* Partner clubs and the shop. Both stay hidden until the owner switches them on in the admin panel, and hold only what he adds. */
import { useState } from "preact/hooks";
import { S, DB, ar, t, num } from "./core.js";
import { Btn, Empty, Head, Ic, Note, Seg, cx } from "./ui.jsx";
import { LIVE } from "./db.js";
import { can } from "./account.js";

export const CATS = () => [["supplements", t("Supplements", "المكملات")], ["clothing", t("Clothing", "الملابس")], ["gear", t("Gear", "الأدوات")]];
export const LANDS = () => [["kw", t("Kuwait", "الكويت")], ["sa", t("Saudi Arabia", "السعودية")]];
export const coin = (c) => (c === "sa" ? t("SAR", "ريال") : t("KD", "د.ك"));
export const money = (n, c) => `${num(n, 3)} ${coin(c)}`;
export const pName = (x) => (ar() && x.name_ar) || x.name;
export const isOn = (k) => !!LIVE.flags[k === "clubs" ? "clubs_tab" : "shop_tab"];
export const openPlaces = () => [["clubs", "barbell", t("Clubs", "الأندية"), t("Partner gyms and their prices", "الأندية الشريكة وأسعارها")], ["shop", "shopping-bag", t("Shop", "المتجر"), t("Products from partner stores", "منتجات من المحلات الشريكة")]].filter(([k]) => isOn(k));
export const Pic = ({ x, ic }) => <span class="pp-i">{x.img_url ? <img src={x.img_url} alt="" loading="lazy" /> : <Ic n={ic} f s={34} />}</span>;

const Shut = () => <><div class="head" /><Empty title={t("This page isn't here", "هذه الصفحة غير موجودة")} text={t("The link is old or mistyped.", "الرابط قديم أو فيه خطأ.")}><Btn href="#home">{t("Go home", "إلى الرئيسية")}</Btn></Empty></>;
const Team = ({ k }) => (isOn(k) ? null : <div class="pad"><Note icon="eye-slash">{t("Hidden from everyone. Only the team sees this page until the switch is on.", "مخفية عن الجميع. لا يراها إلا الفريق حتى تُشغّل من لوحة الإدارة.")}</Note></div>);
const useLand = () => useState(S.country === "sa" ? "sa" : "kw");

export const Clubs = () => { const [c, setC] = useLand(); if (!isOn("clubs") && !can("partners")) return <Shut />; const L = LIVE.clubs.filter((x) => x.country === c && x.visible !== false);
  return <><Head title={t("Clubs", "الأندية")} /><Team k="clubs" /><div class="pad"><Seg label={t("Country", "الدولة")} v={c} on={setC} items={LANDS()} /></div>
    {!L.length ? <Empty title={t("No clubs here yet", "لا أندية هنا بعد")} text={t("Partner gyms appear here once they sign with us.", "تظهر الأندية هنا بعد توقيعها معنا.")} />
      : <div class="pad pp-l">{L.map((x) => <article key={x.id} class="pp"><Pic x={x} ic="barbell" /><div><h2>{pName(x)}</h2>{x.area && <p><Ic n="map-pin" s={16} /> <bdi>{x.area}</bdi></p>}{(x.perks || []).length > 0 && <ul>{x.perks.map((p) => <li key={p}><bdi>{p}</bdi></li>)}</ul>}
        {(x.price != null || x.price_3m != null) && <dl>{x.price != null && <div><dt>{t("Monthly", "شهريًا")}</dt><dd>{money(x.price, x.country)}</dd></div>}{x.price_3m != null && <div><dt>{t("3 months", "3 أشهر")}</dt><dd>{money(x.price_3m, x.country)}</dd></div>}</dl>}<Btn k="s wide" href={x.link} ext icon="chat-circle-dots">{t("Contact the club", "تواصل مع النادي")}</Btn></div></article>)}<p class="fine">{t("Each club sets its own prices. Confirm with the club before you pay.", "كل نادٍ يحدد أسعاره. تأكد من النادي قبل أن تدفع.")}</p></div>}</>; };

export const Shop = () => { const [c, setC] = useLand(), [k, setK] = useState(""); if (!isOn("shop") && !can("partners")) return <Shut />; const all = LIVE.products.filter((x) => x.country === c && x.visible !== false), L = all.filter((x) => !k || x.cat === k);
  return <><Head title={t("Shop", "المتجر")} /><Team k="shop" /><div class="pad"><Seg label={t("Country", "الدولة")} v={c} on={setC} items={LANDS()} />{all.length > 0 && <Seg label={t("Section", "القسم")} v={k} on={setK} items={[["", t("All", "الكل")], ...CATS()]} />}</div>
    {!L.length ? <Empty title={t("No products here yet", "لا منتجات هنا بعد")} text={t("Partner stores appear here once they sign with us.", "تظهر المحلات هنا بعد توقيعها معنا.")} />
      : <div class="pad"><div class="pp-g">{L.map((x) => <article key={x.id} class="pp up"><Pic x={x} ic="shopping-bag" /><div><h2>{pName(x)}</h2>{(x.store || x.detail) && <p><bdi>{[x.store, x.detail].filter(Boolean).join(" · ")}</bdi></p>}{x.price != null && <b class="pp-p">{money(x.price, x.country)}</b>}<Btn k="s wide" href={x.link} ext icon="shopping-bag">{t("Buy", "اشترِ")}</Btn></div></article>)}</div><p class="fine">{t("Buy opens the store's own page. Each store sets its prices.", "زر الشراء يفتح صفحة المحل نفسه. كل محل يحدد أسعاره.")}</p></div>}</>; };

/* a line on the home and tools pages for each part that is switched on */
export const PartnerRows = () => { const L = openPlaces(); return L.length ? <section class="sec pp-r"><div class="list">{L.map(([k, ic, l, d]) => <a key={k} class="row big" href={"#" + k}><Ic n={ic} f s={28} /><div><b>{l}</b><small>{d}</small></div><Ic n={ar() ? "caret-left" : "caret-right"} s={18} c="go" /></a>)}</div></section> : null; };
