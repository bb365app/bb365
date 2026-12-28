"""python setfilm.py <part> <of>  -> out/set/<key>.png     python setfilm.py join  -> set.webm + set.mp4
A painted set of six curls for the form check: four clean reps, then two tired ones (a swing, a drifting elbow, a dropped weight)."""
import sys, os, math, time, subprocess; import numpy as np, cv2; from art import *
W, H, S0, C, YAW, FPS = 540, 720, 37, (-1.1, .72), 74, 15; OUT = 'out/set'; os.makedirs(OUT, exist_ok=True)
def pose(a, th, sway=0., drift=0.):
    H_ = a.hands; r = math.radians(th); d = math.radians(drift)
    return {**spine(-4-sway), **headp(6+sway*.6, 0), **arms([.2, -.97*math.cos(d), .06+.97*math.sin(d)], [-.03, -math.cos(r), math.sin(r)], [-.03, -math.cos(r), math.sin(r)+.02], clav=0, ltw=-80), **both(**LEG(.14, .04, -.06, .08)), **H_()}
LOW, TOP = 10, 146
def script():
    """the whole film as (key, theta, sway, drift): three clean reps, one that starts to slip, two tired ones"""
    L = []; q = lambda th: int(round(th/5.)*5); e = lambda t: (1-math.cos(math.pi*t))/2
    add = lambda th, sw=0, dr=0: L.append((f'{q(th)}_{int(round(sw/2.)*2)}_{int(round(dr/4.)*4)}', q(th), int(round(sw/2.)*2), int(round(dr/4.)*4)))
    for _ in range(8): add(LOW)
    for n, (up, down, sway, drift, top) in enumerate([(14, 27, 0, 4, 145), (13, 25, 0, 4, 145), (13, 22, 0, 4, 145), (13, 17, 2, 12, 145), (14, 12, 10, 24, 145), (16, 8, 16, 32, 140)]):
        for i in range(1, up+1): t = i/up; add(LOW+(top-LOW)*e(t), sway*math.sin(math.pi*min(1, t*1.15)), drift*e(t))
        add(top, 0, drift)
        for i in range(1, down+1): t = i/down; add(top-(top-LOW)*e(t), 0, drift*(1-e(t)))
        for _ in range(4 if n < 5 else 10): add(LOW)
    return L
if __name__ == '__main__':
    F = script(); K = sorted({f[0]: f[1:] for f in F}.items())
    if sys.argv[1] == 'count': print(len(F), 'frames', len(K), 'paintings', len(F)/FPS, 's'); sys.exit()
    if sys.argv[1] == 'join':
        import imageio_ffmpeg; ff = imageio_ffmpeg.get_ffmpeg_exe(); yy, xx = np.mgrid[0:H, 0:W]; g_ = np.clip(1-np.hypot((xx-W/2)/(W*.75), (yy-H*.42)/(H*.62)), 0, 1)[..., None]**1.2; bg = (np.array([11, 10, 10.])*(1-g_)+np.array([18, 46, 62.])*g_).astype(np.float32); fl = np.clip((yy-(H-70))/6, 0, 1)[..., None]; bg = bg*(1-fl)+np.array([9, 13, 16.])*fl; os.makedirs(OUT+'/j', exist_ok=True)
        cache = {}
        for i, f in enumerate(F):
            if f[0] not in cache: im = cv2.imread(f'{OUT}/{f[0]}.png', cv2.IMREAD_UNCHANGED).astype(np.float32); al = im[..., 3:]/255; cache[f[0]] = (im[..., :3]*al+bg*(1-al)).astype(np.uint8)
            cv2.imwrite(f'{OUT}/j/{i:03d}.png', cache[f[0]])
        src = ['-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', f'{OUT}/j/%03d.png', '-an', '-pix_fmt', 'yuv420p']
        subprocess.check_call([ff, *src, '-c:v', 'libx264', '-profile:v', 'main', '-preset', 'veryslow', '-crf', '27', '-g', '30', '-movflags', '+faststart', 'out/set.mp4']); subprocess.check_call([ff, *src, '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '38', '-g', '30', '-row-mt', '1', '-speed', '2', 'out/set.webm']); print({x: os.path.getsize('out/'+x)//1024 for x in ('set.mp4', 'set.webm')}); sys.exit()
    import real; k, n = int(sys.argv[1]), int(sys.argv[2]); t0 = time.time(); a = real.man(); P = POSES(a)
    for i, (key, (th, sw, dr)) in enumerate(K):
        if i % n != k or os.path.exists(f'{OUT}/{key}.png'): continue
        cv2.imwrite(f'{OUT}/{key}.png', real.real(a, P, 'set', 1, (pose(a, th, sw, dr), 'iron', YAW, None, 'db', (W, H), S0, C))); print(key, round(time.time()-t0, 1), flush=True)
        if len(sys.argv) > 3: break
