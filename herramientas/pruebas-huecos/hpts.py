import json,base64,zlib,sys
from shapely.geometry import *
from shapely.ops import unary_union
from shapely.prepared import prep
E=json.loads(zlib.decompress(base64.b64decode(open('/home/claude/p/penaflor-3d/datos/escena.txt','rb').read()),47))
P=[]
for c in E['cuerpos']:
    for t in c['tejado']:
        try: P.append(Polygon(t['g'][0]).buffer(0))
        except Exception: pass
T=unary_union(P).buffer(-.1); p=prep(T.buffer(.35)); paso=float(sys.argv[1]); o=[]
x=-130
while x<340:
    y=-200
    while y<175:
        if not p.contains(Point(x,y)): o.append([round(x,1),round(y,1)])
        y+=paso
    x+=paso
json.dump(o,open('/tmp/pts.json','w')); print(len(o))
