// Draws every country flag the app can need into one small picture, and writes the country names in Arabic and English.
// node make_flags.mjs   (needs the flag-icons package and Playwright)
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
const require = createRequire(import.meta.url);
const codes = JSON.parse(execFileSync("python3", ["-c", "import json,make_data as m; print(json.dumps(sorted(set(m.ISO.values()))))"], { cwd: import.meta.dirname, encoding: "utf8" }));
const en = new Intl.DisplayNames(["en"], { type: "region" }), ar = new Intl.DisplayNames(["ar"], { type: "region" });
const EN = { US: "USA", GB: "UK", AE: "UAE", KR: "South Korea", CZ: "Czechia", TR: "Turkey", BA: "Bosnia", CD: "DR Congo", CG: "Congo", CI: "Ivory Coast", TT: "Trinidad", HK: "Hong Kong", MO: "Macau", PS: "Palestine", MM: "Myanmar" };
const AR = { US: "أمريكا", GB: "بريطانيا", AE: "الإمارات", SA: "السعودية", KW: "الكويت", KR: "كوريا الجنوبية", HK: "هونغ كونغ", MO: "ماكاو", PS: "فلسطين", TR: "تركيا", CZ: "التشيك", BA: "البوسنة", CD: "الكونغو الديمقراطية", CG: "الكونغو", DO: "الدومينيكان", TT: "ترينيداد", MM: "ميانمار", CN: "الصين", NL: "هولندا", HU: "المجر", PR: "بورتوريكو", VN: "فيتنام", MN: "منغوليا", IE: "أيرلندا", MX: "المكسيك" };
const out = {}, cols = 14, w = 60, h = 45;
codes.forEach((c, i) => { out[c] = [EN[c] || en.of(c), AR[c] || ar.of(c), i]; });
const root = new URL("../node_modules/flag-icons/flags/4x3/", import.meta.url);
const missing = codes.filter((c) => !existsSync(new URL(c.toLowerCase() + ".svg", root)));
const cells = codes.map((c) => `<img src="data:image/svg+xml;base64,${missing.includes(c) ? "" : readFileSync(new URL(c.toLowerCase() + ".svg", root)).toString("base64")}">`).join("");
const { chromium } = createRequire(execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim() + "/")("playwright");
const b = await chromium.launch(); const rows = Math.ceil(codes.length / cols);
const p = await b.newPage({ viewport: { width: cols * w, height: rows * h } });
await p.setContent(`<style>*{margin:0}body{display:grid;grid-template-columns:repeat(${cols},${w}px)}img{width:${w}px;height:${h}px;display:block;object-fit:cover}</style>${cells}`);
await p.waitForTimeout(500);
await p.screenshot({ path: process.argv[2] }); await b.close();
writeFileSync(new URL("../data/countries.json", import.meta.url), JSON.stringify({ cols, rows, c: out }));
console.log(codes.length, "flags", cols + "x" + rows, "missing", missing.join(" "));
