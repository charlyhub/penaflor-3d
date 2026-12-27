// Fase 1: solo la calle Mayor. La guia es aproximada; el centro sale de los choques reales del mapa
export const GUIA = [[-52, -63.5], [-30, -54.8], [-12, -47], [0, -42.5], [18, -30], [34, -21.5], [60, -9.5], [84, 2.5], [100, 10.5], [113, 17.5], [124, 24.3], [140, 27.5], [160, 28.5], [178, 31], [198, 34.5]]
export function centra(m, guia, paso = 2) {
  const P = []; for (let i = 0; i + 1 < guia.length; i++) { const [a, b] = [guia[i], guia[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let u = 0; u < l; u += paso) P.push([a[0] + (b[0] - a[0]) * u / l, -(a[1] + (b[1] - a[1]) * u / l)]) }
  let L = P; for (let v = 0; v < 3; v++) {
    L = L.map((p, i) => { const a = L[Math.max(0, i - 2)], b = L[Math.min(L.length - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, d = m.libre(p[0], p[1], nx, nz, 5, .1), e = m.libre(p[0], p[1], -nx, -nz, 5, .1), k = Math.max(-1.5, Math.min(1.5, (d - e) / 2)); return [p[0] + nx * k, p[1] + nz * k, (d + e) / 2] })
    for (let s = 0; s < 3; s++) L = L.map((p, i) => i && i < L.length - 1 ? [0, 1, 2].map(k => (L[i - 1][k] + p[k] * 2 + L[i + 1][k]) / 4) : p)
  } return L
}
// ida por un lado y vuelta por el otro, cerrado con media vuelta ancha en las puntas
export function idaYVuelta(m, L, sep = .9) {
  const n = L.length, an = (p, i) => { const k = Math.min(i, n - 1 - i) * 2; return Math.min(k < 8 ? 2.1 - (2.1 - sep) * k / 8 : sep, Math.max(.2, p[2] - .6)) }, dir = i => { const a = L[Math.max(0, i - 1)], b = L[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }
  const lado = s => L.map((p, i) => { const [x, z] = dir(i), q = Math.max(0, Math.min(an(p, i), m.libre(p[0], p[1], -z * s, x * s, 4, .45))), k = s * q; return [p[0] - z * k, p[1] + x * k] }), media = (i, s) => { const [x, z] = dir(i), r = an(L[i], i); return [1, 2, 3, 4, 5].map(k => { const a = k * Math.PI / 6, u = Math.sin(a) * r * s, l = Math.cos(a) * r * s; return [L[i][0] + x * u - z * l, L[i][1] + z * u + x * l] }) }
  const suave = A => { for (let v = 0; v < 3; v++) A = A.map((p, i) => i && i < A.length - 1 ? [0, 1].map(k => Math.abs(A[i - 1][k] + A[i + 1][k] - 2 * p[k]) < 1.5 ? (A[i - 1][k] + 2 * p[k] + A[i + 1][k]) / 4 : p[k]) : p); return A }
  return [...suave(lado(1)), ...media(n - 1, 1), ...suave(lado(-1)).reverse(), ...media(0, -1)]
}
