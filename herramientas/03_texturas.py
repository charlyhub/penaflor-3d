"""Texturas propias, dibujadas por ordenador. No sale nada de fotos. Uso: 03_texturas.py carpeta_salida"""
import sys, numpy as np, cv2
S=sys.argv[1]; N=1024; K=N/768; rng=np.random.default_rng(7)
def ruido(oct=5,base=4,sem=0):
    r=np.random.default_rng(sem); o=np.zeros((N,N),np.float32); a=1
    for k in range(oct):
        n=base*2**k; g=r.random((n,n),np.float32); g=np.pad(g,2,mode='wrap'); b=cv2.resize(g,None,fx=N/n,fy=N/n,interpolation=cv2.INTER_CUBIC)
        p=int(round(2*N/n)); o+=a*b[p:p+N,p:p+N]; a*=.55
    o-=o.min(); return o/o.max()
def normal(h,f):
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*f; dy=(np.roll(h,-1,0)-np.roll(h,1,0))*f
    n=np.dstack([-dx,dy,np.ones_like(h)]); n/=np.linalg.norm(n,axis=2,keepdims=True); return (n*127.5+127.5)
def guarda(nom,c,h,f,q=74):
    g=c.mean(2,keepdims=True); c=(g+(c-g)*.72)*1.06
    cv2.imwrite(f'{S}/{nom}.webp',cv2.cvtColor(np.clip(c,0,255).astype(np.uint8),cv2.COLOR_RGB2BGR),[cv2.IMWRITE_WEBP_QUALITY,q])
    cv2.imwrite(f'{S}/{nom}_n.webp',cv2.cvtColor(np.clip(normal(cv2.GaussianBlur(h.astype(np.float32),(0,0),.7,borderType=cv2.BORDER_REFLECT),f),0,255).astype(np.uint8),cv2.COLOR_RGB2BGR),[cv2.IMWRITE_WEBP_QUALITY,q])
C=lambda *v:np.array(v,np.float32)
yy,xx=np.mgrid[0:N,0:N].astype(np.float32)
def piedras(cols,filas,desorden,aplana,sem):
    """Reparto en celdas con junta; devuelve distancia a la junta e indice de piedra."""
    r=np.random.default_rng(sem); P=[]
    for j in range(filas):
        for i in range(cols):
            P.append(((i+.5*(j%2)+.5+(r.random()-.5)*desorden)*N/cols%N,(j+.5+(r.random()-.5)*desorden)*N/filas%N,.75+.5*r.random()))
    d1=np.full((N,N),1e9,np.float32); d2=d1.copy(); k=np.zeros((N,N),np.int32)
    wx=xx+(ruido(5,8,sem+1)-.5)*30*K; wy=yy+(ruido(5,8,sem+2)-.5)*30*K
    for q,(px,py,w) in enumerate(P):
        dx=np.abs(wx-px)%N; dx=np.minimum(dx,N-dx); dy=np.abs(wy-py)%N; dy=np.minimum(dy,N-dy)*aplana
        d=(dx**4+dy**4)**.25/w; m=d<d1; d2=np.where(m,d1,np.minimum(d2,d)); k=np.where(m,q,k); d1=np.where(m,d,d1)
    return d2-d1,k,len(P)
grano=ruido(4,48,3); suave=ruido(5,3,4)
# piedra caliza irregular, 2.6 m por lado. Tono, junta ancha y a ras y manchas de musgo seco, mirando las fotos del muro de la Ronda de Sanchuelo
def mamposte(sem):
    """Piedras de tamanos muy distintos: unas grandes y muchas pequenas entre medias."""
    r=np.random.default_rng(sem); P=[]; T=[]
    for n,rad in((60,.082),(150,.052),(520,.027)):
        k=0
        for _ in range(n*90):
            x,y=r.random(2); ok=all((min(abs(x-a),1-abs(x-a))**2+(min(abs(y-b),1-abs(y-b))*1.45)**2)**.5>(rad+c)*.93 for a,b,c in T)
            if ok: T.append((x,y,rad)); k+=1
            if k==n: break
    d1=np.full((N,N),1e9,np.float32); d2=d1.copy(); k=np.zeros((N,N),np.int32); wx=xx+(ruido(5,7,sem+1)-.5)*52; wy=yy+(ruido(5,7,sem+2)-.5)*52
    for q,(px,py,rad) in enumerate(T):
        a=(r.random()-.5)*.9; dx=(wx-px*N+N/2)%N-N/2; dy=(wy-py*N+N/2)%N-N/2; u=dx*np.cos(a)+dy*np.sin(a); v=(dy*np.cos(a)-dx*np.sin(a))*(1.2+.5*r.random()); p=2.4+1.6*r.random()
        d=(np.abs(u)**p+np.abs(v)**p)**(1/p)-rad*N; m=d<d1; d2=np.where(m,d1,np.minimum(d2,d)); k=np.where(m,q,k); d1=np.where(m,d,d1)
    return d1,d2,k,len(T)
d1,d2,k,n=mamposte(11); tapa=np.clip((ruido(5,6,19)-.52)*46,0,17); b=np.minimum(-d1+13,(d2-d1)*.5+1)+(ruido(4,30,12)-.5)*13-np.clip((ruido(4,5,15)-.58)*60,0,6)-tapa; m=np.clip((b-5.5)/3,0,1); lomo=np.clip((b-4)/20,0,1)**.5; fib=ruido(4,90,13); r=np.random.default_rng(5)
pal=np.array([[216,203,176],[196,186,166],[230,221,202],[178,171,156],[212,190,150],[190,178,158],[220,206,176]],np.float32)
ton=pal[r.integers(0,len(pal),n)]*(.86+.18*r.random((n,1))); pla=np.clip((ruido(4,26,20)-.5)*6,-1,1)               # caras partidas: planos de luz dentro de cada piedra
ton2=np.roll(ton,3,0)[k]; mz=np.clip((ruido(4,14,14)-.45)*3,0,1)[...,None]*.5; col=(ton[k]*(1-mz)+ton2*mz)*(.93+.24*grano[...,None]+.1*fib[...,None])*(.95+.05*pla[...,None])*(.9+.12*lomo[...,None]); som=np.clip(np.roll(np.roll(m,3,0),2,1)-m,0,1); jun=C(232,221,198)*(.84+.18*grano[...,None]+.1*fib[...,None])*(1-.26*som[...,None])      # mortero claro y ancho, a ras de las piedras
liq=np.clip((ruido(5,9,17)-.52)*5,0,1)*np.clip(ruido(3,150,18)*2.6-1,0,1); pobl=np.clip((ruido(3,170,22)-.66)*8,0,1)
guarda('piedra',(col*m[...,None]+jun*(1-m[...,None]))*(1-.3*liq[...,None])*(1-.3*pobl[...,None]),(m**.7*.3+lomo*.5)*(1+.35*r.random(n)[k])+pla*.16*m+grano*.45+fib*.16-pobl*.25,4*K,70)
# hiladas (silleria y ladrillo)
def hiladas(nf,largo,junta,sem,var):
    r=np.random.default_rng(sem); fila=(yy*nf/N).astype(int)%nf; fy=(yy*nf/N)%1; al=N/nf
    X=np.zeros((N,N),np.float32); I=np.zeros((N,N),np.int32); L=np.zeros((N,N),np.float32); c=0
    for f in range(nf):
        n=max(2,round(N/largo)); a=np.linspace(0,N,n+1); a[1:-1]+=(r.random(n-1)-.5)*var*N/n; d=(r.random() if var else (f%2)*.5/n)*N
        q=(np.arange(N)-d)%N; i=np.searchsorted(a,q,side='right')-1; i=np.clip(i,0,n-1); s=fila[:,0]==f
        X[s]=np.minimum(q-a[i],a[i+1]-q); I[s]=c+i; c+=n
    b=np.minimum(X,np.minimum(fy,1-fy)*al); return np.clip((b-junta)/(2.2*K),0,1),I,c
def mella(m,k,a,sem):                                # bordes comidos: la junta deja de ser una linea recta
    dx=(ruido(5,14,sem)-.5)*a*K; dy=(ruido(5,14,sem+1)-.5)*a*K; mx=((xx+dx)%N).astype(int)%N; my=((yy+dy)%N).astype(int)%N; return m[my,mx],k[my,mx]
m,k,n=hiladas(9,120*K,1.2*K,21,.55); m,k=mella(m,k,6,23); m=cv2.GaussianBlur(m.astype(np.float32),(0,0),.8); r=np.random.default_rng(6); fib=ruido(4,90,13); pic=ruido(2,150,16)
pal=np.array([[220,205,172],[214,197,162],[226,213,183],[209,193,160],[217,201,169]],np.float32); ton=pal[r.integers(0,5,n)]*(.95+.09*r.random((n,1)))
poro=(ruido(3,90,9)>.72)*.5
guarda('sillar',(ton[k]*(.8+.2*grano[...,None]+.12*fib[...,None]+.08*pic[...,None])*(.96+.08*suave[...,None])*(1-.28*poro[...,None]))*m[...,None]+C(178,160,126)*(1-m[...,None]),m*1.05+grano*.35+fib*.25+pic*.14-poro*.45,3.6*K,80)
def ladrillo(nom,pal,jun,sem,v=.14):
    m,k,n=hiladas(24,N/6,1.7*K,sem,0); m,k=mella(m,k,2.6,sem+300); m=cv2.GaussianBlur(m.astype(np.float32),(0,0),.7); fib=ruido(4,90,13); r=np.random.default_rng(sem); p=np.array(pal,np.float32); t=p[r.integers(0,len(p),n)]*(1-v/2+v*r.random((n,1)))
    guarda(nom,(t[k]*(.78+.24*grano[...,None]+.18*fib[...,None]))*m[...,None]+np.array(jun,np.float32)*(.9+.15*grano[...,None])*(1-m[...,None]),m*1.1+grano*.3+fib*.25,2.5*K,78)
ladrillo('ladrillo',[[186,104,76],[176,94,68],[193,112,84]],[190,166,136],31)
ladrillo('ladrillo_nuevo',[[196,128,100],[176,104,82],[206,146,118],[150,104,98],[190,118,92]],[214,200,178],32,.2)
ladrillo('ladrillo_oscuro',[[112,74,68],[98,64,62],[124,84,74],[90,66,70]],[168,154,138],33,.2)
ladrillo('ladrillo_claro',[[206,172,116],[190,154,100],[216,184,132],[182,142,92]],[158,138,112],34)
# revoco neutro (el color lo pone cada pared)
man=ruido(5,2,41); fi=ruido(3,170,42); ll=ruido(3,10,43); pc=np.clip((ruido(3,120,44)-.7)*7,0,1)      # arena fina, llaneado suave y algun poro
guarda('revoco',C(236,234,230)*(.87+.07*fi[...,None]+.05*grano[...,None]+.06*ll[...,None])*(1-.13*pc[...,None]),fi*.5+ll*.9+grano*.16-pc*.3,2.1)
# adobe con el revoco comido
z=ruido(5,4,51); q=np.clip((z-.5)*14,0,1)[...,None]; paja=ruido(3,64,52)
guarda('adobe',(C(206,186,146)*(.84+.22*grano[...,None]))*q+(C(180,152,108)*(.76+.4*paja[...,None]))*(1-q),q[...,0]*1.3+grano*.5+z*2,3.2*K)
N=768; K=1; yy,xx=np.mgrid[0:N,0:N].astype(np.float32); grano=ruido(4,48,3); suave=ruido(5,3,4); man=ruido(5,2,41)
r=np.random.default_rng(61); g=cv2.resize(r.random((256,256),np.float32),(N,N),interpolation=cv2.INTER_NEAREST); g=cv2.GaussianBlur(g,(0,0),1.1)
pa=C(168,140,104)+(g[...,None]-.5)*C(150,135,115); guarda('arido',pa,g,2.4)
# adoquin de la plaza, cemento, baldosa roja, tierra
m,k,n=hiladas(12,N/7,1.5,81,.35); r=np.random.default_rng(8); pal=np.array([[168,150,134],[154,136,122],[178,158,138],[146,132,122],[172,146,130]],np.float32); t=pal[r.integers(0,5,n)]*(.92+.14*r.random((n,1)))
guarda('adoquin',(t[k]*(.84+.26*grano[...,None])*(.88+.2*suave[...,None]))*m[...,None]+C(120,108,96)*(1-m[...,None]),m+grano*.3,2)
gr=np.abs(ruido(5,3,91)-.5); gr=np.clip(1-gr/.006,0,1)*0; 
rr=np.random.default_rng(92); fi=cv2.GaussianBlur(rr.random((N,N),np.float32),(0,0),.8,borderType=cv2.BORDER_REFLECT); fi=np.clip((fi-.5)*3.2,-1,1); ch=np.clip((ruido(3,110,93)-.66)*9,0,1); f1=np.abs(ruido(5,3,94)-.5); f1=np.clip(1-f1/.0035,0,1)*np.clip((ruido(2,2,97)-.55)*8,0,1)
guarda('cemento',C(168,162,152)*(.86+.12*grano[...,None]+.14*man[...,None]+.09*fi[...,None])*(1-.16*ch[...,None])*(1-.42*f1[...,None]),grano*.5+fi*.35-ch*.3-f1*1.2,2,62)
m,k,n=hiladas(8,N/8,2,95,0); t=(.9+.16*np.random.default_rng(9).random((n,1))); guarda('baldosa',(C(176,112,90)*t[k]*(.86+.22*grano[...,None]))*m[...,None]+C(150,120,104)*(1-m[...,None]),m+grano*.2,1.8)
# tierra de solares, caminos y campo: arena, chinas de caliza, terrones y paja seca caida
N0=N; N=1024; yy,xx=np.mgrid[0:N,0:N].astype(np.float32); ga=ruido(4,64,98); sa=ruido(5,4,99); ar=ruido(2,230,100); r=np.random.default_rng(101)
chi=np.zeros((N,N),np.float32); tc=np.zeros((N,N),np.float32); paj=np.zeros((N,N),np.float32)
def enrolla(dib,x,y,R):                                # lo que se sale por un lado entra por el otro
    for a in((0,N,-N) if x<R or x>N-R else (0,)):
        for b in((0,N,-N) if y<R or y>N-R else (0,)): dib(x+a,y+b)
for i in range(2600):
    x,y=r.random(2)*N; l=1.3+5.5*r.random()**4; w=l*(.55+.4*r.random()); g=r.random()*180; v=.55+.45*r.random()
    if sa[int(y),int(x)]<.3+.35*r.random(): continue
    def d(a,b): cv2.ellipse(chi,((a,b),(l*2,w*2),g),1,-1); cv2.ellipse(tc,((a,b),(l*2,w*2),g),v,-1)
    enrolla(d,x,y,12)
for i in range(2300):
    x,y=r.random(2)*N; l=7+17*r.random(); g=r.random()*6.283; c=np.cos(g)*l; e=np.sin(g)*l; v=.35+.65*r.random()
    if sa[int(y),int(x)]>.75-.4*r.random(): continue
    enrolla(lambda a,b: cv2.line(paj,(int((a-c)*8),int((b-e)*8)),(int((a+c)*8),int((b+e)*8)),v,1,cv2.LINE_AA,3),x,y,26)
chi=cv2.GaussianBlur(chi,(0,0),.8); hue=np.clip(1-ga*1.9,0,1)
base=C(160,142,112)*(.5+.34*ga[...,None]+.26*sa[...,None]+.3*ar[...,None]); base=base*(1-chi[...,None])+C(206,196,174)*tc[...,None]*(.8+.3*ga[...,None])*chi[...,None]; som=np.clip(np.roll(np.roll(chi,2,0),2,1)-chi,0,1); base*=1-.4*som[...,None]; base=base*(1-paj[...,None]*.8)+C(208,188,140)*paj[...,None]*.8
guarda('tierra',base,ga*.9+ar*.55+chi*1.2+paj*.5+sa*.8,2.6,72)
N=N0; yy,xx=np.mgrid[0:N,0:N].astype(np.float32)
# cesped segado: briznas cortas cruzadas, mas claras las de arriba, con alguna seca
cs=np.zeros((N,N,3),np.float32)+C(70,88,44); al=np.zeros((N,N),np.float32); cl=ruido(4,5,120); r=np.random.default_rng(121)
for i in range(21000):
    x,y=r.random(2)*N; l=5+9*r.random(); g=r.random()*6.283; z=(i/21000)**.8; se=r.random()<.05+.16*max(0,cl[int(y),int(x)]-.55)
    t=(C(186,176,112) if se else C(134,160,82)+(r.random()-.5)*C(44,26,22))*(.5+.62*z); dx=np.cos(g)*l; dy=np.sin(g)*l
    def d(a,b): p0=(int(a*8),int(b*8)); p1=(int((a+dx)*8),int((b+dy)*8)); cv2.line(cs,p0,p1,t.tolist(),1,cv2.LINE_AA,3); cv2.line(al,p0,p1,float(z),1,cv2.LINE_AA,3)
    enrolla(d,x,y,16)
guarda('cesped',cs*(.9+.2*cl[...,None]),al*1.1,1.9,62)
# madera (tablas verticales) y chapa
tb=(xx*6/N).astype(int); v=cv2.resize(np.random.default_rng(10).random((12,N),np.float32),(N,N)); v=cv2.GaussianBlur(v,(0,0),1); jt=np.clip(np.minimum((xx*6/N)%1,1-(xx*6/N)%1)*N/6/3,0,1)
guarda('madera',C(214,206,198)*(.62+.45*v[...,None])*(.4+.6*jt[...,None])*(.92+.14*np.random.default_rng(11).random(6)[tb][...,None]),v*.8+jt*1.2,2.4)
w=np.sin(xx*2*np.pi*16/N); guarda('chapa',C(226,228,230)*(.86+.1*w[...,None]+.06*man[...,None]),w*1.6,3)
# empedrado de cantos sueltos en mortero de arena, 2.6 m por lado (paseo bajo la Ronda de Sanchuelo)
b,k,n=piedras(9,16,.66,1.75,77); r=np.random.default_rng(78); hol=(15+11*r.random(n))[k]; m=np.clip((b-hol+(ruido(4,30,76)-.5)*13)/4,0,1); cen=ruido(5,10,79); f2=ruido(3,110,75)
pal=np.array([[104,105,100],[118,118,112],[90,92,90],[132,128,116],[110,112,110],[122,114,98]],np.float32); ton=pal[r.integers(0,len(pal),n)]*(.86+.28*r.random((n,1))); mg=np.clip((ruido(4,12,74)-.55)*4,0,1)[...,None]*np.clip(f2*2-.6,0,1)[...,None]
guarda('canto',(ton[k]*(1-mg*.5)+C(150,148,128)*mg*.5)*(.6+.38*grano[...,None]+.3*f2[...,None])*m[...,None]+C(190,178,156)*(.72+.24*grano[...,None]+.2*f2[...,None])*(1-m[...,None]),m**.6*.9+grano*.45+f2*.3,3.2)
# ---- tejados: tejas curvas viejas, tejas nuevas, cumbreras y fibrocemento (1024 puntos) ----
N=1024; yy,xx=np.mgrid[0:N,0:N].astype(np.float32); grano=ruido(4,64,301); suave=ruido(5,4,302); fin=ruido(3,150,303)
def tejas(nom,cols,filas,pal,varia,desfase,liquen,canal,sem,rel):
    # cobijas (lomo) y canales (hueco) alternos; cada columna lleva sus juntas a su altura
    r=np.random.default_rng(sem); u=xx*cols/N; c=u.astype(int)%cols; u=u%1; lomo=u<.6; uu=np.where(lomo,u/.6,(u-.6)/.4); k=c*2+(~lomo); n=cols*2
    fase=(r.random(n)-.5)*desfase+np.where(np.arange(n)%2,.5,0); v=(yy*filas/N+fase[k]+(ruido(3,6,sem+1)-.5)*desfase*.5)%filas; f=v.astype(int)%filas; e=v%1
    p=np.array(pal,np.float32); tono=p[r.integers(0,len(p),(filas,n))]*(1+(r.random((filas,n,1))-.5)*varia); col=tono[f,k]
    arco=np.sin(np.pi*np.clip(uu,0,1)); alto=np.where(lomo,arco**.7,-.45*arco**.8)
    borde=1-e                                                             # e crece hacia la cumbrera: el canto de cada teja monta sobre la de abajo
    luz=np.where(lomo,.8+.24*arco,canal+(.12*(1-arco)))*(1-.42*np.clip((e-.93)/.07,0,1))*(.96+.06*borde)
    col=col*luz[...,None]*(.86+.26*grano[...,None])*(.93+.14*fin[...,None])
    if liquen:
        q=np.clip((ruido(5,7,sem+2)-.55)*5,0,1)*np.clip(ruido(3,70,sem+3)*2.2-.65,0,1)*np.where(lomo,1,.55); col=col*(1-q[...,None]*liquen)+C(168,160,128)*luz[...,None]*q[...,None]*liquen
        q=np.clip((ruido(5,5,sem+4)-.6)*5,0,1)*np.clip(ruido(3,90,sem+5)*2-.6,0,1); col*=1-.5*liquen*q[...,None]
    guarda(nom,col,alto*2.6+borde*1.1+grano*.25,rel,78)
tejas('teja',16,10,[[172,134,108],[158,118,92],[184,150,122],[146,112,90],[166,140,118],[176,126,98]],.2,.34,.5,.56,311,5.2)
tejas('teja_nueva',14,9,[[178,122,98],[172,116,92],[184,128,104]],.1,.03,0,.6,331,4.6)
e=(yy*6/N)%1; f=(yy*6/N).astype(int); r=np.random.default_rng(341); t=1+(r.random(6)-.5)*.2; a=xx/N; mor=np.clip((np.abs(a-.5)-.45)/.04+(suave-.5)*.8,0,1)[...,None]
guarda('cumbre',(C(170,128,102)*t[f][...,None]*(.84+.28*grano[...,None])*(1-.45*np.clip((e-.92)/.08,0,1))[...,None])*(1-mor)+C(196,168,140)*(.86+.2*grano[...,None])*mor,(1-e)*1.6+grano*.4,3)
w=np.sin(xx*2*np.pi*12/N); jx=np.minimum((xx*2/N)%1,1-(xx*2/N)%1)*N/2; jy=((yy*2/N)%1)*N/2; q=np.clip((ruido(5,4,351)-.45)*3,0,1); ch=cv2.GaussianBlur(cv2.resize(np.random.default_rng(352).random((6,N),np.float32),(N,N)),(0,0),2)
guarda('uralita',C(196,196,190)*((.86+.13*w)*(.9+.16*grano)*(1-.3*np.clip(1-jx/3,0,1))*(1-.26*np.clip(1-jy/7,0,1))*(1-.08*q*(.4+.9*ch)))[...,None]*(1-.0*q[...,None]),w*2.2+np.clip(jy/9,0,1)*1.2+grano*.3,3.4)

# mata de hojas (solo la silueta y sus nervios; el color lo pone cada planta)
K=2; n=512*K; im=np.zeros((n,n),np.uint8); br=np.full((n,n),200,np.uint8); r=np.random.default_rng(361)
for i in range(62):
    a=r.random()*2*np.pi; d=n*.36*np.sqrt(r.random()); c=np.array([n/2+np.cos(a)*d,n/2+np.sin(a)*d]); g=a+(r.random()-.5)*1.6; l=n*(.058+.028*r.random()); w=l*.52; t=np.linspace(0,1,14)
    q=np.concatenate([np.c_[(t*2-1)*l,np.sin(np.pi*t**.8)*w],np.c_[(1-t*2)*l,-np.sin(np.pi*(1-t)**.8)*w]]); q=q@np.array([[np.cos(g),np.sin(g)],[-np.sin(g),np.cos(g)]])+c; v=int(150+95*r.random())
    cv2.fillPoly(im,[np.int32(q)],255); cv2.fillPoly(br,[np.int32(q)],v); e=np.array([np.cos(g),np.sin(g)])*l*.85; cv2.line(br,tuple(np.int32(c-e).tolist()),tuple(np.int32(c+e).tolist()),int(v*.78),2*K)
im=cv2.resize(im,(512,512),interpolation=cv2.INTER_AREA); br=cv2.resize(br,(512,512),interpolation=cv2.INTER_AREA); cv2.imwrite(f'{S}/hojas.webp',np.dstack([br,br,br,im]),[cv2.IMWRITE_WEBP_QUALITY,82])

# persiana de lamas: 8 por baldosa
N=256; yy,xx=np.mgrid[0:N,0:N].astype(np.float32); e=1-(yy*8/N)%1; gr=ruido(3,24,371); al=np.where(e<.09,0,.55+.45*np.cos((e-.09)/.91*np.pi*.5)); lu=np.where(e<.09,.42,.98-.1*e)
guarda('lama',C(236,236,236)*lu[...,None]*(.97+.05*gr[...,None]),al*1.6,2.2,84)
