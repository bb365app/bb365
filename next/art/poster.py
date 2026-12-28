"""Turns a lit figure into a poster painting: few flat tones, bristly edges that follow the muscles, ink in the cuts."""
import numpy as np,cv2
G=lambda im,s:cv2.GaussianBlur(im,(0,0),s)
def hexc(h): h=h.lstrip('#'); return np.array([int(h[i:i+2],16) for i in(4,2,0)],np.float32)  # BGR
def flow(tone,m,s1=1.6,s2=9,it=2):
    t=G(tone,s1); gx=cv2.Sobel(t,cv2.CV_32F,1,0); gy=cv2.Sobel(t,cv2.CV_32F,0,1); E,F,H=G(gx*gx,s2),G(gx*gy,s2),G(gy*gy,s2)
    th=.5*np.arctan2(2*F,E-H)+np.pi/2; return np.cos(th).astype(np.float32),np.sin(th).astype(np.float32)
def lic(noise,vx,vy,n):
    h,w=noise.shape; yy,xx=np.mgrid[0:h,0:w].astype(np.float32); acc=noise.copy(); 
    for sg in(1,-1):
        px,py=xx.copy(),yy.copy(); dx,dy=vx*sg,vy*sg
        for k in range(n):
            px+=dx; py+=dy; acc+=cv2.remap(noise,px,py,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
            if k%3==2:
                nx=cv2.remap(vx,px,py,cv2.INTER_NEAREST,borderMode=cv2.BORDER_REFLECT); ny=cv2.remap(vy,px,py,cv2.INTER_NEAREST,borderMode=cv2.BORDER_REFLECT); s=np.sign(nx*dx+ny*dy); s[s==0]=1; dx,dy=nx*s,ny*s
    acc/=2*n+1; return (acc-acc.mean())/acc.std()
def grain(h,w,rng,s): g=G(rng.normal(size=(h,w)).astype(np.float32),s); return g/g.std()
def paint(o,m,pal,levels,seed=1,bristle=.045,stroke=26,ink=.55,edge=1.,scale=1.):
    """o: dict key, sky, rim, val (material 0 skin,1 trunks), pal: tones dark->light (BGR floats) ; returns BGRA float 0..255"""
    rng=np.random.default_rng(seed); h,w=m.shape; mf=m.astype(np.float32); s=scale
    tone=o['tone'].copy(); tone[~m]=0; W=G(mf,2*s)+1e-4; ab=G(tone*mf,2.2*s)/W; ab=cv2.bilateralFilter(ab.astype(np.float32),0,.09,7*s)
    vx,vy=flow(np.where(m,ab,.35),m,1.6*s,10*s); n1=lic(rng.normal(size=(h,w)).astype(np.float32),vx,vy,int(stroke*s)); n1=G(n1,.7*s); n1/=n1.std(); n2=grain(h,w,rng,28*s); n3=lic(grain(h,w,rng,3*s),vx,vy,int(stroke*1.6*s))
    t=ab+bristle*n1*.8+bristle*.7*n3+.02*n2
    out=np.zeros((h,w,3),np.float32)+pal[0]; 
    for lv,c in zip(levels,pal[1:]):
        a=np.clip((t-lv)/.018+.5,0,1)[...,None]; out=out*(1-a)+c*a
    # brush body: each bristle carries a little more or less paint
    out*=(1+.028*n1+.03*n3+.018*n2)[...,None]
    if ink>0:
        ao=o['ao']; v=G(ao*mf,1.2*s)/(G(mf,1.2*s)+1e-4)-G(ao*mf,9*s)/(G(mf,9*s)+1e-4); a=np.clip((-v-.05+.022*n1)/.035,0,1)*ink; a=G(a.astype(np.float32),.6*s)[...,None]; out=out*(1-a)+pal[0]*a
    # dry edge: the silhouette breaks up along the stroke
    d=cv2.distanceTransform(m.astype(np.uint8),cv2.DIST_L2,5); al=np.clip((d-1.2*s-edge*s*(1.4+1.5*n1+1.1*n3))/(1.6*s)+.5,0,1); al=np.where(d>9*s,1,al)*mf
    return np.dstack([np.clip(out,0,255),G(al.astype(np.float32),.6*s)*255])
def ground(h,w,c,rng,s=1.,ang=0.12,amt=.03):
    """a flat field laid with a wide brush"""
    n=rng.normal(size=(h,w)).astype(np.float32); k=int(90*s)|1; ker=np.zeros((k,k),np.float32); cv2.line(ker,(0,int(k/2-ang*k/2)),(k-1,int(k/2+ang*k/2)),1,1); f=cv2.filter2D(n,-1,ker/ker.sum()); f/=f.std(); g=grain(h,w,rng,60*s)
    return np.zeros((h,w,3),np.float32)+c*(1+amt*f+amt*.7*g)[...,None]
def over(bg,fg,x=0,y=0):
    H,W=bg.shape[:2]; h,w=fg.shape[:2]; X0,Y0=max(x,0),max(y,0); X1,Y1=min(x+w,W),min(y+h,H); f=fg[Y0-y:Y1-y,X0-x:X1-x]; a=f[...,3:]/255; bg[Y0:Y1,X0:X1]=bg[Y0:Y1,X0:X1]*(1-a)+f[...,:3]*a; return bg
