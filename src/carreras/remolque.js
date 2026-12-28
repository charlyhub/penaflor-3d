// Remolque rojo de un eje. Va cogido a la bola del tractor y no patina de lado: marcha atras gira al reves que el volante y, si se pasa, hace la tijera
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { DT } from './fisica.js'
import { ESC } from './coche.js'
const lim = (v, a, b) => v < a ? a : v > b ? b : v, giraA = a => ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI
export const BOLA = .25 * ESC, ALTO_BOLA = -.035 * ESC, L = 2.75, TOPE = 1, FONDO = 4.05      // de la bola al eje; angulo maximo entre tractor y remolque
const RU = .42, ANCHO = .9, SUBE = .43
export const REDONDO = [[0, 1.95, .78], [0, 2.75, 1], [0, 3.3, .78], [-.4, 1.6, .37], [.4, 1.6, .37], [-.4, 3.68, .37], [.4, 3.68, .37], [0, .75, .25]]       // [a la derecha, hacia atras, radio]
export class Remolque {
  constructor(m) { this.m = m; this.t = new T.Vector3(); this.g = 0; this.x = this.z = 0; this.y = this.lado = 0; this.gira = 0; this.pen = 9; this.golpe = 0; this.tijera = 0; this.a = {} }
  bola(gr) { return [gr.p.x + Math.sin(gr.g) * BOLA, gr.p.z + Math.cos(gr.g) * BOLA] }
  pon(gr) { this.g = gr.g; [this.x, this.z] = this.bola(gr); this.pen = 9; this.tijera = this.golpe = 0; this.suelo(null); this.guarda() }
  guarda() { this.a = { x: this.x, z: this.z, g: this.g, y: this.y, lado: this.lado } }
  circulos(f) { const s = Math.sin(this.g), c = Math.cos(this.g); for (const [a, b, r] of REDONDO) f(this.x + c * a + s * b, this.z - s * a + c * b, r) }
  metido() { let k = 0; this.circulos((x, z, r) => { this.t.set(x, this.y, z); k = Math.max(k, this.m.empuja(this.t, r)) }); return k }
  angulo(gr) { return giraA(this.g - gr.g) }
  suelo(dt) { const s = Math.sin(this.g), c = Math.cos(this.g), h = [-1, 1].map(l => { let y = -1e9; for (const d of [-.38, -.2, 0, .2, .38]) { const a = l * ANCHO, b = L + d; y = Math.max(y, this.m.suelo(this.x + c * a + s * b, this.z - s * a + c * b) - RU + Math.sqrt(RU * RU - d * d)) } return y }), y = (h[0] + h[1]) / 2, l = Math.atan2(h[1] - h[0], 2 * ANCHO); if (dt === null) { this.y = y; this.lado = l; return } this.y = y > this.y ? this.y + (y - this.y) * Math.min(1, dt * 40) : Math.max(y, this.y - dt * 2.4); this.lado += (l - this.lado) * Math.min(1, dt * 16) }
  // despues de cada paso del tractor. golpea(fuerza, punto, hacia) dice si la pared ha cedido
  paso(gr, golpea) {
    const { x: x0, z: z0, g: g0 } = this; this.guarda(); this.golpe -= DT; this.tijera -= DT
    const vuelve = () => { [gr.p.x, gr.p.z, gr.g] = gr.antes; this.x = x0; this.z = z0; this.g = g0 }
    // el eje solo rueda hacia donde mira
    const ex = x0 + Math.sin(g0) * L, ez = z0 + Math.cos(g0) * L; [this.x, this.z] = this.bola(gr); this.g = g0 + giraA(Math.atan2(ex - this.x, ez - this.z) - g0)
    let q = this.angulo(gr); if (Math.abs(q) > TOPE) { if (gr.vel < 0 && Math.abs(q) > Math.abs(giraA(g0 - gr.antes[2]))) { vuelve(); gr.vel = 0; this.tijera = .4 } else this.g = gr.g + Math.sign(q) * TOPE }
    let toca = 0, fx = 0, fz = 0, punto = null; const s0 = Math.sin(g0), c0 = Math.cos(g0)
    for (let v = 0; v < 2; v++) for (const [a, b, r] of REDONDO) {
      const s = Math.sin(this.g), c = Math.cos(this.g), ox = c * a + s * b, oz = -s * a + c * b, X = this.x + ox, Z = this.z + oz; this.t.set(X, this.y, Z); if (this.m.empuja(this.t, r) < 1e-5) continue
      const dx = this.t.x - X, dz = this.t.z - Z, d = Math.hypot(dx, dz), k = -((X - x0 - c0 * a - s0 * b) * dx + (Z - z0 + s0 * a - c0 * b) * dz) / d / DT; if (k > toca || !punto) { toca = Math.max(k, 0); punto = [this.t.x - dx / d * r, this.t.z - dz / d * r, -dx / d, -dz / d] }
      this.g += lim((oz * dx - ox * dz) / (ox * ox + oz * oz + .1), -.03, .03); const ra = dx * s + dz * c; gr.p.x += s * ra; gr.p.z += c * ra; this.x += s * ra; this.z += c * ra; fx += dx; fz += dz }
    if (punto) { q = this.angulo(gr); if (Math.abs(q) > TOPE) this.g = gr.g + Math.sign(q) * TOPE; const m = Math.max(this.metido(), gr.metido()); if (m > .03 && m > this.pen - 1e-4) { vuelve(); gr.vel *= .2 } else this.pen = m
      const l = Math.hypot(fx, fz), n = l > 1e-6 ? (-Math.sin(gr.g) * fx - Math.cos(gr.g) * fz) / l * Math.sign(gr.vel || 1) : 0; let cede = false; if (toca > .9 && this.golpe <= 0) { cede = golpea(toca, punto); this.golpe = .35 } if (n < -.15) gr.vel *= 1 - Math.min(1, -n * (cede ? .35 : .5)) } else this.pen = 0
    const av = (this.x - x0) * -Math.sin(this.g) + (this.z - z0) * -Math.cos(this.g); this.gira += av / RU; this.suelo(DT)
  }
}
// ---- el modelo, en metros: el cero esta en la bola y el remolque se alarga hacia atras ----
export function hazRemolque(sombra) {
  const g = new T.Group(), M = (c, r, m = 0, mas) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...mas }), rojo = M('#b3231a', .38), osc = M('#8a1711', .45), hie = M('#3a3d40', .55, .35), gris = M('#9a9fa3', .35, .5), goma = M('#19191b', .94), chapa = M('#6f665a', .75, .2), cla = M('#ece5d3', .42), luz = M('#a01712', .3, 0, { emissive: '#ff2a18', emissiveIntensity: .35 }), nar = M('#f08a1c', .3, 0, { emissive: '#ff8a10', emissiveIntensity: .35 })
  const mon = new Map(), O = new T.Object3D(), pon = (e, m, x, y, z, rx = 0, ry = 0, rz = 0, d = mon) => { O.position.set(x, y, z); O.rotation.set(rx, ry, rz); O.updateMatrix(); e.applyMatrix4(O.matrix); e = e.index ? e.toNonIndexed() : e; d.has(m) ? d.get(m).push(e) : d.set(m, [e]) }, caja = (a, b, c, m, x, y, z, rx, ry, rz) => pon(new RoundedBoxGeometry(a, b, c, 1, Math.min(a, b, c) * .16), m, x, y, z, rx, ry, rz), cil = (r, l, m, x, y, z, eje = 'x', n = 14, d) => pon(new T.CylinderGeometry(r, r, l, n), m, x, y, z, eje === 'z' ? Math.PI / 2 : 0, 0, eje === 'x' ? Math.PI / 2 : 0, d)
  // lanza en A, argolla, pata de apoyo y manguera
  pon(new T.TorusGeometry(.055, .02, 8, 18), gris, 0, .02, 0, Math.PI / 2); caja(.09, .08, .3, hie, 0, .02, .2); for (const s of [-1, 1]) caja(.07, .09, 1.2, osc, s * .2, .04, .86, 0, s * .3)
  caja(.5, .06, .06, osc, 0, .04, .95); cil(.032, .5, gris, -.13, .13, .5, 'y'); cil(.022, .16, hie, -.13, .4, .5, 'x'); cil(.05, .03, hie, -.13, -.13, .5, 'y')
  pon(new T.TubeGeometry(new T.CatmullRomCurve3([[.02, .06, -.02], [.05, .02, .3], [.1, .12, .8], [.12, .13, 1.4]].map(p => new T.Vector3(...p))), 16, .012, 6), hie, 0, 0, 0)
  // bastidor y eje
  for (const s of [-1, 1]) { caja(.08, .1, 2.6, osc, s * .36, .1, 2.68); caja(.06, .14, .5, hie, s * .5, .04, L) } for (const z of [1.45, 2.1, 3.3, 3.9]) caja(.8, .07, .07, osc, 0, .1, z); cil(.045, 1.7, hie, 0, -.01, L); cil(.05, .9, gris, 0, .02, 2.1, 'z')
  // caja: fondo, laterales con costillas, trasera con pestillos
  const w = .77, z0 = 1.32, z1 = FONDO - .04, zm = (z0 + z1) / 2, l = z1 - z0, y0 = .17, h = .58; caja(w * 2, .05, l, chapa, 0, y0, zm); for (const s of [-1, 1]) { caja(.04, h, l, rojo, s * w, y0 + h / 2, zm); caja(.075, .06, l + .05, osc, s * w, y0 + h, zm); caja(.06, .07, l, osc, s * (w + .015), y0 + .02, zm); for (let i = 0; i < 7; i++) caja(.045, h - .04, .055, osc, s * (w + .032), y0 + h / 2, z0 + .04 + i * (l - .08) / 6); for (const y of [.22, .38]) caja(.012, .03, l - .1, osc, s * (w + .022), y0 + y, zm) }
  for (const [z, s] of [[z0, -1], [z1, 1]]) { caja(w * 2 + .04, h, .04, rojo, 0, y0 + h / 2, z); caja(w * 2 + .1, .06, .075, osc, 0, y0 + h, z); for (const x of [-.4, 0, .4]) caja(.055, h - .04, .045, osc, x, y0 + h / 2, z + s * .032) } for (const s of [-1, 1]) { cil(.018, .16, gris, s * (w - .08), y0 + h - .1, z1 + .045, 'y'); cil(.022, .1, gris, s * (w - .1), y0 + .04, z1 + .04, 'x') }
  // guardabarros, luces y triangulos de atras
  for (const s of [-1, 1]) {
    caja(.2, .1, .03, hie, s * .56, .06, z1 + .03); caja(.09, .075, .02, luz, s * .6, .06, z1 + .05); caja(.055, .075, .02, nar, s * .51, .06, z1 + .05); const t = new T.CylinderGeometry(.075, .075, .012, 3); pon(t, luz, s * .3, .07, z1 + .05, Math.PI / 2, 0, 0); caja(.05, .04, .015, nar, s * (w + .062), y0 + .06, z0 + .3) } caja(.34, .1, .015, cla, 0, .05, z1 + .045)
  // los guardabarros, plancha a plancha: un arco sobre cada rueda
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const a = -1.12 + i * .28; caja(.3, .022, .148, rojo, s * ANCHO, -.01 + Math.cos(a) * (RU + .07), L + Math.sin(a) * (RU + .07), a) }
  for (const [m, V] of mon) { const o = new T.Mesh(mergeGeometries(V.map(q => { for (const k of Object.keys(q.attributes)) if (!['position', 'normal'].includes(k)) q.deleteAttribute(k); return q })), m); g.add(o) }
  // ruedas
  const rue = [-1, 1].map(s => { const d = new Map(), r = new T.Group(); r.position.set(s * ANCHO, -.01, L); const e = new T.LatheGeometry([[.23, -.1], [.33, -.125], [.4, -.115], [RU, -.08], [RU, .08], [.4, .115], [.33, .125], [.23, .1]].map(q => new T.Vector2(...q)), 32); pon(e, goma, 0, 0, 0, 0, 0, Math.PI / 2, d); cil(.235, .13, cla, 0, 0, 0, 'x', 24, d); cil(.07, .2, hie, 0, 0, 0, 'x', 14, d); for (let i = 0; i < 5; i++) cil(.015, .16, gris, 0, Math.cos(i * 1.2566) * .13, Math.sin(i * 1.2566) * .13, 'x', 6, d)
    for (let i = 0; i < 20; i++) { const a = i * .31416; pon(new T.BoxGeometry(.2, .012, .045), goma, 0, Math.cos(a) * RU, Math.sin(a) * RU, a, 0, 0, d) }
    for (const [m, V] of d) { for (const q of V) q.deleteAttribute('uv'); r.add(new T.Mesh(mergeGeometries(V), m)) } g.add(r); return r })
  const so = new T.Mesh(sombra.geometry.clone(), sombra.material.clone()); so.renderOrder = 3; so.scale.set(5, 1, 4.6); so.material.opacity = .8
  g.traverse(o => { o.castShadow = false; o.receiveShadow = false })
  const f = new T.Vector3(), r = new T.Vector3(), u = new T.Vector3(), b = new T.Vector3(), mt = new T.Matrix4(), e = new T.Vector3()
  return { g, so, luz, pinta(R, bola, inter) {      // bola: donde esta la del tractor, ya dibujado
    const a = R.a, h = a.g + giraA(R.g - a.g) * inter, y = a.y + (R.y - a.y) * inter, la = a.lado + (R.lado - a.lado) * inter, s = Math.sin(h), c = Math.cos(h); e.set(bola.x + s * L, y + SUBE, bola.z + c * L); f.subVectors(bola, e).normalize(); r.set(c * Math.cos(la), Math.sin(la), -s * Math.cos(la)); u.crossVectors(r, f).normalize(); r.crossVectors(f, u).normalize(); b.copy(f).negate(); g.quaternion.setFromRotationMatrix(mt.makeBasis(r, u, b)); g.position.copy(bola); for (const w of rue) w.rotation.x = -R.gira
    so.position.set(bola.x + s * 2.7, y + .035, bola.z + c * 2.7); so.quaternion.copy(g.quaternion) } }
}
