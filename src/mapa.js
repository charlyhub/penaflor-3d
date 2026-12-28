// El mapa: calles claras sobre manzanas suaves, con el norte arriba. Y la linea central de cada calle, para colocar en medio a quien toca el mapa
import M from '../datos/mapa.json'
export const ZONAS = [[-150, 372, -218, 150], [-160, 240, 60, 512], [-160, 1120, -170, 820]]      // el pueblo; la ladera hasta la piscina; y todo
const C = { campo: '#d3e2bd', casco: '#f0e8d8', casa: '#dccbb0', filo: '#a88c66', calle: '#ffffff', orla: '#b79f78', carretera: '#ffe3a0', orlaC: '#d8b25c', tierra: '#ecdcb4', orlaT: '#c9b27e', verde: '#b7d59a', agua: '#7cc4e6', letra: '#4a3a2c' }
const llano = r => r.length % 3 ? r.slice(1) : r

export function hazMapa(E, z, k, letra = 0) {
  const [x0, x1, y0, y1] = z, w = Math.round((x1 - x0) * k), h = Math.round((y1 - y0) * k), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w; c.height = h
  const X = x => (x - x0) * k, Y = y => (y1 - y) * k, fino = Math.max(.7, Math.min(2.2, k * .45)), q = letra ? letra / 11.5 : 1
  const via = (R, cierra = true) => { g.beginPath(); for (const r of R) { r.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1]))); if (cierra) g.closePath() } }
  const llena = (R, col, orla, an) => { via(R); if (orla) { g.strokeStyle = orla; g.lineWidth = an * 2; g.stroke() } g.fillStyle = col; g.fill('evenodd') }
  const tris = (n, col) => { g.beginPath(); for (const t of E.suelo[n] || []) { const u = llano(t); for (let i = 0; i < u.length; i += 3) g[i ? 'lineTo' : 'moveTo'](X(u[i]), Y(u[i + 1])); g.closePath() } g.fillStyle = g.strokeStyle = col; g.lineWidth = .6; g.fill(); g.stroke() }
  g.lineJoin = g.lineCap = 'round'; g.fillStyle = C.campo; g.fillRect(0, 0, w, h)
  // alrededores: carreteras y caminos, con un ancho minimo para que se vean de lejos
  const B = E.bajada, ancho = v => Math.max(v[2] * k, (v[1] === 'asfalto' ? 4.2 : 2.6) * q), linea = (v, col, mas) => { via([v[3]], false); g.strokeStyle = col; g.lineWidth = ancho(v) + mas; g.stroke() }
  for (const v of B.caminos) linea(v, v[1] === 'asfalto' ? C.orlaC : C.orlaT, 2 * fino); for (const v of B.caminos) linea(v, v[1] === 'asfalto' ? C.carretera : C.tierra, 0)
  llena([B.piscina.recinto], C.verde, '#93b873', fino); llena([B.piscina.vaso], C.agua, '#4f9fc6', fino * .6); llena([E.carr.cementerio.muro], '#dfe3d2', '#a9ad97', fino)
  // el pueblo
  llena(M.casco, C.casco); llena(M.calle, C.calle, C.orla, fino); for (const n of ['jardin', 'cesped']) tris(n, C.verde); tris('cancha', '#e3a98a')
  const casas = E.casas.flatMap(c => c.g.map(p => [c.n, p])); if (letra) { g.save(); g.translate(k * .5, k * .7); for (const [, p] of casas) llena(p, '#b9a88a'); g.restore() }
  for (const [n, p] of casas) { const [a, b] = n === 71 ? ['#d0694a', '#8f3b22'] : n === 135 ? ['#dd9070', '#a65236'] : n === 217 ? ['#a9c3d6', '#6f90a8'] : [C.casa, C.filo]; via(p); g.fillStyle = a; g.fill('evenodd'); g.strokeStyle = b; g.lineWidth = fino * .55; g.stroke() }
  return { x0, x1, y0, y1, k, c, g, X, Y }
}

// ---- nombres de calles y sitios (solo en el mapa grande) ----
export function rotulos(m, tam, nombres, calleEn) {
  const { g, X, Y, k, c } = m, puestos = [], choca = (pt, s) => puestos.some(q => pt.some(p => Math.hypot(q[0] - p[0], q[1] - p[1]) < s)); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'
  for (const [t, x, y, d, col] of [['Iglesia', -18, 19, 'cruz', '#9b3f26'], ['Ermita', 253, 8, 'cruz', '#9b3f26'], ['Polideportivo', 179, -31, 'balon', '#3f6f8f'], ['Piscina', -85, 452, 'agua', '#1f7fae'], ['Cementerio', 1027, -128, 'cruz', '#6d7360']]) {
    const a = X(x), b = Y(y), r = tam * .82; if (a < r || b < r || a > c.width - r || b > c.height - r * 3) continue
    g.beginPath(); g.arc(a, b, r, 0, 7); g.fillStyle = col; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = tam * .16; g.stroke(); g.beginPath(); g.lineWidth = tam * .17
    if (d === 'cruz') { g.moveTo(a, b - r * .52); g.lineTo(a, b + r * .52); g.moveTo(a - r * .34, b - r * .16); g.lineTo(a + r * .34, b - r * .16) } else if (d === 'balon') { g.arc(a, b, r * .48, 0, 7); g.moveTo(a - r * .48, b); g.lineTo(a + r * .48, b); g.moveTo(a, b - r * .48); g.lineTo(a, b + r * .48) } else for (const s of [-.24, .2]) { g.moveTo(a - r * .5, b + r * s); g.quadraticCurveTo(a - r * .25, b + r * (s - .34), a, b + r * s); g.quadraticCurveTo(a + r * .25, b + r * (s + .34), a + r * .5, b + r * s) } g.stroke()
    g.font = `700 ${tam * .92}px system-ui,sans-serif`; g.lineWidth = tam * .3; g.strokeStyle = '#fffdf8'; g.strokeText(t, a, b + r * 1.95); g.fillStyle = col; g.fillText(t, a, b + r * 1.95); const l = g.measureText(t).width; puestos.push([a, b], [a - l / 2, b + r * 1.95], [a - l / 4, b + r * 1.95], [a, b + r * 1.95], [a + l / 4, b + r * 1.95], [a + l / 2, b + r * 1.95])
  }
  const G = {}; for (const e of M.ejes) {                       // tramos seguidos que llevan el mismo nombre
    let a = 0; const N = e.map(p => calleEn(p[0], p[1])); for (let i = 1; i <= e.length; i++) if (i === e.length || N[i] !== N[a]) { if (N[a]) (G[N[a]] ??= []).push(e.slice(a, i)); a = i } }
  const largo = t => t.reduce((s, p, i) => i ? s + Math.hypot(p[0] - t[i - 1][0], p[1] - t[i - 1][1]) : 0, 0)
  for (const [n, R] of Object.entries(G).sort((a, b) => b[1].flat().length - a[1].flat().length)) {
    const t = n.replace(/^(Calle|Travesía|Avenida|Carretera) /, (_, s) => ({ Calle: '', Travesía: 'Trav. ', Avenida: 'Avda. ', Carretera: 'Ctra. ' })[s]), plaza = /^Plaza/.test(n), P = R.flat(); let mx = 0, my = 0; for (const p of P) { mx += p[0] / P.length; my += p[1] / P.length }
    g.font = `600 ${tam}px system-ui,sans-serif`; const l = g.measureText(t).width, tope = Math.max(...R.map(largo)), orden = R.flatMap(r => { const L = largo(r); return r.map((p, i) => { const a = r[Math.max(0, i - 6)], b = r[Math.min(r.length - 1, i + 6)]; return { p, an: plaza || r.length < 2 ? 0 : Math.atan2(b[1] - a[1], b[0] - a[0]), v: Math.hypot(p[0] - mx, p[1] - my) * .5 + (plaza ? 0 : (tope - L) * 1.5 + Math.abs(i / Math.max(1, r.length - 1) - .5) * L * .5) } }) }).sort((a, b) => a.v - b.v)
    for (let j = 0; j < orden.length; j += 2) {                 // si el sitio mejor esta cogido, prueba mas alla en la misma calle
      const { p, an } = orden[j], a = X(p[0]), b = Y(p[1]); let e = -an; if (Math.cos(e) < -1e-6) e += Math.PI; const pt = []; for (let u = -l / 2; u <= l / 2 + 1; u += tam * .7) pt.push([a + Math.cos(e) * u, b + Math.sin(e) * u])
      if (pt.some(q => q[0] < tam * .4 || q[1] < tam * .5 || q[0] > c.width - tam * .4 || q[1] > c.height - tam * .5) || choca(pt, tam * 1.15)) continue
      puestos.push(...pt); g.save(); g.translate(a, b); g.rotate(e); g.lineWidth = tam * .32; g.strokeStyle = '#ffffffe8'; g.strokeText(t, 0, 0); g.fillStyle = C.letra; g.fillText(t, 0, 0); g.restore(); break
    }
  }
}

// ---- el punto de en medio de la calle mas cercana, y hacia donde mirar ----
export const lineas = E => [...M.ejes, ...E.bajada.caminos.map(c => c[3].map(p => [p[0], p[1], c[2]]))]
export function enMedio(L, x, y, vista, vale, lejos = 45) {      // vista(x, y, rumbo) = metros libres por delante
  const T = []; for (const e of L) for (let i = 0; i + 1 < e.length; i++) {
    const a = e[i], b = e[i + 1], ux = b[0] - a[0], uy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (y - a[1]) * uy) / (ux * ux + uy * uy || 1))), an = a[2] + (b[2] - a[2]) * t, px = a[0] + ux * t, py = a[1] + uy * t, d = Math.hypot(x - px, y - py)
    if (d < lejos + an / 2) T.push([Math.max(0, d - an / 2) + d * .02, px, py, e, i, t]) }       // cuenta la distancia al borde: una calle ancha no pierde por serlo
  T.sort((a, b) => a[0] - b[0])
  for (const [, px, py, e, i, t] of T) { if (!vale(px, py)) continue
    const anda = (s, m) => { let ax = px, ay = py; for (let j = s > 0 ? i + 1 : i; j >= 0 && j < e.length; j += s) { const l = Math.hypot(e[j][0] - ax, e[j][1] - ay); if (l >= m) return [ax + (e[j][0] - ax) * m / l, ay + (e[j][1] - ay) * m / l]; m -= l; ax = e[j][0]; ay = e[j][1] } return [ax, ay] }
    const p = anda(1, 6), q = anda(-1, 6), r = Math.atan2(p[1] - q[1], p[0] - q[0]), v1 = vista(px, py, r), v2 = vista(px, py, r + Math.PI); let me = Math.max(v1, v2), ru = v1 >= v2 ? r : r + Math.PI; if (me < 9) for (let k = 1; k < 16; k++) { const v = vista(px, py, r + k * Math.PI / 8); if (v > me + 2) { me = v; ru = r + k * Math.PI / 8 } }      // en una plaza, si hay un banco o un arbol delante, hacia lo mas despejado
    return { x: px, y: py, rumbo: ru } }
  return null
}
