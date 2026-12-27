// El tractor a tamano real: conduce suelto por el pueblo. Es pesado, sube bordillos y solo lo paran las paredes. Mismo trato que Coche, sin muelles ni saltos
import { Quaternion as Q, Vector3 as V, Matrix4 } from 'three'
import { DT, EJE, VIA } from './fisica.js'
import { ESC } from './coche.js'
const lim = (v, a, b) => v < a ? a : v > b ? b : v, E = EJE * ESC, W = VIA * ESC, ALTO = .086 * ESC, R = 1.27, LARGO = .98, TOPE = 38 / 3.6
export class Grande {
  constructor(m) { this.m = m; this.p = new V(); this.pa = new V(); this.q = new Q(); this.qa = new Q(); this.v = new V(); this.w = new V(); this.f = new V(); this.r = new V(); this.u = new V(); this.sucesos = []; this.ruedas = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => ({ l: new V(x * W, 0, z * E), h: 0, gira: 0, toca: true })); this.b = new V(); this.t = new V(); this.M4 = new Matrix4(); this.pon(0, 0, 0) }
  get rumbo() { return this.g }
  suelo(x, z) { return this.m.suelo(x, z) }
  mide() { const s = Math.sin(this.g), c = Math.cos(this.g); this.ruedas.forEach(o => { let h = -1e9; for (const d of [-.3, 0, .3]) { const z = o.l.z + d, x = this.p.x + c * o.l.x + s * z, k = this.p.z - s * o.l.x + c * z; h = Math.max(h, this.suelo(x, k) - (d ? .06 : 0)) } o.m = h }) }
  postura(k) { this.mide(); const [a, b, c, d] = this.ruedas.map(o => (o.h += (o.m - o.h) * k)), y = (a + b + c + d) / 4, s = Math.sin(this.g), n = Math.cos(this.g), cab = Math.atan2((a + b - c - d) / 2, 2 * E), lad = Math.atan2((b + d - a - c) / 2, 2 * W)
    this.f.set(-s * Math.cos(cab), Math.sin(cab), -n * Math.cos(cab)); this.r.set(n * Math.cos(lad), Math.sin(lad), -s * Math.cos(lad)); this.u.crossVectors(this.r, this.f).normalize(); this.r.crossVectors(this.f, this.u).normalize(); this.b.copy(this.f).negate(); this.q.setFromRotationMatrix(this.M4.makeBasis(this.r, this.u, this.b)); this.p.y = y + ALTO }
  pon(x, z, g) { this.p.set(x, 0, z); this.g = g; this.vel = 0; this.volante = 0; this.golpe = 0; this.aire = 0; this.derrapa = 0; this.echando = false; this.turbo = 0; this.v.set(0, 0, 0); this.w.set(0, 0, 0); this.mide(); for (const o of this.ruedas) o.h = o.m; this.postura(1); this.pa.copy(this.p); this.qa.copy(this.q); this.bueno = [x, z, g]; this.n = 0 }
  choca() { const { p, t, m } = this; let tx = 0, tz = 0; for (const d of [LARGO, -LARGO, 0]) { const s = Math.sin(this.g), c = Math.cos(this.g); t.set(p.x - s * d, p.y, p.z - c * d); const x = t.x, z = t.z; if (m.empuja(t, R) > 1e-5) { const ex = t.x - x, ez = t.z - z; p.x += ex; p.z += ez; tx += ex; tz += ez; if (d) this.g += lim((ex * c - ez * s) * -Math.sign(d) * .45, -.03, .03) } } return [tx, tz] }
  paso(M) {
    this.pa.copy(this.p); this.qa.copy(this.q); const dt = DT, gas = M.gas || 0, fr = M.freno || 0; this.volante += (lim(M.giro || 0, -1, 1) - this.volante) * (1 - Math.exp(-dt * 6)); let v = this.vel
    const cuesta = -this.f.y * 2.2; if (fr) v = v > .1 ? Math.max(0, v - 6.5 * dt) : Math.max(-2.8, v - 1.8 * dt); else if (gas) v += v < 0 ? 5 * dt : (3.1 * (1 - Math.pow(Math.min(1, v / TOPE), 2)) + cuesta * .5) * dt; else v -= Math.sign(v) * Math.min(Math.abs(v), 1.7 * dt)
    const aga = this.m.agarre(), wy = -lim(v * Math.tan(this.volante * .78) / (2 * E), -4.2 * aga / Math.max(2, Math.abs(v)), 4.2 * aga / Math.max(2, Math.abs(v))); this.g += wy * dt; if ((gas || fr) && Math.abs(v) < .4) this.g -= this.volante * (fr ? -1 : 1) * .3 * dt;      // atravesado contra una pared, maniobra sola un poco
    this.w.y = wy; const s = Math.sin(this.g), c = Math.cos(this.g); this.p.x -= s * v * dt; this.p.z -= c * v * dt
    const [ex, ez] = this.choca(); const l = Math.hypot(ex, ez); if (l > 1e-5) { const n = (-s * ex - c * ez) / l * Math.sign(v || 1), k = -n * Math.abs(v); if (k > .9 && this.golpe <= 0) { this.sucesos.push(['golpe', Math.min(4, k)]); this.golpe = .5 } if (n < 0) v *= 1 - Math.min(1, -n * (n < -.6 ? .5 : .06)) } this.golpe -= dt
    if (++this.n % 6 === 0) { if (this.m.dentro(this.p.x, this.p.z, this.p.y)) this.bueno = [this.p.x, this.p.z, this.g]; else { [this.p.x, this.p.z, this.g] = this.bueno; v = 0 } }
    this.vel = v; this.v.set(-s * v, 0, -c * v); this.postura(1 - Math.exp(-dt * (4 + Math.abs(v) * 3))); for (const o of this.ruedas) o.gira += v * dt / (.055 * ESC)
  }
}
