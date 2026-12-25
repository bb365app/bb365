/* The gym tools' own instruments: the loaded bar, the tape measure and the dish. */
import { useEffect, useLayoutEffect, useRef } from "preact/hooks";
import { ar, t, num } from "./core.js";
import { cx, Ic } from "./ui.jsx";

export const HEX = { red: "#e5232b", blue: "#1a4fe0", yel: "#ffbe0b", grn: "#12a150", wht: "#efe7d8", iron: "#4a433c" };
/* side: plates from the collar outwards, [{w, h, c, k}] in drawing units; a real plate gets its size from plateOf */
export const plateOf = ([kg, c], i) => ({ k: i + "-" + kg, c, w: { 25: 18, 20: 15, 15: 13, 10: 11, 5: 9, 2.5: 7, 1.25: 6 }[kg], h: { 5: 76, 2.5: 62, 1.25: 50 }[kg] || 132 });
export const LoadedBar = ({ side, label, cls }) => {
  const all = side.reduce((n, p) => n + p.w + 2, 0), z = all > 100 ? 100 / all : 1; let x = 0;
  const L = side.map((p) => { const w = p.w * z, o = { ...p, w, x }; x += w + 2 * z; return o; });
  const one = (p, right, i) => { const X = right ? 293 + p.x : 107 - p.x - p.w, y = 75 - p.h / 2, r = Math.min(5, p.w / 3); return <g key={p.k + right} class="slide-in" style={{ "--from": right ? "70px" : "-70px", "--i": i }}><rect x={X} y={y} width={p.w} height={p.h} rx={r} fill={HEX[p.c]} /><rect x={X} y={y} width={p.w} height={p.h} rx={r} fill="none" stroke="#000" stroke-opacity=".35" stroke-width="1.4" /><rect x={X + p.w * 0.2} y={y + 6} width={Math.max(1.4, p.w * 0.16)} height={p.h - 12} rx="1" fill="#fff" fill-opacity=".34" /></g>; };
  return <svg class={cx("lbar", cls)} viewBox="0 0 400 150" role="img" aria-label={label}><rect x="4" y="69" width="392" height="12" rx="3" fill="#8d857a" /><rect x="4" y="70.5" width="392" height="3" fill="#c9c0b2" /><rect x="112" y="71" width="176" height="8" fill="#6d665c" /><rect x="112" y="72" width="176" height="2" fill="#a59c8e" />{L.map((p, i) => one(p, false, i))}{L.map((p, i) => one(p, true, i))}<rect x="107.5" y="59" width="7" height="32" rx="2" fill="#a59c8e" /><rect x="285.5" y="59" width="7" height="32" rx="2" fill="#a59c8e" /></svg>; };

/* a tailor's tape you pull with the thumb: half a centimetre a step */
const PX = 13;
export const Tape = ({ label, hint, v, on, min, max, unit = t("cm", "سم") }) => {
  const r = useRef(), last = useRef(v); const at = (x) => Math.min(max, Math.max(min, Math.round(x * 2) / 2)); const put = (x) => { const e = r.current; if (e) e.scrollLeft = (x - min) * PX; };
  useLayoutEffect(() => { put(v); }, []);
  useEffect(() => { if (Math.abs(v - last.current) > 0.01) { last.current = v; put(v); } }, [v]);
  const mv = (d) => { const x = at(v + d); last.current = x; put(x); on(x); };
  const drag = (e) => { if (e.pointerType !== "mouse") return; const el = r.current, x0 = e.clientX, s0 = el.scrollLeft; el.setPointerCapture(e.pointerId); const m = (k) => { el.scrollLeft = s0 - (k.clientX - x0); }, u = () => { el.removeEventListener("pointermove", m); el.removeEventListener("pointerup", u); }; el.addEventListener("pointermove", m); el.addEventListener("pointerup", u); };
  const N = []; for (let i = Math.ceil(min / 5) * 5; i <= max; i += 5) N.push(i);
  return <div class="tape"><div class="tape-h"><div><b>{label}</b>{hint && <small>{hint}</small>}</div><button type="button" class="ib" aria-label={t("Less", "أقل")} onClick={() => mv(-0.5)}><Ic n="minus" /></button><output class="n">{v}<i>{unit}</i></output><button type="button" class="ib" aria-label={t("More", "أكثر")} onClick={() => mv(0.5)}><Ic n="plus" /></button></div>
    <div class="tape-w"><div class="tape-s" ref={r} dir="ltr" role="slider" tabIndex={0} aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={v} aria-valuetext={`${v} ${unit}`} onPointerDown={drag} onKeyDown={(e) => { const d = { ArrowRight: 0.5, ArrowUp: 0.5, ArrowLeft: -0.5, ArrowDown: -0.5, PageUp: 5, PageDown: -5 }[e.key]; if (d) { mv(d); e.preventDefault(); } }} onScroll={(e) => { const x = at(min + e.target.scrollLeft / PX); if (Math.abs(x - last.current) > 0.01) { last.current = x; on(x); } }}><div class="tape-b" style={{ width: (max - min) * PX + "px" }}>{N.map((n) => <span key={n} class="n" style={{ left: (n - min) * PX + "px" }}>{n}</span>)}</div></div><i class="tape-p" /></div></div>; };

/* the day's dish is a weight plate that fills up */
export const Dish = ({ v, max, big, small, s = 232, c = "yel" }) => { const R = 84, C = 2 * Math.PI * R, k = max > 0 ? Math.min(1, v / max) : 0, over = max > 0 && v > max * 1.02; return <div class="dish" style={{ width: s + "px", height: s + "px" }}><svg viewBox="0 0 200 200" role="img" aria-label={`${big} ${small}`}><circle cx="100" cy="100" r="98" fill="var(--s2)" /><circle cx="100" cy="100" r={R} fill="none" stroke="var(--line)" stroke-width="21" /><circle class="dish-a" cx="100" cy="100" r={R} fill="none" stroke={over ? "#ff6b61" : HEX[c]} stroke-width="21" stroke-dasharray={`${C * k} ${C}`} transform={`rotate(-90 100 100)${ar() ? " translate(0 200) scale(1 -1)" : ""}`} /><circle cx="100" cy="100" r="70" fill="var(--s1)" /></svg><div><b class="n">{big}</b><span>{small}</span></div></div>; };
/* eaten against the target, one line for each macro */
export const Macro = ({ name, v, max, c, unit = t("g", "غ") }) => <div class="mac"><span><i style={{ background: HEX[c] }} />{name}</span><b><span class="n">{num(v)}</span>{max > 0 && <em> {t("of", "من")} <span class="n">{num(max)}</span></em>} {unit}</b><u><i style={{ width: (max > 0 ? Math.min(100, (v / max) * 100) : 0) + "%", background: HEX[c] }} /></u></div>;
/* the screen stays on while a man is training or posing */
export const useAwake = (on = true) => useEffect(() => { if (!on) return; let L, dead = false; const f = async () => { try { L = await navigator.wakeLock.request("screen"); if (dead) L.release(); } catch { /* the screen may sleep */ } }; f(); const v = () => document.visibilityState === "visible" && f(); document.addEventListener("visibilitychange", v); return () => { dead = true; document.removeEventListener("visibilitychange", v); L && L.release().catch(() => {}); }; }, [on]);
