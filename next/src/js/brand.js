/* The name lives here and nowhere else: change it once and the logo, the titles and the share cards follow. */
import { S, PREVIEW } from "./core.js";
export const NAMES = [
  { id: "biceptor", name: "BICEPTOR", ar: "بايسبتور" }, { id: "masster", name: "MASSTER", ar: "ماستر" }, { id: "hypetrophy", name: "HYPETROPHY", ar: "هايبتروفي" }, { id: "flexicon", name: "FLEXICON", ar: "فلكسيكون" }, { id: "torso", name: "TORSO", ar: "تورسو" },
  { id: "wahsh", name: "WAHSH", ar: "وحش" }, { id: "ferox", name: "FEROX", ar: "فيروكس" }, { id: "beastory", name: "BEASTORY", ar: "بيستوري" }, { id: "striata", name: "STRIATA", ar: "سترياتا" }, { id: "massterpiece", name: "MASSTERPIECE", ar: "ماستربيس" },
];
const NOW = { id: "bb365", name: "BB365", ar: "BB365" };
export const BRAND = () => (PREVIEW && S.brand && [...NAMES, NOW].find((x) => x.id === S.brand)) || NAMES[0];
export const SITE = "bb365app.github.io/bb365", MAIL = "bb365app@gmail.com";
