"""python art.py <job> ... -> out/<job>.webp (transparent figures)"""
import sys,time,os; from scene import *
os.makedirs('out',exist_ok=True)
def J(a,P):
    H=a.hands
    curl={**spine(-4),**headp(6,0),**arms([.3,-.95,.06],[-.05,.42,.9],[-.05,.55,.83],clav=0,ltw=-80),**both(**LEG(.14,.04,-.06,.08)),**H()}
    dead={**spine(-6),**headp(-2,0),**arms([.66,-.74,.06],[.1,-.98,.16],clav=2),**both(**LEG(.16,.06,-.06,.08)),**H()}
    press={**spine(-7),**headp(-10,0),**arms([.72,.68,.1],[.12,.99,.02],[.02,.99,.05],clav=24,sh=16),**both(**LEG(.26,.1,-.1,.14)),**H()}
    hold={**spine(-9),**headp(-14,0),**arms([.62,.78,.1],[-.1,.99,.06],[-.05,.99,.05],clav=24,sh=16),**both(**LEG(.26,.1,-.1,.14)),**H()}
    cross={**spine(-6),**headp(2,-16),**arm('L',[.42,-.84,.34],[-.93,.12,.34],[-.95,.18,.1],clav=2,fwd=16),**arm('R',[.42,-.84,.34],[-.9,-.06,.44],[-.9,-.1,.4],clav=2,fwd=16),**both(**LEG()),**H(.8,.8)}
    squat={**spine(26),**headp(-22,0),**arms([.46,-.86,-.24],[.2,.93,-.12],[.1,.7,-.1],clav=4,fwd=-14),**both(upperleg01=dict(dir=[.42,-.2,.88]),upperleg02=dict(dir=[.42,-.2,.88]),lowerleg01=dict(dir=[.06,-.92,-.38]),lowerleg02=dict(dir=[.06,-.92,-.38])),**H()}
    R25,B20,Y15=(2.55,.62,8),(2.55,.52,9),(2.2,.42,10)
    # name: pose, division palette, yaw, wear, extra, size (w,h), scale, centre
    return {
     'open':(P['dbl'],'open',0,None,None,(1000,1250),92,(0,3.55)),
     'd212':(P['back'],'d212',180,None,None,(1000,1250),92,(0,3.55)),
     'classic':(P['vac'],'classic',-8,None,None,(940,1250),88,(0,3.1)),
     'physique':(P['phy'],'physique',18,'shorts',None,(900,1250),80,(0,2.5)),
     'wheelchair':(P['sit'],'wheelchair',-24,None,'chair',(1000,1250),86,(.3,3.2)),
     'most':(P['most'],'iron',-10,None,None,(1000,1000),100,(0,4.6)),
     'side':(P['side'],'iron',66,None,None,(800,1260),90,(.2,4.3)),
     'lat':(P['lat'],'iron',0,None,None,(1000,1260),92,(0,4.5)),
     'win':(hold,'iron',0,None,'cup',(1000,1350),68,(0,6.9)),
     'press':(press,'iron',0,None,('bar',[R25,B20,Y15]),(1500,1300),62,(0,6.6)),
     'dead':(dead,'iron',0,None,('bar',[R25,R25,B20]),(1500,1150),72,(0,2.6)),
     'curl':(curl,'iron',58,None,'db',(1180,1260),84,(1.3,3.95)),
     'squat':(squat,'iron',52,None,('bar',[(2.05,.5,9),(2.05,.5,9)]),(1400,1300),78,(0,2.0)),
     'cross':(cross,'iron',-6,None,None,(900,1000),104,(0,5.0)),
     'blat':(P['blat'],'iron',180,None,None,(1000,1180),92,(0,3.9)),
     'tri':(P['tri'],'iron',64,None,None,(800,1260),90,(.1,4.3)),
     'abs':(P['abs'],'iron',-10,None,None,(940,1150),90,(0,3.4)),
     'phyb':(P['phy'],'physique',196,'shorts',None,(900,1250),80,(0,2.5)),
     'tape':(P['lat'],'iron',0,None,'tape',(1000,1260),92,(0,4.5)),
    }
def run(a,P,name,k=1.,seed=1,spec=None):
    sp,div,yaw,wear,ex,(w,h),s,(cx,cy)=J(a,P)[name]; sp=spec or sp; extra=None
    if ex=='chair': extra=PR.wheelchair(.35,-.15)
    elif ex:
        a.pose(sp,0); g={x:(a.P[a.names.index('finger3-1.'+x)]*.55+a.P[a.names.index('finger3-2.'+x)]*.45) for x in 'LR'}
        if ex=='cup': m=(g['L']+g['R'])/2; s0=1.6; extra=PR.cup(np.array([m[0],m[1]-2.3*s0,m[2]]),s0)
        elif ex=='db': extra=PR.dumbbell(g['L'],[1,0,.1],1.05)+PR.dumbbell(g['R'],[1,0,-.1],1.05)
        elif ex=='tape': extra=[(PR.ring([0,2.62,.38],[0,1,.05],1.78,.17,90,8),10)]
        elif ex[0]=='bar': L,R=g['L'],g['R']; y=(L[1]+R[1])/2; z=(L[2]+R[2])/2; extra=PR.barbell([R[0],y,z],[L[0],y,z],ex[1],ext=1.9 if name=='press' else 1.2)
    sc=build(a,sp,extra=extra,wear=wear,R=view(yaw),res=1000); f=paint(sc,div,int(w*k),int(h*k),s*k,cx,cy,seed,k=k); return np.clip(f,0,255).astype(np.uint8)
def lerp(A,B,t):
    """in-between of two poses: aimed bones swing on an arc, turned bones by angle"""
    o={}
    for n in set(A)|set(B):
        x,y=A.get(n,{}),B.get(n,{})
        if 'dir' in x and 'dir' in y:
            p,q=unit(x['dir']),unit(y['dir']); 
            w=np.arccos(np.clip(p@q,-1,1)); d=p*(1-t)+q*t if w<1e-4 else (np.sin((1-t)*w)*p+np.sin(t*w)*q)/np.sin(w); o[n]=dict(dir=unit(d),twist=x.get('twist',0)*(1-t)+y.get('twist',0)*t)
        else: o[n]=dict(rot=[(a,d*(1-t)) for a,d in x.get('rot',[])]+[(a,d*t) for a,d in y.get('rot',[])])
    return o
def film(a,P,ts,w,h,s,c,seed0=1):
    """relaxed -> front double biceps, one painting per frame"""
    out=[]
    low={**P['relax'],**spine(3),**arms([.5,-.86,.12],[.2,-.95,.24]),**both(**LEG(.24,.2,-.16,.1))}
    for i,t in enumerate(ts):
        sp=lerp(P['relax'],low,-t*8) if t<0 else lerp(P['relax'],P['dbl'],t) if t<=1 else lerp(P['relax'],P['dbl'],t)
        sc=build(a,sp,res=700); out.append(np.clip(paint(sc,'iron',w,h,s,*c,seed0+i),0,255).astype(np.uint8))
    return out
if __name__=='__main__':
    t0=time.time(); a=Man(high=float(os.environ.get('HIGH','.85')),cut=(.3,.6,.75)); P=POSES(a)
    if sys.argv[1]=='film':
        TS=[0,-.05,-.1,.1,.34,.6,.82,.97,1.05,1.02,1,1,1]; k,n=int(sys.argv[2]),int(sys.argv[3]); 
        for i in range(k,len(TS),n): cv2.imwrite(f'out/film{i:02d}.png',film(a,P,[TS[i]],760,860,60,(0,4.35),i*3+1)[0]); print('film',i,round(time.time()-t0,1),flush=True)
        sys.exit()
    for n in sys.argv[1:]: f=run(a,P,n); cv2.imwrite(f'out/{n}.png',f); print(n,round(time.time()-t0,1),flush=True)
