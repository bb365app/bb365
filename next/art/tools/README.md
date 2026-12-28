# Tool pictures (Tools page)

Our own drawings; no generated pictures and no photographs.

1. `drawings.js`: the eleven drawings as vectors, with the hand-written words in Arabic and English.
2. `masks.js`: splits each drawing into its parts (Playwright). It needs a local page to open and a `fonts/local.css` that loads
   "Playpen Sans Arabic" (npm `@fontsource/playpen-sans-arabic`, SIL Open Font License).
3. `paint.py`: paints every part with a dry brush, an unsteady hand and chalk lines (numpy, opencv, pillow). Example: `python paint.py coach:ar coach:en`.

The results go to `pictures/`. Not used in the app now: the owner chose plain icons. To bring them back, copy `pictures/` to `img/tools/`. Files are `<tool>-<ar|en>.webp` at 528x352 (WebP, quality 74).
