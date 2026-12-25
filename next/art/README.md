# The painted athletes

Every athlete in the app is our own picture, made by the scripts in this folder. No photo, no real person and no image generator is used.

1. `body.py` reads a human base body and gives it a bodybuilder's muscles. `posing.py` and `poses.py` cut the muscles deeper, close the fists, add hair, beard and trunks, and move the body into stage poses. `props.py` builds the plates, barbell, dumbbells, cup and wheelchair.
2. `rast.c` is a small renderer. It lights the body from many directions with real shadows.
3. `poster.py` paints the lit body with a few flat tones. The brush follows the muscles, so the edges look like bristles.
4. `art.py` holds the list of pictures. `python art.py open win` writes `out/open.png` and `out/win.png`; `python art.py film 0 1` writes the frames of the opening movement. The trunks sit at the waist on the back; for the front picture of Men's Physique run `HIGH=0 python art.py physique`.

The base body comes from MakeHuman and is in the public domain (CC0 1.0). It is taken from the npm package `ara3d-data` 1.4.0:

    mkdir -p ../mesh && cd ../mesh && npm pack ara3d-data@1.4.0 && tar xzf ara3d-data-1.4.0.tgz
    cd ../art && gcc -O3 -ffast-math -shared -fPIC -o rast.so rast.c -lm
    pip install numpy scipy opencv-python-headless

One division, one colour, one pose. The colours are the ones on competition weight plates:

| Division | Colour | Plate | Pose |
|---|---|---|---|
| Open | red `#e5232b` | 25 kg | front double biceps |
| 212 | blue `#1a4fe0` | 20 kg | back double biceps |
| Classic Physique | yellow `#ffbe0b` | 15 kg | vacuum |
| Men's Physique | green `#12a150` | 10 kg | board shorts, hand on hip |
| Wheelchair | white `#efe7d8` | 5 kg | seated double biceps |

The posing coach also uses `blat` (back lat spread), `tri` (side triceps), `abs` (abdominals and thighs) and `phyb` (Men's Physique, back pose).
