// Interior del Bar Hornija: una sala aparte, puesta en su sitio del mapa. Mientras se esta dentro solo se dibuja esto
import * as T from 'three'
import { plano, SALA, SUELO, ESTORBOS, BULTOS, LAMPARAS, VENTANAS } from './plano.js'
import { CUADROS, cuadros, azulejo, baldosa, tabla, barra, pared, persiana, reflejo, girado } from './dibujos.js'
import { luzEn, cod, firma, enCosa, MAX } from './luz.js'
import LUZ from '../../datos/bar_luz.json'
const abre = s => { const b = atob(s), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o }
const VS = `attribute vec4 luz;varying vec3 vC,vN,vP,vL;varying vec2 vU;
#ifdef USE_INSTANCING
attribute vec4 iluz;
#endif
void main(){vec4 p=vec4(position,1.);vec3 n=normal;vC=color;vU=uv;
#ifdef USE_INSTANCING
p=instanceMatrix*p;n=mat3(instanceMatrix)*n;float h=clamp(position.y/.8,0.,1.);vL=iluz.xyz*iluz.xyz*(.55+.45*h)*(.72+.28*normal.y);
#ifdef USE_INSTANCING_COLOR
vC*=instanceColor;
#endif
#else
vL=luz.xyz*luz.xyz;
#endif
vP=p.xyz;vN=n;gl_Position=projectionMatrix*modelViewMatrix*p;}`
const FS = `uniform sampler2D mapa;uniform vec3 lam[${LAMPARAS.length}];uniform vec3 ojo;uniform vec3 br;uniform vec3 dia;varying vec3 vC,vN,vP,vL;varying vec2 vU;
void main(){vec3 a=vC;
#ifdef MAPA
a*=texture2D(mapa,vU).rgb;
#endif
vec3 l=vL.x*${MAX.toFixed(1)}*vec3(1.,.66,.36)*1.25+vL.y*${MAX.toFixed(1)}*vec3(1.,.9,.76)+vL.z*${MAX.toFixed(1)}*dia;
#ifdef PROPIA
vec3 c=a*1.6;
#else
vec3 c=a*l;
#endif
if(br.x>0.){vec3 n=normalize(vN),e=normalize(ojo-vP);if(dot(n,e)<0.)n=-n;float f=pow(1.-max(0.,dot(n,e)),5.),s=0.;vec3 r=reflect(-e,n);for(int i=0;i<${LAMPARAS.length};i++){vec3 d=lam[i]-vP;float q=dot(d,d);d*=inversesqrt(q);s+=pow(max(0.,dot(r,d)),br.y)/(1.+q*.25);}
float k=br.x+(1.-br.x)*f*.5;c+=vec3(1.,.72,.42)*s*k*br.y*.02+mix(vec3(.10,.065,.04),vec3(.42,.32,.22),smoothstep(-.3,.7,r.y))*k*br.z*(.4+vL.x*2.+vL.y)+dia*vL.z*k*br.z*.5;}
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`
export function bar({ R, a, b, z }) {
  const P = plano(CUADROS), S = new T.Scene(), G = new T.Group(), vale = LUZ.firma === firma(P), ojo = { value: new T.Vector3() }, dia = { value: new T.Color(1, 1, 1) }, lam = { value: LAMPARAS.map(l => new T.Vector3(...l)) }, an = Math.min(8, R.capabilities.getMaxAnisotropy()); if (!vale) console.info('bar: la luz guardada no es de este plano; se usa una sin sombras')
  const tx = (c, rep = 1, e = 1, f = 1) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = an; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; if (e !== 1 || f !== 1) { t.userData.k = [e, f] } } return t }
  const mad = tabla('#c9c0b8', '#6a5a50', '#ffffff', 0, 3), M = { suelo: [baldosa(), .03, 18, .5, 1 / 1.2, 1 / 1.2], techo: [tabla('#5c2f19', '#2a1208', '#8a5230', 5, 12), .03, 20, .5, .5, 1 / .45], azulejo: [azulejo(), .04, 60, .7], pared: [pared(), 0, 0, 0, 1.1, 1.1], contra: [girado(tabla('#efe8de', '#cdb99e', '#ffffff', 0, 21)), .02, 20, .3, 1.4, .5], madera: [mad, .03, 22, .5, .7, 1.6], persiana: [persiana()], cuadros: [cuadros(), .02, 40, .25], barniz: [barra(), .06, 70, 1, .8, 1.6], tablero: [tabla('#dcb984', '#b08a54', '#f0d9ae', 5, 8), .02, 20, .3, 1.2, 1.2], mesa: [tabla('#dfe3e6', '#aab4bc', '#ffffff', 0, 14), .03, 20, .5, 1.3, 1.3],
    esmalte: [0, .04, 60, .5], hierro: [0, .06, 40, .8], metal: [0, .3, 50, 1], vidrio: [0, .08, 90, 1], espejo: [reflejo(), .1, 200, .8, 1 / .3, 1 / 1.97], pantalla: [0, .05, 120, .5], liso: [], tela: [], neon: [] }
  const mat = (n, inst) => { const [c, k = 0, g = 0, r = 0, e = 1, f = 1] = M[n] ?? [], d = {}; if (c) d.MAPA = 1; if (n === 'neon') d.PROPIA = 1; const t = c ? (M[n].t ??= tx(c)) : null; return new T.ShaderMaterial({ vertexShader: c && (e !== 1 || f !== 1) ? VS.replace('vU=uv', `vU=uv*vec2(${e.toFixed(4)},${f.toFixed(4)})`) : VS, fragmentShader: FS, defines: d, uniforms: { mapa: { value: t }, lam, ojo, dia, br: { value: new T.Vector3(k, g, r) } }, vertexColors: true, side: n === 'tela' || n === 'neon' ? T.DoubleSide : T.FrontSide }) }
  const geo = g => { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(g.p, 3)); q.setAttribute('normal', new T.Float32BufferAttribute(g.n, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(g.t, 2)); q.setAttribute('color', new T.Float32BufferAttribute(g.c, 3)); q.setIndex(g.i); return q }
  for (const [n, g] of Object.entries(P.G)) { const q = geo(g), N = g.p.length / 3, o = new Uint8Array(N * 4); if (n === 'cristal') { const m = new T.Mesh(q, new T.MeshBasicMaterial({ color: '#cfdcdc', transparent: true, opacity: .07, depthWrite: false })); m.renderOrder = 2; G.add(m); continue } if (vale) { const l = abre(LUZ.L[n]); for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) o[i * 4 + k] = l[N * k + i] } else for (let i = 0; i < N; i++) { const k = i * 3, v = luzEn(P.OC, g.p[k], g.p[k + 1], g.p[k + 2], g.n[k], g.n[k + 1], g.n[k + 2]); for (let e = 0; e < 3; e++) o[i * 4 + e] = cod(v[e]) } q.setAttribute('luz', new T.BufferAttribute(o, 4, true)); const m = new T.Mesh(q, mat(n)); m.name = n; G.add(m) }
  const O = new T.Object3D(), col = new T.Color(); for (const [n, L] of Object.entries(P.copias)) for (const [k, g] of Object.entries(P.piezas[n])) { const q = geo(g), w = new T.InstancedMesh(q, mat(k, 1), L.length), l3 = vale ? abre(LUZ.C[n]) : new Uint8Array(L.flatMap(v => enCosa(P.OC, n, v).map(cod))), l = new Uint8Array(L.length * 4).map((_, i) => i % 4 === 3 ? 0 : l3[Math.floor(i / 4) * 3 + i % 4]); q.setAttribute('iluz', new T.InstancedBufferAttribute(l, 4, true)); L.forEach((v, i) => { O.position.set(v[0], v[1], v[2]); O.rotation.set(0, v[3], 0); O.scale.setScalar(v[4]); O.updateMatrix(); w.setMatrixAt(i, O.matrix); if (v[5]) w.setColorAt(i, col.set(v[5])) }); w.name = n; G.add(w) }
  // halo de las bombillas
  { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,232,190,1)'); g.addColorStop(.12, 'rgba(255,205,130,.55)'); g.addColorStop(.4, 'rgba(255,160,70,.14)'); g.addColorStop(1, 'rgba(255,140,50,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const m = new T.SpriteMaterial({ map: t, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: .8 }); for (const l of LAMPARAS) { const s = new T.Sprite(m); s.position.set(l[0], l[1] - .02, l[2]); s.scale.setScalar(.75); G.add(s) } }
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx0 = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l; G.position.set(a[0], z, -a[1]); G.rotation.y = Math.atan2(ty, tx0); S.add(G); G.updateMatrixWorld(); const inv = G.matrixWorld.clone().invert()
  // ---- por donde se anda, en metros de la sala ----
  const seg = SUELO.map((p, i) => [p, SUELO[(i + 1) % SUELO.length]]), RAD = .24; for (const [p, q, r, s] of BULTOS) seg.push([[p, r], [q, r]], [[q, r], [q, s]], [[q, s], [p, s]], [[p, s], [p, r]])
  const dentro = (u, v) => { let d = false; for (let i = 0; i < SUELO.length; i++) { const [p, q] = seg[i]; if (p[1] > v !== q[1] > v && u < p[0] + (q[0] - p[0]) * (v - p[1]) / (q[1] - p[1])) d = !d } return d }
  const aSala = (x, y) => [(x - a[0]) * tx0 + (y - a[1]) * ty, -(x - a[0]) * ty + (y - a[1]) * tx0], aMapa = (u, v) => [a[0] + u * tx0 - v * ty, a[1] + u * ty + v * tx0]
  const mueve = (x, y, dx, dy) => { let [u, v] = aSala(x, y); const du = dx * tx0 + dy * ty, dv = -dx * ty + dy * tx0, n = Math.max(1, Math.ceil(Math.hypot(du, dv) / .08)); for (let k = 0; k < n; k++) { let p = u + du / n, q = v + dv / n; for (let r = 0; r < 4; r++) { for (const [e, f, g] of ESTORBOS) { const d = Math.hypot(p - e, q - f), m = g + RAD; if (d < m && d > 1e-6) { p = e + (p - e) / d * m; q = f + (q - f) / d * m } } for (const [c, d] of seg) { const ex = d[0] - c[0], ey = d[1] - c[1], t = Math.max(0, Math.min(1, ((p - c[0]) * ex + (q - c[1]) * ey) / (ex * ex + ey * ey))), gx = p - c[0] - ex * t, gy = q - c[1] - ey * t, h = Math.hypot(gx, gy); if (h < RAD && h > 1e-6) { p += gx / h * (RAD - h); q += gy / h * (RAD - h) } } } if (!dentro(p, q) || ESTORBOS.some(([e, f, g]) => Math.hypot(p - e, q - f) < g + RAD - .05)) break; u = p; v = q } return aMapa(u, v) }
  // lo que se ve por las ventanas: se dibuja el pueblo solo en ese trozo de pantalla y solo de la pared hacia fuera
  const MARCO = { A: VENTANAS.filter(q => q[0] === 'A'), B: VENTANAS.filter(q => q[0] === 'B') }, esq = ([p, q0, q1, h0, h1]) => [[q0, h0], [q1, h0], [q1, h1], [q0, h1]].map(([q, h]) => (p === 'A' ? new T.Vector3(q, h, -SALA.v0) : new T.Vector3(SALA.u0, h, -q)).applyMatrix4(G.matrixWorld)), E4 = Object.fromEntries(Object.entries(MARCO).map(([k, l]) => [k, l.map(esq)]))
  // planos justo por fuera de las paredes de la calle (el costado abre 2 cm por metro)
  const PL = { A: new T.Plane().setFromNormalAndCoplanarPoint(new T.Vector3(0, 0, 1), new T.Vector3(0, 0, -.07)), B: new T.Plane().setFromNormalAndCoplanarPoint(new T.Vector3(-1, 0, .019).normalize(), new T.Vector3(-.012, 0, 0)) }; for (const k in PL) PL[k].applyMatrix4(G.matrixWorld)
  const v4 = new T.Vector4(), q4 = new T.Vector4(), pv = new T.Plane(), t3 = new T.Vector3(), tam = new T.Vector2(), fondo = new T.Color('#0b0705'), antesC = new T.Color()
  const caja2 = (cam, W, A, L) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const Q of L) { const c = Q.map(p => t3.copy(p).applyMatrix4(cam.matrixWorldInverse).clone()), n = -.03; for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4], pts = a.z < n ? [a] : []; if (a.z < n !== b.z < n) pts.push(a.clone().lerp(b, (n - a.z) / (b.z - a.z))); for (const p of pts) { v4.set(p.x, p.y, p.z, 1).applyMatrix4(cam.projectionMatrix); const X = (v4.x / v4.w + 1) / 2 * W, Y = (v4.y / v4.w + 1) / 2 * A; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y) } } } x0 = Math.max(0, Math.floor(x0 / 2) * 2 - 2); y0 = Math.max(0, Math.floor(y0 / 2) * 2 - 2); x1 = Math.min(W, Math.ceil(x1 / 2) * 2 + 2); y1 = Math.min(A, Math.ceil(y1 / 2) * 2 + 2); return x1 - x0 > 3 && y1 - y0 > 3 ? [x0, y0, x1 - x0, y1 - y0] : null }
  // corta de cerca por la pared (plano oblicuo): asi no estorban las tripas de la casa y no hay que rehacer ningun material
  const corta = (cam, k) => { pv.copy(PL[k]).applyMatrix4(cam.matrixWorldInverse); const e = cam.projectionMatrix.elements; v4.set(pv.normal.x, pv.normal.y, pv.normal.z, pv.constant); q4.set((Math.sign(v4.x) + e[8]) / e[0], (Math.sign(v4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); v4.multiplyScalar(2 / v4.dot(q4)); e[2] = v4.x; e[6] = v4.y; e[10] = v4.z + 1; e[14] = v4.w; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert() }
  const paredes = cam => { R.getSize(tam); return ['A', 'B'].map(k => [k, PL[k].distanceToPoint(cam.position) < 0 && caja2(cam, tam.x, tam.y, E4[k])]).filter(q => q[1]) }
  const ce = (SALA.puerta[0] + SALA.puerta[1]) / 2
  return { S, P, z, vale, aSala, aMapa, mueve, ce, entrada: () => aMapa(ce, SALA.v0 + .75), rumbo: Math.atan2(ty, tx0), enPuerta: (x, y) => { const [u, v] = aSala(x, y); return Math.abs(u - ce) < .42 && v < SALA.v0 + RAD + .1 }, ventanas: cam => { cam.updateMatrixWorld(); cam.updateProjectionMatrix(); return paredes(cam) },
    // pueblo: la escena de fuera; V: lo que devuelve ventanas(); color y fuerza de la claridad del cielo
    dibuja: (cam, pueblo, V, color, fuerza) => { cam.updateMatrixWorld(); ojo.value.copy(cam.position).applyMatrix4(inv); dia.value.copy(color).multiplyScalar(fuerza); const auto = R.autoClear, W = tam.x, A = tam.y; R.getClearColor(antesC); const al = R.getClearAlpha(); R.autoClear = false; R.setClearColor(fondo, 1); R.clear()
      for (const [k, [x, y, w, h]] of V) { R.setViewport(x, y, w, h); R.setScissor(x, y, w, h); R.setScissorTest(true); cam.setViewOffset(W, A, x, A - y - h, w, h); corta(cam, k); R.clearDepth(); R.render(pueblo, cam) }
      cam.clearViewOffset(); R.setScissorTest(false); R.setViewport(0, 0, W, A); R.clearDepth(); R.render(S, cam); R.autoClear = auto; R.setClearColor(antesC, al) } }
}
