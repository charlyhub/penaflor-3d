"""Texturas propias, dibujadas por ordenador. No sale nada de fotos. Uso: 03_texturas.py carpeta_salida"""
import sys, numpy as np, cv2
S=sys.argv[1]; N=768; rng=np.random.default_rng(7)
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
    wx=xx+(ruido(4,8,sem+1)-.5)*26; wy=yy+(ruido(4,8,sem+2)-.5)*26
    for q,(px,py,w) in enumerate(P):
        dx=np.abs(wx-px)%N; dx=np.minimum(dx,N-dx); dy=np.abs(wy-py)%N; dy=np.minimum(dy,N-dy)*aplana
        d=(dx**4+dy**4)**.25/w; m=d<d1; d2=np.where(m,d1,np.minimum(d2,d)); k=np.where(m,q,k); d1=np.where(m,d,d1)
    return d2-d1,k,len(P)
grano=ruido(4,48,3); suave=ruido(5,3,4)
# piedra caliza irregular, 2.6 m por lado
b,k,n=piedras(9,14,.75,1.5,11); m=np.clip((b-5)/9,0,1); r=np.random.default_rng(5)
pal=np.array([[214,196,160],[198,178,142],[226,212,182],[186,170,142],[208,184,140],[190,182,166],[222,200,158]],np.float32)
ton=pal[r.integers(0,len(pal),n)]*(.9+.18*r.random((n,1)))
col=ton[k]*(.8+.36*grano[...,None])*(.9+.2*suave[...,None]); jun=C(204,184,148)*(.86+.22*grano[...,None])
guarda('piedra',col*m[...,None]+jun*(1-m[...,None]),m**.7*(1+.35*r.random(n)[k])+grano*.35,4.2)
# hiladas (silleria y ladrillo)
def hiladas(nf,largo,junta,sem,var):
    r=np.random.default_rng(sem); fila=(yy*nf/N).astype(int)%nf; fy=(yy*nf/N)%1; al=N/nf
    X=np.zeros((N,N),np.float32); I=np.zeros((N,N),np.int32); L=np.zeros((N,N),np.float32); c=0
    for f in range(nf):
        n=max(2,round(N/largo)); a=np.linspace(0,N,n+1); a[1:-1]+=(r.random(n-1)-.5)*var*N/n; d=(r.random() if var else (f%2)*.5/n)*N
        q=(np.arange(N)-d)%N; i=np.searchsorted(a,q,side='right')-1; i=np.clip(i,0,n-1); s=fila[:,0]==f
        X[s]=np.minimum(q-a[i],a[i+1]-q); I[s]=c+i; c+=n
    b=np.minimum(X,np.minimum(fy,1-fy)*al); return np.clip((b-junta)/2.2,0,1),I,c
m,k,n=hiladas(9,120,1.2,21,.55); r=np.random.default_rng(6)
pal=np.array([[222,205,168],[212,193,154],[230,216,184],[204,186,152],[216,198,166]],np.float32); ton=pal[r.integers(0,5,n)]*(.93+.12*r.random((n,1)))
poro=(ruido(3,90,9)>.72)*.5
guarda('sillar',(ton[k]*(.86+.24*grano[...,None])*(.88+.24*suave[...,None])*(1-.28*poro[...,None]))*m[...,None]+C(178,160,126)*(1-m[...,None]),m*.9+grano*.3-poro*.4,3.4)
def ladrillo(nom,pal,jun,sem,v=.14):
    m,k,n=hiladas(24,N/6,1.6,sem,0); r=np.random.default_rng(sem); p=np.array(pal,np.float32); t=p[r.integers(0,len(p),n)]*(1-v/2+v*r.random((n,1)))
    guarda(nom,(t[k]*(.86+.26*grano[...,None]))*m[...,None]+np.array(jun,np.float32)*(.9+.15*grano[...,None])*(1-m[...,None]),m+grano*.25,2.2)
ladrillo('ladrillo',[[186,104,76],[176,94,68],[193,112,84]],[190,166,136],31)
ladrillo('ladrillo_nuevo',[[196,128,100],[176,104,82],[206,146,118],[150,104,98],[190,118,92]],[214,200,178],32,.2)
ladrillo('ladrillo_oscuro',[[112,74,68],[98,64,62],[124,84,74],[90,66,70]],[168,154,138],33,.2)
ladrillo('ladrillo_claro',[[206,172,116],[190,154,100],[216,184,132],[182,142,92]],[158,138,112],34)
# revoco neutro (el color lo pone cada pared)
man=ruido(5,2,41); guarda('revoco',C(236,234,230)*(.86+.1*grano[...,None]+.1*man[...,None]),grano*.6+ruido(3,96,42)*.5,1.6)
# adobe con el revoco comido
z=ruido(5,4,51); q=np.clip((z-.5)*14,0,1)[...,None]; paja=ruido(3,64,52)
guarda('adobe',(C(206,186,146)*(.84+.22*grano[...,None]))*q+(C(180,152,108)*(.76+.4*paja[...,None]))*(1-q),q[...,0]*1.3+grano*.5+z*2,3.2)
r=np.random.default_rng(61); g=cv2.resize(r.random((256,256),np.float32),(N,N),interpolation=cv2.INTER_NEAREST); g=cv2.GaussianBlur(g,(0,0),1.1)
pa=C(168,140,104)+(g[...,None]-.5)*C(150,135,115); guarda('arido',pa,g,2.4)
# teja arabe: 8 canales y 6 hiladas por lado (1.7 m x 2.2 m)
r=np.random.default_rng(71); u=(xx*8/N)%1; f=(yy*6/N); fila=f.astype(int); cu=(xx*8/N).astype(int); on=np.abs(np.sin(np.pi*u)); alto=np.where(u<.62,np.sin(np.pi*u/.62),-.55*np.sin(np.pi*(u-.62)/.38)); esc=(f%1)
t=r.random((6,8,3)); pal=np.array([[196,152,116],[182,134,100],[206,170,134],[170,128,102],[190,160,132]],np.float32); T=pal[(t[...,0]*5).astype(int)]*(.88+.24*t[...,1:2])
sombra=np.where(u<.62,1,.62)*(1-.35*np.clip((.07-esc)/.07,0,1))*(.75+.25*np.clip(alto,0,1)**.5)
liq=(ruido(4,20,72)>.66)[...,None]*.28; guarda('teja',T[fila,cu]*(.82+.3*grano[...,None])*sombra[...,None]*(1-liq)+C(150,146,128)*liq*sombra[...,None],alto*2.4+esc*1.1+grano*.2,5.5)
# adoquin de la plaza, cemento, baldosa roja, tierra
m,k,n=hiladas(12,N/7,1.5,81,.35); r=np.random.default_rng(8); pal=np.array([[168,150,134],[154,136,122],[178,158,138],[146,132,122],[172,146,130]],np.float32); t=pal[r.integers(0,5,n)]*(.92+.14*r.random((n,1)))
guarda('adoquin',(t[k]*(.84+.26*grano[...,None])*(.88+.2*suave[...,None]))*m[...,None]+C(120,108,96)*(1-m[...,None]),m+grano*.3,2)
gr=np.abs(ruido(5,3,91)-.5); gr=np.clip(1-gr/.006,0,1)*0; guarda('cemento',C(166,160,150)*(.84+.18*grano[...,None]+.12*man[...,None])*(1-.35*gr[...,None]),grano*.5-gr*.6,1.6)
m,k,n=hiladas(8,N/8,2,95,0); t=(.9+.16*np.random.default_rng(9).random((n,1))); guarda('baldosa',(C(176,112,90)*t[k]*(.86+.22*grano[...,None]))*m[...,None]+C(150,120,104)*(1-m[...,None]),m+grano*.2,1.8)
guarda('tierra',C(168,152,122)*(.7+.3*grano[...,None]+.25*suave[...,None]),grano+suave,2.4)
# madera (tablas verticales) y chapa
tb=(xx*6/N).astype(int); v=cv2.resize(np.random.default_rng(10).random((12,N),np.float32),(N,N)); v=cv2.GaussianBlur(v,(0,0),1); jt=np.clip(np.minimum((xx*6/N)%1,1-(xx*6/N)%1)*N/6/3,0,1)
guarda('madera',C(214,206,198)*(.62+.45*v[...,None])*(.4+.6*jt[...,None])*(.92+.14*np.random.default_rng(11).random(6)[tb][...,None]),v*.8+jt*1.2,2.4)
w=np.sin(xx*2*np.pi*16/N); guarda('chapa',C(226,228,230)*(.86+.1*w[...,None]+.06*man[...,None]),w*1.6,3)
# empedrado de cantos sueltos en mortero de arena, 2.6 m por lado (paseo bajo la Ronda de Sanchuelo)
b,k,n=piedras(7,13,.62,1.75,77); r=np.random.default_rng(78); hol=(15+9*r.random(n))[k]; m=np.clip((b-hol)/5,0,1); cen=ruido(5,10,79)
pal=np.array([[104,98,84],[122,114,98],[92,90,82],[140,124,100],[112,110,104],[128,108,84]],np.float32); ton=pal[r.integers(0,len(pal),n)]*(.88+.24*r.random((n,1)))
guarda('canto',(ton[k]*(.72+.42*grano[...,None])*(.86+.28*cen[...,None]))*m[...,None]+C(196,176,146)*(.88+.2*grano[...,None])*(1-m[...,None]),m**.6*1.1+grano*.4,3.4)
