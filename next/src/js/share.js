/* Sharing: painted share cards, the phone's own share sheet, links, and calendar files. */
import { PREVIEW, S, t, ar, toast, fDate, DAY } from "./core.js";
import { BRAND, SITE } from "./brand.js";
import { nm, sn, plc } from "./names.js";
export const linkTo = (hash) => (PREVIEW ? `https://${SITE}/#${hash}` : `${location.origin}${location.pathname}#${hash}`);
export const copy = async (text) => { try { await navigator.clipboard.writeText(text); } catch { const e = document.createElement("textarea"); e.value = text; e.style.cssText = "position:fixed;opacity:0"; document.body.append(e); e.select(); let ok = false; try { ok = document.execCommand("copy"); } catch { /* not allowed */ } e.remove(); if (!ok) return toast(t("Copying isn't allowed here", "النسخ غير مسموح هنا")); } toast(t("Copied", "تم النسخ")); };
export const share = (o) => import("./card.jsx").then((m) => m.openShare(o));

/* ---- calendar ---- */
const d8 = (iso, plus = 0) => new Date(Date.parse(iso + "T00:00:00Z") + plus * DAY).toISOString().slice(0, 10).replace(/-/g, "");
const esc = (s) => String(s).replace(/([\\;,])/g, "\\$1").replace(/\n/g, "\\n");
export const ics = (L) => ["BEGIN:VCALENDAR", "VERSION:2.0", `PRODID:-//${BRAND().name}//Shows//EN`, "CALSCALE:GREGORIAN", ...L.flatMap((e) => ["BEGIN:VEVENT", `UID:${e.id}@${SITE.split("/")[0]}`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, "")}`, `DTSTART;VALUE=DATE:${d8(e.s)}`, `DTEND;VALUE=DATE:${d8(e.e || e.s, 1)}`, `SUMMARY:${esc(sn(e.n))}`, `LOCATION:${esc(plc(e.p))}`, `URL:${linkTo("show-" + e.id)}`, "BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", `DESCRIPTION:${esc(sn(e.n))}`, "END:VALARM", "END:VEVENT"]), "END:VCALENDAR"].join("\r\n");
export const gcal = (e) => `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(sn(e.n))}&dates=${d8(e.s)}/${d8(e.e || e.s, 1)}&location=${encodeURIComponent(plc(e.p))}&details=${encodeURIComponent(linkTo("show-" + e.id))}`;
export const saveFile = (blob, name) => { const u = URL.createObjectURL(blob), a = document.createElement("a"); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 3e4); };
export const calFile = (L, name) => import("./card.jsx").then((m) => m.openCal(L, name));
export const addCal = (e) => calFile([e], e.id);
