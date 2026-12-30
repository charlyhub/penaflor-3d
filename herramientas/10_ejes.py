# Corrige los ejes de Wamba y del monte con lo medido sobre la ortofoto del PNOA (IGN) estirada a lo largo de cada carretera.
# Lee los ejes viejos de herramientas/ejes_v55.json y escribe datos/bajada.json (ejes), datos/electricos.json (postes y cables) y las marcas pintadas
import json,math,re
from pathlib import Path
from shapely.geometry import LineString,Point
from pyproj import Transformer
R=Path(__file__).resolve().parent.parent; V=json.loads((R/'herramientas/ejes_v55.json').read_text())
T=Transformer.from_crs(4326,25830,always_xy=True)
# a tantos metros del principio, cuanto se separa el centro de verdad (+ izquierda)
SEP={'wamba':[(0,1.3),(20,1.2),(30,1.1),(50,.8),(70,.95),(84,.3),(95,-.55),(104,-1),(110,-.8),(118,-.1),(128,.35),(150,.5),(180,.4),(210,.15),(240,.05),(260,.45),(280,.6),(300,.3),(330,.05),(355,-.1),(367,-.65),(376,-.65),(384,.1),(392,.7),(399,1.2),(410,1.6),(430,1.5),(450,1.05),(480,1.2),(510,1.35),(530,.8),(550,.15),(570,-.5),(590,-.8),(620,-1.05),(640,-.8),(660,-.4),(680,0),(700,.3),(720,1),(735,1.35),(760,1.6),(780,2),(800,2.2),(820,2.6),(840.6,2.9)],
'monte':[(0,.4),(10,.4),(30,.3),(50,-.15),(70,-.4),(90,0),(120,.1),(140,0),(175,-.3),(200,.2),(220,.4),(240,.4),(270,0),(300,-.1),(330,.3),(350,.7),(370,.4),(390,-.1),(405,-.3),(440,-.4),(460,-.7),(480,-.5),(500,.1),(520,.1),(540,-.2),(560,-.4),(580,-.1),(600,.5),(612,1),(640,1.3),(660,1.3),(680,1),(700,.6),(720,.3),(740,-.4),(755,-.8),(780,-1.3),(800,-1.8),(820,-2.4),(840,-2.7),(860,-2.8),(880,-2.9),(900,-2.8),(920,-2.6),(940,-2.3),(950,-2.1),(970,-1.7),(990,-1),(1010,-.3),(1030.8,.8)]}
def lin(t,d):
    for (a,u),(b,v) in zip(t,t[1:]):
        if d<=b: return u+(v-u)*(d-a)/(b-a)
    return t[-1][1]
def en(n,d,s=0):                                        # punto a d metros y s a la izquierda del eje viejo
    l=LineString(V[n]); d=max(0,min(l.length,d)); p,a,b=(l.interpolate(q) for q in (d,max(0,d-6),min(l.length,d+6))); m=math.hypot(b.x-a.x,b.y-a.y)
    return [round(p.x-(b.y-a.y)/m*s,2),round(p.y+(b.x-a.x)/m*s,2)]
N={}
for n in SEP:
    L=LineString(V[n]).length; D=sorted({*[LineString(V[n]).project(Point(p)) for p in V[n]],*[d for d,_ in SEP[n] if d<L]}); D=[d for i,d in enumerate(D) if i==0 or d-D[i-1]>4 or d==D[-1]]
    N[n]=[en(n,d,lin(SEP[n],d)) for d in D]
p=R/'datos/bajada.json'; J=json.loads(p.read_text(encoding='utf-8'))
for k in J['caminos']:
    if k[0] in N: k[3]=N[k[0]]; k[2]={'wamba':6.3,'monte':6.1}[k[0]]
    if k[0]=='carretera' and k[3][0][0]<230: k[3]=[[493.6,131.5],[491,146.9],[486.6,157.8],[479.6,162.1],[467.7,160],[446,149.6],[418.9,137.7],[386.4,125.3],[359.3,123.7],[321.4,125.3],[283.5,133.4],[256.4,144.2],[234.8,156.7]]+k[3][1:]      # el tramo que faltaba hasta la carretera del monte
p.write_text(re.sub(r'\[\s+([-\d.]+),\s+([-\d.]+)\s+\]',r'[\1, \2]',json.dumps(J,ensure_ascii=False,indent=1)),encoding='utf-8')
E={n:LineString(N[n]) for n in N}
# ---- postes: desde la sombra en la ortofoto (metros por el eje viejo, separacion) o cruzando la vista de la calle con la orilla
def orilla(n,sep,lat,lon,rumbo,px,W=819,A=614,fov=75):
    x,y=T.transform(lon,lat); x-=334980; y-=4619650; f=A/2/math.tan(math.radians(fov/2)); a=math.radians(rumbo)+math.atan((px-W/2)/f)
    c=LineString([(x+4*math.sin(a),y+4*math.cos(a)),(x+140*math.sin(a),y+140*math.cos(a))]).intersection(E[n].offset_curve(sep)); q=[g for g in getattr(c,'geoms',[c]) if g.geom_type=='Point']
    q.sort(key=lambda g:math.dist((g.x,g.y),(x,y))); return [round(q[0].x,2),round(q[0].y,2)]
P=[]                                                     # [linea, x, y, alto, material, farola]
def pon(l,q,h,m,f=1): P.append([l,*q,h,m,f])
for d,s,f in [(18.5,-3.2,1),(50.5,-2.55,1),(84.2,-2.55,1)]: pon('w1',en('wamba',d,s),7.6,'hormigon',f)
pon('w1',[400.3,4.35],8,'hormigon'); pon('w1',orilla('wamba',4,41.711468,-4.9779627,105,317),7.4,'hormigon')
for q in [(343),(376)]: pon('w1',orilla('wamba',4.1,41.7112519,-4.9768924,110,q),8,'hormigon')
pon('w2',orilla('wamba',12.6,41.7109068,-4.9753563,85,350),8,'madera'); pon('w2',orilla('wamba',14.2,41.7109068,-4.9753563,85,395),8,'madera')
pon('w2',orilla('wamba',14.4,41.7108644,-4.9736153,60,154),8.4,'madera',0); pon('w2',orilla('wamba',14.4,41.7108644,-4.9736153,60,435),8,'madera')
pon('w2',orilla('wamba',14.4,41.710937,-4.9723578,40,136),8.4,'madera',0); pon('w2',orilla('wamba',14.6,41.710937,-4.9723578,40,524),8,'madera')
for d,s in [(54,-4.1),(93,-4.2),(147,-3.9),(186,-4.1),(216,-3.5),(254,-3.6),(298,-3.9),(342,-3.6),(386,-3.6)]: pon('m1',en('monte',d,s),7.8,'madera')
pon('m0',orilla('monte',4.1,41.7122908,-4.9789556,60,330),8.2,'hormigon',0); pon('m0',orilla('monte',4.4,41.7122908,-4.9789556,60,477),8,'hormigon')
pon('m2',orilla('monte',4.2,41.7146295,-4.9752812,60,265),8,'hormigon'); pon('m2',orilla('monte',4.3,41.7150183,-4.9747767,45,265),8,'hormigon'); pon('m2',orilla('monte',4.3,41.7150183,-4.9747767,45,360),7.8,'hormigon')
pon('m3',orilla('monte',-4.6,41.7146295,-4.9752812,60,415),8.6,'madera',0); pon('m3',orilla('monte',-5,41.7150183,-4.9747767,45,580),8.8,'madera',0); pon('m3',en('monte',564,-4.2),8,'hormigon')
orden={'w':'wamba','m':'monte'}; P.sort(key=lambda q:(q[0],E[orden[q[0][0]]].project(Point(q[1:3]))))
S=[]                                                     # farola hacia el eje de la carretera
for l,x,y,h,m,f in P:
    e=E[orden[l[0]]]; q=e.interpolate(e.project(Point(x,y))); d=math.hypot(q.x-x,q.y-y); S.append([l,x,y,h,m,f,round((q.x-x)/d,3),round((q.y-y)/d,3),round(d,2)])
(R/'datos/electricos.json').write_text(json.dumps({'fuente':'Postes situados por su sombra en la ortofoto PNOA (IGN) y vistos en la calle; 1 a 3 m de margen','postes':S},ensure_ascii=False).replace('], [','],\n['),encoding='utf-8')
# ---- marcas pintadas vistas en la ortofoto
M={'w_bandas':[en('wamba',d) for d in (513,534.3,539,545,553,562,571.5,583.5,658.5,680,685,691,698.5,707,717,729)],'w_50':en('wamba',521),'w_70':en('wamba',667),'w_lomo':en('wamba',473),'w_raya':en('wamba',734),'m_lomo':en('monte',755.5),'m_50':en('monte',976.5),'m_damero':[en('monte',d) for d in (995.5,1013,1029.5)]}
(R/'herramientas/marcas.json').write_text(json.dumps(M)); print(len(S),'postes'); print(*S,sep='\n'); print(M)
