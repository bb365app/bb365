/* What the official rule book says, for the tools that lean on it: https://www.ifbbpro.com/rules/ (page changed Dec 7, 2026) */
export const RULES = "https://www.ifbbpro.com/rules/";
/* key: [as the head judge calls it, Arabic, picture, what the judges should see] */
export const POSE = {
  dbl: ["Front double biceps", "بايسبس أمامي", "open"], lat: ["Front lat spread", "فرد الظهر من الأمام", "lat"], side: ["Side chest", "صدر جانبي", "side"], back: ["Back double biceps", "بايسبس خلفي", "d212"],
  blat: ["Back lat spread", "فرد الظهر من الخلف", "blat"], tri: ["Side triceps", "ترايسبس جانبي", "tri"], abs: ["Abdominals and thighs", "البطن والفخذ", "abs"], abw: ["Abdominals", "البطن", "wheelchair"], most: ["Most muscular", "أقصى إظهار للعضلات", "most"],
  fav: ["Favorite classic pose", "وضعيتك الكلاسيكية المفضلة", "classic"], front: ["Front pose", "الوقفة الأمامية", "physique"], rear: ["Back pose", "الوقفة الخلفية", "phyb"],
};
const EIGHT = ["dbl", "lat", "side", "back", "blat", "tri", "abs", "most"];
/* the order in the rule book, and how long a man has for all of them on his own (0: only in the groups) */
export const ORDER = { open: EIGHT, 212: EIGHT, classic: ["dbl", "side", "back", "abs", "fav"], physique: ["front", "rear"], wheelchair: EIGHT.map((x) => (x === "abs" ? "abw" : x)) };
export const SOLO = { open: 60, 212: 60, classic: 60, physique: 0, wheelchair: 0 };
/* height in cm (up to and including) and the most a man may weigh, in kg; the last line is for anyone taller */
export const LIMIT = {
  classic: [[162.6, 80.3], [165.1, 82.6], [167.6, 84.8], [170.2, 87.1], [172.7, 89.4], [175.3, 92.5], [177.8, 96.2], [180.3, 99.3], [182.9, 103], [185.4, 106.1], [188, 109.8], [190.5, 112.9], [193, 116.1], [195.6, 119.3], [198.1, 122.5], [200.7, 125.6], [999, 128.8]],
  physique: [[162.6, 75.7], [165.1, 78], [167.6, 80.3], [170.2, 82.6], [172.7, 84.8], [175.3, 88], [177.8, 91.6], [180.3, 94.8], [182.9, 98.4], [185.4, 101.6], [188, 105.2], [190.5, 108.4], [193, 111.6], [195.6, 114.8], [198.1, 117.9], [200.7, 121.1], [999, 124.3]],
};
export const limit = (d, h) => (d === "212" ? 96.2 : LIMIT[d] && h >= 120 ? LIMIT[d].find((x) => h <= x[0])[1] : 0);
