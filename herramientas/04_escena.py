"""Junta Catastro + fichas de pared y calcula muros, tejados y suelo. Uso: 04_escena.py carpeta_proyecto"""
import sys, json, math, zlib
from pathlib import Path
import numpy as np
from shapely.geometry import Polygon, LineString, Point, box, MultiPolygon, shape
from shapely.ops import unary_union
from shapely import constrained_delaunay_triangles, set_precision
R=Path(sys.argv[1]); OX,OY=334980,4619650; RADIO=105
F=json.loads((R/'datos/fachadas/calle-hospital.json').read_text(encoding='utf-8'))
C=[c for c in json.loads((R/'datos/casas.json').read_text(encoding='utf-8'))['casas'] if math.hypot(c['centro'][0]-OX,c['centro'][1]-OY)<RADIO]
PAR=[(p['ref'],shape(p['g']).buffer(0)) for p in json.loads((R/'datos/parcelas-prueba.json').read_text())]
loc=lambda g:Polygon([(x-OX,y-OY) for x,y in g['fuera']],[[(x-OX,y-OY) for x,y in h] for h in g['huecos']]).buffer(0)
pols=lambda g:[q for q in getattr(g,'geoms',[g]) if q.geom_type=='Polygon' and q.area>.02]
def plano(a,b,alto,s,dentro):
    a,b=np.array(a,float),np.array(b,float); t=(b-a)/np.linalg.norm(b-a); n=np.array([-t[1],t[0]])
    if (np.array(dentro)-a)@n<0: n=-n
    return (alto-s*(a@n), s*n[0], s*n[1])          # z = k + gx x + gy y
z=lambda P,x,y:min(k+gx*x+gy*y for k,gx,gy in P)
def semiplano(c,gx,gy):                             # c+g.p<=0
    m=math.hypot(gx,gy)
    if m<1e-9: return box(-400,-400,400,400) if c<=1e-9 else Polygon()
    n=np.array([gx,gy])/m; p=-n*c/m; t=np.array([-n[1],n[0]]); L=600
    return Polygon([p+t*L,p-t*L,p-t*L-n*L,p+t*L-n*L])
def regiones(pol,P):
    for i,p in enumerate(P):
        r=pol
        for j,q in enumerate(P):
            if i!=j: r=r.intersection(semiplano(p[0]-q[0]+(1e-7 if j<i else 0),p[1]-q[1],p[2]-q[2]))
        for g in pols(r): yield p,g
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
esp=[]                                              # cuerpos: dict(pol,planos,teja,muro,vuelo,casa)
def gen(casa,pol,alto,muro=None,teja=None,s=.3):
    for g in pols(pol):
        if g.area<1.5: continue
        r=np.array(g.minimum_rotated_rectangle.exterior.coords)[:4]; l=[np.linalg.norm(r[(i+1)%4]-r[i]) for i in range(4)]; i=int(np.argmax(l))
        c=g.minimum_rotated_rectangle.centroid.coords[0]; h=zlib.crc32(f'{casa}{round(c[0])}'.encode())
        P=[plano(r[i],r[(i+1)%4],alto,s,c),plano(r[(i+2)%4],r[(i+3)%4],alto,s,c)]
        esp.append(dict(casa=casa,pol=g,planos=P,teja=teja or ['vieja','vieja','gris','roja'][h%4],muro=muro or ['g_adobe','g_crema','g_claro','g_ocre','g_gris'][h//7%5],vuelo=.25))
porcasa={}
for x in F['cuerpos']: porcasa.setdefault(x['casa'],[]).append(x)
ref={c['ref']:c for c in C}; mapa={c['n']:c for c in C}
for c in C:
    n=c['n']
    if n in F['quitar'] or n==71: continue
    partes=[(i,p['plantas'],unary_union([loc(g) for g in p['poligonos']])) for i,p in enumerate(c['partes'])]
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
        if i not in usados and pl>0: gen(n,pol,3.2 if pl==1 else 2.75*pl+.3)
# Iglesia (71): cabecera alta, nave con portico, cuerpo oeste
S=(-26.3,4.5); T=(-12.5,10.8); s=.42
cab=Polygon([(-13,12),(-1,17.4),(.4,22.7),(-.5,24.7),(-2.3,28.8),(-7.4,31.3),(-19.2,25.2)])
co=list(cab.exterior.coords); cc=cab.centroid.coords[0]
esp.append(dict(casa=71,pol=cab,planos=[plano(co[i],co[i+1],15,.42,cc) for i in range(len(co)-1)],teja='vieja',muro='sillar',vuelo=.35))
nave=Polygon([S,T,(-13,12),(-19.2,25.2),(-20.6,28.4),(-35,21.8),(-33.1,17.9),(-29,9.8)]); p=plano(S,T,4.25,s,nave.centroid.coords[0])
Pn=[p,(4.25*2+s*19.5-p[0],-p[1],-p[2])]; k,gx,gy=p
port=nave.intersection(semiplano(k-4.25-s*3.6,gx,gy))
esp.append(dict(casa=71,pol=nave,planos=Pn,teja='roja',muro='piedra',vuelo=.75,muros=nave.difference(port)))
esp.append(dict(casa=71,pol=Polygon([S,(-29,9.8),(-28.4,10.1),(-25.75,4.75)]),planos=[(q[0]-.08,q[1],q[2]) for q in Pn],teja=None,muro='piedra',vuelo=0))
esp.append(dict(casa=71,pol=Polygon([(-36,16.6),(-32.5,8.2),(-29,9.8),(-32.9,18)]),planos=[(9.2,0,0)],teja='losa',muro='sillar',vuelo=0))
esp.append(dict(casa=71,pol=Polygon([(-35.2,16.2),(-32.0,9.0),(-30.6,9.6),(-33.9,16.7)]),planos=[(10.3,0,0)],teja='losa',muro='sillar',vuelo=0,base=9.1))
def cerca(a,b):
    m=np.array([(a[0]+b[0])/2,(a[1]+b[1])/2]); t=np.array(b)-np.array(a); L=np.linalg.norm(t); t=t/max(L,1e-9)
    for f in F['paredes']:
        A,B=np.array(f['a']),np.array(f['b']); l=np.linalg.norm(B-A); w=(B-A)/l; u=(m-A)@w; d=abs((m-A)@np.array([-w[1],w[0]]))
        if -.1<u<l+.1 and d<.6 and abs(t@w)>.8: return True
    return False
todos=unary_union([e['pol'] for e in esp]); sal=[]
for n,e in enumerate(esp):
    otros=unary_union([q['pol'] for m,q in enumerate(esp) if m!=n and q['pol'].distance(e['pol'])<2 and q.get('base',0)==0]); P=e['planos']; te=[]
    if e['teja']:
        cub=e['pol'] if e['vuelo']==0 else e['pol'].buffer(e['vuelo'],join_style=2,mitre_limit=2).difference(otros.buffer(.01))
        cub=unary_union([g for g in pols(cub) if g.intersects(e['pol'].buffer(-.05))])
        for p,g in regiones(cub,P): te.append({'p':[round(v,5) for v in p],'g':[[[round(a,3),round(b,3)] for a,b in r.coords[:-1]] for r in [g.exterior,*g.interiors]]})
    mu=[]
    for g in pols(e.get('muros',e['pol'])):
        for r in [g.exterior if g.exterior.is_ccw else g.exterior.reverse(),*[i.reverse() if i.is_ccw else i for i in g.interiors]]:
            q=list(r.coords)
            for a,b in zip(q,q[1:]):
                if math.dist(a,b)<.03 or cerca(a,b) and e['casa']!=71 or e['casa']==99 and max(a[1],b[1])<-22.3 and max(a[0],b[0])<17.7: continue
                mu.append({'a':[round(v,3) for v in a],'b':[round(v,3) for v in b],'t':perfil(a,b,P)})
    sal.append({'casa':e['casa'],'teja':e['teja'],'muro':e['muro'],'base':e.get('base',0),'tejado':te,'muros':mu})
# perfil superior de cada pared con ficha
for f in F['paredes']:
    m=((f['a'][0]+f['b'][0])/2,(f['a'][1]+f['b'][1])/2); cs=[e for e in esp if e['casa']==f['casa']]
    e=min(cs,key=lambda e:(round(e['pol'].distance(Point(m)),2),-e['pol'].buffer(.3).intersection(LineString([f['a'],f['b']])).length)); f['t']=perfil(f['a'],f['b'],e['planos'])
    c=e['pol'].representative_point().coords[0]; A,B=np.array(f['a']),np.array(f['b']); w=(B-A)/np.linalg.norm(B-A); nn=np.array([-w[1],w[0]])
    q=np.array(m)+nn*.5
    f['n']=[round(float(v),5) for v in (-nn if e['pol'].contains(Point(q)) else nn)]
# Suelo: lo que no es parcela ni edificio es calle
circ=Point(-8,0).buffer(RADIO+40); parc=unary_union([g for r,g in PAR]); calle=[g for g in pols(circ.difference(unary_union([parc,todos]).buffer(.02).buffer(-.02))) if g.contains(Point(-20,0))][0]
aceras=[]
for a,b,w in [((-.6,5.5),(6.5,-12.8),.85),((6.5,-12.8),(12.4,-28.2),.85),((3.5,5.2),(7.1,-3.6),.6),((11.1,-13.6),(14.7,-22.5),.7),((14.7,-22.5),(17.6,-23.6),.9),((17.6,-23.3),(22.6,-21.4),.9)]:
    aceras.append(LineString([a,b]).buffer(w,cap_style=2))
aceras=unary_union(aceras).intersection(calle).buffer(-.02).buffer(.02)
plaza=calle.intersection(unary_union([Polygon([(-120,-40),(-2,-20),(-2.5,9),(-1.5,16),(-20,60),(-120,120)]),])).difference(aceras)
resto=calle.difference(aceras).difference(plaza)
solar=unary_union([g for r,g in PAR if r in [mapa[n]['ref'] for n in F['quitar'] if n in mapa]]).difference(todos)
patios=circ.difference(calle).difference(solar)
J=lambda g:[[[[round(a,2),round(b,2)] for a,b in r.coords[:-1]] for r in [q.exterior,*q.interiors]] for q in pols(g)]
def T3(nom,g):                                      # suelo ya partido en triangulos, sin solapes
    q=[t for p in pols(set_precision(g,.005)) for t in constrained_delaunay_triangles(p).geoms if t.area>1e-5]
    d=abs(sum(t.area for t in q)-g.area); assert d<g.area*.002+.5,(nom,d,g.area)
    return [[[round(a,3),round(b,3)] for a,b in t.exterior.coords[:3]] for t in q]
# tapias: borde de parcela a la calle sin edificio
bor=calle.boundary.difference(unary_union([todos.buffer(.35),solar.buffer(.3),cab.buffer(9),nave.buffer(3),circ.boundary.buffer(1)])).simplify(.05); tap=[]
for l in getattr(bor,'geoms',[bor]):
    q=list(l.coords)
    for a,b in zip(q,q[1:]):
        if math.dist(a,b)>.4: tap.append([[round(v,2) for v in a],[round(v,2) for v in b]])
val=solar.boundary.intersection(calle.buffer(.15)); val=[[[round(v,2) for v in a],[round(v,2) for v in b]] for l in getattr(val,'geoms',[val]) if l.geom_type=='LineString' for a,b in zip(l.coords,l.coords[1:]) if math.dist(a,b)>.4]
libre=calle.difference(todos.buffer(.02)).simplify(.03); libre=max(pols(libre),key=lambda g:g.area); paseo=libre.intersection(Point(-10,-2).buffer(62)); paseo=max(pols(paseo),key=lambda g:g.area)
cho=[[[round(v,2) for v in a],[round(v,2) for v in b]] for r in [paseo.exterior,*paseo.interiors] for a,b in zip(r.coords,r.coords[1:])]
casas=[{'n':c['n'],'g':J(unary_union([loc(g) for g in c['contorno']]))} for c in C if c['n'] not in F['quitar']]
(R/'datos/escena.json').write_text(json.dumps({'cuerpos':sal,'paredes':F['paredes'],'suelo':{k:T3(k,g) for k,g in dict(plaza=plaza,cemento=resto,acera=aceras,tierra=patios,solar=solar).items()},'bordillo':J(aceras),'tapias':tap,'valla':val,'choque':cho,'casas':casas},ensure_ascii=False,separators=(',',':')))
print('cuerpos',len(sal),'muros',sum(len(e['muros']) for e in sal),'tapias',len(tap),'valla',len(val),'choque',len(cho),'KB',(R/'datos/escena.json').stat().st_size//1024)
for f in F['paredes']: print(f['casa'],round(math.dist(f['a'],f['b']),1),f['n'],f['t'])
import cv2
im=np.full((1300,1300,3),40,np.uint8); q=lambda r:np.int32([[(x+75)*10,(65-y)*10] for x,y in r])
for g,c in [(patios,(90,120,130)),(resto,(170,170,170)),(plaza,(140,150,175)),(aceras,(80,90,200)),(solar,(60,160,200))]:
    for p in J(g): cv2.fillPoly(im,[q(r) for r in p],c)
for e in sal:
    for t in e['tejado']: cv2.polylines(im,[q(r) for r in t['g']],True,(255,255,255) if e['teja'] else (0,0,255),1)
for a,b in tap: cv2.line(im,tuple(q([a])[0]),tuple(q([b])[0]),(0,255,255),2)
cv2.imwrite('/tmp/plano.png',im)
