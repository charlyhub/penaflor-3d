"""Junta Catastro + fichas de pared y calcula muros, tejados y suelo. Uso: 04_escena.py carpeta_proyecto"""
import sys, json, math, zlib
from collections import Counter
from pathlib import Path
import numpy as np
from shapely.geometry import Polygon, LineString, Point, box, MultiPolygon, shape
from shapely.ops import unary_union
from shapely import constrained_delaunay_triangles, set_precision
R=Path(sys.argv[1]); OX,OY=334980,4619650
import cv2
from PIL import Image
from shapely.prepared import prep
from shapely.strtree import STRtree
ORI=Path(sys.argv[2])                                # carpeta con la foto aerea original
F=json.loads((R/'datos/fachadas/calle-hospital.json').read_text(encoding='utf-8'))
C=[c for c in json.loads((R/'datos/casas.json').read_text(encoding='utf-8'))['casas']]
for c in C:                                          # el Catastro va atrasado aqui: la foto del vecino manda (Ronda de Sanchuelo)
    k_=lambda *q:[[x+334980,y+4619650] for x,y in q]
    if c['n']==82:
        c['contorno']=[{'fuera':k_((-20.8,81.9),(-21.7,84.7),(-12,90.4),(-10.5,87.7),(-8.1,83.3),(-7.8,82.7),(-15.8,78.7),(-22.3,75.5),(-24.2,80)),'huecos':[]}]
        c['partes']=[{'plantas':2,'poligonos':[{'fuera':k_((-20.8,81.9),(-10.5,87.7),(-8.1,83.3),(-7.8,82.7),(-15.8,78.7),(-22.3,75.5),(-24.2,80)),'huecos':[]}]},{'plantas':1,'poligonos':[{'fuera':k_((-20.8,81.9),(-21.7,84.7),(-12,90.4),(-10.5,87.7)),'huecos':[]}]}]
    if c['n']==72:
        a_,b_=(-7.38,89.98),(-10.72,88.1)
        c['contorno'][0]={'fuera':k_((-8.65,92.29),(-.83,96.82),(1.33,92.11),(2.63,89.31),(-4.69,85.06),(-4.24,84.24),(-7.69,82.57),(-7.78,82.73),b_,a_),'huecos':[]}
        c['partes'][1]['poligonos']=[{'fuera':k_((-7.69,82.57),(-7.78,82.73),b_,a_,(-4.69,85.06),(-4.24,84.24)),'huecos':[]}]
MU={int(k):v for k,v in json.loads((R/'datos/fachadas/muros.json').read_text(encoding='utf-8')).items()}
OTRAS=[json.loads(q.read_text(encoding='utf-8')) for q in sorted((R/'datos/fachadas').glob('calle-*.json')) if q.name!='calle-hospital.json']
FN=[f for o in OTRAS for f in o['paredes']]; ALF={int(k):v for o in OTRAS for k,v in o['altos'].items()}; PIN={n for o in OTRAS for n in o.get('pinon',[])}
JUN={int(k):v for o in OTRAS for k,v in o.get('juntas',{}).items()}   # dos casas bajo el mismo tejado
TRO={int(k):v for o in OTRAS for k,v in o.get('trozos',{}).items()}   # parte de una casa con otra altura: x0,y0,x1,y1,alto
CORT={int(k):v for o in OTRAS for k,v in o.get('cortes',{}).items()}
CORF={int(k):[f for f in o['paredes'] if f['casa']==int(k)] for o in OTRAS for k in o.get('cortes',{})}      # las fachadas de esa misma calle, que son las que miden los cortes
PAR=[(p['ref'],shape(p['g']).buffer(0)) for p in json.loads((R/'datos/parcelas.json').read_text())]
loc=lambda g:Polygon([(x-OX,y-OY) for x,y in g['fuera']],[[(x-OX,y-OY) for x,y in h] for h in g['huecos']]).buffer(0)
pols=lambda g:[q for q in getattr(g,'geoms',[g]) if q.geom_type=='Polygon' and q.area>.02]
for f in FN:                                         # las esquinas de cada ficha se ajustan a la esquina exacta del Catastro
    ve=[p for c in C if c['n']==f['casa'] for g in c['contorno'] for r in [loc(g).exterior,*loc(g).interiors] for p in r.coords]
    if ve:
        for e in 'ab':
            q=min(ve,key=lambda p:math.dist(p,f[e]))
            if math.dist(q,f[e])<.15: f[e]=[round(q[0],3),round(q[1],3)]
FAR=json.loads((R/'datos/faroles.json').read_text(encoding='utf-8'))
for n_,x_,y_,z_ in FAR['faroles']:
    f=min((f for f in F['paredes']+FN if f['casa']==n_),key=lambda f:LineString([f['a'],f['b']]).distance(Point(x_,y_))); f.setdefault('faroles',[]).append([round(max(.25,LineString([f['a'],f['b']]).project(Point(x_,y_))),2),z_])
AJT=json.loads((R/'datos/ajustes.json').read_text(encoding='utf-8')); AJ=AJT['retirar']; AEJ=AJT['ejes']
def mueve(x,y):                                      # calles que el plano dibuja demasiado estrechas
    dx=dy=0.
    for j in AJ:
        L=math.dist(j['a'],j['b']); t=((j['b'][0]-j['a'][0])/L,(j['b'][1]-j['a'][1])/L); n=(-t[1]*j['lado'],t[0]*j['lado']); q=(x-j['a'][0],y-j['a'][1]); u=q[0]*t[0]+q[1]*t[1]; d=q[0]*n[0]+q[1]*n[1]
        if -.45<d<j['fondo']:
            e=float(np.interp(u,*zip(*j['cuanto'])))*(1-max(0,d)/j['fondo']); dx+=n[0]*e; dy+=n[1]*e
    for j in AEJ:                                    # calles medidas: se abren por igual los dos lados del eje
        p=j['eje']; best=None; u0=0.
        for i,(a,b) in enumerate(zip(p,p[1:])):
            L=math.dist(a,b); t=((b[0]-a[0])/L,(b[1]-a[1])/L); q=(x-a[0],y-a[1]); u=q[0]*t[0]+q[1]*t[1]; v=u if (i==0 and u<0) or (i==len(p)-2 and u>L) else min(max(u,0),L); d=math.hypot(q[0]-t[0]*v,q[1]-t[1]*v)
            if best is None or d<best[0]-1e-9: best=(d,u0+v,(q[0]-t[0]*v)/(d or 1),(q[1]-t[1]*v)/(d or 1))
            u0+=L
        d,u,nx,ny=best
        if .3<d<j['fondo']:
            e=float(np.interp(u,*zip(*j['cuanto'])))*(1-max(0,d-j['real']/2)/j['fondo']); dx+=nx*e; dy+=ny*e
    return round(x+dx,3),round(y+dy,3)
_mv=mueve; _SG=[(tuple(f['a']),tuple(f['b']),_mv(*f['a']),_mv(*f['b'])) for f in F['paredes']+FN]
def mueve(x,y):                                      # lo que estaba en la linea de una fachada sigue en ella, para que la pared no asome por delante de sus ventanas
    m=None
    for a,b,A_,B_ in _SG:
        if min(a[0],b[0])-.2<x<max(a[0],b[0])+.2 and min(a[1],b[1])-.2<y<max(a[1],b[1])+.2:
            L=math.dist(a,b); t=((x-a[0])*(b[0]-a[0])+(y-a[1])*(b[1]-a[1]))/L/L
            if -.02<t*L<L+.02:
                d=((x-a[0])*(b[1]-a[1])-(y-a[1])*(b[0]-a[0]))/L
                if abs(d)<.15 and (m is None or abs(d)<abs(m[0])): m=(d,t,L,A_,B_)
    if m is None: return _mv(x,y)
    d,t,L,A_,B_=m; l=math.dist(A_,B_) or 1; n=((B_[1]-A_[1])/l,-(B_[0]-A_[0])/l)
    return round(A_[0]+(B_[0]-A_[0])*t+n[0]*d,3),round(A_[1]+(B_[1]-A_[1])*t+n[1]*d,3)
for c in C:
    for g in [*c['contorno'],*[q for p in c['partes'] for q in p['poligonos']]]:
        g['fuera']=[[a_+OX,b_+OY] for a_,b_ in (mueve(x-OX,y-OY) for x,y in g['fuera'])]; g['huecos']=[[[a_+OX,b_+OY] for a_,b_ in (mueve(x-OX,y-OY) for x,y in h)] for h in g['huecos']]
from shapely import transform as _tr
PAR=[(r,_tr(g,lambda P:np.array([mueve(*p) for p in P])).buffer(0)) for r,g in PAR]
for f in F['paredes']+FN:
    _l0=math.dist(f['a'],f['b'])
    for e in 'ab': f[e]=list(_mv(*f[e]))
    _k=math.dist(f['a'],f['b'])/_l0                 # si la fachada queda algo mas corta, sus huecos se arriman en proporcion
    if _k<.999: f['huecos']=[[q[0],round(q[1]*_k,3),round(q[2]*_k,3),*q[3:]] for q in f['huecos']]
TPS=json.loads((R/'datos/tapias.json').read_text(encoding='utf-8'));
for q_ in TPS['muros']: q_['a']=list(mueve(*q_['a'])); q_['b']=list(mueve(*q_['b']))
TPS['abrir']=[[list(mueve(*p)) for p in q] for q in TPS['abrir']]
for q_ in FAR['brazos']+FAR['postes']: q_[0],q_[1]=mueve(q_[0],q_[1])
CAB=[(-14.1,14.35),(-4.5,18.6),(-1.2,22.9),(-2.8,27.8),(-7.4,31.3),(-19.2,25.2)]      # cabecera de la iglesia: el Catastro da la linea de los contrafuertes; el muro va detras (foto de Wikimedia)
CONTR=[(-13.23,14.74,.41,-.912,1.65,1.3,8.5,10.9),(-4.5,18.6,.95,-.3,2.9,1.3,8.9,12.0),(-1.3,22.9,1,-.05,1.6,1.2,7.6,11.2),(-2.8,27.8,.72,.69,1.1,1.1,7.6,11.2)]   # x,y,direccion,vuelo,ancho,escalon,cima
def contr(x,y,a,b,v,w,*_): return Polygon([(x+b*w/2-a*.6,y-a*w/2-b*.6),(x+b*w/2+a*v,y-a*w/2+b*v),(x-b*w/2+a*v,y+a*w/2+b*v),(x-b*w/2-a*.6,y+a*w/2-b*.6)])
IGL=Polygon([(-13,12),(-.7,17.2),(.8,22.6),(-.3,25),(-2,29.1),(-7.4,31.6),(-7.4,31.3),(-14.1,14.35)]).difference(unary_union([Polygon(CAB)]+[contr(*q) for q in CONTR]).buffer(.05,join_style=2)); _ab=unary_union([IGL]+[Polygon(q) for q in TPS['abrir']]); PAR=[(r_,g.difference(_ab) if g.intersects(_ab) else g) for r_,g in PAR]   # entradas abiertas que el plano da por cerradas
def plano(a,b,alto,s,dentro):
    a,b=np.array(a,float),np.array(b,float); t=(b-a)/np.linalg.norm(b-a); n=np.array([-t[1],t[0]])
    if (np.array(dentro)-a)@n<0: n=-n
    return (alto-s*(a@n), s*n[0], s*n[1])          # z = k + gx x + gy y
z=lambda P,x,y:min(k+gx*x+gy*y for k,gx,gy in P)
def semiplano(c,gx,gy):                             # c+g.p<=0
    m=math.hypot(gx,gy)
    if m<1e-9: return box(-3000,-3000,3000,3000) if c<=1e-9 else Polygon()
    n=np.array([gx,gy])/m; p=-n*c/m; t=np.array([-n[1],n[0]]); L=4000
    return Polygon([p+t*L,p-t*L,p-t*L-n*L,p+t*L-n*L])
def regiones(pol,P):
    for i,p in enumerate(P):
        r=pol
        for j,q in enumerate(P):
            if i!=j: r=r.intersection(semiplano(p[0]-q[0]+(1e-7 if j<i else 0),p[1]-q[1],p[2]-q[2]))
        for g in pols(r): yield p,g
HECHOS=[]
def remates(te,otros):
    # [tipo,x1,y1,z1,x2,y2,z2]: tipo 0 = cumbrera o lima tesa, 1 = lima hoya, 2 = remate lateral
    G=[(t['p'],Polygon(t['g'][0],t['g'][1:]).buffer(0)) for t in te]; o=[]; TODO=unary_union([g.buffer(.02) for _,g in G]); Z=lambda p,q:p[0]+p[1]*q[0]+p[2]*q[1]
    def pon(k,p,a,b):
        a,b=a[:2],b[:2]; m=((a[0]+b[0])/2,(a[1]+b[1])/2); z=Z(p,m); d=math.dist(a,b)
        for x,y,z_,ux,uy,l in HECHOS:
            if abs(z-z_)<.35 and abs((m[0]-x)*uy-(m[1]-y)*ux)<.3 and abs((m[0]-x)*ux+(m[1]-y)*uy)<max(l,d)/2 and abs((b[0]-a[0])*uy-(b[1]-a[1])*ux)/d<.25: return
        HECHOS.append((*m,z,(b[0]-a[0])/d,(b[1]-a[1])/d,d)); o.append([k]+[round(v,3) for v in (*a,Z(p,a),*b,Z(p,b))])
    for i,(p,g) in enumerate(G):
        for q,h in G[:i]:
            if g.distance(h)>.02: continue
            l=g.exterior.intersection(h.buffer(.03))
            if l.is_empty: continue
            c=[x for s_ in getattr(l,'geoms',[l]) if s_.geom_type=='LineString' for x in s_.coords]
            if len(c)<2: continue
            c=np.array(c); d=c[:,None]-c[None]; u,v=np.unravel_index((d**2).sum(2).argmax(),(len(c),len(c))); a,b=tuple(map(float,c[u])),tuple(map(float,c[v])); L=math.dist(a,b)
            if L<.7 or abs(Z(p,a)-Z(q,a))>.12 or abs(Z(p,b)-Z(q,b))>.12: continue
            n=(-(b[1]-a[1])/L,(b[0]-a[0])/L); m=((a[0]+b[0])/2,(a[1]+b[1])/2)
            if g.distance(Point(m[0]+n[0]*.1,m[1]+n[1]*.1))>h.distance(Point(m[0]+n[0]*.1,m[1]+n[1]*.1)): n=(-n[0],-n[1])
            dz=(p[1]-q[1])*n[0]+(p[2]-q[2])*n[1]                # n entra en g: si g baja mas que h, el pliegue sobresale
            if abs(dz)>.12: pon(0 if dz<0 else 1,p,a,b)
    for p,g in G:
        s_=math.hypot(p[1],p[2]); r=list(g.exterior.simplify(.03).coords)
        if s_<.05: continue
        for a,b in zip(r,r[1:]):
            L=math.dist(a,b)
            if L<.8: continue
            m=((a[0]+b[0])/2,(a[1]+b[1])/2); t=((b[0]-a[0])*p[1]+(b[1]-a[1])*p[2])/L/s_
            if TODO.boundary.distance(Point(m))>.06: continue
            if abs(t)>.6: pon(2,p,a,b)
            elif abs(t)<.2:                                         # borde alto de un tejado a un agua: caballete
                n=((b[1]-a[1])/L,-(b[0]-a[0])/L); n=n if not g.contains(Point(m[0]+n[0]*.1,m[1]+n[1]*.1)) else (-n[0],-n[1])
                if n[0]*p[1]+n[1]*p[2]>0: pon(0,p,a,b)
    return o
def perfil(a,b,P):
    a,b=np.array(a),np.array(b); T={0.,1.}
    v=[(k+gx*a[0]+gy*a[1],gx*(b-a)[0]+gy*(b-a)[1]) for k,gx,gy in P]
    for i in range(len(v)):
        for j in range(i):
            d=v[j][1]-v[i][1]
            if abs(d)>1e-6:
                t=(v[i][0]-v[j][0])/d
                if .001<t<.999: T.add(t)
    return [[round(t,4),round(min(c+m*t for c,m in v),3)] for t in sorted(T)]
import colorsys
def suave(h):                                        # los colores apuntados en pantalla salen fuertes con luz de sol
    v=[int(h[i:i+2],16)/255 for i in (1,3,5)]; a,l,b=colorsys.rgb_to_hls(*v); v=colorsys.hls_to_rgb(a,min(.95,l*.86+.14),b*.62); return '#'+''.join(f'{round(q*255):02x}' for q in v)
for v in MU.values():
    if v['color']!='#ffffff': v['color']=suave(v['color'])
    if 'zoc' in v and v['zoc'][2]!='#ffffff': v['zoc'][2]=suave(v['zoc'][2])
M=np.array(Image.open(R/'datos/mdt05.tif')).astype(np.float32)-839.6
M0=M.copy(); M=cv2.GaussianBlur(M,(0,0),1.3)                     # el original viene redondeado a 1 m
PRUEBA=Polygon([(-58,-12),(-60,30),(-35,36),(5,38),(28,-12),(21,-47),(-12,-50),(-36,-22)])
gx0,gy0=333500-OX,4621400-OY                         # esquina noroeste
for j in range(640):
    for i in range(640):
        x,y=gx0+5*i+2.5,gy0-5*j-2.5
        if -100<x<70 and -90<y<80:
            t=min(1,PRUEBA.distance(Point(x,y))/24); M[j,i]*=t*t*(3-2*t); M0[j,i]*=t*t*(3-2*t)
def Hg(x,y,M=M):                                     # relieve oficial, un punto cada 5 m
    u=(x-gx0)/5-.5; v=(gy0-y)/5-.5; i=int(u); j=int(v); u-=i; v-=j
    return float((M[j,i]*(1-u)+M[j,i+1]*u)*(1-v)+(M[j+1,i]*(1-u)+M[j+1,i+1]*u)*v)
# Calles llanas a lo ancho. El relieve oficial mezcla la calle con la ladera de al lado: aqui se da a cada calle la cota de su lado firme
PB=box(-690,-510,1130,910)
BJ=json.loads((R/'datos/bajada.json').read_text(encoding='utf-8'))
MIR=Polygon(BJ['mirador']).difference(unary_union([loc(g) for c in C for g in c['contorno']]).buffer(.02))
AMP=unary_union([Polygon(j['borde']+j['dentro']).buffer(0) for j in AJT['anadir']]).difference(unary_union([loc(g) for c in C for g in c['contorno']]).buffer(.02)); SINP=unary_union([LineString(j['borde']).buffer(.6) for j in AJT['anadir'] if not j['pretil']])      # suelo de calle que el plano da a las fincas
def suaviza(p):                                      # eje con curvas suaves
    p=np.array(p,float)
    for _ in range(3): p=np.vstack([p[:1],np.stack([p[:-1]*.75+p[1:]*.25,p[:-1]*.25+p[1:]*.75],1).reshape(-1,2),p[-1:]])
    return LineString(p)
EJES=[(n,k,w,suaviza(p)) for n,k,w,p in BJ['caminos']]; RECINTO=Polygon(BJ['piscina']['recinto'])
RON=json.loads((R/'datos/ronda.json').read_text(encoding='utf-8')); RM=LineString(RON['muro']); RB=LineString(RON['borde'])
RMN,RMS=(RM.parallel_offset(.1,q,join_style=2) for q in('left','right')); RMN,RMS=(LineString(sorted(l.coords,key=lambda p:RM.project(Point(p)))) for l in(RMN,RMS))
FRANJA=Polygon([*RMN.coords,*list(RB.coords)[::-1]]).buffer(0); NOR=Polygon([*RMS.coords,(46.2,150),(15,135),(-5,119),(-19,108),(-21.2,96.1),(-25.3,93.2),(-28.2,91)]).buffer(0)      # el paseo de abajo y la ladera: no son calle
ENTR=Polygon([(-12,90.4),(-8.65,92.3),(-7.38,89.98),(-10.72,88.1)])
CALLE=PB.difference(unary_union([g for r,g in PAR]+[loc(g) for c in C if c['n'] not in F['quitar'] for g in c['contorno']]).buffer(.02).buffer(-.02)).union(MIR).union(AMP).union(IGL).union(ENTR).difference(NOR).buffer(.01)
fx0,fy0,fnx,fny=-170,820,1290,1070                     # cuadricula fina de 1 m
FX,FY=np.meshgrid(fx0+np.arange(fnx),fy0-np.arange(fny))
def tabla(M):
    u=(FX-gx0)/5-.5; v=(gy0-FY)/5-.5; i=u.astype(int); j=v.astype(int); u=u-i; v=v-j
    return (M[j,i]*(1-u)+M[j,i+1]*u)*(1-v)+(M[j+1,i]*(1-u)+M[j+1,i+1]*u)*v
import shapely
nuc=unary_union([loc(g) for c in C if c['n'] not in F['quitar'] for g in c['contorno']]).buffer(15).buffer(-6)
nuc=unary_union([Polygon(g.exterior) for g in pols(nuc) if g.area>2500]+[MIR.buffer(1),AMP.buffer(1)])
ms=shapely.contains_xy(CALLE.intersection(nuc).buffer(.45),FX,FY)
base=tabla(M); fino=tabla(cv2.GaussianBlur(M0,(0,0),.55)).astype(np.float32)
disco=lambda r:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1))
m9=cv2.dilate(fino,disco(8)); m20=cv2.dilate(fino,disco(19)); t_=np.clip((m20-m9-1)/2,0,1)       # t=1: calle a media ladera; t=0: calle en el borde del llano
cota=np.where(ms,(m9-.3)*(1-t_)+fino*t_,0).astype(np.float64); cerca0=np.hypot(FX-(-14),FY-(-6))
for _ in range(260):                                 # se reparte solo por dentro de las calles, sin cruzar casas
    s=np.zeros_like(cota); n_=np.zeros_like(cota)
    for a,b in ((0,1),(0,-1),(1,1),(1,-1)):
        s+=np.roll(cota*ms,b,a); n_+=np.roll(ms,b,a)
    cota=np.where(ms,cota+.2*(s-n_*cota),0)
d_,lab=cv2.distanceTransformWithLabels((~ms).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
val=np.zeros(lab.max()+1); val[lab[ms]]=cota[ms]; q_=np.clip((d_-2.2)/5,0,1); q_=q_*q_*(3-2*q_)
bo=np.minimum.reduce([FX-fx0,fx0+fnx-1-FX,fy0-FY,FY-(fy0-fny+1)])/10; bo=np.clip(bo,0,1)
FF=(val[lab]*(1-q_)+base*q_)*bo+base*(1-bo)
muestraF=lambda x,y:cv2.remap(FF.astype(np.float32),np.float32([[x-fx0]]),np.float32([[fy0-y]]),cv2.INTER_LINEAR)[0,0]
for n_,k_,w_,e_ in EJES[::-1]:                       # caminos llanos a lo ancho, con la pendiente del terreno a lo largo
    n1=int(e_.length)+1; ss=np.linspace(0,e_.length,n1); zz=np.array([muestraF(*e_.interpolate(u).coords[0]) for u in ss])
    zz=cv2.GaussianBlur(np.pad(zz,30,mode='edge')[None].astype(np.float32),(0,0),5)[0][30:-30]
    m_=np.argwhere(shapely.contains_xy(e_.buffer(w_/2+5),FX,FY)&~ms); pp=shapely.points(FX[m_[:,0],m_[:,1]],FY[m_[:,0],m_[:,1]])
    d1=shapely.distance(e_,pp); u1=shapely.line_locate_point(e_,pp); q1=np.clip((d1-w_/2-.8)/4,0,1); q1=q1*q1*(3-2*q1)
    FF[m_[:,0],m_[:,1]]=np.interp(u1,ss,zz)*(1-q1)+FF[m_[:,0],m_[:,1]]*q1
pp=shapely.points(FX,FY); d1=shapely.distance(RECINTO,pp); ZP=float(np.median(FF[d1==0])); q1=np.clip((d1-1)/6,0,1); q1=np.where(shapely.distance(EJES[1][3],pp)<EJES[1][2]/2+1,1,q1); FF=ZP*(1-q1)+FF*q1
FI=np.round(FF*100).astype(int)
def H0(x,y):
    u=x-fx0; v=fy0-y; i=math.floor(u); j=math.floor(v)
    if i<0 or j<0 or i>fnx-2 or j>fny-2: return Hg(x,y)
    u-=i; v-=j; return float((FI[j,i]*(1-u)+FI[j,i+1]*u)*(1-v)+(FI[j+1,i]*(1-u)+FI[j+1,i+1]*u)*v)/100
# calle Triana: la de abajo queda por debajo del muro de contencion (igual en src/main.js)
TRI=json.loads((R/'datos/triana.json').read_text(encoding='utf-8')); TS=[]; s0_=0
for a_,b_ in zip(TRI['muro'],TRI['muro'][1:]): l_=math.dist(a_[:2],b_[:2]); TS.append((a_,b_,l_,s0_)); s0_+=l_
def enmuro(x,y):                                     # metro del muro, distancia (positiva hacia abajo) y desnivel ahi
    m=None
    for a,b,l,s0 in TS:
        tx,ty=(b[0]-a[0])/l,(b[1]-a[1])/l; q=max(0,min(l,(x-a[0])*tx+(y-a[1])*ty)); d=math.hypot(x-a[0]-tx*q,y-a[1]-ty*q)
        if m is None or d<m[0]-1e-9: m=(d,s0+q,(x-a[0])*ty-(y-a[1])*tx,a[2]+(b[2]-a[2])*q/l)
    return m
def cerca_r(L,x,y):                                  # tramo mas cercano: distancia (con signo, + a la izquierda), indice y fraccion
    m=None
    for i,(a,b) in enumerate(zip(L,L[1:])):
        dx,dy=b[0]-a[0],b[1]-a[1]; l=math.hypot(dx,dy); t=max(0,min(1,((x-a[0])*dx+(y-a[1])*dy)/l/l)); d=math.hypot(x-a[0]-dx*t,y-a[1]-dy*t)
        if m is None or d<m[0]-1e-9: m=(d,(y-a[1])*dx-(x-a[0])*dy,i,t)
    return m
def Hr(x,y,z):                                       # paseo bajo la Ronda de Sanchuelo (igual en src/main.js)
    if cerca_r(RON['muro'],x,y)[1]<=0: return z
    e=RON['escalera']; a,b,c=e['a'],e['b'],e['c']; l=math.dist(a,b); tx,ty=(b[0]-a[0])/l,(b[1]-a[1])/l; u=(x-a[0])*tx+(y-a[1])*ty; d=-(x-a[0])*ty+(y-a[1])*tx; k=0
    if .03<u<(c[0]-a[0])*tx+(c[1]-a[1])*ty+.02 and d<e['ancho']-.03: k=min(1,u/l)
    n=cerca_r(RON['borde'],x,y); q=min(1,n[0]/4.5) if n[1]>0 else 0; q=q*q*(3-2*q); _,_,i,t=cerca_r(RON['eje'],x,y); p=RON['eje'][i][2]*(1-t)+RON['eje'][i+1][2]*t
    if k: return p*(1-k)+H0(*b)*k
    return p*(1-q)+z*q
def H(x,y):
    z=H0(x,y)
    if -32<x<48 and 86<y<148: return Hr(x,y,z)
    if not(60<x<215 and -190<y<-40): return z
    d,s,la,D=enmuro(x,y)
    if la<=0 or d>45: return z
    for e0,an,e1 in TRI['escaleras']:
        if d<TRI['ancho_escalera']-.03 and e0+.03<s<e1-.03: return z-D*max(0,min(1,(s-e0-an)/(e1-e0-an)))
    return z-D*min(1,(45-d)/25)
def pmuro(s,d=0):                                    # punto a s metros a lo largo del muro y d metros hacia abajo
    a,b,l,s0=next(q for q in TS if s<=q[3]+q[2]+1e-6); tx,ty=(b[0]-a[0])/l,(b[1]-a[1])/l; return (a[0]+tx*(s-s0)+ty*d,a[1]+ty*(s-s0)-tx*d)
LT=LineString([q[:2] for q in TRI['muro']]); ESCT=[Polygon([pmuro(a,-.2),pmuro(c,-.2),pmuro(c,TRI['ancho_escalera']),pmuro(a,TRI['ancho_escalera'])]) for a,b,c in TRI['escaleras']]
HUEC=unary_union([Polygon([pmuro(a,-.6),pmuro(a+b,-.6),pmuro(a+b,.6),pmuro(a,.6)]) for a,b,c in TRI['escaleras']])
PIET=LT.buffer(.2,cap_style=2); OBST=unary_union([PIET.difference(HUEC)]+[LineString([pmuro(a,.1),pmuro(a,TRI['ancho_escalera']),pmuro(c,TRI['ancho_escalera'])]).buffer(.05,cap_style=2) for a,b,c in TRI['escaleras']]+[Point(q[:2]).buffer(.2,quad_segs=2) for q in TRI['arboles']+TRI['matas']+TRI['farola']])
SINS=unary_union([PIET,*ESCT])
FO=np.zeros((5600,7200,3),np.uint8)
for x in (334300,335200):
    for y in (4619150,4619850): FO[(4620550-y-700)*4:(4620550-y)*4,(x-334300)*4:(x-334300+900)*4]=cv2.imread(str(ORI/f'pnoa_{x}_{y}.jpg'))
LAB=cv2.cvtColor(FO,cv2.COLOR_BGR2LAB)
px=lambda x,y:((x+OX-334300)*4,(4620550-y-OY)*4)
def muestra(g,alto):                                 # color real del tejado en la foto (corrige su inclinacion)
    q=g.buffer(-.7); q=q if not q.is_empty else g; o=[]
    for p in pols(q):
        c=np.array([px(x-.09*alto,y+.21*alto) for x,y in p.exterior.coords]); a=np.floor(c.min(0)).astype(int); b=np.ceil(c.max(0)).astype(int)+1
        if a.min()<0 or b[0]>7200 or b[1]>5600: continue
        m=np.zeros((b[1]-a[1],b[0]-a[0]),np.uint8); cv2.fillPoly(m,[np.int32(np.round(c-a))],1); o.append(LAB[a[1]:b[1],a[0]:b[0]][m>0])
    return np.vstack(o).astype(float) if o else None
ALTA=np.abs(LAB[...,0].astype(np.float32)-cv2.GaussianBlur(LAB[...,0].astype(np.float32),(0,0),2.2))   # moteado: alto en teja vieja, bajo en teja nueva
MEDIA={'color':(.230,.157,.112),'nueva':(.279,.151,.109),'uralita':(.40,.405,.385)}                     # color medio de cada textura
def moteado(g,alto):
    q=g.buffer(-1); o=[]
    for p in pols(q):
        c=np.array([px(x-.09*alto,y+.21*alto) for x,y in p.exterior.coords]); a=np.floor(c.min(0)).astype(int); b=np.ceil(c.max(0)).astype(int)+1
        if a.min()<0 or b[0]>7200 or b[1]>5600: continue
        m=np.zeros((b[1]-a[1],b[0]-a[0]),np.uint8); cv2.fillPoly(m,[np.int32(np.round(c-a))],1); o.append(ALTA[a[1]:b[1],a[0]:b[0]][m>0])
    return float(np.median(np.concatenate(o))) if o and sum(map(len,o))>60 else 9.
def tinte(L,A,B,tipo):                               # del color de la foto (al sol) al de la teja, sin salirse de los tonos posibles
    cr=math.hypot(A-128,B-128); hu=math.degrees(math.atan2(B-128,A-128))
    if tipo=='uralita': L=np.clip(L,140,212); cr=min(cr,5)
    else: L=np.clip(L,150,200); cr=np.clip(cr*1.45,12,30); hu=np.clip(hu,41,72)
    c=np.float32([[[L/2.55,cr*math.cos(math.radians(hu)),cr*math.sin(math.radians(hu))]]]); rgb=np.clip(cv2.cvtColor(c,cv2.COLOR_LAB2RGB)[0,0],0,1)**2.2
    return [round(float(v),3) for v in rgb*FOTO/np.array(MEDIA[tipo])]
FOTO=.62; TIPOS=Counter()
CREF={'teja':None}
esp=[]                                              # cuerpos: dict(pol,planos,teja,muro,vuelo,casa)
def halves(g,alto,n,med):                           # diferencia de luz entre las dos aguas si la cumbrera va en ese sentido
    A=g.intersection(semiplano(-med,*n)); B=g.difference(semiplano(-med,*n)); a,b=muestra(A,alto) if A.area>4 else None,muestra(B,alto) if B.area>4 else None
    return 0 if a is None or b is None else abs(np.median(a[:,0])-np.median(b[:,0]))
def pie(g,cen):                                      # cota desde la que se mide la altura: la calle a la que da la casa
    b=g.boundary.intersection(CALLE.buffer(.7))
    if b.length<1.5: return H(*cen)
    n=max(4,int(b.length)); v=[H(*b.interpolate((i+.5)/n,normalized=True).coords[0]) for i in range(n)] if b.geom_type=='LineString' else [H(*q.interpolate(u).coords[0]) for q in getattr(b,'geoms',[b]) if q.length>.1 for u in np.arange(min(.5,q.length/2),q.length,1.)]
    return float(np.percentile(v,75))
def gen(casa,pol,alto,muro=None,teja=None,s=.3):
    mu=MU.get(casa)
    for g in pols(pol):
        if g.area<1.5: continue
        cen=g.representative_point().coords[0]; e=list(g.exterior.coords); lado=None
        for a,b in zip(e,e[1:]):                       # el lado mas largo que da a la calle
            l=math.dist(a,b); m=Point((a[0]+b[0])/2,(a[1]+b[1])/2)
            if l>2 and CALLE.distance(m)<.7 and (lado is None or l>lado[0]): lado=(l,a,b)
        if lado is None:
            r=list(g.minimum_rotated_rectangle.exterior.coords); lado=max((math.dist(a,b),a,b) for a,b in zip(r,r[1:]))
        t=np.array(lado[2])-np.array(lado[1]); t/=np.linalg.norm(t); C2=np.array(e); op=[]
        if casa in JUN: C2=np.vstack([C2]+[np.array(loc(q).exterior.coords) for c_ in C if c_['n']==JUN[casa] for q in c_['contorno']])
        for n in (np.array([-t[1],t[0]]),t):
            v=C2@n; op.append((halves(g,alto,n,(v.min()+v.max())/2),n,v.min(),v.max()))
        k=1 if casa in PIN else 0 if any(f['casa']==casa for f in FN) else 1 if op[1][0]>8 and op[1][0]>1.7*op[0][0] and op[1][3]-op[1][2]<14 else 0   # la foto manda si es clara
        _,n,v0,v1=op[k]; D=v1-v0; p=s if D<13 else .2 if D<20 else .14; z0=pie(g,cen)
        P=[(z0+alto-p*v0,p*n[0],p*n[1]),(z0+alto+p*v1,-p*n[0],-p*n[1])]
        esp.append(dict(casa=casa,pol=g,planos=P,teja=teja or 'auto',muro=muro or (mu['mat'] if mu else 'revoco'),color=None if muro else (mu['color'] if mu else None),zoc=None if muro else (mu or {}).get('zoc'),vuelo=.3,alto=alto))
def gen_antiguo(casa,pol,alto,muro=None,teja=None,s=.3):
    for g in pols(pol):
        if g.area<1.5: continue
        r=np.array(g.minimum_rotated_rectangle.exterior.coords)[:4]; l=[np.linalg.norm(r[(i+1)%4]-r[i]) for i in range(4)]; i=int(np.argmax(l))
        c=g.minimum_rotated_rectangle.centroid.coords[0]; h=zlib.crc32(f'{casa}{round(c[0])}'.encode())
        P=[plano(r[i],r[(i+1)%4],alto,s,c),plano(r[(i+2)%4],r[(i+3)%4],alto,s,c)]
        esp.append(dict(casa=casa,pol=g,planos=P,teja=teja or ['vieja','vieja','gris','roja'][h%4],muro=muro or ['g_adobe','g_crema','g_claro','g_ocre','g_gris'][h//7%5],vuelo=.25))
ALT={0:2.5,1:4.0,2:6.2,3:8.6}                         # medianas de lo medido
porcasa={}
for x in F['cuerpos']: porcasa.setdefault(x['casa'],[]).append(x)
ref={c['ref']:c for c in C}; mapa={c['n']:c for c in C}
SILOS=[]
for c in C:
    n=c['n']
    if n in F['quitar'] or n in (71,135,133,134): continue
    partes=[(i,p['plantas'],unary_union([loc(g) for g in p['poligonos']])) for i,p in enumerate(c['partes'])]
    for i,pl,pol in list(partes):                    # silos redondos
        if len(pol.exterior.coords if pol.geom_type=='Polygon' else [])>50:
            q=pol.centroid; ra=math.sqrt(pol.area/math.pi); SILOS.append([round(q.x,2),round(q.y,2),round(ra,2),9.0]); partes=[u for u in partes if u[0]!=i]
    if c['n'] not in porcasa:                        # las tiras de menos de 1,2 m se juntan con el cuerpo de al lado de las mismas plantas
        for q in sorted(partes,key=lambda q:q[2].area):
            if len(partes)<2 or not q[2].buffer(-.6).is_empty: continue
            v=max((r for r in partes if r[0]!=q[0] and r[1]==q[1]),key=lambda r:r[2].buffer(.05).intersection(q[2]).area,default=None)
            if v and v[2].distance(q[2])<.05: partes=[(r[0],r[1],unary_union([r[2],q[2]]).buffer(.02).buffer(-.02)) if r[0]==v[0] else r for r in partes if r[0]!=q[0]]
    usados=set()
    for x in porcasa.get(n,[]):
        if 'extra' in x:
            otros=unary_union([loc(g) for m in C if m['n']!=n for g in m['contorno']])
            pol=unary_union([p[2] for p in partes]+[g.difference(otros) for r,g in PAR if r==x['extra']]).buffer(.05).buffer(-.05); usados|={p[0] for p in partes}
        else: pol=partes[x['parte']][2]; usados.add(x['parte'])
        cen=pol.representative_point().coords[0]; A=x['aleros'][0]; P=[]
        for a in x['aleros']:
            p=plano(a['a'],a['b'],a['alto'],x['pend'],cen); P.append(p)
            if not a.get('sin_fondo'):
                k,gx,gy=p; P.append((a['alto']*2+x['pend']*x['fondo']-k,-gx,-gy))
        k,gx,gy=P[0]; s=x['pend']; front=pol
        if x['fondo']<25 and len(x['aleros'])==1:
            corte=semiplano(k-A['alto']-s*x['fondo'],gx,gy); front=pol.intersection(corte)
            gen(n,pol.difference(corte),x.get('resto_alto',A['alto']-1),x.get('resto_muro','g_adobe'),x['teja'] if x['teja']!='uralita' else 'gris')
        for g in pols(front): esp.append(dict(casa=n,pol=g,planos=P,teja=x['teja'],muro=x['muro'],vuelo=x['vuelo']))
    for i,pl,pol in partes:
        if i in usados: continue
        al=ALT.get(pl,2.9*pl); fr=min([LineString([f['a'],f['b']]).buffer(.35).intersection(pol).area*-1 for f in FN if f['casa']==n] or [0])<-.25; mx=c['plantas_max']; h=MU.get(n,{}).get('alto')
        if h and pl==mx and (pol.distance(CALLE)<.7 or n in(383,385)): al=h
        elif h and pl<mx: al=min(al,h-.4)
        if fr and n in ALF: al=ALF[n]
        to=[(LineString([f['a'],f['b']]).buffer(.35).intersection(pol).area,f['alto']) for f in FN if f['casa']==n and f.get('alto')]     # alturas distintas segun la calle a la que da cada parte
        if to and max(to)[0]>.25: al=max(to)[1]
        if fr and n in CORT:                         # una finca con varias fachadas de distinta altura
            fs=[f for f in CORF[n]]; A=np.array(fs[0]['a']); _r=LineString([A,A+(np.array(fs[0]['b'])-A)*8]); fs=[f for f in fs if _r.distance(Point(f['b']))<1.5]; A=np.array(fs[0]['a']); w=np.array(fs[-1]['b'])-A; w=w/np.linalg.norm(w); u0=-60
            for u1,al_ in CORT[n]:
                gen(n,pol.intersection(semiplano(-(A@w)-u1,*w)).intersection(semiplano((A@w)+u0,*-w)),al_); u0=u1
            continue
        for x0,y0,x1,y1,al_ in TRO.get(n,[]):
            gen(n,pol.intersection(box(x0,y0,x1,y1)),al_); pol=pol.difference(box(x0,y0,x1,y1))
        gen(n,pol,al)
gen(406,Polygon(BJ['piscina']['caseta']),3.2)
for n,q in((133,[(208.2,26.0),(211.9,26.7),(212.35,24.45),(208.65,23.75)]),(134,[(218.95,28.0),(222.65,28.75),(223.1,26.45),(219.4,25.7)])):   # casetas de piedra a los lados de la fuente
    g_=Polygon(q); z_=max(H(*p) for p in q); esp.append(dict(casa=n,pol=g_,planos=[plano(q[i],q[(i+1)%4],z_+2.45,.62,g_.centroid.coords[0]) for i in range(4)],teja='vieja',muro='piedra_clara',vuelo=.3))
# Ermita del Cristo de las Eras (135): portico abierto delante y nave de silleria con tejado a cuatro aguas
ER=[(242.1,9.8),(246.8,10.6),(255.4,12.7),(255,15.4),(259.1,16.4),(262.5,4.5),(249.07,1.76),(244.4,.8)]
zE=float(np.median([H(240,4),H(241,8),H(246,-1)])); portE=Polygon([ER[0],ER[1],ER[6],ER[7]]); navE=Polygon([ER[1],ER[2],ER[3],ER[4],ER[5],ER[6]]); cE=navE.centroid.coords[0]; hE=list(Polygon([ER[1],(ER[4][0]-.3,ER[4][1]-.5),ER[5],ER[6]]).exterior.coords)
esp.append(dict(casa=135,pol=portE,planos=[plano(ER[7],ER[0],zE+4.3,.24,portE.centroid.coords[0])],teja='vieja',muro='sillar',vuelo=.55,muros=portE.intersection(navE.buffer(.12))))
esp.append(dict(casa=135,pol=navE,planos=[plano(hE[i],hE[i+1],zE+6.0,.34,cE) for i in range(4)],teja='vieja',muro='sillar',vuelo=.35))
gen(900,Polygon([(-78.9,-106.8),(-66.3,-105.6),(-66.2,-114.1),(-66.6,-118),(-75.5,-124.2),(-84.6,-126)]),3.4)      # casa nueva de la calle Union: no esta en el Catastro
# Iglesia (71): cabecera alta, nave con portico, cuerpo oeste
S=(-26.3,4.5); T=(-12.5,10.8); s=.42
cab=Polygon(CAB)
co=list(cab.exterior.coords); cc=cab.centroid.coords[0]
esp.append(dict(casa=71,pol=cab,planos=[plano(co[i],co[i+1],15.35,.42,cc) for i in range(len(co)-1)],teja='vieja',muro='sillar',vuelo=.35))
nave=Polygon([S,T,(-13,12),(-19.2,25.2),(-20.6,28.4),(-35,21.8),(-33.1,17.9),(-29,9.8)]); p=plano(S,T,4.25,s,nave.centroid.coords[0])
Pn=[p,(4.25*2+s*19.5-p[0],-p[1],-p[2])]; k,gx,gy=p
port=nave.intersection(semiplano(k-4.25-s*5.2,gx,gy))
esp.append(dict(casa=71,pol=nave,planos=Pn,teja='roja',muro='piedra',color='#d3d6dc',vuelo=.75,muros=nave.difference(port)))
esp.append(dict(casa=71,pol=Polygon([S,(-29,9.8),(-28.4,10.1),(-25.75,4.75)]),planos=[(q[0]-.08,q[1],q[2]) for q in Pn],teja=None,muro='piedra',color='#d3d6dc',vuelo=0))
esp.append(dict(casa=71,pol=Polygon([(-36,16.6),(-32.5,8.2),(-29,9.8),(-32.9,18)]),planos=[(9.2,0,0)],teja='losa',muro='sillar',vuelo=0))
esp.append(dict(casa=71,pol=Polygon([(-35.2,16.2),(-32.0,9.0),(-30.6,9.6),(-33.9,16.7)]),planos=[(10.3,0,0)],teja='losa',muro='sillar',vuelo=0,base=9.1))
def cerca(a,b):
    m=np.array([(a[0]+b[0])/2,(a[1]+b[1])/2]); t=np.array(b)-np.array(a); L=np.linalg.norm(t); t=t/max(L,1e-9)
    for f in F['paredes']+FN:
        A,B=np.array(f['a']),np.array(f['b']); l=np.linalg.norm(B-A); w=(B-A)/l; u=(m-A)@w; d=abs((m-A)@np.array([-w[1],w[0]]))
        if -.1<u<l+.1 and d<.6 and abs(t@w)>.8: return True
    return False
from collections import Counter as Counter_
def aguas_(pol,a,b,z_,s,dos=True):                   # tejado cuyo alero sigue la linea a-b; dos=False: una sola agua
    p=plano(a,b,z_,s,pol.centroid.coords[0]); D=max(LineString([a,b]).distance(Point(q)) for q in pol.exterior.coords); return [p,(z_*2+s*D-p[0],-p[1],-p[2])] if dos else [p]
_z82=H(-17,86.8)
for e in esp:                                        # tejados vistos en las fotos del vecino (12-2026)
    if e['casa']==82: e['planos']=aguas_(e['pol'],(-20.8,81.9),(-10.5,87.7),_z82+6.4,.3) if e['pol'].area>45 else aguas_(e['pol'],(-21.7,84.7),(-12,90.4),_z82+3.35,.26,False)
    if e['casa']==38 and e['pol'].contains(Point(-49.5,100)):
        r_=list(e['pol'].minimum_rotated_rectangle.exterior.coords); c_=e['pol'].centroid.coords[0]; e['planos']=[plano(r_[i],r_[i+1],H(-46,98)+6.2,.36,c_) for i in range(4)]; e['vuelo']=.5; e['teja']='roja'
# Polideportivo (217): nave alta retirada 5 m de la plaza y cuerpo bajo de ladrillo con dos porches
PL=json.loads((R/'datos/polideportivo.json').read_text(encoding='utf-8')); _a,_b=map(np.array,PL['frente']); _w,_=map(np.array,PL['lado']); _u=(_b-_a)/np.linalg.norm(_b-_a); _d=np.array([-_u[1],_u[0]]); lpol=lambda s,d:tuple(_a+_u*s+_d*d)
_t=(_a-_w)/np.linalg.norm(_a-_w); _q=np.array([-_t[1],_t[0]]); lado_=lambda t,d:tuple(_w+_t*t+_q*d); NAVE=Polygon(PL['nave']); TOD217=unary_union([e['pol'] for e in esp if e['casa']==217]).buffer(.03,join_style=2).buffer(-.03,join_style=2); BAJO=unary_union([TOD217,NAVE]).difference(NAVE)
BAJO=max(pols(BAJO),key=lambda g:g.area); esp=[e for e in esp if e['casa']!=217]; _c=NAVE.centroid.coords[0]; _m=PL['nave']; _s=(PL['nave_cumbre']-PL['nave_alero'])/(math.dist(_m[0],_m[1])/2)
esp.append(dict(casa=217,pol=NAVE,planos=[plano(_m[3],_m[0],PL['z0']+PL['nave_alero'],_s,_c),plano(_m[1],_m[2],PL['z0']+PL['nave_alero'],_s,_c)],teja='auto',muro='revoco',color='#d0a486',vuelo=.4,alto=12))
esp.append(dict(casa=217,pol=BAJO,planos=[plano(tuple(_a),tuple(_b),PL['z0']+PL['alero'],.1,_c),plano(tuple(_w),tuple(_a),PL['z0']+PL['alero'],.1,_c)],teja='auto',muro='revoco',color='#c5a996',vuelo=.3,alto=5,propias=[LineString([_w,_a,_b,PL['nave'][0]])]))
PORCHE=Polygon([lpol(7.3,-.3),lpol(12.95,-.3),lpol(12.95,4.95),lpol(10.85,4.95),lpol(10.85,3.9),lpol(9.6,3.9),lpol(9.6,2.6),lpol(8.15,2.55),lpol(7.3,2.5)])
# Carreteras de Wamba y del monte: altura, color y puertas de cada nave, tapias y cementerio
def suave2(h,k=.72):
    v=[int(h[i:i+2],16)/255 for i in (1,3,5)]; a,l,b=colorsys.rgb_to_hls(*v); return '#'+''.join(f'{round(q*255):02x}' for q in colorsys.hls_to_rgb(a,min(.95,l*.9+.1),b*k))
CAR=json.loads((R/'datos/carreteras.json').read_text(encoding='utf-8')); PIL=[]
def nave_(casa,en):
    c_=[e for e in esp if e['casa']==casa]; e=min(c_,key=lambda e:e['pol'].distance(Point(en))) if c_ else None
    if e is None or e['pol'].distance(Point(en))>6: print('SIN NAVE',casa,en); return None
    return e
for q in CAR['anadidas']: gen(q['casa'],Polygon(q['g']),6)
for q in CAR['corta']:                               # una finca que en realidad son varias naves
    e=nave_(q['casa'],q['en']); (x0,y0),(x1,y1)=q['linea']; l_=math.dist((x0,y0),(x1,y1)); n_=((y1-y0)/l_,-(x1-x0)/l_); d_=-(n_[0]*x0+n_[1]*y0)
    tr=[e['pol'].intersection(semiplano(d_,*n_)),e['pol'].intersection(semiplano(-d_,-n_[0],-n_[1]))]; esp=[v for v in esp if v is not e]
    for g in tr: gen(q['casa'],g,e['alto'])
for q in CAR['naves']:
    e=nave_(q['casa'],q['en'])
    if e is None: continue
    if e.get('visto'): print('REPETIDA',q['casa'],q['en'])
    g=e['pol']; e['visto']=1; n_=np.array(e['planos'][0][1:]); n_=n_/np.linalg.norm(n_); v=np.array(g.exterior.coords)@n_; v0,v1=v.min(),v.max(); w0=(q.get('paredes') or [None])[0]; z0=H((w0['a'][0]+w0['b'][0])/2,(w0['a'][1]+w0['b'][1])/2) if w0 else H(*g.representative_point().coords[0]); s_=2*(q['cumbre']-q['alto'])/(v1-v0)
    e.update(planos=[(z0+q['alto']-s_*v0,s_*n_[0],s_*n_[1]),(z0+q['alto']+s_*v1,-s_*n_[0],-s_*n_[1])],alto=q['alto'],muro=q['mat'],color=suave2(q['color']) if q['color']!='#ffffff' else '#ffffff',zoc=[q['zoc'][0],q['zoc'][1],suave2(q['zoc'][2]) if q['zoc'][2]!='#ffffff' else '#ffffff'] if 'zoc' in q else None,teja=q.get('teja','auto'),vuelo=q.get('vuelo',.3))
    if 'abierto' in q:                               # nave sin paredes abajo: solo pilares
        e['base']=round(z0+q['abierto'],2); r_=g.exterior; k_=max(4,round(r_.length/5)); a_=[Point(p) for p in g.minimum_rotated_rectangle.exterior.coords[:4]]
        for p in a_+[r_.interpolate(i/k_,normalized=True) for i in range(k_)]:
            p=r_.interpolate(r_.project(p)); p=(p.x+(g.centroid.x-p.x)*.02,p.y+(g.centroid.y-p.y)*.02)
            if all(math.dist(p,o[:2])>2 for o in PIL): PIL.append([round(p[0],2),round(p[1],2),round(z0+q['abierto']+.2,2),round(math.degrees(math.atan2(n_[1],n_[0])),1)])
    vs=list(g.exterior.coords); m_='%s|%s'%(q['mat'],q['color']) if q['color']!='#ffffff' else q['mat']; hechas=[]
    for w in q.get('paredes',[]):
        a,b=(min(vs,key=lambda p:math.dist(p,w[k])) for k in 'ab')
        if max(math.dist(a,w['a']),math.dist(b,w['b']))>4 or a==b: print('PARED LEJOS',q['casa'],w['a'],a,w['b'],b)
        f=dict(casa=q['casa'],a=[round(v,3) for v in a],b=[round(v,3) for v in b],mat=w.get('mat',m_),huecos=w['huecos'],**{k:v for k,v in w.items() if k in('franjas','esquina_a','esquina_b','piezas')})
        if 'zoc' in q: f['zocalo']=[q['zoc'][0],q['zoc'][1]+('' if q['zoc'][2]=='#ffffff' else '|'+q['zoc'][2])]
        L_=math.dist(a,b); [print('HUECO FUERA',q['casa'],round(L_,1),h[:3]) for h in w['huecos'] if h[1]<.1 or h[2]>L_-.1]
        FN.append(f)
CEM=CAR['cementerio']; EXPL=Polygon(CEM['explanada']); CMUR=Polygon(CEM['muro']); LOM=[]
for w in CAR['tapias']:                              # cada tapia, en trozos que siguen el terreno
    for i_,(a,b) in enumerate(zip(w['p'],w['p'][1:])):
        L_=math.dist(a,b); hu=w.get('huecos',[]) if i_==0 else []; k_=1 if hu else max(1,round(L_/7)); LOM.append((a,b,hu))
        for j in range(k_):
            p,r_=([round(a[c]+(b[c]-a[c])*(j+t)/k_,2) for c in(0,1)] for t in(0,1)); TPS['muros'].append(dict(a=p,b=r_,mat=w['mat'],alto=w['alto'],huecos=hu,lejos=1,**{k:v for k,v in w.items() if k in('verja','zocalo','setos')}))
CARRO=unary_union([LineString([a,b]).buffer(.22,cap_style=2) for a,b,_ in LOM]+[LineString([q[0],q[1]]).buffer(.12) for q in CAR['portones']]+[CMUR.buffer(.2)]+[Point(q[:2]).buffer(.25,quad_segs=2) for q in CAR['arboles']]+[Point(q[:2]).buffer(q[2],quad_segs=4) for q in CAR['silos']]+[Point(CAR['antena'][:2]).buffer(1.2),Point(CAR['elevador'][:2]).buffer(1.5),Point(CEM['cruz']).buffer(1.25,quad_segs=5),Point(CEM['jardinera']).buffer(.8,quad_segs=3),Point(CEM['farola']).buffer(.2,quad_segs=2),Point(CEM['bolardo']).buffer(.15,quad_segs=2)])
_cA,_cB=map(np.array,CEM['muro'][:2]); _ct=(_cB-_cA)/np.linalg.norm(_cB-_cA); _cn=np.array([-_ct[1],_ct[0]]); cem_=lambda u,d:tuple(_cA+_ct*u+_cn*d)
CARRO=unary_union([CARRO]+[Point(cem_(u,1.6)).buffer(.35,quad_segs=2) for u,_ in CEM['cipreses']]+[Point(cem_(u,1.6)).buffer(.12,quad_segs=2) for u in CEM['faroles']]+[Polygon([cem_(a,.9),cem_(b,.9),cem_(b,1.5),cem_(a,1.5)]) for a,b in CEM['bancos']])
# si las ventanas medidas de una fachada llegan mas arriba que su pared, la casa es mas alta de lo supuesto: se sube el cuerpo, no se recorta la ventana
for f in FN:
    if f['casa']==82: continue                       # sus alturas salen de las fotos del vecino
    A,B=np.array(f['a'],float),np.array(f['b'],float); L=np.linalg.norm(B-A); w=(B-A)/L; hf=sum(H(*(A+w*L*t)) for t in(0,.25,.5,.75,1))/5; nn=np.array([-w[1],w[0]])
    for q in f['huecos']:
        for e in [e for e in esp if e['casa']==f['casa'] and any(e['pol'].contains(Point(A+w*(q[1]+q[2])/2+nn*s_)) for s_ in(.6,-.6)) and e['pol'].distance(Point(A+w*(q[1]+q[2])/2))<.5]:
            tp=max(min(min(k+gx*x+gy*y for k,gx,gy in c['planos']) for x,y in (A+w*u for u in(q[1],(q[1]+q[2])/2,q[2]))) for c in esp if c['casa']==f['casa'] and c['pol'].distance(Point(A+w*(q[1]+q[2])/2))<.5)-hf; d_=q[4]+.2-tp
            if .11<d_<2.6: e['planos']=[(k+d_,gx,gy) for k,gx,gy in e['planos']]; e['alto']=(e.get('alto') or 6)+d_; print('sube',f['casa'],round(d_,2),'m por',q[0],q[3],q[4])
CR=[]; SALT=[]; ESQ=[]; todos=unary_union([e['pol'] for e in esp]); sal=[]; ARB=STRtree([e['pol'] for e in esp])
for n,e in enumerate(esp):
    otros=unary_union([esp[m]['pol'] for m in ARB.query(e['pol'].buffer(2)) if m!=n and esp[m].get('base',0)==0]); P=e['planos']; te=[]
    if e['teja']:
        cub=e['pol'] if e['vuelo']==0 else e['pol'].buffer(e['vuelo'],join_style=2,mitre_limit=2).difference(otros.buffer(.01))
        cub=unary_union([g for g in pols(cub) if g.intersects(e['pol'].buffer(-.05))])
        for p,g in regiones(cub,P): te.append({'p':[round(v,5) for v in p],'g':[[[round(a,3),round(b,3)] for a,b in r.coords[:-1]] for r in [g.exterior,*g.interiors]]})
    mu=[]; cl_=False
    for g in pols(e.get('muros',e['pol'])):
        for r in [g.exterior if g.exterior.is_ccw else g.exterior.reverse(),*[i.reverse() if i.is_ccw else i for i in g.interiors]]:
            q=list(r.coords)
            for a,b in zip(q,q[1:]):
                if math.dist(a,b)<.03 or any(l.distance(Point((a[0]+b[0])/2,(a[1]+b[1])/2))<.12 for l in e.get('propias',[])) or e['casa']==99 and max(a[1],b[1])<-22.3 and max(a[0],b[0])<17.7: continue
                if e['casa']!=71 and cerca(a,b): SALT.append((n,a,b)); continue
                zb=min(H(*a),H(*b),H((a[0]+b[0])/2,(a[1]+b[1])/2)); ca=CALLE.distance(Point((a[0]+b[0])/2,(a[1]+b[1])/2))<.7; cl_|=ca; ca=ca or 'visto' in e; mu.append({'s':round((H(*a)+H(*b))/2,2) if ca else None,'z':round(zb-.6,2),'a':[round(v,3) for v in a],'b':[round(v,3) for v in b],'t':perfil(a,b,P)})
    tj=e['teja']; tc='#ffffff'
    roja71=e['casa']==71 and tj=='roja'
    if tj in ('vieja','roja','gris'): tj='auto'
    if tj=='auto':
        q=muestra(e['pol'],e.get('alto') or (15 if e['pol'] is cab else 6)); tj='vieja'
        if q is not None:
            L,A,B=np.median(q,0); cr=math.hypot(A-128,B-128); hu=math.degrees(math.atan2(B-128,A-128)); alt_=e.get('alto') or (15 if e['pol'] is cab else 6)
            tj='uralita' if cr<5.3 else 'nueva' if cr>=10.5 or hu<57 or moteado(e['pol'],alt_)<2.6 else 'color'; tc=tinte(L,A,B,tj); TIPOS[tj]+=1
    if tj=='vieja': tj,tc='color',tinte(178,131,136,'color')
    if roja71: tj,tc='nueva',tinte(150,150,146,'nueva')
    if e['muro']=='revoco' and not e.get('color'): e['color']='#cfc6b4'
    sal.append({'rem':remates(te,otros) if te and tj!='losa' else [],'s':int(cl_),'casa':e['casa'],'teja':tj,'tc':tc,'muro':e['muro'],'color':e.get('color') or '#ffffff','zoc':e.get('zoc'),'base':e.get('base',0),'tejado':te,'muros':mu})
# perfil superior de cada pared con ficha
for f in F['paredes']:
    m=((f['a'][0]+f['b'][0])/2,(f['a'][1]+f['b'][1])/2); cs=[e for e in esp if e['casa']==f['casa']]
    e=min(cs,key=lambda e:(round(e['pol'].distance(Point(m)),2),-e['pol'].buffer(.3).intersection(LineString([f['a'],f['b']])).length)); f['t']=perfil(f['a'],f['b'],e['planos'])
    c=e['pol'].representative_point().coords[0]; A,B=np.array(f['a']),np.array(f['b']); w=(B-A)/np.linalg.norm(B-A); nn=np.array([-w[1],w[0]])
    q=np.array(m)+nn*.5
    f['n']=[round(float(v),5) for v in (-nn if e['pol'].contains(Point(q)) else nn)]
def suave2(h,k=.72):
    v=[int(h[i:i+2],16)/255 for i in (1,3,5)]; a,l,b=colorsys.rgb_to_hls(*v); return '#'+''.join(f'{round(q*255):02x}' for q in colorsys.hls_to_rgb(a,min(.95,l*.9+.1),b*k))
def tinte(m): return m.split('|')[0]+'|'+suave2(m.split('|')[1]) if isinstance(m,str) and '|' in m else m
for f in FN:
    f['mat']=tinte(f['mat'])
    if 'franjas' in f: f['franjas']=[[tinte(v) for v in q] for q in f['franjas']]
    if 'piezas' in f: f['piezas']=[[*q[:6],tinte(q[6])] for q in f['piezas']]
    for k_ in ('zocalo','franja','esquina_a','esquina_b'):
        if k_ in f and isinstance(f[k_],list): f[k_]=[tinte(v) for v in f[k_]]
    for q in f['huecos']:
        o=q[5]; o['c']=suave2(o['c'],.62)
        if 'mm' in o: o['mm']=tinte(o['mm'])
        if 'pc' in o: o['pc']=suave2(o['pc'],.62)
for f in FN:                                         # paredes nuevas: el perfil de arriba junta los cuerpos que toca
    A,B=np.array(f['a'],float),np.array(f['b'],float); L=np.linalg.norm(B-A); w=(B-A)/L; nn=np.array([-w[1],w[0]]); S_=LineString([A,B])
    cs=[e for e in esp if e['casa']==f['casa'] and e['pol'].distance(S_)<.4]
    if not cs: print('SIN CUERPO',f['casa']); cs=[min((e for e in esp if e['casa']==f['casa']),key=lambda e:e['pol'].distance(S_))]
    u_=unary_union([e['pol'] for e in cs]); m=(A+B)/2; _v=lambda s_:sum(u_.contains(Point(A+w*L*t+nn*s_)) for t in(.1,.3,.5,.7,.9)); f['n']=[round(float(v),5) for v in (-nn if _v(.35)>_v(-.35) or _v(.35)==_v(-.35) and u_.buffer(.05).contains(Point(m+nn*.3)) else nn)]
    h=[H(*(A+w*L*t)) for t in (0,.25,.5,.75,1)]; f['h']=round(sum(h)/5,3); f['hm']=round(min(h)-f['h']-.5,3)
    tr=[]
    for e in cs:
        g=e['pol'].intersection(S_.buffer(.4)); us=[(np.array(p)-A)@w for q in pols(g) for p in q.exterior.coords]
        if us and max(us)-min(us)>.5: tr.append([max(0,min(us)),min(L,max(us)),e['planos']])
    if not tr: tr=[[0,L,cs[0]['planos']]]
    c_=sorted({0,L,*[v for t in tr for v in t[:2]]}); t=[]; ant=None
    for a,b in zip(c_,c_[1:]):
        if b-a<.05: continue
        ok=[q for q in tr if q[0]-.06<=a and q[1]+.06>=b]
        if not ok: ok=[min(tr,key=lambda q:min(abs(q[0]-b),abs(q[1]-a)))]
        P=max(ok,key=lambda q:z(q[2],*(A+w*(a+b)/2)))[2]
        t+=[[round((a+(b-a)*x)/L,4),round(v-f['h'],3)] for x,v in perfil(A+w*a,A+w*b,P)]
    t[0][0]=0. if t[0][0]<.02 else t[0][0]; t[-1][0]=1. if t[-1][0]>.98 else t[-1][0]
    f['t']=t; tj=[x*L for x,_ in t]; tv=[v for _,v in t]
    tope=lambda q:min([float(np.interp(u,tj,tv)) for u in(q[1],q[2])]+[v for x,v in zip(tj,tv) if q[1]<x<q[2]])     # borde del muro justo encima del hueco
    mal=[(q[:5],round(tope(q),2)) for q in f['huecos'] if q[4]>tope(q)-.1]
    if mal: print('hueco alto',f['casa'],mal)
    f['huecos']=[q if q[4]<tope(q)-.1 else [*q[:4],round(max(q[3]+.3,tope(q)-.15),2),q[5]] for q in f['huecos']]
# lo que una fachada con ficha no llega a tapar de la pared de su casa (un trozo a lo largo, o por encima) se levanta aqui, para que no quede hueco
_CF=[(np.array(f['a'],float),np.array(f['b'],float),f) for f in F['paredes']+FN]; _ST=STRtree([LineString([a,b]).buffer(.7) for a,b,f in _CF]); nh=mh=0
for n,a_,b_ in SALT:
    A,B=np.array(a_),np.array(b_); L=np.linalg.norm(B-A); w=(B-A)/L; no=np.array([w[1],-w[0]]); P=esp[n]['planos']; pw=perfil(a_,b_,P); base_=esp[n].get('base',0); cub=[]
    for k in _ST.query(LineString([a_,b_])):
        fa,fb,f=_CF[k]; l=np.linalg.norm(fb-fa); v=(fb-fa)/l
        if abs(v@w)<.8 or np.array(f['n'])@no<.5 or abs(((A+B)/2-fa)@np.array([-v[1],v[0]]))>.6: continue
        ua,ub=sorted([(fa-A)@w,(fb-A)@w]); tt=[(t*l,z_+f.get('h',0)) for t,z_ in f['t']]
        if ub>.02 and ua<L-.02: cub.append((ua,ub,lambda u,fa=fa,v=v,tt=tt:float(np.interp((A+w*u-fa)@v,*zip(*tt))),[float((fa+v*t-A)@w) for t,_ in tt]))
    top=lambda u:float(np.interp(u/L,*zip(*pw))); cs=sorted({0.,float(L),*[t*L for t,_ in pw],*[x for c in cub for x in (c[0],c[1],*c[3]) if 0<x<L]})
    zb=min(H(*a_),H(*b_),H(*((A+B)/2)))
    for u0,u1 in zip(cs,cs[1:]):
        if u1-u0<.04: continue
        e_=min(.01,(u1-u0)/4); m=(u0+u1)/2; q=[c for c in cub if c[0]-.03<=m<=c[1]+.03]; z0=zb-.6
        if q:
            h0,h1=(max(c[2](u) for c in q) for u in(u0+e_,u1-e_))
            if top(u0+e_)-h0<.05 and top(u1-e_)-h1<.05: continue
            z0=min(h0,h1)-.08
        p0,p1=A+w*u0,A+w*u1; mh+=1; nh+=(u1-u0)*max(0,(top(u0)+top(u1))/2-z0)
        sal[n]['muros'].append({'s':None if q else round((H(*p0)+H(*p1))/2,2),'z':round(max(z0,base_) if base_ else z0,2),'a':[round(float(v),3) for v in p0],'b':[round(float(v),3) for v in p1],'t':[[0.,round(top(u0+e_),3)],[1.,round(top(u1-e_),3)]]})
# esquinas donde dos fachadas de la misma casa no llegan a tocarse: el trocito que falta
for i,f in enumerate(F['paredes']+FN):
    for g in (F['paredes']+FN)[i+1:]:
        if f['casa']!=g['casa'] or f['casa'] in(71,99): continue
        for p in(f['a'],f['b']):
            for q in(g['a'],g['b']):
                d=math.dist(p,q)
                if not .04<d<.6 or min(math.dist(p,g['a']),math.dist(p,g['b']),math.dist(q,f['a']),math.dist(q,f['b']))<d-1e-6: continue
                no=np.array(f['n'])+np.array(g['n']); P0,P1=(p,q) if (q[1]-p[1])*no[0]-(q[0]-p[0])*no[1]>0 else (q,p)
                al=lambda f,p:(f['t'][0][1] if p==f['a'] else f['t'][-1][1])+f.get('h',0); h=max(al(f,p),al(g,q)); n=min((k for k in range(len(esp)) if esp[k]['casa']==f['casa']),key=lambda k:esp[k]['pol'].distance(Point(p)))
                mt=f['mat'].split('|'); ESQ.append({'a':list(P0),'b':list(P1),'mat':f['mat'],'z':round(min(H(*p),H(*q))-.6,2),'t':round(min(al(f,p),al(g,q)),3)}); print('esquina',f['casa'],[round(v,1) for v in p],round(d,2))
print('huecos cerrados',mh,'trozos',round(nh),'m2')
# Suelo
parc=unary_union([g for r,g in PAR]); casco=unary_union([e['pol'].buffer(15) for e in esp]).buffer(-9)
casco=unary_union([Polygon(g.exterior) for g in pols(casco) if g.area>2500 or g.distance(Point(0,0))<250]+[MIR.buffer(4),AMP.buffer(4)])
calle=CALLE.difference(todos).intersection(casco.buffer(3))
aceras=unary_union([LineString([a,b]).buffer(w,cap_style=2) for a,b,w in [((-.6,5.5),(6.5,-12.8),.85),((6.5,-12.8),(12.4,-28.2),.85),((3.5,5.2),(7.1,-3.6),.6),((11.1,-13.6),(14.7,-22.5),.7),((14.7,-22.5),(17.6,-23.6),.9),((17.6,-23.3),(22.6,-21.4),.9)]]).intersection(calle).buffer(-.02).buffer(.02)
ancho=[g for g in pols(calle.buffer(-6.3).buffer(6.8)) if g.centroid.distance(Point(60,-60))<75 and g.area>250 and g.centroid.x>5]
PLAZA2=Polygon([(-24.5,-54.5),(-17.9,-49.2),(-5,-49.2),(14.5,-87),(10.1,-92),(4.6,-95),(-.5,-97.8),(-4.6,-97.6)])   # plaza del ayuntamiento
plaza=calle.intersection(unary_union([Polygon([(-58,-22),(-2,-22),(-2.5,9),(-1.5,16),(-14,13),(-34,15),(-37,30),(-62,22)]),PLAZA2]+ancho)).difference(aceras)
_tb=todos.boundary; _bd=STRtree(pols(todos)); _pt=pols(todos)
def libre_(f):                                       # ancho de la calle delante de una fachada
    a,b=f['a'],f['b']; l=math.dist(a,b); n=f['n']; v=[]
    for t in (.2,.5,.8):
        x,y=a[0]+(b[0]-a[0])*t+n[0]*.4,a[1]+(b[1]-a[1])*t+n[1]*.4; k=LineString([(x,y),(x+n[0]*14,y+n[1]*14)]); w=[_pt[q].intersection(k).distance(Point(x,y)) for q in _bd.query(k) if _pt[q].intersects(k)]; v.append(min(w,default=14)+.4)
    return sorted(v)[1]
MAYOR=LineString([(-62,-66),(-30,-54),(0,-42),(15,-34)]).buffer(7)     # el primer tramo de la calle Mayor tambien tiene acera
def acera_(f):
    if any(LineString([j['a'],j['b']]).buffer(3.5).contains(LineString([f['a'],f['b']])) for j in AJ): return .42
    return .38 if libre_(f)<5.4 else 1.05              # en las calles estrechas solo hay un bordillo
FT=[(f,acera_(f)) for f in FN if not f.get('sin_acera') and (f['casa']==107 and f['a'][0]>73 or f['casa']!=107 and (min(f['a'][0],f['b'][0])>-19 or MAYOR.contains(LineString([f['a'],f['b']]))))]
rosa=LT.buffer(5.5,single_sided=True).intersection(calle).difference(SINS); rosa=unary_union([g for g in pols(rosa.intersection(Polygon([pmuro(17,1),pmuro(86,1),pmuro(86,-6),pmuro(17,-6)]).buffer(1))) if g.area>3])   # pavimento rosado de Triana
losas=unary_union([LineString([f['a'],f['b']]).buffer(w,cap_style=2) for f,w in FT]+[LineString([(58.6,-13.86),(54.29,-15.11),(41.74,-22.57)]).buffer(1.05,cap_style=2,join_style=2)]).intersection(calle).difference(aceras.buffer(.05)).difference(unary_union([rosa,SINS]).buffer(.02)).buffer(-.03).buffer(.03)
_za={'roja':[],'gris':[]}; _zt=[]
for j in AJT['aceras']:                              # aceritas pegadas a las paredes, vistas en cada calle
    z_=LineString(j['eje']).buffer(j['media'],cap_style=2); _zt.append(z_); _za[j['color']].append(calle.difference(calle.buffer(-j['ancho'],join_style=2)).intersection(z_))
_q=unary_union([plaza,aceras,rosa,SINS]).buffer(.02)
rojas=unary_union(_za['roja']).difference(_q).buffer(-.03).buffer(.03); rojas=unary_union([g for g in pols(rojas) if g.area>.3])
_bajo=lambda g:unary_union([g,g.buffer(.45,cap_style=2,join_style=2).difference(calle.buffer(-.005))]).buffer(.01).buffer(-.01)     # sigue un poco bajo la pared, para que no quede rendija
rojas=_bajo(rojas)
_rz=calle.intersection(unary_union([LineString([(-21.7,84.7),(-12,90.4),(-8.65,92.3),(12.3,104.5),(15.6,105.9),(28.7,116.2)]).buffer(1.15),ENTR])); rojas=unary_union([rojas,_bajo(_rz)]).buffer(.01).buffer(-.01)
losas=unary_union([losas.difference(unary_union(_zt)),_bajo(unary_union([g for g in pols(unary_union(_za['gris']).difference(_q).buffer(-.03).buffer(.03)) if g.area>.3]))]).difference(rojas.buffer(.02)).buffer(-.03).buffer(.03)
losas=unary_union([g for g in pols(losas) if g.area>.3])
# acera del polideportivo: gris delante de los ventanales y de baldosa roja delante del porche y al empezar Cantarranas
_cv=np.array(PL['acera'][:-3]); 
for _ in range(3): _cv=np.vstack([_cv[:1],np.stack([_cv[:-1]*.75+_cv[1:]*.25,_cv[:-1]*.25+_cv[1:]*.75],1).reshape(-1,2),_cv[-1:]])
_ac=Polygon([tuple(q) for q in _cv]+PL['acera'][-3:]).buffer(0).intersection(calle); _rj=_ac.intersection(Polygon([lpol(PL['acera_roja_desde'],2),lpol(PL['acera_roja_desde'],-8),lpol(25,-8),lpol(25,16),lpol(PL['acera_roja_desde'],16)])); _lim=_ac.buffer(.05)
rojas=unary_union([rojas.difference(_lim),*[g for g in pols(_rj) if g.area>.3]]); losas=unary_union([losas.difference(_lim),*[g for g in pols(_ac.difference(_rj.buffer(.01))) if g.area>.3]])
resto=calle.difference(unary_union([plaza,rosa]))
MOB=json.loads((R/'datos/mobiliario.json').read_text(encoding='utf-8'))
cesped=unary_union([Polygon(q) for q in MOB['cesped']]); enlosado=unary_union([Polygon(q) for q in MOB['enlosado']]).difference(cesped); terrizo=unary_union([Polygon(q) for q in MOB['tierra']]).intersection(calle)
PQ=json.loads((R/'datos/parque.json').read_text(encoding='utf-8')); LS=lambda l,w:unary_union([LineString(q).buffer(w,cap_style=2) for q in l])
psu=Polygon(PQ['suelo']).difference(todos); pca=Polygon(PQ['cancha']).difference(todos).intersection(psu); pcu=[Polygon(q).difference(pca) for q in PQ['caucho']]; pba=Polygon(PQ['bascula']); pja=Polygon(PQ['jardin']).difference(todos)
psu=psu.difference(unary_union([pca,pba,*pcu])); parque=unary_union([psu,pca,*pcu,pba,pja])
vq=Polygon(PQ['valla']).exterior.buffer(.12).difference(Point(217,6.4).buffer(1.1)); mq=PQ['marquesina']; cz=PQ['cruz']
OBSP=unary_union([LS(PQ['murete'],.25),LS(PQ['setos'],.45),LS(PQ['barandilla'],.08),LineString(PQ['fuente_pared']).buffer(.95,cap_style=2),vq,Point(PQ['farola_grande']).buffer(1.75,quad_segs=5),Point(cz).buffer(1.0,quad_segs=2),Point(206.3,20).buffer(1.9,quad_segs=3),Point(209.7,10.8).buffer(2.3,quad_segs=3),Point(mq[0]+.1,mq[1]+.95).buffer(.9,quad_segs=2),
  *[Point(q[:2]).buffer(.15,quad_segs=2) for q in PQ['farolas']+[PQ['canasta'],PQ['panel']]+PQ['arboles']],*[Point(q).buffer(.62,quad_segs=2) for q in PQ['macetas']]])
suelto=unary_union([cesped,enlosado,terrizo,parque])
def giro_(x,y,g,l,a):
    c_,s_=math.cos(math.radians(g)),math.sin(math.radians(g)); return Polygon([(x+u*c_-v*s_,y+u*s_+v*c_) for u,v in ((-l,-a),(l,-a),(l,a),(-l,a))])
_B=MOB['bar'];_l=math.dist(_B['a'],_B['b']);_t=((_B['b'][0]-_B['a'][0])/_l,(_B['b'][1]-_B['a'][1])/_l);_pb=lambda q:Point(_B['a'][0]+_t[0]*q[0]+_t[1]*q[1],_B['a'][1]+_t[1]*q[0]-_t[0]*q[1])
OBSB=[_pb(q).buffer(r,quad_segs=2) for k,r in (('barriles',.32),('mesas',.42),('sillas',.27),('pilas',.3)) for q in _B[k]]+[_pb(_B['mesas_apiladas']).buffer(.38,quad_segs=2)]+[Point(q[:2]).buffer(.2,quad_segs=2) for q in FAR['forja_suelta'] if len(q)>5]
OBS=unary_union([OBSP,OBST]+OBSB+[Point(q[:2]).buffer(.2,quad_segs=2) for q in FAR['postes']]+[Point(q[:2]).buffer(.22,quad_segs=2) for q in json.loads((R/'datos/escuela.json').read_text(encoding='utf-8'))['postes']]+[giro_(*q[:3],.85,.28) for q in PQ['bancos']]+[Point(q[0],q[1]).buffer(q[2]+.15,quad_segs=3) for q in MOB['mirador']]+[Point(-103.2,-197.5).buffer(1.15,quad_segs=4)]+[Point(q[0],q[1]).buffer(.16,quad_segs=2) for k in('arboles','farolas','papeleras') for q in MOB[k]]+[giro_(*q[:3],.85,.28) for q in MOB['bancos']]+[giro_(*q,.6,.75) for q in MOB['fuentes']]+[giro_(*q,.75,.22) for q in MOB['jardineras']]+[giro_(*q[:3],q[3],q[4]) for q in MOB['estribos']])
solar=unary_union([g for r,g in PAR if r in [c['ref'] for c in C if c['n'] in F['quitar']]]).difference(todos)
patios=unary_union([casco,todos.buffer(.3)]).difference(calle).difference(solar)
cerca_=unary_union([casco,calle]).buffer(45)
camino={k:unary_union([e.buffer(w/2,cap_style=2) for n,k_,w,e in EJES if k_==k]) for k in('asfalto','empedrado','tierra')}
PIS=BJ['piscina']; vaso=Polygon(PIS['vaso']); chica=Point(PIS['chica'][:2]).buffer(PIS['chica'][2],quad_segs=6); borde=Polygon(PIS['borde']); fijo=unary_union([calle,todos,solar]); MONTE=unary_union([e.buffer(w/2,cap_style=2) for n,k,w,e in EJES if n=='monte']).difference(todos); LETR=LineString([BJ['letras']['a'],BJ['letras']['b']]).buffer(.62,cap_style=2)      # la carretera del monte manda sobre el hormigon de la salida
camino['asfalto']=unary_union([camino['asfalto'].difference(fijo),MONTE]); camino['empedrado']=camino['empedrado'].difference(unary_union([fijo,camino['asfalto']])); camino['tierra']=camino['tierra'].difference(unary_union([fijo,camino['asfalto'],camino['empedrado']]))
prado=RECINTO.difference(unary_union([borde,todos])); borde_=borde.difference(unary_union([vaso,chica,todos]))
cerca_=unary_union([cerca_,EXPL.buffer(14),*[e.buffer(28) for *_,e in EJES],RECINTO.buffer(22)])
ESC=json.loads((R/'datos/escuela.json').read_text(encoding='utf-8')); pes=Polygon(ESC['patio']).difference(unary_union([todos,calle])); pev=Polygon(ESC['verde']).intersection(pes)   # patio de la escuela
EXPL_=EXPL.difference(unary_union([*camino.values()])); campo=cerca_.difference(unary_union([patios,calle,solar,RECINTO,EXPL_,*camino.values()])); patios=patios.difference(EXPL_); patios=patios.difference(unary_union([pes,*camino.values()]))
G=5.
def malla(nom,g,paso=G):                             # se corta con la cuadricula del relieve para que encaje sin grietas
    out=[]; ar=0
    g=g.buffer(0); tr_=[q for p in pols(set_precision(g,.01)) for q in pols(p if p.is_valid else p.buffer(0))]
    if g.area>1 and abs(sum(q.area for q in tr_)-g.area)>.02*g.area: tr_=pols(g.buffer(.004).buffer(-.004))
    for p in tr_:
        x0,y0,x1,y1=p.bounds; pp=prep(p); X=gx0+2.5; Y=gy0-2.5
        for i in range(int((x0-X)//paso),int((x1-X)//paso)+1):
            for j in range(int((Y-y1)//paso),int((Y-y0)//paso)+1):
                q=box(X+i*paso,Y-(j+1)*paso,X+(i+1)*paso,Y-j*paso)
                if pp.contains(q): c=[q]
                elif pp.intersects(q): c=pols(p.intersection(q))
                else: continue
                for k in c:
                    ar+=k.area
                    if len(k.exterior.coords)==5 and k.area>paso*paso-.01: a=list(k.exterior.coords); T=[[a[0],a[1],a[2]],[a[0],a[2],a[3]]]
                    else: T=[t.exterior.coords[:3] for t in constrained_delaunay_triangles(k).geoms if t.area>1e-5]
                    out+=[[round(v,2) for u in t for v in (u[0],u[1],H(*u))] for t in T]
    print('suelo',nom,len(out),'triangulos, area',round(ar),'de',round(g.area)); assert abs(ar-g.area)<max(3,.02*g.area),'se pierde suelo: '+nom; return out
import gzip,base64
resto=resto.difference(MONTE)
CRU=Polygon(RON['cruce']).intersection(calle).difference(unary_union([rojas,losas,aceras])); CAN=calle.intersection(Polygon([(-26.1,88.8),(-28.3,91.1),(-32.1,95.3),(-35.6,98.7),(-33,110),(-15,110),(-20,95)])).difference(CRU); RASF=calle.intersection(Polygon([(-26.1,88.8),(-21.9,84.4),(-5,85),(50,126),(46.2,137.5)]+list(RM.coords)[::-1]).buffer(.05)).difference(unary_union([rojas,CRU]))
ESR=RON['escalera']; _l=math.dist(ESR['a'],ESR['b']); _t=((ESR['b'][0]-ESR['a'][0])/_l,(ESR['b'][1]-ESR['a'][1])/_l); _n=(-_t[1],_t[0]); _u=(ESR['c'][0]-ESR['a'][0])*_t[0]+(ESR['c'][1]-ESR['a'][1])*_t[1]; erp=lambda u,d:(ESR['a'][0]+_t[0]*u+_n[0]*d,ESR['a'][1]+_t[1]*u+_n[1]*d)
ESCR=Polygon([erp(0,0),erp(_u,0),erp(_u,ESR['ancho']),erp(0,ESR['ancho'])]); CAS=Polygon(RON['caseta']); resto=resto.difference(unary_union([CRU,CAN,RASF])); plaza=unary_union([plaza,CRU]); ARR=Polygon(RON['arriate'])
camino['asfalto']=unary_union([camino['asfalto'],RASF]); FRS=FRANJA.difference(unary_union([ESCR,CAS])); BAJI=Polygon([(-29.2,104.4),(-24.7,107.9),(-19.7,116),(-17.5,113),(-24,101),(-27,99.5)]); canto=unary_union([camino['empedrado'],CAN,BAJI.difference(unary_union([todos,CRU]))]).buffer(.01).buffer(-.01).difference(unary_union([FRANJA,ARR])); camino['empedrado']=Polygon(); camino['tierra']=unary_union([camino['tierra'],ARR]).difference(unary_union([FRANJA,canto])); _qu=unary_union([FRANJA,ARR,canto,RM.buffer(.12)]); resto=resto.difference(canto); campo=campo.difference(_qu); patios=patios.difference(_qu); CER=FRANJA.buffer(6)
suelo={k:malla(k,g.difference(SINS)) for k,g in dict(parque=psu,cancha=pca,caucho1=unary_union([pcu[0],pev]),caucho2=pcu[1],bascula=pba,jardin=pja,cesped=cesped,enlosado=enlosado,terrizo=terrizo,plaza=plaza.difference(suelto),rosa=rosa,cemento=unary_union([EXPL_,pes.difference(pev),resto.difference(suelto),LineString([(-1,7.5),(12.6,-28.7),(-2,-40.3)]).buffer(.6).difference(plaza)]),acera=aceras,losas=losas,rojas=rojas,solar=solar,asfalto=camino['asfalto'],camino=camino['tierra'],prado=prado,orilla=borde_,campo=unary_union([campo,patios]).difference(LineString([(-1,7.5),(12.6,-28.7),(-2,-40.3)]).buffer(.6)).difference(CER)).items()}
suelo['campo']+=malla('campo cerca',unary_union([campo,patios]).intersection(CER),1.25); suelo['empedrado']=malla('canto',canto,1.25); suelo['paseo']=malla('paseo bajo',FRS,1.25)
J=lambda g:[[[[round(a,2),round(b,2)] for a,b in r.coords[:-1]] for r in [q.exterior,*q.interiors]] for q in pols(g)]
# arboledas: manchas oscuras de la foto aerea a menos de 75 m de un camino de los alrededores
ch=cv2.GaussianBlur(cv2.resize(FO,None,fx=.25,fy=.25,interpolation=cv2.INTER_AREA),(0,0),1.5); hs=cv2.cvtColor(ch,cv2.COLOR_BGR2HSV); mk=((hs[...,2]<84)&(hs[...,0]>25)).astype(np.uint8)
mk=cv2.morphologyEx(cv2.morphologyEx(mk,cv2.MORPH_OPEN,np.ones((3,3),np.uint8)),cv2.MORPH_CLOSE,np.ones((5,5),np.uint8)); nl,la,st,_=cv2.connectedComponentsWithStats(mk)
cerc=unary_union([e.buffer(75) for n,k,w,e in EJES if n in('directa','carretera','pista','subida')]+[RECINTO.buffer(90)]).difference(unary_union([todos.buffer(4),RECINTO.buffer(2),*[e.buffer(w/2+2.2) for n,k,w,e in EJES]])).intersection(box(-400,235,560,900)); pc=prep(cerc); rg=np.random.default_rng(7); BOSQUE=[]
for gx_ in np.arange(-200,560,5.2):
    for gy_ in np.arange(235,890,5.2):
        x_=gx_+rg.uniform(-1.9,1.9); y_=gy_+rg.uniform(-1.9,1.9); i_=int(x_+680); j_=int(900-y_)
        if 0<=i_<1800 and 0<=j_<1400 and la[j_,i_] and st[la[j_,i_],4]>45 and pc.contains(Point(x_,y_)): BOSQUE.append([round(x_,1),round(y_,1),1 if x_>20 else 0,round(rg.uniform(.75,1.2),2)])
print('arboles de la foto',len(BOSQUE))
# tapias y muretes
RUINA=next(g for r,g in PAR if r=='5198401UM3159N')   # iglesia del Salvador: tiene muros propios en mundo.js
bor=calle.boundary.difference(unary_union([todos.buffer(.35),solar.buffer(.3),cab.buffer(9),nave.buffer(3),casco.buffer(3).boundary.buffer(1),SINP])).simplify(.05); tap=[]
con=unary_union([g for r,g in PAR if g.intersection(todos).area>8]); cp=prep(con.buffer(.2)); cc_=prep(casco)
for l in getattr(bor,'geoms',[bor]):
    q=list(l.coords)
    if l.length>.4:                                  # la tapia llega hasta la pared de la casa, sin dejar rendija
        for k,o in ((0,1),(-1,-2)):
            e=todos.boundary.interpolate(todos.boundary.project(Point(q[k]))).coords[0]; d=math.dist(e,q[k])
            if .02<d<.6 and ((e[0]-q[k][0])*(q[k][0]-q[o][0])+(e[1]-q[k][1])*(q[k][1]-q[o][1]))/(d*(math.dist(q[k],q[o]) or 1))>-.3: q[k]=e if math.dist(q[k],q[o])>.8 else q[k]; 
            if math.dist(q[k],e)>.02 and d<.6: q=[e]+q if k==0 else q+[e]
    for a,b in zip(q,q[1:]):
        L=math.dist(a,b)
        if L<.4: continue
        m=((a[0]+b[0])/2,(a[1]+b[1])/2); n=(-(b[1]-a[1])/L,(b[0]-a[0])/L); s_=1 if not CALLE.contains(Point(m[0]+n[0]*.4,m[1]+n[1]*.4)) else -1
        baja=H(*m)-H(m[0]+n[0]*s_*9,m[1]+n[1]*s_*9)
        h=2.2 if cp.intersects(Point(m)) and cc_.contains(Point(m[0]+n[0]*s_*3,m[1]+n[1]*s_*3)) else .85 if baja>1.4 and m[0]<420 else 0
        if baja>2.2 and h>1: h=.95
        if not h or RUINA.distance(Point(m))<.35: continue
        k=max(1,math.ceil(L/6))
        for i in range(k):
            p=[a[0]+(b[0]-a[0])*i/k,a[1]+(b[1]-a[1])*i/k]; r_=[a[0]+(b[0]-a[0])*(i+1)/k,a[1]+(b[1]-a[1])*(i+1)/k]
            tap.append([*[round(v,2) for v in (*p,*r_,H(*p),H(*r_))],h])
val=solar.boundary.intersection(calle.buffer(.15)); val=[[[round(v,2) for v in a],[round(v,2) for v in b]] for l in getattr(val,'geoms',[val]) if l.geom_type=='LineString' for a,b in zip(l.coords,l.coords[1:]) if math.dist(a,b)>.4]
ZN=Polygon(BJ['zona']).buffer(0); pasos=unary_union([e.buffer(w/2+.6) for n,k,w,e in EJES]); pu=Point(PIS['puerta']).buffer(2.4)
for l in BJ['tapias']:
    for a,b in zip(l,l[1:]):
        k=max(1,math.ceil(math.dist(a,b)/6))
        for i in range(k):
            q=[[a[0]+(b[0]-a[0])*(i+v)/k,a[1]+(b[1]-a[1])*(i+v)/k] for v in(0,1)]; tap.append([*[round(v,2) for v in(*q[0],*q[1],H(*q[0]),H(*q[1]))],.8])
_rl=RM.project(Point(ESR['b'])); _rh=RM.project(Point(ESR['c'])); RMURO=RM.buffer(.27,cap_style=2).difference(Polygon([erp(_l+.05,-.7),erp(_u,-.7),erp(_u,.7),erp(_l+.05,.7)]))
_rp=lambda s_,d_:(lambda p,q:(p.x-(q.y-p.y)/.02*d_,p.y+(q.x-p.x)/.02*d_))(RM.interpolate(s_-.01),RM.interpolate(s_+.01))
OBS=unary_union([OBS,RMURO,CAS,LineString([erp(.0,ESR['ancho']),erp(_u,ESR['ancho'])]).buffer(.05),Point(_rp(*RON['poste'])).buffer(.08,quad_segs=2)]+[Polygon([_rp(a,.2),_rp(b,.2),_rp(b,.72),_rp(a,.72)]) for a,b in RON['poyos']]+[Point(q[:2]).buffer(.16,quad_segs=2) for q in RON['farolas']]+[Point(q[:2]).buffer(q[2]+.05,quad_segs=3) for q in(RON['columna'],RON['columna2'])]+[Point(q).buffer(.1,quad_segs=2) for q in RON['bolardos']]+[Point(q).buffer(.3,quad_segs=2) for q in RON['piedras']]+[Point(q[:2]).buffer(.15,quad_segs=2) for q in RON['arboles']])
murete=unary_union([LineString([t[:2],t[2:4]]) for t in tap]).buffer(.18,cap_style=2); seto=RECINTO.exterior.buffer(.5).difference(pu)
libre=unary_union([BAJI,FRANJA,Polygon([erp(_l+.05,-.6),erp(_u,-.6),erp(_u,.6),erp(_l+.05,.6)]),ZN,pasos,*[e.buffer(w/2+7) for n,k,w,e in EJES if n in('subida','monte','wamba','lateral')]+[EXPL],RECINTO.buffer(-.2),pu]).difference(unary_union([RMURO,CAS,LETR,todos,CARRO,seto,vaso,chica,Point(BJ['torre'][:2]).buffer(BJ['torre'][2]),*[Point(q[:2]).buffer(q[2],quad_segs=5) for q in SILOS],Point(BJ['hito'][:2]).buffer(.45),*[Point(a[:2]).buffer(.25,quad_segs=2) for a in BJ['arboles']]])).difference(LineString([(-29.1,104.3),(-24.7,107.9),(-19.7,116)]).buffer(.18)).difference(murete.difference(unary_union([BAJI.buffer(.6),LineString([(-28.2,91),(-21.2,95.9),(-24.6,99.2)]).buffer(1.2)]+[e.buffer(w/2-.3) for n,k,w,e in EJES])))
_ff=[LineString([f['a'],f['b']]) for f in F['paredes']+FN]; tap=[t for t in tap if not any(l_.distance(Point(t[:2]))<.45 and l_.distance(Point(t[2:4]))<.45 for l_ in _ff)]      # una tapia pegada a una fachada sobra
BOCA=unary_union([e.buffer(w/2-.3) for n,k,w,e in EJES]); LES=unary_union([LT.buffer(.8),LineString(ESC['linea']).buffer(.5)]+[LineString([q['a'],q['b']]).buffer(.7) for q in TPS['muros']]+[_ab.buffer(.6),RM.buffer(1),RB.buffer(1),LineString([(-28.2,91),(-21.2,95.9),(-24.6,99.2)]).buffer(1.2),FRANJA]); tap=[t for t in tap if not LineString([t[:2],t[2:4]]).intersects(BOCA) and not LES.contains(Point((t[0]+t[2])/2,(t[1]+t[3])/2))]
paseo=max(pols(unary_union([calle,libre,PORCHE]).difference(unary_union([OBS,Point(lpol(8.46,.25)).buffer(.2),Point(lpol(12.5,.3)).buffer(.2),Polygon([lpol(7.2,-.1),lpol(8.05,-.1),lpol(8.05,.35),lpol(7.2,.35)])])).buffer(-.01).simplify(.04)),key=lambda g:g.area)
cho=[[[round(v,2) for v in a],[round(v,2) for v in b]] for r in [paseo.exterior,*paseo.interiors] for a,b in zip(r.coords,r.coords[1:])]
casas=[{'n':c['n'],'g':J(unary_union([loc(g) for g in c['contorno']]))} for c in C if c['n'] not in F['quitar']]+[{'n':q['casa'],'g':J(Polygon(q['g']))} for q in CAR['anadidas']]
rel={'x':gx0+2.5,'y':gy0-2.5,'n':640,'d':base64.b64encode(np.round(M*100).astype('<i2').tobytes()).decode()}
# nombre de la calle en cada punto: votan los portales mas cercanos que se ven sin cruzar edificios
CA=json.loads((R/'datos/calles.json').read_text(encoding='utf-8'))['portales'];
for c in json.loads((R/'datos/placas.json').read_text(encoding='utf-8'))['cambios']:   # lo que ponen las placas manda sobre el Catastro
    v=CA.pop(c['catastro'],[]); si=[p for p in v if p[1]>=c.get('y_min',-1e9)]; no=[p for p in v if p not in si]; CA.setdefault(c['placa'],[]).extend(si)
    if no: CA[c['catastro']]=no
NOM=sorted(CA); por=[(x,y,i) for i,n in enumerate(NOM) for x,y in CA[n]]; PXY=np.array([p[:2] for p in por])
PLZ=[('Plaza Mayor',PLAZA2),('Plaza de Santa María',Polygon([(-52,-3),(-46,-12),(-30,-9),(-12,1),(-8,9),(-14,13),(-34,15),(-42,12)])),('Plaza del Salvador',Polygon([(44.9,-100.2),(43.8,-88),(47.2,-85.6),(48,-81.7),(57,-76),(66,-71.5),(76,-66.5),(83.5,-62),(88.5,-75),(82,-78.4),(78.2,-80.2),(80.6,-89.4),(64,-97.5),(56.3,-102.1),(50.5,-109.5)]))]
gx,gy,gp=-140,150,2; nx,ny=290,190; IT=STRtree([g for g in pols(todos)]); GP=pols(todos); rot=np.zeros((ny,nx),np.uint8); cp_=prep(calle.buffer(1.5))
for j in range(ny):
    for i in range(nx):
        p=Point(gx+(i+.5)*gp,gy-(j+.5)*gp)
        if not cp_.contains(p): continue
        q=[n for n,g in PLZ if g.contains(p)]
        if q: rot[j,i]=NOM.index(q[0])+1; continue
        d=np.hypot(PXY[:,0]-p.x,PXY[:,1]-p.y); vo=Counter_()
        for k_ in np.argsort(d)[:9]:
            if d[k_]>45: break
            l=LineString([p,PXY[k_]]); tapa=sum(GP[a].intersection(l).length for a in IT.query(l)); vo[por[k_][2]]+=(1 if tapa<4 else .12)/(d[k_]+3)**2
        if vo: rot[j,i]=max(vo,key=vo.get)+1
fil=rot.copy()
for j in range(1,ny-1):
    for i in range(1,nx-1):
        if rot[j,i]:
            v=[a for a in rot[j-1:j+2,i-1:i+2].ravel() if a]; m_=max(set(v),key=v.count); fil[j,i]=m_ if v.count(m_)>=5 else rot[j,i]
nombres={'x':gx,'y':gy,'p':gp,'nx':nx,'ny':ny,'n':NOM,'d':base64.b64encode(fil.tobytes()).decode()}
(R/'datos/escena.json').write_text(json.dumps({'poli':{k:v for k,v in PL.items() if k[0]!='_' and k!='fuente'},'ronda':{**{k:v for k,v in RON.items() if k[0]!='_' and k!='cruce'}},'parque':PQ,'contrafuertes':CONTR,'luces':{k:FAR[k] for k in('brazos','postes','forja_suelta')},'triana':{k:v for k,v in TRI.items() if k[0]!='_' and k!='fuente'},'escuela':ESC,'carr':{**{k:CAR[k] for k in('portones','arboles','cajas','antena','elevador','rotulo','cementerio','silos')},'pilares':PIL},'cierres':{'muros':TPS['muros'],'arboles':TPS['arboles']},'cuerpos':sal,'esquinas':ESQ,'paredes':F['paredes']+FN,'suelo':suelo,'bordillo':J(aceras)+J(losas)+J(rojas),'tapias':tap,'valla':val,'choque':cho,'casas':casas,'fino':{'x':fx0,'y':fy0,'nx':fnx,'ny':fny,'d':base64.b64encode(np.diff(FI,axis=1,prepend=0).astype('<i2').tobytes()).decode()},'mob':{k:v for k,v in MOB.items() if k not in('_ayuda','fuente','cesped','enlosado','tierra','estribos')},'nombres':nombres,'relieve':rel,'bajada':{**BJ,'silos':SILOS+CAR['silos'],'bosque':BOSQUE+CAR['arbolitos'],'zE':round(zE,2),'ejes':[[w,[[round(v,2) for v in e.interpolate(u).coords[0]] for u in np.linspace(0,e.length,max(2,int(e.length/2.5)))]] for n,k,w,e in EJES if k=='asfalto' and n!='carretera'],'zp':round(ZP,2),'z':[J(e.buffer(w/2,cap_style=2)) for n,k,w,e in EJES],'esc':[[*[round(v,2) for v in e_.interpolate(u).coords[0]],*[round(v,3) for v in np.array(e_.interpolate(u+.5).coords[0])-np.array(e_.interpolate(u-.5).coords[0])]] for n,k,w,e_ in EJES[:1] for u in np.arange(e_.project(Point(9,BJ['escalones'][0])),e_.project(Point(0,BJ['escalones'][1])),BJ['escalones'][2])]}},ensure_ascii=False,separators=(',',':')),encoding='utf-8')
_im=cv2.resize(FO,(3072,2389),interpolation=cv2.INTER_AREA); _mk=np.zeros(_im.shape[:2],np.uint8); _k=3072/1800      # bajo cada nave y su sombra se borra el tejado de la foto (en la foto cae corrido hacia el noroeste)
for e in esp:
    if 'visto' not in e and not(e['pol'].distance(EJES[-3][3])<75 or e['pol'].distance(EJES[-2][3])<75): continue
    h_=e.get('alto',5); w_=unary_union([_tr(e['pol'],lambda P,t=t:P+np.array([-.09*h_*t*1.4-t*1.2,.21*h_*t*1.4])) for t in(0,.5,1)]).buffer(1.6)
    for g in pols(w_): cv2.fillPoly(_mk,[np.int32([((x+680)*_k,(900-y)*_k) for x,y in g.exterior.coords])],1)
cv2.fillPoly(_mk,[np.int32([((x+680)*_k,(900-y)*_k) for x,y in EXPL.buffer(1.5).exterior.coords])],1)
_im=cv2.inpaint(_im,_mk,4,cv2.INPAINT_TELEA); _gr=np.random.default_rng(3).normal(0,5,_mk.shape)[...,None]; _im=np.where(_mk[...,None]>0,np.clip(cv2.GaussianBlur(_im,(0,0),2)+_gr,0,255),_im).astype(np.uint8)
cv2.imwrite(str(R/'src/texturas/campo.webp'),_im,[cv2.IMWRITE_WEBP_QUALITY,60])
from collections import Counter
print('tejados',dict(TIPOS),'remates',Counter(r[0] for e in sal for r in e['rem'])); print('cuerpos',len(sal),'muros',sum(len(e['muros']) for e in sal),'tapias',len(tap),'choque',len(cho),'paseo m2',round(paseo.area),'de',round(calle.area),'KB',(R/'datos/escena.json').stat().st_size//1024); print(Counter(e['teja'] for e in sal))
(R/'datos/escena.txt').write_text(base64.b64encode(gzip.compress((R/'datos/escena.json').read_bytes(),9)).decode()); (R/'datos/escena.json').unlink(); print('paquete KB',(R/'datos/escena.txt').stat().st_size//1024)

if len(sys.argv)>3:
    v=np.array([c[0] for c in CR]); print(np.histogram(v,[0,1,2,3,4,5,6,7,8,9,10,12,15,20,30])); print([c for c in sorted(CR) if c[3]>60][::9])
