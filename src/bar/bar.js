// Interior del Bar Hornija: una sala aparte, puesta en su sitio del mapa. Mientras se esta dentro solo se dibuja esto
import * as T from 'three'
import { plano, SALA, SUELO, ESTORBOS, BULTOS, LAMPARAS } from './plano.js'
import { CUADROS, cuadros, azulejo, baldosa, tabla, barra, pared, persiana, reflejo, girado } from './dibujos.js'
import { luzEn, cod, firma, enCosa, MAX } from './luz.js'
import LUZ from '../../datos/bar_luz.json'
const abre = s => { const b = atob(s), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o }
const VS = `attribute vec2 luz;varying vec3 vC,vN,vP;varying vec2 vU,vL;
#ifdef USE_INSTANCING
attribute vec2 iluz;
#endif
void main(){vec4 p=vec4(position,1.);vec3 n=normal;vC=color;vU=uv;
#ifdef USE_INSTANCING
p=instanceMatrix*p;n=mat3(instanceMatrix)*n;float h=clamp(position.y/.8,0.,1.);vL=iluz*iluz*(.55+.45*h)*(.72+.28*normal.y);
#ifdef USE_INSTANCING_COLOR
vC*=instanceColor;
#endif
#else
vL=luz*luz;
#endif
vP=p.xyz;vN=n;gl_Position=projectionMatrix*modelViewMatrix*p;}`
const FS = `uniform sampler2D mapa;uniform vec3 lam[${LAMPARAS.length}];uniform vec3 ojo;uniform vec3 br;varying vec3 vC,vN,vP;varying vec2 vU,vL;
void main(){vec3 a=vC;
#ifdef MAPA
a*=texture2D(mapa,vU).rgb;
#endif
vec3 l=vL.x*${MAX.toFixed(1)}*vec3(1.,.66,.36)*1.25+vL.y*${MAX.toFixed(1)}*vec3(1.,.9,.76);
#ifdef PROPIA
vec3 c=a*1.6;
#else
vec3 c=a*l;
#endif
if(br.x>0.){vec3 n=normalize(vN),e=normalize(ojo-vP);if(dot(n,e)<0.)n=-n;float f=pow(1.-max(0.,dot(n,e)),5.),s=0.;vec3 r=reflect(-e,n);for(int i=0;i<${LAMPARAS.length};i++){vec3 d=lam[i]-vP;float q=dot(d,d);d*=inversesqrt(q);s+=pow(max(0.,dot(r,d)),br.y)/(1.+q*.25);}
float k=br.x+(1.-br.x)*f*.5;c+=vec3(1.,.72,.42)*s*k*br.y*.02+mix(vec3(.10,.065,.04),vec3(.42,.32,.22),smoothstep(-.3,.7,r.y))*k*br.z*(.4+vL.x*2.+vL.y);}
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`
export function bar({ R, a, b, z }) {
  const P = plano(CUADROS), S = new T.Scene(), G = new T.Group(), vale = LUZ.firma === firma(P), ojo = { value: new T.Vector3() }, lam = { value: LAMPARAS.map(l => new T.Vector3(...l)) }, an = Math.min(8, R.capabilities.getMaxAnisotropy()); if (!vale) console.info('bar: la luz guardada no es de este plano; se usa una sin sombras')
  const tx = (c, rep = 1, e = 1, f = 1) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = an; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; if (e !== 1 || f !== 1) { t.userData.k = [e, f] } } return t }
  const mad = tabla('#c9c0b8', '#6a5a50', '#ffffff', 0, 3), M = { suelo: [baldosa(), .03, 18, .5, 1 / 1.2, 1 / 1.2], techo: [tabla('#5c2f19', '#2a1208', '#8a5230', 5, 12), .03, 20, .5, .5, 1 / .45], azulejo: [azulejo(), .04, 60, .7], pared: [pared(), 0, 0, 0, 1.1, 1.1], contra: [girado(tabla('#efe8de', '#cdb99e', '#ffffff', 0, 21)), .02, 20, .3, 1.4, .5], madera: [mad, .03, 22, .5, .7, 1.6], persiana: [persiana()], cuadros: [cuadros(), .02, 40, .25], barniz: [barra(), .06, 70, 1, .8, 1.6], tablero: [tabla('#dcb984', '#b08a54', '#f0d9ae', 5, 8), .02, 20, .3, 1.2, 1.2], mesa: [tabla('#dfe3e6', '#aab4bc', '#ffffff', 0, 14), .03, 20, .5, 1.3, 1.3],
    esmalte: [0, .04, 60, .5], hierro: [0, .06, 40, .8], metal: [0, .3, 50, 1], vidrio: [0, .08, 90, 1], espejo: [reflejo(), .1, 200, .8, 1 / .3, 1 / 1.97], pantalla: [0, .05, 120, .5], liso: [], tela: [], neon: [] }
  const mat = (n, inst) => { const [c, k = 0, g = 0, r = 0, e = 1, f = 1] = M[n] ?? [], d = {}; if (c) d.MAPA = 1; if (n === 'neon') d.PROPIA = 1; const t = c ? (M[n].t ??= tx(c)) : null; return new T.ShaderMaterial({ vertexShader: c && (e !== 1 || f !== 1) ? VS.replace('vU=uv', `vU=uv*vec2(${e.toFixed(4)},${f.toFixed(4)})`) : VS, fragmentShader: FS, defines: d, uniforms: { mapa: { value: t }, lam, ojo, br: { value: new T.Vector3(k, g, r) } }, vertexColors: true, side: n === 'tela' || n === 'neon' ? T.DoubleSide : T.FrontSide }) }
  const geo = g => { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(g.p, 3)); q.setAttribute('normal', new T.Float32BufferAttribute(g.n, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(g.t, 2)); q.setAttribute('color', new T.Float32BufferAttribute(g.c, 3)); q.setIndex(g.i); return q }
  for (const [n, g] of Object.entries(P.G)) { const q = geo(g), N = g.p.length / 3, o = new Uint8Array(N * 2); if (vale) { const l = abre(LUZ.L[n]); for (let i = 0; i < N; i++) { o[i * 2] = l[i]; o[i * 2 + 1] = l[N + i] } } else for (let i = 0; i < N; i++) { const k = i * 3, v = luzEn(P.OC, g.p[k], g.p[k + 1], g.p[k + 2], g.n[k], g.n[k + 1], g.n[k + 2]); o[i * 2] = cod(v[0]); o[i * 2 + 1] = cod(v[1]) } q.setAttribute('luz', new T.BufferAttribute(o, 2, true)); const m = new T.Mesh(q, mat(n)); m.name = n; G.add(m) }
  const O = new T.Object3D(), col = new T.Color(); for (const [n, L] of Object.entries(P.copias)) for (const [k, g] of Object.entries(P.piezas[n])) { const q = geo(g), w = new T.InstancedMesh(q, mat(k, 1), L.length), l = vale ? abre(LUZ.C[n]) : new Uint8Array(L.flatMap(v => enCosa(P.OC, n, v).map(cod))); q.setAttribute('iluz', new T.InstancedBufferAttribute(l, 2, true)); L.forEach((v, i) => { O.position.set(v[0], v[1], v[2]); O.rotation.set(0, v[3], 0); O.scale.setScalar(v[4]); O.updateMatrix(); w.setMatrixAt(i, O.matrix); if (v[5]) w.setColorAt(i, col.set(v[5])) }); w.name = n; G.add(w) }
  // halo de las bombillas
  { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,232,190,1)'); g.addColorStop(.12, 'rgba(255,205,130,.55)'); g.addColorStop(.4, 'rgba(255,160,70,.14)'); g.addColorStop(1, 'rgba(255,140,50,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const m = new T.SpriteMaterial({ map: t, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: .8 }); for (const l of LAMPARAS) { const s = new T.Sprite(m); s.position.set(l[0], l[1] - .02, l[2]); s.scale.setScalar(.75); G.add(s) } }
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx0 = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l; G.position.set(a[0], z, -a[1]); G.rotation.y = Math.atan2(ty, tx0); S.add(G); S.background = new T.Color('#0b0705'); G.updateMatrixWorld(); const inv = G.matrixWorld.clone().invert()
  // ---- por donde se anda, en metros de la sala ----
  const seg = SUELO.map((p, i) => [p, SUELO[(i + 1) % SUELO.length]]), RAD = .24; for (const [p, q, r, s] of BULTOS) seg.push([[p, r], [q, r]], [[q, r], [q, s]], [[q, s], [p, s]], [[p, s], [p, r]])
  const dentro = (u, v) => { let d = false; for (let i = 0; i < SUELO.length; i++) { const [p, q] = seg[i]; if (p[1] > v !== q[1] > v && u < p[0] + (q[0] - p[0]) * (v - p[1]) / (q[1] - p[1])) d = !d } return d }
  const aSala = (x, y) => [(x - a[0]) * tx0 + (y - a[1]) * ty, -(x - a[0]) * ty + (y - a[1]) * tx0], aMapa = (u, v) => [a[0] + u * tx0 - v * ty, a[1] + u * ty + v * tx0]
  const mueve = (x, y, dx, dy) => { let [u, v] = aSala(x, y); const du = dx * tx0 + dy * ty, dv = -dx * ty + dy * tx0, n = Math.max(1, Math.ceil(Math.hypot(du, dv) / .08)); for (let k = 0; k < n; k++) { let p = u + du / n, q = v + dv / n; for (let r = 0; r < 4; r++) { for (const [e, f, g] of ESTORBOS) { const d = Math.hypot(p - e, q - f), m = g + RAD; if (d < m && d > 1e-6) { p = e + (p - e) / d * m; q = f + (q - f) / d * m } } for (const [c, d] of seg) { const ex = d[0] - c[0], ey = d[1] - c[1], t = Math.max(0, Math.min(1, ((p - c[0]) * ex + (q - c[1]) * ey) / (ex * ex + ey * ey))), gx = p - c[0] - ex * t, gy = q - c[1] - ey * t, h = Math.hypot(gx, gy); if (h < RAD && h > 1e-6) { p += gx / h * (RAD - h); q += gy / h * (RAD - h) } } } if (!dentro(p, q) || ESTORBOS.some(([e, f, g]) => Math.hypot(p - e, q - f) < g + RAD - .05)) break; u = p; v = q } return aMapa(u, v) }
  const ce = (SALA.puerta[0] + SALA.puerta[1]) / 2
  return { S, P, z, vale, aSala, aMapa, mueve, ce, entrada: () => aMapa(ce, SALA.v0 + .75), rumbo: Math.atan2(ty, tx0), enPuerta: (x, y) => { const [u, v] = aSala(x, y); return Math.abs(u - ce) < .42 && v < SALA.v0 + RAD + .1 }, dibuja: cam => { cam.updateMatrixWorld(); ojo.value.copy(cam.position).applyMatrix4(inv); R.render(S, cam) } }
}
