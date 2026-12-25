"""Lights a pose (with shorts, wheelchair or barbell) and paints it on a transparent ground."""
import cv2; from poses import *; import poster as PO, props as PR
SKIN=dict(open=['#2a0a10','#8a101c','#f0562a','#ffb070','#fff1d6'],d212=['#0a1033','#1a2f9e','#e8603c','#ffb58a','#fff3e0'],classic=['#260e06','#8a2c12','#e05a26','#ffb680','#fff6e2'],physique=['#06231a','#0f5c3c','#dd6234','#ffb888','#fff4e0'],wheelchair=['#17110f','#6a2f22','#d9643a','#f6b487','#fffaf0'],iron=['#0c0b0a','#3a1a12','#d4552b','#ffb27a','#fff3df'])
TRUNK=dict(open=['#16070a','#2a0a10','#5a1018','#a8323a'],d212=['#070a20','#0a1033','#18256e','#5b6fd8'],classic=['#0f0704','#1b0d08','#3d1a10','#fff6e2'],physique=['#ffb000','#ffc62e','#ffe07a','#fff8dc'],wheelchair=['#a3121b','#d81f2a','#ff5a4a','#ffd9c0'],iron=['#0c0b0a','#1d1a18','#3a342f','#6d6359'])
GROUND=dict(open='#e5232b',d212='#1a4fe0',classic='#ffbe0b',physique='#12a150',wheelchair='#efe7d8',iron='#141210')
def shorts(a,v):
    """loose board shorts grown from the hips and thighs"""
    r,q=subdivide(a.r,a.q); vv,_=subdivide(v,a.q); sm,_=subdivide(a.smooth(v,30),a.q); r,q2=subdivide(r,q); vv,_=subdivide(vv,q); sm,_=subdivide(sm,q); q=q2
    y=r[:,1]; ok=(np.abs(r[:,0])<2.75)&(y>-3.0)&(y<1.95+a.high*ss(-r[:,2],-1.1,-.3)); q=q[ok[q].all(1)]; w=np.clip((1.9-y)/3.6,0,1); N=normals(sm,tris(q2)); up=(ss(y,-.2,.9)*ss(-r[:,2],-1.1,-.3)*(a.high>0))[:,None]; p=sm*.85*(1-up)+vv*(.15+.85*up)+(N*(1-up)+normals(vv,tris(q2))*up)*((.16+.42*w)[:,None]+.02*up)
    fold=.07*np.sin(r[:,0]*7+r[:,2]*6+np.sin(y*2.1)*2)*w; p=p+N*fold[:,None]; u,inv=np.unique(q,return_inverse=True); return p[u],inv.reshape(-1,4)
def build(a,spec,extra=None,wear=None,chair=False,sub=1,res=1100,key=([-.7,.8,.62],9),rim=([.95,.2,-.45],.5),R=None,fill=.17,rimw=.5,keyw=1.):
    v=a.pose(spec); F=a.fields(); vv,q=subdivide(v,a.q); ff=np.stack([subdivide(np.repeat(F[:,k:k+1],3,1),a.q)[0][:,0] for k in range(3)],1); t=tris(q); parts=[(vv,t)]; mat=[np.zeros(len(vv))]; fl=[ff]
    if wear=='shorts': p,sq=shorts(a,v); parts.append((p,tris(sq))); mat.append(np.full(len(p),4)); fl.append(np.full((len(p),3),-1.)); ff[:,0]=-1
    for (pv,pt),m in (extra or []): parts.append((pv,pt)); mat.append(np.full(len(pv),m)); fl.append(np.full((len(pv),3),-1.))
    V=[];T=[];n=0
    for pv,pt in parts: V.append(pv);T.append(pt+n);n+=len(pv)
    V,T,M,Fl=np.concatenate(V),np.concatenate(T).astype(np.int32),np.concatenate(mat),np.concatenate(fl); 
    if R is not None: V=V@R.T
    N=normals(V,T); L={'key':light(V,N,T,cone(*key,18),np.ones(18)/18,res),'sky':light(V,N,T,sphere(64),np.ones(64)/64*4,res),'rim':light(V,N,T,cone(rim[0],10,8),np.ones(8)/8,res)}
    return dict(V=V,T=T,at={'tone':keyw*L['key']+fill*L['sky']+rimw*L['rim'],'ao':L['sky'],'mat':M,'f':Fl})
def paint(sc,div,w,h,s,cx,cy,seed=1,levels=(.17,.4,.68,.95),bristle=.045,out=None,edge=1.,ink=.6,k=1.):
    m,z,o=shot(sc['V'],sc['T'],sc['at'],w,h,s,cx,cy); f=o['f']; mat=np.rint(o['mat']); pal=[PO.hexc(c) for c in SKIN[div]]; tr=[PO.hexc(c) for c in TRUNK[div]]
    hair=((f[...,1]>0)|(f[...,2]>0))&(mat<1)&m; o['tone']=np.where(hair,np.minimum(o['tone']*.30,.30),o['tone']); body=PO.paint(o,m,pal,levels,seed,bristle,ink=ink,edge=edge,scale=k)
    cl=m&(((f[...,0]>0)&(mat<1))|(mat==4)|(mat==5)); 
    if cl.any(): c=PO.paint(o,m,tr,(.3,.62,1.02),seed+1,bristle*.8,ink=.3,edge=edge,scale=k); a=PO.G(cl.astype(np.float32),.8*k)[...,None]; body[...,:3]=body[...,:3]*(1-a)+c[...,:3]*a
    gd=m&(mat==7)
    if gd.any(): gp=[PO.hexc(x) for x in('#4a2604','#b86a08','#ffbe0b','#fff0b8')]; c=PO.paint(o,m,gp,(.24,.5,.9),seed+3,bristle*.7,ink=.35,edge=edge,scale=k); a=PO.G(gd.astype(np.float32),.7*k)[...,None]; body[...,:3]=body[...,:3]*(1-a)+c[...,:3]*a
    for mm,cols in ((8,('#5c0a10','#b3141d','#e5232b','#ff8a6a')),(9,('#0a1a5c','#1539b0','#1a4fe0','#7fa6ff')),(10,('#8a5a00','#d99a00','#ffbe0b','#fff0b8')),(11,('#064a24','#0b7a3b','#12a150','#8fe0ac'))):
        gd=m&(mat==mm)
        if gd.any(): c=PO.paint(o,m,[PO.hexc(x) for x in cols],(.2,.42,.95),seed+mm,bristle*.6,ink=.35,edge=edge,scale=k); a=PO.G(gd.astype(np.float32),.7*k)[...,None]; body[...,:3]=body[...,:3]*(1-a)+c[...,:3]*a
    mt=m&(mat==6)
    if mt.any(): st=[PO.hexc(x) for x in('#1c1a19','#5b5652','#b9b1a6','#fff8ea')]; c=PO.paint(o,m,st,(.2,.5,.85),seed+2,bristle*.6,ink=.2,edge=edge,scale=k); a=PO.G(mt.astype(np.float32),.7*k)[...,None]; body[...,:3]=body[...,:3]*(1-a)+c[...,:3]*a
    return body
