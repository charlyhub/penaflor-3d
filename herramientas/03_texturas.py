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
# piedra caliza irregular, 2.6 m por lado
b,k,n=piedras(9,14,.75,1.5,11); b=b/K+(ruido(4,40,12)-.5)*5; m=np.clip((b-2.5)/6,0,1); lomo=np.clip((b-2.5)/34,0,1)**.6; fib=ruido(4,90,13); r=np.random.default_rng(5)
pal=np.array([[214,196,160],[198,178,142],[226,212,182],[186,170,142],[208,184,140],[190,182,166],[222,200,158]],np.float32)
ton=pal[r.integers(0,len(pal),n)]*(.9+.18*r.random((n,1)))
ton2=np.roll(ton,3,0)[k]; mz=np.clip((ruido(4,14,14)-.45)*3,0,1)[...,None]*.45; col=(ton[k]*(1-mz)+ton2*mz)*(.76+.3*grano[...,None]+.16*fib[...,None])*(.9+.2*suave[...,None])*(.8+.24*lomo[...,None]); jun=C(204,184,148)*(.86+.22*grano[...,None])
guarda('piedra',col*m[...,None]+jun*(1-m[...,None]),(m**.7*.55+lomo*.9)*(1+.35*r.random(n)[k])+grano*.4+fib*.22,4.6*K,80)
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
pal=np.array([[222,205,168],[212,193,154],[230,216,184],[204,186,152],[216,198,166]],np.float32); ton=pal[r.integers(0,5,n)]*(.93+.12*r.random((n,1)))
poro=(ruido(3,90,9)>.72)*.5
guarda('sillar',(ton[k]*(.8+.2*grano[...,None]+.12*fib[...,None]+.08*pic[...,None])*(.88+.24*suave[...,None])*(1-.28*poro[...,None]))*m[...,None]+C(178,160,126)*(1-m[...,None]),m*1.05+grano*.35+fib*.25+pic*.14-poro*.45,3.6*K,80)
def ladrillo(nom,pal,jun,sem,v=.14):
    m,k,n=hiladas(24,N/6,1.7*K,sem,0); m,k=mella(m,k,2.6,sem+300); m=cv2.GaussianBlur(m.astype(np.float32),(0,0),.7); fib=ruido(4,90,13); r=np.random.default_rng(sem); p=np.array(pal,np.float32); t=p[r.integers(0,len(p),n)]*(1-v/2+v*r.random((n,1)))
    guarda(nom,(t[k]*(.78+.24*grano[...,None]+.18*fib[...,None]))*m[...,None]+np.array(jun,np.float32)*(.9+.15*grano[...,None])*(1-m[...,None]),m*1.1+grano*.3+fib*.25,2.5*K,78)
ladrillo('ladrillo',[[186,104,76],[176,94,68],[193,112,84]],[190,166,136],31)
ladrillo('ladrillo_nuevo',[[196,128,100],[176,104,82],[206,146,118],[150,104,98],[190,118,92]],[214,200,178],32,.2)
ladrillo('ladrillo_oscuro',[[112,74,68],[98,64,62],[124,84,74],[90,66,70]],[168,154,138],33,.2)
ladrillo('ladrillo_claro',[[206,172,116],[190,154,100],[216,184,132],[182,142,92]],[158,138,112],34)
# revoco neutro (el color lo pone cada pared)
man=ruido(5,2,41); guarda('revoco',C(236,234,230)*(.86+.1*grano[...,None]+.1*man[...,None]),grano*.6+ruido(3,96,42)*.5,1.6)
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
guarda('tierra',C(168,152,122)*(.7+.3*grano[...,None]+.25*suave[...,None]),grano+suave,2.4)
# madera (tablas verticales) y chapa
tb=(xx*6/N).astype(int); v=cv2.resize(np.random.default_rng(10).random((12,N),np.float32),(N,N)); v=cv2.GaussianBlur(v,(0,0),1); jt=np.clip(np.minimum((xx*6/N)%1,1-(xx*6/N)%1)*N/6/3,0,1)
guarda('madera',C(214,206,198)*(.62+.45*v[...,None])*(.4+.6*jt[...,None])*(.92+.14*np.random.default_rng(11).random(6)[tb][...,None]),v*.8+jt*1.2,2.4)
w=np.sin(xx*2*np.pi*16/N); guarda('chapa',C(226,228,230)*(.86+.1*w[...,None]+.06*man[...,None]),w*1.6,3)
# empedrado de cantos sueltos en mortero de arena, 2.6 m por lado (paseo bajo la Ronda de Sanchuelo)
b,k,n=piedras(7,13,.62,1.75,77); r=np.random.default_rng(78); hol=(15+9*r.random(n))[k]; m=np.clip((b-hol)/5,0,1); cen=ruido(5,10,79)
pal=np.array([[104,98,84],[122,114,98],[92,90,82],[140,124,100],[112,110,104],[128,108,84]],np.float32); ton=pal[r.integers(0,len(pal),n)]*(.88+.24*r.random((n,1)))
guarda('canto',(ton[k]*(.72+.42*grano[...,None])*(.86+.28*cen[...,None]))*m[...,None]+C(196,176,146)*(.88+.2*grano[...,None])*(1-m[...,None]),m**.6*1.1+grano*.4,3.4)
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
guarda('uralita',C(196,196,190)*((.86+.13*w)*(.9+.16*grano)*(1-.3*np.clip(1-jx/3,0,1))*(1-.42*np.clip(1-jy/7,0,1))*(1-.13*q*(.4+.9*ch)))[...,None]*(1-.0*q[...,None]),w*2.2+np.clip(jy/9,0,1)*1.2+grano*.3,3.4)

# mata de hojas (solo la silueta y sus nervios; el color lo pone cada planta)
K=4; n=256*K; im=np.zeros((n,n),np.uint8); br=np.full((n,n),200,np.uint8); r=np.random.default_rng(361)
for i in range(30):
    a=r.random()*2*np.pi; d=n*.36*np.sqrt(r.random()); c=np.array([n/2+np.cos(a)*d,n/2+np.sin(a)*d]); g=a+(r.random()-.5)*1.6; l=n*(.085+.035*r.random()); w=l*.52; t=np.linspace(0,1,14)
    q=np.concatenate([np.c_[(t*2-1)*l,np.sin(np.pi*t**.8)*w],np.c_[(1-t*2)*l,-np.sin(np.pi*(1-t)**.8)*w]]); q=q@np.array([[np.cos(g),np.sin(g)],[-np.sin(g),np.cos(g)]])+c; v=int(150+95*r.random())
    cv2.fillPoly(im,[np.int32(q)],255); cv2.fillPoly(br,[np.int32(q)],v); e=np.array([np.cos(g),np.sin(g)])*l*.85; cv2.line(br,tuple(np.int32(c-e).tolist()),tuple(np.int32(c+e).tolist()),int(v*.78),2*K)
im=cv2.resize(im,(256,256),interpolation=cv2.INTER_AREA); br=cv2.resize(br,(256,256),interpolation=cv2.INTER_AREA); cv2.imwrite(f'{S}/hojas.webp',np.dstack([br,br,br,im]),[cv2.IMWRITE_WEBP_QUALITY,82])

# persiana de lamas: 8 por baldosa
N=256; yy,xx=np.mgrid[0:N,0:N].astype(np.float32); e=1-(yy*8/N)%1; gr=ruido(3,24,371); al=np.where(e<.09,0,.55+.45*np.cos((e-.09)/.91*np.pi*.5)); lu=np.where(e<.09,.42,.98-.1*e)
guarda('lama',C(236,236,236)*lu[...,None]*(.97+.05*gr[...,None]),al*1.6,2.2,84)
