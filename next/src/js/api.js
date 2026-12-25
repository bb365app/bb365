/* The account server. One small client for both builds: the published app talks to Supabase; the preview, which may not use the
   network, gets the same calls answered inside the browser by testdb.js, so every screen runs the same code in both. */
import { S, save, t } from "./core.js";

const HOST = "https://rnjljbtpxdbvomiklrpf.supabase.co", KEY = "sb_publishable_LE4O04EUVb3NCN6-32nX9w_02j9gQVT"; // public by design: the rules live in the database
const BOX = __PREVIEW__ ? "bb-test-session" : "bb365-sb";
const kept = () => { try { const v = JSON.parse(localStorage.getItem(BOX) || "null"); return v && v.access_token ? v : null; } catch { return null; } };
let ses = kept();
export const session = () => ses;
export const setSession = (v) => { ses = v; try { if (v) localStorage.setItem(BOX, JSON.stringify(v)); else localStorage.removeItem(BOX); } catch { /* private mode */ } };
const fromAuth = (j) => ({ access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600), uid: j.user && j.user.id });
if (S.user && !ses) S.user = null; // signed out in another tab

/* never throws: { ok, status, j }, and status 0 means the server could not be reached */
const send = async (path, opt) => { const c = new AbortController(), T = setTimeout(() => c.abort(), 15000); try { const r = await fetch(HOST + path, { ...opt, signal: c.signal }); const x = await r.text(); let j = null; try { j = x ? JSON.parse(x) : null; } catch { /* not JSON */ } return { ok: r.ok, status: r.status, j }; } catch { return { ok: false, status: 0, j: null }; } finally { clearTimeout(T); } };
let turning = null;
const refresh = () => turning || (turning = (async () => { const r = await send("/auth/v1/token?grant_type=refresh_token", { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: ses.refresh_token }) });
  if (r.ok && r.j && r.j.access_token) setSession(fromAuth(r.j)); else if (r.status >= 400 && r.status < 500 && r.status !== 429) { setSession(null); save({ user: null }); } turning = null; })());
export const rest = async (path, opt = {}, auth = true) => {
  if (__PREVIEW__) return (await import("./testdb.js")).answer(path, opt, auth && ses ? ses.uid : null);
  if (auth && ses && ses.expires_at - 60 < Date.now() / 1000) await refresh();
  const q = { ...opt, headers: { apikey: KEY, "Content-Type": "application/json", ...(auth && ses ? { Authorization: "Bearer " + ses.access_token } : {}), ...(opt.headers || {}) } };
  const r = await send(path, q); if (opt.method || (r.status && r.status < 500)) return r;
  await new Promise((ok) => setTimeout(ok, 800)); return send(path, q); // reading twice is harmless
};
const enc = encodeURIComponent, body = (o) => JSON.stringify(o);
export const read = (table, q, auth = false) => rest(`/rest/v1/${table}?${q}`, {}, auth);
export const rpc = (fn, args = {}) => rest("/rest/v1/rpc/" + fn, { method: "POST", body: body(args) });
export const put = (table, row, key) => rest(`/rest/v1/${table}${key ? "?on_conflict=" + key : ""}`, { method: "POST", headers: { Prefer: (key ? "resolution=merge-duplicates," : "") + "return=minimal" }, body: body(row) });
export const patch = (table, where, row, back) => rest(`/rest/v1/${table}?${cond(where)}`, { method: "PATCH", headers: { Prefer: "return=" + (back ? "representation" : "minimal") }, body: body(row) });
export const drop = (table, where) => rest(`/rest/v1/${table}?${cond(where)}`, { method: "DELETE" });
const cond = (w) => Object.entries(w).map(([k, v]) => `${k}=eq.${enc(v)}`).join("&");
export const upload = async (path, blob) => { const r = await rest("/storage/v1/object/partners/" + path, { method: "POST", headers: { "Content-Type": blob.type || "image/jpeg", "x-upsert": "false" }, body: blob }); return r.ok ? (r.j && r.j.url) || `${HOST}/storage/v1/object/public/partners/${path}` : ""; };

/* what the server's refusals mean, in plain words */
const why = (r) => { const m = String((r.j && (r.j.msg || r.j.error_description || r.j.message || r.j.error_code)) || "");
  if (/invalid login|invalid_credentials/i.test(m)) return { pass: t("Wrong email or password.", "الإيميل أو كلمة المرور غير صحيحة.") };
  if (/already registered|already exists|user_already_exists/i.test(m)) return { email: t("This email already has an account. Sign in instead.", "لهذا الإيميل حساب. سجّل دخولك بدلًا من ذلك.") };
  if (/banned/i.test(m)) return { email: t("This account is blocked. Write to us if you think it's a mistake.", "هذا الحساب موقوف. راسلنا إن كنت ترى أنه خطأ.") };
  if (/not confirmed|email_not_confirmed/i.test(m)) return { email: t("Confirm your email first: open the message we sent.", "أكّد إيميلك أولًا: افتح الرسالة التي أرسلناها.") };
  if (/weak|pwned|password/i.test(m)) return { pass: t("Choose a stronger password.", "اختر كلمة مرور أقوى.") };
  if (r.status === 429 || /rate limit/i.test(m)) return { email: t("Too many tries. Wait a few minutes, then try again.", "محاولات كثيرة. انتظر دقائق ثم حاول مجددًا.") };
  return { email: t("Couldn't reach the server. Check your connection and try again.", "تعذّر الوصول إلى الخادم. تحقّق من اتصالك وحاول مجددًا.") }; };
export const signUp = async (email, password, name) => { const r = await rest("/auth/v1/signup", { method: "POST", body: body({ email, password, data: { name } }) }, false); if (!r.ok) return { err: why(r) }; if (!r.j || !r.j.access_token) return { confirm: true };
  setSession(fromAuth(r.j)); save({ user: { id: r.j.user.id, name, email } }); patch("profiles", { id: r.j.user.id }, { country: S.country, lang: S.lang }).then((x) => { if (!x.ok) patch("profiles", { id: r.j.user.id }, { lang: S.lang }); }); return {}; };
export const signIn = async (email, password) => { const r = await rest("/auth/v1/token?grant_type=password", { method: "POST", body: body({ email, password }) }, false); if (!r.ok || !r.j || !r.j.access_token) return { err: why(r) };
  const u = r.j.user || {}; setSession(fromAuth(r.j)); save({ user: { id: u.id, name: (u.user_metadata && u.user_metadata.name) || email.split("@")[0], email: u.email || email } }); return {}; };
export const signOut = () => { if (ses) rest("/auth/v1/logout", { method: "POST" }); setSession(null); save({ user: null }); };
export const deleteMe = async () => { const r = await rpc("delete_me"); if (r.ok) setSession(null); return r.ok; };
