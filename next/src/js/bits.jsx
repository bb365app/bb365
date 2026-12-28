/* Small things shared by many screens: follow, remind, share, calendar file. */
import { S, t, save, toast, fDate, gulf, ar } from "./core.js";
import { Btn, Ic, cx } from "./ui.jsx";
import { nm, sn, plc } from "./names.js";
import { BRAND, SITE } from "./brand.js";
export const isF = (id) => !!S.follow[id];
export const follow = (id, name) => { const on = !isF(id); save({ follow: { ...S.follow, [id]: on } }); toast(on ? t(`You follow ${name}`, `تتابع الآن ${name}`) : t(`${name} removed from your corner`, `أزلنا ${name} من ركنك`)); };
export const FollowBtn = ({ id, name, k = "" }) => { const on = isF(id); return <Btn k={cx(k, on && "dim")} icon={on ? "check" : "plus"} aria-pressed={on} onClick={() => follow(id, name)}>{on ? t("Following", "تتابعه") : t("Follow", "تابع")}</Btn>; };
export const isR = (e) => (e.ids || [e.id]).some((i) => S.remind[i]);
export const remind = (e) => { const on = !isR(e); const r = { ...S.remind }; (e.ids || [e.id]).forEach((i) => delete r[i]); if (on) r[e.id] = true; save({ remind: r }); toast(on ? t("Saved. It counts down in your corner.", "حفظناها. العد التنازلي في ركنك.") : t("Reminder removed", "أزلنا التذكير")); };
export const RemindBtn = ({ e }) => { const on = isR(e); return <button type="button" class={cx("ib bell", on && "on")} aria-pressed={on} aria-label={on ? t("Remove the reminder", "إزالة التذكير") : t("Remind me", "ذكّرني")} onClick={() => remind(e)}><Ic n={on ? "bell-ringing" : "bell"} f={on} s={25} /></button>; };
