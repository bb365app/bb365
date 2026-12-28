# multi.json (joints of every clip frame, seven looks each) + pos.json -> set.json, the format the app reads
import json,numpy as np
K=[11,13,15,23,25,27,12,14,16,24,26,28]
R=json.load(open('multi.json')); A=np.array([[l or [[np.nan]*2]*33 for l in f] for f in R])[:,:,K]
M=np.nanmedian(A,1)                                    # the seven looks vote, so one bad look changes nothing
M[:,[4,5,10,11]]=np.nanmedian(A[:,:3][:,:,[4,5,10,11]],1)   # knees and feet: only the looks that show the whole legs
k=np.array([1,2,3,2,1.])/9; P=np.pad(M,((2,2),(0,0),(0,0)),'edge'); M=sum(k[i]*P[i:len(M)+i] for i in range(5))
px=M[...,0]*612; px=np.where(px<100,px*188/100,px+88)  # the same shift as in build.py
M=np.stack([px/612,(M[...,1]*731-7)/720],-1)
pos=np.array(json.load(open('pos.json'))); a=np.minimum(pos.astype(int),len(M)-2); u=(pos-a)[:,None,None]; F=M[a]*(1-u)+M[a+1]*u
P=[];idx={};f=[]
for g in F:
    r=[[round(float(x),3),round(float(y),3)] for x,y in g];q=json.dumps(r)
    if q not in idx: idx[q]=len(P);P.append(r)
    f.append(idx[q])
json.dump(dict(fps=15,w=540,h=720,k=K,p=P,f=f),open('set.json','w'),separators=(',',':'));print(len(P),len(f))
