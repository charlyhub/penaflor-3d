// Conductor automatico para las pruebas: sigue el trazado mirando unos metros por delante. retraso = lo que tarda en reaccionar una persona
import { DT, vira } from './fisica.js'
export function robot(pista, { retraso = 0, brio = .7, agarre = 1, turbo = false, tope = 99, gana = retraso ? .15 / retraso : 1.3, lejos = .2 } = {}) {
  const n = pista.length, S = [0]; for (let i = 1; i <= n; i++) S.push(S[i - 1] + Math.hypot(pista[i % n][0] - pista[i - 1][0], pista[i % n][1] - pista[i - 1][1])); const T = S[n]
  const en = s => { s = ((s % T) + T) % T; let a = 0, b = n; while (b - a > 1) { const k = a + b >> 1; S[k] <= s ? a = k : b = k } const p = pista[a], q = pista[(a + 1) % n], u = (s - S[a]) / (S[a + 1] - S[a] || 1); return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u] }
  const radio = s => { const a = en(s - 1), b = en(s), c = en(s + 1), A = Math.hypot(b[0] - a[0], b[1] - a[1]), B = Math.hypot(c[0] - b[0], c[1] - b[1]), C = Math.hypot(c[0] - a[0], c[1] - a[1]), k = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) * 2; return k < 1e-4 ? 1e3 : A * B * C / k }
  let s = null; const cola = [], f = (M, c) => {
    if (s === null || f.busca) { let me = 1e9; const v = f.busca && s !== null && (f.pierde = (f.pierde || 0) + 1) % 40 ? [s - 8, s + 8] : [0, T]; for (let u = v[0]; u < v[1]; u += .5) { const p = en(u), d = Math.hypot(p[0] - c.p.x, p[1] - c.p.z); if (d < me) { me = d; s = u } } f.busca = false }
    for (let k = 0; k < 6; k++) { const a = en(s), b = en(s + .25); if (Math.hypot(b[0] - c.p.x, b[1] - c.p.z) < Math.hypot(a[0] - c.p.x, a[1] - c.p.z)) s += .25; else break } const aq = en(s); if (Math.hypot(aq[0] - c.p.x, aq[1] - c.p.z) > 3) { f.busca = true; if ((f.solo = (f.solo || 0) + DT) > 3) { f.solo = 0; f.volver = (f.volver || 0) + 1; c.pon(...c.vuelve()); s = null; cola.length = 0; return } } else f.solo = 0
    const v = Math.hypot(c.v.x, c.v.z), w = vira(v, agarre); let px = c.p.x, pz = c.p.z, th = c.rumbo; for (const o of cola) { th -= o[0] * w * DT; px -= Math.sin(th) * v * DT; pz -= Math.cos(th) * v * DT }          // cuenta con lo que ya ha mandado, como hace quien conduce
    const ta = lejos + retraso, m = en(s + .9 + v * ta), g = Math.atan2(-(m[0] - px), -(m[1] - pz)); let e = th - g; e = Math.atan2(Math.sin(e), Math.cos(e)); let vm = tope; for (let d = 0; d < 12; d += .5) vm = Math.min(vm, Math.sqrt(Math.pow(Math.sqrt(brio * 19 * agarre * radio(s + d)), 2) + 2 * 6 * agarre * d))
    cola.push([Math.max(-1, Math.min(1, e * 5 / Math.max(.5, w) * gana)), v > vm + .4 ? 1 : 0, turbo && vm > 13 && Math.abs(e) < .1]); const o = cola.length > retraso / DT ? cola.shift() : cola[0]; M.giro = o[0]; M.freno = o[1]; M.gas = 1 - o[1]; M.turbo = o[2]; M.derrape = false; f.s = s }
  f.T = T; return f
}
