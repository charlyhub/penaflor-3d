// La caja del tractor va sobre muelles: se inclina hacia fuera en las curvas, se sienta al acelerar, cabecea al frenar y bota en los bordillos. Solo es dibujo
import { Euler } from 'three'
const lim = (v, a, b) => v < a ? a : v > b ? b : v, giraA = a => Math.atan2(Math.sin(a), Math.cos(a))
export function balanceo() {
  const e = new Euler(0, 0, 0, 'YXZ'); let s = null
  return { corta() { s = null }, get s() { return s }, paso(caja, q, y, vel, dt, { w, z, lado, cabeceo, tope, bote }) {
    e.setFromQuaternion(q); if (!s || dt <= 0) { s ??= { g: e.y, v: vel, wy: 0, a: 0, ro: 0, vr: 0, pi: 0, vp: 0, ex: e.x, ez: e.z, y, vy: 0, dy: 0 }; if (dt <= 0) return }
    const k = Math.min(1, dt * 14); s.wy += (lim(giraA(e.y - s.g) / dt, -4, 4) - s.wy) * k; s.a += (lim((vel - s.v) / dt, -9, 9) - s.a) * k; s.g = e.y; s.v = vel
    // lo que cambia el suelo de golpe, la caja lo sigue tarde
    s.ro = lim(s.ro - giraA(e.z - s.ez) * .7, -tope, tope); s.pi = lim(s.pi - (e.x - s.ex) * .7, -tope, tope); s.ez = e.z; s.ex = e.x; if (bote) s.dy = lim(s.dy - (y - s.y), -bote, bote * .6); s.y = y
    const mr = lim(-s.wy * vel * lado, -tope, tope), mp = lim(s.a * cabeceo, -tope * .55, tope * .55), n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let i = 0; i < n; i++) { s.vr += ((mr - s.ro) * w * w - 2 * z * w * s.vr) * h; s.ro += s.vr * h; s.vp += ((mp - s.pi) * w * w - 2 * z * w * s.vp) * h; s.pi += s.vp * h; s.vy += (-s.dy * w * w * 1.6 - 2.6 * z * w * s.vy) * h; s.dy += s.vy * h }
    caja.rotation.set(s.pi, 0, s.ro); caja.position.y = bote ? s.dy : 0 } }
}
