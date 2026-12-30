// Reto: una vuelta entera metida en un texto corto. Lo que llega de fuera no se cree: se comprueba todo antes de usarlo
const VER = 1, HZ = 4, U = 25, LARGO = 9000, AB = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
const marca = C => { let h = 7; for (const p of C.p) h = (h * 31 + Math.round(p[0] * 10) * 7 + Math.round(p[1] * 10)) >>> 0; return h & 0xffff }, suma = b => { let h = 0xffff; for (const v of b) { h ^= v << 8; for (let i = 0; i < 8; i++) h = h & 0x8000 ? (h << 1 ^ 0x1021) & 0xffff : h << 1 & 0xffff } return h }
// compresor aritmetico pequeno: aprende sobre la marcha que valores se repiten
class Codo {
  constructor(b) { this.lee = !!b; this.b = b || []; this.i = 0; this.lo = 0; this.hi = 4294967295; this.p = {}; this.x = 0; if (b) for (let i = 0; i < 4; i++) this.x = (this.x * 256 + this.byte()) }
  byte() { if (this.i > this.b.length + 8) throw Error('corto'); return this.b[this.i++] ?? 0 }
  bit(k, v) { const p = k === null ? 32768 : this.p[k] ??= 32768, m = this.lo + Math.floor((this.hi - this.lo) * p / 65536); if (this.lee) v = this.x <= m ? 1 : 0; if (v) this.hi = m; else this.lo = m + 1; if (k !== null) this.p[k] = v ? p + (65536 - p >> 4) : p - (p >> 4); if (this.p[k] < 900) this.p[k] = 900; if (this.p[k] > 64600) this.p[k] = 64600
    while (Math.floor(this.lo / 16777216) === Math.floor(this.hi / 16777216)) { if (!this.lee) this.b.push(Math.floor(this.hi / 16777216)); else this.x = (this.x % 16777216) * 256 + this.byte(); this.lo = (this.lo % 16777216) * 256; this.hi = (this.hi % 16777216) * 256 + 255 } return v }
  crudo(n, v = 0) { let r = 0; for (let i = n - 1; i >= 0; i--) r = r * 2 + this.bit(null, Math.floor(v / 2 ** i) % 2); return r }
  num(k, v = 0) { if (!this.bit(k + '0', v ? 1 : 0)) return 0; const s = this.bit(k + 's', v < 0 ? 1 : 0), a = Math.abs(v), l = 31 - Math.clz32(a || 1); let n = 0; while (this.bit(k + 'l' + n, n < l ? 1 : 0)) if (++n > 16) throw Error('raro'); let r = 1; for (let i = n - 1; i >= 0; i--) r = r * 2 + this.bit(i === n - 1 ? k + 'm' + n : null, a >> i & 1); return s ? -r : r }
  fin() { for (let i = 0; i < 4; i++) { this.b.push(Math.floor(this.lo / 16777216)); this.lo = (this.lo % 16777216) * 256 } return this.b }
}
const yaw = (x, y, z, w) => Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y)), vuelta = a => ((a + 128) % 256 + 256) % 256 - 128
const recorre = (z, n, f) => { const a = [0, 0, 0, 0], b = [0, 0, 0, 0], L = []; for (let i = 0; i < n; i++) { const v = f?.(i), o = []; for (let j = 0; j < 4; j++) { const pre = j === 2 ? a[2] : a[j] + (i > 1 ? b[j] : 0); let e = v ? v[j] - pre : 0; if (j === 3) e = vuelta(e); e = z.num('xzyg'[j] + (i ? '' : 'i'), e); let q = pre + e; if (j === 3) q = vuelta(q); if (Math.abs(q) > 60000) throw Error('lejos'); b[j] = j === 3 ? vuelta(q - a[j]) : q - a[j]; a[j] = q; o.push(q) } L.push(o) } return L }
// d: la vuelta guardada (8 veces por segundo: sitio y postura); suave: altura del suelo
export function escribe(CIR, C, t, d, suave, quien, LOS) {
  const z = new Codo(), n = Math.min(4095, Math.ceil(Math.floor(d.length / 7) / 2)); const nv = LOS && LOS.indexOf(quien) > 1; z.crudo(4, nv ? 2 : VER); z.crudo(4, CIR.indexOf(C) + (quien === 'chispas' ? 8 : 0)); if (nv) z.crudo(4, LOS.indexOf(quien));      /* los retos de los dos tractores siguen siendo los de siempre */ z.crudo(16, marca(C)); z.crudo(22, Math.round(t * 1000)); z.crudo(12, n)
  recorre(z, n, i => { const a = i * 14, x = d[a] / 60, y = d[a + 1] / 60, k = d[a + 2] / 60; return [Math.round(x * U), Math.round(k * U), Math.round((y - suave(x, k)) * U), Math.round(yaw(d[a + 3], d[a + 4], d[a + 5], d[a + 6]) / Math.PI / 2 * 256)] })
  const b = z.fin(), s = suma(b); b.push(s >> 8, s & 255); let r = ''; for (let i = 0; i < b.length; i += 3) { const v = b[i] << 16 | (b[i + 1] ?? 0) << 8 | (b[i + 2] ?? 0); for (let k = 0; k < (i + 2 < b.length ? 4 : b.length - i + 1); k++) r += AB[v >> 18 - 6 * k & 63] } return r
}
// devuelve { C, t, L, tractor } o { mal: por que no vale }
export function leeReto(CIR, texto, LOS = []) {
  try {
    if (typeof texto !== 'string' || texto.length > 40000) return { mal: 'No es un reto' }; const m = /reto=([\w-]+)/.exec(texto) || /^\s*([\w-]{40,})\s*$/.exec(texto); if (!m) return { mal: 'No es un reto' }; const s = m[1]; if (s.length > LARGO || s.length < 40) return { mal: 'El reto está incompleto' }
    const b = []; for (let i = 0; i < s.length; i += 4) { const q = [0, 1, 2, 3].map(k => i + k < s.length ? AB.indexOf(s[i + k]) : 0), v = q[0] << 18 | q[1] << 12 | q[2] << 6 | q[3], n = Math.min(4, s.length - i) - 1; for (let k = 0; k < n; k++) b.push(v >> 16 - 8 * k & 255) }
    const f = b.pop() | b.pop() << 8; if (suma(b) !== f) return { mal: 'El reto está incompleto o se ha estropeado al copiarlo' }
    const z = new Codo(b); const ver = z.crudo(4); if (ver !== VER && ver !== 2) return { mal: 'El reto es de otra versión del juego' }; const cual = z.crudo(4), quien = ver === 2 ? LOS[z.crudo(4)] : cual & 8 ? 'chispas' : 'trueno'; if (!quien) return { mal: 'El reto es de otra versión del juego' }; const C = CIR[cual & 7], h = z.crudo(16), t = z.crudo(22) / 1000, n = z.crudo(12); if (!C || h !== marca(C)) return { mal: 'El reto es de un circuito que ya no es igual' }
    if (!(t > C.metros / 12.5 && t < 1000) || n < 8 || Math.abs(n / HZ - t) > .6) return { mal: 'El reto no cuadra' }
    const L = recorre(z, n).map(([x, k, y, g]) => ({ x: x / U, z: k / U, y: y / U, g: g / 256 * Math.PI * 2 })); if (L.some(q => !(q.y > -1 && q.y < 6))) return { mal: 'El reto no cuadra' }
    return { C, t, L, tractor: quien }
  } catch { return { mal: 'No es un reto que se pueda leer' } }
}
// con el circuito delante: que vaya por la pista, a velocidad posible y pasando todas las puertas en orden. Da los tiempos en cada una
export function compruebaReto(r, puertas) {
  const { C, L, t } = r, P = C.p, n = puertas.length, parc = []; let sig = 1, k = 0
  for (let i = 0; i < L.length; i++) { const q = L[i]; let d = 1e9; for (let j = -14; j <= 14; j++) { const e = (k + j + P.length) % P.length, a = Math.hypot(P[e][0] - q.x, P[e][1] - q.z); if (a < d) { d = a; q.k = e } } if (d > 7) for (let e = 0; e < P.length; e++) { const a = Math.hypot(P[e][0] - q.x, P[e][1] - q.z); if (a < d) { d = a; q.k = e } } k = q.k; if (d > 9) return null
    if (!i) { if (Math.hypot(q.x - P[0][0], q.z - P[0][1]) > 6) return null; continue } const a = L[i - 1]; q.salta = Math.hypot(q.x - a.x, q.z - a.z) > 3.6; if (q.salta) { if (!puertas.some(g => Math.hypot(g.x - q.x, g.z - q.z) < 3.8)) return null; continue }
    if (sig < n) { const g = puertas[sig], u0 = (a.x - g.x) * g.fx + (a.z - g.z) * g.fz, u1 = (q.x - g.x) * g.fx + (q.z - g.z) * g.fz; if (u0 < 0 && u1 >= 0) { const e = -u0 / (u1 - u0), x = a.x + (q.x - a.x) * e, z = a.z + (q.z - a.z) * e; if (Math.abs(-(x - g.x) * g.fz + (z - g.z) * g.fx) <= g.w + 1.5) parc[sig++] = (i - 1 + e) / HZ } } }
  const f = L[L.length - 1]; if (sig < n || Math.hypot(f.x - P[0][0], f.z - P[0][1]) > 7) return null; parc[0] = t; return parc
}
// la vuelta del reto, en el mismo formato que la guardada, apoyada en el suelo del mapa
export function aFantasma(r, m, F) {
  const f = new F(), { L } = r, e = .16, A = i => L[Math.max(0, Math.min(L.length - 1, i))]; for (let i = 0; i < L.length - 1; i++) for (const k of [0, .5]) { const p0 = A(i - 1), p1 = L[i], p2 = L[i + 1], p3 = A(i + 2), rec = p1.salta || p2.salta || p3.salta, c = q => rec ? k ? p1[q] : p1[q] : p1[q] + .5 * k * (p2[q] - p0[q] + k * (2 * p0[q] - 5 * p1[q] + 4 * p2[q] - p3[q] + k * (3 * (p1[q] - p2[q]) + p3[q] - p0[q]))), x = c('x'), z = c('z'), y = p1.y * (1 - k) + p2.y * k, g = p1.g + Math.atan2(Math.sin(p2.g - p1.g), Math.cos(p2.g - p1.g)) * k; f.posa(x, m.suave(x, z) + y, z, g, y < .25 ? [m.suave(x - e, z) - m.suave(x + e, z), 2 * e, m.suave(x, z - e) - m.suave(x, z + e)] : [0, 1, 0]) } return f
}
