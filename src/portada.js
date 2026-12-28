// La pantalla de carga: el plano del pueblo a oscuras, donde cada casa se enciende cuando de verdad se levanta; y lo que pasa al terminar
import M from '../datos/mapa.json'
const $ = i => document.getElementById(i), X0 = -138, X1 = 384, Y0 = -212, Y1 = 146, T0 = performance.now(); let otra = null
// las calles se dibujan nada mas llegar el programa, mientras baja lo demas
const mide = c => { const d = Math.min(devicePixelRatio, 2), w = c.width = c.clientWidth * d, h = c.height = c.clientHeight * d, k = Math.min(w / (X1 - X0), h / (Y1 - Y0)) * .94; return [k, (w - (X1 - X0) * k) / 2, (h - (Y1 - Y0) * k) / 2] }
const calles = () => { const c = $('planta'), g = c.getContext('2d'); if (!c.clientWidth) return null; const [k, ox, oy] = mide(c); g.beginPath(); for (const r of M.calle) { r.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](ox + (q[0] - X0) * k, oy + (Y1 - q[1]) * k)); g.closePath() } g.fillStyle = '#2b3a35'; g.fill('evenodd'); return [k, ox, oy] }
calles(); const alCambiar = () => otra ? otra() : calles(); addEventListener('resize', alCambiar)
export function portada(E) {
  const c = $('planta'), g = c.getContext('2d'), casas = new Map(E.casas.map(q => [q.n, q.g])), hechas = new Map(); let k = 1, ox = 0, oy = 0, viva = true
  const forma = n => { g.beginPath(); for (const p of casas.get(n) || []) for (const r of p) { r.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](ox + (q[0] - X0) * k, oy + (Y1 - q[1]) * k)); g.closePath() } }
  const pinta = (n, v) => { forma(n); g.fillStyle = v === 2 ? n === 71 ? '#ff9d6b' : '#ffd78a' : v ? '#9c6a3c' : '#26332f'; g.fill('evenodd'); g.strokeStyle = v ? '#1a2422' : '#3c4d47'; g.lineWidth = Math.max(.5, k * .35); g.stroke() }
  const todo = () => { if (!viva) return; const m = calles(); if (!m) return; [k, ox, oy] = m; for (const n of casas.keys()) pinta(n, hechas.get(n) || 0) }
  otra = todo; todo()
  const info = v => { $('inicio').classList.toggle('breve', !v); $('masinfo').textContent = v ? 'Ver el pueblo' : 'Qué puedes hacer y cómo ayudar'; $('masinfo').setAttribute('aria-expanded', String(v)) }
  return {
    avisa(paso, casa, i, n) {
      if (paso === 'casa' || paso === 'fachada') { const v = paso === 'casa' ? 1 : 2; if (hechas.get(casa) !== v) { hechas.set(casa, v); pinta(casa, v) }
        carga.paso(v === 1 ? `Cargando casa ${i} de ${n}` : `Puertas y ventanas: casa ${i} de ${n}`, v === 1 ? .55 + .15 * i / n : .7 + .15 * i / n) }
      else { if (paso === 'sitios') for (const q of casas.keys()) if (hechas.get(q) !== 2) { hechas.set(q, 2); pinta(q, 2) } carga.paso(paso === 'sitios' ? 'La iglesia, el ayuntamiento y los tejados' : 'Los árboles, las farolas y los caminos', paso === 'sitios' ? .86 : .91) }
    },
    lista() {                                                   // cargado: se ve el pueblo dando la vuelta. El texto se recoge solo, pero deja tiempo para leerlo; si alguien lo esta tocando, no
      carga.paso('Listo', 1); $('carga').hidden = true; $('entrar').hidden = $('masinfo').hidden = false; document.body.classList.add('espera'); $('inicio').classList.add('listo'); info(true); if (!matchMedia('(pointer:coarse)').matches) $('entrar').focus({ preventScroll: true })
      let tocado = false; $('info').addEventListener('scroll', () => { tocado = true }, { once: true }); $('info').addEventListener('pointerdown', () => { tocado = true }, { once: true }); $('masinfo').onclick = () => { tocado = true; info($('inicio').classList.contains('breve')) }
      setTimeout(() => { if (!tocado) info(false) }, Math.max(1500, 9000 - (performance.now() - T0)))
    },
    fuera() { viva = false; removeEventListener('resize', alCambiar); c.width = c.height = 0 }
  }
}
