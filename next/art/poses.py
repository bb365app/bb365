from posing import *
from scipy.optimize import minimize
from scipy.spatial.transform import Rotation as Ro
def ss(x,a,b): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
class Man(Athlete):
    high=0. # how much higher the trunks sit on the back
    def __init__(s,high=0.,**k):
        s.high=high; super().__init__(**k); r=s.v.copy(); x,y,z=np.abs(r[:,0]),r[:,1],r[:,2]; W=s.Wd; head=W[:,[s.names.index(n) for n in s.names if n in('head','jaw') or any(c in n for c in('special','oris','levator','risorius','temporalis','orbicularis','oculi','tongue','eye'))]].sum(1)
        s.r=r; mid=ss(z,.1,.7); tr=np.minimum(1.62+.1*x-.12*mid+s.high*ss(-z,-.1,.5)-y,y-(.36+.74*np.maximum(x-.12,0)-(1-mid)*.28*x)); tr=np.where((x<2.3)&(y>-.5)&(y<2.6),tr,-1); s.trunks=tr
        hl=np.interp(z,[-.6,-.2,.25,.55,.8,1.05,1.35,1.75],[7.75,7.8,8.0,8.42,8.72,8.98,9.08,9.12]); hair=np.where((head>.5)|(y>8.8),y-hl,-1); hair=np.where((x>.72)&(y<8.72),-1,hair); s.hair=hair
        up=7.98+.42*ss(x,.34,.66); lo=7.44+.12*ss(z,1.0,.5); bd=np.minimum(up-y,y-lo); lips=np.maximum(np.abs(y-7.82)/.115,x/.3); bd=np.where(lips<1,-.1,bd); s.beard=np.where((head>.4)&(z>.45)&(x<.74),bd,-1)
        N=normals(s.smooth(s.v,3),tris(s.q)); s.v=s.v+N*(.10*ss(hair,0,.22)+.035*ss(s.beard,0,.1))[:,None]
        s.F=s.fold('L')
    def fold(s,sd):
        """closed fist with the thumb across the fingers (solved), mirrored for the other hand"""
        f=s.fist(sd,(72,98,62),(0,0,0)); s.pose(f,0); i=lambda n:s.names.index(f'{n}.{sd}'); nrm=s.palm(sd)
        a=(s.P[i('finger2-2')]+s.P[i('finger2-3')])/2; b=(s.P[i('finger3-2')]+s.P[i('finger3-3')])/2; goal=b*.75+a*.25; kn=(s.P[i('finger2-1')]+s.P[i('finger3-1')])/2; out=unit(goal-kn); goal=goal+out*.0+unit(s.P[i('finger2-2')]-s.P[i('finger2-1')])*.12
        def cfg(p): return {f'finger1-{k+1}.{sd}':dict(rot=[(p[3*k:3*k+3]/max(np.linalg.norm(p[3*k:3*k+3]),1e-9),np.degrees(np.linalg.norm(p[3*k:3*k+3])))]) for k in range(3)}
        def tip(p): s.pose({**f,**cfg(p)},0); j=i('finger1-3'); return s.P[j]+s.G[j]@(s.tail[j]-s.head[j]),s.P[j]
        s_pose=s.pose
        def fast(spec,mush=0):
            n=len(s.names); 
            return s_pose(spec,mush)
        lite=s.Wd.shape
        W0,v0=s.W,s.v; s.W=s.W[:1]; s.v=s.v[:1]
        c=lambda p:np.sum((tip(p)[0]-goal)**2)*8+.12*np.sum(p**2); r=minimize(c,np.ones(9)*.05,method='Powell',options=dict(maxiter=4)); f.update(cfg(r.x)); s.W,s.v=W0,v0; return f
    def hands(s,l=1.,r=1.):
        o={}
        for sd,k in(('L',l),('R',r)):
            for n,v in s.F.items():
                w=[(a,d*k) for a,d in v['rot']]; 
                if sd=='R': w=[(mir(a),-d) for a,d in w]; n=n[:-1]+'R'
                o[n]=dict(rot=w)
        return o
    def fields(s): return np.stack([s.trunks,s.hair,s.beard,s.r[:,1],np.abs(s.r[:,0])],1)
LEG=lambda x=.2,z=.1,lz=-.08,lx=.1:dict(upperleg01=dict(dir=[x,-.97,z]),upperleg02=dict(dir=[x,-.97,z]),lowerleg01=dict(dir=[lx,-.99,lz]),lowerleg02=dict(dir=[lx,-.99,lz]))
def arm(sd,up,lo,wr=None,tw=0,ltw=0,clav=0,sh=0,fwd=0):
    m=(lambda v:v) if sd=='L' else mir; g=1 if sd=='L' else -1; o={}
    o['clavicle.'+sd]=dict(rot=[([0,0,1],clav*g),([0,1,0],-fwd*g)]); o['shoulder01.'+sd]=dict(rot=[([0,0,1],sh*g)])
    for b in('upperarm01','upperarm02'): o[f'{b}.{sd}']=dict(dir=unit(m(up)),twist=tw*g)
    o['lowerarm01.'+sd]=dict(dir=unit(m(lo)),twist=(tw+ltw*.4)*g); o['lowerarm02.'+sd]=dict(dir=unit(m(lo)),twist=(tw+ltw)*g); o['wrist.'+sd]=dict(dir=unit(m(wr or lo)),twist=(tw+ltw)*g); return o
def arms(*a,**k): return {**arm('L',*a,**k),**arm('R',*a,**k)}
def legs(sd,up,lo,ft=None):
    m=(lambda v:v) if sd=='L' else mir; o={}
    for b in('upperleg01','upperleg02'): o[f'{b}.{sd}']=dict(dir=unit(m(up)))
    for b in('lowerleg01','lowerleg02'): o[f'{b}.{sd}']=dict(dir=unit(m(lo)))
    if ft: o['foot.'+sd]=dict(dir=unit(m(ft)))
    return o
def spine(lean=0,twist=0,bend=0,crunch=0):
    return {b:dict(rot=[([1,0,0],lean*k+crunch*c),([0,1,0],twist*k),([0,0,1],bend*k)]) for b,k,c in(('spine04',.2,.4),('spine03',.3,.4),('spine02',.25,.2),('spine01',.25,0))}
def headp(pitch=0,yaw=0,roll=0): return {'neck02':dict(rot=[([1,0,0],pitch*.4),([0,1,0],yaw*.4),([0,0,1],roll*.4)]),'head':dict(rot=[([1,0,0],pitch*.6),([0,1,0],yaw*.6),([0,0,1],roll*.6)])}
def POSES(a):
    st=both(**LEG()); H=a.hands
    return {
     'relax':{**spine(-3),**headp(2),**arms([.62,-.78,.05],[.42,-.88,.22]),**st,**H(.35,.35)},
     'dbl':{**spine(-9),**headp(4,24),**arms([.96,.22,.08],[-.55,.82,.16],[-.86,.45,.24],clav=12,sh=8,ltw=-25),**st,**H()},
     'lat':{**spine(-8),**headp(8,0),**arms([.86,-.5,.02],[-.62,-.62,.48],[-.75,-.4,.52],clav=6,sh=4,fwd=14),**st,**H()},
     'most':{**spine(8,0,0,26),**headp(-2,10),**arms([.72,-.62,.36],[-.6,-.42,.68],[-.75,-.2,.62],clav=16,sh=8,fwd=24,ltw=30),**legs('L',[.28,-.93,.25],[.06,-.98,-.16]),**legs('R',[.16,-.97,.05],[.1,-.98,-.16]),**H()},
     'back':{**spine(-12),**headp(0,-30),**arms([.95,.24,-.02],[-.5,.85,.08],[-.8,.55,.15],clav=10,sh=8,ltw=-20),**legs('L',[.18,-.97,.05],[.1,-.98,-.12]),**legs('R',[.24,-.95,-.2],[.05,-.88,-.48]),**H()},
     'vac':{**spine(-13),**headp(-8,0),**arms([.8,.6,-.06],[-.86,.3,-.42],[-.9,.05,-.42],clav=18,sh=12),**legs('L',[.12,-.98,.14],[.05,-.99,-.06]),**legs('R',[.24,-.95,.02],[.12,-.98,-.14]),**H(.5,.5)},
     'side':{**spine(-8,0),**headp(4,-42),**arm('L',[-.005,-.91,-.088],[-.955,.092,.644],[-.676,.079,.153],clav=8,fwd=10,ltw=20),**arm('R',[.42,-.88,-.1],[-.86,-.06,.55],[-.95,.05,.3],clav=4,fwd=22,ltw=40),**legs('L',[.06,-.95,.3],[.04,-.93,-.34],[0,-.75,.65]),**legs('R',[.12,-.99,0],[.05,-.99,-.1]),**H()},
     'phy':{**spine(-6,-14),**headp(4,20),**arm('L',[.66,-.74,-.16],[-.6,-.55,.5],[-.8,-.2,.4],clav=6),**arm('R',[.5,-.86,.06],[.3,-.93,.2],clav=2),**legs('L',[.1,-.98,.12],[.08,-.99,-.05]),**legs('R',[.24,-.96,.1],[.12,-.98,-.1]),**H(.55,.3)},
     'win':{**spine(-14),**headp(-16,0),**arms([.62,.78,.06],[.22,.97,.08],[.15,.98,.05],clav=24,sh=16),**st,**H()},
     'blat':{**spine(-9),**headp(4,-26),**arms([.9,-.42,-.04],[-.66,-.6,.45],[-.75,-.35,.55],clav=8,sh=5,fwd=16),**legs('L',[.18,-.97,.05],[.1,-.98,-.12]),**legs('R',[.24,-.95,-.2],[.05,-.88,-.48]),**H()},
     'tri':{**spine(-7,-8),**headp(2,-46),**arm('R',[.24,-.95,-.14],[.08,-.99,.02],[.06,-.99,-.04],clav=2,fwd=-6,ltw=-30),**arm('L',[.42,-.78,-.5],[-.8,-.36,-.48],[-.9,-.2,-.35],clav=6,fwd=-14,ltw=10),**legs('L',[.06,-.95,.3],[.04,-.93,-.34],[0,-.75,.65]),**legs('R',[.12,-.99,0],[.05,-.99,-.1]),**H(.75,.9)},
     'abs':{**spine(2,0,0,15),**headp(6,0),**arms([.76,.62,.16],[-.92,.12,-.36],[-.92,-.12,-.36],clav=16,sh=11),**legs('L',[.2,-.92,.34],[.06,-.99,.06]),**legs('R',[.2,-.97,-.04],[.1,-.98,-.12]),**H(.5,.5)},
     'sit':{**spine(-6),**headp(2,20),**arms([.96,.22,.08],[-.55,.82,.16],[-.86,.45,.24],clav=12,sh=8,ltw=-25),**legs('L',[.16,-.12,.98],[.04,-.97,.2]),**legs('R',[.16,-.12,.98],[.04,-.97,.2]),**H()},
    }
