// node build.mjs            -> dist/      the production build (real accounts, nothing extra)
// node build.mjs --preview  -> preview/   the same app with the in-browser test driver, the time machine and the name lab
import * as esbuild from "esbuild";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
const preview = process.argv.includes("--preview"), out = preview ? "preview" : "dist", root = import.meta.dirname, live = join(root, "..");
rmSync(join(root, out), { recursive: true, force: true }); mkdirSync(join(root, out, "data"), { recursive: true });
// only the icons the code asks for: ic("name") or icon="name"
const src = readdirSync(join(root, "src/js")).map((f) => readFileSync(join(root, "src/js", f), "utf8")).join("\n");
const dir = join(root, "node_modules/@phosphor-icons/core/assets"), names = new Set(readFileSync(join(root, "src/icons.txt"), "utf8").split(/\s+/).filter(Boolean));
const inner = (w, n) => { const f = join(dir, w, w === "regular" ? n + ".svg" : `${n}-${w}.svg`); if (!existsSync(f)) throw new Error("no icon " + n); return readFileSync(f, "utf8").replace(/^<svg[^>]*>|<\/svg>$/g, "").replace(/\s*fill="currentColor"/g, ""); };
const icons = {}; for (const n of names) icons[n] = [inner("bold", n), inner("fill", n)];
writeFileSync(join(root, "src/js/icons.gen.js"), "// written by build.mjs from Phosphor Icons (MIT)\nexport default " + JSON.stringify(icons) + ";\n");
const r = await esbuild.build({ entryPoints: [join(root, "src/js/main.jsx")], bundle: true, minify: !process.argv.includes("--dev"), format: "esm", splitting: true, outdir: join(root, out), entryNames: "app", chunkNames: "js/[name]-[hash]", target: ["es2020", "safari15"], jsx: "automatic", jsxImportSource: "preact", define: { __PREVIEW__: String(preview) }, legalComments: "none", logLevel: "warning", metafile: true });
const css = readdirSync(join(root, "src/css")).sort().map((f) => readFileSync(join(root, "src/css", f), "utf8")).join("\n");
writeFileSync(join(root, out, "app.css"), (await esbuild.transform(css, { loader: "css", minify: true, target: ["safari15"] })).code);
const v = Date.now().toString(36), NAME = readFileSync(join(root, "src/js/brand.js"), "utf8").match(/name: "([^"]+)"/)[1];
const DESC = "Men's bodybuilding for the Gulf and the world, in Arabic and English: official pro results, the show calendar, the road to the Olympia, rankings, athletes, predictions and gym tools. Every result and headline links to its source.";
// the published site also has the home-screen icons, the manifest and the picture shown when its link is shared (files in the repository root)
const SITE_FILES = ["og.jpg", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png"], URL_ = "https://bb365app.github.io/bb365/";
const ICONS = preview ? `<link rel="icon" href="img/icon.svg" type="image/svg+xml">\n<link rel="apple-touch-icon" href="img/icon-180.png">` : `<link rel="icon" type="image/png" sizes="192x192" href="icon-192.png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="manifest" href="manifest.webmanifest">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="${NAME}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${NAME}">
<meta property="og:title" content="${NAME} · كمال الأجسام في الكويت والخليج">
<meta property="og:description" content="نتائج، بطولات، تصنيف اللاعبين، أخبار وأدوات تمرين. Bodybuilding results, rankings and shows for the Gulf and the world.">
<meta property="og:url" content="${URL_}">
<meta property="og:image" content="${URL_}og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">`;
if (!preview) for (const f of SITE_FILES) cpSync(join(live, f), join(root, out, f));
writeFileSync(join(root, out, "index.html"), readFileSync(join(root, "src/index.html"), "utf8").replace("{{icons}}", ICONS).replaceAll("{{v}}", v).replaceAll("{{name}}", NAME).replace("{{descKey}}", preview ? "claude:search" : "description").replaceAll("{{desc}}", DESC));
for (const d of ["img", "fonts"]) cpSync(join(root, d), join(root, out, d), { recursive: true });
for (const f of ["people.json", "race.json", "ar.json", "cards.json", "countries.json", "lineups.json", "model.json", "foods.json"]) cpSync(join(root, "data", f), join(root, out, "data", f));
// the live site's own data files, written by its robots
for (const f of ["news.json", "news_ar.json", "events.json", "events_manual.json", "competitors.json", "streams.json", "streams_auto.json"]) { const s = process.env.LIVE_DATA && existsSync(join(process.env.LIVE_DATA, f)) ? join(process.env.LIVE_DATA, f) : join(live, f); cpSync(s, join(root, out, "data", f)); }
if (existsSync(join(live, "vendor"))) cpSync(join(live, "vendor"), join(root, out, "vendor"), { recursive: true });
const size = (p) => statSync(join(root, out, p)).size; console.log(out, "app.js", (size("app.js") / 1024).toFixed(0) + " KB", "app.css", (size("app.css") / 1024).toFixed(0) + " KB", "icons", names.size);
