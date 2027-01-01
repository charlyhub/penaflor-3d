import { pintaMural } from './mural.js'
import * as T from 'three'
import { paisaje, follaje } from './paisaje.js'
import { senales } from './senales.js'
import CHIM from '../datos/chimeneas.json'
import ELEC from '../datos/electricos.json'
import { escala } from './materiales.js'
// Todo se junta por material: pocas piezas, movimiento fluido.
const CELDAS = { liso: 84, metal: 84, madera: 110, lejos: 700, campo: 170, valle: 330 }   // tamano de los trozos en que se reparte cada material
let lotes = {}, luces = [], cosas = [], cual = 0; const col = new T.Color()
const V = (x, y, z) => new T.Vector3(x, z, -y)            // x este, y norte, z arriba
function tri(mat, p, n, uv, c = '#ffffff', luz = n) {
  if (mat.includes('|')) { const [m, k] = mat.split('|'); mat = m; if (c === '#ffffff') c = k }
  const ce = CELDAS[mat] || 140, cl = mat + '|' + Math.floor(p[0].x / ce) + '|' + Math.floor(p[0].z / ce)
  const l = lotes[cl] ??= { p: [], n: [], u: [], c: [] }, e = escala(mat)
  const ab = p[1].clone().sub(p[0]), ac = p[2].clone().sub(p[0]); let o = [0, 1, 2]
  if (ab.cross(ac).dot(n) < 0) o = [0, 2, 1]
  Array.isArray(c) ? col.setRGB(c[0], c[1], c[2]) : col.set(c)
  for (const i of o) { l.p.push(p[i].x, p[i].y, p[i].z); l.n.push(luz.x, luz.y, luz.z); l.u.push(uv[i][0] / e[0], uv[i][1] / e[1]); l.c.push(col.r, col.g, col.b) }
  if (cual) { const n = l.p.length / 3, s = l.s ??= [], u = s.at(-1); if (u && u[0] === cual && u[2] === n - 3) u[2] = n; else s.push([cual, n - 3, n]) }
}
// lo que un vehiculo puede llevarse por delante: se apunta que trozos son suyos (src/carreras/cosas.js)
function cosa(tipo, f, pata = 0) { if (cual) return f(); cosas.push({ tipo, pata, luces: [luces.length, 0] }); cual = cosas.length; f(); cosas[cual - 1].luces[1] = luces.length; cual = 0 }
function cuad(mat, p, n, uv, c, luz) { tri(mat, [p[0], p[1], p[2]], n, [uv[0], uv[1], uv[2]], c, luz); tri(mat, [p[0], p[2], p[3]], n, [uv[0], uv[2], uv[3]], c, luz) }
const area2 = r => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1] }, 0)
function relleno(anillos, f) {
  const v = anillos.map((r, i) => { const w = r.map(p => new T.Vector2(p[0], p[1])); return (area2(r) > 0) === (i === 0) ? w : w.reverse() })
  const todo = v.flat(); for (const t of T.ShapeUtils.triangulateShape(v[0], v.slice(1))) f(t.map(i => [todo[i].x, todo[i].y]))
}
// Marco de referencia de una pared: u a lo largo, z arriba, d hacia fuera
function marco(a, b, n) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]
  return { L, P: (u, z, d = 0) => V(a[0] + t[0] * u + n[0] * d, a[1] + t[1] * u + n[1] * d, z), N: V(n[0], n[1], 0), U: V(t[0], t[1], 0), n, t, a }
}
function caja(m, mat, u0, u1, z0, z1, d0, d1, c) {
  const P = m.P, up = new T.Vector3(0, 1, 0)
  cuad(mat, [P(u0, z0, d1), P(u1, z0, d1), P(u1, z1, d1), P(u0, z1, d1)], m.N, [[u0, z0], [u1, z0], [u1, z1], [u0, z1]], c)
  for (const [u, s] of [[u0, -1], [u1, 1]]) cuad(mat, [P(u, z0, d0), P(u, z0, d1), P(u, z1, d1), P(u, z1, d0)], m.U.clone().multiplyScalar(s), [[d0, z0], [d1, z0], [d1, z1], [d0, z1]], c)
  for (const [z, s] of [[z0, -1], [z1, 1]]) cuad(mat, [P(u0, z, d0), P(u1, z, d0), P(u1, z, d1), P(u0, z, d1)], up.clone().multiplyScalar(s), [[u0, d0], [u1, d0], [u1, d1], [u0, d1]], c)
}
function bloque(m, mat, u0, u1, z0, z1, d0, d1, c) {          // caja suelta: se ve por los dos lados
  const L = m.L, r = marco([m.a[0] + m.t[0] * L, m.a[1] + m.t[1] * L], m.a, [-m.n[0], -m.n[1]]); if (m.dz) { const q = r.P; r.P = (u, z, d) => q(u, z + m.dz, d) } caja(m, mat, u0, u1, z0, z1, d0, d1, c)
  const a = L - u1, b = L - u0; cuad(mat, [r.P(a, z0, -d0), r.P(b, z0, -d0), r.P(b, z1, -d0), r.P(a, z1, -d0)], r.N, [[a, z0], [b, z0], [b, z1], [a, z1]], c)      // y la cara de atras; los costados y la tapa ya estan: puestos dos veces, parpadean
}
function barra(mat, p, q, r, c, lados = 6) {
  const d = q.clone().sub(p).normalize(), a = Math.abs(d.y) > .9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0), x = a.cross(d).normalize(), y = d.clone().cross(x), L = p.distanceTo(q)
  const o = i => { const t = i / lados * Math.PI * 2; return x.clone().multiplyScalar(Math.cos(t)).addScaledVector(y, Math.sin(t)) }
  if (r >= .05) for (const [e, s] of [[p, -1], [q, 1]]) for (let i = 1; i + 1 < lados; i++) tri(mat, [0, i, i + 1].map(k => e.clone().addScaledVector(o(k), r)), d.clone().multiplyScalar(s), [0, i, i + 1].map(k => [Math.cos(k / lados * 6.2832) * r, Math.sin(k / lados * 6.2832) * r]), c)      // tapas
  const w = r > .12 ? 6.2832 * r / lados : .1              // en piezas gordas la textura va a su tamano, sin estirarse
  for (let i = 0; i < lados; i++) { const A = o(i), B = o(i + 1), n = A.clone().add(B).normalize(); cuad(mat, [p.clone().addScaledVector(A, r), p.clone().addScaledVector(B, r), q.clone().addScaledVector(B, r), q.clone().addScaledVector(A, r)], n, [[i * w, 0], [i * w + w, 0], [i * w + w, L], [i * w, L]], c) }
}
const HIERRO = '#23211f'
const alumbra = (p, n) => luces.push([p.x, p.y, p.z, n ? Math.atan2(n.z, n.x) : 99])      // donde alumbra un farol y hacia donde
function reja(m, u0, u1, z0, z1, d, paso = .12) { const n = Math.max(2, Math.round((u1 - u0) / paso)); for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n; barra('metal', m.P(u, z0, d), m.P(u, z1, d), .008, HIERRO, 4) } for (const z of [z0 + .03, (z0 + z1) / 2, z1 - .03]) barra('metal', m.P(u0, z, d), m.P(u1, z, d), .011, HIERRO, 4) }
function contorno(h) {                                      // contorno del hueco, con arco si lo tiene
  const [tipo, u0, u1, z0, z1, o = {}] = h, w = u1 - u0
  const alto = tipo === 'arco' ? w / 2 : o.rebajado ? .12 : 0; if (!alto) return [[u0, z0], [u1, z0], [u1, z1], [u0, z1]]
  const p = [[u0, z0], [u1, z0]], n = tipo === 'arco' ? 14 : 8
  for (let i = 0; i <= n; i++) { const t = Math.PI * i / n; p.push([(u0 + u1) / 2 + Math.cos(t) * w / 2, z1 - alto + Math.sin(t) * alto]) }
  return p
}
function mural(g, f) {                                      // pintado sobre la pared, a ras
  const m = marco(f.a, f.b, f.n), [u0, u1, z0, z1] = f.mural, tx = new T.CanvasTexture(pintaMural()); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8; const w = new T.Mesh(new T.PlaneGeometry(u1 - u0, z1 - z0), new T.MeshStandardMaterial({ map: tx, roughness: .95, alphaTest: .5 })); w.position.copy(m.P((u0 + u1) / 2, (z0 + z1) / 2 + (f.h || 0), .008)); w.rotation.y = Math.atan2(m.N.x, m.N.z); w.receiveShadow = true; g.add(w)
}
function pared(f) {
  const m = marco(f.a, f.b, f.n), P0 = m.P, B = f.hm ?? -.3; if (f.h) m.P = (u, z, d) => P0(u, z + f.h, d); const P = m.P, H = f.huecos || [], F = .2, mat = f.mat
  const plano = (mt, anillos, d, c, cm) => relleno(anillos, t => tri(mt, t.map(q => P(q[0], q[1], d)), m.N, t, c))
  const muro = f.t.slice().reverse().map(([t, z]) => [t * m.L, z])
  let cont = [[0, B], [m.L, B], ...muro]
  if (f.abierto) { const [u0, u1, z0, z1] = f.abierto; cont = u0 <= 0 ? [...cont, [0, z1], [u1, z1], [u1, z0], [0, z0]] : [[0, -.3], [m.L, -.3], [m.L, z0], [u0, z0], [u0, z1], [m.L, z1], ...muro]; const q = u0 <= 0 ? u1 : u0; caja(m, mat, q - (u0 <= 0 ? 0 : .02), q + (u0 <= 0 ? .02 : 0), z0, z1, -1.6, 0); for (const z of [3.5, 4.35]) barra('metal', P(Math.max(0, u0), z, -.02), P(Math.min(m.L, u1), z, -.02), .016, HIERRO); for (let u = Math.max(0, u0); u < Math.min(m.L, u1); u += .13) barra('metal', P(u, 3.4, -.02), P(u, 4.35, -.02), .009, HIERRO, 4) }
  plano(mat, [cont, ...H.map(contorno)], 0)
  const banda = (z0, z1, mt, d) => {                        // faja que respeta los huecos
    const h = H.filter(q => q[3] < z1 && q[4] > z0).map(([, a, b, c, e, o = {}]) => { const g = o.m || 0; return [a - g, b + g, c < .5 ? -9 : c - (g ? .17 : .07), e + g] })
    const cu = [...new Set([0, m.L, ...h.flatMap(q => [q[0], q[1]])].map(u => Math.max(0, Math.min(m.L, u))))].sort((a, b) => a - b), tr = []
    for (let i = 0; i + 1 < cu.length; i++) {               // tramo a tramo: lo que queda libre de arriba abajo
      if (cu[i + 1] - cu[i] < .02) continue; const c = (cu[i] + cu[i + 1]) / 2; let z = z0; const s = []
      for (const q of h.filter(q => q[0] < c && q[1] > c).sort((a, b) => a[2] - b[2])) { if (q[2] > z + .05) s.push([z, Math.min(q[2], z1)]); z = Math.max(z, q[3]) }
      if (z1 > z + .05) s.push([z, z1]); const u = tr.at(-1), k = JSON.stringify(s); if (u && u.k === k) u.b = cu[i + 1]; else tr.push({ a: cu[i], b: cu[i + 1], s, k })
    }
    for (const q of tr) for (const [a, b] of q.s) caja(m, mt, q.a, q.b, a, b, 0, d)
  }
  if (f.zocalo) banda(B, f.zocalo[0], f.zocalo[1], .035)
  if (f.banda) { banda(f.banda[0], f.banda[1], f.banda[2], .02); const g = H[0]; caja(m, f.banda[2], g[1], g[2], g[4], f.banda[1], 0, .02) }
  for (const q of [f.franja, ...(f.franjas || [])]) if (q) banda(...q, .02)
  if (f.esquina_a) caja(m, f.esquina_a[1], 0, f.esquina_a[0], B, f.t[0][1], 0, .03)
  if (f.esquina_b) caja(m, f.esquina_b[1], m.L - f.esquina_b[0], m.L, B, f.t.at(-1)[1], 0, .03)
  for (const z of f.lineas || []) { let q = [[0, m.L]]; for (const [, a, b, c, e, o = {}] of H) if (c < z && e > z) q = q.flatMap(([x, y]) => [[x, a - (o.m || 0)], [b + (o.m || 0), y]].filter(r => r[1] - r[0] > .02 && (r[0] >= x && r[1] <= y))).concat(q.filter(([x, y]) => b <= x || a >= y)); for (const [x, y] of q) caja(m, 'liso', x, y, z - .01, z + .01, 0, .004, '#cbbfae') }
  if (f.esquinas) for (let z = 0, i = 0; z < f.t[0][1] - .3; z += .42, i++) { const l = i % 2 ? .75 : .45; caja(m, f.esquinas, 0, l, z, z + .4, 0, .025); caja(m, f.esquinas, m.L - l, m.L, z, z + .4, 0, .025) }
  for (const [, u0, u1, z0, z1, d, mt] of f.piezas || []) caja(m, mt, u0, u1, z0, z1, 0, d, mt === 'madera' ? '#6b5a48' : '#ffffff')
  if (f.canalon) { const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]), h = u => f.t[0][1] + (f.t.at(-1)[1] - f.t[0][1]) * u / L; caja(m, 'liso', 0, L, h(0) - .13, h(0) - .01, .0, .13, f.canalon); barra('metal', P(0, h(0) - .02, .13), P(L, h(L) - .02, .13), .018, f.canalon, 6) }
  for (const [u, c] of f.bajantes || []) { const h = Math.min(f.t[0][1], f.t.at(-1)[1]); barra('metal', P(u, 0, .07), P(u, h - .05, .07), .045, c, 8) }
  for (const [ih, h] of H.entries()) {
    const [tipo, u0, u1, z0, z1, o = {}] = h, w = u1 - u0, c = contorno(h), R = o.hondo || (mat.startsWith('piedra') || o.mm === 'sillar' ? .27 : F)
    for (let i = 0; i < c.length; i++) {                    // grosor del muro en el hueco
      const a = c[i], b = c[(i + 1) % c.length], du = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(du, dz); if (l < .001) continue
      const n = m.U.clone().multiplyScalar(-dz / l).add(new T.Vector3(0, du / l, 0))
      cuad(o.mm || (o.m ? 'revoco_blanco' : mat === 'ladrillo_oscuro' ? 'ladrillo_oscuro' : mat), [P(a[0], a[1], 0), P(b[0], b[1], 0), P(b[0], b[1], -R), P(a[0], a[1], -R)], n, [[0, 0], [l, 0], [l, R], [0, R]])
    }
    if (o.m) {                                              // recercado
      const g = o.m, mm = o.mm || 'revoco_blanco', abajo = z0 > .6, D = .036 + (ih % 9) * .004
      if (tipo === 'arco') { const k = 9; for (let i = 0; i < k; i++) { const q = []; for (const [r, t] of [[w / 2, i], [w / 2, i + 1], [w / 2 + g, i + 1], [w / 2 + g, i]]) q.push([(u0 + u1) / 2 + Math.cos(Math.PI * t / k) * r, z1 - w / 2 + Math.sin(Math.PI * t / k) * r]); plano(mm, [q], D, i % 2 ? '#fff7ea' : '#ece2d0') } for (const [x, y] of [[u0 - g, u0], [u1, u1 + g]]) caja(m, mm, x, y, f.h ? B : 0, z1 - w / 2, 0, D) } else {
        const sub = o.rebajado ? .12 : 0; caja(m, mm, u0 - g, u0, abajo ? z0 : 0, z1 - sub, 0, D); caja(m, mm, u1, u1 + g, abajo ? z0 : 0, z1 - sub, 0, D)
        if (sub) relleno([[[u1 + g, z1 - sub], [u1 + g, z1 + g * .75], [u1 - w * .2, z1 + g], [u0 + w * .2, z1 + g], [u0 - g, z1 + g * .75], [u0 - g, z1 - sub], ...c.slice(2).reverse()]], t => tri(mm, t.map(q => P(q[0], q[1], D)), m.N, t)); else caja(m, mm, u0 - g, u1 + g, z1, z1 + g, 0, D)
        if (abajo) caja(m, mm, u0 - g, u1 + g, z0 - (g > .25 ? .16 : .1), z0, 0, .06)
      }
    } else if (tipo === 'ventana' && z0 > .5) caja(m, 'revoco_blanco', u0 - .04, u1 + .04, z0 - .06, z0, -.02, .05, '#d8cfc0')
    if (o.jambas) { caja(m, o.jambas, u0 - .32, u0, 0, z1, 0, .03); caja(m, o.jambas, u1, u1 + .42, 0, z1, 0, .03) }
    const co = o.c || '#4a4642', I = -R + .02
    if (tipo === 'portico') {                               // hueco hondo: soportal o terraza cubierta, con su puerta al fondo
      cuad(mat, [P(u0, z0, I), P(u1, z0, I), P(u1, z1, I), P(u0, z1, I)], m.N, [[u0, z0], [u1, z0], [u1, z1], [u0, z1]]); const a = (u0 + u1) / 2 + (o.x || 0), b = a + (o.w || .95), y = z0 + (o.y || 0); caja(m, 'sillar', a - .16, b + .16, y, Math.min(z1 - .05, z0 + 2.2), I, I + .04); caja(m, 'vidrio', a, b, y + .05, z0 + 2.05, I + .04, I + .05, '#262d31'); caja(m, 'liso', a, b, z0 + 1.45, z0 + 2.05, I + .05, I + .07, '#c9a35c'); for (const u of [a, (a + b) / 2 - .03, b - .06]) caja(m, 'liso', u, u + .06, y + .05, z0 + 2.05, I + .05, I + .08, '#c9a35c')
    } else if (tipo === 'ventana') {
      cuad('vidrio', [P(u0, z0, I), P(u1, z0, I), P(u1, z1, I), P(u0, z1, I)], m.N, [[0, 0], [1, 0], [1, 1], [0, 1]], '#262d31')
      const k = .055; for (const [a, b, e, g] of [[u0, u1, z0, z0 + k], [u0, u1, z1 - k, z1], [u0, u0 + k, z0, z1], [u1 - k, u1, z0, z1], [(u0 + u1) / 2 - .03, (u0 + u1) / 2 + .03, z0, z1]]) caja(m, 'liso', a, b, e, g, I, I + .045, co)
      { const c2 = new T.Color(co).multiplyScalar(.88).getStyle(), k2 = .035; for (const [x0, x1] of [[u0 + k, (u0 + u1) / 2 - .03], [(u0 + u1) / 2 + .03, u1 - k]]) if (x1 - x0 > .16) for (const [a, b, e, g] of [[x0, x1, z0 + k, z0 + k + k2], [x0, x1, z1 - k - k2, z1 - k], [x0, x0 + k2, z0 + k + k2, z1 - k - k2], [x1 - k2, x1, z0 + k + k2, z1 - k - k2]]) caja(m, 'liso', a, b, e, g, I, I + .026, c2) }
      if (o.per) { const q = z1 - (z1 - z0) * o.per; lamas(m, u0 + .02, u1 - .02, q, z1, I + .05, o.pc) }
    } else if (tipo === 'postigo') { caja(m, 'madera', u0, u1, z0, z1, I, I + .04, o.c); caja(m, 'madera', (u0 + u1) / 2 - .02, (u0 + u1) / 2 + .02, z0, z1, I, I + .06, '#2c211a') }
    else if (tipo === 'puerta') {
      const hsl = new T.Color(co).getHSL({}), mp = hsl.h > .02 && hsl.h < .14 && hsl.s > .15 && hsl.l < .5 ? 'madera' : 'liso', q0 = new T.Color(co).multiplyScalar(mp === 'madera' ? 1.9 : 1), cp = [q0.r, q0.g, q0.b], md = mp === 'madera' ? cp.map(v => v * .84) : new T.Color(co).multiplyScalar(.84).getStyle(); caja(m, mp, u0, u1, z0, z1, I, I + .05, cp)
      if (o.rejilla) { caja(m, 'vidrio', u0 + .08, u1 - .08, z0 + 1, z1 - .08, I + .05, I + .055, '#25282a'); caja(m, 'liso', u0 + .08, u1 - .08, z0 + .08, z0 + .95, I + .05, I + .058, '#4d5a60'); for (let u = u0 + .08; u < u1; u += .11) barra('metal', P(u, z0 + 1, I + .08), P(u, z1 - .05, I + .08), .013, co, 4); caja(m, 'liso', (u0 + u1) / 2 - .03, (u0 + u1) / 2 + .03, z0, z1, I + .05, I + .08, co) }
      else if (o.abierta) {                                  // puerta abierta: dentro oscuro, la hoja recogida a un lado
        caja(m, 'vidrio', u0 + .06, u1 - .06, z0, z1 - .06, I + .05, I + .055, '#15120f'); caja(m, 'madera', u0, u0 + .07, z0, z1, I + .05, I + .1, co); caja(m, 'madera', u1 - .07, u1, z0, z1, I + .05, I + .1, co); caja(m, 'madera', u0, u1, z1 - .07, z1, I + .05, I + .1, co)
      }
      else if (o.franjas) {                                  // dos hojas de tablero con una franja estrecha de cristal en cada una
        const c = (u0 + u1) / 2; for (const [p, q, g] of [[u0 + .1, c - .1, 1], [c + .1, u1 - .1, 0]]) { const v = g ? q - .2 : p + .02; cuarteron(m, p, q, z0 + .14, z0 + .5, I + .05, md, mp); cuarteron(m, g ? p : v + .3, g ? v - .1 : q, z0 + .6, z1 - .14, I + .05, md, mp); caja(m, 'vidrio', v, v + .18, z0 + .62, z1 - .16, I + .05, I + .056, '#25282a') }
        caja(m, 'metal', c - .012, c + .012, z0, z1, I + .05, I + .058, '#4a2f1d')
      }
      else {                                                // hoja de tableros, con su cerco, zocalo y bisagras
        for (const [a, b] of [[.12, .42], [.5, .93]]) for (const [x, y] of [[.11, .475], [.525, .89]]) cuarteron(m, u0 + w * x, u0 + w * y, z0 + (z1 - z0) * a, z0 + (z1 - z0) * b, I + .05, md, mp)
        caja(m, mp, u0, u0 + .05, z0, z1, I + .05, I + .085, cp); caja(m, mp, u1 - .05, u1, z0, z1, I + .05, I + .085, cp); caja(m, mp, u0, u1, z1 - .05, z1, I + .05, I + .085, cp); caja(m, 'metal', u0 + .05, u1 - .05, z0 + .015, z0 + .13, I + .05, I + .054, '#5b554d')
        for (const t of [.12, .5, .86]) barra('metal', P(u0 + .055, z0 + (z1 - z0) * t, I + .086), P(u0 + .055, z0 + (z1 - z0) * t + .1, I + .086), .009, '#4a443c', 5)
      }
      if (!o.abierta) { caja(m, 'metal', u1 - .15, u1 - .11, z0 + .92, z0 + 1.14, I + .05, I + .057, '#a08c66'); barra('metal', P(u1 - .13, z0 + 1.08, I + .057), P(u1 - .13, z0 + 1.08, I + .1), .008, '#b9a37a', 6); barra('metal', P(u1 - .135, z0 + 1.08, I + .1), P(u1 - .245, z0 + 1.075, I + .1), .009, '#b9a37a', 6) }
    } else if (tipo === 'garaje') {
      const tope = o.celosia ? z1 - o.celosia : z1; caja(m, 'chapa', u0, u1, z0, tope, I, I + .04, co); for (const u of [u0, (u0 + u1) / 2 - .02, u1 - .05]) caja(m, 'metal', u, u + .05, z0, z1, I + .04, I + .07, co)
      if (o.celosia) { cuad('vidrio', [P(u0, tope, I), P(u1, tope, I), P(u1, z1, I), P(u0, z1, I)], m.N, [[0, 0], [1, 0], [1, 1], [0, 1]], '#3a4348'); reja(m, u0, u1, tope, z1, I + .04, .2) }
    } else if (tipo === 'corredero') {                      // porton de chapa por fuera de la pared: dos hojas con bastidor y su guia
      const c = (u0 + u1) / 2, cl = new T.Color(co).multiplyScalar(1.12).getStyle(), os = new T.Color(co).multiplyScalar(.72).getStyle(); caja(m, 'liso', u0, u1, z0, z1, .015, .05, co)
      for (const [a, b] of [[u0, c - .012], [c + .012, u1]]) { for (const q of [a, b - .06]) caja(m, 'liso', q, q + .06, z0, z1, .05, .075, cl); for (const h of [z0, z0 + (z1 - z0) * .46, z1 - .07]) caja(m, 'liso', a, b, h, h + .07, .05, .075, cl); caja(m, 'liso', (a + b) / 2 - .012, (a + b) / 2 + .012, z0, z1, .05, .062, os) }
      caja(m, 'metal', u0 - .06, u1 + .06, z1 - .01, z1 + .05, .01, .1, os); for (const u of [u0 + .3, c - .3, c + .3, u1 - .3]) caja(m, 'metal', u - .035, u + .035, z1 - .03, z1 + .08, .1, .12, '#5c6163'); caja(m, 'metal', c - .13, c - .09, z0 + 1, z0 + 1.2, .075, .11, '#3f4446')
    } else if (tipo === 'porton') { caja(m, 'madera', u0, u1, z0, z1, I, I + .05, co); for (const t of [.16, .5, .84]) caja(m, 'madera', u0, u1, z0 + (z1 - z0) * t - .05, z0 + (z1 - z0) * t + .05, I + .05, I + .08, co) }
    else if (tipo === 'arco' && o.lisa) relleno([c], t => tri('chapa', t.map(q => P(q[0], q[1], I)), m.N, t, o.c))
    else if (tipo === 'arco') { relleno([c], t => tri('madera', t.map(q => P(q[0], q[1], I)), m.N, t, '#4a3f38')); reja(m, u0 + .02, u1 - .02, z0, z1 - w / 2, I + .08, .11); for (let i = 1; i < 12; i++) { const u = u0 + w * i / 12, a = u - (u0 + u1) / 2; barra('metal', P(u, z1 - w / 2, I + .08), P(u, z1 - w / 2 + Math.sqrt(w * w / 4 - a * a), I + .08), .008, HIERRO, 4) } }
    if (o.reja) reja(m, u0, u1, z0, z1, -.03)
    if (o.baranda) reja(m, u0, u1, z0, z0 + .5, -.02, .15)
    if (o.escalon) caja(m, 'baldosa', u0 - .1, u1 + .1, -.1, Math.max(.12, z0), -.02, .3)
    if (o.balcon) balconDe(m, u0, u1, z0, o.balcon)
  }
  if (f.corrido) balconDe(m, f.corrido[0] + .3, f.corrido[1] - .3, f.corrido[2], .75)
}
function cuarteron(m, u0, u1, z0, z1, d, c, mt = 'liso') {   // tablero de puerta: moldura en bisel hacia dentro y tablero que vuelve a salir
  const P = m.P, up = new T.Vector3(0, 1, 0), marcoB = (a, da, b, db, k) => { const r = (e, dd) => [P(u0 + e, z0 + e, dd), P(u1 - e, z0 + e, dd), P(u1 - e, z1 - e, dd), P(u0 + e, z1 - e, dd)], A = r(a, da), B = r(b, db), s = db < da ? 1 : -1
    ;[[0, 1, up, 1], [1, 2, m.U, -1], [2, 3, up, -1], [3, 0, m.U, 1]].forEach(([i, j, v, g]) => cuad(mt, [A[i], A[j], B[j], B[i]], m.N.clone().addScaledVector(v, g * s * .9).normalize(), [[0, 0], [1, 0], [1, .02], [0, .02]], k)) }
  if (u1 - u0 < .13 || z1 - z0 < .13) return caja(m, mt, u0, u1, z0, z1, d, d + .012, c)
  marcoB(0, d + .015, .016, d + .006, c); marcoB(.03, d + .006, .062, d + .017, c)      // el tablero, a mas de medio centimetro de la hoja: mas pegado parpadea de lejos
  cuad(mt, [P(u0 + .016, z0 + .016, d + .006), P(u1 - .016, z0 + .016, d + .006), P(u1 - .016, z1 - .016, d + .006), P(u0 + .016, z1 - .016, d + .006)], m.N, [[0, 0], [1, 0], [1, 1], [0, 1]], Array.isArray(c) ? c.map(v => v * .86) : new T.Color(c).multiplyScalar(.86).getStyle())
  cuad(mt, [P(u0 + .062, z0 + .062, d + .017), P(u1 - .062, z0 + .062, d + .017), P(u1 - .062, z1 - .062, d + .017), P(u0 + .062, z1 - .062, d + .017)], m.N, [[u0, z0], [u1, z0], [u1, z1], [u0, z1]], c)
}
function lamas(m, u0, u1, z0, z1, d, c) { const q = new T.Color(c); caja(m, 'lama', u0, u1, z0, z1, d, d + .016, [q.r * 1.3, q.g * 1.3, q.b * 1.3]) }      // persiana de lamas, dibujadas en la textura
function balconDe(m, u0, u1, z0, v) {
  const P = m.P, a = u0 - (v > .4 ? .3 : .06), b = u1 + (v > .4 ? .3 : .06), zb = z0 + .95; if (v > .4) { caja(m, 'metal', a - .025, b + .025, z0 - .03, z0 + .004, 0, v + .025, '#46403a'); caja(m, 'metal', a - .018, b + .018, zb + .008, zb + .02, v - .04, v + .006, HIERRO); for (const u of [a, b]) barra('metal', P(u, z0, v - .02), P(u, zb + .05, v - .02), .014, HIERRO, 6) } caja(m, v > .4 ? 'metal' : 'revoco_blanco', a, b, z0 - .09, z0, 0, v, v > .4 ? '#3b352f' : '#d8cfc0')
  for (const s of [[a, a], [b, b], [a, b]]) { const cr = s[0] !== s[1], n = Math.round((cr ? b - a : v) / .12); for (let i = 0; i <= n; i++) { const u = cr ? a + (b - a) * i / n : s[0], d = cr ? v - .02 : v * i / n; barra('metal', P(u, z0, d), P(u, zb, d), .008, HIERRO, 4) } for (const z of [z0 + .08, zb]) barra('metal', P(s[0], z, cr ? v - .02 : 0), P(s[1], z, v - .02), .014, HIERRO, 5) }
}
function farol(f, u, z) {                                     // farol de forja en la pared
  const m = marco(f.a, f.b, f.n), P = (a, b, d) => m.P(a, b + (f.h || 0), d), n = HIERRO, D = .62
  barra('metal', P(u, z - .75, .02), P(u, z + .1, .02), .018, n); barra('metal', P(u, z + .05, .02), P(u, z - .1, D), .014, n); barra('metal', P(u, z - .7, .03), P(u, z - .12, D - .12), .012, n)
  const e = [[-.09, .09, -.05], [-.15, .15, .3]], c = (k, i, j) => P(u + (i ? e[k][1] : e[k][0]), z + e[k][2], D + (j ? e[k][1] : e[k][0]))
  for (const [i, j, x, y] of [[0, 0, 1, 0], [1, 0, 1, 1], [1, 1, 0, 1], [0, 1, 0, 0]]) { const q = [c(0, i, j), c(0, x, y), c(1, x, y), c(1, i, j)], h = q[1].clone().sub(q[0]).cross(q[3].clone().sub(q[0])).normalize(), o = P(u, z + .1, D); if (h.dot(q[0].clone().sub(o)) < 0) h.negate(); cuad('luz', q, h, [[0, 0], [1, 0], [1, 1], [0, 1]], '#e9e6d8'); barra('metal', q[0], q[3], .01, n, 4); barra('metal', q[3], q[2], .012, n, 4); barra('metal', q[0], q[1], .012, n, 4); const t = P(u, z + .47, D), w = q[2].clone().sub(q[3]).cross(t.clone().sub(q[3])).normalize(); if (w.y < 0) w.negate(); tri('metal', [q[3], q[2], t], w, [[0, 0], [1, 0], [.5, 1]], n) }
  alumbra(P(u, z + .12, D), m.N); barra('metal', P(u, z + .45, D), P(u, z + .56, D), .014, n)
}
function tejado(c) {
  const mat = 't_' + c.teja, G = .1
  for (const { p: [k, gx, gy], g } of c.tejado) {
    const s = Math.hypot(gx, gy), up = s > .001 ? [gx / s, gy / s] : [0, 1], la = [up[1], -up[0]], q = Math.sqrt(1 + s * s), n = V(-gx, -gy, 1).normalize(), Z = (x, y) => k + gx * x + gy * y
    const uv = p => [p[0] * la[0] + p[1] * la[1], (p[0] * up[0] + p[1] * up[1]) * q]
    relleno(g, t => { tri(mat, t.map(p => V(p[0], p[1], Z(...p) + G)), n, t.map(uv), c.tc); tri('madera', t.map(p => V(p[0], p[1], Z(...p))), n.clone().negate(), t.map(uv), '#dccbb2') })
    for (const [h, r] of g.entries()) { const w = area2(r) > 0 === (h === 0) ? 1 : -1; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], za = Z(...a), zb = Z(...b), l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .01) continue; cuad('liso', [V(...a, za), V(...b, zb), V(...b, zb + G), V(...a, za + G)], V((b[1] - a[1]) / l * w, -(b[0] - a[0]) / l * w, 0), [[0, 0], [l, 0], [l, G], [0, G]], c.teja === 'uralita' ? '#8f8d88' : '#8d6a52') } }
  }
  if (c.teja === 'uralita') { for (const [k, x1, y1, z1, x2, y2, z2] of c.rem || []) if (!k) lomo([x1, y1, z1 + G], [x2, y2, z2 + G], .2, .055, 'uralita', c.tc) }
  else for (const [k, x1, y1, z1, x2, y2, z2] of c.rem || []) if (k !== 1) lomo([x1, y1, z1 + G], [x2, y2, z2 + G], k ? .1 : .15, k ? .085 : .12, 'cumbre', c.tc.map((v, i) => v * (c.teja === 'nueva' ? [.74, .58, .56] : [.64, .59, .56])[i]))
}
function lomo(a, b, r, h, mat, co) {                          // fila de tejas (cumbrera, lima o remate) o caballete de uralita
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), q = Math.hypot(d[0], d[1]); if (q < .05) return
  const n = [-d[1] / q, d[0] / q], K = mat === 'uralita' ? 2 : 3, A = [], B = [], N = []
  for (let i = 0; i <= K; i++) { const t = Math.PI * i / K, u = -Math.cos(t) * r, z = Math.sin(t) * h - (i % K ? 0 : .05); A.push(V(a[0] + n[0] * u, a[1] + n[1] * u, a[2] + z)); B.push(V(b[0] + n[0] * u, b[1] + n[1] * u, b[2] + z)); N.push(V(n[0] * -Math.cos(t), n[1] * -Math.cos(t), Math.sin(t) + .15).normalize()) }
  for (let i = 0; i < K; i++) cuad('t_' + mat === 't_cumbre' ? 'cumbre' : 't_' + mat, [B[i], A[i], A[i + 1], B[i + 1]], N[i].clone().add(N[i + 1]).normalize(), [[i / K, l], [i / K, 0], [(i + 1) / K, 0], [(i + 1) / K, l]], co)
  if (K > 2) cuad('liso', [A[0], B[0], B[K], A[K]], V(0, 0, -1), [[0, 0], [l, 0], [l, r], [0, r]], '#6e5545')      // por debajo tambien tiene cara: desde la calle se veia el cielo
  if (K > 2) for (const [P, s] of [[A, -1], [B, 1]]) for (let i = 1; i < K; i++) tri('liso', [P[0], P[i], P[i + 1]], V(d[0] * s / l, d[1] * s / l, d[2] * s / l), [[0, 0], [1, 0], [1, 1]], '#6e5545')
}
function aleros(E, grupo) {                                 // tejas y canecillos de verdad en la calle
  const pos = []
  for (const c of E.cuerpos) if (c.teja && c.teja !== 'uralita' && c.teja !== 'losa') for (const { p: [k, gx, gy], g } of c.tejado) {
    const s = Math.hypot(gx, gy), up = [gx / s, gy / s], r = g[0]
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .3 || Math.hypot((a[0] + b[0]) / 2 - 3, (a[1] + b[1]) / 2 + 2) > 48 && !(c.s && Math.hypot((a[0] + b[0]) / 2 - 75, (a[1] + b[1]) / 2 + 40) < 265)) continue
      if (Math.abs((b[0] - a[0]) / l * up[0] + (b[1] - a[1]) / l * up[1]) > .02 || (r.some(p => (p[0] - a[0]) * up[0] + (p[1] - a[1]) * up[1] < -.05))) continue
      const z = k + gx * a[0] + gy * a[1], n = Math.floor(l / .215); for (let j = 0; j < n; j++) { const t = (j + .5) / n; pos.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z + .1, up, s, c.teja === 'color' || c.teja === 'nueva' ? c.tc.map((v, i) => v * (c.teja === 'nueva' ? [.31, .165, .119] : [.262, .172, .121])[i]) : c.teja, c.casa === 179 || c.casa === 183 || c.casa === 71 ? j % 3 === 0 && j > 3 && j < n - 4 : 0]) }
    }
  }
  const geo = new T.CylinderGeometry(.108, .1, .5, 5, 1, true, 0, Math.PI); geo.rotateZ(Math.PI / 2); geo.rotateY(Math.PI / 2)
  const mt = new T.MeshStandardMaterial({ roughness: .95, side: T.DoubleSide }), M = new T.Matrix4(), X = new T.Vector3(), tono = { roja: '#b8704f', vieja: '#b3906f', gris: '#a08f7c' }, zonas = {}
  for (const q of pos) (zonas[Math.floor(q[0] / 100) + '|' + Math.floor(q[1] / 100)] ??= []).push(q)
  for (const zona of Object.values(zonas)) {
    const im = new T.InstancedMesh(geo, mt, zona.length)
    zona.forEach(([x, y, z, up, s, tj], i) => {
      const f = V(up[0], up[1], s).normalize(), l = V(up[1], -up[0], 0), n = l.clone().cross(f).normalize(); if (n.y < 0) n.negate(); X.crossVectors(n, f).normalize()
      M.makeBasis(X, n, f).setPosition(V(x, y, z).addScaledVector(f, .2)); im.setMatrixAt(i, M); Array.isArray(tj) ? col.setRGB(tj[0] * (.93 + .16 * ((i * 6007) % 89) / 89), tj[1], tj[2] * (.9 + .2 * ((i * 4253) % 83) / 83)) : col.set(tono[tj]); im.setColorAt(i, col.multiplyScalar(.82 + .36 * ((i * 7919) % 97) / 97))
    })
    im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); grupo.add(im)
  }
  for (const [x, y, z, up, , , can] of pos) if (can) { const m = marco([x, y], [x + up[1], y - up[0]], [-up[0], -up[1]]); caja(m, 'madera', -.06, .06, z - .28, z - .11, -1, -.06, '#7b5f45') }
}
function iglesia(E) {
  const S = [-26.3, 4.5], Q = [-12.5, 10.8], L = Math.hypot(Q[0] - S[0], Q[1] - S[1]), t = [(Q[0] - S[0]) / L, (Q[1] - S[1]) / L], m = marco(S, Q, [t[1], -t[0]]), P = m.P
  // portico: seis columnas, murete, viga, reja y puerta central
  const col6 = [.35, 3.25, 6.15, 8.85, 11.75, L - .35]
  for (const u of col6) {
    caja(m, 'sillar', u - .24, u + .24, -.1, .22, -.46, .02); caja(m, 'sillar', u - .25, u + .25, 3.2, 3.36, -.47, .03); for (const [k, z0, z1] of [[.36, 3.36, 3.42], [.5, 3.42, 3.49], [.62, 3.49, 3.56]]) caja(m, 'madera', Math.max(.03, u - k), Math.min(L - .03, u + k), z0, z1, -.35, -.09, '#6a5340')
    barra('revoco_crema', P(u, .2, -.22), P(u, 3.05, -.22), .17, '#ffffff', 14); barra('revoco_crema', P(u, 2.84, -.22), P(u, 2.89, -.22), .195, '#ffffff', 14); barra('revoco_crema', P(u, 3.02, -.22), P(u, 3.12, -.22), .19, '#ffffff', 14); barra('revoco_crema', P(u, 3.1, -.22), P(u, 3.21, -.22), .225, '#ffffff', 14); barra('revoco_crema', P(u, .2, -.22), P(u, .3, -.22), .22, '#ffffff', 14)
  }
  for (let i = 0; i < 5; i++) {
    const a = col6[i] + .21, b = col6[i + 1] - .21, w = b - a, F = (u0, z0, u1, z1, r = .009, l = 3) => barra('metal', P(u0, z0, -.22), P(u1, z1, -.22), r, HIERRO, l), aro = (u, z, r, k = 8, t0 = 0, v = 1) => { for (let q = 0; q < k * v; q++) { const e = q / (k * v), A = t0 + q / k * 6.2832, B = t0 + (q + 1) / k * 6.2832, ra = v > 1 ? r * (1 - e * .75) : r, rb = v > 1 ? r * (1 - (e + 1 / k / v) * .75) : r; F(u + Math.cos(A) * ra, z + Math.sin(A) * ra, u + Math.cos(B) * rb, z + Math.sin(B) * rb, .008) } }
    if (i !== 2) {                                        // murete con albardilla y reja: dos travesanos y una fila de aros abajo
      caja(m, 'sillar', a - .05, b + .05, -.1, .86, -.42, -.02); caja(m, 'sillar', a - .05, b + .05, .86, 1.05, -.46, .03, '#ffffff')
      const n = Math.round(w / .125); for (let k = 0; k <= n; k++) F(a + w * k / n, 1.2, a + w * k / n, 3.5, .009, 4); for (const z of [1.08, 1.2, 2.14, 2.66]) F(a, z, b, z, .011, 4)
      const na = Math.round(w / .12); for (let k = 0; k < na; k++) aro(a + w * (k + .5) / na, 1.14, .055)
    } else {                                              // cancela de dos hojas con volutas
      const c = (a + b) / 2, arr = u => 3.16 + .3 * Math.pow(Math.max(0, 1 - Math.abs(u - c) / (w / 2)), .6)
      for (const u of [a, c - .02, c + .02, b]) F(u, .08, u, u === a || u === b ? 3.4 : 3.5, .018, 4); for (const z of [.12, .48, 1.15, 2.12, 3.12]) F(a, z, b, z, .012, 4)
      for (const [p, q] of [[a, c - .02], [c + .02, b]]) { const l = q - p, n = 9; for (let k = 1; k < n; k++) { const u = p + l * k / n; F(u, 1.15, u, 3.12, .009, 4) }
        for (let k = 0; k < 4; k++) { const u = p + l * (k + .5) / 4; aro(u, .98, .12, 9, 1.57, 1.6); aro(u, .66, .12, 9, 4.71, 1.6); F(u, .48, u, .56, .008); F(u, 1.1, u, 1.15, .008); F(u, .78, u, .86, .008); F(u, .12, u, .2, .008); F(u, .4, u, .48, .008); aro(u, .3, .1, 8, 0, 1.5); aro(u, 3.12 + (arr(u) - 3.12) * .45, .08, 8, 3.14, 1.4) }
        for (let k = 0; k < 8; k++) { const u = p + l * k / 8, v = p + l * (k + 1) / 8; F(u, arr(u), v, arr(v), .013, 4) } }
      caja(m, 'metal', c - .06, c + .06, 1.5, 1.72, -.26, -.18, HIERRO)
    }
  }
  caja(m, 'madera', -.1, L + .1, 3.56, 3.82, -.36, -.08, '#6a5340')
  const D = -5.2, U0 = 6.8, U1 = 8.25, um = (U0 + U1) / 2       // fondo del portico y portada, medidos cruzando la foto de Wikimedia con una vista de 2025
  caja(m, 'piedra', 0, L, -.1, 5.7, D - .15, D + .025, '#d3d6dc'); caja(m, 'baldosa', 0, L, -.05, .04, D, -.3, '#c9b6a4'); caja(m, 'baldosa', col6[2] + .19, col6[3] - .19, -.05, .04, -.3, -.02, '#c9b6a4'); caja(m, 'sillar', L - .15, L + .23, -.1, 4.13, D, -.5)      // tres centimetros por delante del muro de al lado: a ras parpadeaba
 
  caja(m, 'sillar', U0 - 1.4, U1 + 1.4, 0, 3.0, D, D + .06, '#f1ece0'); for (const u of [U0 - 1.15, U1 + .75]) { caja(m, 'sillar', u, u + .4, .35, 2.75, D + .06, D + .16, '#fbf6ea'); caja(m, 'sillar', u - .06, u + .46, 0, .35, D + .06, D + .22, '#fbf6ea'); caja(m, 'sillar', u - .05, u + .45, 2.75, 2.95, D + .06, D + .2, '#fbf6ea') }
  caja(m, 'sillar', U0 - .24, U0, 0, 2.7, D + .06, D + .12, '#fbf6ea'); caja(m, 'sillar', U1, U1 + .24, 0, 2.7, D + .06, D + .12, '#fbf6ea'); caja(m, 'sillar', U0, U1, 2.42, 2.7, D + .06, D + .12, '#fbf6ea')
  caja(m, 'sillar', U0 - 1.4, U1 + 1.4, 3.0, 3.4, D, D + .13, '#f1ece0'); caja(m, 'sillar', U0 - 1.5, U1 + 1.5, 3.4, 3.58, D, D + .28, '#fbf6ea'); for (let k = 0; k < 11; k++) { const u = U0 - 1.2 + k * (U1 - U0 + 2.4) / 10; caja(m, 'sillar', u - .09, u + .09, 3.08, 3.32, D + .13, D + .165, '#fbf6ea') }
  caja(m, 'madera', U0, U1, .04, 2.42, D, D + .075, '#5b3a2a'); for (const u of [U0 + .06, um + .03]) for (const [a, b] of [[.2, .72], [.82, 1.34], [1.44, 2.3]]) caja(m, 'madera', u, u + .63, a, b, D + .075, D + .1, '#6d4734')
  // cabecera: impostas, zocalo, contrafuertes y ventanas en arco
  const c = [[-14.1, 14.35], [-4.5, 18.6], [-1.2, 22.9], [-2.8, 27.8], [-7.4, 31.3], [-19.2, 25.2]]
  c.forEach((a, i) => {
    const b = c[(i + 1) % 6], l = Math.hypot(b[0] - a[0], b[1] - a[1]), w = marco(a, b, [(b[1] - a[1]) / l, -(b[0] - a[0]) / l])
    if (i < 4) caja(w, 'sillar', 0, l, -.4, 1.6, 0, .14, '#dcdad6'); for (const [z, h, d] of [[13.3, .17, .16], [i > 3 ? 8.4 : 8.75, .16, .13], [15.02, .3, .22]]) caja(w, 'sillar', -.05, l + .05, z, z + h, 0, d, '#f1efea')
    const vent = i === 0 ? [6.0, 1.0, 9.7, 12.35] : i === 1 ? [2.7, .75, 9.7, 12.0] : null
    if (i === 5) { caja(w, 'liso', l - 1.55, l - .95, 13.65, 14.3, 0, .02, '#1b1a18'); const r = azar(19); for (let z = 8.7; z < 13.1; z += .34) caja(w, 'sillar', l - 1.0 - r() * .5, l - .35 - r() * .2, z, z + .3, 0, .12 + r() * .28, '#ffffff') }   // hueco alto y adarajas de un muro que falta
    if (vent) { const [u, g, z0, z1] = vent, arc = (r, z) => { const p = [[u - r, z], [u + r, z]]; for (let k = 0; k <= 12; k++) p.push([u + Math.cos(Math.PI * k / 12) * r, z1 - g / 2 + Math.sin(Math.PI * k / 12) * r * 1.25]); return p }; relleno([arc(g / 2 + .22, z0 - .2)], q => tri('sillar', q.map(p => w.P(p[0], p[1], .03)), w.N, q, '#d6c8ab')); relleno([arc(g / 2, z0)], q => tri('vidrio', q.map(p => w.P(p[0], p[1], .045)), w.N, q, '#2b3338')); for (const k of [-.25, 0, .25]) barra('metal', w.P(u + k * g, z0, .06), w.P(u + k * g, z1 - .1, .06), .015, HIERRO, 4) }
  })
  for (const [x, y, a, b, v, g, z1, z2] of E.contrafuertes) { const w = marco([x + b * g / 2, y - a * g / 2], [x - b * g / 2, y + a * g / 2], [a, b]), k = v * .72; bloque(w, 'sillar', 0, g, -.4, 1.6, -.6, v + .1, '#dcdad6'); bloque(w, 'sillar', 0, g, 1.6, z1, -.6, v); bloque(w, 'sillar', 0, g, z1, z2, -.6, k); bloque(w, 'sillar', -.07, g + .07, z1 - .04, z1 + .13, -.6, v + .1, '#f1efea'); bloque(w, 'sillar', -.03, g + .03, z2, z2 + .15, -.6, k + .08, '#f1efea') }
  // cuerpo oeste: canecillos y ventana estrecha
  const o = [[-36, 16.6], [-32.5, 8.2], [-29, 9.8]]
  for (let i = 0; i < 2; i++) { const a = o[i], b = o[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), w = marco(a, b, [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]); caja(w, 'sillar', -.2, l + .2, 9.02, 9.22, 0, .26, '#f1efea'); for (let u = .1; u < l; u += .62) caja(w, 'sillar', u, u + .2, 8.72, 9.02, 0, .2, '#e2d6bd'); if (!i) { caja(w, 'sillar', 3.0, 3.85, 4.1, 6.7, 0, .02, '#d9cba9'); caja(w, 'vidrio', 3.2, 3.65, 4.4, 6.4, .02, .03, '#1d1c1b'); reja(w, 3.2, 3.65, 4.4, 6.4, .05, .11) } }
}
// Ayuntamiento (188): cornisa, remate con la placa, bolas, repisas del balcon (medidas sobre la foto de Wikimedia)
function ayuntamiento(H) {
  const a = [-5, -49.7], b = [5.6, -70.8], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L], m = marco(a, b, n), z = H((a[0] + b[0]) / 2 + n[0], (a[1] + b[1]) / 2 + n[1]), C = '#efe9dc'
  for (const [u0, u1] of [[0, 11.45], [13.95, L]]) { caja(m, 'sillar', u0, u1, z + 7.2, z + 7.4, 0, .14, C); caja(m, 'sillar', u0, u1, z + 7.4, z + 7.58, 0, .24, C) }
  for (const u of [11.2, 14.2]) for (const [k, z0, z1, d] of [[.17, 6.78, 6.9, .1], [.2, 6.9, 7.05, .16], [.23, 7.05, 7.2, .22]]) caja(m, 'sillar', u - k, u + k, z + z0, z + z1, 0, d, C)
  bloque(m, 'piedra_clara', 11.55, 13.55, z + 7.0, z + 8.75, -.35, .34, '#e9edf4'); { // tapa a dos aguas, con el pico en el centro
    const u0 = 11.4, uc = 12.55, u1 = 13.7, za = z + 8.75, zp = z + 9.0, e = .12, G = (q, d) => m.P(q[0], q[1], d), F = [[u0, za], [uc, zp], [u1, za], [u1, za + e], [uc, zp + e], [u0, za + e]]
    for (const [d, sg] of [[.42, 1], [-.42, -1]]) for (const t of [[0, 1, 4, 5], [1, 2, 3, 4]]) cuad('sillar', t.map(i => G(F[i], d)), m.N.clone().multiplyScalar(sg), t.map(i => F[i]), C)
    for (const [i, j, nx, nz] of [[5, 4, -.21, .98], [4, 3, .21, .98], [0, 1, .21, -.98], [1, 2, -.21, -.98], [0, 5, -1, 0], [2, 3, 1, 0]]) cuad('sillar', [G(F[i], .42), G(F[j], .42), G(F[j], -.42), G(F[i], -.42)], m.U.clone().multiplyScalar(nx).add(new T.Vector3(0, nz, 0)), [[0, 0], [1.1, 0], [1.1, .84], [0, .84]], C)
    for (const d of [.34, -.35]) tri('piedra_clara', [G([11.55, za], d), G([13.55, za], d), G([12.55, zp], d)], m.N.clone().multiplyScalar(Math.sign(d)), [[0, 0], [2, 0], [1, .25]], '#e9edf4')
  }
  caja(m, 'liso', 11.95, 13.2, z + 7.14, z + 8.72, .1, .38, '#cfc9bb'); caja(m, 'liso', 11.7, 13.65, z + 6.72, z + 7.14, 0, .4, '#cfc9bb'); escudo(m, z); banderas(m, z)
  for (const [u0, u1] of [[0, 11.5], [13.6, L]]) barra('metal', m.P(u0, z + 7.9, .36), m.P(u1, z + 7.9, .36), .07, '#7a4a3a', 7)
  for (const u of [11.05, 14.4]) {                         // bolas sobre peana en piramide
    bloque(m, 'sillar', u - .2, u + .2, z + 7.95, z + 8.12, -.32, .08, C); const G = (r, h, x, y) => m.P(u + r * x, z + h, -.12 + r * y)
    for (const [a, h0, b, h1] of [[.2, 8.12, .13, 8.2], [.13, 8.2, .07, 8.46]]) for (const [x0, y0, x1, y1, nu, nd] of [[-1, 1, 1, 1, 0, 1], [1, 1, 1, -1, 1, 0], [1, -1, -1, -1, 0, -1], [-1, -1, -1, 1, -1, 0]]) cuad('sillar', [G(a, h0, x0, y0), G(a, h0, x1, y1), G(b, h1, x1, y1), G(b, h1, x0, y0)], m.U.clone().multiplyScalar(nu).addScaledVector(m.N, nd).add(new T.Vector3(0, .4, 0)).normalize(), [[0, 0], [.3, 0], [.3, .2], [0, .2]], C)
    const R = .13, zc = z + 8.57, n = 10, k = 6, Q = (i, j) => { const t = i / k * Math.PI, f = j / n * 6.2832; return m.P(u + R * Math.sin(t) * Math.cos(f), zc - R * Math.cos(t), -.12 + R * Math.sin(t) * Math.sin(f)) }, cc = m.P(u, zc, -.12)
    for (let i = 0; i < k; i++) for (let j = 0; j < n; j++) { const q = [Q(i, j), Q(i, j + 1), Q(i + 1, j + 1), Q(i + 1, j)]; cuad('sillar', q, q[0].clone().add(q[2]).multiplyScalar(.5).sub(cc).normalize(), [[0, 0], [.1, 0], [.1, .1], [0, .1]], C) }
  }
  for (const u of [8.0, 11.3, 14.6, 17.4]) for (const [p, q, r, s] of [[3.45, .04, 3.6, .1], [3.6, .1, 3.8, .3], [3.8, .3, 3.98, .62]]) barra('metal', m.P(u, z + p, q), m.P(u, z + r, s), .02, HIERRO, 5)
}
// Placa del ayuntamiento: escudo del aguila y letrero, dibujados mirando la foto de Wikimedia
function escudo(m, z) {
  const K = .0074, D = .38, X = x => 12.575 + x * K, Y = y => z + 8.72 - y * K, C = '#d8d2c5', O = '#8f897c'
  const pieza = (p, d0, d1, c = C, borde = true) => {                     // silueta saliente, con sus cantos
    relleno([p], t => tri('liso', t.map(q => m.P(X(q[0]), Y(q[1]), D + d1)), m.N, t.map(q => [q[0] * K, q[1] * K]), c))
    const cx = p.reduce((a, q) => a + q[0], 0) / p.length, cy = p.reduce((a, q) => a + q[1], 0) / p.length
    p.forEach((a, i) => { const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l; if (nx * ((a[0] + b[0]) / 2 - cx) + ny * ((a[1] + b[1]) / 2 - cy) < 0) { nx = -nx; ny = -ny }
      cuad('liso', [m.P(X(a[0]), Y(a[1]), D + d0), m.P(X(b[0]), Y(b[1]), D + d0), m.P(X(b[0]), Y(b[1]), D + d1), m.P(X(a[0]), Y(a[1]), D + d1)], m.U.clone().multiplyScalar(nx).add(new T.Vector3(0, -ny, 0)), [[0, 0], [l * K, 0], [l * K, .05], [0, .05]], '#968f81'); if (borde) raya(a[0], a[1], b[0], b[1], 1.3, d1 + .001, '#a59e90') }) }
  const raya = (x0, y0, x1, y1, w, d, c = O) => { const l = Math.hypot(x1 - x0, y1 - y0), a = -(y1 - y0) / l * w / 2, b = (x1 - x0) / l * w / 2; relleno([[[x0 + a, y0 + b], [x1 + a, y1 + b], [x1 - a, y1 - b], [x0 - a, y0 - b]]], t => tri('liso', t.map(q => m.P(X(q[0]), Y(q[1]), D + d)), m.N, t.map(q => [q[0] * K, q[1] * K]), c)) }
  const arco = (x, y, r, n = 16) => [...Array(n)].map((_, i) => [x + Math.cos(i / n * 6.2832) * r, y + Math.sin(i / n * 6.2832) * r])
  for (const s of [-1, 1]) {
    const e = p => p.map(([x, y]) => [x * s, y])
    pieza(e([[76, 12], [64, 7], [51, 13], [36, 31], [43, 38], [56, 23], [66, 19], [74, 23]]), 0, .035); raya(70 * s, 14, 54 * s, 18, 1.4, .037)      // cinta
    pieza(e([[34, 40], [46, 34], [57, 46], [57, 74], [50, 80], [57, 86], [57, 116], [50, 122], [57, 128], [58, 172], [48, 166], [36, 150], [30, 130], [30, 60]]), 0, .04)   // ala
    for (const [x0, x1, y0, y1, d] of [[50, 58, 122, 176, .055], [42, 51, 92, 170, .065], [35, 43, 118, 160, .075], [48, 56, 48, 92, .055]]) { pieza(e([[x0, y0], [x1, y0 + 4], [x1, y1], [(x0 + x1) / 2, y1 + 4], [x0, y1 - 6]]), .035, d); raya((x0 + x1) / 2 * s, y0 + 8, (x0 + x1) / 2 * s, y1 - 4, 1.2, d + .002) }
    pieza(e([[31, 68], [43, 68], [43, 74], [41, 76], [41, 124], [45, 128], [45, 136], [29, 136], [29, 128], [33, 124], [33, 76], [31, 74]]), 0, .085); for (const y of [84, 98, 112]) pieza(e([[31, y], [43, y - 5], [43, y + 1], [31, y + 6]]), .08, .1)        // columna y su cinta
    pieza(e([[14, 142], [22, 146], [20, 154], [12, 152]]), 0, .05)
  }
  for (const [x, w, y] of [[-20, 7, 166], [20, 7, 166], [-10, 8, 174], [10, 8, 174], [0, 8, 181]]) { pieza([[x * .45 - 4, 136], [x * .45 + 4, 136], [x + w / 2, y - 5], [x, y], [x - w / 2, y - 5]], 0, x ? Math.abs(x) > 15 ? .04 : .05 : .06); raya(x * .5, 152, x, y - 6, 1.1, .062) }      // cola
  { const p = arco(0, 24, 21, 22), q = arco(0, 24, 17, 22); for (let i = 0; i < 22; i++) { const j = (i + 1) % 22; pieza([p[i], p[j], q[j], q[i]], 0, .05, C, false) } }                  // nimbo
  pieza([[-15, 54], [15, 54], [12, 36], [8, 24], [5, 13], [-2, 9], [-9, 12], [-19, 20], [-18, 24], [-9, 23], [-10, 36]], 0, .09); raya(-6, 15.5, -3, 15.5, 2.4, .092); for (const y of [32, 39, 46]) for (const x of [-7, 0, 7]) raya(x - 2.5, y, x + 2.5, y + 2, 1, .092)   // cabeza y cuello
  pieza([[-36, 50], [36, 50], [32, 65], [-32, 65]], 0, .115); raya(-33, 54, 33, 54, 1.2, .117); raya(-31, 61, 31, 61, 1.2, .117); for (let k = -4; k <= 4; k++) { pieza([[k * 8.4 - 3.4, 51], [k * 8.4 + 3.4, 51], [k * 8.9 + 3, k % 2 ? 45 : 40], [k * 8.9, k % 2 ? 41 : 35], [k * 8.9 - 3, k % 2 ? 45 : 40]], .02, .1); raya(k * 7, 57.5, k * 7 + 1.8, 57.5, 2, .117) }   // corona
  const E = .095; pieza([[-29, 67], [29, 67], [29, 130], [23, 136], [10, 138], [0, 148], [-10, 138], [-23, 136], [-29, 130]], 0, E)                                                 // escudo y cuarteles
  raya(0, 68, 0, 132, 1.6, E + .002); raya(-28, 101, 28, 101, 1.6, E + .002); raya(-14, 68, -14, 101, 1, E + .002); raya(-28, 84, 0, 84, 1, E + .002); raya(14, 101, 14, 134, 1, E + .002); raya(0, 117, 28, 117, 1, E + .002)
  for (const x of [4, 8, 12]) raya(x, 70, x, 99, 1.6, E + .002); raya(16, 71, 28, 99, 1, E + .002); raya(28, 71, 16, 99, 1, E + .002); raya(16, 85, 28, 85, 1, E + .002); for (const x of [-25, -20, -15, -10, -5]) raya(x, 104, x, 133, 1.5, E + .002)
  for (const [x, y] of [[-21, 76], [-7, 92], [7, 109], [21, 125]]) { pieza([[x - 4, y + 5], [x - 4, y - 2], [x - 1.5, y - 2], [x - 1.5, y - 5], [x + 1.5, y - 5], [x + 1.5, y - 2], [x + 4, y - 2], [x + 4, y + 5]], E - .01, E + .016) } for (const [x, y] of [[-7, 76], [-21, 92], [21, 109], [7, 125]]) pieza([[x - 3, y + 5], [x - 1, y], [x - 4, y - 3], [x, y - 6], [x + 4, y - 2], [x + 2, y + 1], [x + 4, y + 5]], E - .01, E + .016)
  // letrero en letras grabadas
  const L = { C: [[4, 1, 3, 0, 1, 0, 0, 1, 0, 5, 1, 6, 3, 6, 4, 5]], A: [[0, 6, 2, 0, 4, 6], [.8, 4, 3.2, 4]], S: [[4, 1, 3, 0, 1, 0, 0, 1, 0, 2, 1, 3, 3, 3, 4, 4, 4, 5, 3, 6, 1, 6, 0, 5]], O: [[1, 0, 3, 0, 4, 1, 4, 5, 3, 6, 1, 6, 0, 5, 0, 1, 1, 0]], N: [[0, 6, 0, 0, 4, 6, 4, 0]], I: [[2, 0, 2, 6]], T: [[0, 0, 4, 0], [2, 0, 2, 6]], R: [[0, 6, 0, 0, 3, 0, 4, 1, 4, 2, 3, 3, 0, 3], [2, 3, 4, 6]], L: [[0, 0, 0, 6, 4, 6]], '~': [[1, -1.2, 3, -1.8]] }
  const letrero = (t, u0, u1, z1, h) => { const w = (u1 - u0) / t.length; [...t].forEach((c, i) => { for (const g of c === 'Ñ' ? [...L.N, ...L['~']] : L[c] || []) for (let k = 0; k + 3 < g.length; k += 2) { const a = [u0 + (i + .16 + g[k] * .17) * w, z1 - g[k + 1] / 6 * h], b = [u0 + (i + .16 + g[k + 2] * .17) * w, z1 - g[k + 3] / 6 * h], l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = -(b[1] - a[1]) / l * .009, y = (b[0] - a[0]) / l * .009; relleno([[[a[0] + x, a[1] + y], [b[0] + x, b[1] + y], [b[0] - x, b[1] - y], [a[0] - x, a[1] - y]]], q => tri('liso', q.map(p => m.P(p[0], p[1], .403)), m.N, q, '#7d776a')) } }) }
  letrero('CASA CONSISTORIAL', 11.76, 13.6, z + 6.97, .17)
}
function banderas(m, z) {                                    // cuatro, como en 2025; pano liso, sin escudos
  const R = '#a51d2d', B = '#f1efe9', lista = [[10.35, [[0, .22, '#b3202c'], [.22, .75, B], [.75, 1, '#6f8fb8']]], [11.95, [[0, .25, '#b3202c'], [.25, .75, '#e5b52a'], [.75, 1, '#b3202c']]], [13.45, 'cyl'], [15.0, [[0, 1, '#a3173f']]]]
  for (const [u, f] of lista) {
    barra('metal', m.P(u, z + 4.15, .72), m.P(u, z + 6.95, .86), .02, '#8c8a84', 6); const n = 8, A = 1.25, P = (i, k) => { const t = i / n; return m.P(u + t * .5 + .05 * Math.sin(t * 9 + k * 2), z + 6.85 - k * A - t * t * .75, .855 - k * .06 + .1 * Math.sin(t * 7.5 + k * 1.5 + u)) }
    const pano = (k0, k1, i0, i1, c) => { for (let i = i0; i < i1; i++) { const q = [P(i, k0), P(i + 1, k0), P(i + 1, k1), P(i, k1)], h = q[1].clone().sub(q[0]).cross(q[3].clone().sub(q[0])).normalize(); if (h.dot(m.N) < 0) h.negate(); cuad('liso', q, h, [[0, 0], [.1, 0], [.1, .1], [0, .1]], c); cuad('liso', q.map(v => v.clone().addScaledVector(h, -.008)), h.clone().negate(), [[0, 0], [.1, 0], [.1, .1], [0, .1]], c) } }
    if (f === 'cyl') { pano(0, .5, 0, n / 2, R); pano(0, .5, n / 2, n, B); pano(.5, 1, 0, n / 2, B); pano(.5, 1, n / 2, n, R) } else for (const [a, b, c] of f) for (let k = 0; k < 2; k++) pano(a + (b - a) * k / 2, a + (b - a) * (k + 1) / 2, 0, n, c)
  }
}
function cipres(x, y) {
  barra('madera', V(x, y, 0), V(x, y, 2.6), .14, '#a08a72', 9)
  const g = new T.Group(), r = azar(7)
  hojas(g, 2900, (i, d, tinte) => { const h = Math.pow(r(), .85), R = 1.12 * Math.pow(Math.sin(Math.PI * Math.min(1, h * .82 + .16)), .75) * (.76 + .26 * r()), a = r() * 6.283; d.position.copy(V(x + Math.cos(a) * R, y + Math.sin(a) * R, 1.75 + h * 9)); const e = .09 + .06 * r(); d.scale.set(e, e * 1.9, e); d.rotation.set(r() * .5, r() * 6, r() * .5); tinte(col.setHSL(.26 + r() * .035, .3, .07 + r() * .07)) })
  return g
}
// postes de la luz de las carreteras, con su cable de uno a otro (datos/electricos.json)
function tendido(H) {
  let ant = null; for (const [l, x, y, h, m, f, a, b, d] of ELEC.postes) { const z = H(x, y), T = marco([x - b * .15, y + a * .15], [x + b * .15, y - a * .15], [a, b]), cab = V(x, y, z + h - .15)
    if (m === 'madera') { barra('madera', V(x, y, z - .3), V(x, y, z + h), .115, '#7d6a55', 8); barra('metal', V(x - b * .02, y + a * .02, z + h - .25), V(x + a * .14, y + b * .14, z + h - .25), .02, '#6d6f6e', 4) }
    else { const c = '#b9b5a8', k = Math.floor((h - .5) / .75); for (const u of [.02, .22]) caja(T, 'cemento', u, u + .06, z - .3, z + h, -.1, .1, c); for (let i = 0; i <= k; i++) caja(T, 'cemento', .08, .22, z + i * .75 - .05, z + i * .75 + .13, -.075, .075, '#aaa598'); caja(T, 'cemento', .08, .22, z - .3, z + h, -.02, .02, '#77746b'); caja(T, 'cemento', .0, .3, z + h - .06, z + h + .03, -.12, .12, c) }
    if (f) { const L = Math.min(1.5, d * .32), z1 = z + h - .35; barra('metal', V(x + a * .08, y + b * .08, z1), V(x + a * L, y + b * L, z1 + .28), .028, '#8b8d8c'); farola(x + a * (L - .7), y + b * (L - .7), z1 + .02, [a, b]) }
    if (ant && ant.l === l) { const n = 14, D2 = ant.p.distanceTo(cab), s = Math.min(1.5, D2 * D2 * .00055 + .12); let q = ant.p; for (let i = 1; i <= n; i++) { const t = i / n, w = ant.p.clone().lerp(cab, t); w.y -= 4 * s * t * (1 - t); barra('metal', q, w, .016, '#26282a', 3); q = w } } ant = { l, p: cab } }
}
function farola(x, y, z, n) { const a = V(x, y, z), b = V(x + n[0] * .75, y + n[1] * .75, z + .3); barra('metal', a, b, .028, '#8b8d8c'); const m = marco([x + n[0] * .7 + n[1] * .12, y + n[1] * .7 - n[0] * .12], [x + n[0] * .7 - n[1] * .12, y + n[1] * .7 + n[0] * .12], n); caja(m, 'metal', 0, .24, z + .26, z + .38, 0, .55, '#9a9c9b'); caja(m, 'luz', .03, .21, z + .235, z + .26, .05, .5, '#ece7d6'); alumbra(V(x + n[0] * 1.0, y + n[1] * 1.0, z + .2), V(n[0], n[1], 0)) }
const azar = s => () => (s = (s * 16807) % 2147483647) / 2147483647
let MATA = null, matMata = null                             // tres hojas de papel cruzadas con una matita dibujada en cada una
function mata3() { if (MATA) return MATA; const P = [], N = [], C = [], I = []; for (let k = 0; k < 2; k++) { const a = k * Math.PI / 2 + .4, x = Math.cos(a), z = Math.sin(a), b = P.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(u * x - v * z * .45, v * .85, u * z + v * x * .45); N.push(u * x * .8, .5 + v * .3, u * z * .8); C.push((u + 1) / 2, (v + 1) / 2) } I.push(b, b + 1, b + 2, b, b + 2, b + 3) } MATA = new T.BufferGeometry(); MATA.setAttribute('position', new T.Float32BufferAttribute(P, 3)); MATA.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); MATA.setAttribute('uv', new T.Float32BufferAttribute(C, 2)); MATA.setIndex(I); return MATA }
function hojas(g, n, f, seca) {                              // copa hecha de matas de hojas
  if (!seca && n > 900) n = Math.round(n * .5)
  const im = new T.InstancedMesh(seca ? new T.OctahedronGeometry(1, 0) : mata3(), seca ? new T.MeshStandardMaterial({ roughness: 1 }) : matMata, n), d = new T.Object3D(), q = new T.Color(); im.userData.hojas = true; im.renderOrder = seca ? 0 : 1
  for (let i = 0; i < n; i++) { f(i, d, c => { im.setColorAt(i, seca ? c : q.setRGB(c.r * 1.5, c.g * 1.45, c.b * .85)) }); if (!seca) { const m = Math.cbrt(d.scale.x * d.scale.y * d.scale.z), k = 1.95; d.scale.set((d.scale.x + m) * .5 * k, (d.scale.y + m) * .5 * k, (d.scale.z + m) * .5 * k) } d.updateMatrix(); im.setMatrixAt(i, d.matrix) }
  im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); g.add(im)
}
function arbol(g, H, [x, y, alto, R, tipo]) {
  const z = H(x, y), r = azar(Math.round(x * 97 + y * 31) ** 2 + 11)
  if (tipo === 'abeto') {                                   // ramas en pisos, cada vez mas cortas
    barra('madera', V(x, y, z - .2), V(x, y, z + alto - .4), .085, '#6d5a48', 8)
    hojas(g, 2900, (i, d, tinte) => { const h = Math.pow(r(), 1.3), piso = Math.min(.985, (Math.floor(h * 17) + r() * .55) / 17), L = R * (1 - piso) * (.8 + .28 * r()) + .07, a = Math.floor(r() * 9) * .698 + piso * 9 + (r() - .5) * .35, q = Math.sqrt(r()) * L; d.position.copy(V(x + Math.cos(a) * q, y + Math.sin(a) * q, z + .75 + piso * (alto - .95) + (r() - .5) * .22 - q * .12)); const e = .055 + .05 * r(); d.scale.set(e * 2.3, e * .7, e * 1.6); d.rotation.set(r() * .5, r() * 6, r() * .5); tinte(col.setHSL(.26 + r() * .05, .24, .035 + r() * .075)) })
    return
  }
  if (tipo === 'cipres') {
    barra('madera', V(x, y, z - .2), V(x, y, z + alto * .8), .1, '#8a7762', 8)
    hojas(g, 1700, (i, d, tinte) => { const h = r(), L = R * Math.pow(Math.sin(Math.PI * Math.min(1, h * .8 + .19)), .7) * (.75 + .3 * r()), a = r() * 6.283; d.position.copy(V(x + Math.cos(a) * L, y + Math.sin(a) * L, z + .9 + h * (alto - 1))); const e = .08 + .06 * r(); d.scale.set(e, e * 2.2, e); d.rotation.set(r() * .5, r() * 6, r() * .5); tinte(col.setHSL(.27 + r() * .04, .3, .04 + r() * .06)) })
    return
  }
  const c = z + alto * .3; barra('madera', V(x, y, z - .2), V(x, y, c + .5), .13, '#a59884', 10)
  for (let k = 0; k < 6; k++) { const a = k * 1.05 + r() * .4, q = R * (.45 + .3 * r()); barra('madera', V(x, y, c - .1 + k * .1), V(x + Math.cos(a) * q, y + Math.sin(a) * q, c + alto * (.28 + .22 * r())), .045, '#9a8c78', 6) }
  const M = []; for (let k = 0; k < 26; k++) { const h = (k + .5) / 26, a = k * 2.4, q = R * .72 * Math.sqrt(Math.max(.02, 1 - (h * 1.75 - .7) ** 2)) * (.5 + .5 * r()); M.push([x + Math.cos(a) * q, y + Math.sin(a) * q, c + .35 + h * (alto * .7 - .7), R * (.27 + .13 * r())]) }
  hojas(g, tipo === 'fondo' ? 1700 : R < 2.2 ? 2200 : 3200, (i, d, tinte) => { const m = M[i % 26], a = r() * 6.283, b = Math.acos(2 * r() - 1), q = m[3] * (.55 + .62 * Math.sqrt(r())), hz = Math.cos(b); d.position.copy(V(m[0] + Math.sin(b) * Math.cos(a) * q, m[1] + Math.sin(b) * Math.sin(a) * q, m[2] + hz * q * .85)); const e = (.08 + .065 * r()) * (tipo === 'fondo' ? 1.7 : 1); d.scale.set(e * 1.6, e * .45, e * 1.3); d.rotation.set(r() * 3, r() * 6, r() * 3); tinte(col.setHSL(.2 + r() * .06, .42 + .12 * r(), .09 + .05 * hz + r() * .12)) })
}
function farolaFundicion(x, y, z, h, pata) { cosa('farola', () => fundicion(x, y, z, h), pata) }      // pata: radio del pedestal de piedra
function fundicion(x, y, z, h) {                      // columna de hierro con farol, como las de la plaza
  const c = '#24302c', b = (z0, z1, r, n = 10) => barra('metal', V(x, y, z + z0), V(x, y, z + z1), r, c, n)
  b(-.1, .22, .2, 8); b(.22, .3, .165); b(.3, .95, .115); b(.95, 1.05, .15); b(1.05, h - 1.05, .062); b(1.75, 1.85, .095); b(h - 1.75, h - 1.67, .1); b(h - 1.05, h - .93, .12)
  const e = [[.1, h - .93], [.21, h - .32]], N = 6, p = (k, i) => V(x + Math.cos(i * 6.2832 / N) * e[k][0], y + Math.sin(i * 6.2832 / N) * e[k][0], z + e[k][1]), o = V(x, y, z + h - .6), t = V(x, y, z + h - .1)
  for (let i = 0; i < N; i++) { const q = [p(0, i), p(0, i + 1), p(1, i + 1), p(1, i)], n = q[1].clone().sub(q[0]).cross(q[3].clone().sub(q[0])).normalize(); if (n.dot(q[0].clone().sub(o)) < 0) n.negate(); cuad('luz', q, n, [[0, 0], [1, 0], [1, 1], [0, 1]], '#dfe0d6'); barra('metal', q[0], q[3], .012, c, 4); barra('metal', q[3], q[2], .016, c, 4); const w = q[2].clone().sub(q[3]).cross(t.clone().sub(q[3])).normalize(); if (w.y < 0) w.negate(); tri('metal', [q[3], q[2], t], w, [[0, 0], [1, 0], [.5, 1]], c) }
  b(h - .12, h, .03, 6); alumbra(o)
}
const giroM = (x, y, g, l) => { const a = g * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return marco([x - c * l / 2, y - s * l / 2], [x + c * l / 2, y + s * l / 2], [s, -c]) }
function polideportivo(g, Q, H) {                            // porche con la puerta, rotulo, ventanales, entrada de la calle Triana y adornos de la nave
  const LAD = 'ladrillo', NAR = [1.32, 1.42, 1.3], MARR = '#4a372f', COLU = '#7d5548', ZOC = '#d9b094', Z = Q.z0, up = new T.Vector3(0, 1, 0), ab = up.clone().negate()
  const cara = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = marco(a, b, [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]), P = m.P; m.P = (u, z, d) => P(u, z + Z, d); m.dz = Z; return m }      // se mira de frente con a a la izquierda
  const F = cara(...Q.frente), S = cara(...Q.lado), en = (m, u, d) => [m.a[0] + m.t[0] * u - m.n[0] * d, m.a[1] + m.t[1] * u - m.n[1] * d], f = (u, d) => en(F, u, d), s = (u, d) => en(S, u, d), LF = F.L, LS = S.L, TE = Q.techo, AL = Q.alero
  const muro = (m, u0, u1, z0, z1, d = 0, gr = .3) => bloque(m, LAD, u0 === 0 ? -.012 : u0, u1 === m.L ? u1 + .012 : u1, z0, z1, d - gr, d, NAR)
  const plano = (pts, z, mt, n, c) => relleno([pts], t => tri(mt, t.map(p => V(p[0], p[1], z + Z)), n, t, c))
  const vent = (m, u0, u1, z0, z1, co, fi, d = -.12) => { cuad('vidrio', [m.P(u0, z0, d), m.P(u1, z0, d), m.P(u1, z1, d), m.P(u0, z1, d)], m.N, [[0, 0], [1, 0], [1, 1], [0, 1]], '#2a3338'); for (let i = 0; i <= co; i++) { const u = u0 + (u1 - u0) * i / co, e = i % co ? .022 : .045; caja(m, 'metal', Math.max(u0, u - e), Math.min(u1, u + e), z0, z1, d, d + .06, MARR) } for (let i = 0; i <= fi; i++) { const z = z0 + (z1 - z0) * i / fi, e = i % fi ? .02 : .045; caja(m, 'metal', u0, u1, Math.max(z0, z - e), Math.min(z1, z + e), d, d + .055, MARR) } }
  const col = (p, z0, z1) => { barra('metal', V(p[0], p[1], Z + z0), V(p[0], p[1], Z + z1), .165, COLU, 18); barra('metal', V(p[0], p[1], Z + z1 - .06), V(p[0], p[1], Z + z1), .18, '#cfc8bd', 18) }
  const hoja = (m, u0, u1, z0, z1, lado) => { caja(m, 'metal', u0, u1, z0, z1, -.1, -.05, MARR); for (const [a, b, c, e] of [[u0, u0 + .05, z0, z1], [u1 - .05, u1, z0, z1], [u0, u1, z1 - .05, z1], [u0, u1, z0, z0 + .1]]) caja(m, 'metal', a, b, c, e, -.05, -.03, '#3e2c25'); const k = lado ? u0 + .2 : u1 - .32; caja(m, 'metal', k, k + .12, z0 + .55, z0 + 1.7, -.05, -.035, '#5a4339'); barra('metal', m.P(k + .06, z0 + .7, .01), m.P(k + .06, z0 + 1.55, .01), .014, '#2b2420', 6) }
  const suelo = (m, u) => H(...en(m, u, -.4)) - Z - .35
  // --- frente a la plaza ---
  muro(F, 0, LF, TE, AL - .1); muro(F, 0, 7, -.25, .78); muro(F, 3.94, 4.58, .78, TE); muro(F, 7, 7.5, -.25, TE); muro(F, 7.5, 8.05, -.25, .66); caja(F, LAD, .03, 7.02, .78, .8, -.3, .03, NAR)
  caja(F, 'revoco_blanco', 0, 7, .78, .83, -.32, .06, '#d8cfc0'); caja(F, 'revoco', 0, 8.05, suelo(F, 0), -.2, -.3, .02, ZOC); barra('metal', F.P(4.27, -.5, .08), F.P(4.27, AL - .15, .08), .05, MARR, 8)
  vent(F, .35, 3.94, .83, TE, 4, 5, -.32); vent(F, 4.58, 7, .83, TE, 3, 5); col(f(.2, .2), .83, TE)
  { const [u0, u1, z0, z1] = Q.rotulo, c = document.createElement('canvas'); c.width = 2048; c.height = 272; const x = c.getContext('2d'); x.fillStyle = '#2c211e'; x.fillRect(0, 0, 2048, 272); x.fillStyle = '#efece6'; x.font = '700 214px "Arial Narrow", "Liberation Sans Narrow", Arial, sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'center'; const an = x.measureText('POLIDEPORTIVO MUNICIPAL').width; x.setTransform(1960 / an, 0, 0, 1, 1024, 0); x.fillText('POLIDEPORTIVO MUNICIPAL', 0, 146)
    caja(F, 'metal', u0 - .02, u1 + .02, z0 - .02, z1 + .02, 0, .05, '#2c211e'); const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8; const w = new T.Mesh(new T.PlaneGeometry(u1 - u0, z1 - z0), new T.MeshStandardMaterial({ map: tx, roughness: .8 })); w.position.copy(F.P((u0 + u1) / 2, (z0 + z1) / 2, .058)); w.rotation.y = Math.atan2(F.N.x, F.N.z); w.receiveShadow = true; g.add(w) }
  // --- porche de la plaza ---
  const NE = Q.nave[0], N = cara(Q.frente[1], NE), G = 5.03, piso = [f(7.2, .02), f(LF, .02), NE, f(LF - .2, G), f(7.2, G)]
  muro(N, 0, N.L, TE, AL - .1); plano([f(0, 0), f(LF, 0), NE, f(0, G)], TE - .012, 'revoco', ab, [1.15, 1.13, 1.12]); plano(piso, 0, 'baldosa', up, '#f2dccb')
  bloque(F, 'baldosa', 8.05, LF, -.6, .004, -.02, .14, '#e8cdbb'); bloque(N, 'baldosa', -.14, N.L - .6, -.6, .004, -.02, .14, '#e8cdbb'); col(f(8.46, .25), 0, TE); col(f(12.5, .32), 0, TE)
  { const D = cara(f(7.22, .3), f(7.22, 2.62)), L = D.L; caja(D, 'metal', 0, L, -.02, 2.4, -.16, -.12, '#1c1613'); hoja(D, .1, L / 2 - .01, .02, 2.38, 0); hoja(D, L / 2 + .01, L - .06, .02, 2.38, 1); vent(D, 0, L, 2.4, TE, 2, 2, -.08); caja(D, 'metal', 0, .1, 0, TE, -.1, 0, MARR); caja(D, 'metal', L - .06, L, 0, TE, -.1, 0, MARR); caja(D, 'metal', 0, L, 2.36, 2.44, -.1, 0, MARR) }      // la puerta de entrada
  muro(cara(f(7.2, 2.62), f(9.52, 2.72)), 0, 2.32, 0, TE); { const m = cara(f(9.52, 2.72), f(9.52, 3.95)); muro(m, 0, .12, 0, TE); muro(m, .12, m.L, 0, .72); caja(m, 'revoco_blanco', .1, m.L, .72, .77, -.2, .04, '#d8cfc0'); vent(m, .12, m.L, .77, TE, 1, 5) }
  muro(cara(f(9.52, 3.95), f(10.75, 3.97)), 0, 1.23, 0, TE); { const m = cara(f(10.75, 3.97), f(10.75, G)); muro(m, 0, .1, 0, TE); muro(m, .1, m.L, 0, 1.33); caja(m, 'revoco_blanco', .08, .72, 1.33, 1.38, -.2, .04, '#d8cfc0'); vent(m, .1, .7, 1.38, TE, 1, 5); muro(m, .7, m.L, 1.33, TE) }
  // --- calle Triana ---
  muro(S, 0, LS, TE, AL - .1); muro(S, 0, 1.22, -.25, TE); muro(S, 1.22, 3.3, -.25, .58); muro(S, 6.85, 7.8, -.25, TE); muro(S, 11.35, 12, -.25, TE); muro(S, 12, LS, -.25, 1.82); muro(S, 15.53, 16.11, 1.82, TE); caja(S, 'revoco_blanco', 12, 15.53, 1.82, 1.86, -.2, .05, '#d8cfc0'); caja(S, 'revoco_blanco', 16.11, LS, 1.82, 1.86, -.3, .05, '#d8cfc0')
  vent(S, 12, 15.53, 1.86, TE, 3, 3); vent(S, 16.11, LS - .35, 1.86, TE, 3, 3); caja(S, 'metal', 7.8, 11.35, -.2, 1.68, -.2, -.1, '#5b4037'); for (const u of [7.8, 9.55, 11.3]) caja(S, 'metal', u, u + .05, -.2, 1.68, -.1, -.08, MARR); vent(S, 7.8, 11.35, 1.68, TE, 3, 3); barra('metal', S.P(.54, -1.2, .07), S.P(.54, AL - .15, .07), .05, MARR, 8)
  { const b = u => suelo(S, u); caja(S, 'revoco', 0, 3.3, Math.min(b(0), b(3)), -.24, -.3, .02, ZOC); bloque(S, 'revoco', 3.3, 3.6, b(3), -.46, -.32, .02, ZOC); caja(S, 'revoco', 6.85, LS, Math.min(b(6.85), b(LS)), -.2, -.3, .02, ZOC); col(s(3.42, .16), -.46, TE)
    const R = s(6.85, .45), K = s(2.46, 1.6), I = s(.72, 1.6), at = cara(K, R), pu = cara(I, K), zb = H(...s(5, -.3)) - Z + .03; plano([s(.3, 0), s(6.85, 0), R, K, I], TE - .012, 'revoco', ab, [1.15, 1.13, 1.12]); plano([s(.72, 0), s(3.6, 0), s(3.6, 1.35), K, I], -.45, 'baldosa', up, '#f2dccb'); plano([s(3.6, 0), s(6.85, 0), R, s(3.6, 1.35)], zb, 'baldosa', up, '#f2dccb')
    muro(at, 0, at.L + .3, zb - .3, 1.8); muro(at, 0, .08, 1.8, TE); muro(at, at.L - .45, at.L + .3, 1.8, TE); caja(at, 'revoco_blanco', .05, at.L - .42, 1.8, 1.85, -.2, .05, '#d8cfc0'); vent(at, .08, at.L - .45, 1.85, TE, 5, 3); caja(at, 'revoco', 1.2, at.L + .3, zb - .3, -.24, -.2, .015, ZOC)
    muro(pu, 0, .12, -.45, TE); muro(pu, 1.22, pu.L, -.45, TE); muro(pu, .12, 1.22, 3.4, TE); caja(pu, 'metal', .1, 1.24, -.48, 2.06, -.16, -.12, '#1c1613'); hoja(pu, .12, .67, -.43, 2.02, 0); hoja(pu, .67, 1.22, -.43, 2.02, 1); vent(pu, .12, 1.22, 2.04, 3.4, 2, 1, -.08); muro(cara(s(1.22, .3), I), 0, Math.hypot(.5, 1.3), -.45, TE)      // entrada lateral
    const n = Math.max(2, Math.round((-.45 - zb) / .19)); for (let i = 1; i < n; i++) { const h = -.45 - (-.45 - zb) * i / n, u = 3.6 + (i - 1) * .3; const q = en(S, 0, 0); caja(S, 'baldosa', u, u + .32, zb - .2, h, -1.3, -.05, '#e8cdbb') } const c0 = marco(s(3.6, 1.35), s(3.6, 0), [S.t[0], S.t[1]]); cuad('baldosa', [c0.P(0, zb + Z - .2, 0), c0.P(c0.L, zb + Z - .2, 0), c0.P(c0.L, Z - .45, 0), c0.P(0, Z - .45, 0)], c0.N, [[0, 0], [1, 0], [1, 1], [0, 1]], '#e8cdbb') }
  for (const [m, a, b] of [[S, 0, LS + .3], [F, -.3, LF + .3], [N, -.3, N.L]]) bloque(m, 'metal', a, b, AL - .16, AL + .1, .2, .36, '#43302b')
  // --- nave: pilastras, faja blanca, cornisa y cristales ---
  const [n0, n1, n2, n3] = Q.nave, PIL = '#855a4e', COR = '#6e483f', E = Q.nave_alero
  for (const [m, k, baja, ve] of [[cara(n0, n3), 8, 1, 0], [cara(n1, n0), 3, 0, 0], [cara(n2, n1), 8, 0, 1]]) { const p = (m.L - 1.02) / k
    for (let i = 0; i <= k; i++) { let z = 3.5; if (baja) z = H(...en(m, i * p + .5, -.4)) - Z - .4; else if (k === 3 && i === 3) z = -.1; caja(m, 'revoco', i * p, i * p + 1.02, z, 9.26, 0, .1, PIL) }
    caja(m, 'revoco', -.1, m.L + .1, 9.2, 9.92, 0, .16, '#e6e1da'); caja(m, 'revoco', -.1, m.L + .1, 9.5, 9.56, .16, .175, '#c9c2b8'); for (const [a, b, d] of [[9.9, 10.27, .2], [10.25, 10.57, .29], [10.55, E - (k === 8 ? .12 : 0), .37]]) caja(m, 'revoco', -d + .1, m.L + d - .1, a, b, 0, d, COR)
    if (ve) for (let i = 0; i < k; i++) { const c = 1.02 + i * p + (p - 1.02) / 2; caja(m, 'liso', c - .78, c + .78, 6.65, 8.5, 0, .03, '#8f8f86'); for (let a = 0; a <= 6; a++) caja(m, 'liso', c - .78 + a * .25, c - .72 + a * .25, 6.65, 8.5, .03, .05, '#cdb9a6'); for (let a = 0; a <= 7; a++) caja(m, 'liso', c - .78, c + .78, 6.65 + a * .256, 6.7 + a * .256, .03, .05, '#cdb9a6') }
    if (k === 3) { const C = Q.nave_cumbre - .1, M = m.L / 2; for (const [a, b] of [[0, M], [m.L, M]]) for (const [d, h] of [[.2, .85], [.32, .42]]) { const w = Math.sign(b - a), q = [[a - w * .05, E], [b, C], [b, C - h], [a + w * h * 1.9, E]]; relleno([q], t => tri('revoco', t.map(v => m.P(v[0], v[1], d)), m.N, t, COR)); cuad('revoco', [m.P(q[3][0], q[3][1], 0), m.P(q[2][0], q[2][1], 0), m.P(q[2][0], q[2][1], d), m.P(q[3][0], q[3][1], d)], ab, [[0, 0], [1, 0], [1, 1], [0, 1]], COR) } } }
}
function bar(g, B, H) {                                      // Bar Hornija: toldo, barriles y terraza
  const l = Math.hypot(B.b[0] - B.a[0], B.b[1] - B.a[1]), t = [(B.b[0] - B.a[0]) / l, (B.b[1] - B.a[1]) / l], n = [t[1], -t[0]], m = marco(B.a, B.b, n), Z = (u, d) => H(B.a[0] + t[0] * u + n[0] * d, B.a[1] + t[1] * u + n[1] * d), up = new T.Vector3(0, 1, 0)
  { const [u0, u1] = B.toldo, z = Z((u0 + u1) / 2, .8), D = .95, za = z + 2.98, zb = z + 2.68, R = '#b3202a', nn = m.N.clone().multiplyScalar(.3).add(up).normalize()
    for (const [q, s] of [[0, 1], [-.015, -1]]) cuad('liso', [m.P(u0, za + q, .02), m.P(u1, za + q, .02), m.P(u1, zb + q, D), m.P(u0, zb + q, D)], nn.clone().multiplyScalar(s), [[0, 0], [6, 0], [6, 1], [0, 1]], R)
    bloque(m, 'liso', u0, u1, za - .02, za + .09, 0, .12, '#e9e5dc'); bloque(m, 'metal', u0, u1, zb - .03, zb + .03, D - .03, D + .01, '#e9e5dc'); for (const u of [u0 + .15, u1 - .15]) barra('metal', m.P(u, z + 2.6, .03), m.P(u, zb - .03, D - .04), .014, '#d9d5cc', 5)
    const c = document.createElement('canvas'); c.width = 2048; c.height = 80; const x = c.getContext('2d'); x.fillStyle = R; x.fillRect(0, 0, 2048, 80); x.fillStyle = '#f4f0e8'; x.fillRect(0, 0, 2048, 7); x.font = 'italic 700 54px system-ui,sans-serif'; x.letterSpacing = '4px'; x.textBaseline = 'middle'; x.fillText('BAR HORNIJA', 60, 46)
    const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8; const w = new T.Mesh(new T.PlaneGeometry(u1 - u0, .25), new T.MeshStandardMaterial({ map: tx, roughness: .9, side: T.DoubleSide })); w.position.copy(m.P((u0 + u1) / 2, zb - .14, D + .012)); w.rotation.y = Math.atan2(m.N.x, m.N.z); w.castShadow = w.receiveShadow = true; g.add(w) }
  caja(m, 'liso', 5.32, 5.55, Z(5.4, .3) + 1.85, Z(5.4, .3) + 2.2, 0, .02, '#2456a4'); caja(m, 'liso', 5.39, 5.48, Z(5.4, .3) + 1.93, Z(5.4, .3) + 2.12, .02, .024, '#f1efe9')
  { const z = Z(3.5, .3); caja(m, 'liso', 3.1, 3.88, z + .3, z + 1.18, -.03, .005, '#26282a') }
  for (const [u, d] of B.barriles) cosa('barril', () => { const z = Z(u, d), p = h => m.P(u, z + h, d); for (const [a, b, r] of [[0, .2, .265], [.2, .7, .3], [.7, .9, .265]]) barra('madera', p(a), p(b), r, '#9a9184', 14); for (const a of [.04, .2, .66, .82]) barra('metal', p(a), p(a + .045), a > .1 && a < .7 ? .307 : .273, '#6f6a62', 14); barra('madera', p(.86), p(.905), .255, '#a89f90', 14); relleno([[...Array(14)].map((_, i) => [Math.cos(i * .4488) * .265, Math.sin(i * .4488) * .265])], q => tri('madera', q.map(v => m.P(u + v[0], z + .905, d + v[1])), up, q, '#a89f90')) })
  const silla = (...q) => cosa('silla', () => silla1(...q)), silla1 = (u, d, gi, z) => { const o = m.P(u, 0, d), e = gi * Math.PI / 180, c = [n[0] * Math.cos(e) - t[0] * Math.sin(e), n[1] * Math.cos(e) - t[1] * Math.sin(e)], s = giroM(o.x, -o.z, Math.atan2(-c[0], -c[1]) * 180 / Math.PI, .46), T1 = '#4a3f38', M1 = '#1f1d1c'      // sillon de terraza de tubo y trenzado
    bloque(s, 'liso', .02, .44, z + .42, z + .45, -.21, .21, T1); bloque(s, 'liso', .03, .43, z + .55, z + .84, .2, .22, T1); for (const a of [.02, .44]) { barra('metal', s.P(a, z, -.22), s.P(a, z + .64, -.17), .012, M1, 5); barra('metal', s.P(a, z, .27), s.P(a, z + .86, .21), .012, M1, 5); barra('metal', s.P(a, z + .64, -.18), s.P(a, z + .66, .22), .014, M1, 5); barra('metal', s.P(a, z + .42, -.2), s.P(a, z + .42, .22), .01, M1, 4) } barra('metal', s.P(.02, z + .86, .21), s.P(.44, z + .86, .21), .012, M1, 5) }
  const mesa = (...q) => cosa('mesa', () => mesa1(...q)), mesa1 = (u, d, z) => { bloque({ ...m, L: m.L }, 'liso', u - .35, u + .35, z + .71, z + .735, d - .35, d + .35, '#d8d4cb'); for (const a of [-.29, .29]) for (const b of [-.29, .29]) barra('metal', m.P(u + a, z, d + b), m.P(u + a, z + .71, d + b), .014, '#1f1d1c', 5); for (const a of [-.29, .29]) barra('metal', m.P(u + a, z + .66, d - .29), m.P(u + a, z + .66, d + .29), .012, '#1f1d1c', 4) }
  for (const [u, d] of B.mesas) mesa(u, d, Z(u, d)); for (const [u, d, gi] of B.sillas) silla(u, d, gi, Z(u, d)); for (const [u, d] of B.pilas) for (let i = 0; i < 6; i++) silla(u, d, 0, Z(u, d) + i * .115); { const [u, d] = B.mesas_apiladas; for (let i = 0; i < 3; i++) mesa(u, d, Z(u, d) + i * .09) }
}
function mobiliario(g, E, H) {
  const M = E.mob, cristo = new T.Group(); g.add(cristo); g.userData.cristo = cristo; for (const a of M.arboles) arbol(a[0] > 200 ? cristo : g, H, a); M.farolas.forEach(([x, y, h], i) => farolaFundicion(x, y, H(x, y), h, i === M.farolas.length - 1 ? 1.05 : 0))
  M.bancos.forEach(([x, y, gi, sube = 0], i) => cosa('banco', () => { const z = H(x, y) + sube, m = giroM(x, y, i ? gi + 180 : gi, 1.7), c = '#5b3d2c'     // miran a la fuente
    for (const d of [-.2, -.09, .02, .13]) bloque(m, 'madera', 0, 1.7, z + .41, z + .445, d, d + .085, c); for (const k of [.54, .66, .78]) bloque(m, 'madera', 0, 1.7, z + k, z + k + .085, -.27 - (k - .5) * .16, -.235 - (k - .5) * .16, c)
    for (const u of [.12, 1.55]) { barra('metal', m.P(u, z, .2), m.P(u, z + .41, .17), .02, HIERRO); barra('metal', m.P(u, z, -.26), m.P(u, z + .41, -.2), .02, HIERRO); barra('metal', m.P(u, z + .41, -.2), m.P(u, z + .86, -.34), .02, HIERRO); barra('metal', m.P(u, z + .4, -.22), m.P(u, z + .4, .22), .018, HIERRO) } }))
  for (const [x, y, r, h, k] of M.mirador) { const z = H(x, y)      // chimeneas del mirador
    if (k === 'contenedor') { const m = giroM(x, y, -72, r * 2); bloque(m, 'metal', 0, r * 2, z + .1, z + h - .14, -.42, .42, '#4f7a52'); bloque(m, 'metal', -.03, r * 2 + .03, z + h - .14, z + h, -.47, .47, '#3f6b45'); for (const u of [.12, r * 2 - .12]) for (const v of [-.32, .32]) bloque(m, 'metal', u - .05, u + .05, z - .02, z + .1, v - .05, v + .05, '#2c2c2c'); continue }
    if (k.startsWith('pilar')) {                            // chimenea cuadrada de bodega, junto al pretil
      const m = giroM(x, y, 28, r * 2), b = k === 'pilar', l = k === 'pilar_ladrillo', mt = b ? 'piedra' : l ? 'ladrillo_mixto' : 'cemento', c = b ? '#e6dcc6' : l ? '#ffffff' : '#d9d5cb'
      bloque(m, mt, 0, r * 2, z - 1.2, z + h - .12, -r, r, c); bloque(m, l ? 'ladrillo_mixto' : b ? 'cemento' : 'ladrillo_mixto', -.06, r * 2 + .06, z + h - .12, z + h, -r - .06, r + .06, b ? '#cfc6b4' : '#ffffff'); continue }
    if (k === 'ladrillo') { barra('piedra', V(x, y, z - .4), V(x, y, z + .75), r + .06, '#e6dcc6', 12); barra('ladrillo_mixto', V(x, y, z + .75), V(x, y, z + h), r, '#ffffff', 14) }
    else { barra('piedra', V(x, y, z - .4), V(x, y, z + h * .45), r + .12, '#e6dcc6', 9); barra('piedra', V(x, y, z + h * .45), V(x, y, z + h * .78), r * .78, '#e6dcc6', 9); barra('revoco_blanco', V(x, y, z + h * .78), V(x, y, z + h), r * .52, '#efe9dc', 10) } }
  { const [x, y] = M.farolas[M.farolas.length - 1], z = H(x, y); barra('piedra', V(x, y, z - .4), V(x, y, z + .55), 1.05, '#e6dcc6', 18) }
  for (const [x, y, sube = 0] of M.papeleras) cosa('papelera', () => { const z = H(x, y) + sube; barra('metal', V(x, y, z + .28), V(x, y, z + .8), .17, '#5d6461', 12); for (const s of [-.2, .2]) barra('metal', V(x + s, y, z), V(x + s, y, z + .85), .018, '#3a3f3d') })
  for (const [x, y, gi] of M.fuentes) { const z = H(x, y), m = giroM(x, y, gi - 90, .8), P = '#e0d5c0', q = z - .1      // pilar de piedra con pila y bola
    bloque(m, 'sillar', -.12, .92, q, z + .14, -.75, .72, '#cfc4b0'); bloque(m, 'sillar', 0, .8, q, z + 1.95, -.4, .1, P); bloque(m, 'sillar', -.06, .86, z + 1.95, z + 2.08, -.46, .16, '#eadfca'); bloque(m, 'sillar', .14, .66, z + 2.08, z + 2.17, -.32, .02, P)
    const arcoP = (a, b, z0) => [...Array(13)].map((_, i) => { const t = Math.PI * i / 12; return m.P(.4 - Math.cos(t) * a, z0, .1 + Math.pow(Math.sin(t), .7) * b) }), nor = (p, s) => p.clone().sub(m.P(.4, 0, .1)).setY(0).normalize().multiplyScalar(s)
    for (let i = 0; i < 12; i++) { const e0 = arcoP(.45, .6, q), e1 = arcoP(.45, .6, z + .5), d1 = arcoP(.35, .49, z + .5), d0 = arcoP(.35, .49, z + .36), Y = new T.Vector3(0, 1, 0), U = [[i * .1, 0], [i * .1 + .1, 0], [i * .1 + .1, .5], [i * .1, .5]], c = (k, w) => w[i + k]
      cuad('sillar', [c(0, e0), c(1, e0), c(1, e1), c(0, e1)], nor(c(0, e0).clone().add(c(1, e0)).multiplyScalar(.5), 1), U, P); cuad('sillar', [c(0, e1), c(1, e1), c(1, d1), c(0, d1)], Y, U, P); cuad('sillar', [c(0, d0), c(1, d0), c(1, d1), c(0, d1)], nor(c(0, d0).clone().add(c(1, d0)).multiplyScalar(.5), -1), U, '#a59c8a'); cuad('vidrio', [c(0, d0), c(1, d0), m.P(.4, z + .36, .1), m.P(.4, z + .36, .1)], Y, U, '#2f3b3a') }
    { const N = [[.3, 0], [.2, .05], [.13, .11], [.085, .18]]; for (let k = 0; k < 3; k++) { const [a, h0] = N[k], [b, h1] = N[k + 1], g = (r, h, sx, sy) => m.P(.4 + r * sx, z + 2.17 + h, -.15 + r * .75 * sy); for (const [x0, y0, x1, y1, nu, nd] of [[-1, 1, 1, 1, 0, 1], [1, 1, 1, -1, 1, 0], [1, -1, -1, -1, 0, -1], [-1, -1, -1, 1, -1, 0]]) cuad('sillar', [g(a, h0, x0, y0), g(a, h0, x1, y1), g(b, h1, x1, y1), g(b, h1, x0, y0)], m.U.clone().multiplyScalar(nu).addScaledVector(m.N, nd).add(new T.Vector3(0, 1, 0)).normalize(), [[0, 0], [.3, 0], [.3, .1], [0, .1]], P) } }
    barra('metal', m.P(.4, z + 1.0, .1), m.P(.4, z + .97, .26), .016, '#8f7a4a'); const o = m.P(.4, z + 2.49, -.15); for (let i = 0; i < 7; i++) { const a = -1.5708 + i * .4488, b = a + .4488; for (let k = 0; k < 14; k++) { const s = (t, u) => new T.Vector3(Math.cos(t) * Math.cos(u), Math.sin(t), Math.cos(t) * Math.sin(u)), v = [s(a, k * .4488), s(b, k * .4488), s(b, (k + 1) * .4488), s(a, (k + 1) * .4488)], n = v[0].clone().add(v[1]).add(v[2]).add(v[3]).normalize(); cuad('sillar', v.map(w => w.multiplyScalar(.19).add(o)), n, [[0, 0], [.1, 0], [.1, .1], [0, .1]], P) } } }
  const r = azar(77); for (const [x, y, gi] of M.jardineras) { const z = H(x, y), m = giroM(x, y, gi, 1.4); bloque(m, 'cemento', 0, 1.4, z - .05, z + .36, -.2, .2, '#f4efe4'); caja(m, 'tierra', .06, 1.34, z + .3, z + .375, -.15, .15, '#7a6248')
    hojas(g, 170, (i, d, tinte) => { d.position.copy(m.P(.08 + r() * 1.24, z + .38 + r() * .24, (r() - .5) * .3)); const e = .03 + .035 * r(); d.scale.set(e * 1.3, e * .8, e); d.rotation.set(r() * 3, r() * 6, 0); const f = r(); tinte(f < .55 ? col.setHSL(.28, .4, .1 + r() * .1) : f < .8 ? col.set('#e0591f') : col.set('#b0285a')) }) }
}
// Parque del Cristo: juegos, cancha, cruz, fuente y bascula
function parque(g, Q, H) {
  const gr = g.userData.cristo, HI = '#2f3331', P0 = '#d9dde4', lado = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return marco(a, b, [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]) }
  const bola = (o, r, c, mat = 'sillar') => { for (let i = 0; i < 6; i++) for (let k = 0; k < 10; k++) { const s = (t, u) => new T.Vector3(Math.cos(t) * Math.cos(u), Math.sin(t), Math.cos(t) * Math.sin(u)), a = -1.5708 + i * .5236, b = a + .5236, u = k * .62832, v = u + .62832, q = [s(a, u), s(b, u), s(b, v), s(a, v)]; cuad(mat, q.map(p => p.clone().multiplyScalar(r).add(o)), s(a + .26, u + .31), [[0, 0], [0, .1], [.1, .1], [.1, 0]], c) } }
  for (const l of Q.murete) for (let i = 0; i + 1 < l.length; i++) { const m = lado(l[i], l[i + 1]), z = Math.min(H(...l[i]), H(...l[i + 1])); bloque(m, 'piedra', -.1, m.L + .1, z - .2, z + .62, -.2, .2, '#f1e6cc'); bloque(m, 'sillar', -.12, m.L + .12, z + .62, z + .7, -.23, .23, P0) }
  // bordillo del parque
  Q.suelo.forEach((a, i) => { const b = Q.suelo[(i + 1) % Q.suelo.length], m = lado(a, b), z0 = H(...a), z1 = H(...b); cuad('cemento', [m.P(0, z0 - .1), m.P(m.L, z1 - .1), m.P(m.L, z1 + .1), m.P(0, z0 + .1)], m.N, [[0, 0], [m.L, 0], [m.L, .2], [0, .2]], '#d9d6cf'); cuad('cemento', [m.P(0, z0 - .1), m.P(m.L, z1 - .1), m.P(m.L, z1 + .1), m.P(0, z0 + .1)], m.N.clone().negate(), [[0, 0], [m.L, 0], [m.L, .2], [0, .2]], '#d9d6cf') })
  // bascula: losa con marco de acero y dos juntas
  { const B = Q.bascula, c = '#6d7274', raya = (a, b, w = .07) => { const m = lado(a, b), z = Math.max(H(...a), H(...b)); bloque(m, 'liso', 0, m.L, z - .02, z + .045, -w, w, c) }, mez = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    B.forEach((a, i) => raya(a, B[(i + 1) % 4])); for (const t of [.36, .62]) raya(mez(B[0], B[1], t), mez(B[3], B[2], t), .03) }
  // fuente: pared con remate curvo, tres bolas, pilon y bancos de piedra
  { const m = lado(...Q.fuente_pared), L = m.L, z = Math.min(H(213.3, 28.6), H(218, 29)), s = []; for (let k = 0; k <= 20; k++) { const u = L * k / 20, t = Math.abs(u / L - .5) * 2; s.push([u, z + 1.72 + (t < .42 ? .34 * Math.cos(t / .42 * 1.5708) : 0)]) }
    losa(m, 'sillar', [[0, z - .4], [L, z - .4], ...s.slice().reverse()], null, -.22, .22, '#d6dae2'); for (let k = 0; k < 20; k++) { const [a, b] = [s[k], s[k + 1]]; const p = (q, d, h) => m.P(q[0], q[1] + h, d); cuad('sillar', [p(a, -.28, .08), p(b, -.28, .08), p(b, .28, .08), p(a, .28, .08)], new T.Vector3(0, 1, 0), [[0, 0], [.2, 0], [.2, .5], [0, .5]], P0); for (const d of [-1, 1]) cuad('sillar', [p(a, .28 * d, 0), p(b, .28 * d, 0), p(b, .28 * d, .08), p(a, .28 * d, .08)], m.N.clone().multiplyScalar(d), [[0, 0], [.2, 0], [.2, .08], [0, .08]], P0) }
    for (const [u, h] of [[.22, 1.72], [L / 2, 2.06], [L - .22, 1.72]]) bola(m.P(u, z + h + .2), .14, P0)
    const pila = (a, b, h, d) => { bloque(m, 'sillar', a, b, z - .4, z + h, d - .14, d, '#cfd4dd'); bloque(m, 'sillar', a, a + .14, z - .4, z + h, .22, d - .14, '#cfd4dd'); bloque(m, 'sillar', b - .14, b, z - .4, z + h, .22, d - .14, '#cfd4dd') }
    pila(-.1, L + .1, .74, 1.0); bloque(m, 'vidrio', .04, L - .04, z - .3, z + .62, .22, .86, '#3d5a5c'); for (const u of [L * .32, L * .68]) barra('metal', m.P(u, z + 1.12, .2), m.P(u, z + 1.06, .48), .02, '#8f7a4a')
    for (const [a, b] of [[-1.0, -.1], [L + .1, L + 1.05]]) { bloque(m, 'sillar', a, b, z - .4, z + .42, -.2, .75, '#cfd4dd'); bloque(m, 'sillar', a, b, z + .42, z + .85, -.2, .1, '#cfd4dd') } }
  // huecos de las casetas y bola del tejado
  for (const [q, dn, izq] of [[[[211.9, 26.7], [208.2, 26.0], [208.65, 23.75], [212.35, 24.45]], 1, 0], [[[222.65, 28.75], [218.95, 28.0], [219.4, 25.7], [223.1, 26.45]], 3, 1]]) { const z = Math.max(...q.map(p => H(...p))), n = lado(q[0], q[1]), d = lado(q[dn], q[(dn + 1) % 4])
    const u = n.L / 2 - .1; caja(n, 'liso', u - .6, u + .6, z + 1.05, z + 1.8, .0, .03, '#2a2c2d'); caja(n, 'sillar', u - .68, u + .68, z + .95, z + 1.05, 0, .1, P0); for (let k = -5; k <= 5; k++) barra('metal', n.P(u + k * .11, z + 1.05, .06), n.P(u + k * .11, z + 1.8, .06), .01, HI, 4)
    caja(d, 'liso', d.L / 2 - .42, d.L / 2 + .42, z, z + 2.0, 0, .04, '#54585a'); const c = q.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4], [0, 0]); bola(V(...c, z + 2.45 + .62 * 1.15 + .2), .16, P0) }
  for (const [a, b] of Q.barandilla) { const m = lado(a, b), z = t => H(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) + .1, n = Math.ceil(m.L / .16); for (let q = 0; q < n; q += 12) cosa('valla', () => { const e = Math.min(n, q + 12); for (const h of [.15, 1.0]) barra('metal', m.P(m.L * q / n, z(q / n) + h), m.P(m.L * e / n, z(e / n) + h), .025, '#d9dcdd', 6); for (let k = q; k < e + (e === n ? 1 : 0); k++) { const t = k / n; barra('metal', m.P(m.L * t, z(t) + (k % 12 ? .15 : 0)), m.P(m.L * t, z(t) + 1), k % 12 ? .009 : .025, '#d9dcdd', 4) } }) }
  // marquesina con tejadillo rojo
  { const [x, y, gi] = Q.marquesina, m = giroM(x, y, gi, 4.0), z = H(x, y) + .1; for (const u of [.15, 3.85]) for (const d of [-1.1, 1.1]) barra('metal', m.P(u, z, d), m.P(u, z + 2.35, d), .05, '#2e3338'); bloque(m, 'vidrio', .2, 3.8, z + .55, z + 1.9, -1.12, -1.08, '#5a666b'); bloque(m, 'ladrillo_mixto', .2, 3.8, z, z + .45, -1.2, -.8, '#ffffff'); bloque(m, 'sillar', .2, 3.8, z + .45, z + .53, -1.2, -.72, P0)
    const p = (u, d, h) => m.P(u, z + h, d), c = '#c06a5c'; for (const s of [-1, 1]) cuad('chapa', [p(-.3, 1.45 * s, 2.35), p(4.3, 1.45 * s, 2.35), p(4.3, 0, 2.85), p(-.3, 0, 2.85)], m.N.clone().multiplyScalar(s * .33).add(new T.Vector3(0, .94, 0)), [[0, 0], [4.6, 0], [4.6, 1.5], [0, 1.5]], c), cuad('liso', [p(-.3, 1.45 * s, 2.34), p(4.3, 1.45 * s, 2.34), p(4.3, 0, 2.84), p(-.3, 0, 2.84)], new T.Vector3(0, -1, 0), [[0, 0], [1, 0], [1, 1], [0, 1]], '#7d5a50') }
  // farolas de acero de dos brazos
  for (const [x, y, gi] of Q.farolas) cosa('farola', () => { const m = giroM(x, y, gi, 2.4), z = H(x, y) + .1; barra('metal', m.P(1.2, z), m.P(1.2, z + 6), .055, '#a9aeb1', 8); for (const s of [-1, 1]) { barra('metal', m.P(1.2, z + 5.95), m.P(1.2 + s * .75, z + 6.12), .025, '#a9aeb1', 6); bloque(m, 'liso', 1.2 + s * 1.0 - .3, 1.2 + s * 1.0 + .3, z + 6.1, z + 6.18, -.12, .12, '#8f9598'); bloque(m, 'luz', 1.2 + s * 1.0 - .26, 1.2 + s * 1.0 + .26, z + 6.08, z + 6.1, -.1, .1, '#ece7d6'); alumbra(m.P(1.2 + s, z + 6.0)) } })
  { const [x, y, gi] = Q.canasta, m = giroM(x, y, gi, 2), z = H(x, y) + .1; barra('metal', m.P(1, z, 0), m.P(1, z + 3.0, 0), .08, HI, 8); barra('metal', m.P(1, z + 2.95, 0), m.P(1, z + 3.3, 1.3), .06, HI, 6); bloque(m, 'liso', .1, 1.9, z + 2.9, z + 3.95, 1.3, 1.36, '#ece8d6'); for (const [a, b, c, d] of [[.1, 1.9, 2.9, 2.96], [.1, 1.9, 3.89, 3.95], [.1, .16, 2.9, 3.95], [1.84, 1.9, 2.9, 3.95], [.72, 1.28, 3.15, 3.2], [.72, 1.28, 3.55, 3.6], [.72, .77, 3.15, 3.6], [1.23, 1.28, 3.15, 3.6]]) bloque(m, 'liso', a, b, z + c, z + d, 1.36, 1.37, HI)
    for (let k = 0; k < 14; k++) { const a = k * .4488, b = a + .4488; barra('metal', m.P(1 + .225 * Math.cos(a), z + 3.05, 1.62 + .225 * Math.sin(a)), m.P(1 + .225 * Math.cos(b), z + 3.05, 1.62 + .225 * Math.sin(b)), .012, '#c4502c', 4) } }
  { const [x, y, gi] = Q.panel, m = giroM(x, y, gi, 1.4), z = H(x, y) + .1; barra('metal', m.P(.7, z), m.P(.7, z + 2.4), .09, '#8d9396', 8); bloque(m, 'liso', 0, 1.4, z + 2.3, z + 4.5, -.1, .1, '#54595c'); for (const d of [-.11, .1]) bloque(m, 'liso', .1, 1.3, z + 2.55, z + 4.4, d, d + .01, '#b9c6c9') }
  // farola grande de fundicion sobre peldanos redondos
  { const [x, y] = Q.farola_grande, z = H(x, y) + .1; for (const [r, h0, h1] of [[1.7, -.1, .18], [1.25, .18, .36], [.8, .36, .56]]) barra('sillar', V(x, y, z + h0), V(x, y, z + h1), r, '#dfe4ee', 24)
    cosa('farola', () => { farolaFundicion(x, y, z + .56, 5); for (let k = 0; k < 4; k++) { const a = k * 1.5708 + .4, c = Math.cos(a), s = Math.sin(a), h = z + .56 + 3.35, p = (r, q) => V(x + c * r, y + s * r, h + q); barra('metal', p(0, -.2), p(.45, -.05), .025, '#24302c', 6); barra('metal', p(.45, -.05), p(.62, .2), .02, '#24302c', 6); barra('luz', p(.62, .2), p(.62, .55), .11, '#e6e8e2', 6); barra('metal', p(.62, .55), p(.62, .68), .06, '#24302c', 6) } }, 1.7) }
  // vallita de colores de los juegos, con una entrada
  { const C = ['#4f9a52', '#c23a35', '#e0a62f', '#3c6fae'], R = Q.valla; let n = 0; R.forEach((a, i) => { const b = R[(i + 1) % R.length], m = lado(a, b), z = Math.max(H(...a), H(...b)) + .1; const abre = i === 1 ? [m.L * .68, m.L * .86] : [9e9, 0]; for (const [p, q] of abre[1] ? [[0, abre[0]], [abre[1], m.L]] : [[0, m.L]]) { const N = Math.max(1, Math.round((q - p) / 2.1)), w = (q - p) / N; for (let k = 0; k < N; k++) cosa('valla', () => { const p0 = p + k * w, p1 = p0 + w; for (const h of [.25, .65]) bloque(m, 'liso', p0, p1, z + h, z + h + .06, -.045, -.012, '#4f9a52'); for (let u = .08, c = 0; u < m.L; u += .17, c++) if (u >= p0 && u < p1 && !(u > abre[0] && u < abre[1])) bloque(m, 'liso', u - .055, u + .055, z + .08, z + .86, -.012, .012, C[(n + c) % 4]) }) } for (let u = .08; u < m.L; u += .17) n++ }) }
  // columpios y torres, sencillos
  const torre = (x, y, gi, techo, poste, tob) => { const m = giroM(x, y, gi, 1.4), z = H(x, y) + .11; for (const u of [0, 1.4]) for (const d of [-.7, .7]) barra('metal', m.P(u, z, d), m.P(u, z + 2.6, d), .055, poste, 8); bloque(m, 'madera', 0, 1.4, z + 1.05, z + 1.12, -.7, .7, '#a5774c'); for (const d of [-.7, .7]) bloque(m, 'liso', 0, 1.4, z + 1.2, z + 1.75, d - .02, d + .02, tob); const p = (u, d, h) => m.P(u, z + h, d), q = [[-.2, -.9], [1.6, -.9], [1.6, .9], [-.2, .9]]; q.forEach((a, i) => { const b = q[(i + 1) % 4], A = p(a[0], a[1], 2.55), B = p(b[0], b[1], 2.55), C = p(.7, 0, 3.2), N = B.clone().sub(A).cross(C.clone().sub(A)).normalize(); if (N.y < 0) N.negate(); tri('liso', [A, B, C], N, [[0, 0], [1, 0], [.5, 1]], techo); tri('liso', [A, B, C], N.clone().negate(), [[0, 0], [1, 0], [.5, 1]], techo) })
    const r = [p(1.4, -.25, 1.1), p(1.4, .25, 1.1), p(3.2, .25, .15), p(3.2, -.25, .15)], N = new T.Vector3(0, 1, 0); cuad('liso', r, N, [[0, 0], [1, 0], [1, 1], [0, 1]], '#dfe3e4'); cuad('liso', r, N.clone().negate(), [[0, 0], [1, 0], [1, 1], [0, 1]], '#dfe3e4'); for (const d of [-.25, .25]) barra('liso', p(1.4, d, 1.25), p(3.2, d, .28), .035, tob, 6); for (let h = .25; h < 1.05; h += .25) barra('metal', p(0, -.4, h), p(0, .4, h), .02, tob, 6) }
  torre(206.6, 20.3, 190, '#b8493f', '#6d4a3a', '#d9a441'); torre(210.6, 11.6, 10, '#4f9a52', '#4f9a52', '#c23a35'); torre(208.0, 10.6, 100, '#4f9a52', '#4f9a52', '#e0a62f')
  for (const [x, y, c] of [[203.4, 18.6, '#d5d8da'], [204.6, 17.6, '#b9c4d6']]) { const z = H(x, y) + .11; barra('metal', V(x, y, z), V(x, y, z + .35), .11, '#8d9396', 8); bola(V(x, y, z + .6), .28, c, 'liso') }
  // cruz de piedra
  { const [x, y] = Q.cruz, m = giroM(x, y, 50, 2), z = H(x, y) + .3, b = (w, a, c, d) => bloque(m, 'sillar', 1 - w / 2, 1 + w / 2, z + a, z + c, -d / 2, d / 2, '#cdd2db'); b(1.7, -.4, .18, 1.7); b(1.2, .18, .38, 1.2); b(.72, .38, 1.35, .72); b(.84, 1.35, 1.45, .84); b(.3, 1.45, 3.9, .24); b(1.05, 3.05, 3.33, .24) }
  // murete y setos del jardin
  Q.jardin.forEach((a, i) => { if (i === 2 || i === 5) return; const m = lado(Q.jardin[(i + 1) % Q.jardin.length], a), z = H(...a); bloque(m, 'piedra', -.05, m.L + .05, z - .3, z + .5, -.045, .3, '#f1e6cc') })
  { const m = lado(Q.jardin[0], Q.jardin[5]), z = H(...Q.jardin[5]); bloque(m, 'sillar', 0, m.L, z - .3, z + .32, -.25, .0, P0); bloque(m, 'sillar', .9, m.L - .5, z - .2, z + .16, 0, .4, P0) }
  const r = (() => { let s = 5; return () => (s = s * 16807 % 2147483647) / 2147483647 })(), mata = (x, y, z, l, w, h, gi, n) => hojas(gr, n, (i, d, tinte) => { const u = (r() - .5) * l, v = (r() - .5) * w, c = Math.cos(gi), s = Math.sin(gi); d.position.copy(V(x + u * c - v * s, y + u * s + v * c, z + r() * h)); const e = .05 + .04 * r(); d.scale.set(e * 1.4, e * .8, e); d.rotation.set(r() * 3, r() * 6, 0); tinte(col.setHSL(.25 + r() * .05, .4, .09 + r() * .09)) })
  for (const [a, b] of Q.setos) { const m = lado(a, b), z = H(...a) + .3; bloque(m, 'hierba', 0, m.L, z, z + .62, -.33, .33, '#5b7a45'); mata((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z + .1, m.L + .1, .78, .62, Math.atan2(b[1] - a[1], b[0] - a[0]), Math.round(m.L * 130)) }
  for (const [x, y, R] of Q.arbustos) mata(x, y, H(x, y) + .2, R * 1.7, R * 1.7, R * 1.6, 0, Math.round(R * 420))
  for (const [x, y] of Q.macetas) { const z = H(x, y) + .1, m = giroM(x, y, 12, 1.0); bloque(m, 'madera', 0, 1.0, z, z + .6, -.5, .5, '#a5825c'); bloque(m, 'tierra', .06, .94, z + .6, z + .62, -.44, .44, '#7a6248'); mata(x, y, z + .6, .8, .8, .4, 0, 130) }
  for (const [x, y, gi] of Q.bancos) cosa('banco', () => { const z = H(x, y) + (x > 199 ? .1 : 0), m = giroM(x, y, gi, 1.7), c = x > 199 ? '#cfd3d4' : '#5b3d2c'; for (const d of [-.2, -.09, .02, .13]) bloque(m, 'liso', 0, 1.7, z + .41, z + .44, d, d + .08, c); for (const k of [.54, .66, .78]) bloque(m, 'liso', 0, 1.7, z + k, z + k + .07, -.27 - (k - .5) * .16, -.235 - (k - .5) * .16, c); for (const u of [.12, 1.55]) { barra('metal', m.P(u, z, .2), m.P(u, z + .41, .17), .02, c); barra('metal', m.P(u, z, -.26), m.P(u, z + .41, -.2), .02, c); barra('metal', m.P(u, z + .41, -.2), m.P(u, z + .86, -.34), .02, c) }})
  for (const a of Q.arboles) arbol(gr, H, a)
}
// Calle Triana: muro de contencion con remate de bloque, dos escaleras y barandilla
function triana(g, Q, H) {
  const gr = new T.Group(); g.add(gr); let s0 = 0; const an = Q.ancho_escalera, BL = '#eef0f6'
  Q.muro.forEach((a, i) => {
    const b = Q.muro[i + 1]; if (!b) return
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = marco(a, b, [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]), alto = u => H(...[a[0] + m.t[0] * u - m.n[0] * .25, a[1] + m.t[1] * u - m.n[1] * .25]), bajo = u => alto(u) - (a[2] + (b[2] - a[2]) * u / l), S = s0; s0 += l
    const esc = Q.escaleras.map(e => e.map((v, k) => k === 1 ? v : v - S)).filter(e => e[0] > 0 && e[0] < l), ladr = i < Q.ladrillo_hasta, n = Math.ceil(l / 2), cortes = [...Array(n + 1)].map((_, k) => l * k / n); for (const [e, w] of esc) cortes.push(e, e + w); cortes.sort((p, q) => p - q)
    for (let k = 0; k + 1 < cortes.length; k++) { const u0 = cortes[k], u1 = cortes[k + 1]; if (u1 - u0 < .02) continue; const z = Math.max(alto(u0), alto(u1)), z0 = Math.min(bajo(u0), bajo(u1)) - .5, um = (u0 + u1) / 2, paso = esc.some(([e, w]) => um > e && um < e + w)
      if (paso) { bloque(m, 'cemento', u0, u1, z0, Math.min(alto(u0), alto(u1)) + .01, -.2, .2, '#d9d6cf'); continue }
      bloque(m, ladr ? 'ladrillo_nuevo' : 'piedra_clara', u0, u1, z0, ladr ? z + .85 : z + .02, -.2, .2, '#ffffff'); if (!ladr) { bloque(m, 'sillar', u0, u1, z + .02, z + .62, -.12, .12, BL); bloque(m, 'sillar', u0, u1, z + .62, z + .68, -.15, .15, BL) } }
    for (const [e, w, f] of esc) {
      const za = alto(e + w / 2), zb = H(...[a[0] + m.t[0] * (f + .3) + m.n[0] * .8, a[1] + m.t[1] * (f + .3) + m.n[1] * .8]), np = Math.max(4, Math.round((za - zb) / .17)), p = (f - e - w) / np
      bloque(m, 'cemento', e, e + w, zb - .6, za + .01, .2, an, '#d9d6cf'); for (let k = 0; k < np; k++) bloque(m, 'cemento', e + w + k * p, e + w + (k + 1) * p, zb - .6, za - (za - zb) * (k + 1) / np + .02, .2, an, k % 2 ? '#d9d6cf' : '#cfccc4')
      const d = an + .02, q = (u, h) => m.P(u, (u < e + w ? za : za - (za - zb) * (u - e - w) / (f - e - w)) + h, d); for (const h of [.35, .65, .95]) { barra('metal', q(e, h), q(e + w, h), .022, '#3d454b', 6); barra('metal', q(e + w, h), q(f, h), .022, '#3d454b', 6) } barra('metal', q(e, 0), q(e, .95), .025, '#3d454b', 6); for (let k = 0; k <= 4; k++) { const u = e + w + (f - e - w) * k / 4; barra('metal', q(u, 0), q(u, .95), .025, '#3d454b', 6) }
      for (const h of [.35, .65, .95]) barra('metal', m.P(e, za + h, .2), m.P(e, za + h, d), .022, '#3d454b', 6) }
  })
  for (const a of Q.arboles) arbol(gr, H, a)
  const r = azar(53); for (const [x, y, R] of Q.matas) { const z = H(x, y); hojas(gr, 420, (i, d, tinte) => { const e = .06 + .05 * r(); d.position.copy(V(x + (r() - .5) * 2 * R, y + (r() - .5) * 2 * R, z + r() * 1.6)); d.scale.set(e * 1.4, e * .8, e); d.rotation.set(r() * 3, r() * 6, 0); tinte(new T.Color().setHSL(.25 + .05 * r(), .4, .07 + .05 * r())) }) }
  for (const [x, y, gi] of Q.farola) cosa('farola', () => { const a = gi * Math.PI / 180; farola(x, y, H(x, y) + 5, [Math.sin(a), Math.cos(a)]); barra('cemento', V(x, y, H(x, y) - .2), V(x, y, H(x, y) + 5.2), .1, '#d8d4ca', 6) })
}
// Chimeneas: su sitio sale de la foto aerea (datos/chimeneas.json). La forma es sencilla: cana de ladrillo o de revoco, hueco del humo y losa encima
function chimeneas() {
  for (const [x, y, z, alto, gi, claro] of CHIM.chimeneas) {
    const n = [Math.cos(gi), Math.sin(gi)], t = [-n[1], n[0]], a = alto > .95 ? .27 : .2, h = a * .86, m = marco([x - t[0], y - t[1]], [x + t[0], y + t[1]], n), k = ((x * 7.3 + y * 3.1) % 1 + 1) % 1, v = .9 + .16 * k, mat = claro ? 'revoco' : 'ladrillo', co = claro ? [.78 * v, .72 * v, .62 * v] : [v, v * .97, v * .94], c1 = 1 - a, c2 = 1 + a, s = z + alto
    bloque(m, mat, c1, c2, z - .35, s - .2, -h, h, co); bloque(m, 'revoco', c1 - .025, c2 + .025, s - .26, s - .2, -h - .025, h + .025, [.6, .57, .52])
    bloque(m, 'liso', c1 + .05, c2 - .05, s - .2, s - .06, -h + .05, h - .05, '#1d1a18'); for (const u of [c1, c2 - .07]) for (const d of [-h, h - .07]) bloque(m, mat, u, u + .07, s - .2, s - .06, d, d + .07, co)
    bloque(m, 'revoco', c1 - .05, c2 + .05, s - .06, s, -h - .05, h + .05, claro ? [.84, .81, .75] : [.5, .4, .34])
    bloque(m, 'revoco', c1 - .03, c2 + .03, z + .02, z + .14, -h - .03, h + .03, [.62, .5, .42])      // encuentro con las tejas
  }
}
// Torre redonda del paseo: fuste de piedra algo mas ancho abajo, banda blanca con arquillos y tejadillo
function torreon([x, y, r], H) {
  const z = H(x, y), h = 13.2, hb = 1.95, n = 32, up = new T.Vector3(0, 1, 0), q = k => [Math.cos(k / n * 6.28319), Math.sin(k / n * 6.28319)], p = (c, R, w) => V(x + c[0] * R, y + c[1] * R, z + w), R1 = r * .93, t1 = h - hb
  for (let k = 0; k < n; k++) { const a = q(k), b = q(k + 1), N = V((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0).normalize(), u = [k * r * 6.28319 / n, (k + 1) * r * 6.28319 / n], anillo = (m, ra, rb, w0, w1, c) => cuad(m, [p(a, ra, w0), p(b, ra, w0), p(b, rb, w1), p(a, rb, w1)], N, [[u[0], w0], [u[1], w0], [u[1], w1], [u[0], w1]], c)
    anillo('piedra', r, R1, -1.5, t1, '#d9dce2'); const hueco = k % 4 < 2
    if (hueco) { anillo('revoco', R1, R1, t1, t1 + .85, '#e6e2d8'); const w = k % 4 ? [.18, 0] : [0, .18], c0 = t1 + 1.55; cuad('liso', [p(a, R1 - .3, t1 + .8), p(b, R1 - .3, t1 + .8), p(b, R1 - .3, h), p(a, R1 - .3, h)], N, [[0, 0], [1, 0], [1, 1], [0, 1]], '#4d4a44'); cuad('revoco', [p(a, R1, c0 - (k % 4 ? 0 : .22)), p(b, R1, c0 - (k % 4 ? .22 : 0)), p(b, R1, h), p(a, R1, h)], N, [[u[0], c0], [u[1], c0], [u[1], h], [u[0], h]], '#e6e2d8'); cuad('revoco', [p(a, R1 - .3, t1 + .85), p(b, R1 - .3, t1 + .85), p(b, R1, t1 + .85), p(a, R1, t1 + .85)].reverse(), up, [[0, 0], [1, 0], [1, 1], [0, 1]], '#cfcabd'); if (!(k % 4)) lado(a, 1); else lado(b, -1) }
    else anillo('revoco', R1, R1, t1, h, '#e6e2d8')
    cuad('t_roja', [p(a, R1 + .16, h - .02), p(b, R1 + .16, h - .02), p(b, R1 + .16, h + .12), p(a, R1 + .16, h + .12)], N, [[u[0], 0], [u[1], 0], [u[1], .14], [u[0], .14]]); tri('t_roja', [p(a, R1 + .16, h + .12), p(b, R1 + .16, h + .12), V(x, y, z + h + .8)], N.clone().multiplyScalar(.4).add(up).normalize(), [[u[0], 0], [u[1], 0], [(u[0] + u[1]) / 2, 2]]) }
  function lado(c, s) { const N = V(-c[1] * s, c[0] * s, 0), w = [p(c, R1 - .3, t1 + .85), p(c, R1, t1 + .85), p(c, R1, h - .2), p(c, R1 - .3, h - .2)]; for (const v of [w, [...w].reverse()]) cuad('revoco', v, N, [[0, 0], [.3, 0], [.3, 1], [0, 1]], '#d8d3c7') }
}
// Paseo empedrado bajo la Ronda de Sanchuelo: muro con puertas de bodega, poyos, escalera, caseta y farolas
function ronda(g, Q, H) {
  const gr = new T.Group(); g.add(gr); const up = new T.Vector3(0, 1, 0), PI = '#cdd2dc', COR = '#d6d2c8', L = Q.muro, S = [0]; for (let i = 0; i + 1 < L.length; i++) S.push(S[i] + Math.hypot(L[i + 1][0] - L[i][0], L[i + 1][1] - L[i][1]))
  const en = (s, d) => { let i = 0; while (i < L.length - 2 && s > S[i + 1]) i++; const l = S[i + 1] - S[i], tx = (L[i + 1][0] - L[i][0]) / l, ty = (L[i + 1][1] - L[i][1]) / l, u = s - S[i]; return [L[i][0] + tx * u - ty * d, L[i][1] + ty * u + tx * d] }
  const proy = p => { let m = [1e9, 0]; for (let i = 0; i + 1 < L.length; i++) { const l = S[i + 1] - S[i], tx = (L[i + 1][0] - L[i][0]) / l, ty = (L[i + 1][1] - L[i][1]) / l, u = Math.max(0, Math.min(l, (p[0] - L[i][0]) * tx + (p[1] - L[i][1]) * ty)), d = Math.hypot(p[0] - L[i][0] - tx * u, p[1] - L[i][1] - ty * u); if (d < m[0]) m = [d, S[i] + u] } return m[1] }
  const E0 = Q.escalera, eb = proy(E0.b), ec = proy(E0.c), alto = s => H(...en(s, -.45)), bajo = s => H(...en(s, .45)), cima = s => alto(s) + .95 + .2 * Math.min(1, s / 5), marca = (a, b) => { const A = en(b, 0), B = en(a, 0), l = Math.hypot(B[0] - A[0], B[1] - A[1]); return marco(A, B, [(B[1] - A[1]) / l, -(B[0] - A[0]) / l]) }      // mirando el muro desde el paseo
  const cor = [...S, eb, ec]; for (const [s, w] of Q.puertas) cor.push(s - w / 2, s + w / 2); for (let s = 0; s < S[S.length - 1]; s += 1.6) if (!cor.some(c => Math.abs(c - s) < .5)) cor.push(s); cor.sort((a, b) => a - b)
  for (let k = 0; k + 1 < cor.length; k++) {
    const s0 = cor[k], s1 = cor[k + 1], sm = (s0 + s1) / 2; if (s1 - s0 < .02 || (sm > eb && sm < ec)) continue
    const z0 = Math.min(bajo(s0 + .01), bajo(s1 - .01)) - .5, a0 = cima(s0), a1 = cima(s1), m = marca(s0, s1), l = m.L, D = .27, puerta = Q.puertas.find(q => Math.abs(q[0] - sm) < q[1] / 2), zp = bajo(sm), zd = puerta ? zp + puerta[2] : 0
    const J = (q, z, d) => { const s = q ? s0 : s1, i = S.indexOf(s); if (i < 1 || i >= S.length - 1) return m.P(q ? l : 0, z, d); const u = [i - 1, i].map(j => { const h = S[j + 1] - S[j]; return [-(L[j + 1][1] - L[j][1]) / h, (L[j + 1][0] - L[j][0]) / h] }), n = [u[0][0] + u[1][0], u[0][1] + u[1][1]], e = Math.hypot(...n), c = (n[0] * u[0][0] + n[1] * u[0][1]) / e; return V(L[i][0] + n[0] / e * d / c, L[i][1] + n[1] / e * d / c, z) }      // en los quiebros las dos caras se juntan en inglete
    const cara = (d, s, b0, b1) => cuad('piedra', [J(0, b0, d), J(1, b1, d), J(1, a0, d), J(0, a1, d)], m.N.clone().multiplyScalar(s), [[-s1, b0], [-s0, b1], [-s0, a0], [-s1, a1]], PI)
    cara(-D, -1, z0, z0)
    if (!puerta) cara(D, 1, z0, z0)
    else { cara(D, 1, zd, zd); caja(m, 'liso', 0, l, z0, zd + .02, -.05, -.02, '#23262a'); for (const u of [.01, l - .01]) { const q = [m.P(u, z0, -.05), m.P(u, z0, D), m.P(u, zd, D), m.P(u, zd, -.05)]; for (const s of [1, -1]) cuad('sillar', s > 0 ? q : [...q].reverse(), m.U.clone().multiplyScalar(u < .1 ? 1 : -1), [[0, 0], [.3, 0], [.3, 1.5], [0, 1.5]], '#c9c1b0') }
      cuad('sillar', [m.P(0, zd, -.05), m.P(l, zd, -.05), m.P(l, zd, D), m.P(0, zd, D)], up.clone().negate(), [[0, 0], [l, 0], [l, .3], [0, .3]], '#b9b1a0'); cuad('sillar', [m.P(0, zp + .06, D + .02), m.P(l, zp + .06, D + .02), m.P(l, zp + .06, -.05), m.P(0, zp + .06, -.05)], up, [[0, 0], [l, 0], [l, .3], [0, .3]], '#c9c1b0'); bloque(m, 'sillar', 0, l, zp - .3, zp + .055, .1, D + .02, '#c9c1b0')
      bloque(m, 'sillar', -.3, l + .3, zd, zd + .42, D - .02, D + .035, '#ddd6c8'); bloque(m, 'sillar', -.27, 0, zp - .2, zd, D - .02, D + .03, '#ddd6c8'); bloque(m, 'sillar', l, l + .27, zp - .2, zd, D - .02, D + .03, '#ddd6c8')
      const c = '#3a4350', d = .1; if (puerta[3] === 'reja') { for (let i = 0; i <= 6; i++) barra('metal', m.P(.03 + (l - .06) * i / 6, zp + .3, d), m.P(.03 + (l - .06) * i / 6, zd - .04, d), i % 6 ? .009 : .018, c, 5); for (const w of [.32, .55, .98, zd - zp - .06]) barra('metal', m.P(.03, zp + w, d), m.P(l - .03, zp + w, d), .012, c, 5); bloque(m, 'metal', .03, l - .03, zp + .07, zp + .31, d - .012, d + .012, c) } else bloque(m, 'metal', .02, l - .02, zp + .07, zd - .02, d - .02, d + .02, c) }
    const perfil = [[-D, 0], [-D * .75, .09], [-.08, .14], [.08, .14], [D * .75, .09], [D, 0]]; for (let i = 0; i < 5; i++) { const [d0, h0] = perfil[i], [d1, h1] = perfil[i + 1], N = m.N.clone().multiplyScalar(h0 - h1).addScaledVector(up, d1 - d0).normalize(); cuad('cemento', [J(0, a1 + h1, d1), J(1, a0 + h1, d1), J(1, a0 + h0, d0), J(0, a1 + h0, d0)], N, [[-s1, d1], [-s0, d1], [-s0, d0], [-s1, d0]], COR) }
    for (const [s, u, si, zz, vec] of [[s0, l, 1, a0], [s1, 0, -1, a1]]) if (s === 0 || s === eb || s === ec || s === S[S.length - 1]) { const N = m.U.clone().multiplyScalar(si), q = [m.P(u, z0, D), m.P(u, z0, -D), m.P(u, zz, -D), m.P(u, zz, D)]; cuad('piedra', si > 0 ? q : [...q].reverse(), N, si > 0 ? [[0, z0], [.54, z0], [.54, zz], [0, zz]] : [[0, zz], [.54, zz], [.54, z0], [0, z0]], PI); const t = perfil.map(([d, h]) => m.P(u, zz + h, d)); for (let i = 1; i < 5; i++) tri('cemento', si > 0 ? [t[0], t[i], t[i + 1]].reverse() : [t[0], t[i], t[i + 1]], N, [[0, 0], [.3, 0], [.3, .2]], COR) } }
  { const [s, w, h0, h1] = Q.hornacina, m = marca(s - w / 2, s + w / 2), z = bajo(s); caja(m, 'liso', 0, m.L, z + h0, z + h1, .27, .275, '#6b5f4f') }
  for (const [a, b] of Q.poyos) { const m = marca(a, b), z = Math.min(bajo(a), bajo(b)); bloque(m, 'revoco', 0, m.L, z - .3, z + .3, .2, .7, '#d9c4a8'); bloque(m, 'piedra', .04, m.L * .46, z + .16, z + .47, .24, .73, '#9a9d8a'); bloque(m, 'piedra', m.L * .5, m.L - .03, z + .16, z + .45, .26, .74, '#a3a199') }
  { const p = en(...Q.poste), z = H(...p); barra('metal', V(...p, z - .1), V(...p, z + 2.05), .035, '#22262a', 8); bloque(giroM(p[0], p[1], 35, .3), 'metal', 0, .3, z + 1.85, z + 2.1, -.05, .05, '#34393d') }
  // bordillo del lado del campo
  for (let i = 0; i + 1 < Q.borde.length; i++) { const a = Q.borde[i], b = Q.borde[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 1.5); for (let k = 0; k < n; k++) { const q = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], A = q(k / n), B = q((k + 1) / n), m = marco(A, B, [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]), [z0, z1] = [A, B].map(p => H(p[0] + m.n[0] * .1, p[1] + m.n[1] * .1) + .035); cuad('cemento', [m.P(0, z0, .06), m.P(m.L, z1, .06), m.P(m.L, z1, -.08), m.P(0, z0, -.08)], up, [[0, 0], [m.L, 0], [m.L, .14], [0, .14]], '#dedad0'); for (const [d, s] of [[.06, 1], [-.08, -1]]) { const v = [m.P(0, z0 - .8, d), m.P(m.L, z1 - .8, d), m.P(m.L, z1, d), m.P(0, z0, d)]; cuad('cemento', s > 0 ? v : v.reverse(), m.N.clone().multiplyScalar(s), [[0, 0], [m.L, 0], [m.L, .8], [0, .8]], '#d2cdc2') } } }
  { const R = Q.arriate; R.forEach((a, i) => { const b = R[(i + 1) % 3], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l), N = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; for (let k = 0; k < n; k++) { const q = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], A = q(k / n), B = q((k + 1) / n), z = Math.max(H(...A), H(...B)); bloque(marco(A, B, N), 'cemento', 0, l / n, z - .5, z + .07, -.05, .05, '#dedad0') } }) }
  // escalera que sube a la calle
  { const { a, b, c, ancho } = E0, l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], fin = (c[0] - a[0]) * t[0] + (c[1] - a[1]) * t[1], m = marco(b, a, [-t[1], t[0]]), za = H(b[0] + t[1] * .5, b[1] - t[0] * .5), zb = H(a[0] - t[0] * .1 - t[1] * .6, a[1] - t[1] * .1 + t[0] * .6), n = Math.max(4, Math.round((za - zb) / .19)); for (let k = 0; k < n; k++) bloque(m, 'piedra', l - l * (k + 1) / n, l - l * k / n, zb - .6, zb + (za - zb) * (k + 1) / n + (k === n - 1 ? .01 : 0), -.05, ancho, k % 2 ? '#d5cfc0' : '#cbc5b6'); bloque(m, 'piedra', l - fin, 0, zb - .6, za + .01, -.4, ancho, '#cfc9ba')
    const px = [a[0] - t[1] * (ancho + .05), a[1] + t[0] * (ancho + .05)]; barra('metal', V(...px, zb - .1), V(...px, zb + 1.05), .025, '#22262a', 8) }
  // caseta de piedra con el techo de tierra
  { const C = Q.caseta, zt = Q.caseta_techo, cx = C.reduce((s, p) => s + p[0], 0) / C.length, cy = C.reduce((s, p) => s + p[1], 0) / C.length
    C.forEach((b, i) => { const a = C[(i + 1) % C.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let N = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l], A = a, B = b; if (N[0] * ((a[0] + b[0]) / 2 - cx) + N[1] * ((a[1] + b[1]) / 2 - cy) < 0) { N = [-N[0], -N[1]]; A = b; B = a } const m = marco(A, B, N); caja(m, 'piedra', 0, l, -4.6, zt, 0, .02, PI)
      if (i === 0) { const z = H((a[0] + b[0]) / 2 + N[0] * .8, (a[1] + b[1]) / 2 + N[1] * .8), zz = H(b[0] * .25 + a[0] * .75 + N[0] * .5, b[1] * .25 + a[1] * .75 + N[1] * .5), u0 = A === a ? .16 : l - .84; caja(m, 'sillar', u0 - .16, u0 + .84, zz - .1, zz + 1.75, .0, .06, '#ddd6c8'); caja(m, 'metal', u0, u0 + .68, zz + .03, zz + 1.5, .05, .075, '#39424c') } })
    C.forEach((a, i) => { const b = C[(i + 1) % C.length], q = [V(...a, zt), V(...b, zt), V(cx, cy, zt + .5)], n = q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])).normalize(); if (n.y < 0) n.negate(); tri('tierra', q, n, [a, b, [cx, cy]], '#b7b08c') }) }
  for (const [x, y, h] of Q.farolas) farolVilla(x, y, H(x, y), h)
  for (const [x, y, r, h] of [Q.columna, Q.columna2]) { const z = H(x, y); barra('piedra', V(x, y, z - .3), V(x, y, z + h * .5), r * 1.05, PI, 14); barra('piedra', V(x, y, z + h * .5), V(x, y, z + h), r * .97, PI, 14) }
  for (const [x, y] of Q.bolardos) { const z = H(x, y); barra('metal', V(x, y, z - .1), V(x, y, z + .82), .06, '#33373a', 12); barra('metal', V(x, y, z + .82), V(x, y, z + .87), .062, '#b9bbb8', 12); barra('metal', V(x, y, z + .87), V(x, y, z + .95), .06, '#33373a', 12) }
  Q.piedras.forEach(([x, y], i) => { const z = H(x, y); bloque(giroM(x, y, 40 + i * 13, .5), 'sillar', 0, .5, z - .2, z + .52 - i * .03, -.22, .22, '#e9dfc4') })
  for (const a of Q.arboles) arbol(gr, H, a)
}
function farolVilla(x, y, z, h) { cosa('farola', () => villa(x, y, z, h)) }
function villa(x, y, z, h) {                             // farol cuadrado negro sobre columna, como los del paseo
  const c = '#1d2023', b = (z0, z1, r, n = 10) => barra('metal', V(x, y, z + z0), V(x, y, z + z1), r, c, n); b(-.05, .03, .17, 14); b(.03, .82, .072); b(.8, .87, .085); b(.86, h - .95, .043); b(h - 1, h - .9, .055)
  const m = giroM(x, y, 35, .001), e = [[.1, h - .8], [.2, h - .3]], p = (k, i) => { const [r, w] = e[k], s = [[-1, -1], [1, -1], [1, 1], [-1, 1]][i % 4]; return m.P(s[0] * r, z + w, s[1] * r) }, pico = (r, w, i) => { const s = [[-1, -1], [1, -1], [1, 1], [-1, 1]][i % 4]; return m.P(s[0] * r, z + w, s[1] * r) }, o = V(x, y, z + h - .4)
  const hacia = (q, mat, uv, col) => { const n = q[1].clone().sub(q[0]).cross(q[q.length - 1].clone().sub(q[0])).normalize(); if (n.dot(q[0].clone().add(q[1]).multiplyScalar(.5).sub(o)) < 0) { n.negate(); q = [...q].reverse() } cuad(mat, q, n, uv, col) }, uv = [[0, 0], [1, 0], [1, 1], [0, 1]]
  for (let i = 0; i < 4; i++) { hacia([p(0, i), p(0, i + 1), p(1, i + 1), p(1, i)], 'luz', uv, '#dfe0d6'); barra('metal', p(0, i), p(1, i), .014, c, 5); barra('metal', p(0, i), p(0, i + 1), .014, c, 5); barra('metal', V(x, y, z + h - .95), p(0, i), .014, c, 5); hacia([pico(.25, h - .3, i), pico(.25, h - .3, i + 1), pico(.09, h - .1, i + 1), pico(.09, h - .1, i)], 'metal', uv, c); barra('metal', pico(.25, h - .3, i), pico(.25, h - .3, i + 1), .014, c, 5) }
  b(h - .11, h - .05, .07); b(h - .06, h, .045); alumbra(o)
}
// Tapias y portones de los patios, tal como se ven desde la calle
function cierres(g, Q, H) {
  const gr = new T.Group(); g.add(gr); const r = azar(31), arriba = new T.Vector3(0, 1, 0)
  for (const w of Q.muros) {
    const l = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), m = marco(w.a, w.b, [(w.b[1] - w.a[1]) / l, -(w.b[0] - w.a[0]) / l]), za = H(...w.a), zb = H(...w.b), zm = Math.max(za, zb), z0 = Math.min(za, zb) - .5, z1 = zm + w.alto, [mat, c0] = w.mat.split('|'), c = c0 || '#ffffff', Z = u => za + (zb - za) * u / l
    const lienzo = (u0, u1, h0, h1) => { if (u1 - u0 < .03 || h1 - h0 < .03) return; const zc = w.zocalo ? zm + w.zocalo[0] : -99; if (h0 < zc) bloque(m, w.zocalo[1], u0, u1, h0, Math.min(h1, zc), -.16, .17, '#ffffff'); if (h1 > zc) bloque(m, mat, u0, u1, Math.max(h0, zc), h1, -.15, .15, c) }
    let u = 0; for (const [a, b, h, co, mp, base] of [...w.huecos].sort((p, q) => p[0] - q[0])) {
      lienzo(u, a, z0, z1); u = b; const zh = zm + h; lienzo(a, b, zh, z1); bloque(m, 'madera', a - .1, b + .1, zh - .035, zh + .1, -.17, .19, '#8a735c')
      if (base) { lienzo(a, b, z0, zm + base); bloque(m, 'metal', a, b, zm + base, zh, -.03, .0, co); for (let x = a + .1; x < b; x += .13) barra('metal', m.P(x, zm + base, .1), m.P(x, zh, .1), .009, '#2c2f2e', 4); continue }
      bloque(m, mp, a, b, Math.min(Z(a), Z(b)) + .03, zh, -.03, .03, co); const n = Math.max(1, Math.round((b - a) / 1.6)); for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n; bloque(m, 'metal', Math.max(a, x - .025), Math.min(b, x + .025), Math.min(Z(a), Z(b)) + .03, zh, -.045, .045, '#6f7274') } }
    lienzo(u, l, z0, z1)
    if (w.remate) { const t = w.remate === 'teja', k = t ? 't_vieja' : 'chapa', x = .38, p = (a, d, h) => m.P(a, z1 + h, d), co = t ? '#ffffff' : '#8d8f8d'
      for (const s of [-1, 1]) { cuad(k, [p(-.05, x * s, .02), p(l + .05, x * s, .02), p(l + .05, 0, .2), p(-.05, 0, .2)], m.N.clone().multiplyScalar(s * .42).add(arriba).normalize(), [[0, 0], [l, 0], [l, .42], [0, .42]], co); cuad('madera', [p(-.05, x * s, .015), p(l + .05, x * s, .015), p(l + .05, 0, .015), p(-.05, 0, .015)], arriba.clone().negate(), [[0, 0], [l, 0], [l, .4], [0, .4]], '#8a735c') }
      for (const [e, q] of [[-.05, -1], [l + .05, 1]]) tri('liso', [p(e, -x, .015), p(e, x, .015), p(e, 0, .2)], m.U.clone().multiplyScalar(q), [[0, 0], [1, 0], [.5, 1]], t ? '#7a5644' : co) }
    if (w.verja) { const n = Math.ceil(l / 2.2), alta = w.verja === 'rejas' ? 1.0 : 1.2, co = w.verja === 'rejas' ? '#2c2f2e' : '#8e9190'
      for (let i = 0; i <= n; i++) { const x = Math.min(l - .15, Math.max(.15, l * i / n)); if (w.verja === 'rejas') bloque(m, mat, x - .15, x + .15, z1 - .05, z1 + alta + .1, -.16, .16, c); else barra('metal', m.P(x, z1), m.P(x, z1 + alta), .025, co) }
      if (w.verja === 'rejas') { for (const h of [.1, alta - .1]) barra('metal', m.P(0, z1 + h), m.P(l, z1 + h), .014, co, 4); for (let x = .1; x < l; x += .13) barra('metal', m.P(x, z1), m.P(x, z1 + alta), .009, co, 4) } else for (let h = .1; h <= alta; h += .22) barra('metal', m.P(0, z1 + h), m.P(l, z1 + h), .006, co, 3) }
    if (w.setos) for (let x = .7; x < l; x += 1.4) { const p = [w.a[0] + m.t[0] * x - m.n[0] * .8, w.a[1] + m.t[1] * x - m.n[1] * .8], z = H(...p), R = .45 + .25 * r(); hojas(gr, 260, (i, d, tinte) => { const e = .05 + .04 * r(); d.position.copy(V(p[0] + (r() - .5) * 2 * R, p[1] + (r() - .5) * 2 * R, z + .1 + r() * (.7 + R))); d.scale.set(e * 1.4, e * .8, e); d.rotation.set(r() * 3, r() * 6, 0); tinte(new T.Color().setHSL(.25 + .05 * r(), .4, .07 + .05 * r())) }) }
  }
  for (const a of Q.arboles) arbol(gr, H, a)
}
// Carreteras de Wamba y del monte: pilares de las naves abiertas, portones, antena, elevador y rotulo de los cereales
function carreteras(g, Q, H) {
  const gr = new T.Group(); g.add(gr); g.userData.carr = gr; const up = new T.Vector3(0, 1, 0)
  for (const [x, y, z1, gi] of Q.pilares) bloque(giroM(x, y, gi, .3), 'cemento', 0, .3, H(x, y) - .3, z1, -.15, .15, '#d8d5cd')
  for (const [x, y, gi, l, w, z0, z1, mt, c] of Q.cajas) { const z = H(x, y), m = giroM(x, y, gi, l); bloque(m, mt, 0, l, z + z0 - .2, z + z1, -w / 2, w / 2, c); for (let u = 1.2; u < l; u += 1.2) bloque(m, mt, u - .02, u + .02, z + z0, z + z1 + .01, -w / 2 - .01, w / 2 + .01, '#8f7440') }
  for (const [a, b, h, c] of Q.portones) {                 // dos hojas de reja con chapa abajo
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = marco(a, b, [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]), za = H(...a), zb = H(...b), z = Math.max(za, zb) + .06
    for (const u of [0, l]) bloque(m, 'metal', u - .06, u + .06, Math.min(za, zb) - .2, z + h + .1, -.06, .06, c)
    for (const [u0, u1] of [[.08, l / 2 - .02], [l / 2 + .02, l - .08]]) { bloque(m, 'chapa', u0, u1, z, z + .42, -.015, .015, c); for (const q of [.42, h - .04]) bloque(m, 'metal', u0, u1, z + q, z + q + .04, -.02, .02, c); for (const u of [u0, u1 - .04]) bloque(m, 'metal', u, u + .04, z, z + h, -.02, .02, c); const n = Math.round((u1 - u0) / .14); for (let i = 1; i < n; i++) barra('metal', m.P(u0 + (u1 - u0) * i / n, z + .44), m.P(u0 + (u1 - u0) * i / n, z + h), .009, c, 4) }
  }
  { const [x, y, h] = Q.antena, z = H(x, y), c = '#b9bcbc', p = (k, t) => { const a = k * 2.0944 + .3, r = .62 * (1 - t) + .2 * t; return V(x + Math.cos(a) * r, y + Math.sin(a) * r, z + h * t) }, n = 30      // torre de celosia
    bloque(giroM(x, y, 0, 2), 'cemento', 0, 2, z - .5, z + .25, -1, 1, '#c9c7c0')
    for (let k = 0; k < 3; k++) { barra('liso', p(k, 0), p(k, 1), .05, c, 5); for (let i = 0; i < n; i++) barra('metal', p(k + i % 2, i / n), p(k + 1 - i % 2, (i + 1) / n), .014, c, 3) }
    for (const [t, q] of [[.98, .55], [.9, .5]]) for (let k = 0; k < 3; k++) { const a = k * 2.0944 + .8; bloque(giroM(x + Math.cos(a) * q, y + Math.sin(a) * q, a * 57.296 + 90, .3), 'liso', 0, .3, z + h * t - 1.9, z + h * t, -.07, .07, '#dfe1e0') } barra('metal', V(x, y, z + h), V(x, y, z + h + 1.6), .02, c, 4) }
  { const [x, y, h] = Q.elevador, z = H(x, y), c = '#b4b8ba', R = 1, q = [[-R, -R], [R, -R], [R, R], [-R, R]].map(v => [x + v[0], y + v[1]])      // torre del elevador de grano
    for (let k = 0; k < 4; k++) { const a = q[k], b = q[(k + 1) % 4]; barra('metal', V(...a, z - .2), V(...a, z + h), .07, c, 4); for (let i = 0; i < 6; i++) { const z0 = z + h * i / 6, z1 = z + h * (i + 1) / 6; barra('metal', V(...a, z1), V(...b, z1), .035, c, 4); barra('metal', V(...(i % 2 ? a : b), z0), V(...(i % 2 ? b : a), z1), .025, c, 4) } }
    const m = giroM(x, y, 0, 1); bloque(m, 'chapa', .2, .8, z, z + h + 1.2, -.3, .3, '#3f6fa0'); bloque(m, 'chapa', -.2, 1.2, z + h + .2, z + h + 1.5, -.5, .5, '#c9cdce'); barra('chapa', V(x, y, z + h + .4), V(x + 8, y - 8, z + h - 2.5), .16, '#c9cdce', 8) }
  { const { a, b, u, z: [z0, z1], texto } = Q.rotulo, l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], m = marco(a, b, [t[1], -t[0]]); if (H(...a) > -1e9) { const s = -1, zz = H(a[0] + t[0] * 3, a[1] + t[1] * 3), N = m.N.clone().multiplyScalar(1), c = document.createElement('canvas'); c.width = 1024; c.height = 150; const x = c.getContext('2d'); x.fillStyle = '#d9d2c0'; x.fillRect(0, 0, 1024, 150); x.fillStyle = '#7a2f2b'; x.font = '700 74px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(texto, 512, 78, 980)
    const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8; const w = new T.Mesh(new T.PlaneGeometry(u[1] - u[0], z1 - z0), new T.MeshStandardMaterial({ map: tx, roughness: .8 })); w.position.copy(m.P((u[0] + u[1]) / 2, zz + (z0 + z1) / 2, .14)); w.rotation.y = Math.atan2(N.x, N.z); gr.add(w) } }
  for (const a of Q.arboles) arbol(gr, H, a)
  camposanto(gr, Q.cementerio, H)
}
// Cementerio, por fuera: tapia de piedra, dos portadas con reja, edificio, cruz, cipreses y explanada. Dentro, suelo liso
function camposanto(g, Q, H) {
  const M = Q.muro, A = M[0], B = M[1], l = Math.hypot(B[0] - A[0], B[1] - A[1]), F = marco(A, B, [-(B[1] - A[1]) / l, (B[0] - A[0]) / l]), Z = u => H(A[0] + (B[0] - A[0]) * u / l, A[1] + (B[1] - A[1]) * u / l), S = 'piedra_cem', up = new T.Vector3(0, 1, 0), N = '#202422'
  const tapia = (m, L, u0, u1) => { const n = Math.max(1, Math.round((u1 - u0) / 6)); for (let i = 0; i < n; i++) { const a = u0 + (u1 - u0) * i / n, b = u0 + (u1 - u0) * (i + 1) / n, za = H(m.a[0] + m.t[0] * a, m.a[1] + m.t[1] * a), zb = H(m.a[0] + m.t[0] * b, m.a[1] + m.t[1] * b), z1 = Math.max(za, zb) + Q.alto; bloque(m, S, a, b, Math.min(za, zb) - .5, z1, -.2, .2, '#ffffff'); bloque(m, 'sillar', a, b, z1, z1 + .1, -.26, .26, '#e6dfcf') } }
  let u = Q.edificio_u; for (const p of Q.portadas) { tapia(F, l, u, p.u[0]); u = p.u[1] } if (l - u > .1) tapia(F, l, u, l)
  for (let k = 1; k < 4; k++) { const a = M[k], b = M[(k + 1) % 4], q = Math.hypot(b[0] - a[0], b[1] - a[1]), m = marco(a, b, [-(b[1] - a[1]) / q, (b[0] - a[0]) / q]); tapia(m, q, -.2, k === 3 ? q - 15.4 : q + .2) }
  for (const p of Q.portadas) {                            // cuerpo con tejadillo a dos aguas y arco con reja
    const [u0, u1] = p.u, [a0, a1, h] = p.arco, c = (u0 + u1) / 2, r = (a1 - a0) / 2, z = Z(c), D = .55, arco = [[a1, 0], [a1, h - r], ...Array.from({ length: 13 }, (_, i) => [(a0 + a1) / 2 + r * Math.cos(Math.PI * (i + 1) / 14), h - r + r * Math.sin(Math.PI * (i + 1) / 14)]), [a0, h - r], [a0, 0]]
    for (const s of [1, -1]) relleno([[[u0, -.5], [a0, -.5], ...arco.slice().reverse(), [a1, -.5], [u1, -.5], [u1, p.alero], [c, p.cumbre - .12], [u0, p.alero]]], t => tri(S, t.map(q => F.P(q[0], z + q[1], D * s)), F.N.clone().multiplyScalar(s), t, '#ffffff'))
    for (const [x, s] of [[u0, -1], [u1, 1]]) cuad(S, [F.P(x, z - .5, -D), F.P(x, z - .5, D), F.P(x, z + p.alero, D), F.P(x, z + p.alero, -D)], F.U.clone().multiplyScalar(s), [[0, 0], [2 * D, 0], [2 * D, p.alero], [0, p.alero]])
    for (let i = 0; i + 1 < arco.length; i++) { const a = arco[i], b = arco[i + 1], x = b[0] - a[0], y = b[1] - a[1], q = Math.hypot(x, y); cuad('sillar', [F.P(a[0], z + a[1], -D), F.P(b[0], z + b[1], -D), F.P(b[0], z + b[1], D), F.P(a[0], z + a[1], D)], F.U.clone().multiplyScalar(-y / q).addScaledVector(up, x / q), [[0, 0], [q, 0], [q, 1.1], [0, 1.1]]) }
    for (const s of [1, -1]) { for (const [x0, x1] of [[a0 - .28, a0], [a1, a1 + .28]]) caja(s > 0 ? F : marco([F.a[0] + F.t[0] * l, F.a[1] + F.t[1] * l], F.a, [-F.n[0], -F.n[1]]), 'sillar', s > 0 ? x0 : l - x1, s > 0 ? x1 : l - x0, z, z + h - r, D, D + .05, '#f1ead9'); for (let i = 1; i + 2 < arco.length; i++) { const e = (q, k) => [(a0 + a1) / 2 + (q[0] - (a0 + a1) / 2) * k, h - r + (q[1] - h + r) * k], a = arco[i], b = arco[i + 1], k = 1 + .28 / r, q = [a, b, e(b, k), e(a, k)]; cuad('sillar', q.map(v => F.P(v[0], z + v[1], (D + .05) * s)), F.N.clone().multiplyScalar(s), q, i % 2 ? '#fbf4e4' : '#e9e1ce') } }
    const V0 = .3, ha = (p.cumbre - p.alero) / (c - u0); for (const s of [-1, 1]) { const e = c + s * (c - u0 + V0), ze = z + p.alero - ha * V0 + .05, zc = z + p.cumbre, n = F.U.clone().multiplyScalar(s * ha).add(up).normalize(), L = c - u0 + V0; cuad('t_vieja', [F.P(e, ze, D + V0), F.P(e, ze, -D - V0), F.P(c, zc, -D - V0), F.P(c, zc, D + V0)], n, [[0, 0], [1.7, 0], [1.7, L], [0, L]]); cuad('madera', [F.P(e, ze - .07, D + V0), F.P(e, ze - .07, -D - V0), F.P(c, zc - .07, -D - V0), F.P(c, zc - .07, D + V0)], n.clone().negate(), [[0, 0], [1.7, 0], [1.7, L], [0, L]], '#8a735c'); for (const w of [1, -1]) cuad('sillar', [F.P(e, ze - .07, w * (D + V0)), F.P(e, ze, w * (D + V0)), F.P(c, zc, w * (D + V0)), F.P(c, zc - .07, w * (D + V0))], F.N.clone().multiplyScalar(w), [[0, 0], [0, .1], [L, .1], [L, 0]]) }
    if (p.remate === 'veleta') { barra('metal', F.P(c, z + p.cumbre - .1), F.P(c, z + p.cumbre + 1.1), .016, N, 5); barra('metal', F.P(c - .22, z + p.cumbre + .85), F.P(c + .22, z + p.cumbre + .85), .014, N, 4); barra('metal', F.P(c - .35, z + p.cumbre + .5), F.P(c + .3, z + p.cumbre + .5), .02, N, 4) } else { bloque(F, 'sillar', c - .14, c + .14, z + p.cumbre - .1, z + p.cumbre + .2, -.14, .14, '#e6dfcf'); const b = new T.Mesh(new T.SphereGeometry(.17, 14, 10), new T.MeshStandardMaterial({ color: '#cfc7b4', roughness: 1 })); b.position.copy(F.P(c, z + p.cumbre + .34)); b.castShadow = true; g.add(b) }
    const n = Math.round((a1 - a0) / .12); for (let i = 1; i < n; i++) { const x = a0 + (a1 - a0) * i / n, e = x - (a0 + a1) / 2; barra('metal', F.P(x, z + .08), F.P(x, z + h - r + Math.sqrt(Math.max(0, r * r - e * e)) - .02), .011, N, 5) } for (const y of [.1, 1.1, h - r]) barra('metal', F.P(a0, z + y), F.P(a1, z + y), .02, N, 4); bloque(F, 'metal', (a0 + a1) / 2 - .025, (a0 + a1) / 2 + .025, z + .06, z + h - .05, -.025, .025, N)
  }
  const en = (u, d) => [F.a[0] + F.t[0] * u + F.n[0] * d, F.a[1] + F.t[1] * u + F.n[1] * d]
  for (const [u, h] of Q.cipreses) arbol(g, H, [...en(u, 1.6), h, .62 + h * .035, 'cipres'])
  for (const u of Q.faroles) { const p = en(u, 1.6); farolVilla(...p, H(...p), 4.2) }
  for (const [a, b] of Q.bancos) { const z = Z((a + b) / 2) + .02; for (const x of [a + .15, b - .21]) { bloque(F, 'metal', x, x + .06, z - .05, z + .42, .95, 1.45, N); bloque(F, 'metal', x, x + .06, z + .42, z + .85, .95, 1.0, N) } for (let i = 0; i < 4; i++) bloque(F, 'madera', a, b, z + .42, z + .455, 1.02 + i * .11, 1.11 + i * .11, '#5a4433'); for (let i = 0; i < 3; i++) bloque(F, 'madera', a, b, z + .53 + i * .12, z + .62 + i * .12, 1.0, 1.03, '#5a4433') }
  { const [x, y] = Q.cruz, z = H(x, y), gi = Math.atan2(F.t[1], F.t[0]) * 57.296, c = '#efe8d8', disco = (r, z0, z1, mt, co, n = 28) => { const a = Array.from({ length: n }, (_, i) => [x + r * Math.cos(i / n * 6.2832), y + r * Math.sin(i / n * 6.2832)]); relleno([a], t => tri(mt, t.map(q => V(q[0], q[1], z1)), up, t, co)); a.forEach((p, i) => { const q = a[(i + 1) % n], e = (i + .5) / n * 6.2832; cuad(mt, [V(...p, z0), V(...q, z0), V(...q, z1), V(...p, z1)], V(Math.cos(e), Math.sin(e), 0), [[i * .2, 0], [i * .2 + .2, 0], [i * .2 + .2, z1 - z0], [i * .2, z1 - z0]], co) }) }
    disco(1.2, z - .3, z + .14, 'ladrillo_nuevo', '#ffffff'); const k = (w, z0, z1, d = w) => bloque(giroM(x, y, gi, w), 'sillar', 0, w, z + z0, z + z1, -d / 2, d / 2, c)
    k(.95, .14, .4); k(.7, .4, 1.15); k(.84, 1.15, 1.3); k(.27, 1.3, 4.6); k(1.5, 3.55, 3.82, .27) }
  { const [x, y] = Q.jardinera, z = H(x, y); bloque(giroM(x, y, 8, 1.1), 'cemento', 0, 1.1, z - .1, z + .55, -.4, .4, '#e6e1d6'); hojas(g, 260, (i, d, tinte) => { const r = (k => () => (k = (k * 16807) % 2147483647) / 2147483647)(i * 77 + 13), a = r() * 6.28, q = r() * .42; d.position.copy(V(x + Math.cos(a) * q, y + Math.sin(a) * q * .8, z + .55 + r() * .45)); const e = .05 + .03 * r(); d.scale.set(e * 1.4, e * .8, e); d.rotation.set(r() * 3, r() * 6, 0); tinte(new T.Color().setHSL(.27, .38, .07 + .05 * r())) }) }
  { const [x, y] = Q.farola, z = H(x, y); farolVilla(x, y, z, 5.6) }
  { const [x, y] = Q.bolardo, z = H(x, y); for (let i = 0; i < 5; i++) barra('liso', V(x, y, z + i * .2 - (i ? 0 : .1)), V(x, y, z + (i + 1) * .2), .05, i % 2 ? '#c23a30' : '#efece6', 10) }
  relleno([Q.acera], t => tri('losetas', t.map(q => V(q[0], q[1], H(...q) + .12)), up, t, '#c6d6bb')); Q.acera.forEach((a, i) => { const b = Q.acera[(i + 1) % 3], q = Math.hypot(b[0] - a[0], b[1] - a[1]); bloque(marco(a, b, [(b[1] - a[1]) / q, -(b[0] - a[0]) / q]), 'cemento', 0, q, Math.min(H(...a), H(...b)) - .2, Math.max(H(...a), H(...b)) + .13, -.06, .06, '#f0ece2') })
}
// Escuela: valla de colores sobre murete, puertas, setos, arbolitos y postes
function escuela(g, Q, H) {
  const gr = new T.Group(); g.add(gr); g.userData.escuela = gr
  const [A, B] = Q.linea, l = Math.hypot(B[0] - A[0], B[1] - A[1]), m = marco(A, B, [(B[1] - A[1]) / l, -(B[0] - A[0]) / l]), Z = u => H(A[0] + (B[0] - A[0]) * u / l, A[1] + (B[1] - A[1]) * u / l), M = '#d0a08c'
  const barrotes = (u0, u1, z, h0, h1, c, d = 0) => { for (const h of [h0 + .1, h1 - .22]) bloque(m, 'liso', u0, u1, z + h, z + h + .045, d - .015, d + .015, c); const n = Math.round((u1 - u0) / .125); for (let i = 0; i < n; i++) { const u = u0 + (i + .5) * (u1 - u0) / n; barra('liso', m.P(u, z + h0, d), m.P(u, z + h1, d), .0125, c, 4) } }
  for (const [u0, u1, c] of Q.paneles) { const z = Math.max(Z(u0), Z(u1)); bloque(m, 'revoco', u0, u1, Math.min(Z(u0), Z(u1)) - .3, z + .55, -.12, .12, M); barrotes(u0 + .05, u1 - .05, z, .55, 1.95, c); for (const u of [u0 + .03, u1 - .03]) bloque(m, 'liso', u - .025, u + .025, z + .55, z + 1.85, -.025, .025, c) }
  for (const [u0, u1, h] of Q.pilares) { const z = Z((u0 + u1) / 2); bloque(m, 'revoco', u0, u1, z - .3, z + h, -.2, .2, M) }
  { const [a, b] = Q.contador, z = Z(a); bloque(m, 'revoco', a, b, z - .3, z + 1.45, -.2, .2, M); bloque(m, 'liso', a + .08, b - .08, z + .75, z + 1.35, .2, .23, '#c9c5b6') }
  for (const [u0, u1] of Q.puertas) { const z = Math.max(Z(u0), Z(u1)), c = '#cf4a45'; barrotes(u0 + .05, u1 - .05, z, .08, 1.95, c); for (const u of [u0 + .03, u1 - .03]) bloque(m, 'liso', u - .03, u + .03, z + .02, z + 1.95, -.03, .03, c) }
  const r = azar(77), mata = (x, y, z, l, w, h, gi, n) => hojas(gr, n, (i, d, tinte) => { const u = (r() - .5) * l, v = (r() - .5) * w, c = Math.cos(gi), s = Math.sin(gi); d.position.copy(V(x + u * c - v * s, y + u * s + v * c, z + r() * h)); const e = .05 + .04 * r(); d.scale.set(e * 1.4, e * .8, e); d.rotation.set(r() * 3, r() * 6, 0); tinte(new T.Color().setHSL(.27 + .05 * r(), .38, .07 + .05 * r())) })
  { const [a, b] = Q.seto, L = Math.hypot(b[0] - a[0], b[1] - a[1]), s = marco(a, b, [(b[1] - a[1]) / L, -(b[0] - a[0]) / L]), z = H(...a); bloque(s, 'hierba', 0, L, z - .1, z + 1.3, -.4, .4, '#5b7a45'); mata((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z + .1, L + .15, .95, 1.3, Math.atan2(b[1] - a[1], b[0] - a[0]), 420) }
  for (const [x, y, R] of Q.arbustos) mata(x, y, H(x, y) + .1, R * 2, R * 1.7, 1.15, 0, 300)
  for (const a of Q.arboles) arbol(gr, H, a)
  for (const [x, y, h] of Q.postes) { const z = H(x, y); barra('cemento', V(x, y, z - .2), V(x, y, z + h), .13, '#f2eee4', 4) }
}
// Letras de piedra con el nombre del pueblo. Cada letra: [contorno, huecos] en alto 1 y ancho 1
const LETRAS = (() => {
  const arco = (cx, cy, rx, ry, a, b, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * Math.PI / 180; return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)] })
  const N = [[0, 0], [.31, 0], [.31, .6], [.66, 0], [1, 0], [1, 1], [.69, 1], [.69, .4], [.34, 1], [0, 1]], A = [[[0, 0], [.31, 0], [.37, .15], [.63, .15], [.69, 0], [1, 0], [.67, 1], [.33, 1]], [[.42, .35], [.58, .35], [.5, .72]]]
  return { I: [[[0, 0], [1, 0], [1, 1], [0, 1]]], L: [[[0, 0], [1, 0], [1, .21], [.4, .21], [.4, 1], [0, 1]]], N: [N], A, H: [[[0, 0], [.32, 0], [.32, .4], [.68, .4], [.68, 0], [1, 0], [1, 1], [.68, 1], [.68, .63], [.32, .63], [.32, 1], [0, 1]]],
    E: [[[0, 0], [1, 0], [1, .21], [.39, .21], [.39, .4], [.93, .4], [.93, .62], [.39, .62], [.39, .78], [.98, .78], [.98, 1], [0, 1]]], F: [[[0, 0], [.4, 0], [.4, .39], [.95, .39], [.95, .61], [.4, .61], [.4, .78], [1, .78], [1, 1], [0, 1]]],
    O: [arco(.5, .5, .5, .51, 0, 360, 36).slice(1), arco(.5, .5, .2, .29, 0, 360, 28).slice(1)], D: [[[0, 0], ...arco(.42, .5, .58, .5, -90, 90, 20), [0, 1]], [[.34, .22], ...arco(.4, .5, .26, .28, -90, 90, 14), [.34, .78]]],
    P: [[[0, 0], [.4, 0], [.4, .34], ...arco(.56, .67, .44, .33, -90, 90, 18), [0, 1]], [[.4, .55], ...arco(.5, .665, .12, .115, -90, 90, 10), [.4, .78]]],
    R: [[[0, 0], [.37, 0], [.37, .39], [.44, .39], [.63, 0], [1, 0], ...[[.78, .41]], ...arco(.52, .71, .42, .29, -45, 90, 16), [0, 1]], [[.37, .59], ...arco(.47, .69, .11, .1, -90, 90, 10), [.37, .79]]],
    J: [[...arco(.45, .33, .55, .34, 0, -112, 18), [.18, .24], ...arco(.42, .36, .16, .14, -90, 0, 8), [.58, 1], [1, 1]]],
    '~': [[[.2, 1.03], [.32, 1.03], ...arco(.41, 1.05, .09, .035, 150, 40, 6), [.62, 1.02], [.74, 1.04], [.84, 1.13], [.72, 1.12], [.62, 1.1], [.46, 1.16], [.32, 1.15], [.24, 1.1]]] }
})()
function letras(Q, H) {
  const l = Math.hypot(Q.b[0] - Q.a[0], Q.b[1] - Q.a[1]), m = marco(Q.a, Q.b, [(Q.b[1] - Q.a[1]) / l, -(Q.b[0] - Q.a[0]) / l]), z = Math.max(H(...Q.a), H(...Q.b), H((Q.a[0] + Q.b[0]) / 2, (Q.a[1] + Q.b[1]) / 2)), up = new T.Vector3(0, 1, 0), C = '#f4efe2', B = '#dedcd4'
  bloque(m, 'revoco', Q.repisa[0], Q.repisa[1], z - 1, z + Q.repisa[2], -.55, .55, B); bloque(m, 'revoco', Q.escalon[0], Q.escalon[1], z + Q.repisa[2], z + Q.escalon[2], .03, .54, B); bloque(m, 'revoco', Q.bloque[0], Q.bloque[1], z + Q.repisa[2], z + Q.bloque[2], -.45, 0, B)
  const pon = (ch, u0, u1, z0, h, d0, d1) => { const an = LETRAS[ch].map(r => r.map(([x, y]) => [u0 + (u1 - u0) * x, z0 + h * y]))
    relleno(an, t => { tri('revoco', t.map(q => m.P(q[0], q[1], d1)), m.N, t, C); tri('revoco', t.map(q => m.P(q[0], q[1], d0)), m.N.clone().negate(), t, C) })
    an.forEach((r, k) => { const s = (area2(r) > 0) === (k === 0) ? 1 : -1; r.forEach((p, i) => { const q = r[(i + 1) % r.length], e = Math.hypot(q[0] - p[0], q[1] - p[1]); if (e < 1e-5) return; cuad('revoco', [m.P(p[0], p[1], d0), m.P(q[0], q[1], d0), m.P(q[0], q[1], d1), m.P(p[0], p[1], d1)], m.U.clone().multiplyScalar(s * (q[1] - p[1]) / e).addScaledVector(up, -s * (q[0] - p[0]) / e), [[0, 0], [e, 0], [e, d1 - d0], [0, d1 - d0]], C) }) }) }
  for (const [c, u0, u1, z0, h] of Q.letras) { const [d0, d1] = z0 > 1.2 ? [-.36, -.1] : h < .6 ? [.18, .34] : [.12, .38]; pon(c === 'Ñ' ? 'N' : c, u0, u1, z + z0, h, d0, d1); if (c === 'Ñ') pon('~', u0, u1, z + z0, h, d0, d1) }
}
// Bajada por los recuestos: escalones, torre, hito y piscina
function recuestos(g, E, H) {
  const B = E.bajada, P = B.piscina, arriba = new T.Vector3(0, 1, 0)
  for (const [x, y, dx, dy] of B.esc) { const w = 1.8, m = marco([x + dy * w, y - dx * w], [x - dy * w, y + dx * w], [dx, dy]), z = H(x, y); bloque(m, 'sillar', 0, m.L ?? w * 2, z - .12, z + .075, -.13, .13, '#dccfb4') }
  const fuera = new T.Group(); g.add(fuera); for (const a of B.arboles) arbol(fuera, H, a)
  torreon(B.torre, H)
  if (B.letras) letras(B.letras, H)
  { const [x, y, gi] = B.hito, z = H(x, y), m = giroM(x, y, gi, .5); bloque(m, 'sillar', 0, .5, z - .1, z + 1.35, -.1, .1, '#c9ccd0') }
  // silos, rayas de la carretera y arboledas
  for (const [x, y, r, h] of B.silos) { const z = H(x, y), n = 22, q = k => [Math.cos(k / n * 6.28319), Math.sin(k / n * 6.28319)]
    for (let k = 0; k < n; k++) { const a = q(k), b = q(k + 1), N = V((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0).normalize(), p = (c, z) => V(x + c[0] * r, y + c[1] * r, z), u = [k * r * .2856, (k + 1) * r * .2856]; cuad('chapa', [p(a, z - 1), p(b, z - 1), p(b, z + h), p(a, z + h)], N, [[0, u[0]], [0, u[1]], [h, u[1]], [h, u[0]]], '#dfe3e4'); tri('liso', [p(a, z + h), p(b, z + h), V(x, y, z + h + r * .5)], N.clone().multiplyScalar(.5).add(arriba).normalize(), [[0, 0], [1, 0], [0, 1]], '#c3c8ca') } }
  for (const [w, e] of B.ejes) for (let i = 0; i + 1 < e.length; i++) { const a = e[i], b = e[i + 1]; if (B.ejes.some(([v, o]) => o !== e && o.some(q => Math.hypot(q[0] - a[0], q[1] - a[1]) < v / 2 + 4))) continue      // en los cruces no hay rayas
    const nor = j => { const p = e[Math.max(0, j - 1)], q = e[Math.min(e.length - 1, j + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l] }, na = nor(i), nb = nor(i + 1); for (const d of [-w / 2 + .3, 0, w / 2 - .3]) { if (!d && i % 3 && !(e === B.ejes[0][1] || e === B.ejes[2][1] && (a[0] < 655 || a[0] > 728 && a[0] < 992))) continue; const p = (c, k) => { const n = c === a ? na : nb, x = c[0] + n[0] * (d + k), y = c[1] + n[1] * (d + k); return V(x, y, H(x, y) + .055) }; cuad('liso', [p(a, .06), p(b, .06), p(b, -.06), p(a, -.06)], arriba, [[0, 0], [1, 0], [1, 1], [0, 1]], '#e9e7e0') } }
  { const O = new T.Object3D(), C = new T.Color(), grupos = {}, copas = [], r = azar(91); for (const q of B.bosque) (grupos[q[2] + '|' + Math.floor(q[0] / 150) + '|' + Math.floor(q[1] / 150)] ??= []).push(q)
    const bola = new T.IcosahedronGeometry(1, 1), po = bola.attributes.position; for (let i = 0; i < po.count; i++) { const k = 1 + .22 * Math.sin(po.getX(i) * 9.1 + po.getY(i) * 7.3) * Math.cos(po.getZ(i) * 8.7); po.setXYZ(i, po.getX(i) * k, po.getY(i) * k, po.getZ(i) * k) } bola.setAttribute('normal', new T.BufferAttribute(new T.IcosahedronGeometry(1, 1).attributes.position.array.slice(), 3))
    const tronco = new T.CylinderGeometry(.1, .17, 1, 6), mc = follaje(new T.MeshStandardMaterial({ roughness: 1 })), mt = new T.MeshStandardMaterial({ color: '#6b5a49', roughness: 1 })
    for (const [k, l] of Object.entries(grupos)) { const pino = k[0] === '1', copa = new T.InstancedMesh(bola, mc, l.length * 3), pie = new T.InstancedMesh(tronco, mt, l.length)
      l.forEach(([x, y, , e], i) => { const z = H(x, y), h = (pino ? 9 : 11) * e; O.position.copy(V(x, y, z + h * .38 - .3)); O.scale.set(1, h * .8, 1); O.rotation.set(0, 0, 0); O.updateMatrix(); pie.setMatrixAt(i, O.matrix)
        for (let j = 0; j < 3; j++) { const R = (pino ? [2.5, 2.2, 1.5] : [2.1, 2.2, 1.4])[j] * e, zz = (pino ? [.55, .74, .92] : [.38, .62, .86])[j] * h; O.position.copy(V(x + (r() - .5) * 1.3, y + (r() - .5) * 1.3, z + zz)); O.scale.set(R, R * (pino ? .68 : .95), R); O.rotation.set(r() * .4, r() * 6, r() * .4); O.updateMatrix(); copa.setMatrixAt(i * 3 + j, O.matrix); copa.setColorAt(i * 3 + j, C.setHSL(pino ? .235 + r() * .03 : .215 + r() * .03, .3, (pino ? .1 : .115) + r() * .06)) } })
      copa.computeBoundingSphere(); pie.computeBoundingSphere(); copas.push(copa); g.add(copa, pie) }
    const lisa = new T.IcosahedronGeometry(1.08, 0); lisa.setAttribute('normal', new T.BufferAttribute(new T.IcosahedronGeometry(1, 0).attributes.position.array.slice(), 3))
    g.userData.salir = (si, simple) => { fuera.visible = si; for (const c of copas) c.geometry = si && !simple ? bola : lisa } }      // desde dentro del pueblo los arboles del valle van sencillos
  // ermita: plinto, columnas, rejas, puerta, espadana y pilares redondos de las esquinas
  { const z = B.zE, A = [242.1, 9.8], D = [244.4, .8], S = [249.07, 1.76], N = [246.8, 10.6], CS = '#e6d3ac'
    const lado = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return marco(a, b, [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]) }
    const col = (m, u, h = 4.02, R = .19) => { barra('sillar', m.P(u, z + .85, -.3), m.P(u, z + h - .25, -.3), R, CS, 12); bloque(m, 'sillar', u - .28, u + .28, z + .85, z + 1.02, -.58, -.02, CS); bloque(m, 'sillar', u - .3, u + .3, z + h - .28, z + h, -.6, 0, CS) }
    const vano = (m, a, b, z0, z1) => { for (let u = a + .06; u < b; u += .125) barra('metal', m.P(u, z0, -.3), m.P(u, z1, -.3), .011, '#2b2a28', 4); for (const h of [z0 + .05, (z0 + z1) / 2, z1 - .05]) barra('metal', m.P(a, h, -.3), m.P(b, h, -.3), .016, '#2b2a28', 4) }
    const f = lado(A, D), L = f.L, c = [.32, 3.2, L - 3.2, L - .32]
    for (const [a, b] of [[0, c[1]], [c[2], L]]) bloque(f, 'sillar', a, b, z - .6, z + .85, -.55, 0, CS); caja(f, 'sillar', c[1], c[2], z - .6, z + .12, -.9, .35, CS); c.forEach(u => col(f, u)); bloque(f, 'madera', -.1, L + .1, z + 4.02, z + 4.27, -.45, -.12, '#8a6743')
    vano(f, c[0] + .2, c[1] - .2, z + .85, z + 3.95); vano(f, c[2] + .2, c[3] - .2, z + .85, z + 3.95); vano(f, c[1] + .2, c[2] - .2, z + 1.9, z + 3.95); caja(f, 'metal', c[1] + .2, c[2] - .2, z + .12, z + 1.9, -.33, -.27, '#4d4c4a')
    for (const [p, q, si] of [[D, S, 1], [N, A, 0]]) { const m = lado(p, q); bloque(m, 'sillar', 0, m.L, z - .6, z + .85, -.55, 0, CS); col(m, m.L / 2); vano(m, .5, m.L / 2 - .2, z + .85, z + 3.95); vano(m, m.L / 2 + .2, m.L - .3, z + .85, z + 3.95); bloque(m, 'madera', -.1, m.L, z + 4.02, z + 4.27, -.45, -.12, '#8a6743') }
    { const t = lado(N, S); caja(t, 'liso', t.L / 2 - .95, t.L / 2 + .95, z + .1, z + 2.8, 0, .16, '#4a3626') }
    relleno([[A, N, S, D]], t => tri('losa', t.map(p => V(p[0], p[1], z + .14)), arriba, t))
    for (const [x, y] of [S, [262.5, 4.5], N]) barra('sillar', V(x, y, z - .8), V(x, y, z + 5.9), .42, CS, 14)
    const m = lado(N, S), u = m.L / 2, y0 = z + 6.1; bloque(m, 'sillar', u - 1.15, u + 1.15, y0 - 1.2, y0 + .9, -.6, .05, CS); for (const s of [-1, 1]) bloque(m, 'sillar', u + s * .72 - .28, u + s * .72 + .28, y0 + .9, y0 + 2.35, -.55, 0, CS); bloque(m, 'sillar', u - 1.1, u + 1.1, y0 + 2.35, y0 + 2.62, -.62, .07, CS); bloque(m, 'sillar', u - .62, u + .62, y0 + 2.62, y0 + 3.0, -.5, -.05, CS)
    for (const s of [-.85, 0, .85]) barra('sillar', m.P(u + s, y0 + (s ? 2.6 : 3), -.28), m.P(u + s, y0 + (s ? 2.98 : 3.4), -.28), .13, CS, 8); barra('metal', m.P(u, y0 + 1.35, -.28), m.P(u, y0 + 1.95, -.28), .27, '#5b5a45', 12); barra('metal', m.P(u - .45, y0 + 2.02, -.28), m.P(u + .45, y0 + 2.02, -.28), .04, '#3a3632', 6) }
  // piscina: los dos vasos, el seto y la puerta
  const Z = B.zp, agua = r => { relleno([r], t => tri('vidrio', t.map(p => V(p[0], p[1], Z - .1)), arriba, t, '#3fa6c4')); r.forEach((a, i) => { const b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (const s of [1, -1]) cuad('liso', [V(...a, Z - .3), V(...b, Z - .3), V(...b, Z + .06), V(...a, Z + .06)], V((b[1] - a[1]) / l * s, -(b[0] - a[0]) / l * s, 0), [[0, 0], [l, 0], [l, 1], [0, 1]], '#bfe0ea') }) }
  agua(P.vaso); { const [x, y, r] = P.chica; agua([...Array(24)].map((_, k) => [x + r * Math.cos(k * .261799), y + r * Math.sin(k * .261799)])) }
  P.recinto.forEach((a, i) => { let b = P.recinto[(i + 1) % P.recinto.length]; const corta = (p, q) => { const d = Math.hypot(p[0] - P.puerta[0], p[1] - P.puerta[1]); if (d > 3.6) return p; const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0] + (q[0] - p[0]) / l * 2, p[1] + (q[1] - p[1]) / l * 2] }
    const A = corta(a, b), C = corta(b, a), l = Math.hypot(C[0] - A[0], C[1] - A[1]); if (l < .5) return; const m = marco(A, C, [(C[1] - A[1]) / l, -(C[0] - A[0]) / l]); bloque(m, 'hierba', 0, l, Z - .4, Z + 1.75, -.5, .5, '#4f7446') })
}
// Iglesia del Salvador, en ruinas: no tiene edificio en el Catastro, solo parcela. Alturas medidas en las vistas de 2025
function losa(m, mat, fuera, hueco, d0, d1, c) {              // pieza plana con canto; el hueco se ve de lado a lado
  const s = hueco ? [fuera, hueco] : [fuera]
  relleno(s, q => { tri(mat, q.map(p => m.P(p[0], p[1], d1)), m.N, q, c); tri(mat, q.map(p => m.P(p[0], p[1], d0)), m.N.clone().negate(), q, c) })
  s.forEach((r, i) => { const g = (area2(r) > 0 ? 1 : -1) * (i ? -1 : 1); r.forEach((a, k) => { const b = r[(k + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-4) return; const n = m.U.clone().multiplyScalar((b[1] - a[1]) / l * g).add(new T.Vector3(0, -(b[0] - a[0]) / l * g, 0)); cuad(mat, [m.P(...a, d0), m.P(...b, d0), m.P(...b, d1), m.P(...a, d1)], n, [[0, 0], [l, 0], [l, d1 - d0], [0, d1 - d0]], c) }) })
}
const ojiva = (u, w, z0, zi, zc) => { const s = []; for (let k = 0; k <= 8; k++) { const x = w * (k / 8), y = Math.sqrt(2.25 * w * w - (1.5 * w - x) ** 2) / (1.41421 * w); s.push([x, zi + (zc - zi) * Math.max(0, y)]) } return [[u - w, z0], ...s.map(([x, z]) => [u - w + x, z]), ...s.slice(0, -1).reverse().map(([x, z]) => [u + w - x, z]), [u + w, z0]] }
function salvador(g, H) {
  const r = azar(4711), mar = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return marco(a, b, [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]) }
  const Z = Math.min(H(47.6, -85.5), H(70.1, -74.3), H(53.6, -98.4), H(75.7, -85.8))
  const alto = (q, u) => { for (let i = 0; i + 1 < q.length; i++) if (u <= q[i + 1][0]) { const [a, b] = [q[i], q[i + 1]]; return a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0]) } return q[q.length - 1][1] }
  const muro = (a, b, perfil, mat, c, gr = .85, rug = .22) => { const m = mar(a, b), s = [[0, Z - .5]]; let u = 0; const t = []; while (u < m.L - .5) { t.push([u, Z + alto(perfil, u) + (u ? (r() - .5) * rug : 0)]); u += .7 + r() * .7 } t.push([m.L, Z + alto(perfil, m.L)]); s.push([m.L, Z - .5], ...t.reverse()); losa(m, mat, s, null, -gr, 0, c); return m }
  const gris = '#d2d8e2', seca = '#d9c391'
  const N = muro([70.1, -74.3], [47.6, -85.5], [[0, 5.3], [7.3, 5.3], [7.5, 5], [13, 5.2], [18, 5.45], [21, 5.3], [25.2, 5.6]], 'piedra', gris)
  muro([47.6, -85.5], [51.1, -93], [[0, 5.6], [4, 5.4], [8.3, 6.4]], 'piedra', gris)
  muro([58.3, -94.9], [75.7, -85.8], [[0, 4.6], [6, 4.2], [12, 4.8], [20, 5]], 'piedra', gris)
  // cabecera curva y su cubierta de hierba seca
  const ab = [[75.7, -85.8], [74.1, -82.5], [75.2, -81.7], [76, -80.1], [76, -78.3], [75, -76.8], [72.9, -75.9], [70.9, -76.3], [70.1, -74.3]]
  for (let i = 0; i + 1 < ab.length; i++) { const m = muro(ab[i], ab[i + 1], [[0, 5.2], [9, 5.2]], 'sillar', '#d6d6d4', .85, 0); if (i > 0 && i < 7) caja(m, 'sillar', -.04, m.L + .04, Z + 5.05, Z + 5.25, -.3, .14, '#cdccca') }
  muro([63.6, -77.5], [67.6, -85.6], [[0, 5.2], [9, 5.2]], 'piedra', gris, .7); muro([67.6, -85.6], [74.1, -82.5], [[0, 5.2], [9, 5.2]], 'piedra', gris, .7)
  { const p = [[70.1, -74.3], [63.6, -77.5], [67.6, -85.6], [74.1, -82.5], [75.2, -81.7], [76, -80.1], [76, -78.3], [75, -76.8], [72.9, -75.9], [70.9, -76.3]], c = [70.4, -79.7], A = V(...c, Z + 6.2)
    p.forEach((a, i) => { const b = p[(i + 1) % p.length], q = [V(...a, Z + 5.26), V(...b, Z + 5.26), A], n = q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])).normalize(); if (n.y < 0) n.negate(); tri('arido', q, n, [a, b, c], seca) })
    const dentro = (x, y) => { let d = false; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; if (a[1] > y !== b[1] > y && x < a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])) d = !d }); return d }
    hojas(g, 420, (i, d, tinte) => { let x, y; do { x = 63.6 + r() * 12.4; y = -85.6 + r() * 11.3 } while (!dentro(x, y)); d.position.copy(V(x, y, Z + 5.45 + .75 * Math.max(0, 1 - Math.hypot(x - c[0], y - c[1]) / 6))); const e = .05 + .06 * r(); d.scale.set(e, e * 4, e); d.rotation.set(r() * .5, r() * 6, r() * .5); tinte(col.setHSL(.115 + r() * .03, .38, .36 + r() * .16)) }, true) }
  // espadana
  { const m = mar([72.15, -77.8], [73.05, -79.85]); const l = m.L, arr = []; for (let k = 0; k <= 8; k++) arr.push([l / 2 + Math.cos(Math.PI * k / 8) * .5, Z + 8.4 + Math.sin(Math.PI * k / 8) * .5]); losa(m, 'sillar', [[0, Z + 5], [l, Z + 5], [l, Z + 9.2], [l * .72, Z + 9.75], [l * .3, Z + 9.7], [0, Z + 9.15]], [[l / 2 - .5, Z + 6.9], [l / 2 + .5, Z + 6.9], ...arr], -.3, .3, '#d6d6d4') }
  // torre
  const T1 = [51.1, -93], T2 = [53.6, -98.4], T3 = [59.5, -95.4], T4 = [57, -90]
  const tw = muro(T1, T2, [[0, 11.4], [2, 11.9], [6, 11.8]], 'sillar', '#d8d8d8', .9), ts = muro(T2, T3, [[0, 11.8], [3, 11.5], [6.7, 11.9]], 'sillar', '#d8d8d8', .9); muro(T3, T4, [[0, 11.9], [6, 11.6]], 'sillar', '#d8d8d8', .9); const tn = muro(T4, T1, [[0, 11.6], [4, 11.9], [6.7, 11.4]], 'sillar', '#d8d8d8', .9)
  caja(tn, 'vidrio', 2.2, 2.75, Z + 10, Z + 11, 0, .02, '#2a2622'); caja(tw, 'vidrio', 2.1, 2.6, Z + 8.8, Z + 9.9, 0, .02, '#2a2622')
  { const c = [55.3, -94.2], q = [T1, T2, T3, T4].map(p => V(p[0], p[1], Z + 10.6)); for (let i = 0; i < 4; i++) tri('arido', [q[i], q[(i + 1) % 4], V(...c, Z + 10.9)], new T.Vector3(0, 1, 0), [[0, 0], [5, 0], [2, 3]], seca) }
  const estribo = (m, a, b, v, h) => { caja(m, 'sillar', a, b, Z - .5, Z + h, 0, v, '#d4d4d4'); caja(m, 'sillar', a - .12, b + .12, Z - .5, Z + 1.7, 0, v + .22, '#c9c9c8'); cuad('sillar', [m.P(a, Z + h, v), m.P(b, Z + h, v), m.P(b, Z + h + .7, 0), m.P(a, Z + h + .7, 0)], m.N.clone().add(new T.Vector3(0, 1.6, 0)).normalize(), [[0, 0], [b - a, 0], [b - a, 1.3], [0, 1.3]], '#d4d4d4'); for (const [u, s] of [[a, -1], [b, 1]]) tri('sillar', [m.P(u, Z + h, 0), m.P(u, Z + h, v), m.P(u, Z + h + .7, 0)], m.U.clone().multiplyScalar(s), [[0, 0], [v, 0], [0, .7]], '#d4d4d4') }
  estribo(tw, 3.4, 5.0, 1.15, 8.2); estribo(ts, 2.2, 3.7, 1.05, 8.4)
  // portada apuntada con arquivoltas y verja
  { const u = 16.4, z = Z - .3, pie = [[13.8, z], [19.05, z], [19.05, Z + 4.25], [13.8, Z + 4.3]], a = w => ojiva(u, w, z, Z + 1.75, Z + 1.75 + w * 1.22), A = [2, 1.65, 1.3, .95].map(a)
    losa(N, 'sillar', [pie[0], [u - 2, z], ...A[0].slice(1, -1), [u + 2, z], pie[1], pie[2], pie[3]], null, 0, .34, '#d8d8d6')
    A.slice(0, 3).forEach((o, i) => { const f = A[i + 1], c = [...o, ...f.slice().reverse()]; losa(N, 'sillar', c, null, 0, .26 - i * .08, ['#cccbc8', '#dad9d6', '#c8c7c4'][i]) })
    relleno([A[3]], q => tri('liso', q.map(p => N.P(p[0], p[1], .03)), N.N, q, '#2b2723')); for (let k = -8; k <= 8; k++) { const x = u + k * .11, t = Math.abs(k) * .11 / .95, zt = Z + 1.75 + 1.16 * Math.sqrt(Math.max(0, 1 - t * t)) - .08; barra('metal', N.P(x, Z + .1, .06), N.P(x, Math.min(zt, Z + 2.35), .06), .014, '#2a2826', 4) } for (const h of [.25, 1.2, 2.2]) caja(N, 'metal', u - .93, u + .93, Z + h, Z + h + .06, .04, .075, '#2a2826') }
  for (const [a, b, z0, z1] of [[.8, 1.5, 2, 2.6], [4.1, 4.5, 1.3, 1.9], [11.3, 11.45, 3.8, 4.9]]) { if (b - a > .2) caja(N, 'sillar', a - .16, b + .16, Z + z0 - .16, Z + z1 + .16, 0, .03, '#d8d8d6'); caja(N, 'vidrio', a, b, Z + z0, Z + z1, .03, .04, '#1f1c1a') }
}
// avisa(paso, casa, hechas, total): se levanta por partes, dejando pintar la pantalla de carga entre medias
const respira = () => new Promise(r => setTimeout(r))
export async function mundo(E, mats, H, avisa = () => {}) {
  let reloj = performance.now(); const pausa = async () => { if (performance.now() - reloj > 28) { await respira(); reloj = performance.now() } }, cuenta = new Set(), nCasas = new Set(E.cuerpos.map(c => c.casa)).size, nPar = new Set(E.paredes.map(f => f.casa)).size
  matMata = mats.hojas
  const g = new T.Group(), arriba = new T.Vector3(0, 1, 0)
  const gi = .355, giro = q => [q[0] * Math.cos(gi) + q[1] * Math.sin(gi), q[1] * Math.cos(gi) - q[0] * Math.sin(gi)]
  for (const [k, z, mt, c] of [['solar', 0, 'tierra', '#e2dccb'], ['plaza', 0, 'adoquin'], ['enlosado', 0, 'losa', '#ffffff'], ['cesped', .05, 'hierba'], ['terrizo', 0, 'tierra', '#efe2c4'], ['cemento', 0, 'cemento'], ['rosa', .01, 'losetas', '#f2b9b0'], ['acera', .11, 'baldosa'], ['losas', .11, 'cemento', '#efe7da'], ['rojas', .11, 'losetas', '#eebdb2'], ['asfalto', .02, 'cemento', '#a9adb5'], ['empedrado', .03, 'canto', '#f5f1ea'], ['paseo', 0, 'canto', '#ffffff'], ['camino', .02, 'tierra', '#efe6d2'], ['prado', 0, 'hierba', '#b9d08e'], ['orilla', .06, 'cemento', '#f6efe2'], ['parque', .1, 'losetas', '#ffffff'], ['cancha', .1, 'cemento', '#d8b5a4'], ['caucho1', .11, 'cemento', '#5d8a80'], ['caucho2', .11, 'cemento', '#6f9f74'], ['bascula', .03, 'cemento', '#eceae6'], ['jardin', .3, 'cemento', '#efe6d4'], ['campo', 0, 'campo']]) for (const t of E.suelo[k]) {
    const q = [0, 3, 6].map(i => [t[i], t[i + 1], t[i + 2]]), uv = k === 'campo' ? q.map(p => [(p[0] + 680) / 1800, (p[1] + 500) / 1400]) : ['plaza', 'acera', 'enlosado'].includes(k) ? q.map(giro) : k === 'paseo' ? q.map(p => [p[0] * .56 - p[1] * .83, p[0] * .83 + p[1] * .56]) : q
    const p = q.map(v => V(v[0], v[1], v[2] + z)), n = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize(); if (n.y < 0) n.negate(); tri(mt, p, n, uv, c)
  }
  for (const r0 of E.bordillo.flat()) { const r = r0.filter((p, i) => { const q = r0[(i + 1) % r0.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]) > .012 || i % 9 === 0 }); for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > .0005) cuad('cemento', [V(...a, H(...a) - .1), V(...b, H(...b) - .1), V(...b, H(...b) + .11), V(...a, H(...a) + .11)], V(-(b[1] - a[1]) / l, (b[0] - a[0]) / l, 0), [[a[0] + a[1], 0], [a[0] + a[1] + l, 0], [a[0] + a[1] + l, .2], [a[0] + a[1], .2]], [1.25, 1.2, 1.12]) } }
  // valle alrededor, con menos detalle
  { const P = 25, X = -1450, Y = 1720, m = {}
    for (const t of E.suelo.campo) m[Math.floor((t[0] - X) / P) + ',' + Math.floor((Y - t[1]) / P)] = 1
    for (const k of ['plaza', 'cemento', 'rosa', 'enlosado', 'cesped', 'terrizo', 'asfalto', 'empedrado', 'camino', 'prado', 'orilla']) for (const t of E.suelo[k]) m[Math.floor((t[0] - X) / P) + ',' + Math.floor((Y - t[1]) / P)] = 1
    const lleno = (i, j) => m[i + ',' + j], junto = (i, j, n) => { for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) if (lleno(i + a, j + b)) return true; return false }
    const pieza = (c, d, t, baja, faldon) => {
      const fina = c >= -680 && c + t <= 1120 && d <= 900 && d - t >= -500, mt = fina ? 'valle' : 'lejos'; if (fina && t === 25 && baja < 1) { for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) pieza(c + a * 12.5, d - b * 12.5, 12.5, baja, faldon || c < -654 || c + t > 1094 || d > 874 || d - t < -474); return }      // donde llega la foto buena, la buena y con el relieve mas fino
      const q = [[c, d], [c + t, d], [c + t, d - t], [c, d - t]], z = q.map(v => H(...v) - baja), uv = q.map(v => fina ? [(v[0] + 680) / 1800, (v[1] + 500) / 1400] : [(v[0] + 1480) / 3200, (v[1] + 1450) / 3200]), p = q.map((v, k) => V(v[0], v[1], z[k])), n = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize(); if (n.y < 0) n.negate(); cuad(mt, p, n, uv)
      if (faldon || !fina && t === 25 && baja < 1 && c > -706 && c < 1126 && d < 926 && d > -506) for (let k = 0; k < 4; k++) { const l = (k + 1) % 4, w = [p[k], p[l], V(q[l][0], q[l][1], z[l] - 6), V(q[k][0], q[k][1], z[k] - 6)]; for (const s of [1, -1]) cuad(mt, w, V((q[l][1] - q[k][1]) / t * s, -(q[l][0] - q[k][0]) / t * s, 0), [uv[k], uv[l], uv[l], uv[k]], undefined, n) }      // la falda tapa las rendijas: con la luz del suelo, para que no se vea como una raya negra
    }
    for (let i = 0; i < 125; i++) for (let j = 0; j < 125; j++) {
      const c = X + i * P, d = Y - j * P; let dentro = true; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (!lleno(i + a, j + b)) dentro = false
      if (dentro) { pieza(c, d, P, 3.5, false); continue }
      if (junto(i, j, 1)) pieza(c, d, P, 3.5, false)
      if (junto(i, j, 1)) { for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) pieza(c + a * 5, d - b * 5, 5, lleno(i, j) ? .3 : .02, false) } else pieza(c, d, P, .05, junto(i, j, 2))
    } }
  for (const e of E.esquinas) { const l = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]), nx = (e.b[1] - e.a[1]) / l * .012, ny = -(e.b[0] - e.a[0]) / l * .012, q = p => [p[0] + nx, p[1] + ny]; cuad(e.mat, [V(...q(e.a), e.z), V(...q(e.b), e.z), V(...q(e.b), e.t), V(...q(e.a), e.t)], V((e.b[1] - e.a[1]) / l, -(e.b[0] - e.a[0]) / l, 0), [[0, e.z], [l, e.z], [l, e.t], [0, e.t]]) }
  for (const c of E.cuerpos) {
    cuenta.add(c.casa); avisa('casa', c.casa, cuenta.size, nCasas); await pausa()
    for (const w of c.muros) { const l = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), n = V((w.b[1] - w.a[1]) / l, -(w.b[0] - w.a[0]) / l, 0), p = t => [w.a[0] + (w.b[0] - w.a[0]) * t, w.a[1] + (w.b[1] - w.a[1]) * t], z0 = c.base || w.z; for (let i = 0; i + 1 < w.t.length; i++) { const [t0, h0] = w.t[i], [t1, h1] = w.t[i + 1]; cuad(c.muro, [V(...p(t0), z0), V(...p(t1), z0), V(...p(t1), h1), V(...p(t0), h0)], n, [[t0 * l, z0], [t1 * l, z0], [t1 * l, h1], [t0 * l, h0]], c.color) } if (c.zoc && w.s !== null && l > .3) caja(marco(w.a, w.b, [(w.b[1] - w.a[1]) / l, -(w.b[0] - w.a[0]) / l]), c.zoc[1], 0, l, w.z, w.s + c.zoc[0], 0, .04, c.zoc[2]) }
    if (c.teja) tejado(c)
  }
  const doble = (f, i) => E.paredes.some((q, j) => j !== i && q.casa === f.casa && Math.hypot(q.a[0] - f.a[0], q.a[1] - f.a[1]) + Math.hypot(q.b[0] - f.b[0], q.b[1] - f.b[1]) < .3 && (q.huecos.length > f.huecos.length || q.huecos.length === f.huecos.length && j > i))      // una fachada apuntada dos veces: vale la que tiene puertas y ventanas
  cuenta.clear(); for (const [i, f] of E.paredes.entries()) { if (doble(f, i)) continue; cuenta.add(f.casa); avisa('fachada', f.casa, cuenta.size, nPar); await pausa(); pared(f); if (f.mural) mural(g, f); for (const [u, z] of f.faroles || []) farol(f, u, z) }
  avisa('sitios'); await respira(); iglesia(E); ayuntamiento(H); polideportivo(g, E.poli, H); await respira(); aleros(E, g); await respira()
  for (const [ax, ay, bx, by, za, zb, h] of E.tapias) {
    const l = Math.hypot(bx - ax, by - ay), m = marco([ax, ay], [bx, by], [(by - ay) / l, -(bx - ax) / l]), up = new T.Vector3(0, 1, 0), P = m.P, d = .15, uz = [[0, za], [l, zb]]
    for (const s of [-1, 1]) cuad('piedra', [P(0, za - .8, d * s), P(l, zb - .8, d * s), P(l, zb + h, d * s), P(0, za + h, d * s)], m.N.clone().multiplyScalar(s), [[0, za - .8], [l, zb - .8], [l, zb + h], [0, za + h]])
    for (const [u, z, s] of [[0, za, -1], [l, zb, 1]]) cuad('piedra', [P(u, z - .8, -d), P(u, z - .8, d), P(u, z + h, d), P(u, z + h, -d)], m.U.clone().multiplyScalar(s), [[0, 0], [.3, 0], [.3, h], [0, h]])
    cuad('piedra', [P(0, za + h, -d - .03), P(l, zb + h, -d - .03), P(l, zb + h, d + .03), P(0, za + h, d + .03)], up, [[0, 0], [l, 0], [l, .36], [0, .36]], '#d8cdb8')
    for (const q of [-1, 1]) cuad('piedra', [P(0, za + h, d * q), P(l, zb + h, d * q), P(l, zb + h, (d + .03) * q), P(0, za + h, (d + .03) * q)], up.clone().negate(), [[0, 0], [l, 0], [l, .05], [0, .05]], '#a89d88')
  }
  for (const [a, b] of E.valla) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = marco(a, b, [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]), k = Math.ceil(l / 2.8); for (let i = 0; i <= k; i++) barra('metal', m.P(l * i / k, 0), m.P(l * i / k, 1.9), .025, '#8e8f8d'); for (let z = .15; z < 1.95; z += .29) barra('metal', m.P(0, z), m.P(l, z), .006, '#8e8f8d', 3) }
  // balcon curvo de la 99
  {
    const q = [[14.7, -22.5], [15.1, -22.9], [15.4, -23.2], [15.8, -23.4], [16.3, -23.5], [16.7, -23.5], [17.1, -23.4], [17.6, -23.3]]
    for (let i = 0; i < 7; i++) {
      const a = q[i], b = q[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), w = marco(a, b, [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]), L = 'ladrillo_nuevo'
      for (const [z0, z1] of [[-.3, 3.35], [5.55, 6.1]]) cuad(L, [w.P(0, z0), w.P(l, z0), w.P(l, z1), w.P(0, z1)], w.N, [[i * .5, z0], [i * .5 + l, z0], [i * .5 + l, z1], [i * .5, z1]])
      caja(w, 'revoco_blanco', 0, l, -.3, .75, 0, .035); caja(w, 'revoco_blanco', -.02, l + .02, 3.3, 3.4, 0, .06, '#c9a58c')
      for (const z of [3.5, 4.35]) barra('metal', V(...a, z), V(...b, z), .016, HIERRO)
      for (let k = 0; k < 4; k++) barra('metal', w.P(l * k / 4, 3.4), w.P(l * k / 4, 4.35), .009, HIERRO, 4)
    }
    const A = [13.9, -20.5], B = [19.2, -22.7], l = Math.hypot(B[0] - A[0], B[1] - A[1]), w = marco(A, B, [(B[1] - A[1]) / l, -(B[0] - A[0]) / l])
    cuad('revoco_claro', [w.P(.2, 3.35), w.P(l - .2, 3.35), w.P(l - .2, 5.6), w.P(.2, 5.6)], w.N, [[0, 0], [l, 0], [l, 2.2], [0, 2.2]]); caja(w, 'liso', l * .42, l * .72, 3.4, 5.45, 0, .05, '#4a342b'); caja(w, 'revoco_blanco', l * .42 - .14, l * .42, 3.4, 5.6, 0, .07); caja(w, 'revoco_blanco', l * .72, l * .72 + .14, 3.4, 5.6, 0, .07)
    relleno([[A, ...q, B]], t => { tri('baldosa', t.map(p => V(p[0], p[1], 3.38)), arriba, t); tri('revoco_blanco', t.map(p => V(p[0], p[1], 5.6)), arriba.clone().negate(), t) })
    const c = q[1], d = q[6], e = Math.hypot(d[0] - c[0], d[1] - c[1]), v = marco(c, d, [(d[1] - c[1]) / e, -(d[0] - c[0]) / e])
    for (const [a, b, z0, z1] of [[.18, .36, 1.15, 2.95], [1.72, 1.9, 1.15, 2.95], [.18, 1.9, 2.77, 2.95], [.18, 1.9, 1.05, 1.2]]) caja(v, 'revoco_blanco', a, b, z0, z1, 0, .4)
    caja(v, 'vidrio', .36, 1.72, 1.2, 2.77, 0, .365, '#262d31'); for (let z = 1.7; z < 2.75; z += .055) caja(v, 'liso', .37, 1.71, z, z + .05, .365, .385, '#4a342b'); caja(v, 'liso', 1.01, 1.07, 1.2, 1.7, .365, .385, '#5a3a28')
  }
  mobiliario(g, E, H); recuestos(g, E, H); parque(g, E.parque, H); escuela(g, E.escuela, H); cierres(g, E.cierres, H); carreteras(g, E.carr, H); senales(g, E, H); triana(g, E.triana, H); ronda(g, E.ronda, H); for (const [x, y, h, a, b, mas] of E.luces.brazos) { const z = H(x + a * .5, y + b * .5); farola(x + (mas ? a * .07 : 0), y + (mas ? b * .07 : 0), z + h, [a, b]); if (mas) { barra('metal', V(x + a * .07, y + b * .07, z + mas), V(x + a * .07, y + b * .07, z + h + .02), .03, '#8b8d8c'); for (const q of [mas + .15, mas + .8]) barra('metal', V(x - a * .02, y - b * .02, z + q), V(x + a * .08, y + b * .08, z + q), .02, '#6d6f6e', 4) } }
  for (const [x, y, h, a, b, mt] of E.luces.postes) cosa('farola', () => { const z = H(x, y), c = mt === 'madera' ? '#8a7055' : mt === 'metal' ? '#8e9190' : '#e4dfd4'; barra(mt, V(x, y, z - .2), V(x, y, z + h), mt === 'madera' ? .1 : mt === 'metal' ? .055 : .13, c, mt === 'cemento' ? 4 : 8); farola(x, y, z + h - 1.4, [a, b]) })
  tendido(H)
  for (const [x, y, h, a, b, poste] of E.luces.forja_suelta) { const z = H(x + a * .5, y + b * .5), k = poste ? .1 : 0; if (poste) barra('madera', V(x, y, z - .3), V(x, y, z + poste), .11, '#8a7055', 8); farol({ a: [x + a * k - b, y + b * k + a], b: [x + a * k + b, y + b * k - a], n: [a, b] }, 1, z + h) }
  bar(g, E.mob.bar, H)
  avisa('campo'); await respira(); salvador(g, H); g.add(cipres(-28.4, 6.4)); farola(-1.25, 6.85, 5.1, [.9, .43]); farola(6.45, -12.9, 5.2, [.935, .355])
  for (const [kk, l] of Object.entries(lotes)) { const k = kk.split('|')[0]; const b = new T.BufferGeometry(); for (const [n, d, s] of [['position', l.p, 3], ['normal', l.n, 3], ['uv', l.u, 2], ['color', l.c, 3]]) b.setAttribute(n, new T.Float32BufferAttribute(d, s)); const me = new T.Mesh(b, mats[k]); me.castShadow = !['adoquin', 'cemento', 'baldosa', 'losa', 'tierra', 'hierba', 'campo', 'valle', 'lejos'].includes(k); me.receiveShadow = true; me.userData.mat = k; if (l.s) me.userData.sueltas = l.s; b.computeBoundingSphere(); g.add(me) }
  // las chimeneas van en piezas aparte y no entran en la cuenta de lo visible en las carreras: asi vale la medida que ya estaba hecha
  lotes = {}; chimeneas(); { const J = {}; for (const [kk, l] of Object.entries(lotes)) { const q = J[kk.split('|')[0]] ??= { p: [], n: [], u: [], c: [] }; for (const w in q) for (const v of l[w]) q[w].push(v) } for (const [k, l] of Object.entries(J)) { const b = new T.BufferGeometry(); for (const [n, d, s] of [['position', l.p, 3], ['normal', l.n, 3], ['uv', l.u, 2], ['color', l.c, 3]]) b.setAttribute(n, new T.Float32BufferAttribute(d, s)); const me = new T.Mesh(b, mats[k]); me.castShadow = me.receiveShadow = true; me.userData.mat = k; me.userData.aparte = true; b.computeBoundingSphere(); g.add(me) } }
  await respira(); g.userData.paisaje = paisaje(g, H, mats, E.bajada.ejes, E.suelo)
  lotes = {}; g.userData.luces = luces; luces = []; g.userData.cosas = cosas; cosas = []
  return g
}
