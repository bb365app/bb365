# The posing figures

The posing pictures in the app (`../img/<pose>.webp`) were made with an image generator (Seedream 5.5 through Higgsfield, one picture per pose, owner's approval, Dec 28, 2026) from our own 3D poses below as pose guides. The man is invented, not a real person. `python photos.py <folder of png> ../img` trims them, evens their brightness and saves them. 

The example film of the form check (`../img/set.mp4`, `set.webm`, `set.json`) starts from the curl picture. `film/clip.mp4` is one 6 second clip made by a video generator (Grok Imagine Video 1.5 Lite through Higgsfield, owner's approval, Dec 28, 2026). `film/build.py` turns it into a six rep set by playing the reps forwards and backwards at different speeds, `film/joints.mjs` reads the joints of every clip frame with the app's own reader, seven framings each (the median drops the moments when a dumbbell hides the hand), and `film/pack.py` writes `set.json`. Work in an empty folder:

    ffmpeg -i clip.mp4 -vf "minterpolate=fps=96:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1,scale=612:828" -q:v 2 fi/%04d.jpg   # about 3 minutes
    ffmpeg -i clip.mp4 -vf scale=480:-2 -q:v 3 fs/%04d.jpg
    python build.py && node joints.mjs fs multi.json && python pack.py   # needs a built preview, for the reader
    ffmpeg -framerate 15 -i set/%04d.jpg -c:v libx264 -profile:v main -level 3.1 -pix_fmt yuv420p -crf 24 -g 15 -movflags +faststart set.mp4
    ffmpeg -framerate 15 -i set/%04d.jpg -c:v libvpx-vp9 -crf 33 -b:v 0 -g 15 set.webm

The scripts below made the earlier painted pictures and film.

1. `body.py` reads a human base body and gives it a bodybuilder's muscles. `posing.py` and `poses.py` cut the muscles deeper, close the fists, add hair, beard and trunks, and move the body into stage poses. `props.py` builds the plates, barbell, dumbbells, cup and wheelchair.
2. `rast.c` is a small renderer. It lights the body from many directions with real shadows.
3. `poster.py` paints the lit body with a few flat tones. The brush follows the muscles, so the edges look like bristles.
4. `art.py` holds the list of pictures. `python art.py open win` writes `out/open.png` and `out/win.png`; `python art.py film 0 1` writes the frames of the opening movement. The trunks sit at the waist on the back; for the front picture of Men's Physique run `HIGH=0 python art.py physique`.
5. `real.py` (the pose guides for the generated pictures) shows the same poses as a natural body: real skin, soft stage light, muscle cuts, veins, hair and eyes. `K=2 python real.py open side` writes `out/*.png`, then `python save.py ../img` trims and saves them. Run at most three at a time (memory).

The base body comes from MakeHuman and is in the public domain (CC0 1.0). So are the skin, brow and eye pictures. They are taken from the npm package `ara3d-data` 1.4.0:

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
