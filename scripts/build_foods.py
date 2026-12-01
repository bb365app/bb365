"""BB365 food list builder (run by hand, not on a schedule).

Reads the public USDA FoodData Central "SR Legacy" download (CSV files) and writes the everyday foods in foods.json:
per 100 g energy, protein, carbohydrate and fat, a usual serving, and the source link of each food.
Arabic names and servings are set here by hand. Gulf dishes come from official Gulf food composition tables
and are kept as they are (each with its own source).

Usage:
  1. Download https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip and unzip it.
  2. python scripts/build_foods.py <folder with food.csv and food_nutrient.csv>
"""
import csv
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "foods.json"
NUTRIENTS = {"1008": "kcal", "1003": "p", "1005": "c", "1004": "f"}  # energy (kcal), protein, carbohydrate, fat

# id, exact USDA description, Arabic name, English name, serving grams, Arabic serving, English serving
FOODS = [
    ("chicken-breast", "Chicken, broilers or fryers, breast, meat only, cooked, roasted", "صدر دجاج مشوي", "Chicken breast, roasted", 150, "قطعة متوسطة", "1 medium piece"),
    ("rice-white", "Rice, white, long-grain, regular, enriched, cooked", "رز أبيض مطبوخ", "White rice, cooked", 160, "كوب", "1 cup"),
    ("rice-brown", "Rice, brown, long-grain, cooked (Includes foods for USDA's Food Distribution Program)", "رز بني مطبوخ", "Brown rice, cooked", 200, "كوب", "1 cup"),
    ("egg", "Egg, whole, cooked, hard-boiled", "بيضة مسلوقة", "Egg, hard-boiled", 50, "حبة", "1 egg"),
    ("egg-white", "Egg, white, raw, fresh", "بياض بيض", "Egg white", 33, "بياض حبة", "1 egg white"),
    ("oats", "Cereals, oats, regular and quick, not fortified, dry", "شوفان", "Oats, dry", 40, "نص كوب", "1/2 cup"),
    ("banana", "Bananas, raw", "موز", "Banana", 120, "حبة", "1 banana"),
    ("dates", "Dates, medjool", "تمر", "Dates", 24, "حبة", "1 date"),
    ("milk", "Milk, whole, 3.25% milkfat, with added vitamin D", "حليب كامل الدسم", "Whole milk", 244, "كوب", "1 cup"),
    ("yogurt-greek", "Yogurt, Greek, plain, nonfat (Includes foods for USDA's Food Distribution Program)", "زبادي يوناني قليل الدسم", "Greek yogurt, nonfat", 170, "علبة", "1 cup"),
    ("tuna", "Fish, tuna, light, canned in water, drained solids (Includes foods for USDA's Food Distribution Program)", "تونة بالماي", "Tuna in water", 120, "علبة", "1 can"),
    ("salmon", "Fish, salmon, Atlantic, farmed, cooked, dry heat", "سلمون مطبوخ", "Salmon, cooked", 150, "قطعة", "1 fillet"),
    ("beef-lean", "Beef, ground, 90% lean meat / 10% fat, crumbles, cooked, pan-browned", "لحم مفروم قليل الدهن", "Lean ground beef", 120, "حصة", "1 portion"),
    ("potato", "Potatoes, boiled, cooked without skin, flesh, without salt", "بطاط مسلوق", "Potato, boiled", 150, "حبة", "1 potato"),
    ("sweet-potato", "Sweet potato, cooked, baked in skin, flesh, without salt", "بطاط حلو مشوي", "Sweet potato, baked", 150, "حبة", "1 potato"),
    ("pita", "Bread, pita, white, enriched", "خبز عربي", "Pita bread", 60, "رغيف", "1 pita"),
    ("hummus", "Hummus, commercial", "حمص بطحينة", "Hummus", 60, "4 ملاعق", "4 tbsp"),
    ("olive-oil", "Oil, olive, salad or cooking", "زيت زيتون", "Olive oil", 14, "ملعقة", "1 tbsp"),
    ("peanut-butter", "Peanut butter, smooth style, without salt", "زبدة فول سوداني", "Peanut butter", 32, "ملعقتين", "2 tbsp"),
    ("almonds", "Nuts, almonds", "لوز", "Almonds", 28, "حفنة", "1 handful"),
    ("apple", "Apples, raw, with skin (Includes foods for USDA's Food Distribution Program)", "تفاح", "Apple", 180, "حبة", "1 apple"),
    ("whey", "Beverages, Protein powder whey based", "بروتين واي", "Whey protein powder", 30, "سكوب", "1 scoop"),
    ("lentils", "Lentils, mature seeds, cooked, boiled, without salt", "عدس مطبوخ", "Lentils, cooked", 200, "كوب", "1 cup"),
    ("pasta", "Pasta, cooked, enriched, without added salt", "معكرونة مطبوخة", "Pasta, cooked", 140, "كوب", "1 cup"),
    ("avocado", "Avocados, raw, all commercial varieties", "أفوكادو", "Avocado", 100, "نص حبة", "1/2 avocado"),
    ("feta", "Cheese, feta", "جبن فيتا", "Feta cheese", 30, "قطعة", "1 piece"),
    ("honey", "Honey", "عسل", "Honey", 21, "ملعقة", "1 tbsp"),
]


def main():
    folder = Path(sys.argv[1])
    by_desc = {r["description"].strip().lower(): r["fdc_id"] for r in csv.DictReader(open(folder / "food.csv", encoding="utf-8"))}
    want = {by_desc.get(d.lower()): fid for fid, d, *_ in FOODS}
    vals = {}
    for r in csv.DictReader(open(folder / "food_nutrient.csv", encoding="utf-8")):
        k = NUTRIENTS.get(r["nutrient_id"])
        if k and r["fdc_id"] in want:
            vals.setdefault(r["fdc_id"], {})[k] = round(float(r["amount"]), 1)
    try:
        old = json.loads(OUT.read_text(encoding="utf-8")).get("foods", [])
    except Exception:
        old = []
    out = [x for x in old if x.get("src") != "USDA"]  # keep the Gulf dishes as they are
    for fid, desc, ar, en, g, sar, sen in FOODS:
        fdc = by_desc.get(desc.lower())
        v = vals.get(fdc, {})
        if not fdc or not all(k in v for k in ("kcal", "p", "c", "f")):
            print(f"{fid}: not found ({desc})")
            continue
        out.append({"id": fid, "ar": ar, "en": en, "g": g, "sar": sar, "sen": sen, "per100": {k: v[k] for k in ("kcal", "p", "c", "f")},
                    "src": "USDA", "srcName": desc, "url": f"https://fdc.nal.usda.gov/food-details/{fdc}/nutrients"})
        print(f"{fid}: {v['kcal']} kcal, P {v['p']} C {v['c']} F {v['f']} per 100 g")
    OUT.write_text(json.dumps({"about": "Per 100 g. USDA FoodData Central (SR Legacy) for everyday foods; Gulf dishes from official Gulf food composition tables. Each item links its source.",
                               "foods": out}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"wrote {OUT.name}: {len(out)} foods")


if __name__ == "__main__":
    main()
