// El tractor a tamano real: conduce suelto por el pueblo. Es pesado, sube bordillos y solo lo paran las paredes. Mismo trato que Coche, sin muelles ni saltos
import { Quaternion as Q, Vector3 as V, Matrix4 } from 'three'
import { DT } from './fisica.js'
import { TRUENO } from './viejo.js'
import { ESC } from './coche.js'
const lim = (v, a, b) => v < a ? a : v > b ? b : v, ALTO = .086 * ESC
export class Grande {
  constructor(m, tipo = TRUENO) { this.m = m; this.T = tipo; this.p = new V(); this.pa = new V(); this.q = new Q(); this.qa = new Q(); this.v = new V(); this.w = new V(); this.f = new V(); this.r = new V(); this.u = new V(); this.sucesos = []; this.ruedas = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => ({ l: new V(x * tipo.via, 0, z * tipo.eje), h: 0, gira: 0, toca: true })); this.b = new V(); this.t = new V(); this.M4 = new Matrix4(); this.pon(0, 0, 0) }
  get rumbo() { return this.g }
  // cambia de tractor sin moverse del sitio
  tipo(t) { this.T = t; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, z], i) => this.ruedas[i].l.set(x * t.via, 0, z * t.eje)); this.pon(this.p.x, this.p.z, this.g) }
  suelo(x, z) { return this.m.suelo(x, z) }
  // cada rueda rueda por encima de lo que pisa: su altura es la del aro que toca el bordillo, no la del punto de abajo
  mide() { const s = Math.sin(this.g), c = Math.cos(this.g); this.ruedas.forEach((o, i) => { const r = this.T.r[i < 2 ? 0 : 1]; let h = -1e9; for (const w of [-.17, .17]) for (let k = -6; k <= 6; k++) { const d = k / 6 * r * .93, z = o.l.z + d, l = o.l.x + w; h = Math.max(h, this.suelo(this.p.x + c * l + s * z, this.p.z - s * l + c * z) - r + Math.sqrt(r * r - d * d)) } o.m = h }) }
  postura(dt) { this.mide(); for (const o of this.ruedas) { const cae = o.h - o.m; if (cae <= 0 || dt === null) { o.sube = -cae; o.h = o.m; o.vy = 0 } else { o.vy = (o.vy || 0) + 9.8 * dt; o.h = Math.max(o.m, o.h - o.vy * dt); if (o.h === o.m) o.vy = 0; o.sube = 0 } } const [a, b, c, d] = this.ruedas.map(o => o.h), y = (a + b + c + d) / 4, s = Math.sin(this.g), n = Math.cos(this.g), cab = Math.atan2((a + b - c - d) / 2, 2 * this.T.eje), lad = Math.atan2((b + d - a - c) / 2, 2 * this.T.via)
    this.f.set(-s * Math.cos(cab), Math.sin(cab), -n * Math.cos(cab)); this.r.set(n * Math.cos(lad), Math.sin(lad), -s * Math.cos(lad)); this.u.crossVectors(this.r, this.f).normalize(); this.r.crossVectors(this.f, this.u).normalize(); this.b.copy(this.f).negate(); this.q.setFromRotationMatrix(this.M4.makeBasis(this.r, this.u, this.b)); this.p.y = y + ALTO }
  pon(x, z, g) { this.p.set(x, 0, z); this.g = g; this.vel = 0; this.volante = 0; this.golpe = this.bache = 0; this.pen = 9; this.aire = 0; this.derrapa = 0; this.echando = false; this.turbo = 0; this.v.set(0, 0, 0); this.w.set(0, 0, 0); this.mide(); for (const o of this.ruedas) o.h = o.m; this.postura(null); this.pa.copy(this.p); this.qa.copy(this.q); this.bueno = [x, z, g]; this.n = 0 }
  circulos(f) { const s = Math.sin(this.g), c = Math.cos(this.g); for (const [a, b, r] of this.T.bolas) f(this.p.x + c * a + s * b, this.p.z - s * a + c * b, r) }
  choca() { const { p, t, m } = this; let tx = 0, tz = 0; for (const [a, b, R] of this.T.bolas) { const s = Math.sin(this.g), c = Math.cos(this.g), ox = c * a + s * b, oz = -s * a + c * b; t.set(p.x + ox, p.y, p.z + oz); const x = t.x, z = t.z; if (m.empuja(t, R) > 1e-5) { const ex = t.x - x, ez = t.z - z, le = Math.hypot(ex, ez); if (le > this.mas) { this.mas = le; this.punto = [t.x - ex / le * R, t.z - ez / le * R, -ex / le, -ez / le] } p.x += ex; p.z += ez; tx += ex; tz += ez; if (a || b) this.g += lim((oz * ex - ox * ez) / (ox * ox + oz * oz + .6) * .6, -.025, .025) } } return [tx, tz] }
  // no cabe: cuanto se quedaria metido en las paredes
  metido() { const { p, t, m } = this, s = Math.sin(this.g), c = Math.cos(this.g); let k = 0; for (const [a, b, R] of this.T.bolas) { t.set(p.x + c * a + s * b, p.y, p.z - s * a + c * b); k = Math.max(k, m.empuja(t, R)) } return k }
  paso(M) {
    const g0 = this.g;
    this.pa.copy(this.p); this.qa.copy(this.q); const dt = DT, gas = M.gas || 0, fr = M.freno || 0; this.volante += (lim(M.giro || 0, -1, 1) - this.volante) * (1 - Math.exp(-dt * 6)); let v = this.vel
    const cuesta = -this.f.y * 2.2; if (fr) v = v > .1 ? Math.max(0, v - 6.5 * dt) : Math.max(-2.8, v - 1.8 * dt); else if (gas) v += v < 0 ? 5 * dt : (this.T.tira * (1 - Math.pow(Math.min(1, v / this.T.tope), 2)) + cuesta * .5) * dt; else v -= Math.sign(v) * Math.min(Math.abs(v), 1.7 * dt)
    const aga = this.m.agarre(), wy = -lim(v * Math.tan(this.volante * this.T.vuelta) / (2 * this.T.eje), -4.2 * aga / Math.max(2, Math.abs(v)), 4.2 * aga / Math.max(2, Math.abs(v))); this.g += wy * dt; if ((gas || fr) && Math.abs(v) < .4) this.g -= this.volante * (fr ? -1 : 1) * this.T.sitio * dt;      // atravesado contra una pared, maniobra sola un poco
    this.antes = [this.pa.x, this.pa.z, g0]; this.w.y = wy; const s = Math.sin(this.g), c = Math.cos(this.g); this.p.x -= s * v * dt; this.p.z -= c * v * dt
    this.mas = 0; let [ex, ez] = this.choca(); if (ex || ez) { this.choca(); const m = this.metido(); if (m > .03 && m > this.pen - 1e-4) { [this.p.x, this.p.z, this.g] = this.antes; v *= .2 } else this.pen = m } else this.pen = 0; const l = Math.hypot(ex, ez); let cede = false; if (l > 1e-5) { const n = (-s * ex - c * ez) / l * Math.sign(v || 1), k = -n * Math.abs(v); if (k > .9 && this.golpe <= 0) { this.sucesos.push(['golpe', Math.min(4, k)]); this.golpe = .5; cede = this.rompe?.(k, this.punto) } if (n < 0) v *= cede ? .4 : 1 - Math.min(1, -n * (n < -.6 ? .5 : .06)) } this.golpe -= dt
    if (++this.n % 6 === 0) { if (this.m.dentro(this.p.x, this.p.z, this.p.y)) this.bueno = [this.p.x, this.p.z, this.g]; else { [this.p.x, this.p.z, this.g] = this.bueno; v = 0 } }
    this.vel = v; this.v.set(-s * v, 0, -c * v); this.postura(dt); { let b = 0; for (const o of this.ruedas) b = Math.max(b, o.sube); if (b > .004 && Math.abs(v) > .4) { v *= 1 - Math.min(.05, b * 1.1); this.vel = v; if (this.bache <= 0) { this.sucesos.push(['bache', Math.min(2.4, .4 + Math.abs(v) * .3)]); this.bache = .35 } } this.bache -= dt } for (const o of this.ruedas) o.gira += v * dt / (.055 * ESC)
  }
}
