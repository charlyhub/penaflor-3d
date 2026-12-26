// Vuelo del dron: mapa de alturas de todo lo construido y movimiento sin atravesar nada.
import * as T from 'three'
const X0 = -400, Y0 = -450, P = .75, NX = 1814, NY = 1774, AIRE = .9
export const LIMITE = { x0: -380, x1: 1112, y0: -430, y1: 860, techo: 130 }
let G = null
export function levanta(MU) {                                 // para cada cuadro de 75 cm, lo mas alto que hay encima (se hace una vez, al despegar)
  if (G) return; G = new Float32Array(NX * NY).fill(-999); MU.updateMatrixWorld(true); const v = new T.Vector3(), m = new T.Matrix4(), w = new T.Matrix4(), e = new T.Vector3()
  MU.traverse(o => {
    if (!o.isMesh) return; const p = o.geometry.attributes.position; if (!p) return
    if (o.isInstancedMesh) { o.geometry.boundingSphere || o.geometry.computeBoundingSphere(); const b = o.geometry.boundingSphere; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); w.multiplyMatrices(o.matrixWorld, m); v.copy(b.center).applyMatrix4(w); e.setFromMatrixScale(w); const rh = b.radius * Math.max(e.x, e.z), z = v.y + b.radius * e.y; if (rh > 12) continue; for (let i = Math.floor((v.x - rh - X0) / P); i <= (v.x + rh - X0) / P; i++) for (let j = Math.floor((-v.z - rh - Y0) / P); j <= (-v.z + rh - Y0) / P; j++) if (i >= 0 && j >= 0 && i < NX && j < NY) { const k = j * NX + i; if (G[k] < z) G[k] = z } } return }
    const a = p.array, ix = o.geometry.index?.array, n = ix ? ix.length : p.count, q = o.matrixWorld.elements, c = [0, 0, 0, 0, 0, 0, 0, 0, 0]
    for (let t = 0; t + 2 < n; t += 3) {
      for (let k = 0; k < 3; k++) { const i = (ix ? ix[t + k] : t + k) * 3, x = a[i], y = a[i + 1], z = a[i + 2]; c[k * 3] = (q[0] * x + q[4] * y + q[8] * z + q[12] - X0) / P; c[k * 3 + 1] = (-(q[2] * x + q[6] * y + q[10] * z + q[14]) - Y0) / P; c[k * 3 + 2] = q[1] * x + q[5] * y + q[9] * z + q[13] }
      const i0 = Math.max(0, Math.floor(Math.min(c[0], c[3], c[6]))), i1 = Math.min(NX - 1, Math.floor(Math.max(c[0], c[3], c[6]))), j0 = Math.max(0, Math.floor(Math.min(c[1], c[4], c[7]))), j1 = Math.min(NY - 1, Math.floor(Math.max(c[1], c[4], c[7]))), zm = Math.max(c[2], c[5], c[8]); if (i1 < i0 || j1 < j0) continue
      const D = (c[4] - c[7]) * (c[0] - c[6]) + (c[6] - c[3]) * (c[1] - c[7]), chico = i1 - i0 < 2 && j1 - j0 < 2, plano = Math.abs(D) < 1e-6, L = 1.5 * Math.max(Math.hypot(c[0] - c[3], c[1] - c[4]), Math.hypot(c[3] - c[6], c[4] - c[7]), Math.hypot(c[6] - c[0], c[7] - c[1])) / Math.max(Math.abs(D), 1e-6) * .5
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        let z = zm
        if (plano) { if (!chico) { const [ux, uy] = eje(c), d = Math.abs((i + .5 - c[0]) * uy - (j + .5 - c[1]) * ux); if (d > .75) continue } }
        else if (!chico) { const x = i + .5, y = j + .5, A = ((c[4] - c[7]) * (x - c[6]) + (c[6] - c[3]) * (y - c[7])) / D, B = ((c[7] - c[1]) * (x - c[6]) + (c[0] - c[6]) * (y - c[7])) / D, C = 1 - A - B; if (A < -L || B < -L || C < -L) continue; z = Math.min(zm, A * c[2] + B * c[5] + C * c[8]) }
        const k = j * NX + i; if (G[k] < z) G[k] = z
      }
    }
  })
}
const eje = c => { let m = 0, r = [1, 0]; for (const [a, b] of [[0, 3], [3, 6], [6, 0]]) { const x = c[b] - c[a], y = c[b + 1] - c[a + 1], l = Math.hypot(x, y); if (l > m) { m = l; r = [x / l, y / l] } } return r }
export function minimo(x, y, H) {                              // lo mas bajo que puede ir el dron en ese punto
  const i = Math.floor((x - X0) / P), j = Math.floor((y - Y0) / P); let z = H(x, y) + .5
  if (G) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (i + a >= 0 && j + b >= 0 && i + a < NX && j + b < NY) z = Math.max(z, G[(j + b) * NX + i + a])
  return z + AIRE
}
export function vuela(d, dx, dy, dz, H) {                      // d: {x, y, z}. Contra una pared resbala; sobre un tejado o una cuesta sube solo
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / .3)), cabe = (x, y) => { x = Math.max(LIMITE.x0, Math.min(LIMITE.x1, x)); y = Math.max(LIMITE.y0, Math.min(LIMITE.y1, y)); const m = minimo(x, y, H); if (m > d.z + .7) return false; d.x = x; d.y = y; d.z = Math.max(d.z, m); return true }
  for (let k = 0; k < n; k++) cabe(d.x + dx / n, d.y + dy / n) || cabe(d.x + dx / n, d.y) || cabe(d.x, d.y + dy / n)
  d.z = Math.max(minimo(d.x, d.y, H), Math.min(LIMITE.techo, d.z + dz))
}
