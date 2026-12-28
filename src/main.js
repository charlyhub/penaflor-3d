import * as T from 'three'
import escena from 'virtual:escena'
import { desempaca } from './paquete.js'
import { preparar } from './materiales.js'
import { mundo } from './mundo.js'
import { ambiente } from './ambiente.js'
import { levanta, minimo, vuela, LIMITE } from './dron.js'
import PENAS from '../datos/penas.json'
const bytes = t => Uint8Array.from(atob(t), c => c.charCodeAt(0))
const E = await desempaca(await escena())
const REL = E.relieve.d, RN = E.relieve.n
const Hg = (x, y) => { let u = (x - E.relieve.x) / 5, v = (E.relieve.y - y) / 5; const i = Math.max(0, Math.min(RN - 2, Math.floor(u))), j = Math.max(0, Math.min(RN - 2, Math.floor(v))); u = Math.max(0, Math.min(1, u - i)); v = Math.max(0, Math.min(1, v - j)); const k = j * RN + i; return ((REL[k] * (1 - u) + REL[k + 1] * u) * (1 - v) + (REL[k + RN] * (1 - u) + REL[k + RN + 1] * u) * v) / 100 }
const FN = E.fino, FI = (() => { const d = FN.d, o = new Int32Array(d.length); for (let j = 0, k = 0; j < FN.ny; j++) for (let i = 0, s = 0; i < FN.nx; i++, k++) o[k] = s += d[k]; return o })()   // cuadricula de 1 m con las calles llanas a lo ancho
const H0 = (x, y) => { let u = x - FN.x, v = FN.y - y; const i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i > FN.nx - 2 || j > FN.ny - 2) return Hg(x, y); u -= i; v -= j; const k = j * FN.nx + i; return ((FI[k] * (1 - u) + FI[k + 1] * u) * (1 - v) + (FI[k + FN.nx] * (1 - u) + FI[k + FN.nx + 1] * u) * v) / 100 }
// calle Triana en dos alturas: la de abajo queda por debajo del muro (igual en herramientas/04_escena.py)
const TR = E.triana, TS = []; { let s = 0; TR.muro.forEach((a, i) => { const b = TR.muro[i + 1]; if (!b) return; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); TS.push([a, b, l, s]); s += l }) }
// paseo bajo la Ronda de Sanchuelo (igual en herramientas/04_escena.py)
const RO = E.ronda, cercaR = (L, x, y) => { let m = null; for (let i = 0; i + 1 < L.length; i++) { const a = L[i], b = L[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))), d = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); if (!m || d < m[0] - 1e-9) m = [d, (y - a[1]) * dx - (x - a[0]) * dy, i, t] } return m }
const Hr = (x, y, z) => {
  if (cercaR(RO.muro, x, y)[1] <= 0) return z
  const { a, b, c, ancho } = RO.escalera, l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l, u = (x - a[0]) * tx + (y - a[1]) * ty, d = -(x - a[0]) * ty + (y - a[1]) * tx
  const [, , i, t] = cercaR(RO.eje, x, y), p = RO.eje[i][2] * (1 - t) + RO.eje[i + 1][2] * t; if (u > .03 && u < (c[0] - a[0]) * tx + (c[1] - a[1]) * ty + .02 && d < ancho - .03) { const k = Math.min(1, u / l); return p * (1 - k) + H0(...b) * k }
  const n = cercaR(RO.borde, x, y); let q = n[1] > 0 ? Math.min(1, n[0] / 4.5) : 0; q = q * q * (3 - 2 * q); return p * (1 - q) + z * q
}
const H = (x, y) => {
  const z = H0(x, y); if (x > -32 && x < 48 && y > 86 && y < 148) return Hr(x, y, z)
  if (!(x > 60 && x < 215 && y > -190 && y < -40)) return z
  let d = 1e9, s, la, D; for (const [a, b, l, s0] of TS) { const tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l, q = Math.max(0, Math.min(l, (x - a[0]) * tx + (y - a[1]) * ty)), e = Math.hypot(x - a[0] - tx * q, y - a[1] - ty * q); if (e < d - 1e-9) { d = e; s = s0 + q; la = (x - a[0]) * ty - (y - a[1]) * tx; D = a[2] + (b[2] - a[2]) * q / l } }
  if (la <= 0 || d > 45) return z
  for (const [e0, an, e1] of TR.escaleras) if (d < TR.ancho_escalera - .03 && s > e0 + .03 && s < e1 - .03) return z - D * Math.max(0, Math.min(1, (s - e0 - an) / (e1 - e0 - an)))
  return z - D * Math.min(1, (45 - d) / 25)
}
const $ = i => document.getElementById(i), tactil = matchMedia('(pointer:coarse)').matches
document.body.classList.toggle('tactil', tactil)
const aviso = (t, ms = 3500) => { $('aviso').textContent = t; $('aviso').style.display = 'block'; clearTimeout(aviso.t); aviso.t = setTimeout(() => $('aviso').style.display = 'none', ms) }
let R; try { R = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }) } catch { $('entrar').textContent = 'Este navegador no puede mostrar 3D'; throw new Error('Sin WebGL') }
R.setPixelRatio(Math.min(devicePixelRatio, tactil ? 1.5 : 2)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = .95; document.body.prepend(R.domElement)
const S = new T.Scene(), cam = new T.PerspectiveCamera(68, 1, .1, 2600); cam.rotation.order = 'YXZ'; S.fog = new T.Fog('#c9d5dc', 180, 1500)
const sol = new T.DirectionalLight('#fff5e6', 3.5), hemi = new T.HemisphereLight('#e3e8ee', '#c0b096', 2.1); sol.target.position.set(80, 0, 35)
// dos mapas de sombras: uno de todo el pueblo y otro fino de lo que rodea a quien anda
const sol2 = new T.DirectionalLight('#000000', 1), CERCA = tactil ? 26 : 32, cenS = new T.Vector2(1e9, 1e9), dirS = new T.Vector3(0, 1, 0), ejeA = new T.Vector3(), ejeB = new T.Vector3()
const fijaSol = d => { dirS.copy(d).normalize(); sol.position.copy(d).multiplyScalar(420).add(sol.target.position); sol.shadow.needsUpdate = R.shadowMap.needsUpdate = true; cenS.set(1e9, 1e9) }
const sombraCerca = (x, y, z, alto) => {
  if (Math.hypot(x - cenS.x, y - cenS.y) < 9 || alto && cenS.x < 1e8) return; cenS.set(x, y); const t = 2 * CERCA / sol2.shadow.mapSize.x, c = sol2.target.position.set(x, z, -y)
  ejeA.set(0, 1, 0).cross(dirS).normalize(); ejeB.crossVectors(dirS, ejeA); for (const e of [ejeA, ejeB]) { const k = c.dot(e); c.addScaledVector(e, Math.round(k / t) * t - k) }     // siempre sobre la misma cuadricula: el borde de la sombra no baila
  sol2.position.copy(c).addScaledVector(dirS, 220); sol2.shadow.needsUpdate = R.shadowMap.needsUpdate = true
}
sol.castShadow = true; sol.shadow.mapSize.set(tactil ? 2048 : 4096, tactil ? 2048 : 4096); Object.assign(sol.shadow.camera, { left: -262, right: 262, top: 225, bottom: -225, near: 60, far: 800 }); sol.shadow.bias = -.0005; sol.shadow.normalBias = .12
sol2.castShadow = true; sol2.shadow.mapSize.setScalar(tactil ? 2048 : 4096); Object.assign(sol2.shadow.camera, { left: -CERCA, right: CERCA, top: CERCA, bottom: -CERCA, near: 20, far: 420 }); sol2.shadow.radius = .7; sol2.shadow.bias = -.00025; sol2.shadow.normalBias = .025; sol.shadow.autoUpdate = sol2.shadow.autoUpdate = false; sol.shadow.needsUpdate = sol2.shadow.needsUpdate = true
S.add(sol, sol.target, sol2, sol2.target, hemi)
const cielo = new T.Mesh(new T.SphereGeometry(2300, 32, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { cen: { value: new T.Vector3() }, hor: { value: new T.Vector3() }, nube: { value: new T.Vector3() }, gris: { value: new T.Vector3() }, ast: { value: new T.Vector3(0, 1, 0) }, k: { value: new T.Vector4() } },
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 d;uniform vec3 cen,hor,nube,gris,ast;uniform vec4 k;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float b(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
  void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,cen,pow(y,.55));float s=max(dot(v,ast),0.);
  if(k.y>0.)c+=vec3(1.,.62,.3)*k.y*(pow(s,6.)*.35+pow(s,90.)*.6)*(1.-k.x);
  if(k.z>0.){vec3 q=v*150.,e=floor(q);float g=h(e.xy+e.z*17.3);c+=vec3(.8,.87,1.)*smoothstep(.34,.0,length(fract(q)-.5))*step(.988,g)*(.25+.75*h(e.yz+3.1))*k.z*smoothstep(.02,.3,y)*(1.-k.x);}
  if(k.w>0.)c+=vec3(.85,.88,.92)*(smoothstep(.99977,.99985,s)*(.8+.2*n(v.xy*260.))+pow(s,700.)*.1)*k.w*(1.-k.x);
  vec2 p=v.xz/(y+.16);float w=b(p*1.35+3.),m=smoothstep(.46,.78,w)*smoothstep(.02,.2,y);c=mix(c,nube*(1.-.125*b(p*3.)),m*.85);
  if(k.x>0.)c=mix(c,gris*(1.+(b(p*1.1+9.)-.5)*.5*smoothstep(0.,.25,y)),k.x);gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  }` })); cielo.frustumCulled = false; cielo.renderOrder = 9; S.add(cielo)
const amb = ambiente({ R, S, sol, hemi, cielo, fijaSol })
// ---- andar: el choque se calcula con el borde de la calle ----
const pos = new T.Vector2(-33.5, -1.2); let giro = -1.08, incl = .1, activo = false
const teclas = new Set(), mando = { x: 0, y: 0, z: 0 }, RAD = .34
const seg = E.choque.map(([a, b]) => [a[0], a[1], b[0] - a[0], b[1] - a[1], (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2])
const REJ = new Map(); for (const s of seg) { const x0 = Math.min(s[0], s[0] + s[2]) - .6, x1 = Math.max(s[0], s[0] + s[2]) + .6, y0 = Math.min(s[1], s[1] + s[3]) - .6, y1 = Math.max(s[1], s[1] + s[3]) + .6; for (let i = Math.floor(x0 / 6); i <= Math.floor(x1 / 6); i++) for (let j = Math.floor(y0 / 6); j <= Math.floor(y1 / 6); j++) { const k = i + ',' + j; REJ.has(k) ? REJ.get(k).push(s) : REJ.set(k, [s]) } }
const cercaDe = (x, y) => REJ.get(Math.floor(x / 6) + ',' + Math.floor(y / 6)) || []
const dentro = (x, y) => { let d = false; for (const [ax, ay, dx, dy] of seg) { const by = ay + dy; if (ay > y !== by > y && x < ax + dx * (y - ay) / dy) d = !d } return d }
const [CX, CY] = [-28.4, 6.4]
function mover(dx, dy) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / .15))
  for (let k = 0; k < n; k++) {
    let x = pos.x + dx / n, y = pos.y + dy / n
    for (let v = 0; v < 3; v++) { for (const [ax, ay, ux, uy, l] of cercaDe(x, y)) { const t = Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / l)), ex = x - ax - ux * t, ey = y - ay - uy * t, d = Math.hypot(ex, ey); if (d < RAD && d > 1e-6) { x += ex / d * (RAD - d); y += ey / d * (RAD - d) } } const d = Math.hypot(x - CX, y - CY); if (d < .5) { x = CX + (x - CX) / d * .5; y = CY + (y - CY) / d * .5 } }
    if (!dentro(x, y)) return; pos.set(x, y)
  }
}
// ---- andar, correr o bici ----
const MODOS = [{ v: 2.3, acel: 14, freno: 16 }, { v: 5, acel: 9, freno: 11 }, { v: 8.3, acel: 3.2, freno: 3.4 }, { v: 5, acel: 9, freno: 7 }]
let modo = 0, vel = new T.Vector2(), alto = 1.62, inclina = 0, manilla = 0; const CERO = new T.Vector2()
const manillar = new T.Group(); cam.add(manillar); manillar.position.set(0, .15, -.12); S.add(cam); manillar.visible = false
{ const cromo = new T.MeshStandardMaterial({ color: '#b9bcc0', roughness: .35, metalness: .5 }), goma = new T.MeshStandardMaterial({ color: '#23201e', roughness: .9 }), rojo = new T.MeshStandardMaterial({ color: '#8a2f22', roughness: .5 })
  const tubo = (p, r, m) => manillar.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(p.map(q => new T.Vector3(...q))), 24, r, 8), m))
  tubo([[-.3, -.5, -.42], [-.27, -.47, -.56], [-.1, -.5, -.64], [0, -.52, -.65], [.1, -.5, -.64], [.27, -.47, -.56], [.3, -.5, -.42]], .012, cromo)
  for (const s of [-1, 1]) { tubo([[s * .3, -.5, -.42], [s * .305, -.503, -.36], [s * .31, -.506, -.31]], .018, goma); tubo([[s * .28, -.52, -.47], [s * .285, -.54, -.4], [s * .3, -.545, -.33]], .006, cromo) }
  tubo([[0, -.52, -.65], [0, -.62, -.67], [0, -.8, -.72]], .018, rojo) }
// dron: vuela por encima de todo; al volver a otro modo aterriza en el sitio mas cercano donde se pueda andar
const dron = { x: 0, y: 0, z: 0, vz: 0, meta: null }
const despega = () => { levanta(MU); dron.x = pos.x; dron.y = pos.y; dron.z = alto + H(pos.x, pos.y); dron.vz = 0
  if (minimo(pos.x, pos.y, H) > dron.z + 1.6) busca: for (let r = 1; r < 30; r += 1) for (let i = 0; i < r * 6; i++) { const a = pos.x + r * Math.cos(i / r * 1.0472), b = pos.y + r * Math.sin(i / r * 1.0472); if (minimo(a, b, H) < dron.z + .8) { dron.x = a; dron.y = b; break busca } }      // bajo un tejado sale antes al descubierto
  dron.z = Math.max(dron.z, minimo(dron.x, dron.y, H)); dron.meta = Math.max(dron.z, H(dron.x, dron.y) + 24); pos.set(dron.x, dron.y); vel.set(0, 0); incl = -.32; return true }
const aterriza = () => { if (!llevame(dron.x, dron.y) && !llevame(dron.x, dron.y, 420, 3)) { aviso('Aquí no se puede aterrizar. Acércate al pueblo'); return false } alto = dron.z - H(pos.x, pos.y); mando.z = 0; return true }
const ponModo = n => { if (n === 3 && modo !== 3) { if (!MU) return; despega() } else if (n !== 3 && modo === 3 && !aterriza()) return; modo = n; cam.near = n === 3 ? .5 : .1; cam.updateProjectionMatrix(); $('altura').hidden = n !== 3 || !tactil; manillar.visible = n === 2; for (const b of $('modos').children) b.setAttribute('aria-pressed', String(+b.dataset.m === n)) }
$('modos').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { ponModo(+b.dataset.m); b.blur() } })
const casaEn = (x, y) => { let mejor = [null, 1.2]; for (const c of E.casas) for (const p of c.g) { const r = p[0]; let d = false, m = 1e9; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ax, ay] = r[j], [bx, by] = r[i]; if (ay > y !== by > y && x < ax + (bx - ax) * (y - ay) / (by - ay)) d = !d; const l = (bx - ax) ** 2 + (by - ay) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l)); m = Math.min(m, Math.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t)) } if (d) m = 0; if (m < mejor[1]) mejor = [c.n, m] } return mejor[0] }
const vista = () => { cam.position.set(pos.x, modo === 3 ? dron.z : alto + H(pos.x, pos.y), -pos.y); cam.rotation.set(incl, giro, inclina) }
// al volar se ve todo a la vez: los arboles lejanos llevan menos hojas
let hojas = null; const aligera = v => { hojas ??= (() => { const l = []; MU.traverse(o => { if (o.isInstancedMesh && o.userData.hojas && o.count > 400) { o.computeBoundingSphere(); l.push([o, o.count, o.boundingSphere.center.clone().applyMatrix4(o.matrixWorld)]) } }); return l })(); for (const [o, n, c] of hojas) { const d = c.distanceTo(cam.position); o.count = Math.round(n * (v ? d > 380 ? .1 : d > 150 ? .28 : d > 70 ? .62 : 1 : d > 220 ? .25 : d > 110 ? .5 : 1)) } }
// se dibuja primero lo cercano: lo que queda tapado ya no cuesta
let orden = null; const finos = []; const ultO = new T.Vector3(1e9, 0, 0), ordena = () => { if (ultO.distanceTo(cam.position) < 3) return; ultO.copy(cam.position); orden ??= (() => { const l = []; MU.traverse(o => { if (!o.isMesh) return; const e = o.isInstancedMesh ? (o.computeBoundingSphere(), o.boundingSphere) : (o.geometry.boundingSphere ?? (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere)); l.push([o, e.center.clone().applyMatrix4(o.matrixWorld), e.radius]) }); finos.push(...l.filter(q => ['metal', 'liso', 'madera', 'vidrio', 'lama'].includes(q[0].userData.mat))); return l })(); for (const [o, c, r] of orden) o.userData.lejos = Math.max(0, c.distanceTo(cam.position) - r) + r * .15; for (const [o, c, r] of finos) o.visible = c.distanceTo(cam.position) - r < (o.userData.mat === 'metal' ? 150 : 400) }
R.setOpaqueSort((a, b) => a.renderOrder - b.renderOrder || (a.object.userData.lejos ?? 1e6) - (b.object.userData.lejos ?? 1e6) || a.id - b.id)
let campo = null, volando = false, MU = null; const pinta = ajena => { const v = modo === 3, f = v || pos.y > (campo ? 78 : 84) || pos.x > 350; if (MU && (f !== campo || v !== volando)) MU.userData.salir(campo = f, volando = v); if (MU) { MU.userData.cristo.visible = v || Math.hypot(pos.x - 240, pos.y - 12) < 105; MU.userData.carr.visible = v || pos.x > 250 || pos.y > 84; MU.userData.escuela.visible = v || Math.hypot(pos.x - 334, pos.y - 66) < 110 }; ajena || vista(); if (MU) aligera(v); sombraCerca(cam.position.x, -cam.position.z, cam.position.y, v && cam.position.y > 70); if (MU) ordena(); amb.antes(cam); cielo.position.copy(cam.position); R.render(S, cam) }
const talla = () => { R.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.fov = innerWidth < innerHeight ? 78 : 68; cam.updateProjectionMatrix() }; addEventListener('resize', talla); talla()
const mira = (dx, dy, k) => { giro -= dx * k; incl = Math.max(modo === 3 ? -1.55 : -1.3, Math.min(1.3, incl - dy * k)) }
const lienzo = R.domElement; let arrastre = null
const captura = () => { try { const p = lienzo.requestPointerLock?.(); p?.catch?.(() => {}) } catch { /* sin captura: se mira arrastrando */ } }
addEventListener('keydown', e => { if (!$('nota').hidden) { if (e.key === 'Escape') cerrar(); return } if (grande) { if (e.key === 'Escape' || e.code === 'KeyM') ponGrande(false); return } if (e.code === 'KeyT' && activo && !e.repeat) return abreTiempo($('panel').hidden); if (e.target === $('hora')) { if (e.key === 'Escape') abreTiempo(false); return } if (e.code.startsWith('Arrow') || (e.code === 'Space' && activo)) e.preventDefault(); teclas.add(e.code); if (activo && /^(Digit|Numpad)[1234]$/.test(e.code)) ponModo(+e.code.slice(-1) - 1); if (e.code === 'KeyM' && activo && !e.repeat) ponMapa(!mapaSi); if (e.code === 'KeyN' && activo) { e.preventDefault(); senalar() } })
addEventListener('keyup', e => teclas.delete(e.code)); addEventListener('blur', () => teclas.clear())
lienzo.addEventListener('pointerdown', e => { if (!activo) return; if (!$('panel').hidden) abreTiempo(false); if (e.pointerType === 'mouse') captura(); arrastre = { id: e.pointerId, x: e.clientX, y: e.clientY } })
addEventListener('pointermove', e => { if (document.pointerLockElement === lienzo) return mira(e.movementX, e.movementY, .0021); if (arrastre?.id === e.pointerId) { mira(e.clientX - arrastre.x, e.clientY - arrastre.y, .005); arrastre.x = e.clientX; arrastre.y = e.clientY } })
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (arrastre?.id === e.pointerId) arrastre = null })
if (location.hostname.endsWith('.netlify.app')) document.body.classList.add('cartel')
const pal = $('palanca'), bola = pal.firstElementChild; let pid = null
const mueve = e => { const r = pal.getBoundingClientRect(); let x = (e.clientX - r.left - 60) / 48, y = (e.clientY - r.top - 60) / 48; const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d } mando.x = x; mando.y = -y; bola.style.transform = `translate(${x * 38}px,${y * 38}px)` }
pal.addEventListener('pointerdown', e => { pid = e.pointerId; pal.setPointerCapture(pid); mueve(e) }); pal.addEventListener('pointermove', e => { if (e.pointerId === pid) mueve(e) })
for (const t of ['pointerup', 'pointercancel']) pal.addEventListener(t, () => { pid = null; mando.x = mando.y = 0; bola.style.transform = '' })
for (const b of $('altura').children) { const q = +b.dataset.z; b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); mando.z = q }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => { if (mando.z === q) mando.z = 0 }); b.addEventListener('contextmenu', e => e.preventDefault()) }
// ---- señalar ----
let apunte = null; const rayo = new T.Raycaster()
function senalar() {
  document.exitPointerLock?.(); teclas.clear(); pinta(); const img = lienzo.toDataURL('image/jpeg', .82); rayo.setFromCamera(new T.Vector2(), cam); const q = rayo.intersectObjects(S.children, true).find(o => o.distance < 400), p = q ? [q.point.x, -q.point.z, q.point.y].map(v => +v.toFixed(2)) : null, casa = p ? casaEn(p[0], p[1]) : null
  apunte = { casa, punto: p, desde: { x: +pos.x.toFixed(2), y: +pos.y.toFixed(2), giro: +giro.toFixed(3), incl: +incl.toFixed(3), ...(modo === 3 && { alturaDron: +dron.z.toFixed(2) }) }, captura: img }
  const calle = calleEn(p?.[0] ?? pos.x, p?.[1] ?? pos.y) || calleEn(pos.x, pos.y); apunte.calle = calle
  $('casa').value = casa ?? ''; $('queCasa').textContent = (casa ? 'Es ' + (casa === 71 ? 'la iglesia' : 'la casa a la que miras') + (calle ? ', junto a ' + calle : '') + '. ' : 'No estabas mirando a ninguna casa. ') + 'No es el número de la calle, es el que usa este paseo. Si quieres avisar de otra, cancela y mírala de frente.'
  $('paso1').hidden = false; $('paso2').hidden = $('entero').hidden = true; $('nota').hidden = false; vel.set(0, 0); mando.x = mando.y = 0; $('texto').value = ''; if (!tactil) $('texto').focus()
}
const cerrar = () => { $('nota').hidden = true; document.activeElement?.blur?.(); lienzo.focus?.() }
$('senalar').onclick = senalar; $('cancelar').onclick = $('hecho').onclick = cerrar
// el aviso sale desde el correo de cada uno: la pagina no manda ni guarda nada
const CORREO = 'penaflor3d@gmail.com'; $('correo').textContent = CORREO
$('nota').firstElementChild.onsubmit = async e => {
  e.preventDefault(); const t = $('texto').value.trim(); if (!t) { $('texto').focus(); return }
  const num = $('casa').value.trim(), d = apunte.desde, que = num === '71' ? 'iglesia (71)' : num ? 'casa ' + num : apunte.calle || 'sin casa'
  if (import.meta.env.DEV) try { const r = await fetch('/guardar-nota', { method: 'POST', headers: { 'x-penaflor': '1' }, body: JSON.stringify({ fecha: new Date().toISOString(), falla: t, ...apunte, casa: +num || num || null }) }); if (r.ok) { cerrar(); return aviso('Guardado en la carpeta notas') } } catch { /* sigue por correo */ }
  const asunto = 'Peñaflor 3D: ' + que, texto = ['Casa: ' + (num || 'no lo sé'), 'Dónde: ' + (apunte.calle || 'no sale'), '', 'Qué está mal:', t, '', '(Añade aquí las fotos de la fachada, con el clip)', '', 'No borres esta línea, sirve para encontrar el sitio: ' + [d.x, d.y, d.giro, d.incl, d.alturaDron ?? 0].join(' / ')].join('\r\n'), q = encodeURIComponent
  $('abrecorreo').href = `mailto:${CORREO}?subject=${q(asunto)}&body=${q(texto)}`; $('gmail').href = `https://mail.google.com/mail/?view=cm&fs=1&to=${CORREO}&su=${q(asunto)}&body=${q(texto)}`; $('entero').value = `Para: ${CORREO}\nAsunto: ${asunto}\n\n${texto.replaceAll('\r', '')}`
  $('paso1').hidden = true; $('paso2').hidden = false; $('abrecorreo').focus()
}
$('copia').onclick = async () => { const c = $('entero'); try { await navigator.clipboard.writeText(c.value); aviso('Aviso copiado') } catch { c.hidden = false; c.focus(); c.select() } }
$('entrar').onclick = () => { $('inicio').hidden = true; activo = true; $('arriba').hidden = $('modos').hidden = $('tiempo').hidden = false; ponMapa(mapaSi); if (tactil) pal.style.display = 'block'; else captura() }
let antes = 0
// ---- hora y tiempo ----
const reloj = h => String(Math.floor(h) % 24).padStart(2, '0') + ':' + String(Math.round(h % 1 * 60)).padStart(2, '0'); let hora = 16, clima = 'despejado'
const ponTiempo = (h, c, ya) => { hora = h; clima = c; amb.fija(h, c, ya); const x = $('hora'), n = { despejado: 'Despejado', lluvia: 'Lluvia', nieve: 'Nieve' }[c]; x.value = h; x.setAttribute('aria-valuetext', reloj(h)); $('vertiempo').textContent = reloj(h) + ' · ' + n; $('laHora').textContent = reloj(h); for (const b of $('climas').children) b.setAttribute('aria-pressed', String(b.dataset.c === c)) }
const abreTiempo = v => { $('panel').hidden = !v; $('vertiempo').setAttribute('aria-expanded', String(v)); if (v) { document.exitPointerLock?.(); teclas.clear() } else document.activeElement?.blur?.() }
$('vertiempo').onclick = e => { abreTiempo($('panel').hidden); e.currentTarget.blur() }
{ let espera = 0; $('hora').oninput = () => { if (!espera) espera = requestAnimationFrame(() => { espera = 0; ponTiempo(+$('hora').value, clima) }) } }
$('climas').onclick = e => { const b = e.target.closest('button'); if (b) { ponTiempo(hora, b.dataset.c); b.blur() } }
// ---- nombre de la calle, en pequeno, abajo a la derecha ----
const NO = E.nombres, rotulo = Uint8Array.from(atob(NO.d), c => c.charCodeAt(0)); let visto = '', candidato = '', desde = 0
const calleEn = (x, y) => { const i = Math.floor((x - NO.x) / NO.p), j = Math.floor((NO.y - y) / NO.p); return i < 0 || j < 0 || i >= NO.nx || j >= NO.ny ? '' : NO.n[rotulo[j * NO.nx + i] - 1] || '' }
function rotula(t) {                                         // espera un momento para que no baile en los cruces
  const p = PENAS.sitios.find(s => Math.hypot(s[1] - pos.x, s[2] - pos.y) < 8), k = calleEn(pos.x, pos.y) + '|' + (p ? 'Peña ' + p[0] : '')
  if (k !== candidato) { candidato = k; desde = t } if (k === visto || t - desde < 350) return
  visto = k; const [c, q] = k.split('|'), e = $('calle'); e.classList.toggle('v', !!(c || q)); if (!c && !q) return
  e.textContent = c; if (q) { const s = document.createElement('small'); s.textContent = q; e.append(s) }
}
// ---- mapa del pueblo a un lado, con el norte arriba ----
const mapa = $('mapa'), hoja = $('hoja'), flecha = mapa.querySelector('svg'); let mapaSi = true, grande = false, zona = 0; try { mapaSi = localStorage.getItem('mapa') !== 'no' } catch { /* sin memoria: sale puesto */ }
const ZONAS = [[-150, 372, -218, 150], [-160, 240, 60, 512], [-160, 1120, -170, 820]], hazMapa = (n, aum = 1) => { const letra = aum[1] || 0; if (letra) aum = aum[0]; const [x0, x1, y0, y1] = ZONAS[n]      // el pueblo; al bajar los recuestos, la ladera hasta la piscina; y todo, al salir por las carreteras
  const k = [1.36, 1.7, .68][n] * aum, w = Math.round((x1 - x0) * k), h = Math.round((y1 - y0) * k), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w; c.height = h
  g.fillStyle = '#efe6d2'; g.globalAlpha = letra ? 1 : .62; g.beginPath(); g.roundRect(0, 0, w, h, 16); g.fill(); g.globalAlpha = 1
  const traza = r => r.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo']((x - x0) * k, (y1 - y) * k)), llena = (r, col) => { g.beginPath(); traza(r); g.closePath(); g.fillStyle = col; g.fill() }
  g.save(); g.beginPath(); g.roundRect(0, 0, w, h, 16); g.clip()
  if (n) { for (const z of E.bajada.z) for (const p of z) llena(p[0], '#b79a6a'); llena(E.bajada.piscina.recinto, '#8aa36b'); llena(E.bajada.piscina.vaso, '#3fa6c4') }
  for (const c of E.casas) { g.beginPath(); for (const p of c.g) for (const r of p) { traza(r); g.closePath() } g.fillStyle = c.n === 71 ? '#8a3f26' : '#5b5348'; g.fill('evenodd') }
  if (letra) rotulos(g, x0, y1, k, letra)
  g.restore(); return { x0, x1, y0, y1, c }
}, MAPAS = [0, 1, 2].map(n => hazMapa(n)), GRANDES = {}
function rotulos(g, x0, y1, k, tam) {                             // nombres de las calles, tumbados segun va cada una
  const G = {}; for (let j = 0, i = 0, q = 0; q < rotulo.length; q++) { if (rotulo[q]) (G[rotulo[q]] ??= []).push([NO.x + (i + .5) * NO.p, NO.y - (j + .5) * NO.p]); if (++i === NO.nx) { i = 0; j++ } }
  const puestos = []; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'
  for (const [id, P] of Object.entries(G).sort((a, b) => b[1].length - a[1].length)) {
    const t = NO.n[id - 1].replace(/^Calle |^Travesía |^Avenida /, m => m[0] === 'C' ? '' : m.slice(0, 3) + '. '); let mx = 0, my = 0; for (const p of P) { mx += p[0] / P.length; my += p[1] / P.length }
    let a = 0, b = 0, c = 0; for (const p of P) { const u = p[0] - mx, v = p[1] - my; a += u * u; b += v * v; c += u * v } let an = Math.atan2(2 * c, a - b) / 2; if (/^Plaza|^Bajada/.test(t)) an = 0
    const m = P.reduce((q, p) => Math.hypot(p[0] - mx, p[1] - my) < Math.hypot(q[0] - mx, q[1] - my) ? p : q), X = (m[0] - x0) * k, Y = (y1 - m[1]) * k; g.font = `600 ${tam}px system-ui,sans-serif`; const w = g.measureText(t).width
    const pt = []; for (let u = -w / 2; u <= w / 2; u += tam * .8) { const e = Math.abs(an) > 1.5708 ? an : -an; pt.push([X + Math.cos(e) * u, Y + Math.sin(e) * u]) } if (puestos.some(q => pt.some(p => Math.hypot(q[0] - p[0], q[1] - p[1]) < tam * 1.05))) continue; puestos.push(...pt); g.save(); g.translate(X, Y); g.rotate(Math.abs(an) > 1.5708 ? an : -an); g.lineWidth = tam * .3; g.strokeStyle = '#fdf9f0'; g.strokeText(t, 0, 0); g.fillStyle = '#7a2f1b'; g.fillText(t, 0, 0); g.restore()
  }
}
let MA = null, PM = null
const pintaMapa = q => { if (q === PM) return; PM = q; const c = hoja.firstElementChild; c.width = q.c.width; c.height = q.c.height; c.getContext('2d').drawImage(q.c, 0, 0) }
const ponFlecha = () => { if (grande) { const an = hoja.firstElementChild.clientWidth, dp = Math.min(devicePixelRatio, 2.5), ca = zona + '|' + an; if (an) MA = GRANDES[ca] ??= hazMapa(zona, [an * dp / (ZONAS[zona][1] - ZONAS[zona][0]) / [1.36, 1.7, .68][zona], 11.5 * dp]) } const lejos = pos.x > (MA === MAPAS[2] ? 345 : 365) || pos.y > (MA === MAPAS[2] ? 490 : 508), q = MAPAS[lejos ? 2 : pos.y > (MA === MAPAS[1] ? 118 : 138) ? 1 : 0]; pintaMapa(grande ? MA : MA = q)
  const r = hoja.firstElementChild; flecha.style.transform = `translate(${(pos.x - MA.x0) / (MA.x1 - MA.x0) * r.clientWidth}px,${(MA.y1 - pos.y) / (MA.y1 - MA.y0) * r.clientHeight}px) rotate(${-giro}rad)` }
const ponMapa = v => { if (grande) ponGrande(false); mapaSi = v; mapa.hidden = !v; $('vermapa').setAttribute('aria-pressed', String(v)); if (v) ponFlecha(); try { localStorage.setItem('mapa', v ? 'si' : 'no') } catch { /* sin memoria */ } }
// ---- mapa grande: se toca, se elige un sitio y vuelve a su tamano ----
const ajustaMapa = () => {
  const c = hoja.firstElementChild; if (!grande) { mapa.style.width = c.style.width = hoja.style.maxHeight = ''; return }
  const z = ZONAS[zona], p = (z[1] - z[0]) / (z[3] - z[2]), W = innerWidth - 24, A = innerHeight - 130, cabe = Math.min(W, A * p, 1150), an = Math.round(tactil ? Math.max(cabe, 880) : cabe)      // en el movil se ve ampliado y se desliza con el dedo
  mapa.style.width = Math.min(W, an) + 'px'; c.style.width = an + 'px'; c.style.aspectRatio = p; hoja.style.maxHeight = A + 'px'; ponFlecha()
  hoja.scrollLeft = (pos.x - z[0]) / (z[1] - z[0]) * an - hoja.clientWidth / 2; hoja.scrollTop = (z[3] - pos.y) / (z[3] - z[2]) * an / p - hoja.clientHeight / 2
}
const ponGrande = v => { grande = v; mapa.classList.toggle('grande', v); $('velo').hidden = $('barramapa').hidden = !v; mapa.setAttribute('aria-expanded', String(v)); teclas.clear(); vel.set(0, 0); if (v) { document.exitPointerLock?.(); if (!$('panel').hidden) abreTiempo(false); zona = pos.x > 365 || pos.y > 508 ? 2 : pos.y > 138 ? 1 : 0; ponZona(zona) } else { MA = null; hoja.firstElementChild.style.aspectRatio = ''; ajustaMapa(); ponFlecha() } }
const ponZona = z => { zona = z; $('otrazona').textContent = z ? 'Ver solo el pueblo' : 'Ver los alrededores'; ajustaMapa() }
function llevame(x, y, lejos = 45, salto = .6) {                                     // al sitio mas cercano por donde se pueda andar
  const libre = (a, b) => { if (!dentro(a, b)) return false; for (const [ax, ay, ux, uy, l] of cercaDe(a, b)) { const t = Math.max(0, Math.min(1, ((a - ax) * ux + (b - ay) * uy) / l)); if (Math.hypot(a - ax - ux * t, b - ay - uy * t) < RAD + .25) return false } return Math.hypot(a - CX, b - CY) > .9 }
  for (let r = 0; r < lejos; r += salto) { const n = Math.max(1, Math.round(r * 6.2832 / (salto * 1.5))); for (let i = 0; i < n; i++) { const a = x + r * Math.cos(i / n * 6.2832), b = y + r * Math.sin(i / n * 6.2832); if (libre(a, b)) { pos.set(a, b); vel.set(0, 0); inclina = 0; incl = .05; return true } } } return false
}
mapa.addEventListener('click', e => { if (!activo || e.target.closest('#barramapa')) return; if (!grande) return ponGrande(true); const r = hoja.firstElementChild.getBoundingClientRect(), z = ZONAS[zona], x = z[0] + (e.clientX - r.left) / r.width * (z[1] - z[0]), y = z[3] - (e.clientY - r.top) / r.height * (z[3] - z[2]); if (modo === 3) { dron.x = Math.max(LIMITE.x0, Math.min(LIMITE.x1, x)); dron.y = Math.max(LIMITE.y0, Math.min(LIMITE.y1, y)); dron.z = Math.max(dron.z, minimo(dron.x, dron.y, H)); pos.set(dron.x, dron.y); ponGrande(false) } else if (llevame(x, y)) ponGrande(false); else aviso('Ahí no se puede llegar andando. Prueba más cerca de una calle') })
mapa.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !grande && activo) { e.preventDefault(); ponGrande(true) } })
$('velo').onclick = $('cierramapa').onclick = () => ponGrande(false); $('otrazona').onclick = () => ponZona(zona ? 0 : 2); addEventListener('resize', ajustaMapa)
$('vermapa').onclick = e => { ponMapa(!mapaSi); e.currentTarget.blur() }
$('penas').textContent = PENAS.nombres.join(' · ')
function bucle(t, mudo) {
  if (carrera) { antes = t; return carrera.paso(t, mudo === true) }      // CARRERAS
  const dt = Math.max(.001, Math.min(.05, (t - antes) / 1000)); antes = t
  if (activo && $('nota').hidden && !grande) {
    rotula(t); if (mapaSi) ponFlecha()
    const k = (a, b) => (teclas.has(a) || teclas.has(b) ? 1 : 0); let f = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') + mando.y, l = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + mando.x; const d = Math.hypot(f, l)
    if (d > 1) { f /= d; l /= d }
    if (modo === 3) {
      const s = Math.sin(giro), c = Math.cos(giro), v = Math.min(18, 5 + Math.max(0, dron.z - H(pos.x, pos.y)) * .2) * (k('ShiftLeft', 'ShiftRight') ? 1.7 : 1), M = MODOS[3], qx = (-s * f + c * l) * v - vel.x, qy = (c * f + s * l) * v - vel.y, q = Math.hypot(qx, qy), paso = (d > .05 ? M.acel : M.freno) * dt, r = q > paso ? paso / q : 1; vel.x += qx * r; vel.y += qy * r
      let w = Math.max(-1, Math.min(1, k('Space', 'KeyE') - k('KeyQ', 'KeyC') + mando.z)); if (w) dron.meta = null; else if (dron.meta !== null) { const e = dron.meta - dron.z; if (e < .15) dron.meta = null; else w = Math.min(1, e / 5 + .06) }
      dron.vz += (w * (w < 0 ? 6 : 8) - dron.vz) * Math.min(1, dt * (w ? 4 : 9)); if (Math.abs(dron.vz) < .01) dron.vz = 0; const x = dron.x, y = dron.y; vuela(dron, vel.x * dt, vel.y * dt, dron.vz * dt, H); vel.set((dron.x - x) / dt, (dron.y - y) / dt); pos.set(dron.x, dron.y); inclina += (-(vel.x * c + vel.y * s) / 18 * .07 - inclina) * Math.min(1, dt * 4)
    } else {
    // en bici las flechas de los lados giran el manillar; con el raton tambien se gira
    if (modo === 2) { const tecla = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), va = vel.length(), rap = dt * (tecla * manilla < 0 ? 10 : tecla ? 3.2 : 6); manilla += Math.max(-rap, Math.min(rap, tecla - manilla)); const w = -manilla * Math.min(.9 + va * .22, 1.75 - va * .07) * dt; giro += w; vel.rotateAround(CERO, w); f = Math.max(-1, Math.min(1, k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') + mando.y)); l = mando.x } else manilla = 0
    const M = MODOS[modo === 0 && k('ShiftLeft', 'ShiftRight') ? 1 : modo], s = Math.sin(giro), c = Math.cos(giro); if (modo === 2) { l *= .35; if (f < 0) f *= .25 }
    const qx = (-s * f + c * l) * M.v - vel.x, qy = (c * f + s * l) * M.v - vel.y, q = Math.hypot(qx, qy), paso = (d > .05 ? M.acel : M.freno) * dt, r = q > paso ? paso / q : 1
    vel.x += qx * r; vel.y += qy * r
    if (Math.hypot(vel.x, vel.y) > .02) { const x = pos.x, y = pos.y; mover(vel.x * dt, vel.y * dt); vel.set((pos.x - x) / dt, (pos.y - y) / dt) }   // al chocar se pierde velocidad
    const va = vel.length(), meta = modo === 2 ? 1.55 : 1.62; alto += (meta - alto) * Math.min(1, dt * (alto > 2.5 ? 3 : 6))
    if (modo === 2) { const lado = (vel.x * c + vel.y * s) / 8.3; manillar.rotation.y = -manilla * .22; inclina += (-lado * .12 - manilla * va / 8.3 * .11 - inclina) * Math.min(1, dt * 5); manillar.position.y = .15 + Math.sin(t * .021) * .0015 * va / 8 } else inclina += -inclina * Math.min(1, dt * 8)
    }
  }
  amb.paso(dt)
  if (mudo !== true) pinta()
}
// >>> CARRERAS: enganche del coche teledirigido (src/carreras). Para quitarlo, borra este bloque y la linea marcada de bucle()
let carrera = null; { const b = document.createElement('button'); b.id = 'coche'; b.textContent = 'Coche'; b.style.marginTop = '8px'; $('tiempo').append(b)
  b.onclick = async () => { if (carrera || !activo) return; b.disabled = true; b.textContent = 'Preparando…'; await new Promise(r => setTimeout(r, 40)); const { abre } = await import('./carreras/juego.js'); abreTiempo(false); document.exitPointerLock?.(); teclas.clear(); vel.set(0, 0); mando.x = mando.y = mando.z = 0
    const g = [pos.x, pos.y, giro, incl, alto, inclina, modo, cam.near, manillar.visible]; activo = false; modo = 0; cam.near = .1; manillar.visible = false
    carrera = abre({ R, reto: location.hash.startsWith('#reto=') && !b.dataset.leido ? location.hash : '', sitio: [pos.x, pos.y], S, cam, MU, H, dentro, cercaDe, postes: [[CX, CY, .22]], activo: q => q === (clima === 'nieve' ? 'nevado' : clima === 'lluvia' ? 'mojado' : ''), hora: () => hora, tiempo: d => amb.paso(d), dibuja: (x, y) => { pos.set(x, y); pinta(true) },
      alSalir: () => { carrera = null; if (window.__p) __p.carrera = null; pos.set(g[0], g[1]); [, , giro, incl, alto, inclina, modo] = g; cam.near = g[7]; manillar.visible = g[8]; talla(); activo = true; pinta() } }); b.dataset.leido = 1; b.disabled = false; b.textContent = 'Coche'; if (window.__p) __p.carrera = carrera }
  if (location.hash.startsWith('#reto=')) $('entrar').addEventListener('click', () => setTimeout(() => b.click(), 300)) }
// <<< CARRERAS
preparar(Math.min(8, R.capabilities.getMaxAnisotropy())).then(m => {
  S.add(MU = mundo(E, m, H)); amb.monta(MU, m, E, H); R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = true; vista(); R.render(S, cam); pinta()
  if (import.meta.env.DEV || location.hash === '#prueba') window.__p = { S, ver: (x, y, g, i = 0) => { pos.set(x, y); giro = g; incl = i; pinta() }, aire: (x, y, z, a, b) => { cam.position.set(x, z, -y); cielo.position.copy(cam.position); cam.rotation.set(b, a, 0); amb.antes(cam); R.render(S, cam) }, tiempo: (h, c, s = 0) => { ponTiempo(h, c, true); if (s) amb.paso(s) }, H, modo: ponModo, simula: (n, seg) => { ponModo(n); vel.set(0, 0); teclas.add('KeyW'); activo = true; const a = pos.clone(); let t = antes; for (let i = 0; i < seg * 60; i++) bucle(t += 1000 / 60, true); teclas.clear(); return +(pos.distanceTo(a)).toFixed(2) }, info: () => ({ ...R.info.render }), mover: (x, y) => { mover(x, y); return [pos.x, pos.y] }, parar: () => R.setAnimationLoop(null), llevame, dentro, pos, calleEn, dron, minimo: (x, y) => minimo(x, y, H), teclas, pinta, gira: (g, i) => { giro = g; incl = i }, pasos: (n, seg) => { let t = antes; for (let i = 0; i < seg * 60; i++) { bucle(t += 1000 / 60, true); if (n) n() } } }
  $('entrar').disabled = false; $('entrar').textContent = 'Entrar'; R.setAnimationLoop(bucle)
}).catch(e => { console.error(e); $('entrar').textContent = 'No se ha podido cargar' })
