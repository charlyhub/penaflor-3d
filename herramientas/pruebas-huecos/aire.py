import json,base64,zlib,math,sys
import numpy as np
from shapely.geometry import *
E=json.loads(zlib.decompress(base64.b64decode(open('/home/claude/p/penaflor-3d/datos/escena.txt','rb').read()),47))
R={}
for c in E['cuerpos']:
    for t in c['tejado']:
        try: R.setdefault(c['casa'],[]).append((Polygon(t['g'][0],t['g'][1:]).buffer(0),t['p']))
        except Exception: pass
todo=[(g.buffer(.05),p) for v in R.values() for g,p in v]
from shapely.strtree import STRtree
TR=STRtree([g for g,_ in todo])
for f in E['paredes']:
    a,b=np.array(f['a']),np.array(f['b']);L=np.linalg.norm(b-a);w=(b-a)/L;n=np.array(f['n']);h=f.get('h',0);ts=[t*L for t,_ in f['t']];zs=[z for _,z in f['t']];m=[]
    # hay tejado justo detras de la pared, a que altura
    for q in f['huecos']:
        _,u0,u1,z0,z1=q[:5]; o=q[5] if len(q)>5 else {}
        tp=min(float(np.interp(u,ts,zs)) for u in(u0,(u0+u1)/2,u1)); 
        if z1>tp-.02: m.append((q[0],'pasa de la pared',round(z1-tp,2),u0,u1,z0,z1,'balcon' if o.get('balcon') else 'reja' if o.get('reja') else ''))
        if u0<-.02 or u1>L+.02: m.append((q[0],'fuera a lo largo',u0,u1,round(L,2)))
    # altura del tejado detras en cada hueco
        p=a+w*(u0+u1)/2-n*.7; al=[todo[i][1][0]+todo[i][1][1]*p[0]+todo[i][1][2]*p[1] for i in TR.query(Point(p)) if todo[i][0].contains(Point(p))]
        if not al: m.append((q[0],'sin casa detras',round(u0,1),z0,z1))
        elif max(al)-h<z1-.25: m.append((q[0],'casa detras mas baja',round(max(al)-h,2),'z1',z1,round(u0,1)))
    if m: print(f['casa'],[round(float(v),1) for v in (a+b)/2],'L',round(L,1),'t',f['t'][:4],m)
print('-- fachadas del reves o sin casa')
for f in E['paredes']:
    a,b=np.array(f['a']),np.array(f['b']);n=np.array(f['n']);r=[]
    for s in(-.5,.5):
        k=0
        for t in(.1,.3,.5,.7,.9):
            p=Point(a+(b-a)*t+n*s); k+=any(todo[i][0].buffer(-.31).contains(p) for i in TR.query(p))
        r.append(k)
    if r[0]<4: print(f['casa'],f['a'],f['b'],'detras',r[0],'delante',r[1])
