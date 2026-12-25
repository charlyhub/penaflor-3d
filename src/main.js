import * as T from 'three'
import paquete from '../datos/escena.txt?raw'
import { preparar } from './materiales.js'
import { mundo } from './mundo.js'
const bytes = t => Uint8Array.from(atob(t), c => c.charCodeAt(0))
const E = await new Response(new Blob([bytes(paquete)]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
const REL = new Int16Array(bytes(E.relieve.d).buffer), RN = E.relieve.n
const H = (x, y) => { let u = (x - E.relieve.x) / 5, v = (E.relieve.y - y) / 5; const i = Math.max(0, Math.min(RN - 2, Math.floor(u))), j = Math.max(0, Math.min(RN - 2, Math.floor(v))); u = Math.max(0, Math.min(1, u - i)); v = Math.max(0, Math.min(1, v - j)); const k = j * RN + i; return ((REL[k] * (1 - u) + REL[k + 1] * u) * (1 - v) + (REL[k + RN] * (1 - u) + REL[k + RN + 1] * u) * v) / 100 }
const $ = i => document.getElementById(i), tactil = matchMedia('(pointer:coarse)').matches
document.body.classList.toggle('tactil', tactil)
const aviso = (t, ms = 3500) => { $('aviso').textContent = t; $('aviso').style.display = 'block'; clearTimeout(aviso.t); aviso.t = setTimeout(() => $('aviso').style.display = 'none', ms) }
let R; try { R = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }) } catch { $('entrar').textContent = 'Este navegador no puede mostrar 3D'; throw new Error('Sin WebGL') }
R.setPixelRatio(Math.min(devicePixelRatio, tactil ? 1.5 : 2)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = .95; document.body.prepend(R.domElement)
const S = new T.Scene(), cam = new T.PerspectiveCamera(68, 1, .1, 2600); cam.rotation.order = 'YXZ'; S.fog = new T.Fog('#c9d5dc', 180, 1500)
const sol = new T.DirectionalLight('#fff5e6', 3.5), dir = new T.Vector3(-.42, .8, .55).normalize(); sol.position.copy(dir).multiplyScalar(420).add(new T.Vector3(80, 0, 35)); sol.target.position.set(80, 0, 35)
sol.castShadow = true; sol.shadow.mapSize.set(tactil ? 2048 : 4096, tactil ? 2048 : 4096); Object.assign(sol.shadow.camera, { left: -245, right: 245, top: 215, bottom: -215, near: 60, far: 800 }); sol.shadow.bias = -.0005; sol.shadow.normalBias = .12
S.add(sol, sol.target, new T.HemisphereLight('#e3e8ee', '#c0b096', 2.1))
S.add(new T.Mesh(new T.SphereGeometry(2300, 32, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 d;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float b(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
  void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(vec3(.79,.85,.89),vec3(.25,.46,.76),pow(y,.55));vec2 p=v.xz/(y+.16);float k=smoothstep(.46,.78,b(p*1.35+3.))*smoothstep(.02,.2,y);c=mix(c,vec3(.96,.965,.97)-.12*b(p*3.),k*.85);gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  }` })))
// ---- andar: el choque se calcula con el borde de la calle ----
const pos = new T.Vector2(-33.5, -1.2); let giro = -1.08, incl = .1, activo = false
const teclas = new Set(), mando = { x: 0, y: 0 }, RAD = .34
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
const casaEn = (x, y) => { let mejor = [null, 1.2]; for (const c of E.casas) for (const p of c.g) { const r = p[0]; let d = false, m = 1e9; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ax, ay] = r[j], [bx, by] = r[i]; if (ay > y !== by > y && x < ax + (bx - ax) * (y - ay) / (by - ay)) d = !d; const l = (bx - ax) ** 2 + (by - ay) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l)); m = Math.min(m, Math.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t)) } if (d) m = 0; if (m < mejor[1]) mejor = [c.n, m] } return mejor[0] }
const vista = () => { cam.position.set(pos.x, 1.62 + H(pos.x, pos.y), -pos.y); cam.rotation.set(incl, giro, 0) }
const pinta = () => { vista(); R.render(S, cam) }
const talla = () => { R.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.fov = innerWidth < innerHeight ? 78 : 68; cam.updateProjectionMatrix() }; addEventListener('resize', talla); talla()
const mira = (dx, dy, k) => { giro -= dx * k; incl = Math.max(-1.3, Math.min(1.3, incl - dy * k)) }
const lienzo = R.domElement; let arrastre = null
const captura = () => { try { const p = lienzo.requestPointerLock?.(); p?.catch?.(() => {}) } catch { /* sin captura: se mira arrastrando */ } }
addEventListener('keydown', e => { if (!$('nota').hidden) { if (e.key === 'Escape') cerrar(); return } if (e.code.startsWith('Arrow')) e.preventDefault(); teclas.add(e.code); if (e.code === 'KeyN' && activo) { e.preventDefault(); senalar() } })
addEventListener('keyup', e => teclas.delete(e.code)); addEventListener('blur', () => teclas.clear())
lienzo.addEventListener('pointerdown', e => { if (!activo) return; if (e.pointerType === 'mouse') captura(); arrastre = { id: e.pointerId, x: e.clientX, y: e.clientY } })
addEventListener('pointermove', e => { if (document.pointerLockElement === lienzo) return mira(e.movementX, e.movementY, .0021); if (arrastre?.id === e.pointerId) { mira(e.clientX - arrastre.x, e.clientY - arrastre.y, .005); arrastre.x = e.clientX; arrastre.y = e.clientY } })
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (arrastre?.id === e.pointerId) arrastre = null })
const pal = $('palanca'), bola = pal.firstElementChild; let pid = null
const mueve = e => { const r = pal.getBoundingClientRect(); let x = (e.clientX - r.left - 60) / 48, y = (e.clientY - r.top - 60) / 48; const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d } mando.x = x; mando.y = -y; bola.style.transform = `translate(${x * 38}px,${y * 38}px)` }
pal.addEventListener('pointerdown', e => { pid = e.pointerId; pal.setPointerCapture(pid); mueve(e) }); pal.addEventListener('pointermove', e => { if (e.pointerId === pid) mueve(e) })
for (const t of ['pointerup', 'pointercancel']) pal.addEventListener(t, () => { pid = null; mando.x = mando.y = 0; bola.style.transform = '' })
// ---- señalar ----
let apunte = null; const rayo = new T.Raycaster()
function senalar() {
  document.exitPointerLock?.(); teclas.clear(); pinta(); const img = lienzo.toDataURL('image/jpeg', .82); rayo.setFromCamera(new T.Vector2(), cam); const q = rayo.intersectObjects(S.children, true).find(o => o.distance < 400), p = q ? [q.point.x, -q.point.z, q.point.y].map(v => +v.toFixed(2)) : null, casa = p ? casaEn(p[0], p[1]) : null
  apunte = { casa, punto: p, desde: { x: +pos.x.toFixed(2), y: +pos.y.toFixed(2), giro: +giro.toFixed(3), incl: +incl.toFixed(3) }, captura: img }
  $('donde').textContent = casa ? (casa === 71 ? 'Iglesia (71)' : 'Casa ' + casa) : 'Este sitio'; $('nota').hidden = false; $('texto').value = ''; $('texto').focus()
}
const cerrar = () => { $('nota').hidden = true; lienzo.focus?.() }
$('senalar').onclick = senalar; $('cancelar').onclick = cerrar
const baja = (n, u) => { const a = document.createElement('a'); a.href = u; a.download = n; a.click() }
$('nota').firstElementChild.onsubmit = async e => {
  e.preventDefault(); const t = $('texto').value.trim(); if (!t) { $('texto').focus(); return } const n = { fecha: new Date().toISOString(), falla: t, ...apunte }; cerrar()
  if (import.meta.env.DEV) try { const r = await fetch('/guardar-nota', { method: 'POST', headers: { 'x-penaflor': '1' }, body: JSON.stringify(n) }); if (r.ok) return aviso('Guardado en la carpeta notas') } catch { /* se descarga */ }
  const f = 'nota-' + n.fecha.replace(/[:.]/g, '-'), { captura: im, ...r } = n; baja(f + '.json', URL.createObjectURL(new Blob([JSON.stringify(r, null, 1)], { type: 'application/json' }))); setTimeout(() => baja(f + '.jpg', im), 400); aviso('Nota descargada. Guarda los dos archivos en la carpeta notas')
}
$('entrar').onclick = () => { $('inicio').hidden = true; activo = true; $('senalar').hidden = false; if (tactil) pal.style.display = 'block'; else captura() }
let antes = 0
function bucle(t) {
  const dt = Math.min(.05, (t - antes) / 1000); antes = t
  if (activo && $('nota').hidden) {
    const k = (a, b) => (teclas.has(a) || teclas.has(b) ? 1 : 0); let f = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') + mando.y, l = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + mando.x; const d = Math.hypot(f, l)
    if (d > .05) { if (d > 1) { f /= d; l /= d } const v = (k('ShiftLeft', 'ShiftRight') ? 4.6 : 2.3) * dt, s = Math.sin(giro), c = Math.cos(giro); mover((-s * f + c * l) * v, (c * f + s * l) * v) }
  }
  pinta()
}
preparar(Math.min(8, R.capabilities.getMaxAnisotropy())).then(m => {
  S.add(mundo(E, m, H)); R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = true; pinta()
  if (import.meta.env.DEV || location.hash === '#prueba') window.__p = { ver: (x, y, g, i = 0) => { pos.set(x, y); giro = g; incl = i; pinta() }, aire: (x, y, z, a, b) => { cam.position.set(x, z, -y); cam.rotation.set(b, a, 0); R.render(S, cam) }, H, info: () => ({ ...R.info.render }), mover: (x, y) => { mover(x, y); return [pos.x, pos.y] }, parar: () => R.setAnimationLoop(null), dentro, pos }
  $('entrar').disabled = false; $('entrar').textContent = 'Entrar'; R.setAnimationLoop(bucle)
}).catch(e => { console.error(e); $('entrar').textContent = 'No se ha podido cargar' })
