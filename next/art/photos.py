"""python photos.py <folder of generated png> <out folder>
Trims the generated posing pictures (one per pose, transparent), evens their brightness to the side chest one, saves webp for the app."""
import sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as N
S, D = sys.argv[1:3]
def load(n):
    a = np.array(Image.open(f"{S}/{n}.png").convert("RGBA")).astype(np.float32)
    l, k = N.label(a[..., 3] > 6)                       # drop loose specks, keep the man (and his props)
    z = N.sum_labels(np.ones_like(l), l, np.arange(k + 1)); a[..., 3][(z < 4000)[l]] = 0
    y, x = np.where(a[..., 3] > 24); return a[y.min():y.max() + 1, x.min():x.max() + 1]
def skin(a):
    v = a[..., :3].max(2) / 255; m = (a[..., 3] > 250) & (a[..., 0] > a[..., 2] * 1.5) & (v > .15); return np.median(v[m])
ref = skin(load("side"))
for n in "open side lat abs blat d212 tri most classic cross physique phyb wheelchair curl squat".split():
    a = load(n); g = float(np.clip(np.log(ref) / np.log(skin(a)), .78, 1.1))
    a[..., :3] = 255 * (a[..., :3] / 255) ** g
    im = Image.fromarray(a.round().clip(0, 255).astype(np.uint8)); h = 1000 if n == "squat" else 1300
    im = im.resize((round(im.width * h / im.height), h), Image.LANCZOS); f = f"{D}/{n}.webp"
    im.save(f, quality=84, method=6, alpha_quality=92); print(n, im.size, f"gamma {g:.2f}", os.path.getsize(f) // 1024, "KB")
