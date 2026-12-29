import cv2, numpy as np, json, sys
im=cv2.imread(sys.argv[1]); rgb=im[:,:,::-1].astype(int)
pal={'green':(10,250,10),'white':(255,255,255),'grey':(214,208,198),'cream':(250,240,215),'red':(200,62,56),'mid':(166,40,34),'dark':(122,28,20),'hole':(60,25,15)}
names=list(pal); P=np.array([pal[n] for n in names])
lab=np.argmin(((rgb[:,:,None,:]-P[None,None])**2).sum(-1),-1)
def m(*ns): return np.isin(lab,[names.index(n) for n in ns]).astype(np.uint8)*255
quads={'tin':(0,0,512,512),'p1':(512,0,1024,512),'p2':(0,512,512,1024),'p3':(512,512,1024,1024)}
out={}
def cont(mask,box,minA,eps):
    x0,y0,x1,y1=box; sub=mask[y0:y1,x0:x1].copy()
    sub=cv2.morphologyEx(sub,cv2.MORPH_OPEN,np.ones((3,3),np.uint8)); sub=cv2.morphologyEx(sub,cv2.MORPH_CLOSE,np.ones((3,3),np.uint8))
    cs,_=cv2.findContours(sub,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)
    r=[]
    for c in cs:
        if cv2.contourArea(c)<minA: continue
        a=cv2.approxPolyDP(c,eps,True).reshape(-1,2)+[x0,y0]; r.append(a)
    return r
for k,box in quads.items():
    if k=='tin': layers=[('#a52a22',m('red','mid','dark','cream','hole','white','grey'),300,1.6),('#c8403a',m('red'),150,1.6),('#7a1c14',m('dark'),150,1.6),('#fbf0d8',m('cream','hole','white','grey'),300,1.4),('#3b1a10',m('hole'),8,.8)]
    else: layers=[('#d6d0c6',m('white','grey','cream'),30,1.4),('#ffffff',m('white','cream'),30,1.4)]
    sil=cont(layers[0][1],box,30,2); allp=np.vstack(sil); cx,cy=(allp.min(0)+allp.max(0))/2; sz=(allp.max(0)-allp.min(0)).max()
    L=[]
    for col,mask,minA,eps in layers:
        for a in cont(mask,box,minA,eps):
            L.append([col,[round(float(v),3) for p in a for v in ((p[0]-cx)/sz,(p[1]-cy)/sz)]])
    out[k]=L; print(k,len(L),sum(len(l[1])//2 for l in L),file=sys.stderr)
json.dump(out,open(sys.argv[2],'w'),separators=(',',':'))
# preview
S=512;pv=np.zeros((S,S*4,3),np.uint8);pv[:]=(60,110,160)
for i,k in enumerate(quads):
    for col,pts in out[k]:
        c=tuple(int(col[j:j+2],16) for j in (5,3,1)); a=(np.array(pts).reshape(-1,2)*400+[S/2+i*S,S/2]).astype(np.int32)
        cv2.fillPoly(pv,[a],c,cv2.LINE_AA)
cv2.imwrite(sys.argv[3],pv)
