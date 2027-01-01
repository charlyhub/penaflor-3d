# Traza los circuitos del coche sobre los choques reales del mapa. Escribe src/carreras/circuitos.json
# uso: python3 herramientas/06_circuitos.py [id ...]      con nombres, solo rehace esos y deja los demas como estan (sus tiempos y retos dependen del trazado)
import sys,json,gzip,base64,math,heapq,numpy as np,cv2
from pathlib import Path
from scipy.spatial import cKDTree
R=Path(__file__).resolve().parent.parent
E=json.loads(gzip.decompress(base64.b64decode((R/'datos/escena.txt').read_text()))); S=E['choque']
an=[]; 
for a,b in S:
    if an and math.dist(an[-1][-1],a)<1e-6: an[-1].append(b)
    else: an.append([a,b])
X0,Y1,P,NX,NY=-150,160,.25,1600,1520
M=np.zeros((NY,NX),np.uint8); cv2.fillPoly(M,[np.int32([((x-X0)/P*16,(Y1-y)/P*16) for x,y in r]) for r in an],1,shift=4)
den=[]
for a,b in S:
    n=max(1,int(math.dist(a,b)/.1)); den+=[(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n) for i in range(n+1)]
den+=[(-28.4+.5*math.cos(i),6.4+.5*math.sin(i)) for i in range(7)]; TP=cKDTree(den)
# los bordillos paran al coche: cuentan como pared, y solo se cruzan si no hay otro sitio
bo=[]
for r in [q for g in E['bordillo'] for q in g]:
    for a,b in zip(r,r[1:]+r[:1]):
        n=max(1,int(math.dist(a,b)/.1)); bo+=[(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n) for i in range(n+1)]
TB=cKDTree(bo); T=cKDTree(den+bo)
yy,xx=np.mgrid[0:NY,0:NX]; gx=X0+(xx+.5)*P; gy=Y1-(yy+.5)*P; cl=np.zeros((NY,NX)); q=M>0; cl[q]=T.query(np.c_[gx[q],gy[q]])[0]; cp=np.zeros((NY,NX)); cp[q]=TP.query(np.c_[gx[q],gy[q]])[0]
coste=np.where(q&(cp>.6),1+4*np.maximum(0,2.1-cl)**2+np.where(cl<.45,60,0),np.inf)
coste[[0,-1]]=np.inf; coste[:,[0,-1]]=np.inf
_j,_i=np.where(cl>1.2); sit=list(zip(_j.tolist(),_i.tolist())); TS=cKDTree(np.c_[X0+(_i+.5)*P,Y1-(_j+.5)*P])      # cada sitio, al hueco libre mas cercano
suave=cv2.GaussianBlur(cl,(0,0),1.6)
def camino(a,b):
    f=lambda p:sit[int(TS.query((p[0],p[1]))[1])]; s,t=f(a),f(b); D={s:0}; A={}; H=[(0,s)]
    while H:
        _,u=heapq.heappop(H)
        if u==t: break
        for dj,di in((0,1),(1,0),(0,-1),(-1,0),(1,1),(1,-1),(-1,1),(-1,-1)):
            v=(u[0]+dj,u[1]+di); c=coste[v]
            if c==np.inf: continue
            n=D[u]+c*math.hypot(dj,di)
            if n<D.get(v,1e18): D[v]=n; A[v]=u; heapq.heappush(H,(n+math.dist(v,t),v))
    else: raise SystemExit(f'SIN PASO {a} {b}')
    r=[t]
    while r[-1]!=s: r.append(A[r[-1]])
    return [(X0+(i+.5)*P,Y1-(j+.5)*P) for j,i in r[::-1]]
def reparte(L,paso,cerrado=True):
    L=np.array(list(L)+([L[0]] if cerrado else [])); d=np.r_[0,np.cumsum(np.hypot(*np.diff(L,axis=0).T))]; n=max(3,round(d[-1]/paso)); u=np.linspace(0,d[-1],n,endpoint=not cerrado); return np.c_[np.interp(u,d,L[:,0]),np.interp(u,d,L[:,1])],d[-1]
def alisa(L,fijo):                                      # banda elastica: curvas redondas sin arrimarse a las paredes
    for v in range(600):
        if v%60==0:
            L,_=reparte(L,1.); fj=np.array([any(math.dist(p,a)<r for a,r in fijo) for p in L]) if fijo else np.zeros(len(L),bool)
        a2=(np.roll(L,1,0)+np.roll(L,-1,0))/2; a4=(np.roll(L,2,0)+np.roll(L,-2,0))/2; m=.6*(a2-L)+.12*(a4-L)
        jx=np.clip(((L[:,0]-X0)/P).astype(int),3,NX-4); jy=np.clip(((Y1-L[:,1])/P).astype(int),3,NY-4); d=T.query(L)[0]; m+=np.c_[suave[jy,jx+2]-suave[jy,jx-2],suave[jy-2,jx]-suave[jy+2,jx]]*np.clip(2.1-d,0,1.4)[:,None]*.45
        m[fj]=0; L=L+m
    return L
C=json.loads((R/'datos/circuitos.json').read_text(encoding='utf-8')); sal=[]; hechos={c['id']:c for c in json.loads((R/'src/carreras/circuitos.json').read_text())}
cruces=lambda c:{'cruces':[{**t,'vallas':[[[x,-y] for x,y in v] for v in t['vallas']]} for t in c['cruces']]} if c.get('cruces') else {}
for c in C['circuitos']:
    if sys.argv[1:] and c['id'] not in sys.argv[1:]: sal.append({**{k:v for k,v in hechos[c['id']].items() if k!='cruces'},**cruces(c)}); continue
    L=[]; W=c['pasa']; fijo=[]
    for a,b in zip(W,W[1:]+W[:1]):
        if len(a)>2 and a[2]=='salto': L+=[(a[0]+(b[0]-a[0])*t/12,a[1]+(b[1]-a[1])*t/12) for t in range(12)]; m=((a[0]+b[0])/2,(a[1]+b[1])/2); fijo.append((m,math.dist(a[:2],b[:2])/2+.3))
        else: L+=camino(a,b)[:-1]
        if len(a)>2 and a[2]=='fija': fijo.append((a[:2],1.3))      # la curva no se mueve de ahi al redondear
    L=alisa(L,fijo); L,l=reparte(L,1.); d,_=T.query(L); dv=np.array([M[int((Y1-y)/P),int((x-X0)/P)] for x,y in L]); fj=np.array([any(math.dist(p,a)<r+1 for a,r in fijo) for p in L]) if fijo else np.zeros(len(L),bool)
    a,b,e=np.roll(L,2,0),L,np.roll(L,-2,0); cr=np.abs((b-a)[:,0]*(e-a)[:,1]-(b-a)[:,1]*(e-a)[:,0])*2; ra=np.hypot(*(b-a).T)*np.hypot(*(e-b).T)*np.hypot(*(e-a).T)/np.maximum(cr,1e-6)
    print(c['id'],round(l),'m; radio min',round(ra.min(),1),'en',L[ra.argmin()].round(),'; hueco min',round(d[~fj].min(),2),'en',L[~fj][d[~fj].argmin()].round(),'; fuera',int((dv[~fj]==0).sum()))
    ra_=[]; zo=[]
    for a_,b_ in zip(W,W[1:]+W[:1]):
        if not(len(a_)>2 and a_[2]=='salto'): continue
        o=a_[3]; l_=math.dist(a_[:2],b_[:2]); t=((b_[0]-a_[0])/l_,(b_[1]-a_[1])/l_); co=[]
        for (px,py),(qx,qy) in S:
            D=t[0]*(qy-py)-t[1]*(qx-px)
            if abs(D)<1e-9: continue
            u=((px-a_[0])*(qy-py)-(py-a_[1])*(qx-px))/D; v=((px-a_[0])*t[1]-(py-a_[1])*t[0])/D
            if 0<=v<=1 and 0<u<l_: co.append(u)
        co.sort(); n_,f_=co[0],co[-1]; medio=o['ancho']/2; sale=n_-.42; print('  salto: pretil de',round(n_,2),'a',round(f_,2),'m')
        x,y=a_[0]+t[0]*(sale-o['largo']),a_[1]+t[1]*(sale-o['largo']); ra_.append(dict(x=round(x,2),z=round(-y,2),fx=round(t[0],4),fz=round(-t[1],4),largo=o['largo'],ancho=o['ancho'],alto=o['alto'],cae=1)); m_=(n_+f_)/2; zo.append(dict(x=round(a_[0]+t[0]*m_,2),z=round(-a_[1]-t[1]*m_,2),r=2.2,y=o['tapa']))
    for o in c['saltos']:
        k=int(np.argmin(np.hypot(L[:,0]-o['en'][0],L[:,1]-o['en'][1]))); e_=L[(k+3)%len(L)]-L[k]; e_/=np.hypot(*e_); ra_.append(dict(x=round(L[k][0],2),z=round(-L[k][1],2),fx=round(e_[0],4),fz=round(-e_[1],4),largo=o['largo'],ancho=o['ancho'],alto=o['alto'],**({'lanza':1} if o.get('lanza') else {})))
    sal.append(dict(id=c['id'],nombre=c['nombre'],lema=c['lema'],metros=round(l),rampas=ra_,pretiles=zo,a=[round(float(min(2,max(.9,v-.15))),2) for v in d],p=[[round(x,2),round(-y,2)] for x,y in L],**cruces(c)))
(R/'src/carreras/circuitos.json').write_text(json.dumps(sal,ensure_ascii=False,separators=(',',':')))
