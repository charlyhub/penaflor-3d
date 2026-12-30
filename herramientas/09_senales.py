# Coloca las senales vistas en las carreteras: rayo desde el punto de la foto cruzado con la orilla de la carretera. Escribe datos/senales.json
import json,math,sys
from pathlib import Path
from pyproj import Transformer
from shapely.geometry import LineString,Point
R=Path(__file__).resolve().parent.parent
T=Transformer.from_crs(4326,25830,always_xy=True)
EJ={k[0]:(k[2],LineString(k[3])) for k in json.loads((R/'datos/bajada.json').read_text(encoding='utf-8'))['caminos']}
def rayo(lat,lon,rumbo,fov,px,W=717,A=538):
    x,y=T.transform(lon,lat); f=(A/2)/math.tan(math.radians(fov/2)); a=math.radians(rumbo+math.degrees(math.atan((px-W/2)/f)))
    return (x-334980,y-4619650),(math.sin(a),math.cos(a))
def cae(eje,lado,sep,v):                                 # lado +1: izquierda del eje segun crece
    w,l=EJ[eje]; o=l.offset_curve(lado*(w/2+sep)); p,d=rayo(*v)
    c=LineString([(p[0]+d[0]*3,p[1]+d[1]*3),(p[0]+d[0]*400,p[1]+d[1]*400)]).intersection(o)
    ps=[g for g in getattr(c,'geoms',[c]) if g.geom_type=='Point' and not g.is_empty]
    ps.sort(key=lambda q:math.dist((q.x,q.y),p)); return p,[(round(q.x,1),round(q.y,1),round(math.dist((q.x,q.y),p))) for q in ps]
if __name__=='__main__':
    V={
    'entrada W':('wamba',1,1.6,(41.7108407,-4.9743566,275,60,409)),
    'panel curva 1 (290)':('subida',-1,1.5,(41.7145129,-4.9797106,290,60,162)),
    'P14 sub':('subida',1,1.6,(41.7145708,-4.9771694,274,22,431)),
    '70 sub':('subida',-1,1.6,(41.7145494,-4.9785689,85,60,494)),
    'km16':('monte',-1,1.5,(41.7134884,-4.9767025,214,20,401)),
    'animales':('subida',1,1.8,(41.7146096,-4.9754176,303,20,569)),
    'salida S':('subida',1,1.8,(41.7146096,-4.9754176,303,20,77)),
    'salida S b':('subida',1,1.8,(41.7147095,-4.9759092,20,75,490)),
    'entrada S':('subida',-1,1.8,(41.7146724,-4.9762689,85,50,489)),
    'pc a':('subida',-1,1.5,(41.7155821,-4.9811748,290,60,651)),'pc b':('subida',-1,1.5,(41.7155821,-4.9811748,290,60,413)),
    'pc c':('subida',-1,1.5,(41.7148891,-4.9806347,133,25,435)),'pc d':('subida',-1,1.5,(41.7148891,-4.9806347,133,25,491)),
    'pc e':('subida',-1,1.5,(41.7181383,-4.9834036,320,60,690)),'pc f':('subida',-1,1.5,(41.7181383,-4.9834036,320,60,543)),
    'pc g':('subida',-1,1.5,(41.7163846,-4.9830306,340,60,178)),
    'pc h':('subida',-1,1.5,(41.7171263,-4.983466,185,30,475)),
    'km17 n':('subida',1,1.5,(41.7171263,-4.983466,170,60,319)),'km17 s':('subida',-1,1.5,(41.7171263,-4.983466,170,60,543)),
    'resalto M':('monte',1,1.6,(41.7170891,-4.9722413,225,50,484)),
    'salida M':('monte',-1,1.8,(41.7175646,-4.9716093,48,20,643)),'entrada M':('monte',1,1.8,(41.7181732,-4.9708118,225,60,409)),'entrada M b':('monte',1,1.8,(41.7175646,-4.9716093,48,20,18)),
    '50 M':('monte',1,1.6,(41.7181732,-4.9708118,225,60,690)),
    'tri w':('wamba',-1,1.6,(41.7109496,-4.975599,115,60,333)),
    }
    for k,(e,l,s,v) in V.items(): p,q=cae(e,l,s,v); print(k,[round(c,1) for c in p],q)
    for k,(la,lo,h,f,px,W,A) in {'espina A':(41.71186,-4.980237,328,16,400,819,614),'espina B':(41.7120054,-4.9805087,48,50,338,717,538),'espejo A':(41.71186,-4.980237,328,16,488,819,614),'espejo B':(41.7120054,-4.9805087,48,50,365,717,538),'wamba izq A':(41.71186,-4.980237,297,16,388,717,538),'stop A':(41.71186,-4.980237,297,16,441,717,538),'stop B':(41.7120054,-4.9805087,170,75,122,717,538),'stop2 A':(41.71186,-4.980237,328,16,740,819,614),'wamba der':(41.7120054,-4.9805087,96,16,415,717,538),'ninos':(41.7120054,-4.9805087,96,16,201,717,538),'azul':(41.7117147,-4.979551,275,16,355,717,538),
      'J espina i':(41.7146096,-4.9754176,20,75,405,717,538),'J espina d':(41.7146096,-4.9754176,280,70,105,717,538),'J stop':(41.7146096,-4.9754176,280,70,141,717,538),'B stop':(41.7147095,-4.9759092,112,30,360,717,538),'B redonda':(41.7147095,-4.9759092,112,30,455,717,538),'J cicl':(41.7146096,-4.9754176,20,75,147,717,538),'J a60':(41.7146096,-4.9754176,134,22,462,717,538),'J wamba':(41.7146096,-4.9754176,134,22,618,717,538),'J espejo':(41.7146096,-4.9754176,110,75,660,717,538),'chev':(41.7143052,-4.9757189,205,40,180,819,614),'stop bajo 1':(41.718675,-4.9840615,310,25,346,717,538),'stop bajo 2':(41.7186974,-4.9841938,140,70,285,717,538)}.items():
        p,d=rayo(la,lo,h,f,px,W,A); print(k,[round(c,1) for c in p],'rumbo',round(math.degrees(math.atan2(d[0],d[1]))%360,1))
    # ---- lista definitiva ----
    # en carretera: [tipo, eje, lado, separacion, punto cercano, cara (+1 mira hacia donde crece el eje)]
    L=[('salida','wamba',-1,1.7,(734,-98.5),-1),('entrada','wamba',1,1.7,(738,-90),1),('50','wamba',1,1.5,(795,-90),1),('resalto','wamba',1,1.5,(893,-84),1),('ganado','wamba',-1,1.7,(704,-96),-1),('ciclistas','wamba',-1,1.9,(873,-94),-1),
       ('km15','wamba',-1,1.2,(902,-92),-1),('km15','wamba',1,1.2,(903,-83),1),('70','wamba',1,1.5,(940,-80),1),('fin_adelantar','wamba',-1,1.5,(985,-86),-1),
       ('km16','monte',-1,1.2,(562.7,182.3),1),('resalto','monte',1,1.5,(939.1,582.7),1),('salida','monte',-1,1.7,(1031,658),-1),('entrada','monte',1,1.7,(1035.9,677.2),1),('50','monte',1,1.5,(1071.7,711.4),1),
       ('salida','subida',1,1.8,(650.5,340.6),1),('entrada','subida',-1,1.8,(636,332),-1),('animales','subida',1,1.7,(673,336),1),('curvas','subida',1,1.6,(501.8,330),1),('70','subida',-1,1.7,(458.3,318.8),-1),
       ('curva_der','subida',-1,1.6,(299.3,321.8),1),('curva_izq','subida',-1,1.6,(293.8,325.4),-1),('curva_izq','subida',-1,1.6,(285.9,330.5),-1),('curva_izq','subida',1,1.5,(206,455),1),('curva_izq','subida',1,1.5,(178.6,461.5),1),
       ('curva_izq','subida',1,1.5,(30,756),1),('curva_izq','subida',1,1.5,(20,768),1),('curva_der','subida',-1,1.6,(24.8,576.7),1),('km17','subida',1,1.2,(27.7,609.7),1),('km17','subida',-1,1.4,(19.5,611),-1)]
    MA=json.loads((R/'herramientas/marcas.json').read_text()); S=[]
    for t,e,l,s,p,c in L:
        w,g=EJ[e]; d=g.project(Point(p)); a,b=g.interpolate(max(0,d-2)),g.interpolate(min(g.length,d+2)); q=g.interpolate(d); m=math.hypot(b.x-a.x,b.y-a.y); tx,ty=(b.x-a.x)/m,(b.y-a.y)/m
        S.append([t,round(q.x-ty*l*(w/2+s),2),round(q.y+tx*l*(w/2+s),2),round(math.degrees(math.atan2(tx*c,ty*c))%360,1)])
    # en los cruces: [tipo, x, y, rumbo de la cara]
    S+=[('ninos',277,46,276),('wamba7_der',275.35,41.4,240),('stop',264.9,38.75,300),('wamba7_izq',266.5,36.75,52),('espina',265.3,52.75,172),('espejo',267.2,53.05,172),('curva_ermita',277.75,17.5,92),
        ('espina_izq',691.2,332,185),('ciclistas',686.5,333.25,185),('espina_der',680.1,322.7,70),('stop',679.96,323.1,262),('a60_izq',695.98,316.83,317),('wamba_der',694.78,315.7,317),('espejo',693.74,314.73,317),
        ('curva_blanca',661.05,282.4,42),('venta',663.1,280.4,48),('stop',-19.5,786,185)]
    J={'fuente':'Vistas de Google de septiembre de 2025, solo miradas; ninguna imagen guardada. Posiciones con 1 a 3 m de margen. Rumbo: hacia donde mira la cara (0 norte, 90 este)','senales':S,
       'quitamiedos':[['subida',-1,.8,[634,336],[22,760]]],
       'bandas':[['wamba',1,MA['w_bandas']]],'damero':[['monte',1,MA['m_damero']],['subida',-1,[[326.8,321],[353.9,321.5],[378.3,322],[400,322],[422.7,322.6],[502.9,325],[525,326],[544,327],[560,328.5]]]],
       'numeros':[['50','wamba',1,MA['w_50'],-1],['70','wamba',1,MA['w_70'],-1],['50','monte',1,MA['m_50'],-1],['70','subida',-1,[447.6,323.3],1],['50','subida',-1,[595.5,331.5],1]],
       'stop':[['subida',-1,[677,329.4],1],[262.2,41.2,78]],'lomo':[['wamba',MA['w_lomo']],['monte',MA['m_lomo']]],'raya':['wamba',MA['w_raya']]}
    (R/'datos/senales.json').write_text(json.dumps(J,ensure_ascii=False).replace('], [','],\n['),encoding='utf-8'); print(len(S),'senales')
