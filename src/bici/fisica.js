// Las cuatro bicis de «Pillar en bici» y como se mueven. A paso fijo; no dibuja ni sabe de pantallas
export const DT = 1 / 60, ZONA = [-146, 246, -156, 216]      // ZONA: hasta donde se juega, x y z de three.js
// tope: m/s sin sprint; acel: lo que arranca; giro: cuanto gira; bordillo: parte de la velocidad que pierde en uno normal (12 cm)
// aguanta: parte de la fuerza que le quita cada choque del otro (el servidor lleva la misma cuenta); muro: parte de lo que frena al dar con una pared o una cosa
export const BICIS = [
  { id: 'paseo', nombre: 'De paseo', lema: 'Vale para todo', tope: 8.4, acel: 3.2, giro: 1, bordillo: .38, ficha: [.72, .8, .68, .55, .5] },
  { id: 'cambios', nombre: 'Con cambios', lema: 'La que más corre, pero tarda en coger velocidad', tope: 10.4, acel: 2.4, giro: .92, bordillo: .5, ficha: [1, .42, .5, .25, .5] },
  { id: 'btt', nombre: 'BTT', lema: 'Gira mejor y los bordillos apenas la frenan', tope: 7.8, acel: 3.2, giro: 1.25, bordillo: .1, ficha: [.62, .84, 1, 1, .5] },
  { id: 'antigua', nombre: 'Antigua', lema: 'De hierro: pesa mucho, pero los golpes le hacen menos de la mitad', tope: 8.15, acel: 2.7, giro: .98, bordillo: .3, aguanta: .4, muro: .5, ficha: [.68, .55, .64, .65, 1] }
]
export const BICI = id => BICIS.find(b => b.id === id) || BICIS[0]
// quien persigue corre un poco mas con la misma bici, con sprint y sin el
export const PERSIGUE = 1.08
// cuando son varios a por uno, cada uno corre un poco menos y quita menos: [cuanto corre, parte de la fuerza que quita], por cuantos persiguen (el servidor lleva la misma cuenta)
export const CONTRA = [, [PERSIGUE, 1], [1.04, .6], [1.02, .45]], bicide = (id, papel, n = 1) => papel === 'persigue' ? { ...BICI(id), tope: BICI(id).tope * (CONTRA[n] || CONTRA[1])[0] } : BICI(id)
export const SPRINT = { corre: 1.25, tira: 1.9, dura: 5, recarga: 18 }      // dura: segundos seguidos hasta gastarlo; recarga: lo que tarda en volver a llenarse
const lim = (v, a, b) => v < a ? a : v > b ? b : v, R = .3, DEL = .5, DET = -.42      // un circulo en cada rueda
export class Bici {
  // m: el mapa prestado (carreras/mapa.js); caja: hasta donde llega la zona de juego
  constructor(m, tipo, caja) { this.m = m; this.T = tipo; this.caja = caja; this.sucesos = []; this.t = { x: 0, y: 0, z: 0 }; this.pon(0, 0, 0) }
  pon(x, z, g) { Object.assign(this, { x, z, g, v: 0, w: 0, manilla: 0, sprint: 1, esprinta: false, agotado: false, golpe: 0, salto: 0, pedal: 0, rueda: 0, bueno: [x, z, g], fuera: 0 }); this.hd = this.alto(DEL); this.ha = this.alto(DET); this.y = this.m.suelo(x, z) }
  alto(d) { return this.m.suelo(this.x - Math.sin(this.g) * d, this.z - Math.cos(this.g) * d) }
  suceso(q, v) { if (this.sucesos.length < 20) this.sucesos.push([q, v]) }
  paso(M) {
    const { T, m, t } = this, dt = DT, gas = M.gas || M.sprint ? 1 : 0
    // ---- sprint: se gasta al usarlo y se recupera poco a poco ----
    if (this.sprint <= 0) this.agotado = true; else if (this.agotado && this.sprint > .15 && !M.sprint) this.agotado = false
    this.esprinta = !!M.sprint && !M.freno && !this.agotado && this.sprint > 0
    this.sprint = lim(this.sprint + (this.esprinta ? -dt / SPRINT.dura : dt / SPRINT.recarga), 0, 1)
    // ---- manillar y velocidad ----
    this.manilla += lim(lim(M.giro || 0, -1, 1) - this.manilla, -dt * 7, dt * 7)
    let v = this.v; const tope = T.tope * (this.esprinta ? SPRINT.corre : 1), cuesta = (this.hd - this.ha) / (DEL - DET)
    if (M.freno) v = v > .05 ? Math.max(0, v - 7 * dt) : Math.max(-1.3, v - 2 * dt)
    else if (gas) v += v < 0 ? 5 * dt : v < tope ? T.acel * (this.esprinta ? SPRINT.tira : 1) * (1 - (v / tope) ** 2) * dt : -Math.min(v - tope, 1.6 * dt)
    else v -= Math.sign(v) * Math.min(Math.abs(v), 1.3 * dt)
    if (v > .3) v -= lim(cuesta, -.2, .2) * 2 * dt
    const va = Math.abs(v); this.w = -this.manilla * Math.min(.55 + va * .32, 1.85 - va * .075) * T.giro * (va < .3 ? gas || M.freno ? .8 : 0 : Math.sign(v)); this.g += this.w * dt
    this.x -= Math.sin(this.g) * v * dt; this.z -= Math.cos(this.g) * v * dt
    // ---- paredes y cosas: frenan mucho, y resbala a lo largo para no quedarse clavada ----
    let ex = 0, ez = 0; const s = Math.sin(this.g), c = Math.cos(this.g)
    for (const d of [DEL, DET]) { const x = this.x - s * d, z = this.z - c * d; t.x = x; t.z = z; t.y = m.suelo(this.x, this.z) + .1; if (m.empuja(t, R) > 1e-5) { const a = t.x - x, b = t.z - z; this.x += a; this.z += b; ex += a; ez += b; this.g += lim((-c * a + s * b) * d * 1.1, -.05, .05) } }
    const C = this.caja, x = lim(this.x, C[0], C[1]), z = lim(this.z, C[2], C[3]); this.fuera -= dt; if (x !== this.x || z !== this.z) { ex += x - this.x; ez += z - this.z; this.x = x; this.z = z; if (this.fuera <= 0) { this.fuera = 3; this.suceso('limite', 1) } }
    const l = Math.hypot(ex, ez); this.golpe -= dt
    if (l > 1e-5) { const n = (s * ex + c * ez) / l * Math.sign(v || 1), k = n * Math.abs(v); if (k > .25) { if (k > .9 && this.golpe <= 0) { this.suceso('golpe', k); this.golpe = .4; v *= 1 - Math.min(.9, .45 + n * .5) * (T.muro || 1) } else v *= 1 - Math.min(.5, n * 9 * dt) } else if (Math.abs(v) > 3) v *= 1 - 1.5 * dt }
    if (!m.dentro(this.x, this.z, this.y)) { [this.x, this.z, this.g] = this.bueno; v *= .2 } else this.bueno = [this.x, this.z, this.g]
    // ---- bordillos: la rueda de delante es la que los nota ----
    const hd = this.alto(DEL), sube = hd - this.hd; this.salto -= dt
    if (Math.abs(sube) > .05 && Math.abs(v) > .4 && this.salto <= 0) { this.salto = .22; if (sube > 0) v *= 1 - Math.min(.9, T.bordillo * lim(sube / .12, .6, 1.5)); this.suceso('bordillo', sube) }
    this.hd = hd; this.ha = this.alto(DET); this.y = (this.hd * -DET + this.ha * DEL) / (DEL - DET)
    this.v = v; this.rueda += v * dt / .31; this.pedal += gas && v > -.1 ? Math.max(2.2, v * 1.15) * dt : 0; this.pedalea = gas
  }
}
// distancia entre dos bicis, cada una un segmento de rueda a rueda. a y b: { x, z, g }
export function separa(a, b) {
  const P = q => { const s = Math.sin(q.g), c = Math.cos(q.g); return [q.x - s * .78, q.z - c * .78, q.x + s * .72, q.z + c * .72] }, A = P(a), B = P(b)
  const d = (x, z, q) => { const u = q[2] - q[0], w = q[3] - q[1], t = lim(((x - q[0]) * u + (z - q[1]) * w) / (u * u + w * w), 0, 1); return Math.hypot(x - q[0] - u * t, z - q[1] - w * t) }
  const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]), a1 = [A[0], A[1]], a2 = [A[2], A[3]], b1 = [B[0], B[1]], b2 = [B[2], B[3]]
  if (o(a1, a2, b1) * o(a1, a2, b2) < 0 && o(b1, b2, a1) * o(b1, b2, a2) < 0) return 0
  return Math.min(d(...a1, B), d(...a2, B), d(...b1, A), d(...b2, A))
}
export const CHOQUE = .5
// la fuerza del que huye va de 100 a 0. Cada choque quita segun lo deprisa que se le echa encima el otro (m/s); el servidor hace la misma cuenta. tregua: segundos entre choque y choque
export const GOLPE = { base: 10, porV: 9, max: 60, tregua: 1.2, rebota: .6, frena: .85, sprint: .3 }, quita = (v, id, n = 1) => Math.round(Math.min(GOLPE.max, GOLPE.base + GOLPE.porV * Math.max(0, v)) * (BICI(id).aguanta || 1) * (CONTRA[n] || CONTRA[1])[1])
export const embiste = (a, b) => { const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1, V = o => (-Math.sin(o.g) * dx - Math.cos(o.g) * dz) / d * (o.v || 0); return Math.max(0, V(a) - V(b)) }
