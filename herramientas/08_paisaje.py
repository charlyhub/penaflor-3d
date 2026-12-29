# Vegetacion y clase de terreno de los alrededores, sacadas de la foto aerea oficial (PNOA, IGN) y de las parcelas del Catastro.
# Uso: python3 herramientas/08_paisaje.py [carpeta foto-aerea] [foto lejana 3200 m]
# Deja src/texturas/terreno.webp (2 m por punto: rojo = direccion de la parcela, verde = clase, azul = verdor) y datos/paisaje.json (matas y arboles)
import json,base64,gzip,math,sys,zlib
from pathlib import Path
import numpy as np,cv2
R=Path(__file__).resolve().parents[1]; F=Path(sys.argv[1] if len(sys.argv)>1 else R/'datos/original/foto-aerea'); L=sys.argv[2] if len(sys.argv)>2 else None
E=json.loads(zlib.decompress(base64.b64decode((R/'datos/escena.txt').read_bytes()),47))
W,Hh,X0,Y1=1800,1400,-680,900
fo=np.vstack([np.hstack([cv2.imread(str(F/f'pnoa_{x}_{y}.jpg')) for x in(334300,335200)]) for y in(4619850,4619150)]); m1=cv2.resize(fo,(W,Hh),interpolation=cv2.INTER_AREA)      # un metro por punto
def clases(im,s):
    g=cv2.GaussianBlur(im,(0,0),s).astype(np.float32); b,gg,r=g[...,0],g[...,1],g[...,2]; lum=.114*b+.587*gg+.299*r
    verdor=(gg-(r+b)/2)/(lum+8); calido=(r-b)/(lum+8)
    return lum,verdor,calido
lum,ver,cal=clases(m1,1.2); fino=cv2.absdiff(cv2.cvtColor(m1,cv2.COLOR_BGR2GRAY),cv2.GaussianBlur(cv2.cvtColor(m1,cv2.COLOR_BGR2GRAY),(0,0),4)).astype(np.float32); rug=cv2.GaussianBlur(fino,(0,0),5)
pinta=lambda T,k=1,f=1:[cv2.fillPoly(T,[np.int32([[(t[i]-X0)*k,(Y1-t[i+1])*k] for i in(0,3,6)])],f) for t in SU]
otro=np.zeros((Hh,W),np.uint8)
for k in E['suelo']:
    if k not in('campo','prado','orilla'): SU=E['suelo'][k]; pinta(otro)
for c in E['casas']:
    for g in c['g']: cv2.fillPoly(otro,[np.int32([[p[0]-X0,Y1-p[1]] for p in g[0]])],1)
for t in E['tapias']: cv2.line(otro,(int(t[0]-X0),int(Y1-t[1])),(int(t[2]-X0),int(Y1-t[3])),1,2)
for c in E['bajada']['ejes']: cv2.polylines(otro,[np.int32([[p[0]-X0,Y1-p[1]] for p in c[1]])],False,1,int(c[0]+3))
libre=(cv2.dilate(otro,np.ones((3,3),np.uint8))==0)
# lo oscuro y verdoso es mata o arbol (la sombra tira a azul: tambien cuenta, porque es la de la propia mata)
mata=((lum<104)&(ver>-.02)&(rug>3.2))|((lum<88)&(cal<.12)&(rug>2.5)); mata=cv2.morphologyEx((mata&libre).astype(np.uint8),cv2.MORPH_OPEN,np.ones((2,2),np.uint8))
gn,gl,gs,_=cv2.connectedComponentsWithStats(cv2.morphologyEx(mata,cv2.MORPH_CLOSE,np.ones((3,3),np.uint8))); grande=np.isin(gl,np.nonzero(gs[:,4]>420)[0][1:])      # manchas grandes: arboleda; sueltas: matas
# direccion de cada parcela: la de su lado mas largo
FINCAS=[]; ang=np.zeros((Hh//2,W//2),np.uint8); lab=np.zeros((Hh//2,W//2),np.uint8)
for p in json.loads((R/'datos/parcelas.json').read_text()):
    g=p['g']
    for c in (g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]):
        r=np.array([q[:2] for q in c[0]]); 
        if r[:,0].max()<X0 or r[:,0].min()>X0+W or r[:,1].min()>Y1 or r[:,1].max()<Y1-Hh: continue
        d=np.diff(np.vstack([r,r[:1]]),axis=0); l=np.hypot(*d.T); a=np.arctan2(d[:,1],d[:,0]); s=(l*np.exp(2j*a)*l).sum(); q=(np.angle(s)/2)%math.pi
        P=[np.int32(np.stack([(r[:,0]-X0)/2,(Y1-r[:,1])/2],1))]; cv2.fillPoly(ang,P,int(q/math.pi*255)); FINCAS.append(P); cv2.fillPoly(lab,P,1 if cv2.contourArea(P[0].astype(np.float32))*4>4000 else 0)
b2=lambda a:cv2.resize(a.astype(np.float32),(W//2,Hh//2),interpolation=cv2.INTER_AREA)
lb=b2(libre)>.6; lm,vr,cl,ru=b2(lum),b2(ver),b2(cal),b2(rug)
clase=np.zeros_like(ang); clase[lb]=90                                      # pasto y ladera
arado=lb&(lab>0)&(ru<5.5)&(b2(mata)<.1)&(vr<.03); arado=cv2.morphologyEx(arado.astype(np.uint8),cv2.MORPH_OPEN,np.ones((9,9),np.uint8))>0; clase[arado]=170      # labor: liso y dentro de una finca grande
num=np.zeros((Hh//2,W//2),np.int32); mb=b2(mata)
for n_,P in enumerate(FINCAS,1): cv2.fillPoly(num,P,n_)
for n_ in range(1,len(FINCAS)+1):                                           # y si casi toda la finca es de labor, la finca entera
    k=(num==n_)&lb
    if k.sum()>800 and np.median(ru[k])<6.5 and mb[k].mean()<.05 and np.median(vr[k])<.045 and arado[k].mean()>.18: clase[k&(mb<.2)]=170
clase[(cv2.GaussianBlur(b2(mata),(0,0),1)>.35)&lb]=250                      # matorral
T=np.dstack([(np.clip(vr*700+90,0,255)//24*24).astype(np.uint8),clase,ang]); cv2.imwrite(str(R/'src/texturas/terreno.webp'),T,[cv2.IMWRITE_WEBP_QUALITY,101])
# ---- matas y arboles: uno por hueco en manchas; el tamano sale del ancho de la mancha ----
dt=cv2.distanceTransform(mata,cv2.DIST_L2,5); rg=np.random.default_rng(11); S=[]
BQ=[(q[0],q[1]) for q in E['bajada']['bosque']]+[(a[0],a[1]) for a in E['bajada']['arboles']]; bo=np.zeros((Hh,W),np.uint8); [cv2.circle(bo,(int(x-X0),int(Y1-y)),6,1,-1) for x,y in BQ]
for y in np.arange(0,Hh,3.1):
    for x in np.arange(0,W,3.1):
        px,py=x+rg.uniform(-1.3,1.3),y+rg.uniform(-1.3,1.3); i,j=int(px),int(py)
        if not(0<=i<W and 0<=j<Hh) or not mata[j,i] or bo[j,i] or not libre[j,i]: continue
        d=dt[j,i]
        gr=grande[j,i] and ver[j,i]>-.005 and d>1.4 and not(-160<px+X0<60 and -230<Y1-py<190)      # en los recuestos del pueblo son matas
        if gr and (rg.random()<.62): continue
        tipo=0 if not gr else 2 if px+X0>20 and Y1-py>235 or px+X0>250 else 1
        S.append((px+X0,Y1-py,min(255,int((.55+min(d,5)*.42)*rg.uniform(.75,1.25)*50)),int(np.clip(vr[j//2,i//2]*600+100,0,255)),tipo))
print('matas',len(S),'arboles',sum(s[4]>0 for s in S),'labor %.0f%%'%(100*(clase==170).mean()),'campo %.0f%%'%(100*lb.mean()))
Lj=[]
if L:
    im=cv2.resize(cv2.imread(L),(1600,1600),interpolation=cv2.INTER_AREA); lu,ve,ca=clases(im,.8); mm=((lu<92)&(ca<.16)).astype(np.uint8); mm=cv2.morphologyEx(mm,cv2.MORPH_OPEN,np.ones((2,2),np.uint8)); dl=cv2.distanceTransform(mm,cv2.DIST_L2,5)
    for y in np.arange(0,1600,3.6):
        for x in np.arange(0,1600,3.6):
            px,py=x+rg.uniform(-1.5,1.5),y+rg.uniform(-1.5,1.5); i,j=int(px),int(py); u,v=px*2-1480,1750-py*2
            if not(0<=i<1600 and 0<=j<1600) or not mm[j,i] or (X0<u<X0+W and Y1-Hh<v<Y1) or max(abs(u),abs(v-150))>1420: continue
            Lj.append((u,v,min(255,int((1.6+min(dl[j,i],4)*.5)*rg.uniform(.8,1.3)*50)),100,3))
    print('lejos',len(Lj))
def paq(V): a=np.array([[round((x+2000)*10),round((y+2000)*10)] for x,y,*_ in V],np.uint16); t=np.array([[r,c,t] for _,_,r,c,t in V],np.uint8); return base64.b64encode(a.tobytes()+t.tobytes()).decode()
(R/'datos/paisaje.json').write_text(json.dumps({'_ayuda':'Lo escribe herramientas/08_paisaje.py. Matas y arboles vistos en la foto aerea: x,y en decimetros (+2000 m) y luego radio (1/50 m), verdor y tipo (0 mata, 1 arbol de ribera, 2 pino, 3 lejana)','fuente':'PNOA maxima actualidad, IGN (CC-BY 4.0)','cerca':[len(S),paq(S)],'lejos':[len(Lj),paq(Lj)]}))
v=m1.copy(); v[mata>0]=(0,0,255); [cv2.circle(v,(int(s[0]-X0),int(Y1-s[1])),max(1,s[2]//50),(0,255,0) if not s[4] else (255,120,0) if s[4]==1 else (0,220,255),1) for s in S]; cv2.imwrite('/tmp/mata.jpg',v); cv2.imwrite('/tmp/clase.png',np.dstack([clase]*3))
