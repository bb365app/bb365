#include <stdlib.h>
#include <math.h>
#include <string.h>
// orthographic z-buffer. v: nv*3 screen x,y (pixels) and depth z (larger = nearer). idx: nf*3. out: zbuf w*h, tri id, bary (2 floats)
void raster(const float*v,const int*idx,int nf,int w,int h,float*z,int*tri,float*bary){
  for(long i=0;i<(long)w*h;i++){z[i]=-1e30f;if(tri)tri[i]=-1;}
  for(int f=0;f<nf;f++){
    const float*a=v+3*idx[3*f],*b=v+3*idx[3*f+1],*c=v+3*idx[3*f+2];
    float area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]); if(fabsf(area)<1e-9f)continue;
    float mx=fminf(a[0],fminf(b[0],c[0])),Mx=fmaxf(a[0],fmaxf(b[0],c[0])),my=fminf(a[1],fminf(b[1],c[1])),My=fmaxf(a[1],fmaxf(b[1],c[1]));
    int x0=(int)floorf(mx),x1=(int)ceilf(Mx),y0=(int)floorf(my),y1=(int)ceilf(My); if(x0<0)x0=0;if(y0<0)y0=0;if(x1>w-1)x1=w-1;if(y1>h-1)y1=h-1;
    float ia=1.f/area;
    for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){
      float px=x+.5f,py=y+.5f; float w1=((px-a[0])*(c[1]-a[1])-(py-a[1])*(c[0]-a[0]))*ia, w2=((b[0]-a[0])*(py-a[1])-(b[1]-a[1])*(px-a[0]))*ia, w0=1-w1-w2;
      if(w0<-1e-5f||w1<-1e-5f||w2<-1e-5f)continue; float d=w0*a[2]+w1*b[2]+w2*c[2]; long i=(long)y*w+x;
      if(d>z[i]){z[i]=d;if(tri){tri[i]=f;bary[2*i]=w1;bary[2*i+1]=w2;}}
    }}
}
// visibility of n points in a depth map (pcf 2x2)
void visible(const float*p,int n,const float*z,int w,int h,float bias,float*out){
  for(int i=0;i<n;i++){float x=p[3*i]-.5f,y=p[3*i+1]-.5f,d=p[3*i+2]+bias;int x0=(int)floorf(x),y0=(int)floorf(y);float fx=x-x0,fy=y-y0,s=0;
    for(int k=0;k<4;k++){int X=x0+(k&1),Y=y0+(k>>1);float wt=((k&1)?fx:1-fx)*((k>>1)?fy:1-fy);float zz=(X<0||Y<0||X>=w||Y>=h)?-1e30f:z[(long)Y*w+X];s+=wt*(d>=zz?1.f:0.f);}
    out[i]=s;}
}
// same, with a cut-out texture: uv is nf*3*2 (0..1, v down), alpha map tw*th; pixels under the threshold let the next surface through
void raster_cut(const float*v,const int*idx,const float*uv,const float*al,int tw,int th,float thr,int nf,int w,int h,float*z,int*tri,float*bary){
  for(int f=0;f<nf;f++){
    const float*a=v+3*idx[3*f],*b=v+3*idx[3*f+1],*c=v+3*idx[3*f+2],*u=uv+6*f;
    float area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]); if(fabsf(area)<1e-9f)continue;
    int x0=(int)floorf(fminf(a[0],fminf(b[0],c[0]))),x1=(int)ceilf(fmaxf(a[0],fmaxf(b[0],c[0]))),y0=(int)floorf(fminf(a[1],fminf(b[1],c[1]))),y1=(int)ceilf(fmaxf(a[1],fmaxf(b[1],c[1]))); if(x0<0)x0=0;if(y0<0)y0=0;if(x1>w-1)x1=w-1;if(y1>h-1)y1=h-1; float ia=1.f/area;
    for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){ float px=x+.5f,py=y+.5f,w1=((px-a[0])*(c[1]-a[1])-(py-a[1])*(c[0]-a[0]))*ia,w2=((b[0]-a[0])*(py-a[1])-(b[1]-a[1])*(px-a[0]))*ia,w0=1-w1-w2; if(w0<-1e-5f||w1<-1e-5f||w2<-1e-5f)continue; float d=w0*a[2]+w1*b[2]+w2*c[2]; long i=(long)y*w+x; if(d<=z[i])continue;
      if(al){int tx=(int)((w0*u[0]+w1*u[2]+w2*u[4])*tw),ty=(int)((w0*u[1]+w1*u[3]+w2*u[5])*th); if(tx<0)tx=0;if(ty<0)ty=0;if(tx>=tw)tx=tw-1;if(ty>=th)ty=th-1; if(al[(long)ty*tw+tx]<thr)continue;}
      z[i]=d;tri[i]=f;bary[2*i]=w1;bary[2*i+1]=w2;}
  }
}
