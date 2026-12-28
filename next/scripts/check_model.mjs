/* How good is the Scale? Runs it on every official show of the newest finished season, giving it only what had happened before
   each show, and writes the score to data/model.json. The app shows these numbers next to the Scale's picks. */
import { build } from "esbuild";
import { readFileSync, writeFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("..", import.meta.url)), tmp = root + "scripts/.model.tmp.mjs";
await build({ stdin: { contents: 'export * from "./model.js"; export { DB, load } from "./core.js"; export { results, DIVS } from "./db.js"; export { points } from "./score.js";', resolveDir: root + "src/js" }, bundle: true, format: "esm", outfile: tmp, define: { __PREVIEW__: "false" }, nodePaths: [root + "node_modules"], jsx: "automatic", jsxImportSource: "preact", logLevel: "error" });
globalThis.localStorage = { getItem: () => null, setItem() {} }; globalThis.location = { hash: "", hostname: "" }; globalThis.addEventListener = () => {}; Object.defineProperty(globalThis, "navigator", { value: { language: "en" }, configurable: true });
globalThis.fetch = async (u) => ({ ok: true, json: async () => JSON.parse(readFileSync(root + u, "utf8")) });
const m = await import(tmp); rmSync(tmp); await m.load("people"); const P = m.DB.people, year = Math.max(...P.shows.filter((s) => s.off).map((s) => s.y));
let n = 0, win = 0, pod = 0, pts = 0, blind = 0;
for (const s of P.shows) { if (!s.off || !s.s || s.y !== year) continue; const o = m.results(s); for (const d of m.DIVS) { const L = (o[d] || []).filter((x) => x.p); const top = [1, 2, 3].map((p) => L.filter((x) => x.p === p)); if (L.length < 6 || top.some((x) => x.length !== 1)) continue; const names = L.map((x) => x.a).sort((a, b) => (a.id < b.id ? -1 : 1)); const k = m.pickThree(names.map((a) => a.id), d, Date.parse(s.s)).map((x) => names[x.i].name), T = top.map((x) => x[0].a.name); n++; win += k[0] === T[0]; pod += T.includes(k[0]); blind += 1 / L.length; pts += m.points(k, T).pts; } }
const r = (x) => Math.round(x * 1000) / 1000; const out = { note: "The Scale tested on official shows, using only earlier results", year, n, win: r(win / n), pod: r(pod / n), pts: r(pts / n), blind: r(blind / n) }; writeFileSync(root + "data/model.json", JSON.stringify(out) + "\n"); console.log(out);
