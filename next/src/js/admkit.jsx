/* What every page of the admin panel shares: one way to save, one way to undo, and drafts that survive a closed tab. */
import { useState } from "preact/hooks";
import { S, PREVIEW, ar, t, toast, now, gulf, DAY, fDate, cnt } from "./core.js";
import { Field, Ic, Note, cx, Btn, closeSheet } from "./ui.jsx";
import { pull } from "./account.js";
import { rpc } from "./api.js";

/* why a save was refused, in plain words */
const why = (r) => (r.status === 0 ? t("Not saved: no connection. Try again.", "لم يُحفظ: لا يوجد اتصال. حاول مجددًا.") : r.status === 404 ? t("Not saved: the database needs step 9 first.", "لم يُحفظ: قاعدة البيانات تحتاج الخطوة 9 أولًا.") : r.status === 401 || r.status === 403 || /not allowed|security/i.test((r.j && r.j.message) || "") ? t("Not saved: you don't have this permission.", "لم يُحفظ: لا تملك هذه الصلاحية.") : t("Not saved. Check what you wrote, then try again.", "لم يُحفظ. راجع ما كتبته ثم حاول مجددًا."));
const SAY = () => ({ no_account: t("No account uses this email. Ask them to sign up first.", "لا حساب بهذا الإيميل. اطلب منه التسجيل أولًا."), is_owner: t("The owner always has every permission.", "المالك يملك كل الصلاحيات دائمًا."), is_self: t("You can't do this to your own account.", "لا يمكنك فعل ذلك بحسابك."), is_team: t("This member is on the team. Remove them from it first.", "هذا العضو في الفريق. أزله من الفريق أولًا."), bad_name: t("The name needs at least 2 letters.", "الاسم حرفان على الأقل."), bad_time: t("Choose a time in the last month or the next two years.", "اختر وقتًا بين الشهر الماضي والسنتين القادمتين."), no_show: t("Open this round first.", "افتح هذه الجولة أولًا."), still_open: t("Picks are still open.", "التوقعات ما زالت مفتوحة."), repeat: t("The same man is in two places.", "اللاعب نفسه في مركزين.") });
/* job: a promise of { ok, status, j }. tables: what to read again afterwards. undo: how to put it back */
export const act = async (job, text, tables = [], undo) => { const r = await job; const code = r.ok && r.j && (typeof r.j === "string" ? r.j : r.j.error);
  if (!r.ok) { toast(why(r)); return false; } if (code && !["ok", "removed", "exists"].includes(code)) { toast(SAY()[code] || t("Not saved.", "لم يُحفظ.")); return false; }
  if (tables.length) await pull(...tables); toast(text, undo && [t("Undo", "تراجع"), async () => { const u = await undo(); if (u && !u.ok) return toast(why(u)); if (tables.length) await pull(...tables); toast(t("Put back as it was", "رجع كما كان")); }]); return true; };
export const call = (fn, args) => rpc(fn, args);
export const stamp = () => new Date().toISOString();
export const goodUrl = (u) => /^https:\/\/[^\s"'<>]+\.[^\s"'<>]+$/.test(u) && u.length <= 500;

/* unsaved work stays on this device */
const BOX = "bb365-admin-drafts"; let D = {}; try { D = JSON.parse(localStorage.getItem(BOX) || "{}") || {}; } catch { /* start clean */ }
export const draftOf = (k) => D[k];
export const setDraft = (k, v) => { if (v === null || v === undefined) delete D[k]; else D[k] = v; try { localStorage.setItem(BOX, JSON.stringify(D)); } catch { /* full */ } };
export const useDraft = (k, first) => { const [, set] = useState(0); const v = D[k] === undefined ? first : D[k]; return [v, (x) => { setDraft(k, x); set((n) => n + 1); }, D[k] !== undefined]; };
export const useBusy = () => { const [b, set] = useState(false); return [b, async (f) => { if (b) return; set(true); try { return await f(); } finally { set(false); } }]; };

export const Sel = ({ label, v, on, items, hint }) => { const id = "s" + label.replace(/\s/g, ""); return <Field label={label} id={id} hint={hint}><span class="selw"><select id={id} class="inp" value={v} onChange={(e) => on(e.target.value)}>{items.map(([k, l]) => <option key={k} value={k} selected={k === v}>{l}</option>)}</select><Ic n="caret-down" s={18} /></span></Field>; };
export const Chip = ({ k, children }) => <span class={cx("achip", k)}>{children}</span>;
export const TestNote = () => (PREVIEW ? <div class="pad"><Note icon="flask">{t("Preview: everything you change here stays on this device. Nothing reaches the live site or its members.", "معاينة: كل ما تغيّره هنا يبقى على هذا الجهاز، ولا يصل إلى الموقع الأصلي ولا أعضائه.")}</Note></div> : null);
/* closed until it is needed: one line, and the tools under it when tapped */
export const Fold = ({ b, s, end, off, open: o0 = false, children }) => { const [o, set] = useState(o0); return <article class={cx("acard fold", off && "off", o && "open")}><button type="button" class="fold-h" aria-expanded={o} onClick={() => set(!o)}><span><b dir="auto">{b}</b>{s && <small>{s}</small>}</span>{end}<Ic n="caret-down" s={18} c="fc" /></button>{o && <div class="fold-b">{children}</div>}</article>; };
/* a last question before something that can't be undone */
export const Sure = ({ title, text, yes, on }) => { const [b, run] = useBusy(); return <><h2>{title}</h2><p class="adm-p">{text}</p><div class="btns mt"><Btn k="red" disabled={b} onClick={() => run(async () => { if (await on()) closeSheet(); })}>{yes}</Btn><Btn k="dim" data-first onClick={closeSheet}>{t("Cancel", "إلغاء")}</Btn></div></>; };
/* Gulf time in and out of a date-and-time box */
export const toBox = (ms) => new Date(ms + 3 * 36e5).toISOString().slice(0, 16);
export const fromBox = (v) => v + ":00+03:00";
export const clock = (ms) => { const x = toBox(ms); return `${fDate(x.slice(0, 10), false)} ${x.slice(11)}`; };
export const left = (iso) => { if (!iso) return t("No end date", "بلا مدة"); const ms = Date.parse(iso) - Date.now(); if (ms <= 0) return t("Access ended", "انتهت صلاحيته"); const h = Math.floor(ms / 36e5); return h >= 48 ? t(`Ends in ${Math.round(h / 24)} days`, `تنتهي بعد ${cnt(Math.round(h / 24), ["يوم", "يومين", "أيام", "يومًا"], ["", ""])}`) : h ? t(`Ends in ${h} h`, `تنتهي بعد ${cnt(h, ["ساعة", "ساعتين", "ساعات", "ساعة"], ["", ""])}`) : t("Ends within the hour", "تنتهي خلال ساعة"); };
export { S, ar, now, gulf, DAY };
