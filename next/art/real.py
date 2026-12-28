"""python real.py <job> ... -> out/<job>.png : the same poses as a natural body: real skin, soft stage light, hair, eyes and trunks.
Skin, hair and eye pictures come with the CC0 MakeHuman body. No photo of a real athlete and no image generator."""
import sys,time,os,cv2; from art import *; import scipy.sparse as sp
from concurrent.futures import ThreadPoolExecutor
T_='../mesh/package/assets/textures/'; G=lambda im,s:cv2.GaussianBlur(im,(0,0),s)
def tex(n):
    from PIL import Image; return np.asarray(Image.open(T_+n).convert('RGBA'),np.float32)/255
lin=lambda c:np.power(np.clip(c,0,1),2.2)
def sub_uv(q,c):
    ok=np.stack([q[:,k]!=q[:,(k+1)%4] for k in range(4)],1); m=np.where((q[:,2]==q[:,3])[:,None],(c[:,0]+c[:,1]+c[:,2])/3,c.mean(1)); out=[]
    for k in range(4): s=ok[:,k]; pv=np.where((q[s,k]==q[s,(k-1)%4])[:,None],c[s,(k-2)%4],c[s,(k-1)%4]); out.append(np.stack([c[s,k],(c[s,k]+c[s,(k+1)%4])/2,m[s],(c[s,k]+pv)/2],1))
    return np.concatenate(out)
def tri_uv(q,c): return np.concatenate([c[:,[0,1,2]],c[q[:,2]!=q[:,3]][:,[0,2,3]]])
def corners(a):
    uv=a['uvs'].reshape(-1,2).astype(np.float64); n=a['faceSizes']; fu=faces(a['faceUVs'],n); u=np.array([f if len(f)==4 else [f[0],f[1],f[2],f[2]] for f in fu],int); c=uv[u].copy(); c[...,1]=1-c[...,1]; return c
class Part:
    """hair, brows, lashes and eyes, fitted on the base body and carried by its bones"""
    def __init__(s,a,name):
        m,A_=arrays(f'proxies/{name}.pack'); refs=A_['refs'].reshape(-1,3).astype(int); w=A_['weights'].reshape(-1,3).astype(np.float64); off=A_['offsets'].reshape(-1,3).astype(np.float64); sc=np.array([abs(a.base[x][k]-a.base[y][k])/d if d else 1 for k,(x,y,d) in enumerate(m['scale'])]); s.v=(a.base[refs]*w[...,None]).sum(1)+off*sc
        s.q=np.array([f if len(f)==4 else [f[0],f[1],f[2],f[2]] for f in faces(A_['faceVerts'],A_['faceSizes'])],int); s.c=corners(A_); s.h=a.names.index('head')
    def at(s,a): return (s.v-a.head[s.h])@a.G[s.h].T+a.P[s.h]
def visv(v,n,t,dirs,res):
    """share of a light each vertex sees (shadow only, no cosine)"""
    c=v.mean(0); r=np.linalg.norm(v-c,axis=1).max()*1.02
    def one(d):
        d=d/np.linalg.norm(d); up=np.array([0,1,0]) if abs(d[1])<.95 else np.array([1,0,0]); x=np.cross(up,d); x/=np.linalg.norm(x); y=np.cross(d,x); p=(v+n*.012-c)@np.stack([x,y,d],1); s=np.ascontiguousarray(np.stack([(p[:,0]/r+1)*res/2,(p[:,1]/r+1)*res/2,p[:,2]],1).astype(np.float32)); z,_,_=raster(s,t,res,res,False); o=np.empty(len(v),np.float32); lib.visible(fp(s),len(v),fp(z),res,res,ctypes.c_float(r*.004),fp(o)); return o
    return [one(d) for d in dirs]
def noise(p,seed,k=5):
    g=np.random.default_rng(seed); o=np.zeros(len(p))
    for _ in range(k*6): d=g.normal(size=3); o+=np.sin(p@d*g.uniform(.6,1.6)+g.uniform(0,6.28))
    return o/np.sqrt(k*3)
def relief(a,p,wt):
    """veins on the arms, calves and shoulders: thin ridges that wander along the limb (rest coordinates)"""
    n=lambda *k:sum(wt[:,i] for i,x in enumerate(a.names) if any(x.startswith(y) for y in k)); arm_=np.clip(n('lowerarm')*1.+n('upperarm')*.55+n('shoulder','clavicle')*.12+n('lowerleg')*.55+n('upperleg')*.28,0,1)
    q=p*np.array([1.,1.,1.]); w=np.stack([noise(q*1.5,s) for s in(1,2,3)],1)*.10; q=q+w; r1=np.abs(noise(q*np.array([1.5,.75,1.5]),4)); r2=np.abs(noise(q*np.array([2.2,1.0,2.2]),9)); gate=ss(noise(p*.9,12),-.2,.7); return arm_*(np.exp(-(r1/.055)**2)*.8+np.exp(-(r2/.045)**2)*.45*gate)
def man():
    """a real man's proportions: big, but nothing blown up"""
    m={**MIX,'torso/torso-muscle-dorsi-incr':.4,'torso/torso-vshape-incr':.7,'torso/torso-scale-horiz-incr':.12,'torso/torso-muscle-pectoral-incr':.75,'neck/neck-scale-horiz-incr':.45,**lr('upperarm-shoulder-muscle-incr',.6),**lr('upperarm-muscle-incr',.55),**lr('lowerarm-muscle-incr',.6),**lr('upperleg-muscle-incr',.6),**lr('lowerleg-muscle-incr',.8),U+'averageweight':1.,U+'maxweight':0.,Pm+'averageweight-idealproportions':1.,Pm+'maxweight-idealproportions':0.}
    return Man(high=float(os.environ.get('HIGH','.85')),mix=m,cut=(.32,.62,.8),arms=.38)
_b=os.environ.get('BROW','eyebrow012'); BR=('eyebrows_'+_b,'eyebrows_'+_b+'.png')
FIB=float(os.environ.get('FIB','1'))
SKIN=dict(tone=np.array([.50,.255,.125]))
def fibres(a,X,wl):
    """what a dry competition body shows: bundles of muscle fibre running from origin to insertion. X: rest coordinates per pixel, wl: limb weights (arm, forearm, thigh, calf). Height in body units."""
    ax,y,z=np.abs(X[:,0]),X[:,1],X[:,2]; Q=np.stack([ax,y,z],1); H=np.zeros(len(X)); D=np.zeros(len(X)); i=a.names.index
    def grain_(phi,along,f,seed):
        w=noise(np.stack([phi*1.2,along*.9,z*.5],1),seed)*.10; u=(phi+w*.6)*f; n1=noise(np.stack([u,along*.35,0*u],1),seed+1,4); n2=noise(np.stack([u*2.3,along*.6,0*u],1),seed+2,4); return -np.abs(n1)*.75+n2*.3
    def limb(b0,b1,f,seed,tw=0.):
        o,e=a.head[i(b0)],a.head[i(b1)]; d=unit(e-o); L=np.linalg.norm(e-o); p=Q-o; t=p@d/L; f0=unit(np.array([0,0,1.])-d*d[2]); s0=np.cross(d,f0); th=np.arctan2(p@s0,p@f0)+tw*t; g=np.minimum(ss(t,-.05,.12),1-ss(t,.84,1.0)); return grain_(th,t*3,f,seed),g,th,t
    def cut(d,wd): return -np.exp(-(d/wd)**2)
    n,g,th,t=limb('upperarm01.L','lowerarm01.L',7,21); m=wl[:,0]*g; H+=.55*m*n; D+=m*(.8*cut(np.abs(th)-1.55,.10)*ss(t,.25,.4)+.7*cut(t-.40-.10*np.cos(th*2),.035)*(np.abs(th)<2.4))
    n,g,th,t=limb('lowerarm01.L','wrist.L',8,31,.7); m=wl[:,1]*g; H+=.6*m*n; D+=m*.55*(cut(th-.5-.5*t,.09)+cut(th+1.2-.5*t,.09)+cut(th-2.2,.09))*(1-ss(t,.6,.8))
    n,g,th,t=limb('upperleg01.L','lowerleg01.L',9,41,.35); m=wl[:,2]*g; H+=.6*m*(.55+.45*ss(z,-.3,.4))*n; k=ss(t,.22,.4)*(1-ss(t,.82,.94)); sp_=.28+.30*np.sin(np.clip((t-.2)/.7,0,1)*np.pi); D+=m*k*(1.0*cut(th-sp_,.07)+1.0*cut(th+sp_,.07)+.8*cut(np.abs(th)-1.62,.10)+.8*cut(np.abs(th)-3.1,.10))
    n,g,th,t=limb('lowerleg01.L','foot.L',8,51); m=wl[:,3]*g; H+=.55*m*n; D+=m*(1-ss(t,.5,.7))*(.7*cut(np.abs(th)-1.2,.10)+.8*cut(np.abs(th)-3.1,.10))
    tor=np.clip(1-wl.sum(1),0,1)*(y<7.0); fr=ss(z,-.1,.35); bk=ss(-z,.0,.4)
    # chest: a fan from the breastbone to the arm
    ph=np.arctan2(y-6.35,2.75-ax); rr=np.hypot(y-6.35,2.75-ax); m=tor*fr*ss(y,4.75,5.15)*(1-ss(y,6.75,7.0))*ss(ax,.05,.2); H+=1.0*m*grain_(ph,rr,13,61); D+=m*.45*cut(ph-.02,.035)*ss(ax,.2,.6)*(1-ss(ax,1.5,2.))
    # ribs muscle (serratus) and the slanted side of the waist
    m=tor*ss(z,-.45,-.05)*(1-ss(z,1.05,1.3))*ss(ax,1.0,1.25)*ss(y,2.6,2.95)*(1-ss(y,4.6,4.95)); u=(y+.75*z)*2*np.pi/.46; H+=m*3.6*np.maximum(np.sin(u),-.55)
    m=tor*fr*ss(ax,.75,1.0)*ss(y,1.0,1.3)*(1-ss(y,2.6,3.)); H+=.7*m*grain_(y*.5+ax*.75,ax,9,71)
    m=tor*fr*(1-ss(ax,.6,.8))*ss(y,1.0,1.3)*(1-ss(y,4.4,4.8)); H+=.35*m*grain_(y*.6,ax,9,75)
    # back: lats fan up to the armpit, traps and rhomboids to the shoulder blade, two cords along the spine
    ph=np.arctan2(6.2-y,2.7-ax); rr=np.hypot(y-6.2,2.7-ax); m=tor*bk*ss(y,1.9,2.5)*(1-ss(y,4.9,5.4))*ss(ax,.3,.5); H+=1.0*m*grain_(ph,rr,12,81)
    ph=np.arctan2(y-6.3,2.5-ax); m=tor*bk*ss(y,4.9,5.4)*ss(ax,.08,.25); H+=.9*m*grain_(ph,ax,11,91); D+=.35*tor*bk*cut(y-5.0-.5*ax,.16)*ss(ax,.4,.8)*(1-ss(ax,1.5,2.))
    m=tor*bk*(1-ss(ax,.5,.75))*ss(y,1.7,2.)*(1-ss(y,4.2,4.8)); H+=.5*m*grain_(ax*.8,y,12,95)
    return H*.0085+D*.030,D
def real(a,P,name,k=2,job=None):
    sp_,div,yaw,wear,ex,(w,h),s,(cx,cy)=job or J(a,P)[name]; extra=[]; wear='shorts' if name=='wheelchair' else wear; h+=0 if job else 130; cy+=0 if job else 65/s
    if ex=='chair': extra=PR.wheelchair(.35,-.15)
    elif ex=='db' or (ex and ex[0]=='bar'):
        a.pose(sp_,0); g={x:(a.P[a.names.index('finger3-1.'+x)]*.55+a.P[a.names.index('finger3-2.'+x)]*.45) for x in 'LR'}
        if ex=='db': extra=PR.dumbbell(g['L'],[1,0,.1],1.05)+PR.dumbbell(g['R'],[1,0,-.1],1.05)
        else: L,R=g['L'],g['R']; y=(L[1]+R[1])/2; z=(L[2]+R[2])/2; extra=PR.barbell([R[0],y,z],[L[0],y,z],ex[1],ext=1.2)
    v=a.pose(sp_); Rm=view(yaw); F=a.fields(); m,A_=arrays('proxies/body_male_muscle_13290.pack'); c=corners(A_); q=a.q; vv=v; rr=a.r; at=np.concatenate([np.stack([a.trunks*1.,F[:,1],F[:,2]],1),a.r],1); wt=a.Wd
    for i in range(2):
        nq=None; c=sub_uv(q,c); W_=[]; 
        vv,nq=subdivide(vv,q); parts=[subdivide(at[:,j:j+3],q)[0] for j in(0,3)]; at=np.concatenate(parts,1)
        if i==0: wq=np.concatenate([subdivide(np.pad(wt[:,j:j+3],((0,0),(0,3-wt[:,j:j+3].shape[1]))),q)[0] for j in range(0,wt.shape[1],3)],1)
        else: wq=np.concatenate([subdivide(wq[:,j:j+3],q)[0] for j in range(0,wq.shape[1],3)],1)
        q=nq
    t=tris(q); uv=tri_uv(q,c); vv=vv@Rm.T; N=normals(vv,t)
    # flexed skin: grooves between the muscles are pulled deeper than the bellies rise
    e=np.concatenate([q[:,[0,1]],q[:,[1,2]],q[:,[2,3]],q[:,[3,0]]]); L_=sp.csr_matrix((np.ones(len(e),np.float32),(e[:,0],e[:,1])),shape=(len(vv),len(vv))); L_=((L_+L_.T)>0).astype(np.float32); L_=sp.diags(1/np.maximum(np.asarray(L_.sum(1)).ravel(),1))@L_
    fine=1-np.clip(sum(wq[:,i] for i,x in enumerate(a.names) if any(k_ in x for k_ in('finger','metacarpal','toe','eye','oculi','oris','jaw','levator','temporalis','risorius','orbicularis','special','tongue','head','wrist','foot'))),0,1)
    p_=vv.astype(np.float32); groove=np.zeros(len(vv)); done=0
    ro=at[:,3:]; roll=np.exp(-((np.abs(ro[:,0])-1.45)/.55)**2-((ro[:,1]-1.9)/1.0)**2)*ss(-np.abs(ro[:,2]),-1.0,-.5); fine=fine*(1-.95*roll)
    for n_it,k_g,k_b in((3,1.6,1.),(8,2.0,.9),(30,1.0,.45)):
        for _ in range(n_it-done): p_=p_+.6*(L_@p_-p_)
        done=n_it; dd_=((vv-p_)*N).sum(1); lim=.012*n_it**.5; dd_=np.clip(dd_,-lim*1.6,lim); groove+=np.clip(-dd_/lim,0,1.2)*{3:.4,8:.75,30:.35}[n_it]; vv=vv+N*(fine*np.where(dd_<0,k_g,k_b)*dd_)[:,None]*.8
    groove*=fine; N=normals(vv,t)
    vein=relief(a,at[:,3:],wq); vv=vv+N*(.020*vein)[:,None]; N=normals(vv,t)
    if wear=='shorts':
        y_=at[:,4]; hid=ss(y_,-2.95,-2.6)*ss(y_,1.9,1.5)*(np.abs(at[:,3])<2.8); vv=vv-N*(.30*hid)[:,None]
    occ=[(vv,t)]; 
    if wear=='shorts': p,sq=shorts(a,v); occ.append((p@Rm.T,tris(sq)))
    ne=len(occ); exm=[]
    for (pv,pt),mm in extra: occ.append((np.asarray(pv)@Rm.T,pt)); exm.append(mm)
    V=np.concatenate([x[0] for x in occ]); n=0; T=[]
    mat=[]
    for j,(pv,pt) in enumerate(occ): T.append(np.asarray(pt)+n); n+=len(pv); mat.append(np.full(len(pv),0 if j==0 else 4 if j<ne else exm[j-ne],float))
    T=np.concatenate(T).astype(np.int32); mat=np.concatenate(mat); NN=normals(V,T)
    rng=np.random.default_rng(0)
    LT=dict(key=(unit([-.5,1.15,.42]),4.5,12,np.array([1.,.95,.88])*3.0),fill=(unit([.8,.35,.75]),26,10,np.array([1.,.82,.62])*.26),rimL=(unit([-1,.35,-.55]),10,8,np.array([1.,.76,.42])*1.9),rimR=(unit([1,.45,-.5]),10,8,np.array([1.,.76,.42])*2.3))
    if name in('most','abs'): LT['key']=(unit([-.35,.62,.95]),4.5,12,np.array([1.,.95,.88])*2.7)
    jobs={k_:[d for d in cone(x[0],x[1],x[2])] for k_,x in LT.items()}; sk=list(sphere(72)); jobs['sky']=sk; vis={}
    with ThreadPoolExecutor(4) as ex_: 
        fs={(k_,i):ex_.submit(visv,V,NN,T,[d],1200) for k_,L in jobs.items() for i,d in enumerate(L)}
        for k_,L in jobs.items():
            acc=np.zeros(len(V),np.float32)
            for i,d in enumerate(L): x_=fs.pop((k_,i)).result()[0]; acc+=x_ if k_!='sky' else x_*np.maximum(NN@d,0)*(.55+.45*d[1])*4
            vis[k_]=acc/len(L)
    w,h,s=w*k,h*k,s*k; sv=lambda p:np.stack([w/2+(p[:,0]-cx)*s,h/2-(p[:,1]-cy)*s,p[:,2]],1)
    SV=sv(V); SV[mat==4,2]+=.32; z,tr,ba=raster(SV,T,w,h); mk=tr>=0; f=T[tr[mk]]; b=ba[mk]; B=np.stack([1-b.sum(1),b[:,0],b[:,1]],1)
    def px(x): im=np.zeros((h,w)+x.shape[1:],np.float32); im[mk]=np.einsum('nk...,nk->n...',x[f],B); return im
    nm_=px(NN); vs={k_:px(x) for k_,x in vis.items()}; mt=np.rint(px(mat)); nb=len(vv); atf=np.zeros((len(V),6)); atf[:,:3]=-1; atf[:nb]=at; ff=px(atf); vn=np.zeros(len(V)); vn[:nb]=vein; vn=px(vn); gr=np.zeros(len(V)); gr[:nb]=groove; gr=np.clip(px(gr),0,1.6)
    lw=np.zeros((len(V),4),np.float32)
    for j_,kk in enumerate((('upperarm','shoulder'),('lowerarm',),('upperleg',),('lowerleg',))): lw[:nb,j_]=np.clip(sum(wq[:,i_] for i_,x_ in enumerate(a.names) if x_.startswith(kk)),0,1)
    lw=px(lw)
    UV=np.zeros((h,w,2),np.float32); ib=tr[mk]; on=ib<len(t); uu=np.zeros((len(ib),2)); uu[on]=np.einsum('nkc,nk->nc',uv[ib[on]],B[on]); UV[mk]=uu
    smp=lambda im,U:cv2.remap(im,(U[...,0]*im.shape[1]-.5).astype(np.float32),(U[...,1]*im.shape[0]-.5).astype(np.float32),cv2.INTER_LINEAR)
    S1,S2=tex('skin_young_african_male.jpg')[...,:3],tex('skin_young_asian_male.jpg')[...,:3]; sa,sb=smp(S1,UV),smp(S2,UV); la=lin(sa*.66+sb*.34); lum=la.mean(-1,keepdims=True)
    skin=la*np.array([1.02,.93,.86])*.95
    # bump: pores from the picture of the skin, fibres that follow the muscles
    skin_m=mk&(mt<1); trk=mk&(((ff[...,0]>0)&(mt<1))|(mt==4)) if wear!='shorts' else mk&(mt==4); skin_m&=~trk
    M=skin_m.astype(np.float32); hp=lum[...,0]; hp=hp/(G(hp,3*k)+1e-3)-1; pore=G(rng.normal(size=(h,w)).astype(np.float32),.7*k); pore/=pore.std()
    sh=np.clip(nm_@np.array([-.3,.5,.8],np.float32),0,1); vx,vy=PO.flow(np.where(mk,sh,.4).astype(np.float32),mk,2*k,8*k); fib=PO.lic(rng.normal(size=(h,w)).astype(np.float32),vx,vy,int(15*k)); fib=G(fib,.8*k); fib/=fib.std(); head=ss(ff[...,4],7.0,6.6); hands=ss(np.abs(ff[...,3]),6.2,5.6)
    fh=np.zeros((h,w),np.float32); fd=np.zeros((h,w),np.float32); on_=skin_m&(ff[...,3+1]<7.0); a_,b_=fibres(a,ff[on_][:,3:6].astype(np.float64),lw[on_]); fh[on_]=a_; fd[on_]=b_; fh*=hands*FIB
    H_=(hp*.28+pore*.12+fib*.03*head*hands)*M*k*.55+fh*M*s*1.33; gx,gy=cv2.Sobel(H_.astype(np.float32),cv2.CV_32F,1,0,scale=.25),cv2.Sobel(H_.astype(np.float32),cv2.CV_32F,0,1,scale=.25); n_=nm_.copy(); n_[...,0]-=gx*.75; n_[...,1]+=gy*.75; n_/=np.maximum(np.linalg.norm(n_,axis=-1,keepdims=True),1e-6)
    def soft(im,r,g=M):  # light that travels under the skin
        W=G(g,r)+1e-3; return np.where(g[...,None]>0,G((im*g[...,None]).astype(np.float32),r)/W[...,None],im)
    # creases read darker: how much the surface folds inward, at two sizes
    cv=np.zeros((h,w),np.float32)
    for q_s,q_w in((1.6*k,.5),(4.5*k,.7)):
        W_c=G(M,q_s)+1e-3; nx_,ny_=G(n_[...,0]*M,q_s)/W_c,G(n_[...,1]*M,q_s)/W_c; dv=cv2.Sobel(nx_,cv2.CV_32F,1,0,scale=.125)-cv2.Sobel(ny_,cv2.CV_32F,0,1,scale=.125); cv+=q_w*np.clip(-dv*q_s*1.6,-.25,1)
    cv*=M*head
    VD=np.array([0,0,1.],np.float32); dif=np.zeros((h,w,3),np.float32); spc=np.zeros_like(dif); nz=np.clip(n_[...,2],.05,1)
    F0=.04
    def ggx(nh,r): a2=r**4; return a2/(np.pi*((nh*nh*(a2-1)+1)**2)+1e-7)
    for k_,(d,_,_,col) in LT.items():
        nl=n_@d.astype(np.float32); wr=np.clip((nl+.12)/1.12,0,1); dif+=(wr*vs[k_])[...,None]*col; hv=unit(d+VD); nh=np.clip(n_@hv.astype(np.float32),0,1); fr=F0+(1-F0)*(1-max(d@hv,0))**5; sp1=ggx(nh,.42)*.38+ggx(nh,.62)*.6; spc+=(sp1*fr*np.clip(nl,0,1)*vs[k_]/(4*np.maximum(.35*nz+.25,.2)))[...,None]*col
    ao=np.clip(vs['sky'],0,1.4); dif+=ao[...,None]*np.array([.15,.115,.09]); d1=soft(dif,1.2*k); d2=soft(dif,2.6*k); d3=soft(dif,6*k); dd=np.stack([d1[...,0]*.6+d2[...,0]*.27+d3[...,0]*.13,d1[...,1]*.72+d2[...,1]*.23+d3[...,1]*.05,d1[...,2]*.9+d2[...,2]*.1],-1)
    cav=(np.clip(ao/.95,0,1)**1.4)[...,None]; dif*=(.45+.55*cav); alb=skin*(1-.35*(1-cav)*np.array([.6,1.,1.2]))*(1-.30*gr[...,None]*np.array([.75,1.,1.1])).clip(.3,1); alb=alb*np.clip(1-.62*cv[...,None]*np.array([.75,1.,1.12]),.25,1.18); alb=alb*(1-.10*np.clip(vn,0,1)[...,None]*np.array([1.3,.7,.5])); col=alb*dd/np.pi*2.3+spc*.95*(.35+.65*cav)
    # trunks, shorts
    if trk.any():
        cl=np.array([.012,.011,.012]) if wear!='shorts' else np.array([.02,.018,.018]); fab=G(rng.normal(size=(h,w)).astype(np.float32),.8*k); fab/=fab.std(); c2=cl*dif*(1+.12*fab[...,None])/np.pi*3+spc*(.55 if wear!='shorts' else .12); ed=G(trk.astype(np.float32),.7*k)[...,None]; col=col*(1-ed*mk[...,None])+c2*ed
        if wear!='shorts': pass
    for mm,cc,ro in((5,(.01,.01,.01),.3),(6,(.42,.40,.38),1.),(7,(.8,.5,.12),1.),(8,(.02,.02,.022),.35),(9,(.02,.02,.022),.35),(10,(.02,.02,.022),.35),(11,(.02,.02,.022),.35)):
        g_=mk&(mt==mm)
        if g_.any(): col=np.where(g_[...,None],np.array(cc)*dif/np.pi*1.6+spc*ro*(np.array(cc)/max(cc)*1.6 if mm in(6,7) else 1),col)
    al=mk.astype(np.float32)
    # stubble and hairline shade under the hair
    st=(ff[...,2]>0)&skin_m; stm=G(st.astype(np.float32),2.2*k)*M; g1=np.clip(.8+.12*pore,0,1); col*=(1-.5*stm*g1)[...,None]
    hm=ss(ff[...,1]+.035*pore,-.03,.10)*M*(ff[...,1]>-.9); hs=np.clip(.020+.0035*G(pore,.5*k)/.5,.008,.05)[...,None]*np.array([1.,.86,.74]); col=col*(1-hm[...,None]*.97)+hm[...,None]*hs*(.25+.55*np.clip(dif.mean(-1,keepdims=True),0,2))*.55
    # cards: eyes, brows, lashes, hair
    for pn,tn,thr,tint,kind in(('eyes_low-poly','eyes_darkbrown.png',.3,None,'eye'),(BR[0],BR[1],.10,(.012,.009,.007),'hair'),('eyelashes_eyelashes01','eyelashes_eyelashes01.png',.45,(.008,.006,.005),'hair')):
        HS=1; pt=Part(a,pn); pv=pt.at(a)@Rm.T; q_,c_=pt.q,pt.c; tt=tris(q_); uu=np.ascontiguousarray(tri_uv(q_,c_),np.float32); pn_=normals(pv,tt); im=tex(tn); al_=np.ascontiguousarray(im[...,3]); z2=z.copy()-(.0 if kind=='hair' else -.0); t2=np.full((h,w),-1,np.int32); b2=np.zeros((h,w,2),np.float32); p2=np.ascontiguousarray(sv(pv+pn_*{'eyeb':.012,'hair':.05}.get(pn[:4],0)*(1 if pn[:4]!='hair' else HS)),np.float32); zz=np.ascontiguousarray(z,np.float32)
        lib.raster_cut(fp(p2),fp(np.ascontiguousarray(tt)),fp(uu),fp(al_),im.shape[1],im.shape[0],ctypes.c_float(thr),len(tt),w,h,fp(zz),fp(t2),fp(b2)); g_=t2>=0
        if not g_.any(): continue
        b=b2[g_]; B2=np.stack([1-b.sum(1),b[:,0],b[:,1]],1); nn=np.einsum('nkc,nk->nc',pn_[tt[t2[g_]]],B2); nn/=np.linalg.norm(nn,axis=1,keepdims=True)+1e-9; nn*=np.sign(nn[:,2:3]+1e-9); U=np.einsum('nkc,nk->nc',uu[t2[g_]],B2); ty=np.clip((U*[im.shape[1],im.shape[0]]).astype(int),0,im.shape[0]-1); tc=im[ty[:,1],ty[:,0],:3]; o=np.zeros((len(b),3))
        if kind=='eye':
            sh_=.0+np.clip(nn@LT['key'][0],0,1)*.35+.16; o=lin(tc)*sh_[:,None]*.95; hl=np.clip(nn@unit(unit([-.35,.5,.8])+VD),0,1)**260; o+=hl[:,None]*.9
        else:
            l=tc.mean(1); l=l/(l.mean()+1e-6); o=np.array(tint)*l[:,None]*(.5+1.6*np.clip(nn@LT['key'][0],0,1)[:,None])
            for k_ in('key','rimL','rimR'): d,_,_,cc=LT[k_]; hv=unit(d+VD); o+=(np.clip(nn@hv,0,1)**14*.035*l**2.2)[:,None]*cc*(np.clip(nn@d,0,1)**.5)[:,None]
        col[g_]=o; z=np.where(g_,zz,z); al=np.maximum(al,g_)
    x=col*1.0; x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); x=np.clip(x,0,1)**(1/2.2)
    x=np.clip(x+.55*(x-G(x.astype(np.float32),1.1*k))*np.clip(cv2.erode(al.astype(np.float32),np.ones((5,5),np.uint8)),0,1)[...,None],0,1)
    im=np.dstack([x[...,::-1]*al[...,None],al]).astype(np.float32); im=cv2.resize(im,(w//k,h//k),interpolation=cv2.INTER_AREA); al=im[...,3:]; im[...,:3]=np.where(al>1e-3,im[...,:3]/np.maximum(al,1e-3),0); return np.clip(im*255,0,255).astype(np.uint8)
if __name__=='__main__':
    t0=time.time(); a=man(); P=POSES(a); K=int(os.environ.get('K','2'))
    for n in sys.argv[1:]: a.high=0. if n=='physique' else .85; cv2.imwrite(f'out/{n}.png',real(a,P,n,K)); print(n,round(time.time()-t0,1),flush=True)
