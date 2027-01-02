// El resumen del recorrido de «Pillar en bici»: el mapa del pueblo con el camino que ha hecho cada bici, que se va dibujando al compas de la partida
const DURA = 7
// hazMapa(zona, puntos por metro, letra): lo presta main.js. H: { L: numero -> [[x, z, t]], golpes: [[x, z, t]], fin: [x, z] o nada, quien: [{ n, color }] }
export function recorrido(hazMapa, H, tactil) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'), Q = H.quien.filter(q => H.L.get(q.n)?.length).sort((a, b) => (a.color === H.quien[0].color) - (b.color === H.quien[0].color)), T = [...H.L.values()].flat(), dp = Math.min(devicePixelRatio || 1, 2.5); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Mapa con el recorrido de cada bici')
  const bajo = innerHeight <= 480, an = Math.min(tactil ? innerWidth - 48 : 362, 402), al = bajo ? 150 : Math.round(Math.min(an * .74, innerHeight * .29)); cv.width = Math.round(an * dp); cv.height = Math.round(al * dp); cv.style.aspectRatio = an + '/' + al
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, z] of T) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, -z); y1 = Math.max(y1, -z) } if (!T.length) x0 = y0 = -50, x1 = y1 = 50
  // encuadre: lo que se ha recorrido, con aire alrededor y sin acercarse tanto que no se sepa donde es
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, w = Math.max(x1 - x0 + 34, 120, (y1 - y0 + 34) * an / al), h = w * al / an, k = cv.width / w, base = hazMapa([cx - w / 2, cx + w / 2, cy - h / 2, cy + h / 2], k, 9.5 * dp), X = x => (x - cx + w / 2) * k, Y = z => (cy + h / 2 + z) * k
  const fin = Math.max(.1, ...T.map(p => p[2])), lineas = Q.map((q, i) => { const s = (i - (Q.length - 1) / 2) * 1.7 * dp, P = H.L.get(q.n).map(p => [X(p[0]), Y(p[1]), p[2]]); return { ...q, P: P.map((p, j) => { const a = P[Math.max(0, j - 2)], b = P[Math.min(P.length - 1, j + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (b[1] - a[1]) / l * s, p[1] + (b[0] - a[0]) / l * s, p[2]] }) } })
  const aspa = (x, y, r, c) => { for (const [an, co] of [[r * 1.1, '#fff'], [r * .55, c]]) { g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); g.lineWidth = an; g.strokeStyle = co; g.stroke() } }
  let t = matchMedia('(prefers-reduced-motion:reduce)').matches ? DURA : 0, hecho = false
  const pinta = u => { g.drawImage(base.c, 0, 0, cv.width, cv.height); g.fillStyle = '#ffffff40'; g.fillRect(0, 0, cv.width, cv.height); g.lineJoin = g.lineCap = 'round'
    for (const l of lineas) { const P = l.P; let n = 1; while (n < P.length && P[n][2] <= u) n++; l.ult = P[n - 1]; for (const [w, c] of [[5.4, '#ffffffe0'], [3, l.color]]) { g.beginPath(); for (let i = 0; i < n; i++) g[i ? 'lineTo' : 'moveTo'](P[i][0], P[i][1]); g.lineWidth = w * dp; g.strokeStyle = c; g.stroke() } }
    let a = null; for (const [x, z, s] of H.golpes) if (s <= u && !(a && Math.hypot(x - a[0], z - a[1]) * k < 9 * dp)) { aspa(X(x), Y(z), 2.9 * dp, '#2b2620'); a = [x, z] }
    const s = T.length && H.L.get(H.quien[0].n)?.[0]; if (s) { g.beginPath(); g.arc(X(s[0]), Y(s[1]), 5.5 * dp, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2.4 * dp; g.strokeStyle = '#2b2620'; g.stroke() }
    for (const { ult: p, color } of lineas) { g.beginPath(); g.arc(p[0], p[1], 5 * dp, 0, 7); g.fillStyle = color; g.fill(); g.lineWidth = 2 * dp; g.strokeStyle = '#fff'; g.stroke() }
    if (H.fin && u >= fin) aspa(X(H.fin[0]), Y(H.fin[1]), 8 * dp, '#b3160c') }
  pinta(0); return { cv, w, paso(dt) { if (hecho) return; t += dt; const q = Math.min(1, t / DURA); hecho = q >= 1; pinta(hecho ? fin + 1 : q * fin) }, quita() { cv.width = base.c.width = 1 } }
}
