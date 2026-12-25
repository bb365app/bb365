/* Form check. The phone reads a filmed set by itself (MediaPipe Pose, kept in vendor/mediapipe): every frame gives the joints,
   the joints give one angle, the angle gives the reps, and every rep is marked out of 100. The video is never uploaded. */
import { S, ar, t, bump, route, save, today } from "./core.js";
import { BRAND } from "./brand.js";

export const F = { st: "idle", x: "curl", pct: 0, err: 0, url: "", file: null, res: null, saving: false, view: null }; // st: idle | load | run | done | err
let LM = null, CPU = false, TS = 0, RUN = 0;

/* ---- small geometry ---- */
const D = 180 / Math.PI, cl = (x) => Math.max(0, Math.min(1, x)), pt25 = (x) => Math.round(25 * cl(x));
const vert = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]) * D; // the line a to b, measured from straight down
const angle = (a, b, c) => { const u = [a[0] - b[0], a[1] - b[1]], w = [c[0] - b[0], c[1] - b[1]], d = Math.hypot(...u) * Math.hypot(...w); return d ? Math.acos(Math.max(-1, Math.min(1, (u[0] * w[0] + u[1] * w[1]) / d))) * D : null; };
/* frames where the joint was hidden get the value between their neighbours */
const fill = (a) => { const o = a.slice(); let last = -1; for (let i = 0; i < o.length; i++) if (o[i] !== null) { for (let j = last + 1; j < i; j++) o[j] = last < 0 ? o[i] : o[last] + ((o[i] - o[last]) * (j - last)) / (i - last); last = i; } if (last >= 0) for (let j = last + 1; j < o.length; j++) o[j] = o[last]; return o; };
const smooth = (a, k = 2) => a.map((_, i) => { let s = 0, n = 0; for (let j = Math.max(0, i - k); j <= Math.min(a.length - 1, i + k); j++) if (a[j] !== null) { s += a[j]; n++; } return n ? s / n : null; });
const unwrap = (a) => { const o = a.slice(); for (let i = 1; i < o.length; i++) { if (o[i] === null || o[i - 1] === null) continue; while (o[i] - o[i - 1] > 180) o[i] -= 360; while (o[i] - o[i - 1] < -180) o[i] += 360; } return o; };
const least = (a, i, j) => { let m = Infinity; for (let k = i; k <= j; k++) m = Math.min(m, a[k]); return m; };
const span = (a, i, j) => { let m = Infinity, x = -Infinity; for (let k = i; k <= j; k++) { m = Math.min(m, a[k]); x = Math.max(x, a[k]); } return x - m; };

/* ---- the exercises: which joints make the rep, and the four things worth 25 points each ----
   J: the three joints of the angle, then the one that shows whether the body moves (left side, right side).
   marks(R, r, i) judges rep r with what has happened up to frame i, so the same rule draws the live score and the final one. */
export const EX = {
  curl: {
    n: ["Biceps curl", "بايسبس"], J: [[11, 13, 15, 23], [12, 14, 16, 24]], min: 35, fig: "curl", c: "blue", part: ["arm", "الذراع"], ang: ["Elbow angle", "زاوية المرفق"], side: [["left arm", "الذراع اليسرى"], ["right arm", "الذراع اليمنى"]],
    P: { rom: ["Full range", "المدى الكامل"], tempo: ["Slow lowering", "النزول البطيء"], elbow: ["Elbow still", "ثبات المرفق"], body: ["Body still", "ثبات الجسم"] },
    aim: { rom: ["From a straight arm to the very top", "من ذراع مفرودة إلى أعلى نقطة"], tempo: ["1.2 seconds or more on the way down", "1.2 ثانية أو أكثر في النزول"], elbow: ["It moves less than 12 degrees", "يتحرك أقل من 12 درجة"], body: ["It swings less than 6 degrees", "يتأرجح أقل من 6 درجات"] },
    tip: { rom: ["Straighten the arm at the bottom, then curl all the way up. If you can't, go lighter.", "افرد ذراعك في الأسفل، ثم ارفع إلى النهاية. إذا لم تقدر فخفّف الوزن."], tempo: ["Take about two seconds to lower the weight. Half the work is on the way down.", "أنزل الوزن في ثانيتين تقريبًا. نصف الشغل في النزول."], elbow: ["Pin the elbow to your side. If it still travels, the weight is too heavy.", "ثبّت مرفقك بجانب جسمك. إذا ظل يتحرك فالوزن ثقيل عليك."], body: ["Do a set with your back against a wall. It takes the swing away.", "جرّب جولة وظهرك على الجدار، فيختفي التأرجح."] },
    track: (f, J) => ({ arm: unwrap(fill(f((p) => p(J[0]) && p(J[1]) ? vert(p(J[0]), p(J[1])) : null))), torso: unwrap(fill(f((p) => p(J[0]) && p(J[3]) ? vert(p(J[3]), p(J[0])) : null))) }),
    marks: (R, r, i) => { const top = R.angle[r.s], rom = top - least(R.angle, r.s, i), drift = span(R.arm, r.s, i), swing = span(R.torso, r.s, i), ecc = Math.max(0, (i - r.p) / R.fps); return { parts: { rom: Math.round(25 * cl((rom - 60) / 45) * cl((top - 120) / 30)), tempo: i > r.p || i >= r.e ? pt25((ecc - 0.4) / 0.8) : null, elbow: pt25((40 - drift) / 28), body: pt25((22 - swing) / 16) }, rom, drift, swing, ecc }; },
    say: { rom: (v) => t(`Your range was ${v.rom}°.`, `مداك كان ${v.rom} درجة.`), tempo: (v) => t(`You lowered it in ${v.ecc} s.`, `أنزلته في ${v.ecc} ثانية.`), elbow: (v) => t(`Your elbow moved ${v.drift}°.`, `تحرك مرفقك ${v.drift} درجة.`), body: (v) => t(`Your body swung ${v.swing}°.`, `تأرجح جسمك ${v.swing} درجة.`) },
    time: (r, fps) => ({ up: (r.p - r.go) / fps, down: (r.e - r.p) / fps }), scale: 0.186, // the upper arm is about 18.6% of a man's height
  },
  squat: {
    n: ["Squat", "سكوات"], J: [[23, 25, 27, 11], [24, 26, 28, 12]], min: 45, fig: "squat", c: "red", trial: true, part: ["leg", "الساق"], ang: ["Knee angle", "زاوية الركبة"], side: [["left side", "الجهة اليسرى"], ["right side", "الجهة اليمنى"]],
    P: { depth: ["Depth", "العمق"], tempo: ["Slow lowering", "النزول البطيء"], chest: ["Chest up", "الصدر مرفوع"], path: ["Straight path", "مسار مستقيم"] },
    aim: { depth: ["Hip level with the knee", "الورك بمستوى الركبة"], tempo: ["1.5 seconds or more on the way down", "1.5 ثانية أو أكثر في النزول"], chest: ["The back doesn't tip forward as you rise", "الظهر لا يميل أكثر عند الصعود"], path: ["Your shoulders stay over the foot", "الكتفان فوق القدم طوال الوقت"] },
    tip: { depth: ["Sit lower. If you can't, go lighter and work on your ankles.", "انزل أكثر. إذا لم تقدر فخفّف الوزن واعمل على مرونة الكاحل."], tempo: ["Take about two seconds on the way down, then drive up.", "انزل في ثانيتين تقريبًا، ثم اصعد بقوة."], chest: ["Push your chest up first. The hips shouldn't rise alone.", "ابدأ الصعود بصدرك، ولا تدع الورك يرتفع وحده."], path: ["Keep the bar over the middle of your foot.", "أبقِ البار فوق منتصف قدمك."] },
    track: (f, J) => ({ thigh: smooth(fill(f((p) => p(J[0]) && p(J[1]) ? Math.atan2(p(J[1])[1] - p(J[0])[1], Math.abs(p(J[1])[0] - p(J[0])[0])) * D : null))), lean: smooth(fill(f((p) => p(J[0]) && p(J[3]) ? Math.abs(180 - Math.abs(vert(p(J[0]), p(J[3])))) : null))), sx: smooth(fill(f((p) => p(J[3]) ? p(J[3])[0] : null))) }),
    marks: (R, r, i) => { const low = Math.max(0, least(R.thigh, r.s, i)), ecc = Math.max(0, (Math.min(i, r.p) - r.go) / R.fps), up = i > r.p || i >= r.e, tilt = up ? Math.max(...R.lean.slice(r.p, i + 1)) - R.lean[r.p] : 0, path = span(R.sx, r.go, Math.max(r.go, i)) * R.cmPx; return { parts: { depth: pt25((38 - low) / 30), tempo: i >= r.p ? pt25((ecc - 0.5) / 1) : null, chest: up ? pt25((18 - tilt) / 13) : null, path: pt25((22 - path) / 14) }, rom: R.angle[r.s] - least(R.angle, r.s, i), low, tilt, path, ecc }; },
    say: { depth: (v) => t(`Your hip stopped ${v.low}° above level.`, `توقف وركك فوق المستوى بـ ${v.low} درجة.`), tempo: (v) => t(`You went down in ${v.ecc} s.`, `نزلت في ${v.ecc} ثانية.`), chest: (v) => t(`Your back tipped ${v.tilt}° more on the way up.`, `مال ظهرك ${v.tilt} درجة أكثر عند الصعود.`), path: (v) => t(`Your shoulders moved ${v.path} cm.`, `تحرك كتفاك ${v.path} سم.`) },
    time: (r, fps) => ({ down: (r.p - r.go) / fps, up: (r.e - r.p) / fps }), scale: 0.245, // the thigh is about 24.5%
  },
};

/* a rep runs from straight, to bent, and back to straight */
const cut = (A, min) => {
  const q = A.slice().sort((a, b) => a - b), hi = q[Math.floor(q.length * 0.95)], lo = q[Math.floor(q.length * 0.05)]; if (hi - lo < min) return [];
  const bent = lo + 0.35 * (hi - lo), open = lo + 0.7 * (hi - lo), reg = []; let cur = null;
  A.forEach((a, i) => { const z = a >= open ? 1 : a <= bent ? 0 : -1; if (z < 0) return; if (!cur || cur.z !== z) { cur = { z, a: i, b: i }; reg.push(cur); } else cur.b = i; });
  const best = (r) => { let k = r.a; for (let i = r.a; i <= r.b; i++) if (r.z ? A[i] > A[k] : A[i] < A[k]) k = i; return k; };
  const out = []; for (let r = 0; r + 2 < reg.length; r++) { if (!reg[r].z) continue; const s = best(reg[r]), p = best(reg[r + 1]), end = best(reg[r + 2]); let e = p, go = p; while (e < end && A[e] < A[end] - 10) e++; while (go > s && A[go] < A[s] - 8) go--; out.push({ s, p, e, go }); }
  return out; };

/* fr: for each frame the 33 joints as [x, y, seen], or null */
export const analyze = (fr, fps, W, H, cm, x = "curl") => {
  const X = EX[x], seen = (ids) => fr.reduce((s, f) => s + (f ? ids.reduce((n, k) => n + f[k][2], 0) : 0), 0), right = seen(X.J[1].slice(0, 3)) > seen(X.J[0].slice(0, 3)), J = X.J[right ? 1 : 0];
  const at = (f) => (k) => (f && f[k][2] > 0.3 ? [f[k][0] * W, f[k][1] * H] : null), each = (fn) => fr.map((f) => fn(at(f)));
  const raw = each((p) => (p(J[0]) && p(J[1]) && p(J[2]) ? angle(p(J[0]), p(J[1]), p(J[2])) : null)), R = { x, W, H, fps, frames: fr, J, right, reps: [], angle: [], near: !(cm > 0), why: "" };
  if (raw.filter((v) => v !== null).length < fr.length * 0.5) return { ...R, why: "seen" };
  Object.assign(R, X.track(each, J)); R.angle = smooth(fill(raw));
  const L = each((p) => (p(J[0]) && p(J[1]) ? Math.hypot(p(J[0])[0] - p(J[1])[0], p(J[0])[1] - p(J[1])[1]) : null)).filter(Boolean).sort((a, b) => a - b), px = x === "squat" ? L[Math.floor(L.length * 0.9)] : L[Math.floor(L.length / 2)]; R.cmPx = px ? ((cm > 0 ? cm : 175) * X.scale) / px : 0;
  R.reps = cut(R.angle, X.min).map((r) => { const m = X.marks(R, r, r.e), T = X.time(r, fps); let path = 0; for (let i = r.go + 1; i <= r.p; i++) { const a = at(fr[i])(J[2]), b = at(fr[i - 1])(J[2]); if (a && b) path += Math.hypot(a[0] - b[0], a[1] - b[1]); }
    return { ...r, ...m, ...T, top: R.angle[r.s], low2: R.angle[r.p], speed: x === "curl" && T.up > 0 ? (path * R.cmPx) / T.up : 0, score: Object.values(m.parts).reduce((a, b) => a + b, 0) }; });
  if (!R.reps.length) R.why = "reps"; return R; };

/* the rep under the cursor, marked with what has happened so far */
export const live = (R, i) => { const k = R.reps.findIndex((r) => i >= r.s && i <= r.e); if (k < 0) return null; const r = R.reps[k]; if (i >= r.e) return { k, r, parts: r.parts, score: r.score, rom: r.rom, final: true }; const m = EX[R.x].marks(R, r, i); return { k, r, parts: m.parts, score: Object.values(m.parts).reduce((a, b) => a + (b || 0), 0), rom: m.rom, final: false }; };

/* ---- what the coach says about the whole set ---- */
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
export const verdict = (R) => { const X = EX[R.x], L = R.reps, P = Object.fromEntries(Object.keys(X.P).map((k) => [k, Math.round(mean(L.map((r) => r.parts[k])))])), O = Object.keys(P).sort((a, b) => P[a] - P[b]); const m = (k, d = 0) => { const v = mean(L.map((r) => r[k] || 0)); return d ? v.toFixed(d) : Math.round(v); };
  const v = { rom: m("rom"), ecc: m("ecc", 1), drift: m("drift"), swing: m("swing"), low: m("low"), tilt: m("tilt"), path: m("path") }; let drop = null;
  if (L.length >= 5) for (let k = 3; k <= L.length - 2; k++) { const a = mean(L.slice(0, k).map((r) => r.score)), b = mean(L.slice(k).map((r) => r.score)); if (a - b >= 10 && (!drop || a - b > drop.a - drop.b)) drop = { at: k + 1, a: Math.round(a), b: Math.round(b) }; }
  return { avg: Math.round(mean(L.map((r) => r.score))), parts: P, weak: O[0], clean: P[O[0]] >= 20, odd: R.x === "curl" ? P.elbow + P.body < 10 : P.path < 4 && P.depth < 8, said: X.say[O[0]](v), drop, best: L.reduce((a, r, i) => (r.score > L[a].score ? i : a), 0), worst: L.reduce((a, r, i) => (r.score < L[a].score ? i : a), 0) }; };

/* ---- reading the film ---- */
const file = (p) => new URL("vendor/mediapipe/" + p, document.baseURI).href;
let wait = null;
export const model = () => wait || (wait = (async () => { const url = file("vision_bundle.mjs"), m = await import(url), set = await m.FilesetResolver.forVisionTasks(file("wasm")); const o = (d) => ({ baseOptions: { modelAssetPath: file("pose_landmarker_full.task"), delegate: d }, runningMode: "VIDEO", numPoses: 1, minPoseDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
  try { if (CPU) throw 0; LM = await m.PoseLandmarker.createFromOptions(set, o("GPU")); } catch { LM = await m.PoseLandmarker.createFromOptions(set, o("CPU")); } return LM; })().catch((e) => { wait = null; throw e; }));
/* one frame, turned upright by 0, 90, 180 or 270 degrees */
export const frame = (g, v, w, h, rot) => { g.save(); g.translate(w / 2, h / 2); g.rotate((rot * Math.PI) / 180); const a = rot % 180 ? h : w, b = rot % 180 ? w : h; g.drawImage(v, -a / 2, -b / 2, a, b); g.restore(); };
const seek = (v, s) => new Promise((ok) => { let over = false; const end = () => { if (!over) { over = true; clearTimeout(T); v.removeEventListener("seeked", end); ok(); } }, T = setTimeout(end, 4000); v.addEventListener("seeked", end); v.currentTime = s; });
export const stop = () => { RUN++; if (F.st === "load" || F.st === "run" || F.st === "wait") F.st = "idle"; };
export const read = async (film, cm) => {
  const me = ++RUN, gone = () => me !== RUN || route()[0] !== "form"; if (F.url && F.file !== film) { URL.revokeObjectURL(F.url); F.url = ""; } Object.assign(F, { file: film, url: F.url || URL.createObjectURL(film), st: "load", pct: 0, err: 0, res: null }); bump();
  const v = document.createElement("video"); v.muted = v.playsInline = true; v.setAttribute("playsinline", ""); v.setAttribute("muted", ""); v.preload = "auto"; v.style.cssText = "position:fixed;left:0;bottom:0;width:120px;height:120px;opacity:.01;pointer-events:none;z-index:-1"; document.body.append(v);
  const bad = (n) => { v.remove(); if (me !== RUN) return; F.st = "err"; F.err = n; bump(); }; v.src = F.url;
  try { const meta = new Promise((ok, no) => { if (v.readyState >= 1) ok(); v.addEventListener("loadedmetadata", ok, { once: true }); v.addEventListener("error", no, { once: true }); setTimeout(() => no(new Error("timeout")), 20000); }); v.load(); v.play().then(() => v.pause()).catch(() => {}); /* Safari on the iPhone loads a video only after it is asked to play */ await meta; v.pause(); } catch { return bad(1); }
  if (!(v.duration > 1) || !v.videoWidth) return bad(2); if (v.duration > 120) return bad(3);
  let lm; try { lm = await model(); } catch (e) { console.warn("form check", e && e.message); return bad(4); } if (gone()) return v.remove();
  try { F.st = "run"; bump(); const k = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight)), w = Math.round(v.videoWidth * k), h = Math.round(v.videoHeight * k), cv = document.createElement("canvas"), g = cv.getContext("2d"); const size = (rot) => { cv.width = rot % 180 ? h : w; cv.height = rot % 180 ? w : h; };
    /* which way is up? the turn where a standing body is found best */
    await lm.setOptions({ runningMode: "IMAGE" }); const up = { 0: 0, 90: 0, 180: 0, 270: 0 };
    for (const s of [0.2, 0.4, 0.6, 0.8]) { await seek(v, s * v.duration); if (gone()) return v.remove(); for (const rot of [0, 90, 180, 270]) { size(rot); frame(g, v, cv.width, cv.height, rot); const r = lm.detect(cv), p = r && r.landmarks && r.landmarks[0]; if (!p) continue; const vis = [11, 12, 13, 14, 15, 16, 23, 24].reduce((a, i) => a + (p[i].visibility || 0), 0) / 8, tall = (p[23].y + p[24].y) / 2 - (p[11].y + p[12].y) / 2; up[rot] += vis + (tall > 0.05 ? 1 : tall > 0 ? 0.3 : 0); } }
    const rot = +Object.keys(up).sort((a, b) => up[b] - up[a])[0]; await lm.setOptions({ runningMode: "VIDEO" }); size(rot);
    /* then fifteen frames a second */
    const fps = 15, N = Math.floor(v.duration * fps), fr = [];
    for (let i = 0; i < N; i++) { await seek(v, Math.min(v.duration - 0.02, i / fps)); if (gone()) return v.remove(); frame(g, v, cv.width, cv.height, rot); const r = lm.detectForVideo(cv, TS + Math.round((i * 1000) / fps) + 1), p = r && r.landmarks && r.landmarks[0]; fr.push(p ? p.map((q) => [q.x, q.y, q.visibility === undefined ? 1 : q.visibility]) : null); F.pct = Math.round(((i + 1) / N) * 100); F.view && F.view(cv, fr[i]); }
    TS += (N * 1000) / fps + 1000; // the reader needs times that only go up, also on the next film
    const R = Object.assign(analyze(fr, fps, cv.width, cv.height, cm, F.x), { rot, vw: v.videoWidth, vh: v.videoHeight, at: Date.now() }); F.res = R; F.st = "done";
    if (R.reps.length) { const V = verdict(R); save({ form: [...S.form, { d: today(), at: R.at, x: F.x, n: R.reps.length, s: V.avg, p: Object.values(V.parts) }].slice(-60) }); } else bump();
  } catch (e) { console.warn("form check", e && e.message); if (!CPU && me === RUN) { CPU = true; try { LM && LM.close(); } catch { /* already closed */ } LM = wait = null; v.remove(); return read(film, cm); } /* some phones can't use the graphics chip: once more without it */ return bad(5); }
  v.remove(); };

/* the example is a painted man: his joints come from the drawing itself (the far side counts as half hidden), so it opens at once, without the reader, and it is never kept among the user's sets */
const JOINTS = 33;
export const sample = (d) => d.f.map((i) => { const o = Array.from({ length: JOINTS }, () => [0, 0, 0]); d.k.forEach((k, j) => { o[k] = [...d.p[i][j], k % 2 ? 0.4 : 1]; }); return o; });
export const example = async () => { const me = ++RUN; if (F.url) URL.revokeObjectURL(F.url); Object.assign(F, { x: "curl", st: "wait", pct: 0, err: 0, res: null, file: null, url: "" }); bump(); const at = (p) => new URL("img/" + p, document.baseURI).href;
  try { const kind = document.createElement("video").canPlayType('video/mp4; codecs="avc1.4D401F"') ? "mp4" : "webm", get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u + " " + r.status); return r; }; const [d, b] = await Promise.all([get(at("set.json")).then((r) => r.json()), get(at("set." + kind)).then((r) => r.blob())]); if (me !== RUN) return;
    F.url = URL.createObjectURL(b.type ? b : new Blob([b], { type: "video/" + kind })); F.res = Object.assign(analyze(sample(d), d.fps, d.w, d.h, 175, "curl"), { rot: 0, vw: d.w, vh: d.h, at: Date.now(), demo: true, near: false }); F.st = "done"; bump();
  } catch (e) { console.warn("form check", e && e.message); if (me === RUN) { F.st = "err"; F.err = 6; bump(); } } };

/* ---- the drawing on top of the film ---- */
const INK = "#141210", CHALK = "#f4ecdd", MUT = "#b5aa9a", IRON = "#4a433c", YEL = "#ffbe0b", GRN = "#12a150", RED = "#e5232b";
export const tone = (n) => (n >= 80 ? "grn" : n >= 60 ? "yel" : "red");
const PAINT = { grn: [GRN, INK, "#3fd17f"], yel: [YEL, INK, YEL], red: [RED, "#fff", "#ff7a70"] };
export const word = (n) => (n >= 80 ? t("Great", "ممتازة") : n >= 60 ? t("Good", "جيدة") : t("Needs work", "تحتاج ضبطًا"));
const BONES = [[11, 12], [11, 23], [12, 24], [23, 24], [11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28]];
export const bones = (g, f, w, h, u) => { const p = (k) => [f[k][0] * w, f[k][1] * h], ok = (k) => f[k][2] > 0.3; g.lineCap = "round"; [["rgba(20,18,16,.55)", 7], [CHALK, 3]].forEach(([c, z]) => { g.strokeStyle = c; g.lineWidth = z * u; g.beginPath(); BONES.forEach(([a, b]) => { if (ok(a) && ok(b)) { g.moveTo(...p(a)); g.lineTo(...p(b)); } }); g.stroke(); }); };
export const hud = (g, bw, bh, time, R, strip) => {
  const X = EX[R.x], wide = bw > bh * 1.05, u = wide ? bh / 330 : Math.min(bw, bh * 0.75) / 390, A = ar(), N = R.reps.length, i = Math.min(R.frames.length - 1, Math.max(0, Math.round(time * R.fps))), f = R.frames[i], Lv = live(R, i); g.direction = "ltr"; g.textBaseline = "alphabetic"; g.lineJoin = g.lineCap = "round";
  const say = (s, x, y, px, c, o = {}) => { g.font = o.r ? `600 ${px * u}px Rubik, sans-serif` : `400 ${px * u}px Lalezar, sans-serif`; g.textAlign = o.a || "left"; if (o.l) { g.strokeStyle = INK; g.lineWidth = o.l * u; g.strokeText(s, x, y); } g.fillStyle = c; g.fillText(s, x, y); };
  const pair = (name, v, x, y, px, a) => { g.font = `400 ${px * u}px Lalezar, sans-serif`; const n = g.measureText(name).width, m = g.measureText(v).width, sp = 5 * u, all = n + m + sp; let l = a === "right" ? x - all : x; l = Math.max((y < (wide ? 268 : 356) * u ? 139 : 6) * u, Math.min(bw - all - 6 * u, l)); /* clear of the panel */ say(name, A ? l + m + sp : l, y, px, CHALK, { l: 5 }); say(v, A ? l : l + n + sp, y, px, CHALK, { l: 5 }); };
  const slab = (x, y, w, h) => { g.fillStyle = "rgba(20,18,16,.84)"; g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, 5 * u) : g.rect(x, y, w, h); g.fill(); };
  const plate = (x, y, r, c, on, s, px) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = "rgba(0,0,0,.24)"; g.lineWidth = r * 0.09; g.beginPath(); g.arc(x, y, r * 0.84, 0, 7); g.stroke(); say(s, x, y + px * u * 0.34, px, on, { a: "center" }); };
  if (f) { const p = (k) => [f[k][0] * bw, f[k][1] * bh], ok = (k) => f[k][2] > 0.3, [a, b, c, ref] = R.J; bones(g, f, bw, bh, u);
    if (ok(a) && ok(b) && ok(c)) { const [P, Q, W] = [p(a), p(b), p(c)]; [[INK, 13], [YEL, 8]].forEach(([k, z]) => { g.strokeStyle = k; g.lineWidth = z * u; g.beginPath(); g.moveTo(...P); g.lineTo(...Q); g.lineTo(...W); g.stroke(); });
      const a1 = Math.atan2(P[1] - Q[1], P[0] - Q[0]), a2 = Math.atan2(W[1] - Q[1], W[0] - Q[0]); let d = a2 - a1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; g.strokeStyle = CHALK; g.lineWidth = 3 * u; g.beginPath(); g.arc(...Q, 27 * u, a1, a1 + d, d < 0); g.stroke();
      [P, Q, W].forEach((q) => { g.fillStyle = CHALK; g.strokeStyle = INK; g.lineWidth = 3 * u; g.beginPath(); g.arc(...q, 7 * u, 0, 7); g.fill(); g.stroke(); }); say(Math.round(R.angle[i]) + "°", Math.min(bw - 118 * u, Q[0] + 20 * u), Q[1] + 10 * u, 34, YEL, { l: 7 }); }
    /* dashed: where the rep began. solid: where it is now */
    if (Lv && ok(a) && ok(b) && ok(ref)) { const ray = (o, deg, len) => [o[0] + Math.sin(deg / D) * len, o[1] + Math.cos(deg / D) * len], hue = (v) => (v >= 20 ? GRN : v >= 12 ? YEL : RED), dist = (m, n) => Math.hypot(m[0] - n[0], m[1] - n[1]);
      const guide = (o, was, now, col, txt, at) => { g.setLineDash([7 * u, 8 * u]); [[INK, 5], [CHALK, 2.4]].forEach(([k, z]) => { g.strokeStyle = k; g.lineWidth = z * u; g.beginPath(); g.moveTo(...o); g.lineTo(...was); g.stroke(); }); g.setLineDash([]); [[INK, 9], [col, 5]].forEach(([k, z]) => { g.strokeStyle = k; g.lineWidth = z * u; g.beginPath(); g.moveTo(...o); g.lineTo(...now); g.stroke(); }); pair(txt[0], txt[1], at[0], at[1], 15.5, at[2]); };
      const m = X.marks(R, Lv.r, i), lft = (p(a)[0] + p(ref)[0]) / 2 < bw * 0.45, out = (m1, m2, gap2) => (lft ? Math.max(m1, m2) + gap2 : Math.min(m1, m2) - gap2), al = lft ? "left" : "right";
      if (R.x === "curl") { const sh = p(a), el = p(b), hip = p(ref); guide(hip, ray(hip, R.torso[Lv.r.s], dist(hip, sh)), sh, hue(Lv.parts.body), [A ? "الجسم" : "Body", Math.round(m.swing) + "°"], [out(hip[0], sh[0], 14 * u), hip[1] + 4 * u, al]); guide(sh, ray(sh, R.arm[Lv.r.s], dist(sh, el)), el, hue(Lv.parts.elbow), [A ? "المرفق" : "Elbow", Math.round(m.drift) + "°"], [out(sh[0], el[0], 16 * u), sh[1] - 12 * u, al]); }
      else { const hip = p(a), knee = p(b), sh = p(ref), to = hip[0] < knee[0] ? -1 : 1, len = dist(hip, knee); guide(knee, [knee[0] + to * len, knee[1]], hip, hue(Lv.parts.depth), [X.P.depth[A ? 1 : 0], Math.round(m.low) + "°"], [knee[0] + to * len, knee[1] + 24 * u, to < 0 ? "left" : "right"]); const x0 = R.sx[Lv.r.go] * (bw / R.W); g.setLineDash([7 * u, 8 * u]); g.strokeStyle = CHALK; g.lineWidth = 2.4 * u; g.beginPath(); g.moveTo(x0, sh[1] - 34 * u); g.lineTo(x0, Math.min(bh, p(c)[1])); g.stroke(); g.setLineDash([]); } } }
  /* on the side: the rep, its score, its four parts, the joint */
  const done = R.reps.filter((r) => r.e < i).length, no = Lv ? Lv.k + 1 : done, rep = Lv || (done ? { ...R.reps[done - 1], final: true } : null), x = 10 * u, w = 124 * u; let y = 10 * u;
  slab(x, y, w, 70 * u); plate(x + 35 * u, y + 35 * u, 28 * u, YEL, INK, String(no), 36); say(A ? "العدّة" : "Rep", x + 72 * u, y + 28 * u, 12, MUT, { r: 1 }); say((A ? "من " : "of ") + N, x + 72 * u, y + 52 * u, 23, CHALK); y += 76 * u;
  slab(x, y, w, 162 * u); say(A ? "درجتها" : "Rep score", x + 10 * u, y + 19 * u, 12, MUT, { r: 1 }); const tn = rep ? PAINT[tone(rep.score)] : null; say(rep ? String(rep.score) : "–", x + 9 * u, y + 56 * u, 42, tn ? tn[2] : MUT); if (rep) say(rep.final ? word(rep.score) : A ? "تُحسب الآن" : "counting", x + w - 9 * u, y + 52 * u, 12, rep.final ? tn[2] : MUT, { r: 1, a: "right" });
  Object.keys(X.P).forEach((k, j) => { const yy = y + 77 * u + j * 23 * u, v = rep ? rep.parts[k] : null, has = v !== null && v !== undefined; say(X.P[k][A ? 1 : 0], x + 10 * u, yy, 11, CHALK, { r: 1 }); say(has ? String(v) : "–", x + w - 10 * u, yy + 1 * u, 15, CHALK, { a: "right" }); g.fillStyle = IRON; g.fillRect(x + 10 * u, yy + 5 * u, w - 20 * u, 5 * u); if (has) { g.fillStyle = PAINT[tone(v * 4)][0]; g.fillRect(x + 10 * u, yy + 5 * u, ((w - 20 * u) * v) / 25, 5 * u); } }); y += 168 * u;
  if (!wide) { const vel = i > 0 ? Math.round((R.angle[i] - R.angle[i - 1]) * R.fps) : 0; slab(x, y, w, 88 * u); const cell = (cx, cy, l, v) => { say(l, cx, cy, 10.5, MUT, { r: 1 }); say(v, cx, cy + 21 * u, 21, CHALK); }; cell(x + 10 * u, y + 19 * u, A ? "الزاوية" : "Angle", Math.round(R.angle[i]) + "°"); cell(x + 68 * u, y + 19 * u, A ? "درجة/ث" : "deg/s", (vel > 0 ? "+" : "") + vel); cell(x + 10 * u, y + 61 * u, A ? "المدى" : "Range", rep ? Math.round(rep.rom) + "°" : "–"); cell(x + 68 * u, y + 61 * u, A ? "الزمن" : "Time", (i / R.fps).toFixed(1)); }
  /* every finished rep slides its plate on the bar */
  const bx = bw - 28 * u, gap = Math.min(37 * u, (bh - (strip ? 100 : 26) * u) / N), pr = Math.min(17 * u, gap * 0.46); g.fillStyle = "#8d857a"; g.fillRect(bx - 3 * u, 4 * u, 6 * u, gap * N + 12 * u); g.fillStyle = "#c9c0b2"; g.fillRect(bx - 2 * u, 4 * u, 1.6 * u, gap * N + 12 * u);
  R.reps.forEach((r, k) => { const cy = 10 * u + gap * (k + 0.5), over = r.e <= i, on = Lv && Lv.k === k && !over; if (over) { const c = PAINT[tone(r.score)]; plate(bx, cy, pr, c[0], c[1], String(r.score), (pr / u) * 1.12); } else { g.fillStyle = on ? CHALK : IRON; g.beginPath(); g.arc(bx, cy, on ? pr : 5 * u, 0, 7); g.fill(); if (on) say(String(k + 1), bx, cy + pr * 0.4, (pr / u) * 1.16, INK, { a: "center" }); } });
  if (strip) { const n = R.angle.length, sh = 60 * u, sy = bh - sh - 10 * u, sw = bw - 20 * u, px = (k) => x + 8 * u + (k / (n - 1)) * (sw - 16 * u), py = (v) => sy + sh - 7 * u - (Math.max(0, Math.min(150, v - 30)) / 150) * (sh - 26 * u), run = (to) => { g.beginPath(); for (let k = 0; k <= to; k++) (k ? g.lineTo : g.moveTo).call(g, px(k), py(R.angle[k])); g.stroke(); }; slab(x, sy, sw, sh); say(X.ang[A ? 1 : 0], x + 9 * u, sy + 15 * u, 10.5, MUT, { r: 1 }); g.strokeStyle = "rgba(255,190,11,.35)"; g.lineWidth = 2 * u; run(n - 1); g.strokeStyle = YEL; g.lineWidth = 3 * u; run(i); g.fillStyle = CHALK; g.fillRect(px(i) - u, sy + 18 * u, 2 * u, sh - 24 * u); g.beginPath(); g.arc(px(i), py(R.angle[i]), 4.5 * u, 0, 7); g.fill(); say(BRAND().name, bw - 12 * u, sy - 9 * u, 19, YEL, { l: 5, a: "right" }); }
};

/* plays the set once and records it with the drawing on it, on the phone */
export const canRecord = () => !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream);
export const record = async () => {
  const R = F.res; if (!R || F.saving) return null; const a = R.rot % 180 ? R.vh : R.vw, b = R.rot % 180 ? R.vw : R.vh, k = Math.min(1, 1080 / Math.max(a, b)), w = Math.round((a * k) / 2) * 2, h = Math.round((b * k) / 2) * 2, c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d");
  F.saving = true; bump(); const v = document.createElement("video"); v.src = F.url; v.muted = v.playsInline = true; v.setAttribute("playsinline", ""); v.style.cssText = "position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none"; document.body.append(v); let raf = 0;
  try { await Promise.all(["400 30px Lalezar", "600 12px Rubik"].map((x) => document.fonts.load(x, "أ 1"))); const type = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find((x) => MediaRecorder.isTypeSupported(x)) || "", rec = new MediaRecorder(c.captureStream(30), type ? { mimeType: type, videoBitsPerSecond: 6e6 } : {}), bits = []; rec.ondataavailable = (e) => e.data && e.data.size && bits.push(e.data); const end = new Promise((ok) => { rec.onstop = ok; });
    let woke; await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = no; v.load(); woke = v.play().then(() => v.pause()).catch(() => {}); setTimeout(() => (v.readyState >= 2 ? ok() : no(new Error("timeout"))), 20000); }); await Promise.race([woke, new Promise((ok) => setTimeout(ok, 1500))]); /* that first play must be over, or it stops the real one */ v.pause(); v.currentTime = 0;
    const paint = () => { frame(g, v, w, h, R.rot || 0); hud(g, w, h, v.currentTime, R, true); if (!v.ended) raf = requestAnimationFrame(paint); }; const over = new Promise((ok) => { v.onended = ok; }); rec.start(250); await v.play(); paint(); await over; cancelAnimationFrame(raf); paint(); rec.stop(); await end;
    const mime = (rec.mimeType || type || "video/webm").split(";")[0]; return new File([new Blob(bits, { type: mime })], "form-check." + (mime.includes("mp4") ? "mp4" : "webm"), { type: mime });
  } catch (e) { console.warn("form check", e && e.message); return null; } finally { cancelAnimationFrame(raf); v.remove(); F.saving = false; bump(); } };
