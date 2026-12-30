# Junta los trozos de genera.cpp en un solo mp3 con margenes repetidos a cada lado, e imprime donde empieza y acaba cada uno
import sys,json,subprocess,numpy as np
from scipy.signal import resample_poly
o,sal,tabla=sys.argv[1:]; R=32000; M=int(.08*R); az=np.random.default_rng(5); todo=[]; pos=0; T={}
for l in open(o+'/../lista.txt'):
    id,on,i,rpm,n,_,_=l.split(); on=int(on); i=int(i); x=np.fromfile(f'{o}/{id}_{on}_{i}.f32',np.float32).astype(float); N=len(x)
    if id=='cosechadora':   # el tambor de trillar y las correas: ruido propio que late 23 veces por segundo, cerrado en bucle por frecuencias
        F=np.fft.rfft(az.normal(size=N)); f=np.fft.rfftfreq(N,1/48000); F*=1/(1+(f/900)**2)**.75*(f>70); w=np.fft.irfft(F,N); g=round(N/48000*23); u=(np.arange(N)*g/N)%1; w*=.45+1.3*np.exp(-u*7); x=x+w/w.std()*x.std()*.42
    F=np.fft.rfft(x); f=np.fft.rfftfreq(N,1/48000); c={'utilitario':190,'deportivo':120}.get(id,60); F*=(f/c)**2/(1+(f/c)**2); x=np.fft.irfft(F,N)   # los graves que un movil no puede dar, fuera
    x=resample_poly(np.concatenate([x[-4800:],x,x[:4800]]),2,3); a=4800*2/3; L=N*2/3
    q=i/5 if on else i/3; meta=(.105 if i==0 else .125+.045*q) if on else (.1 if i==0 else .07+.035*q); r=x[int(a):int(a+L)].std(); x=x/r*meta; x=np.where(abs(x)>.6,np.sign(x)*(.6+.36*np.tanh((abs(x)-.6)/.36)),x)
    ini=int(a)-M; fin=int(a+L)+M; todo.append(x[ini:fin]); T.setdefault(id,[]).append([on,round(float(rpm),2),round((pos+M+(a-int(a)))/R,6),round((pos+M+(a-int(a))+L)/R,6)]); pos+=fin-ini
y=np.concatenate(todo); subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(R),'-ac','1','-i','-','-b:a','72k','-map_metadata','-1',sal],input=y.astype(np.float32).tobytes(),check=True)
open(tabla,'w').write('// lo escribe herramientas/motores/junta.py: [con gas, vueltas por minuto, principio y fin en segundos] de cada trozo de motores.mp3\nexport default '+json.dumps(T,separators=(',',':'))+'\n'); print(pos/R,'s')
