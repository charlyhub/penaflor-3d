// En las carreras no se dibuja lo que las casas tapan. Que se ve desde cada tramo esta medido de antemano (herramientas/11_visibles.cjs). Las sombras siguen contando con todo
import V from '../../datos/visibles.json'
export const firmaDe = MU => { const L = []; MU.traverse(o => { if (o.isMesh && !o.userData.aparte) L.push(o) }); let f = 0; L.forEach((o, i) => { f = (f * 31 + o.geometry.attributes.position.count + (o.count || 0) * 7 + i) | 0 }); return [L, f] }
export function visibles({ R, MU }) {
  const [L, firma] = firmaDe(MU), vale = V.firma === firma && V.n === L.length, hechos = new Map(); let antes = '', oculta = false, ult = 0; if (!vale) console.info('visibles: el pueblo ha cambiado; se dibuja todo')
  const abre = s => { const b = atob(s), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o }
  const pon = b => { for (let i = 0; i < L.length; i++) L[i].layers.mask = !b || b[i >> 3] & 1 << (i & 7) ? 1 : 0; oculta = !!b }; let ahora = null
  // al rehacer las sombras hace falta todo: lo que no se ve tambien da sombra
  const S = R.shadowMap, original = S.render; S.render = function (...a) { if (oculta && S.enabled && (S.autoUpdate || S.needsUpdate)) { const b = ahora; pon(null); original.apply(S, a); pon(b) } else original.apply(S, a) }
  return {
    get vale() { return vale }, get tapadas() { return oculta ? L.filter(o => !o.layers.mask).length : 0 },
    todo() { if (antes !== '') { antes = ''; ahora = null; pon(null) } },
    // cam: la camara; suelo: altura de la calle ahi; K y P: el circuito
    paso(cam, suelo, id, K, P) { const D = V.C[id]; if (!vale || !D) return; const { x, y, z } = cam.position, n = P.length; let me = 1e9, k = ult; const mira = j => { j = (j % n + n) % n; const d = Math.hypot(P[j][0] - x, P[j][1] - z); if (d < me) { me = d; k = j } }; for (let j = -6; j <= 6; j++) mira(ult + j); if (me > 3.5) for (let j = 0; j < n; j++) mira(j); ult = k; if (me > 5.5 || y - suelo > 2.9) return this.todo()
      const s = Math.min(D.length - 1, Math.floor(K.S[k] / V.largo)), c = id + s; if (c === antes) return; antes = c; let b = hechos.get(c); if (!b) { b = new Uint8Array(Math.ceil(L.length / 8)); for (let j = -2; j <= 2; j++) { const q = abre(D[((s + j) % D.length + D.length) % D.length]); for (let i = 0; i < b.length; i++) b[i] |= q[i] } hechos.set(c, b) } ahora = b; pon(b) },
    cierra() { this.todo(); S.render = original }
  }
}
// Si el aparato no llega, se dibuja con menos puntos; si va sobrado, vuelve a subir. Mira el tiempo entre imagenes, no el del programa
export function ritmo(R, base = R.getPixelRatio()) {
  const N = [1, .85, .72, .6].map(k => Math.max(Math.min(base, .8), base * k)).filter((v, i, L) => !i || v < L[i - 1] - .02); let i = 0, L = [], bien = 0, techo = 0, antes = null, fijo = false, prueba = 0
  const pon = n => { i = n; bien = 0; L = []; R.setPixelRatio(N[i]) }
  return { get nivel() { return i }, get puntos() { return N[i] },
    paso(ms) { if (ms > 250 || ms <= 0) { L.length = 0; return } L.push(ms); if (L.length < 45 || fijo) { if (fijo) L.length = 0; return }
      const m = L.sort((a, b) => a - b)[27]; L = []
      if (antes !== null) { const a = antes; antes = null; if (m > a * .93) { if (++prueba > 1) { fijo = true; pon(0); return } } else prueba = 0 }          /* bajar no ha servido: el limite es otro (ahorro de bateria, pantalla a 30) */
      if (m > 21.5 && i < N.length - 1) { if (bien < 0) techo = i + 1; antes = m; pon(i + 1) } else if (m < 17.6 && i > techo) { if (++bien > 9) { pon(i - 1); bien = -6 } } else if (m >= 17.6) bien = Math.min(bien, 0) },
    cierra() { if (i) R.setPixelRatio(base) } }
}
