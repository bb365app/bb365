"""python setjoints.py -> out/set.json : the joints of every frame of the painted set, taken from the skeleton itself (0..1 of the picture)"""
import sys, json; sys.argv = ['x', 'count']; src = open('setfilm.py').read().split("if __name__")[0]; exec(src)
MAP = {11: 'upperarm01.L', 13: 'lowerarm01.L', 15: 'wrist.L', 23: 'upperleg01.L', 25: 'lowerleg01.L', 27: 'foot.L', 12: 'upperarm01.R', 14: 'lowerarm01.R', 16: 'wrist.R', 24: 'upperleg01.R', 26: 'lowerleg01.R', 28: 'foot.R'}
a = Man(high=.85, cut=(.3, .6, .75)); P = POSES(a); R = view(YAW); F = script(); J = {}
for key, th, sw, dr in {f[0]: f for f in F}.values():
    a.pose(pose(a, th, sw, dr), 0); q = a.P @ R.T; J[key] = [[round(float(W/2+(q[a.names.index(n)][0]-C[0])*S0)/W, 4), round(float(H/2-(q[a.names.index(n)][1]-C[1])*S0)/H, 4)] for n in MAP.values()]
K = list(J); json.dump({'fps': FPS, 'w': W, 'h': H, 'k': list(MAP), 'p': [J[k] for k in K], 'f': [K.index(f[0]) for f in F]}, open('out/set.json', 'w'), separators=(',', ':')); print(len(K), 'poses', len(F), 'frames', os.path.getsize('out/set.json')//1024, 'KB')
import cv2, numpy as np; out = []
for i in (2, 22, 34, 150, 190):
    p = f'out/set/{F[i][0]}.png'
    if not os.path.exists(p): continue
    im = cv2.imread(p, cv2.IMREAD_UNCHANGED).astype(float); al = im[..., 3:]/255; im = (im[..., :3]*al+np.array([224, 79, 26.])*(1-al)).astype(np.uint8).copy()
    for n, q in zip(MAP, J[F[i][0]]): cv2.circle(im, (int(q[0]*W), int(q[1]*H)), 7, (0, 220, 255) if n % 2 == 0 else (255, 255, 255), -1)
    out.append(im[::2, ::2])
if out: cv2.imwrite('out/set_test.png', np.hstack(out))
