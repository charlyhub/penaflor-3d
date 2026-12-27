// Suelo para el coche: casillas de 20 cm sacadas de lo que se ve dibujado (calzada, aceras, bordillos y escalones)
const TIERRA = new Set(['tierra', 'terrizo', 'campo', 'campo_lejos', 'lejos', 'cesped', 'arena', 'camino'])
// las aceras y plazas son suelo aunque queden muy por encima del terreno; lo demas (alfeizares, bancos), no
const PISO = new Set(['baldosa', 'losetas', 'cemento', 'losa', 'adoquin', 'canto', 'hierba'])
export function hazSuelo(MU, H, [x0, x1, z0, z1], pista, P = .2) {
  const nx = Math.ceil((x1 - x0) / P) + 1, nz = Math.ceil((z1 - z0) / P) + 1, base = new Float32Array(nx * nz), G = new Float32Array(nx * nz), t = new Uint8Array(nx * nz)
  const F = 12, cu = 2, mx = Math.ceil((x1 - x0) / cu) + 1, mz = Math.ceil((z1 - z0) / cu) + 1, cer = new Uint8Array(mx * mz).fill(pista ? 0 : 1); for (const [px, pz] of pista ?? []) { const a = Math.floor((px - x0) / cu), b = Math.floor((pz - z0) / cu), r = F / cu; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r) { const u = a + i, v = b + j; if (u >= 0 && v >= 0 && u < mx && v < mz) cer[v * mx + u] = 1 } }
  const vale = new Uint8Array(nx * nz); for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) if (cer[Math.floor(j * P / cu) * mx + Math.floor(i * P / cu)]) { vale[k] = 1; base[k] = G[k] = H(x0 + i * P, -(z0 + j * P)) } else base[k] = G[k] = NaN
  MU.updateMatrixWorld(true)
  // primera vuelta: se apuntan los triangulos tumbados de la zona; la segunda solo mira esos
  const c = new Float64Array(9), listos = []; let D = 1
  const alto = (i, j) => { const A = ((c[5] - c[8]) * (i - c[6]) + (c[6] - c[3]) * (j - c[8])) / D, B = ((c[8] - c[2]) * (i - c[6]) + (c[0] - c[6]) * (j - c[8])) / D, C = 1 - A - B; return A < -1e-4 || B < -1e-4 || C < -1e-4 ? null : A * c[1] + B * c[4] + C * c[7] }
  const reparte = (f, margen, blando) => { D = (c[5] - c[8]) * (c[0] - c[6]) + (c[6] - c[3]) * (c[2] - c[8]); const a0 = Math.max(0, Math.ceil(Math.min(c[0], c[3], c[6]) - margen)), a1 = Math.min(nx - 1, Math.floor(Math.max(c[0], c[3], c[6]))), b0 = Math.max(0, Math.ceil(Math.min(c[2], c[5], c[8]) - margen)), b1 = Math.min(nz - 1, Math.floor(Math.max(c[2], c[5], c[8]))); for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) f(i, j, blando) }
  MU.traverse(o => {
    const p = o.isMesh && !o.isInstancedMesh && o.geometry.attributes.position; if (!p) return
    const e = o.geometry.boundingSphere ?? (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere), w = o.matrixWorld.elements, ex = w[0] * e.center.x + w[4] * e.center.y + w[8] * e.center.z + w[12], ez = w[2] * e.center.x + w[6] * e.center.y + w[10] * e.center.z + w[14]; if (ex + e.radius < x0 || ex - e.radius > x1 || ez + e.radius < z0 || ez - e.radius > z1) return
    const a = p.array, ix = o.geometry.index?.array, n = ix ? ix.length : p.count, q = o.matrixWorld.elements, blando = TIERRA.has(o.userData.mat) ? 1 : PISO.has(o.userData.mat) ? 2 : 0, tope = blando === 2 ? .95 : .34
    for (let t = 0; t + 2 < n; t += 3) {
      for (let k = 0; k < 3; k++) { const i = (ix ? ix[t + k] : t + k) * 3, x = a[i], y = a[i + 1], z = a[i + 2]; c[k * 3] = (q[0] * x + q[4] * y + q[8] * z + q[12] - x0) / P; c[k * 3 + 1] = q[1] * x + q[5] * y + q[9] * z + q[13]; c[k * 3 + 2] = (q[2] * x + q[6] * y + q[10] * z + q[14] - z0) / P }
      const xa = Math.min(c[0], c[3], c[6]), xb = Math.max(c[0], c[3], c[6]), za = Math.min(c[2], c[5], c[8]), zb = Math.max(c[2], c[5], c[8]); if (xb < 0 || zb < 0 || xa > nx || za > nz) continue
      const dd = Math.abs((c[5] - c[8]) * (c[0] - c[6]) + (c[6] - c[3]) * (c[2] - c[8])); if (dd < 1e-7) continue
      const im = Math.max(0, Math.min(nx - 1, Math.round((xa + xb) / 2))), jm = Math.max(0, Math.min(nz - 1, Math.round((za + zb) / 2))), ym = Math.min(c[1], c[4], c[7]); if (ym > base[jm * nx + im] + tope + (xb - xa + zb - za) * .06) continue                 // tejados y demas: demasiado alto
      for (let k = 0; k < 9; k++) listos.push(c[k]); listos.push(blando)
    }
  })
  const recorre = (f, margen) => { for (let t = 0; t < listos.length; t += 10) { for (let k = 0; k < 9; k++) c[k] = listos[t + k]; reparte(f, margen, listos[t + 9]) } }
  recorre((i, j, blando) => { const y = alto(i, j), k = j * nx + i; if (vale[k] && y !== null && y > base[k] - .06 && y < base[k] + (blando === 2 ? .95 : .34) && y >= G[k] - .015) { if (y > G[k]) G[k] = y; t[k] = blando === 1 ? 1 : 0 } }, 0)      // lo que queda mas alto no es suelo
  // donde hay un escalon se mira de 4 en 4 cm: el bordillo es vertical, como se ve
  const SUB = 5, ALTO = .06, hay = new Int32Array(nx * nz); let ns = 0; for (let j = 1; j < nz - 2; j++) for (let i = 1; i < nx - 2; i++) { const k0 = j * nx + i; if (!vale[k0]) continue; let a = 1e9, b = -1e9; for (let v = -1; v < 3; v++) for (let u = -1; u < 3; u++) { const k = (j + v) * nx + i + u, e = G[k] - base[k]; if (e < a) a = e; if (e > b) b = e } if (vale[k0] && b - a > (pista ? .025 : .05)) hay[j * nx + i] = ++ns }
  const fino = new Float32Array(ns * SUB * SUB).fill(-1e9); recorre((i, j, blando) => { const k = j * nx + i, h = hay[k]; if (!h) return; for (let v = 0; v < SUB; v++) for (let u = 0; u < SUB; u++) { const y = alto(i + (u + .5) / SUB, j + (v + .5) / SUB), q = (h - 1) * SUB * SUB + v * SUB + u; if (y !== null && y > base[k] - .1 && y < base[k] + (blando === 2 ? .95 : .34) && y > fino[q]) fino[q] = y } }, 1)
  let S = G; for (let v = 0; v < 1; v++) { const M = new Float32Array(S); for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; let s = S[k] * 4, w = 4; const mia = S[k] - base[k]; for (const [d, p] of [[-1, 2], [1, 2], [-nx, 2], [nx, 2], [-nx - 1, 1], [-nx + 1, 1], [nx - 1, 1], [nx + 1, 1]]) if (!(Math.abs(S[k + d] - base[k + d] - mia) > ALTO)) { s += S[k + d] * p; w += p } M[k] = s / w } S = M }
  const lee = (Q, x, z) => { const y = lee0(Q, x, z); return y === y ? y : H(x, -z) }, lee0 = (Q, x, z) => { let u = (x - x0) / P, v = (z - z0) / P; const i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i > nx - 2 || j > nz - 2) return H(x, -z); u -= i; v -= j; const k = j * nx + i; return (Q[k] * (1 - u) + Q[k + 1] * u) * (1 - v) + (Q[k + nx] * (1 - u) + Q[k + nx + 1] * u) * v }
  const real = (x, z) => { const u = (x - x0) / P, v = (z - z0) / P, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i > nx - 2 || j > nz - 2) return H(x, -z); const h = hay[j * nx + i]; if (h) { const y = fino[(h - 1) * SUB * SUB + Math.floor((v - j) * SUB) * SUB + Math.floor((u - i) * SUB)]; if (y > -1e8) return y } return lee(G, x, z) }
  // para los muelles: suelo redondeado, salvo en los bordillos altos, que son un escalon de verdad
  const suave = (x, z) => { const i = Math.floor((x - x0) / P), j = Math.floor((z - z0) / P); if (i >= 0 && j >= 0 && i < nx - 1 && j < nz - 1) { const k = j * nx + i, a = G[k] - base[k], b = G[k + 1] - base[k + 1], c = G[k + nx] - base[k + nx], d = G[k + nx + 1] - base[k + nx + 1]; if (Math.max(a, b, c, d) - Math.min(a, b, c, d) > ALTO) return real(x, z) } return lee(S, x, z) }
  return { real, suave, tierra: (x, z) => { const i = Math.round((x - x0) / P), j = Math.round((z - z0) / P); return i >= 0 && j >= 0 && i < nx && j < nz && t[j * nx + i] === 1 } }
}
