/* The pieces every screen is built from. */
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import ICONS from "./icons.gen.js";
import { DB, S, V, ar, t, bump, view, now, DAY, fDate, ago, goBack, retry, failed } from "./core.js";
import { cn, nm } from "./names.js";
import { SRC } from "./db.js";
import { BRAND } from "./brand.js";

export const cx = (...a) => a.filter(Boolean).join(" ");
export const Ic = ({ n, f, s = 22, c }) => <svg class={cx("ic", c)} width={s} height={s} viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" dangerouslySetInnerHTML={{ __html: (ICONS[n] || (console.warn("icon", n), ["", ""]))[f ? 1 : 0] }} />;
/* points to the next page, whichever way the language reads */
export const Go = ({ s = 18 }) => <Ic n={ar() ? "caret-left" : "caret-right"} s={s} c="go" />;

/* ---- plates: the colours are the ones on competition weight plates ---- */
export const DIV = {
  open: { n: ["Open", "أوبن"], full: ["Men's Open", "أوبن رجال"], kg: 25, fig: "open", c: "red" },
  212: { n: ["212", "212"], full: ["212 Bodybuilding", "212 بودي بلدنق"], kg: 20, fig: "d212", c: "blue" },
  classic: { n: ["Classic", "كلاسيك"], full: ["Classic Physique", "كلاسيك فيزيك"], kg: 15, fig: "classic", c: "yel" },
  physique: { n: ["Physique", "فيزيك"], full: ["Men's Physique", "مينز فيزيك"], kg: 10, fig: "physique", c: "grn" },
  wheelchair: { n: ["Wheelchair", "الكراسي"], full: ["Wheelchair", "الكراسي المتحركة"], kg: 5, fig: "wheelchair", c: "wht" },
};
export const dn = (d, full) => { const x = DIV[d]; if (x) return x[full ? "full" : "n"][ar() ? 1 : 0]; const A = DB.ar && DB.ar.divs; if (!ar()) return d; const m = d.match(/^(.*?) \((.*)\)$/); if (!m) return (A && A[d]) || nm(d); const h = (A && A[m[1]]) || m[1]; const q = m[2].replace(/^Masters$/, "ماسترز").replace(/Masters (\d+)\+/, "ماسترز فوق $1").replace("Masters Physique", "ماسترز فيزيك"); return `${h} · ${(A && A[q]) || q}`; };
const PL = { red: ["#e5232b", "#fff"], blue: ["#1a4fe0", "#fff"], yel: ["#ffbe0b", "#141210"], grn: ["#12a150", "#141210"], wht: ["#efe7d8", "#141210"], iron: ["#3a342f", "#f4ecdd"], gold: ["#ffbe0b", "#141210"], silver: ["#d5cdbf", "#141210"], bronze: ["#d07a3a", "#141210"] };
export const rankC = (n) => (n === 1 ? "gold" : n === 2 ? "silver" : n === 3 ? "bronze" : "iron");
export const Plate = ({ n, c = "yel", s = 44, cls, label }) => { const [bg, on] = PL[c] || PL.iron; const L = String(n ?? ""); return (
  <svg class={cx("plate", cls)} width={s} height={s} viewBox="0 0 100 100" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : "true"}>
    <circle cx="50" cy="50" r="49" fill={bg} /><circle cx="50" cy="50" r="42.5" fill="none" stroke="#000" stroke-opacity=".2" stroke-width="3" /><circle cx="50" cy="50" r="47" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="2" stroke-dasharray="52 96 40 200" />
    {L ? <text x="50" y="50" dy=".34em" text-anchor="middle" fill={on} direction="ltr" style={{ font: `400 ${L.length > 3 ? 32 : L.length > 2 ? 42 : 54}px Lalezar` }}>{L}</text>
      : <><circle cx="50" cy="50" r="27" fill="none" stroke="#000" stroke-opacity=".16" stroke-width="8" /><path fill="#141210" fill-rule="evenodd" d="M50 34a16 16 0 1 0 0 32a16 16 0 1 0 0-32M50 43a7 7 0 1 1 0 14a7 7 0 1 1 0-14" /></>}
  </svg>); };
export const Dot = ({ d }) => <i class={cx("dot", "b-" + (DIV[d] ? DIV[d].c : "iron"))} />;

/* ---- the mark: the athlete is the trophy, his head is a plate ---- */
export const Mark = ({ s = 34, c }) => <svg class={cx("mark", c)} height={s} viewBox="0 0 120 112" aria-hidden="true"><path fill="currentColor" d="M60 42 C65 42 66.5 41 68 39.4 C71.5 43.6 78.5 42.6 81.4 37.6 C83.2 35 86.4 34.4 88.6 35.8 C90.2 30.6 96.8 29.4 100.6 34.4 C100.6 27.4 99.4 20.6 96 15.6 L91.6 14.6 C88.4 13.6 88 8.8 91 7.2 C95 5 100.4 5.8 102.4 9.6 C106 16.4 113.4 24 115 33.4 C116.2 40.6 113.6 45.4 108.6 47.8 C104.6 53.4 97.4 55.4 91.4 52.6 C92 61.4 84.4 70.4 75.4 77.2 C73.4 83 67 84.4 66.6 90 C66.8 94.4 72 95.8 78 96.6 L78 107 L42 107 L42 96.6 C48 95.8 53.2 94.4 53.4 90 C53 84.4 46.6 83 44.6 77.2 C35.6 70.4 28 61.4 28.6 52.6 C22.6 55.4 15.4 53.4 11.4 47.8 C6.4 45.4 3.8 40.6 5 33.4 C6.6 24 14 16.4 17.6 9.6 C19.6 5.8 25 5 29 7.2 C32 8.8 31.6 13.6 28.4 14.6 L24 15.6 C20.6 20.6 19.4 27.4 19.4 34.4 C23.2 29.4 29.8 30.6 31.4 35.8 C33.6 34.4 36.8 35 38.6 37.6 C41.5 42.6 48.5 43.6 52 39.4 C53.5 41 55 42 60 42 Z" /><path fill="currentColor" fill-rule="evenodd" d="M60 9.5a13.2 13.2 0 1 0 0 26.4a13.2 13.2 0 1 0 0-26.4M60 18.3a4.4 4.4 0 1 1 0 8.8a4.4 4.4 0 1 1 0-8.8" /></svg>;
/* the wordmark: every O is a plate */
export const Word = ({ text }) => { const w = text || BRAND().name; return <span class="word" dir="ltr" aria-label={w}>{[...w].map((c, i) => c === "O" ? <svg key={i} viewBox="0 0 100 100" aria-hidden="true"><path fill="var(--o,#ffbe0b)" fill-rule="evenodd" d="M50 2a48 48 0 1 0 0 96a48 48 0 1 0 0-96M50 36a14 14 0 1 1 0 28a14 14 0 1 1 0-28" /></svg> : <span key={i} aria-hidden="true">{c}</span>)}</span>; };
export const Flag = ({ c, s = 22, text }) => { const C = DB.countries, x = C && c && C.c[c]; if (!x) return null; const i = x[2], show = c !== "IL"; return <span class="fl">{show && <i class="flag" style={{ width: s + "px", height: s * 0.72 + "px", backgroundSize: `${C.cols * 100}% ${C.rows * 100}%`, backgroundPosition: `${(i % C.cols) / (C.cols - 1) * 100}% ${Math.floor(i / C.cols) / (C.rows - 1) * 100}%` }} role="img" aria-label={text ? undefined : cn(c)} aria-hidden={text ? "true" : undefined} />}{(text || !show) && <span>{cn(c)}</span>}</span>; };

/* ---- where a fact comes from: official, media or not confirmed ---- */
export const KIND = { official: ["seal-check", "Official", "رسمي"], media: ["newspaper", "Media", "إعلامي"], none: ["question", "Not confirmed", "غير مؤكد"] };
export const Src = ({ url, name, kind = "media", date, src }) => { const o = src ? SRC[src] : null; const k = o ? o.kind : kind, K = KIND[k]; const N = name || (o && o.name) || ""; const inner = <><Ic n={K[0]} f s={16} /><b>{t(K[1], K[2])}</b>{N && <bdi>{N}</bdi>}{date && <span>{date}</span>}</>;
  return url && /^https:\/\//.test(url) ? <a class={cx("src", k)} href={url} target="_blank" rel="noopener">{inner}<Ic n="arrow-square-out" s={14} /></a> : <span class={cx("src", k)}>{inner}</span>; };

/* ---- blocks ---- */
export const Fig = ({ n, c, eager }) => <img class={cx("fig", c)} src={`img/${n}.webp`} alt="" loading={eager ? "eager" : "lazy"} decoding="async" draggable={false} />;
export const Block = ({ c = "yel", fig, figc, cls, edge = true, href, children, ...o }) => { const T = href ? "a" : "div"; return <T class={cx("blk", "b-" + c, edge && "edge", cls)} href={href} {...o}><span class="tex" />{fig && <Fig n={fig} c={figc} />}<div class="blk-in">{children}</div></T>; };
export const Sec = ({ title, sub, more, href, onMore, children, cls, id }) => <section class={cx("sec", cls)} id={id}>{title && <header class="sec-h"><div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>{(href || onMore) && (href ? <a class="more" href={href}>{more || t("See all", "الكل")}<Go s={16} /></a> : <button class="more" onClick={onMore}>{more}<Go s={16} /></button>)}</header>}{children}</section>;
export const Btn = ({ href, k = "", icon, children, ext, ...o }) => { const c = cx("btn", k); const inner = <>{icon && <Ic n={icon} f s={20} />}<span>{children}</span></>; return href ? <a class={c} href={href} {...(ext ? { target: "_blank", rel: "noopener" } : {})} {...o}>{inner}</a> : <button type="button" class={c} {...o}>{inner}</button>; };
export const Seg = ({ items, v, on, label, kind = "" }) => { const r = useRef(); useEffect(() => { const e = r.current && r.current.querySelector('[aria-pressed="true"]'); if (e && r.current.scrollWidth > r.current.clientWidth) { const R = r.current.getBoundingClientRect(), E = e.getBoundingClientRect(); r.current.scrollLeft += E.left + E.width / 2 - R.left - R.width / 2; } }, [v]); return <div class={cx("seg", kind)} role="group" aria-label={label} ref={r}>{items.filter(Boolean).map(([k, l, d]) => <button key={k} type="button" aria-pressed={v === k} class={d && DIV[d] ? "b-" + DIV[d].c : ""} onClick={() => on(k)}>{l}</button>)}</div>; };
export const DivSeg = ({ divs, v, on, all }) => <Seg kind="divs" label={t("Division", "الفئة")} v={v} on={on} items={[all && ["", t("All", "الكل")], ...divs.map((d) => [d, dn(d), d])]} />;

/* a row of posters: finger on the phone, buttons and arrow keys on a computer */
export const Rail = ({ children, cls, label }) => { const r = useRef(); const [e, setE] = useState([true, false]); const upd = () => { const x = r.current; if (!x) return; const p = Math.abs(x.scrollLeft), m = x.scrollWidth - x.clientWidth; const n = [p < 8, p > m - 8]; if (n[0] !== e[0] || n[1] !== e[1]) setE(n); }; useEffect(() => { upd(); }); const mv = (d) => r.current.scrollBy({ left: d * (ar() ? -1 : 1) * r.current.clientWidth * 0.8, behavior: "smooth" });
  return <div class={cx("railw", cls)}><div class="rail" ref={r} onScroll={upd} tabIndex={0} role="group" aria-label={label} onKeyDown={(k) => { if (k.target !== r.current) return; if (k.key === "ArrowLeft") mv(ar() ? 1 : -1); if (k.key === "ArrowRight") mv(ar() ? -1 : 1); }}>{children}</div>
    {!(e[0] && e[1]) && <><button class="rb prev" aria-label={t("Previous", "السابق")} disabled={e[0]} onClick={() => mv(-1)}><Ic n={ar() ? "caret-right" : "caret-left"} /></button><button class="rb next" aria-label={t("Next", "التالي")} disabled={e[1]} onClick={() => mv(1)}><Ic n={ar() ? "caret-left" : "caret-right"} /></button></>}</div>; };

export const Loading = ({ text }) => <div class="load" role="status"><Plate s={64} cls="spin" /><p>{text || t("Loading the plates…", "نحمّل الأوزان…")}</p></div>;
export const Fail = () => <Empty fig="cross" title={t("Couldn't load this", "ما قدرنا نحمّلها")} text={t("Check your connection, then try again.", "شيّك على النت وجرّب مرة ثانية.")}><Btn onClick={retry} icon="arrows-clockwise">{t("Try again", "جرّب مرة ثانية")}</Btn></Empty>;
export const Need = ({ d, names = [], children }) => (d ? children : failed(...names) ? <Fail /> : <Loading />);
export const Empty = ({ fig = "side", title, text, children }) => <div class="empty"><Fig n={fig} /><div><h3>{title}</h3>{text && <p>{text}</p>}{children}</div></div>;
export const Note = ({ children, icon = "info", k }) => <div class={cx("note", k)}><Ic n={icon} f s={20} /><div>{children}</div></div>;

/* page header on the inner screens */
export const Head = ({ title, sub, children, back = true }) => <header class="head">{back && <button class="ib" aria-label={t("Back", "رجوع")} onClick={goBack}><Ic n={ar() ? "arrow-right" : "arrow-left"} /></button>}<div class="head-t"><h1 tabIndex={-1} data-focus>{title}</h1>{sub && <p>{sub}</p>}</div>{children}</header>;

/* countdown on four plates */
export const Count = ({ to, c = "iron" }) => { const [, set] = useState(0); useEffect(() => { const i = setInterval(() => set((n) => n + 1), 1000); return () => clearInterval(i); }, []); const s = Math.max(0, Math.floor((to - now()) / 1000)); const U = [[Math.floor(s / 86400), t("days", "يوم")], [Math.floor(s / 3600) % 24, t("hours", "ساعة")], [Math.floor(s / 60) % 60, t("min", "دقيقة")], [s % 60, t("sec", "ثانية")]];
  return <div class="count" role="timer" aria-label={`${U[0][0]} ${U[0][1]}`}>{U.map(([n, l], i) => <div key={i}><Plate n={n} c={c} s={64} /><span>{l}</span></div>)}</div>; };

/* ---- forms ---- */
export const Field = ({ label, hint, err, children, id }) => <div class={cx("field", err && "bad")}><label for={id}>{label}</label>{children}{err ? <p class="err" role="alert">{err}</p> : hint && <p class="hint">{hint}</p>}</div>;
let fid = 0; const useId2 = () => useState(() => "f" + ++fid)[0];
export const Text = ({ label, hint, err, v, on, area, ...o }) => { const id = useId2(); const T = area ? "textarea" : "input"; return <Field label={label} hint={hint} err={err} id={id}><T id={id} class="in" value={v ?? ""} onInput={(e) => on(e.target.value)} aria-invalid={err ? "true" : undefined} dir={o.dir || "auto"} {...o} /></Field>; };
/* a number you can type or step, so a thumb is enough */
export const Num = ({ label, v, on, step = 1, min = 0, max = 999, unit, hint, err, ph }) => { const id = useId2(); const n = parseFloat(v); const mv = (d) => { const b = Number.isFinite(n) ? n : parseFloat(ph) || min; on(String(Math.min(max, Math.max(min, Math.round((b + d) * 100) / 100)))); }; return <Field label={label} hint={hint} err={err} id={id}><div class="num"><button type="button" aria-label={t("Less", "أقل")} onClick={() => mv(-step)}><Ic n="minus" /></button><span class="num-v"><input id={id} inputMode="decimal" dir="ltr" value={v ?? ""} placeholder={ph} aria-invalid={err ? "true" : undefined} onInput={(e) => on(e.target.value.replace(/[٠-٩]/g, (x) => "٠١٢٣٤٥٦٧٨٩".indexOf(x)).replace("٫", ".").replace(/[^\d.]/g, ""))} />{unit && <i>{unit}</i>}</span><button type="button" aria-label={t("More", "أكثر")} onClick={() => mv(step)}><Ic n="plus" /></button></div></Field>; };
export const Pick = ({ label, items, v, on, cols }) => <fieldset class="field"><legend>{label}</legend><div class="pick" style={cols ? { gridTemplateColumns: `repeat(${cols},minmax(0,1fr))` } : null}>{items.map(([k, l, d]) => { const p = Array.isArray(v) ? v.includes(k) : v === k; return <button key={k} type="button" aria-pressed={p} onClick={() => on(k)}><b>{l}</b>{d && <span>{d}</span>}</button>; })}</div></fieldset>;
export const Sw = ({ label, sub, v, on, icon }) => <button type="button" class="sw" role="switch" aria-checked={!!v} onClick={() => on(!v)}>{icon && <Ic n={icon} f s={24} />}<span><b>{label}</b>{sub && <em>{sub}</em>}</span><i /></button>;

/* ---- sheet and toast ---- */
export const openSheet = (render, label) => view({ sheet: { render, label } });
export const closeSheet = () => view({ sheet: null });
export const SheetHost = () => { const h = V.sheet; const r = useRef(), was = useRef(); useLayoutEffect(() => { if (!h) return; was.current = document.activeElement; const e = r.current; const f = e.querySelector("h2,button,input,a"); (f || e).focus({ preventScroll: true }); document.body.classList.add("locked"); const k = (x) => { if (x.key === "Escape") closeSheet(); if (x.key === "Tab") { const F = [...e.querySelectorAll("a[href],button:not([disabled]),input,textarea,select")]; if (!F.length) return; const a = F[0], z = F[F.length - 1]; if (x.shiftKey && document.activeElement === a) { z.focus(); x.preventDefault(); } else if (!x.shiftKey && document.activeElement === z) { a.focus(); x.preventDefault(); } } }; addEventListener("keydown", k); return () => { removeEventListener("keydown", k); document.body.classList.remove("locked"); if (was.current && was.current.isConnected) was.current.focus({ preventScroll: true }); }; }, [h]);
  return h ? <div class="shade" onClick={(e) => { if (e.target === e.currentTarget) closeSheet(); }}><div class="sheet" role="dialog" aria-modal="true" aria-label={h.label} ref={r} tabIndex={-1}><button class="ib sheet-x" aria-label={t("Close", "إغلاق")} onClick={closeSheet}><Ic n="x" /></button>{h.render()}</div></div> : null; };
export const ToastHost = () => <div class="toasts" role="status" aria-live="polite">{V.toast && <div class="toast" key={V.toast.k}><Plate s={26} /><span>{V.toast.text}</span>{V.toast.act && <button onClick={() => { const f = V.toast.act[1]; view({ toast: null }); f(); }}>{V.toast.act[0]}</button>}</div>}</div>;
export const useTick = (ms) => { const [, set] = useState(0); useEffect(() => { const i = setInterval(() => set((n) => n + 1), ms); return () => clearInterval(i); }, [ms]); };
/* numbers climb to their value once, when they come on screen */
export const Up = ({ n }) => { const r = useRef(); useEffect(() => { const e = r.current; if (!e || matchMedia("(prefers-reduced-motion:reduce)").matches || n < 3) return; let raf, t0; const io = new IntersectionObserver(([x]) => { if (!x.isIntersecting) return; io.disconnect(); const f = (ts) => { t0 = t0 || ts; const p = Math.min(1, (ts - t0) / 700); e.textContent = Math.round(n * (1 - (1 - p) ** 3)).toLocaleString("en-US"); if (p < 1) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); }); io.observe(e); return () => { io.disconnect(); cancelAnimationFrame(raf); }; }, [n]); return <span ref={r}>{n.toLocaleString("en-US")}</span>; };
export { bump, fDate, ago, DAY, S };
