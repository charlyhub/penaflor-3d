// Deshace el paquete de datos del mundo (lo hace herramientas/empaqueta.mjs). Es sin perdida: sale exactamente lo que entro
const U = 1000
export async function desempaca(buf) {
  const b = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), v = new DataView(b.buffer); let p = 0
  const lee = () => { const n = v.getUint32(p, true); p += 4; return n }, texto = () => { const n = lee(), t = new TextDecoder().decode(b.subarray(p, p + n)); p += n; return JSON.parse(t) }
  // enteros con signo, en cuatro planos de bytes
  const enteros = () => { const n = lee(), o = new Int32Array(n), a = p, c = p + n, d = c + n, e = d + n; p = e + n; for (let i = 0; i < n; i++) { const z = (b[a + i] | b[c + i] << 8 | b[d + i] << 16 | b[e + i] << 24) >>> 0; o[i] = z & 1 ? -(z >>> 1) - 1 : z >>> 1 } return o }
  const E = texto(), rt = texto(), ri = enteros(), rv = enteros(), raros = [], grupos = texto(); { let a = 0; for (let i = 0; i < ri.length; i++) raros.push(a += ri[i], rv[i] / 1e6); for (let i = 0; i < rt.length; i += 2) raros[rt[i] * 2 + 1] = rt[i + 1] }
  { const N = enteros(); let i = 0, r = 0, a = 0, c = 0; const da = () => { const n = N[i] + a; a = c; c = n; if (r < raros.length && raros[r] === i) { i++; r += 2; const x = raros[r - 1]; return x === '-0' ? -0 : x } i++; return n / U }
    const anda = o => { for (const k in o) { const x = o[k]; if (typeof x === 'number') o[k] = da(); else if (x !== null && typeof x === 'object') anda(x) } }; anda(E) }
  { const I = enteros(), X = [enteros(), enteros(), enteros()]; let i = 0, j = 0; for (const [g, nt, nv, menos] of grupos) { const V = new Array(nv); let x = 0, y = 0, z = 0; for (let k = 0; k < nv; k++, j++) V[k] = [(x += X[0][j]) / U, (y += X[1][j]) / U, (z += X[2][j]) / U]
      const L = new Array(nt); let s = 0; for (let t = 0; t < nt; t++) { const T = new Array(9); for (let q = 0; q < 3; q++, i++) { const r = I[i], w = V[r ? s - r : s++]; T[q * 3] = w[0]; T[q * 3 + 1] = w[1]; T[q * 3 + 2] = w[2] } L[t] = T } for (const m of menos) L[Math.floor(m / 9)][m % 9] = -0; E.suelo[g] = L } }
  for (const k of ['relieve', 'fino']) { const n = E[k].nx ?? E[k].n, R = enteros(), d = new Int16Array(R.length); for (let i = 0; i < R.length; i++) { const y = i >= n, x = i % n > 0; d[i] = R[i] + (x ? d[i - 1] : 0) + (y ? d[i - n] : 0) - (x && y ? d[i - n - 1] : 0) } E[k].d = d }
  return E
}
