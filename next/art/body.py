"""CC0 MakeHuman base body -> muscular man -> posed mesh (own code: targets, proxy fit, skeleton, skinning, delta mush, renderer)."""
import sys,os,ctypes,numpy as np,scipy.sparse as sp
H=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,H)
from pack import load
A=os.path.join(H,'../mesh/package/assets/')
TY={'Uint32Array':np.uint32,'Uint16Array':np.uint16,'Uint8Array':np.uint8,'Float32Array':np.float32,'Int16Array':np.int16,'Int32Array':np.int32,'Int8Array':np.int8}
def arrays(f):
    h,b,o=load(A+f); return h['meta'],{a['name']:np.frombuffer(b,TY[a['type']],a['length'],o+a['offset']) for a in h['arrays']}
BM,BA=arrays('base.pack'); TM,TA=arrays('targets.pack')
BASE=BA['positions'].reshape(-1,3).astype(np.float64)
def target(name):
    o,n,s=TM['targets'][name]; g=lambda k:np.cumsum(TA[k+'lo'][o:o+n].astype(np.uint16)|(TA[k+'hi'][o:o+n].astype(np.uint16)<<8),dtype=np.uint16).astype(np.int16).astype(np.float64)*s
    return np.cumsum(TA['idx'][o:o+n].astype(int)),np.stack([g('x'),g('y'),g('z')],1)
def shaped(mix):
    p=BASE.copy()
    for k,w in mix.items():
        if not w: continue
        i,d=target(k)
        p[i]+=w*d
    return p
U='macrodetails/universal-male-young-maxmuscle-'; Pm='macrodetails/proportions/male-young-maxmuscle-'
def lr(k,w): return {f'armslegs/{x}-{k}':w for x in 'lr'}
MIX={'macrodetails/caucasian-male-young':.5,'macrodetails/african-male-young':.5,U+'averageweight':.7,U+'maxweight':.3,Pm+'averageweight-idealproportions':.7,Pm+'maxweight-idealproportions':.3,
 'torso/torso-muscle-dorsi-incr':1.,'torso/torso-muscle-pectoral-incr':.9,'torso/torso-vshape-incr':.8,'torso/torso-scale-horiz-incr':.35,'neck/neck-scale-horiz-incr':.6,'stomach/stomach-tone-incr':1.,'hip/hip-scale-horiz-decr':.5,
 **lr('upperarm-shoulder-muscle-incr',1.),**lr('upperarm-muscle-incr',1.),**lr('lowerarm-muscle-incr',.9),**lr('upperleg-muscle-incr',.9),**lr('lowerleg-muscle-incr',.9)}
def faces(fv,fs=None):
    if fs is None: return fv.reshape(-1,4).astype(int)
    out=[];o=0
    for n in fs.tolist(): out.append(fv[o:o+n]);o+=n
    return out
class Body:
    def __init__(s,mix,proxy='male_muscle_13290'):
        s.base=shaped(mix); m,a=arrays(f'proxies/body_{proxy}.pack'); s.pm=m
        refs=a['refs'].reshape(-1,3).astype(int); w=a['weights'].reshape(-1,3).astype(np.float64); off=a['offsets'].reshape(-1,3).astype(np.float64)
        sc=np.array([abs(s.base[x][k]-s.base[y][k])/d if d else 1 for k,(x,y,d) in enumerate(m['scale'])]); s.off=off*sc
        s.v=(s.base[refs]*w[...,None]).sum(1)+s.off
        F=faces(a['faceVerts'],a['faceSizes']); s.q=np.array([f if len(f)==4 else [f[0],f[1],f[2],f[2]] for f in F],int)
        # bone weights through the proxy refs
        nb=len(BM['bones']); W=sp.csr_matrix((BA['wVal'].astype(float),BA['wBone'].astype(int),BA['wOff'].astype(int)),shape=(len(BASE),nb))
        R=sp.csr_matrix((np.abs(w).ravel(),(np.repeat(np.arange(len(refs)),3),refs.ravel())),shape=(len(refs),len(BASE)))
        X=(R@W); X=sp.diags(1/np.maximum(np.asarray(X.sum(1)).ravel(),1e-9))@X; s.W=X.tocsr()
        s.names=[b['name'] for b in BM['bones']]; s.parent=[s.names.index(b['parent']) if b.get('parent') else -1 for b in BM['bones']]
        J=lambda k:s.base[BM['joints'][k]].mean(0); s.head=np.array([J(b['head']) for b in BM['bones']]); s.tail=np.array([J(b['tail']) for b in BM['bones']])
        s.reg=BA['regions'][refs[:,0]]
        s.adj()
    def adj(s):
        n=len(s.v); e=np.concatenate([s.q[:,[0,1]],s.q[:,[1,2]],s.q[:,[2,3]],s.q[:,[3,0]]]); e=e[e[:,0]!=e[:,1]]
        M=sp.csr_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(n,n)); M=((M+M.T)>0).astype(float); s.L=sp.diags(1/np.maximum(np.asarray(M.sum(1)).ravel(),1))@M
    def smooth(s,p,n,k=.5):
        for _ in range(n): p=p+k*(s.L@p-p)
        return p
def rot(axis,deg):
    a=np.asarray(axis,float); a=a/np.linalg.norm(a); t=np.radians(deg); K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]]); return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
def normals(v,tri):
    n=np.cross(v[tri[:,1]]-v[tri[:,0]],v[tri[:,2]]-v[tri[:,0]]); N=np.zeros_like(v)
    for k in range(3): np.add.at(N,tri[:,k],n)
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
def tris(q): return np.concatenate([q[:,[0,1,2]],q[q[:,2]!=q[:,3]][:,[0,2,3]]]).astype(np.int32)
def pose(b,rots,mush=14):
    """rots: bone -> list of (axis,deg) in the rest frame (x: his left +, y up, z front), applied about the bone's head, inherited."""
    n=len(b.names); M=[None]*n
    def mat(i):
        if M[i] is None:
            P=np.eye(4) if b.parent[i]<0 else mat(b.parent[i]); R=np.eye(3)
            for ax,d in rots.get(b.names[i],[]): R=rot(ax,d)@R
            T=np.eye(4); T[:3,:3]=R; T[:3,3]=b.head[i]-R@b.head[i]; M[i]=P@T
        return M[i]
    B=np.array([mat(i) for i in range(n)]).reshape(n,16); X=(b.W@B).reshape(-1,4,4); v=np.einsum('nij,nj->ni',X[:,:3,:3],b.v)+X[:,:3,3]
    if mush:
        t=tris(b.q)
        def frame(p,sm):
            N=normals(sm,t); a=(b.L@sm)-sm; e=sm[b.nb]-sm; T=e-(e*N).sum(1,keepdims=True)*N; T/=np.maximum(np.linalg.norm(T,axis=1,keepdims=True),1e-9); return np.stack([T,np.cross(N,T),N],1)
        if not hasattr(b,'nb'): L=b.L.tocsr(); b.nb=np.array([L.indices[L.indptr[i]] if L.indptr[i+1]>L.indptr[i] else i for i in range(len(b.v))])
        r=b.smooth(b.v,mush); FR=frame(b.v,r); d=np.einsum('nij,nj->ni',FR,b.v-r); q=b.smooth(v,mush); FP=frame(v,q); v=q+np.einsum('nji,nj->ni',FP,d)
    return v
def subdivide(v,q):
    """one Catmull-Clark step on a quad mesh (degenerate quads kept as triangles are first split to quads)"""
    n=len(v); fc=np.where((q[:,2]==q[:,3])[:,None],(v[q[:,0]]+v[q[:,1]]+v[q[:,2]])/3,v[q].mean(1)); E={};
    ed=np.stack([q,np.roll(q,-1,1)],2).reshape(-1,2); fi=np.repeat(np.arange(len(q)),4); ok=ed[:,0]!=ed[:,1]; key=np.sort(ed,1); u,inv=np.unique(key[ok],axis=0,return_inverse=True); inv=inv.ravel()
    fs=np.zeros((len(u),3)); c=np.zeros(len(u)); np.add.at(fs,inv,fc[fi[ok]]); np.add.at(c,inv,1); mid=(v[u[:,0]]+v[u[:,1]])/2; ep=np.where((c==2)[:,None],(v[u[:,0]]+v[u[:,1]]+fs)/4,mid)
    F=np.zeros((n,3)); nf=np.zeros(n); np.add.at(F,ed[ok][:,0],fc[fi[ok]]); np.add.at(nf,ed[ok][:,0],1); Rm=np.zeros((n,3)); ne=np.zeros(n)
    for k in(0,1): np.add.at(Rm,u[:,k],mid); np.add.at(ne,u[:,k],1)
    N=np.maximum(ne,1)[:,None]; vp=(F/np.maximum(nf,1)[:,None]+2*Rm/N+(N-3)*v)/N; bd=(ne!=nf)|(nf==0); vp[bd]=v[bd]
    eid=np.full(len(ed),-1); eid[ok]=inv; eid=eid.reshape(-1,4); out=[]
    for k in range(4):
        s=ok.reshape(-1,4)[:,k]; pk=(k-1)%4; prev=np.where(eid[:,pk]>=0,eid[:,pk],eid[:,(k-2)%4]); out.append(np.stack([q[s,k],n+eid[s,k],n+len(u)+np.flatnonzero(s),n+prev[s]],1))
    return np.concatenate([vp,ep,fc]),np.concatenate(out)
lib=ctypes.CDLL(os.path.join(H,'rast.so')); fp=lambda a:a.ctypes.data_as(ctypes.c_void_p)
def raster(sv,t,w,h,ids=True):
    sv=np.ascontiguousarray(sv,np.float32); t=np.ascontiguousarray(t,np.int32); z=np.empty((h,w),np.float32); tr=np.empty((h,w),np.int32) if ids else None; ba=np.empty((h,w,2),np.float32) if ids else None
    lib.raster(fp(sv),fp(t),len(t),w,h,fp(z),fp(tr) if ids else None,fp(ba) if ids else None); return z,tr,ba
def view(yaw=0,pitch=0,roll=0): return rot([0,0,1],roll)@rot([1,0,0],pitch)@rot([0,1,0],yaw)
def light(v,n,t,dirs,wts,res=900,bias=None):
    """cosine-weighted light arriving at each vertex from many directions, with real shadows"""
    out=np.zeros(len(v)); c=v.mean(0); r=np.linalg.norm(v-c,axis=1).max()*1.02
    for d,w in zip(dirs,wts):
        d=d/np.linalg.norm(d); up=np.array([0,1,0]) if abs(d[1])<.95 else np.array([1,0,0]); x=np.cross(up,d); x/=np.linalg.norm(x); y=np.cross(d,x); p=(v-c)@np.stack([x,y,d],1); s=np.stack([(p[:,0]/r+1)*res/2,(p[:,1]/r+1)*res/2,p[:,2]],1).astype(np.float32)
        z,_,_=raster(s,t,res,res,False); o=np.empty(len(v),np.float32); s=np.ascontiguousarray(s); lib.visible(fp(s),len(v),fp(z),res,res,ctypes.c_float(bias or r*.006),fp(o)); out+=w*o*np.maximum(n@d,0)
    return out
def cone(d,deg,k,seed=0):
    g=np.random.default_rng(seed); d=np.asarray(d,float)/np.linalg.norm(d); u=g.normal(size=(k,3)); u-=np.outer(u@d,d); u/=np.linalg.norm(u,axis=1,keepdims=True); a=np.radians(deg)*np.sqrt(g.random(k)); return np.cos(a)[:,None]*d+np.sin(a)[:,None]*u
def sphere(k):
    i=np.arange(k)+.5; ph=np.arccos(1-2*i/k); th=np.pi*(1+5**.5)*i; return np.stack([np.cos(th)*np.sin(ph),np.cos(ph),np.sin(th)*np.sin(ph)],1)
