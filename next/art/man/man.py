"""The man of the first screen: the app's own gold picture (src/img/ev1_gold.jpg), cut out by hand and turned black and white.

  man_d.webp  for a dark ground     man_l.webp  for a bright one     man_g.webp  for gold

Needs numpy, opencv-python-headless and Pillow:  python3 next/art/man/man.py
"""
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent

# 1. the outline, point by point in the pixels of the picture
im=cv2.imread(str(HERE.parents[2] / "src/img/ev1_gold.jpg")); h,w=im.shape[:2]; K=2.4; W,H=int(w*K),int(h*K)
L=[(0,80),(8,68),(12,60),(20,55),(30,50),(40,46),(50,45.5),(65,46),(80,48),(95,51),(110,55),(122,58),(125,64),(128,78),(131,98),(129,105),(124,110),(123,120),(118,127),(110,132),(103,131),(98,127),(92,129),(82,126),(72,122),(62,117),(57,110),(50,105.5),(46,104),(42,112),(37,125),(32,140),(28,152),(25,160),(27,170),(29,180),(30,195),(29,210),(28,220),(27,227),(30,229),(40,230),(48,224),(58,219.5),(72,218),(85,218.5),(96,222),(106,230),(113,237),(119,242),(128,239),(140,232),(152,226),(165,222),(180,220.5),(195,221),(210,223),(225,227),(240,235),(250,242),(260,250),(267,253),(278,246.5),(290,243),(305,239),(315,236),(324,231),(326,224),(325,213),(324,200),(321.5,187),(318.5,180),(316,170),(314,160),(310,155),(308,146),(307,135),(306,120),(305,108),(305,100),(309,98),(311.5,98),(311,90),(309,78),(307,65),(306,55),(306.5,42),(308.5,30),(312,20),(318,8),(326,-2)]
R=[(444,-2),(450,11),(461,21),(466,32),(471,45),(470.5,58),(469.5,70),(468,85),(467,99),(471,101),(475,106),(475,115),(474,125),(473,135),(470,145),(466,150),(462,154),(454,157),(453,166),(453,180),(453.5,200),(453,212),(456,222),(463,232),(475,238.5),(490,245),(505,251.5),(512,253.5),(520,246.5),(530,238.5),(542,233.5),(555,231),(570,229.5),(580,229.5),(592,231.5),(605,234.5),(620,240.5),(632,247.5),(645,254),(655,248),(663,240.5),(672,236.7),(685,235.3),(697,236.3),(706,239.5),(713,246),(719,253),(728,250.5),(735,250),(734,240),(732,225),(731.5,208),(733,195),(736,185),(735,176),(732.5,165),(729.5,152),(726,141),(717,131),(707,118),(700,117.5),(692,121),(685,127),(682,133),(676,139),(668,139),(662,142),(655,139),(650,140),(646,146),(640,146.5),(634.5,143),(632.5,136),(634,130),(628,126),(622.5,120),(621.5,113),(624.5,102),(627.5,92),(630,80),(634,74),(642,71.5),(655,69.5),(670,67),(690,66.5),(705,66.5),(716,68.5),(726,73.5),(738,81.5),(743,87.5),(750,98),(758,112),(768,124.5),(782,140)]
B=[(782,374),(772,380),(760,387),(745,394),(730,400.5),(712,406.5),(695,410.5),(680,412.5),(665,411.5),(650,407.5),(638,403),(630,399),(625,398.5),(624,405),(623.5,415),(621.5,430),(617.5,440),(612,451.5),(606,460.5),(599.5,469.5),(592,477.5),(584,484.5),(577,491.5),(573,499),(566,511),(557,523),(548,534),(538,545),(527,556),(518,568),(510,581),(503,594),(501.5,602),(504,615),(505,630),(505,645),(503.5,660),(502,672),(236,672),(234.5,645),(233.5,620),(232.5,590),(231.5,565),(222,549),(212.5,537),(203,522.5),(193.5,506.5),(186.5,492.5),(181.5,480.5),(175.5,469.5),(167.5,457.5),(160.5,446.5),(154.5,431.5),(150.5,418),(148.5,405),(148,396),(140,394),(130,396.5),(115,400.5),(100,402.5),(80,402),(60,399),(40,393),(20,385),(-2,371)]
P=np.array(L+R+B,np.float64)*K; SS=4
m=np.zeros((H*SS,W*SS),np.uint8); cv2.fillPoly(m,[np.rint(P*SS).astype(np.int32)],255,cv2.LINE_AA); a=cv2.GaussianBlur(m,(0,0),SS*2.4); a=np.where(a>140,255,0).astype(np.uint8); A=cv2.resize(a,(W,H),interpolation=cv2.INTER_AREA).astype(np.float32)/255; A=cv2.GaussianBlur(A,(0,0),.9)
g=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY).astype(np.float32)/255
big=cv2.resize(g,(W,H),interpolation=cv2.INTER_CUBIC); den=cv2.bilateralFilter(big,7,.06,3); 
sh=den+(den-cv2.GaussianBlur(den,(0,0),1.6))*.7; sh=np.clip(sh,0,1);

# 2. the picture cuts the crown of the head: grow it back from the man's own hair (mirrored, bent and darkened)
g=sh; UP=int(34*K)
G=np.zeros((H+UP,W),np.float32); G[UP:]=g; M=np.zeros((H+UP,W),np.float32); M[UP:]=A
# crown: an ellipse through the hair line where the picture ends
x0,x1=323.5*K,445.5*K; cx=(x0+x1)/2; yy,xx=np.mgrid[0:H+UP,0:W].astype(np.float32)
cy=UP+40*K; a=77.5*K; b=63*K; ell=((xx-cx)/a)**2+((yy-cy)/b)**2
rng=np.random.default_rng(5); wob=cv2.GaussianBlur(rng.normal(0,1,(H+UP,W)).astype(np.float32),(0,0),5); wob/=wob.std()
cap=np.clip((1.0+wob*.012-ell)/.035,0,1)*(yy<UP+1)
# texture: the rows just under the cut, mirrored and squeezed towards the crown
t=np.clip((UP-yy)/UP,0,1); sy=UP+16+(UP-yy)*1.05+6*np.sin(xx/19.); sx=cx+(xx-cx)*(1+.10*t); tex=cv2.remap(G,sx.astype(np.float32),sy.astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
tex=tex*(1-.35*t)
blend=np.clip((UP+16-yy)/10.,0,1); G=np.where(yy<UP+16,G*(1-blend)+tex*blend,G); M=np.maximum(M,cv2.GaussianBlur(cap.astype(np.float32),(0,0),1.1))
# soften the seam
s=cv2.GaussianBlur(G,(0,0),1.2); band=np.exp(-((yy-UP-9)/7.)**2); G=G*(1-band*.6)+s*band*.6

# 3. tones, grain, files
A=M; g=G; H,W=g.shape; rng=np.random.default_rng(3)
def tone(g,gam,lo,hi): return np.clip((np.clip(g,0,1)**gam-lo)/(hi-lo),0,1)
def grain(t,s): n=cv2.GaussianBlur(rng.normal(0,1,t.shape).astype(np.float32),(0,0),1.1); n/=n.std(); return np.clip(t+n*s*(.35+.65*np.sin(np.pi*np.clip(t,0,1))),0,1)
def save(name,t,a,w,q=86):
    h=int(H*w/W); T=cv2.resize(t,(w,h),interpolation=cv2.INTER_AREA); a2=cv2.resize(a,(w,h),interpolation=cv2.INTER_AREA); v=(T*255).astype(np.uint8)
    if v.ndim==2: v=np.repeat(v[...,None],3,2)
    Image.fromarray(np.dstack([v,(a2*255).astype(np.uint8)])).save(HERE / name,quality=q,method=6)
dark=grain(tone(g,.66,.13,.97),.022); save("man_d.webp",dark,A,1290)
# on a bright ground: a little less black in the shadows, light wraps round the edge
wrap=np.clip(cv2.GaussianBlur(1-A,(0,0),16),0,1); li=tone(g,.56,.10,.98)*.96+.035; li=np.clip(li+wrap*.16*(1-li),0,1); save("man_l.webp",grain(li,.018),A,1290)
gold=np.stack([li+wrap*.10,li+wrap*.05,li-wrap*.10],2); save("man_g.webp",np.clip(np.stack([grain(gold[...,k],.012) for k in range(3)],2),0,1),A,1290)
