// Fisica del coche: solido con cuatro muelles, a paso fijo. No dibuja ni sabe de pantallas
import { Quaternion as Q, Vector3 as V } from 'three'
export const DT = 1 / 120, RUEDA = .055, EJE = .15, VIA = .125, TOPE = 35 / 3.6, CRUCERO = 27 / 3.6      // sin turbo se queda en 27 km/h; con turbo llega a 35
export const LARGA = 15 / 3.6      // lo que da de mas la marcha larga
const MASA = 3, G = 9.81, MU = 2, REPOSO = .105, K = 380, C = 17, IN = { x: .054, y: .065, z: .02 }, RAD = .18, BOLAS = [[1, .165], [-1, .18], [0, .135]]      // morro, ruedas de atras y panza
const lim = (v, a, b) => v < a ? a : v > b ? b : v, giraA = a => ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI
const tau = new V(), fz = new V(), d = new V(), n = new V(), N = new V(), A = new V(), F = new V(), S = new V(), t1 = new V(), t2 = new V(), dq = new Q(), iq = new Q()
export const vira = (v, agarre) => Math.min(v * 1.9, 3.6 - .13 * v, MU * G * agarre * 1.02 / Math.max(1.4, v))        // lo mas que gira a cada velocidad
// agarre: cuanto se pega al suelo; aguanta: la fuerza de lado (m/s2) con la que empieza a levantar ruedas; tropieza: resbalando de lado al caer de un salto; trompazo: de lado contra una pared; caja: media anchura y media altura para rodar; acera: [bordillo mas alto que sube, velocidad que necesita para uno normal, lo que frena, lo que sube aunque este parado]
const NORMAL = { crucero: CRUCERO, tope: TOPE, giro: 1, fuerza: 1, agarre: 1, frena: 1, eje: EJE, via: VIA, bolas: BOLAS, aguanta: 17, tropieza: 3.4, trompazo: 3.6, caja: { w: .145, h: .155 }, acera: [.24, .3, .12, .15] }
export class Coche {
  constructor(m, mini = NORMAL) { this.m = m; mini = this.T = { ...NORMAL, ...mini }; this.p = new V(); this.v = new V(); this.w = new V(); this.q = new Q(); this.f = new V(); this.r = new V(); this.u = new V(); this.pa = new V(); this.qa = new Q()
    this.ruedas = [[-mini.via, -mini.eje], [mini.via, -mini.eje], [-mini.via, mini.eje], [mini.via, mini.eje]].map(([x, z]) => ({ l: new V(x, 0, z), c: 0, toca: false, h: 0, x: 0, z: 0, gira: 0 })); this.sucesos = []; this.bueno = new V(); this.cuenta = { saltos: 0, clavados: 0, golpes: 0, vuelcos: 0, atascos: 0, vueltas: 0 }; this.pon(0, 0, 0) }
  pon(x, z, g) { this.p.set(x, this.m.suave(x, z) + REPOSO - MASA * G / 4 / K, z); this.pa.copy(this.p); this.v.set(0, 0, 0); this.w.set(0, 0, 0); this.q.setFromAxisAngle(t1.set(0, 1, 0), g); this.qa.copy(this.q); this.volante = 0; this.turbo = .35; this.derrapa = 0; this.tDer = 0; this.aire = 0; this.suelta = 0; this.tumbado = 0; this.empujando = false; this.golpe = 0; this.bueno.copy(this.p); this.ref = { x, z, t: 0, x4: x, z4: z, t4: 0 }; this.saca = 0; this.larga = 0; this.tLar = 0; this.cambia = 0; this.vuelco = null; this.ries = 0; this.ladea = 1; this.tras = 0; for (const r of this.ruedas) { r.h = r.hp = this.m.suave(x, z); r.c = 0; r.trepa = false } this.ejes(); this.toca = 4; this.vel = 0 }
  ejes() { this.f.set(0, 0, -1).applyQuaternion(this.q); this.r.set(1, 0, 0).applyQuaternion(this.q); this.u.set(0, 1, 0).applyQuaternion(this.q) }
  get rumbo() { return Math.atan2(-this.f.x, -this.f.z) }
  suceso(q, v) { if (this.sucesos.length < 40) this.sucesos.push([q, v]) }
  // lo que se ladea sobre dos ruedas antes de volcar: + hacia la derecha
  get ladeo() { return this.vuelco ? 0 : this.ladea * Math.max(0, Math.min(1, this.ries) - .25) * .56 }
  // vuelta de campana: rueda de lado hasta dar la vuelta entera, y siempre acaba sobre las cuatro ruedas. s: 1, hacia la derecha
  vuelca(s) { if (this.vuelco || this.tras > 0) return; this.larga = this.tLar = 0; const { p, u, m } = this, cy = this.T.caja.h - .086, a0 = Math.max(0, this.ladeo * s), x = p.x + u.x * cy, z = p.z + u.z * cy; this.vuelco = { s, a0, t: 0, g: this.rumbo, x, y: p.y + u.y * cy, z, h: m.suave(p.x, p.z), dy: null, bien: [x, z] }; this.derrapa = 0; this.ries = 0; this.saca = 0; this.cuenta.vuelcos++; this.suceso('vuelca', Math.hypot(this.v.x, this.v.z)) }
  rueda() {
    const { p, v, w, q, u, m, vuelco: R } = this, dt = DT, { w: W, h: H } = this.T.caja, DURA = 1.05, cy = H - .086; R.t += dt; const k = Math.min(1, R.t / DURA), a = R.a0 + (2 * Math.PI - R.a0) * (k * k * (3 - 2 * k) * .6 + k * .4)
    let sp = Math.hypot(v.x, v.z); const e = sp > .01 ? Math.max(.0, 1 - 6 * dt / sp) : 0; v.x *= e; v.z *= e; v.y = 0; R.x += v.x * dt; R.z += v.z * dt
    t1.set(R.x, R.h + .1, R.z); if (m.empuja(t1, .17) > 1e-6) { const x = t1.x - R.x, z = t1.z - R.z, l = Math.hypot(x, z), vn = (v.x * x + v.z * z) / l; R.x = t1.x; R.z = t1.z; if (vn < 0) { v.x -= x / l * vn * 1.25; v.z -= z / l * vn * 1.25; if (vn < -1.5) this.suceso('golpe', -vn) } }
    if (m.dentro(R.x, R.z, R.h + .1)) R.bien = [R.x, R.z]; else { [R.x, R.z] = R.bien; v.x *= -.2; v.z *= -.2 }
    const h = m.suave(R.x, R.z); if (!m.detras(h, R.x, R.z, R.h)) R.h += lim(h - R.h, -6 * dt, 6 * dt); const d1 = .12; n.set(m.suave(R.x - d1, R.z) - m.suave(R.x + d1, R.z), 2 * d1, m.suave(R.x, R.z - d1) - m.suave(R.x, R.z + d1)); const c = Math.hypot(n.x, n.z), mx = 2 * d1 * .5; if (c > mx) { n.x *= mx / c; n.z *= mx / c } n.normalize()
    q.setFromUnitVectors(t2.set(0, 1, 0), n).multiply(dq.setFromAxisAngle(t2, R.g)); t1.set(0, 0, -1).applyQuaternion(q); q.premultiply(dq.setFromAxisAngle(t1, R.s * a)); this.ejes()
    const y = R.h + Math.abs(Math.sin(a)) * W + Math.abs(Math.cos(a)) * H + Math.sin(Math.PI * k) * .11 * Math.min(1, .3 + sp / 7); R.dy ??= R.y - y; R.y = y + R.dy * Math.max(0, 1 - k * 3); p.set(R.x - u.x * cy, R.y - u.y * cy, R.z - u.z * cy); w.set(0, 0, 0); this.vel = v.dot(this.f); this.aire = 0; this.toca = 0; this.echando = false; this.volante *= 1 - 5 * dt; for (const o of this.ruedas) { o.toca = false; o.c = 0; o.h = o.hp = R.h; o.trepa = false; o.gira += this.vel * dt / RUEDA }
    if (k >= 1) { this.vuelco = null; this.tras = 1.3; this.bueno.copy(p); this.ref = { x: p.x, z: p.z, t: 0, x4: p.x, z4: p.z, t4: 0 }; v.y = -.4; this.suceso('cae', .3) }
  }
  paso(M) {
    const { p, v, w, q, f, r, u, m } = this, dt = DT, { crucero: CR0, tope: TP0, giro: GI, fuerza: FU, eje: EJE, bolas: BOLAS, agarre: PEGA, frena: FRE, aguanta, tropieza, trompazo } = this.T; this.pa.copy(p); this.qa.copy(q); if (this.vuelco) { this.rueda(); return } if (this.tras > 0) this.tras -= dt; this.ejes()
    const giro = lim(M.giro || 0, -1, 1); this.volante += (giro - this.volante) * (1 - Math.exp(-dt * 10))                // la direccion entra y sale redonda
    const CRUCERO = CR0 + (this.larga ? LARGA : 0), TOPE = TP0 + (this.larga ? LARGA : 0)
    // ---- muelles ----
    fz.set(0, -MASA * G, 0); tau.set(0, 0, 0); N.set(0, 0, 0); let toca = 0, hunde = 0, blando = 0; const aqui = m.suave(p.x, p.z)
    for (const o of this.ruedas) {
      A.copy(o.l).applyQuaternion(q); d.copy(A).add(p); let h = m.suave(d.x, d.z); if (m.detras(h, d.x, d.z, aqui)) h = aqui; if (h > d.y + .05) h = Math.min(o.h, d.y - REPOSO + .02); else o.h = h         // el terreno alto de detras de un muro no es suelo
      { const sale = h - o.hp, ma = (.7 + Math.abs(this.vel) * .6) * dt; if (sale > ma) { if (sale > .05 && !o.trepa) { o.trepa = true; const k = 1 - this.T.acera[2] * .3 * Math.min(1.5, sale / .11); v.x *= k; v.z *= k; this.suceso('bordillo', sale * (1 + Math.abs(this.vel) * .3)); if (Math.abs(this.vel) > 3.5) { const s = o.l.x < 0 ? 1 : -1; if (this.ries < .02 || s === this.ladea) { this.ladea = s; this.ries = Math.min(.95, this.ries + this.T.acera[2] * .5) } } } h = o.hp + ma } else o.trepa = false; o.hp = h }      /* el bordillo se sube rodando, no de un salto */
      const L = (d.y - h) / Math.max(.45, u.y), c = REPOSO - L, dc = (c - o.c) / dt; o.c = Math.max(-.06, c); o.toca = c > 0 && u.y > .3; if (!o.toca) continue
      toca++; const e = .1, B = (x, z) => { const y = m.suave(x, z); return Math.abs(y - h) > .07 ? h : y }; n.set(B(d.x - e, d.z) - B(d.x + e, d.z), 2 * e, B(d.x, d.z - e) - B(d.x, d.z + e));      // un bordillo no es una cuesta
      const k = Math.hypot(n.x, n.z), mx = 2 * e * .85; if (k > mx) { n.x *= mx / k; n.z *= mx / k } n.normalize(); N.add(n); if (m.tierra(d.x, d.z)) blando += .25
      const fu = lim(K * c + C * lim(dc, -1.4, 1.1), 0, MASA * G * 1.5); fz.addScaledVector(n, fu); tau.add(t1.copy(A).cross(t2.set(n.x * .3, n.y, n.z * .3).multiplyScalar(fu))); hunde = Math.max(hunde, h + .034 - d.y)
    }
    if (hunde > 0) { p.y += hunde * .5; if (v.y < 0) v.y *= .8 }
    v.addScaledVector(fz, dt / MASA); if (toca) N.normalize(); else N.set(0, 1, 0)
    const agarre = m.agarre() * PEGA * (1 - (this.T.tierra ?? .2) * blando), mu = MU * agarre, parte = Math.min(1, toca / 3)
    // ---- salto ----
    if (toca < 1) { this.aire += dt; this.suelta = 0 } else if (this.aire > .2) { this.suelta += dt; if (this.aire > .3) { t2.crossVectors(f, u); const l = v.dot(t2); if (Math.abs(l) > tropieza) { this.vuelca(Math.sign(l)); return } } if (toca === 4 || this.suelta > .14) { const bien = toca === 4 && u.y > .9; if (this.aire > .28) { this.cuenta.saltos++; this.suceso('cae', this.aire); if (bien) { this.cuenta.clavados++; this.turbo = Math.min(1, this.turbo + (this.aire > .4 ? .25 : .08)); this.suceso('clavado', this.aire) } } this.aire = 0 } } else this.aire = 0
    // ---- ruedas contra el suelo ----
    F.copy(f).addScaledVector(N, -f.dot(N)).normalize(); S.crossVectors(F, N).normalize(); const vf0 = v.dot(F), vs0 = v.dot(S), vp = Math.hypot(vf0, vs0); this.vel = vf0
    this.echando = !!M.turbo && this.turbo > 0 && (M.gas || 0) > 0; if (this.echando) this.turbo = Math.max(0, this.turbo - dt * .45)
    if (parte > 0) {
      let vf = vf0, vs = vs0, wy; const gas = M.gas || 0, freno = M.freno || 0
      let a = gas && !freno ? gas * 5 * FU * Math.max(0, 1 - Math.pow(Math.max(0, vf) / CRUCERO, 3)) + (this.echando && vf < TOPE ? 5.5 * Math.min(1, (TOPE - vf) / 1.5) : 0) : 0; a = Math.min(a, mu * G * .9)
      // marcha larga: tras un momento a fondo y en recto, corta, entra y empuja; se va al frenar, al derrapar o al perder velocidad
      if (this.cambia > 0) { this.cambia -= dt; if (gas) a = this.larga ? -1.1 : Math.min(a, .5) } else if (this.larga) { if (freno || this.derrapa || vf < CR0 * .8) { this.larga = this.tLar = 0; this.suceso('marcha', -1) } else { this.larga += dt; if (this.larga < 3 && gas) a += 3.6 * (1 - Math.max(0, this.larga - 1.4) / 1.6) } } else if (gas && !freno && !this.derrapa && toca > 2 && vf > CR0 * .87 && Math.abs(this.volante) < .4) { if ((this.tLar += dt) > .3) { this.larga = .001; this.cambia = .26; this.suceso('marcha', 1) } } else this.tLar = Math.max(0, this.tLar - dt * 2)
      const roce = .35 + .02 * vf * vf * .5 + blando * 1.1 + (gas ? 0 : 1.6); if (gas) a -= blando * .4 * Math.min(1, vf / 3)
      if (freno) a = vf > .15 ? -9 * FRE * freno * Math.min(1.15, agarre) : vf > -2.4 ? -4.5 : 0; else if (!gas) a = -Math.sign(vf) * Math.min(roce, Math.abs(vf) / dt)
      const lanza = gas && !freno && m.impulso?.(p.x, p.z); if (lanza && vf < 8) a = 15
      else if (!this.echando && vf > CRUCERO) a = Math.min(a, -(vf - CRUCERO) * 1.4 - .3); if (vf > TOPE) a = Math.min(a, -(vf - TOPE) * 4)
      if (!this.derrapa && M.derrape && Math.abs(giro) > .18 && vf > 2.6 && toca > 2) { this.derrapa = Math.sign(giro); this.tDer = 0; this.suceso('derrapa', vf) }
      if (this.derrapa && (!M.derrape || vp < 2.4 || freno)) this.derrapa = 0
      if (this.derrapa) {                                  // el volante abre o cierra la curva
        const s = this.derrapa, ab = lim(this.volante * s, -1, 1); this.tDer += dt; const al = mu * G * (.56 + .4 * ab), wv = Math.min(2.9, al / Math.max(3, vp)) * GI * s, beta = (.5 + .24 * ab) * Math.min(1, .25 + this.tDer / .4), tv = Math.atan2(-v.x, -v.z), err = giraA(tv - s * beta - this.rumbo)
        const nv = vp + (a * .8 - 1.5 - Math.max(0, vp - 6) * 1.1) * dt, co = Math.cos(-wv * dt), se = Math.sin(-wv * dt), vx = v.x, vz = v.z, e = vp > .1 ? nv / vp : 1; t1.set((vx * co + vz * se) * e, v.y, (-vx * se + vz * co) * e); vf = null; d.copy(t1).sub(v).divideScalar(dt); v.x += (t1.x - vx) * parte; v.z += (t1.z - vz) * parte
        wy = -wv + lim(err * 6, -3.6, 3.6); this.turbo = Math.min(1, this.turbo + dt * .22 * Math.min(1, vp / 5.5))
      } else {
        wy = -this.volante * Math.sign(vf) * vira(Math.abs(vf), agarre) * GI                // todo el recorrido del volante sirve: a mas velocidad, gira menos
        const cae = lim(-vs * Math.min(1, 16 * dt), -mu * G * dt, mu * G * dt); d.copy(F).multiplyScalar(a).addScaledVector(S, cae / dt); v.addScaledVector(F, a * dt * parte).addScaledVector(S, cae * parte)
      }
      if (lanza) { const vl = -v.x * lanza.fz + v.z * lanza.fx, k = vl * Math.min(1, 9 * dt); v.x += lanza.fz * k; v.z -= lanza.fx * k; wy = wy * .35 + lim(giraA(Math.atan2(-lanza.fx, -lanza.fz) - this.rumbo) * 6, -3, 3) }                // y endereza hacia el salto
      d.addScaledVector(N, -d.dot(N)); const da = d.length(); if (da > 24) d.multiplyScalar(24 / da); tau.add(t1.copy(N).multiplyScalar(-.042).cross(t2.copy(d).multiplyScalar(MASA * parte)))                 // se sienta, hunde el morro y se inclina
      const al = Math.abs(wy) * vp * (this.derrapa ? .55 : 1), sg = Math.sign(wy) || 1; if (al > aguanta && toca > 2 && (this.ries < .02 || sg === this.ladea)) { this.ladea = sg; this.ries += (al - aguanta) * .35 * dt; if (this.ries > 1) { this.vuelca(sg); return } } else this.ries = Math.max(0, this.ries - 2.4 * dt)      /* en la curva, de lado: primero levanta ruedas y, si no se afloja, vuelca */
      const wu = w.dot(N); w.addScaledVector(N, (wy - wu) * Math.min(1, 10 * dt) * parte)
    } else {                                             // en el aire: algo de mando y tiende a caer plano
      this.derrapa = 0; this.ries = Math.max(0, this.ries - 2.4 * dt); const h = m.suave(p.x + v.x * .15, p.z + v.z * .15), e = .25; n.set(m.suave(p.x - e, p.z) - m.suave(p.x + e, p.z), 2 * e, m.suave(p.x, p.z - e) - m.suave(p.x, p.z + e)).normalize(); if (p.y - h > 3) n.set(0, 1, 0)
      w.addScaledVector(t1.crossVectors(u, n), 34 * dt).multiplyScalar(1 - 5 * dt).addScaledVector(u, -giro * 9 * dt).addScaledVector(r, (M.turbo ? .8 : 0) - (M.freno ? 5 * dt : 0) - (M.turbo ? .8 : 0))
    }
    // un bordillo cogido de lado inclina, pero no vuelca
    if (toca || p.y - m.suave(p.x, p.z) < .2) { const wu = w.dot(N); t2.copy(w).addScaledVector(N, -wu); const l = t2.length(), mx = 3.6; if (l > mx) w.addScaledVector(t2, mx / l - 1); const cae = u.dot(N); if (cae < .93) w.addScaledVector(t1.crossVectors(u, N), (.93 - Math.max(-.5, cae)) * 520 * dt) }
    // ---- giro del cuerpo ----
    iq.copy(q).invert(); t1.copy(tau).applyQuaternion(iq); t1.set(t1.x / IN.x, t1.y / IN.y, t1.z / IN.z).applyQuaternion(q); w.addScaledVector(t1, dt); const wl = w.length(); if (wl > 14) w.multiplyScalar(14 / wl)
    dq.set(w.x * dt / 2, w.y * dt / 2, w.z * dt / 2, 1).normalize(); q.premultiply(dq).normalize(); p.addScaledVector(v, dt)
    // ---- paredes: frena y resbala, sin par de vuelco ----
    this.ejes(); let choca = 0, cx = 0, cz = 0; { const [mx, vm, , cero] = this.T.acera, k = this.ruedas.map(o => o.hp), des = Math.max(...k) - Math.min(...k), va = Math.hypot(v.x, v.z); this.trepa = des > .05 && des < mx + .02 ? .25 : Math.max(0, (this.trepa || 0) - dt); m.sube = this.trepa > 0 ? mx : Math.max(cero, Math.min(mx, .125 * va / vm)) }      /* con media goma ya arriba, el resto le sigue */
    for (const [s, R] of BOLAS) { t1.set(p.x + f.x * EJE * s, p.y + Math.max(0, f.y * EJE * s), p.z + f.z * EJE * s); const ax = t1.x, az = t1.z; if (m.empuja(t1, R) > 1e-6) { const x = t1.x - ax, z = t1.z - az, l = Math.hypot(x, z); p.x += x; p.z += z; cx += x / l; cz += z / l; choca += s } }
    if (cx || cz) { const l = Math.hypot(cx, cz); if (l > .05) { cx /= l; cz /= l; const vn = v.x * cx + v.z * cz; if (vn < 0) { const va = Math.hypot(v.x, v.z), tx = v.x - cx * vn, tz = v.z - cz * vn, ro = Math.max(0, 1 - .3 * -vn / Math.max(va, .1)); v.x = tx * ro - cx * vn * .16; v.z = tz * ro - cz * vn * .16; const lado = Math.sign(f.x * tz - f.z * tx) || 1, frente = -(f.x * cx + f.z * cz); if (frente > .02 && choca >= 0) w.y = lim(w.y - lado * Math.min(3.2, 14 * -vn * dt + -vn * .28), -6, 6); if (-vn > .9 && this.golpe <= 0) { this.cuenta.golpes++; this.suceso('golpe', -vn); this.golpe = .15 } if (-vn > 2) this.derrapa = 0; { const l = r.x * cx + r.z * cz; if (-vn > trompazo && Math.abs(l) > .5) { this.vuelca(Math.sign(l)); return } } } } }
    this.golpe -= dt
    if (!(cx || cz || (this.turno = (this.turno || 0) + 1) % 6 === 0)) { /* lejos de paredes no hace falta mirarlo a cada paso */ } else if (!m.dentro(p.x, p.z, p.y)) { p.x = this.bueno.x; p.z = this.bueno.z; v.x *= -.2; v.z *= -.2 } else this.bueno.copy(p)
    // ---- por si acaba patas arriba ----
    if (u.y < .35) { this.tumbado += dt; if (this.tumbado > .6) { this.cuenta.vuelcos++; const g = this.rumbo; q.setFromAxisAngle(t1.set(0, 1, 0), g); w.set(0, 0, 0); p.y = m.suave(p.x, p.z) + .2; this.tumbado = 0 } } else this.tumbado = 0
    const sue = m.suave(p.x, p.z); if (p.y < sue + .03 && sue < p.y + .3) { p.y = sue + .03; if (v.y < 0) v.y = 0 }
    for (const o of this.ruedas) o.gira += (o.toca || !M.gas ? vf0 : TOPE) * dt / RUEDA
    this.atasco(M)
  }
  atasco(M) {                                            // si acelera y no avanza: a los 0,7 s busca un lado libre; a los 4 s, a la ultima puerta
    const { p, v, w, m, ref: o } = this, dt = DT; if (!M.gas || M.freno) { o.t = o.t4 = 0; o.x = o.x4 = p.x; o.z = o.z4 = p.z; return }
    if (this.saca > 0) { this.saca -= dt; const e = giraA(this.sale - this.rumbo); w.y = lim(e * 10, -7, 7); const s = Math.max(0, Math.cos(e)) * 2.4; v.x = -Math.sin(this.sale) * s; v.z = -Math.cos(this.sale) * s; if (Math.abs(e) < .15 && this.saca < .25) this.saca = 0 }
    o.t += dt; o.t4 += dt; if (Math.hypot(p.x - o.x, p.z - o.z) > .5) { o.x = p.x; o.z = p.z; o.t = 0 } if (Math.hypot(p.x - o.x4, p.z - o.z4) > 2) { o.x4 = p.x; o.z4 = p.z; o.t4 = 0 }
    if (o.t4 > 4) { this.cuenta.vueltas++; this.suceso('vuelve', 1); o.t4 = o.t = 0; const u = this.vuelve?.(); if (u) { const t = this.turbo; this.pon(...u); this.turbo = t } return }
    if (o.t > .7) { o.t = 0; o.x = p.x; o.z = p.z; let me = -1e9; const g = this.meta?.() ?? this.rumbo; for (let i = 0; i < 24; i++) { const a = g + i * Math.PI / 12, l = m.libre(p.x, p.z, -Math.sin(a), -Math.cos(a), 3, RAD + .03, true), k = Math.min(l, 1.8) * (1.1 + Math.cos(a - g)); if (k > me) { me = k; this.sale = a } } this.saca = .6; this.cuenta.atascos++; this.suceso('atasco', 1) }
  }
}
