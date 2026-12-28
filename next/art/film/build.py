# builds a six rep set out of the 6 s clip: frames of the 96 fps version, resampled to 15 fps
import numpy as np, os, shutil, json
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
ease=lambda t:t
B0,T,B1,E=36*4,75*4,113*4,572        # bottom, top, bottom, end (top again), in 96 fps frames
fps=15
def seg(a,b,sec):
    n=max(2,round(sec*fps)); return [a+(b-a)*i/n for i in range(n)]
def hold(a,sec): return [a]*round(sec*fps)
#      kind, up, down
reps=[('A',1.2,1.7),('B',1.15,1.6),('R',1.2,1.6),('A',1.2,1.5),('B',1.3,.95),('R',1.35,.75)] # R = A played backwards, so the film never jumps
pos=hold(B0,.4); joins=[]
cur=B0
for k,u,d in reps:
    s={'A':B0,'B':B1,'R':B1}[k]
    if s!=cur: joins.append(len(pos))
    if k=='A': pos+=seg(B0,T,u)+hold(T,.13)+seg(T,B1,d); cur=B1
    elif k=='R': pos+=seg(B1,T,u)+hold(T,.13)+seg(T,B0,d); cur=B0
    else: pos+=seg(B1,E,u)+hold(E,.13)+seg(E,B1,d); cur=B1
    pos+=hold(cur,.27)
pos+=hold(cur,.4)
im={}
def load(i): return np.asarray(Image.open(f'fi/{i+1:04d}.jpg').convert('RGB'),dtype=np.float32)
need=sorted({min(572,int(round(p))) for p in pos}); 
with ThreadPoolExecutor(4) as ex: im=dict(zip(need,ex.map(load,need)))
fr=[im[min(572,int(round(p)))] for p in pos]
# soft joins between the two bottoms
for j in joins:
    a=im[B1] if B1 in im else load(B1); K=4
    for q in range(K): w=(q+1)/(K+1); fr[j-K+q]=a*(1-w)+im[B0]*w
shutil.rmtree('set',ignore_errors=True); os.mkdir('set')
def save(t):
    i,f=t
    # move the man to the right, away from the number panels: the empty wall on his left is stretched, the far right cut
    S=88; L=100; w=f.shape[1]; q=np.linspace(0,L,L+S,endpoint=False); a=q.astype(int); u=(q-a)[None,:,None]
    f=np.concatenate([f[:,a]*(1-u)+f[:,a+1]*u, f[:,L:w-S]],1)
    x=Image.fromarray(f.clip(0,255).astype(np.uint8)).resize((540,731),Image.LANCZOS); x=x.crop((0,7,540,727)); x.save(f'set/{i+1:04d}.jpg',quality=95)
with ThreadPoolExecutor(4) as ex: list(ex.map(save,enumerate(fr)))
print(len(fr),'frames',len(fr)/fps,'s; joins',joins,'bottom difference',np.abs(im[B0]-im[B1]).mean())
json.dump([min(572,p)/4 for p in pos],open('pos.json','w'))   # which clip frame each film frame shows
