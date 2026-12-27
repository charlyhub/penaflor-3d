// Suelo para el coche: casillas de 20 cm sacadas de lo que se ve dibujado (calzada, aceras, bordillos y escalones)
const P = .2, TIERRA = new Set(['tierra', 'terrizo', 'campo', 'campo_lejos', 'lejos', 'cesped', 'arena', 'camino'])
export function hazSuelo(MU, H, [x0, x1, z0, z1]) {
  const nx = Math.ceil((x1 - x0) / P) + 1, nz = Math.ceil((z1 - z0) / P) + 1, base = new Float32Array(nx * nz), G = new Float32Array(nx * nz), t = new Uint8Array(nx * nz)
  for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) base[k] = G[k] = H(x0 + i * P, -(z0 + j * P))
  MU.updateMatrixWorld(true)
  MU.traverse(o => {
    const p = o.isMesh && !o.isInstancedMesh && o.geometry.attributes.position; if (!p) return
    const a = p.array, ix = o.geometry.index?.array, n = ix ? ix.length : p.count, q = o.matrixWorld.elements, c = new Float64Array(9), blando = TIERRA.has(o.userData.mat) ? 1 : 0
    for (let f = 0; f + 2 < n; f += 3) {
      for (let k = 0; k < 3; k++) { const i = (ix ? ix[f + k] : f + k) * 3, x = a[i], y = a[i + 1], z = a[i + 2]; c[k * 3] = (q[0] * x + q[4] * y + q[8] * z + q[12] - x0) / P; c[k * 3 + 1] = q[1] * x + q[5] * y + q[9] * z + q[13]; c[k * 3 + 2] = (q[2] * x + q[6] * y + q[10] * z + q[14] - z0) / P }
      const a0 = Math.max(0, Math.ceil(Math.min(c[0], c[3], c[6]))), a1 = Math.min(nx - 1, Math.floor(Math.max(c[0], c[3], c[6]))), b0 = Math.max(0, Math.ceil(Math.min(c[2], c[5], c[8]))), b1 = Math.min(nz - 1, Math.floor(Math.max(c[2], c[5], c[8]))); if (a1 < a0 || b1 < b0) continue
      const D = (c[5] - c[8]) * (c[0] - c[6]) + (c[6] - c[3]) * (c[2] - c[8]); if (Math.abs(D) < 1e-7) continue
      for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) {
        const A = ((c[5] - c[8]) * (i - c[6]) + (c[6] - c[3]) * (j - c[8])) / D, B = ((c[8] - c[2]) * (i - c[6]) + (c[0] - c[6]) * (j - c[8])) / D, C = 1 - A - B; if (A < -1e-4 || B < -1e-4 || C < -1e-4) continue
        const y = A * c[1] + B * c[4] + C * c[7], k = j * nx + i; if (y > base[k] - .06 && y < base[k] + .34 && y >= G[k] - .015) { if (y > G[k]) G[k] = y; t[k] = blando }      // lo que queda mas alto no es suelo
      }
    }
  })
  let S = G; for (let v = 0; v < 2; v++) { const M = new Float32Array(S); for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; M[k] = (S[k] * 4 + (S[k - 1] + S[k + 1] + S[k - nx] + S[k + nx]) * 2 + S[k - nx - 1] + S[k - nx + 1] + S[k + nx - 1] + S[k + nx + 1]) / 16 } S = M }
  const lee = (Q, x, z) => { let u = (x - x0) / P, v = (z - z0) / P; const i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i > nx - 2 || j > nz - 2) return H(x, -z); u -= i; v -= j; const k = j * nx + i; return (Q[k] * (1 - u) + Q[k + 1] * u) * (1 - v) + (Q[k + nx] * (1 - u) + Q[k + nx + 1] * u) * v }
  return { real: (x, z) => lee(G, x, z), suave: (x, z) => lee(S, x, z), tierra: (x, z) => { const i = Math.round((x - x0) / P), j = Math.round((z - z0) / P); return i >= 0 && j >= 0 && i < nx && j < nz && t[j * nx + i] === 1 } }
}
