# Saca de la escena lo que necesita el mapa: la forma de las calles, su linea central (con la anchura en cada punto) y las manzanas. Escribe datos/mapa.json
import json,base64,zlib,math,sys
import numpy as np, cv2
from shapely.geometry import *
from shapely.ops import polygonize,unary_union
from skimage.morphology import skeletonize
from scipy.ndimage import distance_transform_edt as DT
E=json.loads(zlib.decompress(base64.b64decode(open('datos/escena.txt','rb').read()),47))
X0,X1,Y0,Y1=-150,372,-218,150; P=.25; W,H_=int((X1-X0)/P),int((Y1-Y0)/P)
px=lambda r:np.round(np.array([[(x-X0)/P-.5,(Y1-y)/P-.5] for x,y in r])*16).astype(np.int32)
def tris(k):
    for t in E['suelo'][k]:
        t=t[1:] if len(t)%3 else t; n=len(t)//3
        yield [(t[3*i],t[3*i+1]) for i in range(n)]
piso=np.zeros((H_,W),np.uint8)
for k in ('losas','cemento','asfalto','rojas','acera','plaza','empedrado','paseo','enlosado','terrizo','bascula','parque','rosa','cancha','caucho1','caucho2'):
    for t in tris(k): cv2.fillPoly(piso,[px(t)],1,shift=4)
anda=np.zeros((H_,W),np.uint8)
for p in polygonize(unary_union([LineString(s) for s in E['choque']])):
    if p.area>60000:
        q=[px(p.exterior.coords)]+[px(i.coords) for i in p.interiors]; cv2.fillPoly(anda,q,1,shift=4)
casa=np.zeros((H_,W),np.uint8)
for c in E['casas']:
    for g in c['g']: cv2.fillPoly(casa,[px(r) for r in g],1,shift=4)
piso=cv2.morphologyEx(piso,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8)); piso[casa>0]=0
calle=cv2.morphologyEx(piso,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5)))
# --- linea central: esqueleto de la calle, sin ramitas ---
m=(calle&anda); m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))&(1-casa)
n,lab,st,_=cv2.connectedComponentsWithStats(1-m,connectivity=4)            # jardineras, arboles y bancos no parten la calle
for i in range(1,n):
    if st[i,4]*P*P<60: m[lab==i]=1
n,lab,st,_=cv2.connectedComponentsWithStats(m,connectivity=8)
for i in range(1,n):
    if st[i,4]*P*P<400: m[lab==i]=0
g=cv2.GaussianBlur(m.astype(np.float32),(0,0),4)>.5; d=DT(g)*P; dr=DT(m)*P; sk=skeletonize(g)
V=[(a,b) for a in(-1,0,1) for b in(-1,0,1) if a or b]
def grafo(S):
    S=set(S); ve=lambda p:[(p[0]+a,p[1]+b) for a,b in V if (p[0]+a,p[1]+b) in S and not(a and b and ((p[0]+a,p[1]) in S or (p[0],p[1]+b) in S))]
    N={p for p in S if len(ve(p))!=2}; A=[]; vis=set()
    for p in N:
        for q in ve(p):
            if (p,q) in vis: continue
            c=[p,q]
            while c[-1] not in N:
                z=[r for r in ve(c[-1]) if r!=c[-2]]
                if not z: break
                c.append(z[0])
            vis.add((p,q)); vis.add((c[-1],c[-2])); A.append(c)
    return A,ve
S={tuple(p) for p in np.argwhere(sk)}
for _ in range(6):
    A,ve=grafo(S); q=0
    for c in A:
        l=sum(math.dist(a,b) for a,b in zip(c,c[1:]))*P
        for c2 in (c,c[::-1]):
            if len(ve(c2[0]))<=1 and len(ve(c2[-1]))>2 and l<d[c2[-1]]*1.15+3: S-=set(c2[:-1]); q+=1; break
    if not q: break
A,_=grafo(S); ejes=[]
for c in A:
    p=np.array([(X0+(b+.5)*P,Y1-(a+.5)*P) for a,b in c]); l=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]
    if l[-1]<3: continue
    k=max(2,round(l[-1]/.5)+1); u=np.linspace(0,l[-1],k); q=np.c_[np.interp(u,l,p[:,0]),np.interp(u,l,p[:,1])]
    for _ in range(40): q[1:-1]=q[1:-1]*.5+(q[:-2]+q[2:])*.25
    q=q[np.unique(np.r_[np.arange(0,k,4),k-1])]
    ejes.append([[round(float(x),1),round(float(y),1),round(float(2*dr[min(H_-1,int((Y1-y)/P)),min(W-1,int((x-X0)/P))]),1)] for x,y in q])
def formas(M,tol,minimo,huecos=True):
    cs,h=cv2.findContours(M,cv2.RETR_CCOMP if huecos else cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); o=[]
    for c in cs:
        if cv2.contourArea(c)*P*P<minimo: continue
        c=cv2.approxPolyDP(c,tol/P,True)[:,0,:]; o.append([[round(X0+(a+.5)*P,1),round(Y1-(b+.5)*P,1)] for a,b in c.tolist()])
    return o
casco=cv2.morphologyEx(((calle&(DT(1-casa)*P<22))|casa).astype(np.uint8),cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(61,61)))
R={'_ayuda':'Lo escribe herramientas/07_mapa.py. calle: contornos de lo pavimentado (los de dentro son huecos); casco: suelo del pueblo; ejes: linea central de cada calle, [x, y, anchura]','calle':formas(calle,.35,12),'casco':formas(casco,.8,200,False),'ejes':ejes}
json.dump(R,open('datos/mapa.json','w'),separators=(',',':'))
print('ejes',len(ejes),'metros',round(sum(math.dist(a[:2],b[:2]) for e in ejes for a,b in zip(e,e[1:]))),'calle',len(R['calle']),'casco',len(R['casco']),'bytes',len(json.dumps(R,separators=(',',':'))))
if len(sys.argv)>1:
    im=np.full((H_,W,3),(200,229,223),np.uint8); cv2.fillPoly(im,[px(r) for r in R['casco']],(216,233,241),shift=4); cv2.fillPoly(im,[px(r) for r in R['calle']],(255,255,255),shift=4); im[casa>0]=(180,205,220)
    for e in ejes: cv2.polylines(im,[px([v[:2] for v in e])],False,(200,60,20),3,shift=4); [cv2.circle(im,tuple(px([v[:2]])[0]//16),7,(0,0,220),-1) for v in(e[0],e[-1])]
    cv2.imwrite('/tmp/m.png',im)
