"""Simple solid props: discs, tubes, boxes (own geometry). Every prop is (verts, tris, material)."""
import numpy as np
from body import rot,normals
def tube(a,b,r,k=28,r2=None):
    a,b=np.asarray(a,float),np.asarray(b,float); d=(b-a)/np.linalg.norm(b-a); u=np.cross(d,[0,1,0] if abs(d[1])<.9 else [1,0,0]); u/=np.linalg.norm(u); w=np.cross(d,u); th=np.linspace(0,2*np.pi,k,endpoint=False); c=np.cos(th)[:,None]*u+np.sin(th)[:,None]*w; r2=r if r2 is None else r2
    return lathe(a,d,u,w,[(0,0),(0,r),(np.linalg.norm(b-a),r2),(np.linalg.norm(b-a),0)],k)
def lathe(o,d,u,w,prof,k=48):
    th=np.linspace(0,2*np.pi,k,endpoint=False); c=np.cos(th)[:,None]*u+np.sin(th)[:,None]*w; V=[];T=[]
    P=[]
    for i,(h,r) in enumerate(prof[:-1]):   # split rings so that edges stay hard
        h2,r2=prof[i+1]; n=len(V)*k; V+= [o+d*h+c*r, o+d*h2+c*r2]
        for j in range(k): a,b,e,f=n+j,n+(j+1)%k,n+k+j,n+k+(j+1)%k; T+=[[a,b,f],[a,f,e]]
    return np.concatenate(V),np.array(T,np.int32)
def frame(d):
    d=np.asarray(d,float); d/=np.linalg.norm(d); u=np.cross(d,[0,1,0] if abs(d[1])<.9 else [1,0,0]); u/=np.linalg.norm(u); return d,u,np.cross(d,u)
def plate(c,d,r=2.3,t=.42,hole=.26,k=72):
    d,u,w=frame(d); c=np.asarray(c,float)-d*t/2; R=r
    return lathe(c,d,u,w,[(.0,hole),(0,.34*R),(.12*t,.36*R),(.3*t,.42*R),(.3*t,.74*R),(0,.8*R),(0,.96*R),(.12*t,R),(.88*t,R),(t,.96*R),(t,.8*R),(.7*t,.74*R),(.7*t,.42*R),(.88*t,.36*R),(t,.34*R),(t,hole),(0,hole)],k)
def ring(c,d,R,r,k=72,m=14):
    d,u,w=frame(d); th=np.linspace(0,2*np.pi,m+1); return lathe(np.asarray(c,float),d,u,w,[(r*np.sin(a),R+r*np.cos(a)) for a in th],k)
def box(c,s,R=None):
    c=np.asarray(c,float); s=np.asarray(s,float)/2; V=[];T=[]
    for ax in range(3):
        for sg in(-1,1):
            n=len(V); a,b=(ax+1)%3,(ax+2)%3
            for x,y in((-1,-1),(1,-1),(1,1),(-1,1)): p=np.zeros(3); p[ax]=sg*s[ax]; p[a]=x*s[a]; p[b]=y*s[b]; V.append(p)
            T+=[[n,n+1,n+2],[n,n+2,n+3]] if sg>0 else [[n,n+2,n+1],[n,n+3,n+2]]
    V=np.array(V); V=V if R is None else V@R.T; return V+c,np.array(T,np.int32)
def join(parts):
    V=[];T=[];M=[];n=0
    for (v,t),m in parts: V.append(v);T.append(t+n);M.append(np.full(len(v),m));n+=len(v)
    return np.concatenate(V),np.concatenate(T),np.concatenate(M)
def wheelchair(seat_y,z0):
    p=[]
    for s in(-1,1):
        x=s*2.75; c=[x,seat_y-1.1,z0-.35]; p+= [(ring(c,[1,0,0],3.05,.17),5),(ring([x+s*.32,c[1],c[2]],[1,0,0],2.65,.08),6),(tube([x-.22,c[1],c[2]],[x+.22,c[1],c[2]],.34),6)]
        for k in range(12): a=np.pi*2*k/12; p.append((tube(c,[x,c[1]+np.cos(a)*2.95,c[2]+np.sin(a)*2.95],.035,8),6))
        cc=[s*2.0,seat_y-3.35,z0+3.6]; p+= [(ring(cc,[1,0,0],.62,.17,40),5),(tube([s*2.0,seat_y-.3,z0+1.8],[s*2.0,seat_y-3.0,z0+3.3],.11),6),(tube([s*2.1,seat_y-.2,z0-1.4],[s*2.1,seat_y+3.0,z0-1.7],.12),6),(tube([s*2.1,seat_y-.2,z0-1.4],[s*2.05,seat_y-.25,z0+2.0],.13),6)]
    p+= [(box([0,seat_y-.18,z0+.35],[4.1,.3,3.4]),5),(box([0,seat_y+1.4,z0-1.62],[4.1,2.6,.25]),5),(box([0,seat_y-4.05,z0+4.15],[3.6,.14,1.3]),6)]
    return p

def barbell(a,b,plates,bar=.16,ext=3.0,r=1.):
    """a,b: grip points; plates: list of (radius, thickness, material) from the inside out"""
    a,b=np.asarray(a,float),np.asarray(b,float); d=(b-a)/np.linalg.norm(b-a); L=[(tube(a-d*(ext+1.9),b+d*(ext+1.9),bar,18),6)]
    for o,sg in((a,-1),(b,1)):
        x=ext; L+=[(tube(o+d*sg*(x-.35),o+d*sg*(x-.1),.32,20),6)]
        for R,t,m in plates: L.append((plate(o+d*sg*(x+t/2),d*sg,R*r,t),m)); x+=t+.05
        L.append((tube(o+d*sg*(x),o+d*sg*(x+.3),.3,18),6))
    return L
def cup(c,s=1.):
    """a trophy cup standing on c"""
    c=np.asarray(c,float); d,u,w=np.array([0,1.,0]),np.array([1.,0,0]),np.array([0,0,1.]); f=lambda P:lathe(c,d,u,w,[(h*s,r*s) for h,r in P][::-1],56)
    L=[(f([(0,0),(0,.95),(.34,.95),(.42,.8),(.5,.34),(.9,.2),(1.25,.3),(1.6,.82),(2.3,1.16),(3.1,1.24),(3.22,1.32),(3.34,1.32),(3.34,1.14),(2.4,.98),(1.7,.6),(1.6,0)]),7)]
    for sg in(-1,1):
        th=np.linspace(-1.2,1.35,16); pts=[c+s*np.array([sg*(1.12+.78*np.cos(t)),2.35+.8*np.sin(t),0]) for t in th]
        for p,q in zip(pts[:-1],pts[1:]): L.append((tube(p,q,.13*s,12),7))
    return L
def dumbbell(c,d,r=1.):
    c=np.asarray(c,float); d=np.asarray(d,float)/np.linalg.norm(d); L=[(tube(c-d*1.0*r,c+d*1.0*r,.15*r,16),6)]
    for sg in(-1,1): L+=[(plate(c+d*sg*.85*r,d*sg,.82*r,.34),5),(plate(c+d*sg*1.2*r,d*sg,.66*r,.3),5)]
    return L
