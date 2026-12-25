"""Lee los edificios del Catastro y escribe datos/casas.json (metros, EPSG:25830)."""
import sys, json, zipfile, io
from pathlib import Path
from collections import Counter
from lxml import etree
R = Path(sys.argv[1]); Z = R/'datos/original/catastro/A.ES.SDGC.BU.47116.zip'
G = '{http://www.opengis.net/gml/3.2}'
parser = etree.XMLParser(resolve_entities=False, no_network=True, huge_tree=True)

def cargar(suf):
    with zipfile.ZipFile(Z) as z:
        n = [x for x in z.namelist() if x.endswith(suf)][0]
        return etree.parse(io.BytesIO(z.read(n)), parser).getroot()
def puntos(e):
    v = [round(float(x), 2) for x in e.text.split()]
    p = [list(q) for q in zip(v[::2], v[1::2])]
    return p[:-1] if p[0] == p[-1] else p
def poligonos(f):
    out = []
    for pp in f.iter(G+'PolygonPatch', G+'Polygon'):
        ex = pp.find(G+'exterior')
        if ex is None: continue
        out.append({'fuera': puntos(ex.find('.//'+G+'posList')),
                    'huecos': [puntos(i.find('.//'+G+'posList')) for i in pp.findall(G+'interior')]})
    return out
def txt(f, nombre):
    for e in f.iter():
        if isinstance(e.tag, str) and etree.QName(e).localname == nombre and e.text and e.text.strip(): return e.text.strip()
def area(p):
    return abs(sum(p[i-1][0]*p[i][1]-p[i][0]*p[i-1][1] for i in range(len(p))))/2

casas = {}
for m in cargar('.building.gml'):
    if m.tag != G+'featureMember': continue
    f = m[0]; ref = f.get(G+'id').split('.')[-1]; pol = poligonos(f)
    if not pol: continue
    xs = [q for p in pol for q in p['fuera']]
    fecha = txt(f, 'beginning')
    casas[ref] = {'ref': ref, 'centro': [round(sum(c)/len(xs), 2) for c in zip(*xs)],
      'uso': (txt(f, 'currentUse') or '').split('_', 1)[-1] or None,
      'estado': txt(f, 'conditionOfConstruction'),
      'anio_catastro': int(fecha[:4]) if fecha and fecha[:4].isdigit() else None,
      'planta_m2': round(sum(area(p['fuera'])-sum(map(area, p['huecos'])) for p in pol), 1),
      'contorno': pol, 'partes': []}
sin = 0
for m in cargar('.buildingpart.gml'):
    if m.tag != G+'featureMember': continue
    f = m[0]; ref = f.get(G+'id').split('.')[-1].split('_')[0]
    if ref not in casas: sin += 1; continue
    casas[ref]['partes'].append({'plantas': int(txt(f, 'numberOfFloorsAboveGround') or 0),
      'sotanos': int(txt(f, 'numberOfFloorsBelowGround') or 0), 'poligonos': poligonos(f)})
# Casco: rectangulo que cubre la foto aerea descargada
X0, Y0, X1, Y1 = 334300, 4619150, 336100, 4620550
L = [c for c in casas.values() if X0 < c['centro'][0] < X1 and Y0 < c['centro'][1] < Y1]
# Orden: por manzana (5 primeras cifras de la referencia), manzanas de norte a sur y de oeste a este
mz = {}
for c in L: mz.setdefault(c['ref'][:5], []).append(c)
def pos(k):
    v = mz[k]; mx = sum(c['centro'][0] for c in v)/len(v); my = sum(c['centro'][1] for c in v)/len(v)
    # primero el casco antiguo (sobre el espolon), despues las afueras
    return (not (334840 < mx < 335300 and 4619430 < my < 4619810), -round(sum(c['centro'][1] for c in v)/len(v)/80), sum(c['centro'][0] for c in v)/len(v))
n = 0; out = []
for k in sorted(mz, key=pos):
    for c in sorted(mz[k], key=lambda c: c['ref']):
        n += 1; out.append({'n': n, **c, 'plantas_max': max([p['plantas'] for p in c['partes']] or [0])})
(R/'datos/casas.json').write_text(json.dumps({'fuente': 'Dirección General del Catastro, 21-08-2026', 'coordenadas': 'EPSG:25830', 'casas': out}, ensure_ascii=False), encoding='utf-8')
print('municipio', len(casas), '| en el plano', len(out), '| manzanas', len(mz), '| partes sin casa', sin)
print('casas del casco', sum(334840 < c['centro'][0] < 335300 and 4619430 < c['centro'][1] < 4619810 for c in out)); print('menos de 15 m2', sum(c['planta_m2'] < 15 for c in out)); print('sin partes', sum(not c['partes'] for c in out)); print(Counter(c['uso'] for c in out)); print(Counter(c['estado'] for c in out)); print('plantas', sorted(Counter(c['plantas_max'] for c in out).items()))
