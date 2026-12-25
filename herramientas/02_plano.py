"""Dibuja las casas numeradas sobre la foto aerea. Uso: 02_plano.py carpeta salida x0 y0 x1 y1 pixeles_por_metro tamano_numero"""
import sys, json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import numpy as np, cv2
R = Path(sys.argv[1]); sal = sys.argv[2]; x0, y0, x1, y1 = map(float, sys.argv[3:7]); e = float(sys.argv[7]); t = int(sys.argv[8])
F = Image.new('RGB', (7200, 5600))
for x in (334300, 335200):
    for y in (4619150, 4619850):
        F.paste(Image.open(R/f'datos/original/foto-aerea/pnoa_{x}_{y}.jpg').convert('RGB'), ((x-334300)*4, (4620550-y-700)*4))
im = F.crop((int((x0-334300)*4), int((4620550-y1)*4), int((x1-334300)*4), int((4620550-y0)*4))).resize((int((x1-x0)*e), int((y1-y0)*e)), Image.LANCZOS)
P = lambda q: ((q[0]-x0)*e, (y1-q[1])*e)
capa = Image.new('RGBA', im.size, (0,0,0,0)); d = ImageDraw.Draw(capa)
col = {0:(170,170,170), 1:(255,214,64), 2:(255,128,40), 3:(225,40,60)}
C = json.load(open(R/'datos/casas.json', encoding='utf-8'))['casas']
for c in C:
    for p in c['partes']:
        for g in p['poligonos']:
            m = Image.new('L', im.size, 0) if g['huecos'] else None
            k = col.get(p['plantas'], (150,40,200))
            if m is None: d.polygon([P(q) for q in g['fuera']], fill=k+(85,))
            else:
                md = ImageDraw.Draw(m); md.polygon([P(q) for q in g['fuera']], fill=85)
                for h in g['huecos']: md.polygon([P(q) for q in h], fill=0)
                capa.paste(Image.new('RGBA', im.size, k+(85,)), (0,0), m.point(lambda v: 255 if v else 0))
                d = ImageDraw.Draw(capa)
for c in C:
    for g in c['contorno']:
        for r in [g['fuera']]+g['huecos']: d.line([P(q) for q in r+r[:1]], fill=(255,255,255,255), width=max(1, round(e*.3)))
im = Image.alpha_composite(im.convert('RGBA'), capa); d = ImageDraw.Draw(im)
try: f = ImageFont.truetype('DejaVuSans-Bold.ttf', t)
except OSError: f = ImageFont.load_default()
for c in C:
    g = max(c['contorno'], key=lambda g: cv2.contourArea(np.array(g['fuera'], np.float32)-np.float32(g['fuera'][0])))
    a = np.array([P(q) for q in g['fuera']]); o = a.min(0)-2; w, h = (a.max(0)-o+3).astype(int)
    if o[0] > im.width or o[1] > im.height or o[0]+w < 0 or o[1]+h < 0: continue
    m = np.zeros((h, w), np.uint8); cv2.fillPoly(m, [np.int32(a-o)], 255)
    for b in g['huecos']: cv2.fillPoly(m, [np.int32(np.array([P(q) for q in b])-o)], 0)
    s = cv2.minMaxLoc(cv2.distanceTransform(m, cv2.DIST_L2, 5))[3]
    d.text((o[0]+s[0], o[1]+s[1]), str(c['n']), font=f, fill='white', stroke_width=max(2, t//7), stroke_fill='black', anchor='mm')
im.convert('RGB').save(R/'planos'/sal, quality=90); print(sal, im.size)
