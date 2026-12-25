"""Writes data/foods.json: what is in 100 g of everyday foods, from the public USDA FoodData Central download (SR Legacy, April 2018).

Names and servings are ours; every number is USDA's, and each food keeps the link to its own page.
  1. Download https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip and unzip it.
  2. python3 -I scripts/make_foods.py <folder with food.csv and food_nutrient.csv>
Foods with another source in the live list (Gulf dishes, once we have an official table) are kept as they are.
"""
import csv
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT, LIVE = ROOT / "data" / "foods.json", ROOT.parent / "foods.json"
NUTRIENTS = {"1008": "kcal", "1003": "p", "1005": "c", "1004": "f", "1079": "fib"}  # energy, protein, carbohydrate, fat, fibre

# id | group | exact USDA description | Arabic | English | serving in grams | Arabic serving | English serving
# groups: p protein, d dairy, c starch, l pulses, r fruit, v vegetables, f fats
FOODS = """
chicken-breast|p|Chicken, broilers or fryers, breast, meat only, cooked, roasted|صدر دجاج مشوي|Chicken breast, roasted|150|قطعة متوسطة|1 medium piece
chicken-thigh|p|Chicken, broilers or fryers, thigh, meat only, cooked, roasted|فخذ دجاج بدون جلد|Chicken thigh, skinless|116|فخذ واحد|1 thigh
turkey|p|Turkey, whole, breast, meat only, cooked, roasted|صدر ديك رومي|Turkey breast|120|حصة|1 portion
beef-lean|p|Beef, ground, 90% lean meat / 10% fat, crumbles, cooked, pan-browned|لحم مفروم قليل الدهن|Lean ground beef|120|حصة|1 portion
sirloin|p|Beef, top sirloin, steak, separable lean only, trimmed to 0" fat, all grades, cooked, broiled|ستيك سرلوين|Sirloin steak, lean|170|قطعة|1 steak
lamb-leg|p|Lamb, leg, whole (shank and sirloin), separable lean only, trimmed to 1/4" fat, choice, cooked, roasted|فخذ غنم بدون دهن|Leg of lamb, lean|120|حصة|1 portion
tuna|p|Fish, tuna, light, canned in water, drained solids (Includes foods for USDA's Food Distribution Program)|تونة بالماء|Tuna in water|120|علبة صغيرة|1 small can
salmon|p|Fish, salmon, Atlantic, farmed, cooked, dry heat|سلمون مطبوخ|Salmon, cooked|150|قطعة|1 piece
shrimp|p|Crustaceans, shrimp, cooked|روبيان|Shrimp, cooked|120|حصة|1 portion
tilapia|p|Fish, tilapia, cooked, dry heat|سمك بلطي مشوي|Tilapia, cooked|87|شريحة|1 fillet
cod|p|Fish, cod, Atlantic, cooked, dry heat|سمك قد مشوي|Cod, cooked|180|شريحة|1 fillet
sardines|p|Fish, sardine, Atlantic, canned in oil, drained solids with bone|سردين معلب|Sardines, canned|92|علبة|1 can
egg|p|Egg, whole, cooked, hard-boiled|بيضة مسلوقة|Egg, hard-boiled|50|حبة|1 egg
egg-white|p|Egg, white, raw, fresh|بياض بيض|Egg white|33|بياض حبة|1 egg white
whey|p|Beverages, Protein powder whey based|بروتين واي|Whey protein powder|30|مغرفة|1 scoop
yogurt-greek|d|Yogurt, Greek, plain, nonfat (Includes foods for USDA's Food Distribution Program)|زبادي يوناني خالي الدسم|Greek yogurt, nonfat|170|علبة|1 container
yogurt|d|Yogurt, plain, low fat|زبادي قليل الدسم|Yogurt, low fat|170|علبة|1 container
cottage|d|Cheese, cottage, lowfat, 2% milkfat|جبن قريش|Cottage cheese, 2%|113|نصف كوب|1/2 cup
milk|d|Milk, whole, 3.25% milkfat, with added vitamin D|حليب كامل الدسم|Whole milk|244|كوب|1 cup
milk-skim|d|Milk, nonfat, fluid, with added vitamin A and vitamin D (fat free or skim)|حليب خالي الدسم|Skim milk|245|كوب|1 cup
feta|d|Cheese, feta|جبن فيتا|Feta cheese|30|قطعة|1 piece
mozzarella|d|Cheese, mozzarella, part skim milk|جبن موزاريلا|Mozzarella, part skim|28|شريحة|1 slice
rice-white|c|Rice, white, long-grain, regular, enriched, cooked|أرز أبيض مطبوخ|White rice, cooked|158|كوب|1 cup
rice-brown|c|Rice, brown, long-grain, cooked (Includes foods for USDA's Food Distribution Program)|أرز بني مطبوخ|Brown rice, cooked|202|كوب|1 cup
oats|c|Cereals, oats, regular and quick, not fortified, dry|شوفان جاف|Oats, dry|40|نصف كوب|1/2 cup
cream-rice|c|Cereals, CREAM OF RICE, dry|كريمة الأرز جافة|Cream of rice, dry|45|ربع كوب|1/4 cup
potato|c|Potatoes, boiled, cooked without skin, flesh, without salt|بطاطا مسلوقة|Potato, boiled|167|حبة|1 potato
sweet-potato|c|Sweet potato, cooked, baked in skin, flesh, without salt|بطاطا حلوة مشوية|Sweet potato, baked|114|حبة متوسطة|1 medium
pita|c|Bread, pita, white, enriched|خبز عربي|Pita bread|60|رغيف|1 pita
bread-ww|c|Bread, whole-wheat, commercially prepared|خبز أسمر|Whole-wheat bread|32|شريحة|1 slice
pasta|c|Pasta, cooked, enriched, without added salt|معكرونة مطبوخة|Pasta, cooked|124|كوب|1 cup
couscous|c|Couscous, cooked|كسكس مطبوخ|Couscous, cooked|157|كوب|1 cup
bulgur|c|Bulgur, cooked|برغل مطبوخ|Bulgur, cooked|182|كوب|1 cup
quinoa|c|Quinoa, cooked|كينوا مطبوخة|Quinoa, cooked|185|كوب|1 cup
corn|c|Corn, sweet, yellow, cooked, boiled, drained, without salt|ذرة مسلوقة|Sweet corn, boiled|103|كوز|1 ear
rice-cakes|c|Snacks, rice cakes, brown rice, plain, unsalted|كعك أرز|Rice cakes|9|حبة|1 cake
lentils|l|Lentils, mature seeds, cooked, boiled, without salt|عدس مطبوخ|Lentils, cooked|198|كوب|1 cup
chickpeas|l|Chickpeas (garbanzo beans, bengal gram), mature seeds, cooked, boiled, without salt|حمص حب مسلوق|Chickpeas, cooked|164|كوب|1 cup
fava|l|Broadbeans (fava beans), mature seeds, cooked, boiled, without salt|فول مسلوق|Fava beans, cooked|170|كوب|1 cup
kidney|l|Beans, kidney, all types, mature seeds, cooked, boiled, without salt|فاصوليا حمراء مسلوقة|Kidney beans, cooked|177|كوب|1 cup
hummus|l|Hummus, commercial|حمص بطحينة|Hummus|60|4 ملاعق|4 tbsp
banana|r|Bananas, raw|موز|Banana|118|حبة|1 banana
dates|r|Dates, medjool|تمر مجدول|Medjool dates|24|حبة|1 date
apple|r|Apples, raw, with skin (Includes foods for USDA's Food Distribution Program)|تفاح|Apple|182|حبة|1 apple
orange|r|Oranges, raw, all commercial varieties|برتقال|Orange|131|حبة|1 orange
strawberries|r|Strawberries, raw|فراولة|Strawberries|152|كوب|1 cup
blueberries|r|Blueberries, raw|توت أزرق|Blueberries|148|كوب|1 cup
watermelon|r|Watermelon, raw|بطيخ|Watermelon|286|شريحة كبيرة|1 wedge
grapes|r|Grapes, red or green (European type, such as Thompson seedless), raw|عنب|Grapes|151|كوب|1 cup
pomegranate|r|Pomegranates, raw|رمان|Pomegranate|87|نصف كوب حب|1/2 cup arils
figs|r|Figs, raw|تين|Fig|50|حبة|1 fig
honey|r|Honey|عسل|Honey|21|ملعقة|1 tbsp
broccoli|v|Broccoli, cooked, boiled, drained, without salt|بروكلي|Broccoli, cooked|156|كوب|1 cup
spinach|v|Spinach, raw|سبانخ|Spinach|30|كوب|1 cup
tomato|v|Tomatoes, red, ripe, raw, year round average|طماطم|Tomato|123|حبة|1 tomato
cucumber|v|Cucumber, with peel, raw|خيار|Cucumber|104|كوب شرائح|1 cup sliced
lettuce|v|Lettuce, cos or romaine, raw|خس|Romaine lettuce|94|كوبان|2 cups
carrots|v|Carrots, raw|جزر|Carrot|61|حبة|1 carrot
green-beans|v|Beans, snap, green, cooked, boiled, drained, without salt|فاصوليا خضراء|Green beans, cooked|125|كوب|1 cup
zucchini|v|Squash, summer, zucchini, includes skin, cooked, boiled, drained, without salt|كوسا|Zucchini, cooked|180|كوب|1 cup
pepper|v|Peppers, sweet, red, raw|فلفل حلو|Sweet pepper|119|حبة|1 pepper
mushrooms|v|Mushrooms, white, raw|فطر|Mushrooms|70|كوب|1 cup
onion|v|Onions, raw|بصل|Onion|110|حبة|1 onion
eggplant|v|Eggplant, cooked, boiled, drained, without salt|باذنجان|Eggplant, cooked|99|كوب|1 cup
okra|v|Okra, cooked, boiled, drained, without salt|بامية|Okra, cooked|80|نصف كوب|1/2 cup
cauliflower|v|Cauliflower, cooked, boiled, drained, without salt|قرنبيط|Cauliflower, cooked|124|كوب|1 cup
olive-oil|f|Oil, olive, salad or cooking|زيت زيتون|Olive oil|14|ملعقة|1 tbsp
peanut-butter|f|Peanut butter, smooth style, without salt|زبدة فول سوداني|Peanut butter|32|ملعقتان|2 tbsp
almonds|f|Nuts, almonds|لوز|Almonds|28|حفنة|1 handful
walnuts|f|Nuts, walnuts, english|جوز|Walnuts|28|حفنة|1 handful
cashews|f|Nuts, cashew nuts, dry roasted, without salt added|كاجو|Cashews|28|حفنة|1 handful
tahini|f|Seeds, sesame butter, tahini, from roasted and toasted kernels (most common type)|طحينة|Tahini|15|ملعقة|1 tbsp
avocado|f|Avocados, raw, all commercial varieties|أفوكادو|Avocado|100|نصف حبة|1/2 avocado
chocolate|f|Chocolate, dark, 70-85% cacao solids|شوكولاتة داكنة|Dark chocolate|28|4 مربعات|4 squares
""".strip().splitlines()


def main():
    folder = Path(sys.argv[1])
    rows = [f.split("|") for f in FOODS]
    ids = {}
    for r in csv.DictReader(open(folder / "food.csv", encoding="utf-8")):
        ids[r["description"].strip().lower()] = r["fdc_id"]
    want = {ids.get(r[2].lower()) for r in rows}
    vals = {}
    for r in csv.DictReader(open(folder / "food_nutrient.csv", encoding="utf-8")):
        k = NUTRIENTS.get(r["nutrient_id"])
        if k and r["fdc_id"] in want:
            vals.setdefault(r["fdc_id"], {})[k] = round(float(r["amount"]), 1)
    out, missing = [], []
    for fid, cat, desc, ar, en, g, sar, sen in rows:
        fdc = ids.get(desc.lower())
        v = vals.get(fdc, {})
        if not fdc or not all(k in v for k in ("kcal", "p", "c", "f")):
            missing.append(fid)
            continue
        out.append({"id": fid, "cat": cat, "ar": ar, "en": en, "g": int(g), "sar": sar, "sen": sen,
                    "v": [v["kcal"], v["p"], v["c"], v["f"], v.get("fib", 0)], "url": f"https://fdc.nal.usda.gov/food-details/{fdc}/nutrients"})
    kept = [f for f in json.loads(LIVE.read_text(encoding="utf-8")).get("foods", []) if f.get("src") != "USDA"]
    OUT.write_text(json.dumps({"about": "In 100 g: kcal, protein, carbohydrate, fat, fibre. USDA FoodData Central, SR Legacy, April 2018.",
                               "source": "https://fdc.nal.usda.gov/", "foods": out + kept}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(len(out), "foods,", OUT.stat().st_size // 1024, "KB, missing:", missing or "none")


main()
