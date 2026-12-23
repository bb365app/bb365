# paints each part with a dry brush, a slightly unsteady hand and chalk lines. Everything is drawn from our own vectors.
import sys, json, os, zlib, numpy as np, cv2
from PIL import Image
H,W=896,1344; Z=4; ID={'coach':-14,'form':-9,'nutrition':6,'food':-7,'studies':8,'facts':-11,'prep':-6,'progress':-20,'onerm':-12,'bodyfat':9}
G=(27,22,12); K='#3A2C10'; SW=(128,90,20)
hexc=lambda c: tuple(int(c[i:i+2],16) for i in (1,3,5)) if len(c)==7 else tuple(int(x*2,16) for x in c[1:4])
class Hand:
    def __init__(s,id): s.r=np.random.default_rng(zlib.crc32(id.encode())); s.dx=s.sm(26)*9; s.dy=s.sm(26)*9; s.gr=s.grain(); s.a=ID[id]
    def sm(s,c,o=2): # slow noise, -1..1
        n=np.zeros((H,W),np.float32); 
        for k in range(o): q=s.r.normal(0,1,(c*(2**k)//2+3,c*(2**k)*3//4+3)).astype(np.float32); n+=cv2.resize(q,(W,H),interpolation=cv2.INTER_CUBIC)*(.55**k)
        return np.clip(n/2.2,-1,1)
    def grain(s): # chalk board tooth
        a=cv2.GaussianBlur(s.r.normal(0,1,(H,W)).astype(np.float32),(0,0),1.5); b=cv2.GaussianBlur(s.r.normal(0,1,(H,W)).astype(np.float32),(0,0),4); a=a/a.std()+.7*b/b.std(); return np.clip(a/5+.5,0,1)
    def streak(s,ang,ln=170,wd=1.6): # brush hairs
        n=s.r.normal(0,1,(H//2,W//2)).astype(np.float32); L=ln//2; k=np.zeros((L*2+1,L*2+1),np.float32); a=np.radians(ang); cv2.line(k,(int(L-L*np.cos(a)),int(L-L*np.sin(a))),(int(L+L*np.cos(a)),int(L+L*np.sin(a))),1,1,cv2.LINE_AA)
        n=cv2.GaussianBlur(n,(0,0),wd); n=cv2.filter2D(n,-1,k/k.sum(),borderType=cv2.BORDER_WRAP); n=(n-n.mean())/n.std(); return cv2.resize(np.clip(n/4.6+.5,0,1),(W,H),interpolation=cv2.INTER_CUBIC)
    def wob(s,m,amp=1.0): # unsteady hand: everything bends together, each part also slips a little
        t=s.r.normal(0,1.5*amp,2); yy,xx=np.mgrid[0:H,0:W].astype(np.float32); return cv2.remap(m,(xx+s.dx*amp+t[0]).astype(np.float32),(yy+s.dy*amp+t[1]).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
def ss(x,a,b): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def over(o,c,a): return o*(1-a[...,None])+c*a[...,None]
def picture(id,lang):
    h=Hand(id); meta=json.load(open('mk/meta.json'))[f'{id}_{lang}']; o=np.ones((H,W,3),np.float32)*np.array(G,np.float32); bg=h.streak(h.a,220,3); o*=(.86+.30*bg)[...,None]
    # a few broad dry strokes behind the object, never a perfect circle
    a=np.radians(h.a); sw=np.zeros((H,W),np.float32); hair=h.streak(h.a,260,2.2); yy,xx=np.mgrid[0:H,0:W].astype(np.float32); u=(xx-W/2)*np.cos(a)+(yy-H/2)*np.sin(a); v=-(xx-W/2)*np.sin(a)+(yy-H/2)*np.cos(a)
    for i,y in enumerate(np.linspace(-255,255,5)):
        y+=h.r.normal(0,9); hw=66+h.r.normal(0,5); x0=-420+h.r.normal(0,55); x1=430+h.r.normal(0,60); b=v-y+14*np.sin(u/190+h.r.uniform(0,6)); e=ss(hw-np.abs(b)+(hair-.5)*30,0,9); ends=ss(u-x0+(hair-.5)*230,0,60)*ss(x1-u+(hair-.5)*300,0,90); sw=np.maximum(sw,e*ends*(.60+.40*ss(hair,.22,.5)))
    o=over(o,np.array(SW,np.float32)*(.80+.42*hair)[...,None],sw*.92)
    st={}
    for n,q in enumerate(meta):
        if n==0 or q['c'].upper()==K: continue
        f=f"mk/{id}_{lang+'_' if q['tag']=='text' else ''}{n}.png"; m=np.asarray(Image.open(f).split()[-1]).astype(np.float32)/255; area=m.sum(); text=q['tag']=='text'; line=q['t']=='s'; small=area<9000
        m=h.wob(m,.55 if small or text else 1.0); c=np.array(hexc(q['c']),np.float32); ang=h.a+(h.r.normal(0,14) if not line else 0); key=round(ang/6); 
        if key not in st: st[key]=h.streak(ang)
        t=st[key]; s=cv2.GaussianBlur(m,(0,0),2.0)
        if text or line: al=ss(s+(h.gr-.5)*.62,.40,.56)*(1-.55*ss(h.gr,.66,.80))
        else:
            al=ss(s+(h.gr-.5)*(.34 if not small else .22)+(t-.5)*.22,.42,.55); d=cv2.distanceTransform((s>.5).astype(np.uint8),cv2.DIST_L2,5); al*=1-.75*ss(t,.70,.84)*(1-ss(d,6,64))*(0 if small else 1)
        o=over(o,c*(.90+.20*t)[...,None],np.clip(al*q['o'],0,1))
        if not line and not text and area>42000 and q['c'].upper() in('#F2B430','#FFF4D4','#FFDC7E'): # one quick chalk line round the big shapes, not quite on the edge
            b=(s>.5).astype(np.uint8); dist=cv2.distanceTransform(b,cv2.DIST_L2,5)-cv2.distanceTransform(1-b,cv2.DIST_L2,5); w=h.sm(30); g=ss(h.sm(20,1),-.42,-.12); ln=ss(4.6+2.4*w-np.abs(dist+7+5*h.sm(16,1)),0,2.4)*g*ss(h.gr,.28,.46)
            o=over(o,np.array((255,244,212) if q['c'].upper()!='#FFF4D4' else (150,98,14),np.float32),ln*.92)
    o+= ((h.gr-.5)*13)[...,None]; dust=(h.r.random((H,W))>.99985).astype(np.float32); o=over(o,np.array((255,240,200),np.float32),np.clip(cv2.GaussianBlur(dust,(0,0),1.7)*9,0,.75)); return np.clip(o,0,255).astype(np.uint8)
if __name__=='__main__':
    for a in sys.argv[1:]:
        id,l=a.split(':'); Image.fromarray(picture(id,l)).resize((672,448),Image.LANCZOS).save(f'hand/{id}_{l}.png')
