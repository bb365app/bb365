# Paints every part of a drawing with a dry brush, an unsteady hand and chalk lines. Nothing is generated: it only works on our own vectors.
# python paint.py <work folder from masks.js> <output folder> coach:ar coach:en ...
# Each picture gets three slightly different paintings, played like a hand-drawn cartoon for about two seconds, then it rests. <name>-still.webp is for people who turn motion off.
import sys, json, zlib, numpy as np, cv2
from PIL import Image
H,W=896,1344; GR=(27,22,12); SW=(140,99,22)
BG={'posing':('rays',144,90,15,.2),'coach':('rays',262,104,15,.0),'form':('slash',-9),'nutrition':('swirl',146,120),'food':('table',6),'studies':('slash',7),'facts':('rays',154,120,17,.4),'prep':('roller',-6),'progress':('slash',-29),'onerm':('floor',-9),'bodyfat':('swirl',150,122)}
hexc=lambda c: tuple(int(c[i:i+2],16) for i in (1,3,5)) if len(c)==7 else tuple(int(x*2,16) for x in c[1:4])
YY,XX=np.mgrid[0:H,0:W].astype(np.float32)
def ss(x,a,b): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def over(o,c,a): return o*(1-a[...,None])+c*a[...,None]
def seed(*k): return np.random.default_rng(zlib.crc32('|'.join(map(str,k)).encode()))
def slow(r,c,o=2):
    n=np.zeros((H,W),np.float32)
    for k in range(o): n+=cv2.resize(r.normal(0,1,(c*2**k//2+3,c*2**k*3//4+3)).astype(np.float32),(W,H),interpolation=cv2.INTER_CUBIC)*.55**k
    return np.clip(n/2.2,-1,1)
def tooth(r):
    a=cv2.GaussianBlur(r.normal(0,1,(H,W)).astype(np.float32),(0,0),1.5); b=cv2.GaussianBlur(r.normal(0,1,(H,W)).astype(np.float32),(0,0),4); a=a/a.std()+.7*b/b.std(); return np.clip(a/5+.5,0,1)
def norm(n): return np.clip((n-n.mean())/n.std()/4.6+.5,0,1)
def hair(r,ang,ln=170,wd=1.6): # brush hairs in one direction
    L=ln//2; k=np.zeros((L*2+1,)*2,np.float32); a=np.radians(ang); q=lambda t:(int(L+t*L*np.cos(a)),int(L+t*L*np.sin(a))); cv2.line(k,q(-1),q(1),1,1,cv2.LINE_AA)
    n=cv2.filter2D(cv2.GaussianBlur(r.normal(0,1,(H//2,W//2)).astype(np.float32),(0,0),wd),-1,k/k.sum(),borderType=cv2.BORDER_REFLECT); return cv2.resize(norm(n),(W,H),interpolation=cv2.INTER_CUBIC)
def polar(r,cx,cy,around): # brush hairs that follow circles or rays
    rad=np.hypot(XX-cx,YY-cy); th=(np.arctan2(YY-cy,XX-cx)/(2*np.pi)+.5); n=r.normal(0,1,(512,512)).astype(np.float32); n=cv2.GaussianBlur(np.concatenate([n]*3,1),(0,0),sigmaX=(26 if around else 1.1),sigmaY=(1.1 if around else 26),borderType=cv2.BORDER_REFLECT)[:,512:1024]
    n=cv2.remap(norm(n),(th*512).astype(np.float32),np.clip(rad/950*511,0,511).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP); return n,rad,th
def strokes(r,ang,ys,hw,x0,x1,hr): # broad straight strokes with dry ends
    a=np.radians(ang); u=(XX-W/2)*np.cos(a)+(YY-H/2)*np.sin(a); v=-(XX-W/2)*np.sin(a)+(YY-H/2)*np.cos(a); m=np.zeros((H,W),np.float32)
    for y in ys:
        y+=r.normal(0,9); w=hw+r.normal(0,5); b=v-y+13*np.sin(u/190+r.uniform(0,6)); e=ss(w-np.abs(b)+(hr-.5)*30,0,9)*ss(u-x0-r.normal(0,55)+(hr-.5)*230,0,60)*ss(x1+r.normal(0,60)-u+(hr-.5)*300,0,90); m=np.maximum(m,e)
    return m*(.58+.42*ss(hr,.22,.5))
def ground(id,r):
    o=np.ones((H,W,3),np.float32)*np.array(GR,np.float32); b=BG[id]; k=b[0]; o*=(.86+.30*hair(r,-6,220,3))[...,None]
    if k=='slash': hr=hair(r,b[1],260,2.2); m=strokes(r,b[1],np.linspace(-255,255,5),66,-430,430,hr)
    elif k=='roller': hr=hair(r,b[1]+90,240,2.4); m=strokes(r,b[1]+90,np.linspace(-430,300,5),88,-330,330,hr)
    elif k=='table': hr=hair(r,1,280,2.4); m=np.maximum(strokes(r,1,[300,392],64,-900,900,hr),strokes(r,-7,[-190,-70,50],62,-300,360,hr)*.62)
    elif k=='floor': hr=hair(r,b[1],280,2.2); m=np.maximum(strokes(r,b[1],[250,340],56,-520,540,hr),strokes(r,b[1],[-250,-140,-30,80],58,-330,420,hr)*.7)
    elif k=='swirl': cx,cy=b[1]*4,b[2]*4; hr,rad,th=polar(r,cx,cy,True); wob=14*np.sin(th*2*np.pi*3+1); m=ss(500-rad+wob+(hr-.5)*150,0,46)*(.55+.45*ss(hr,.25,.52))*(.72+.28*ss(np.abs(np.sin(rad/62+th*6.28)),.06,.3))
    else:
        cx,cy=b[1]*4,b[2]*4; hr,rad,th=polar(r,cx,cy,False); n=b[3]; x=th*n+b[4]+.05*np.sin(rad/90); f=np.abs(x-np.round(x)); w=.25+.03*np.sin(np.round(x)*2.4); m=ss((w-f)*rad*2*np.pi/n+(hr-.5)*34,0,10)*ss(rad,60,150)*ss(900-rad+(hr-.5)*420+90*np.sin(np.round(x)*1.7),0,160)*(.58+.42*ss(hr,.22,.5))
    o=over(o,np.array(SW,np.float32)*(.78+.44*hr)[...,None],np.clip(m,0,1)*.93)
    for _ in range(11): # a few drops of paint
        x,y,q=r.uniform(40,W-40),r.uniform(40,H-40),r.uniform(3,11)*r.uniform(.6,1.2); d=np.hypot((XX-x)*r.uniform(.8,1.2),YY-y); o=over(o,np.array((242,180,48),np.float32),ss(q-d,0,2.5)*.85)
    return o
def painting(work,id,lang,base,frame):
    fix=seed(id,'fix'); mv=seed(id,frame); meta=json.load(open(f'{work}/meta.json'))[f'{id}_{lang}']; o=base.copy(); big=seed(id,'hand'); dx=slow(big,26)*9+slow(mv,34)*3.4; dy=slow(big,26)*9+slow(mv,34)*3.4; gr=tooth(mv); hs={}
    ang0=BG[id][1] if BG[id][0] in('slash','floor') else -11
    for n,q in enumerate(meta):
        sl=fix.normal(0,1.5,2); an=round((ang0+fix.normal(0,14))/7); c=np.array(hexc(q['c']),np.float32)
        if n==0: continue
        text=q['tag']=='text'; line=q['t']=='s'; m=np.asarray(Image.open(f"{work}/{id}_{lang+'_' if text else ''}{n}.png").split()[-1]).astype(np.float32)/255; area=m.sum(); small=area<9000; k=.5 if small or text else 1.0
        m=cv2.remap(m,(XX+dx*k+sl[0]).astype(np.float32),(YY+dy*k+sl[1]).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); s=cv2.GaussianBlur(m,(0,0),2.0)
        if an not in hs: hs[an]=hair(seed(id,an),an*7)
        t=hs[an]
        if text or line: al=ss(s+(gr-.5)*.52,.40,.55)*(1-.42*ss(gr,.68,.82))
        else:
            al=ss(s+(gr-.5)*(.34 if not small else .2)+(t-.5)*.22,.42,.55); dd=cv2.distanceTransform((s>.5).astype(np.uint8),cv2.DIST_L2,5); al*=1-(0 if small else .72)*ss(t,.70,.84)*(1-ss(dd,6,60))
        if text: o=over(o,np.array((18,14,7),np.float32),np.clip(ss(cv2.GaussianBlur(m,(0,0),7),.05,.32)*.62,0,1)) if q['c'].upper()!='#120E07' else o
        o=over(o,c*(.91+.18*t)[...,None],np.clip(al,0,1))
        if not line and not text and area>30000 and q['c'].upper() in('#F2B430','#FFF4D4','#FFDC7E'):
            b=(s>.5).astype(np.uint8); ds=cv2.distanceTransform(b,cv2.DIST_L2,5)-cv2.distanceTransform(1-b,cv2.DIST_L2,5); ln=ss(4.8+2.4*slow(mv,30)-np.abs(ds+7+5*slow(mv,16,1)),0,2.4)*ss(slow(mv,20,1),-.42,-.12)*ss(gr,.28,.46)
            o=over(o,np.array((255,244,212) if q['c'].upper()!='#FFF4D4' else (150,98,14),np.float32),ln*.92)
    return np.clip(o+((gr-.5)*11)[...,None],0,255).astype(np.uint8)
if __name__=='__main__':
    work,out=sys.argv[1:3]
    for a in sys.argv[3:]:
        id,l=a.split(':'); base=ground(id,seed(id,'ground')); fr=[Image.fromarray(painting(work,id,l,base,f)).resize((528,352),Image.LANCZOS) for f in range(3)]
        fr[0].save(f'{out}/{id}-{l}.webp','WEBP',save_all=True,append_images=fr[1:],duration=150,loop=5,quality=66,method=5); fr[-1].save(f'{out}/{id}-{l}-still.webp','WEBP',quality=74,method=6)
