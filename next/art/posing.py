"""Bodybuilding poses on the muscular body: limbs are aimed by direction, fists closed, flexed muscles bulge."""
from body import *
def unit(v): v=np.asarray(v,float); return v/np.linalg.norm(v)
def minrot(a,b):
    a,b=unit(a),unit(b); v=np.cross(a,b); c=a@b
    if c<-.9999: o=np.cross(a,[1,0,0]); o=o if np.linalg.norm(o)>.1 else np.cross(a,[0,1,0]); return rot(o,180)
    K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return np.eye(3)+K+K@K/(1+c)
def mir(v): return [-v[0],v[1],v[2]]
class Athlete(Body):
    def __init__(s,mix=None,cut=(.28,.5,.55),arms=.8):
        super().__init__(mix or MIX); v=s.v; bone=lambda n:s.names.index(n); W=np.asarray(s.W.todense())
        fine=np.array([any(k in n for k in('finger','metacarpal','toe','eye','oculi','oris','jaw','levator','temporalis','risorius','orbicularis','special','tongue','head','wrist','foot')) for n in s.names]); g=1-np.clip(W[:,fine].sum(1),0,1)
        g=s.smooth(g,6)
        # biceps and triceps swell, then every muscle is cut deeper (differences to smoothed copies are amplified)
        for sd in 'LR':
            a,e=s.head[bone('upperarm01.'+sd)],s.head[bone('lowerarm01.'+sd)]; ax=unit(e-a); L=np.linalg.norm(e-a); r=v-a; t=(r@ax)/L; ra=r-np.outer(r@ax,ax); rr=np.linalg.norm(ra,axis=1); on=(W[:,[bone('upperarm01.'+sd),bone('upperarm02.'+sd)]].sum(1)>.5)
            fr=unit(np.array([0,0,1])-ax*ax[2]); c=(ra@fr)/np.maximum(rr,1e-6)
            f=on*(.34*np.exp(-((t-.62)/.17)**2)*np.clip(c,0,1)**1.3+.2*np.exp(-((t-.5)/.22)**2)*np.clip(-c,0,1)**1.2)*arms; v=v+(ra/np.maximum(rr,1e-6)[:,None])*f[:,None]
        t=tris(s.q); d0=np.zeros(len(v))
        for n,k in zip((28,10,3),cut): sm=s.smooth(v,n); N=normals(sm,t); d0+=k*np.clip(((v-sm)*N).sum(1),-.35,.35)
        v=v+(g*d0)[:,None]*normals(s.smooth(v,2),t)
        s.v=v; s.g=g; s.Wd=W
        s.dir=np.array([unit(t-h) if np.linalg.norm(t-h)>1e-6 else [0,1,0] for h,t in zip(s.head,s.tail)])
        for sd in 'LR':
            for a,b in(('upperarm01','lowerarm01'),('lowerarm01','wrist'),('upperleg01','lowerleg01'),('lowerleg01','foot')):
                i,j=bone(f'{a}.{sd}'),bone(f'{b}.{sd}'); d=unit(s.head[j]-s.head[i]); s.dir[i]=d; s.dir[bone(f'{a[:-1]}2.{sd}')]=d
    def pose(s,spec,mush=10):
        n=len(s.names); G=[None]*n; P=[None]*n
        def go(i):
            if G[i] is None:
                p=s.parent[i]; Gp,Pp=(np.eye(3),None) if p<0 else (go(p),None); k=spec.get(s.names[i],{})
                if 'dir' in k: R=rot(k['dir'],k.get('twist',0))@minrot(s.dir[i],k['dir'])
                else:
                    R=np.eye(3)
                    for ax,d in k.get('rot',[]): R=rot(ax,d)@R
                    R=Gp@R
                G[i]=R; P[i]=s.head[i]+np.array(k.get('move',[0,0,0])) if p<0 else P[p]+G[p]@(s.head[i]-s.head[p])+np.array(k.get('move',[0,0,0]))
            return G[i]
        for i in range(n): go(i)
        s.G,s.P=G,P; B=np.zeros((n,4,4)); 
        for i in range(n): B[i,:3,:3]=G[i]; B[i,:3,3]=P[i]-G[i]@s.head[i]; B[i,3,3]=1
        X=(s.W@B.reshape(n,16)).reshape(-1,4,4); v=np.einsum('nij,nj->ni',X[:,:3,:3],s.v)+X[:,:3,3]
        if mush:
            t=tris(s.q)
            if not hasattr(s,'nb'): L=s.L.tocsr(); s.nb=np.array([L.indices[L.indptr[i]] if L.indptr[i+1]>L.indptr[i] else i for i in range(len(s.v))])
            def fr(sm): N=normals(sm,t); e=sm[s.nb]-sm; T=e-(e*N).sum(1,keepdims=True)*N; T/=np.maximum(np.linalg.norm(T,axis=1,keepdims=True),1e-9); return np.stack([T,np.cross(N,T),N],1)
            r=s.smooth(s.v,mush); d=np.einsum('nij,nj->ni',fr(r),s.v-r); q=s.smooth(v,mush); m=q+np.einsum('nji,nj->ni',fr(q),d); v=v+s.g[:,None]*(m-v)
        return v
    def fist(s,sd,flex=(62,95,70),thumb=(35,45,40)):
        o={}; i=lambda n:s.names.index(f'{n}.{sd}'); k=unit(s.head[i('finger5-1')]-s.head[i('finger2-1')]); f=s.dir[i('finger3-1')]; dn=np.cross(k,f); sg=1 if dn@s.palm(sd)>0 else -1
        for a in range(2,6):
            for b in range(1,4): o[f'finger{a}-{b}.{sd}']=dict(rot=[(k,sg*flex[b-1])])
        tk=unit(np.cross(s.dir[i('finger1-2')],s.palm(sd))); 
        for b in range(1,4): o[f'finger1-{b}.{sd}']=dict(rot=[(f,0),(tk,thumb[b-1])])
        return o
    def palm(s,sd):
        i=lambda n:s.names.index(f'{n}.{sd}'); k=s.head[i('finger5-1')]-s.head[i('finger2-1')]; f=s.head[i('finger3-1')]-s.head[i('wrist')]; n=unit(np.cross(k,f)); return n if n[1]<0 else -n
def both(**k):
    o={}
    for n,v in k.items():
        n=n.replace('_','-') if n.startswith('finger') else n
        o[n+'.L']=v; w=dict(v)
        if 'dir' in w: w['dir']=mir(w['dir']); w['twist']=-w.get('twist',0)
        if 'rot' in w: w['rot']=[(mir(a),-d) for a,d in w['rot']]
        if 'move' in w: w['move']=mir(w['move'])
        o[n+'.R']=w
    return o
def shade(v,q,sub=1,res=1000,key=([.55,.85,.75],14),keyw=1.,fill=.33,rim=([-.8,.35,-.75],.5),extra=None):
    for _ in range(sub): v,q=subdivide(v,q)
    t=tris(q); n=normals(v,t); L=dict(key=light(v,n,t,cone(*key,20),np.ones(20)/20,res),sky=light(v,n,t,sphere(72),np.ones(72)/72*4,res)); 
    L['rim']=light(v,n,t,cone(rim[0],12,10),np.ones(10)/10,res); return v,q,t,n,L
def shot(v,t,at,w,h,s,cx=0,cy=0,R=None):
    p=v if R is None else v@R.T; sv=np.stack([w/2+(p[:,0]-cx)*s,h/2-(p[:,1]-cy)*s,p[:,2]],1); z,tr,ba=raster(sv,t,w,h); m=tr>=0; f=t[tr[m]]; b=ba[m]; Wt=np.stack([1-b.sum(1),b[:,0],b[:,1]],1); out={}
    for k,a in at.items(): im=np.zeros((h,w)+a.shape[1:],np.float32); im[m]=np.einsum('nk...,nk->n...',a[f],Wt); out[k]=im
    return m,z,out
