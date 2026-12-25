"""Saca del archivo de direcciones del Catastro el punto de cada portal y el nombre de su calle (sin numeros ni titulares).
Uso: 05_calles.py . datos/original/catastro/A.ES.SDGC.AD.47116.zip"""
import json,re,sys,zipfile
from pathlib import Path
R=Path(sys.argv[1]); z=zipfile.ZipFile(sys.argv[2]); b=z.read('A.ES.SDGC.AD.47116.gml')
t=b.decode('utf-8') if b'UTF-8' in b[:200].upper() else b.decode('latin-1')
BIEN={'CL GENERAL FRANCO':'Calle General Franco','CL FUENTE':'Calle Fuente','CL HOSPITAL':'Calle Hospital','CL ISABEL CATOLICA':'Calle Isabel la Católica','CL LEON':'Calle León','CL SAN ANTON':'Calle San Antón','CL SAN JUAN':'Calle San Juan','CL SANTA MARIA':'Calle Santa María','CL SOL':'Calle Sol','CL UNION':'Calle Unión','CL CERVANTES':'Calle Cervantes','CL VALDEMATILLA':'Calle Valdematilla','CR WAMBA':'Carretera de Wamba','CL RONDA DE SANCHUELO':'Ronda de Sanchuelo','CL CANTARRANAS':'Calle Cantarranas','PZ MAYOR':'Plaza Mayor','CL MAYOR':'Calle Mayor','PZ ORIENTE':'Plaza de Oriente','CL RAFAEL CAVESTANY':'Calle Rafael Cavestany','PZ SALVADOR':'Plaza del Salvador','TR SAN JUAN':'Travesía San Juan','PZ SANTA MARIA':'Plaza de Santa María','TR JOSE ANTONIO':'Travesía José Antonio','CL ANCHA':'Calle Ancha','CL MENENDEZ PELAYO':'Calle Menéndez Pelayo','BJ BODEGAS':'Bajada de las Bodegas','CL CERRADA':'Calle Cerrada','CL LA SALUD':'Calle La Salud','PZ RINCONADA':'Plaza Rinconada','PZ CRISTO':'Plaza del Cristo','AV JOSE ANTONIO':'Avenida José Antonio','CL DOS MAYO':'Calle Dos de Mayo'}
N={m[0]:m[1].strip() for m in re.findall(r'ThoroughfareName gml:id="ES\.SDGC\.TN\.47\.116\.(\d+)".*?<GN:text>(.*?)</GN:text>',t,re.S)}
o={}
for m in re.findall(r'<AD:Address gml:id="ES\.SDGC\.AD\.47\.116\.(\d+)\.(.*?)\.(\w+)".*?<gml:pos>([\d.]+) ([\d.]+)</gml:pos>',t,re.S):
    n=BIEN.get(N[m[0]])
    if n: o.setdefault(n,[]).append([round(float(m[3])-334980,1),round(float(m[4])-4619650,1)])
(R/'datos/calles.json').write_text(json.dumps({'fuente':'Dirección General del Catastro, direcciones INSPIRE del municipio 47116','portales':o},ensure_ascii=False,separators=(',',':')),encoding='utf-8')
print(len(o),'calles',sum(map(len,o.values())),'portales')
