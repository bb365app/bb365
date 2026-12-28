# tileable gouache texture + dry-brush edges
import numpy as np, cv2, os
O='/home/user/bb365/next/img/'; r=np.random.default_rng(5)
def pn(h,w,b,seed):
    q=np.random.default_rng(seed); f=np.fft.fft2(q.standard_normal((h,w))); fy,fx=np.meshgrid(np.fft.fftfreq(h)*h,np.fft.fftfreq(w)*w,indexing='ij'); m=np.exp(-(fx**2+fy**2)/(2*b*b)); n=np.real(np.fft.ifft2(f*m)); return (n-n.mean())/n.std()
N=640; ang=pn(N,N,3.2,1)*.2+.2; vx,vy=np.cos(ang),np.sin(ang)*.55; Y,X=np.mgrid[0:N,0:N].astype(np.float32)
def smear(n,L):
    out=n.copy(); 
    for s in(1,-1):
        x,y=X.copy(),Y.copy()
        for i in range(L):
            ix,iy=x.astype(int)%N,y.astype(int)%N; x=(x+s*vx[iy,ix])%N; y=(y+s*vy[iy,ix])%N; out+=n[y.astype(int)%N,x.astype(int)%N]
    return (out-out.mean())/out.std()
hi=pn(N,N,150,2); st=smear(hi,46); st2=smear(pn(N,N,60,3),70); big=pn(N,N,5,4)
t=st*.5+st2*.55+big*.35; t=(t-t.mean())/t.std(); g=np.clip(128+t*24,0,255).astype(np.uint8)
cv2.imwrite(O+'paint.webp',g,[cv2.IMWRITE_WEBP_QUALITY,48]); print('paint',os.path.getsize(O+'paint.webp')//1024,'KB')
def edge(name,H,W,seed,amp,dry):
    y,x=np.mgrid[0:H,0:W]; lo=pn(H,W,1,seed)[0]; 
    q=np.random.default_rng(seed); k=np.fft.fftfreq(W)*W; f=np.fft.fft(q.standard_normal(W)); l=np.real(np.fft.ifft(f*np.exp(-(k**2)/(2*7**2)))); l/=l.std(); m=np.real(np.fft.ifft(np.fft.fft(q.standard_normal(W))*np.exp(-(k**2)/(2*46**2)))); m/=m.std()
    base=H*.5+l*amp+m*amp*.35
    n=q.standard_normal((H,W)); F=np.fft.fft2(n); fy,fx=np.meshgrid(np.fft.fftfreq(H)*H,np.fft.fftfreq(W)*W,indexing='ij'); s=np.real(np.fft.ifft2(F*np.exp(-(fx**2)/(2*9**2)-(fy**2)/(2*(H*.22)**2)))); s/=s.std()
    a=1/(1+np.exp(-((base-y)/1.1+s*dry))); a[0]=1; im=np.zeros((H,W,4),np.uint8); im[...,3]=np.clip(a*255,0,255); cv2.imwrite(O+name,im,[cv2.IMWRITE_WEBP_QUALITY,60]); print(name,os.path.getsize(O+name)//1024,'KB'); return a
a=edge('edge.webp',56,1400,11,4.6,7.5); b=edge('edge2.webp',56,1400,23,5.2,8.5)
# preview
c=np.zeros((420,1400,3),np.float32); cols=[(0x0b,0xbe,0xff),(0x2b,0x23,0xe5),(0xe0,0x4f,0x1a),(0x50,0xa1,0x12)]
for i,co in enumerate(cols): c[:, i*350:(i+1)*350]=co
tt=np.tile(g,(1,3))[:420,:1400].astype(np.float32)/255-.5; c=np.clip(c*(1+tt[...,None]*.42),0,255); bg=np.array([0x10,0x12,0x14],np.float32); al=np.ones((420,1400)); al[364:]=a; c=c*al[...,None]+bg*(1-al[...,None]); cv2.imwrite(os.path.dirname(os.path.abspath(__file__))+'/tex.png',c)
