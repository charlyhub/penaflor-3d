// Donde aparcan los coches y los remolques de «Pillar en bici», y como se choca con ellos. Los sitios se sacaron probando donde cabe un coche y aun queda paso para una bici: no salen de ninguna fuente
import * as T from 'three'
import { MODELOS, piezasDe } from './aparcados.js'
import { estuche } from './piezas.js'
import HUECOS from './huecos.json'
export const NIVELES = [{ nombre: 'Fácil', que: 'el pueblo limpio', n: 0 }, { nombre: 'Medio', que: 'algún coche aparcado', n: 14 }, { nombre: 'Alto', que: 'muchos coches aparcados', n: 40 }]
export const LARGO = 3.9, ANCHO = 1.66
const lim = (v, a, b) => v < a ? a : v > b ? b : v, SUERTES = MODELOS.flatMap((D, i) => Array(D.peso).fill(i))
// la misma semilla da los mismos coches en los dos aparatos: [x, z, rumbo, modelo, color]
export function reparte(nivel, semilla) { let s = (semilla * 48271 + 11) % 2147483647 || 1; const az = () => (s = s * 16807 % 2147483647) / 2147483647, L = [...HUECOS]; az(); for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(az() * (i + 1)); [L[i], L[j]] = [L[j], L[i]] } return L.slice(0, NIVELES[nivel - 1]?.n ?? 0).map(([x, z, g]) => [x, z, az() < .5 ? g : g + Math.PI, SUERTES[Math.floor(az() * SUERTES.length)], Math.floor(az() * 24)]) }
// el mapa de siempre, mas los coches: solo lo ve quien juega a pillar
const puestos = new WeakMap()
export function conCoches(base) {
  if (puestos.has(base)) return puestos.get(base)
  const m = Object.create(base); puestos.set(base, m); m.coches = []
  const saca = (p, r) => { let toca = false; for (const [x, z, g, t] of m.coches) { const dx = p.x - x, dz = p.z - z; if (dx * dx + dz * dz > (2.4 + r) ** 2) continue; const s = Math.sin(g), c = Math.cos(g), a = dx * c - dz * s, b = dx * s + dz * c, A = (MODELOS[t]?.an ?? ANCHO) / 2, B = (MODELOS[t]?.la ?? LARGO) / 2, q = .3, na = lim(a, q - A, A - q), nb = lim(b, q - B, B - q); let ea = a - na, eb = b - nb, d = Math.hypot(ea, eb), R = r + q; if (d >= R) continue; if (d < 1e-6) { if (A - Math.abs(a) < B - Math.abs(b)) { ea = a < 0 ? -1 : 1; eb = 0 } else { ea = 0; eb = b < 0 ? -1 : 1 } d = 0 } else { ea /= d; eb /= d } const k = R - d; p.x += (ea * c + eb * s) * k; p.z += (-ea * s + eb * c) * k; toca = true } return toca }
  m.saca = saca; m.empuja = (p, r) => { const X = p.x, Z = p.z; base.empuja(p, r); if (m.coches.length && saca(p, r)) base.empuja(p, r); return Math.hypot(p.x - X, p.z - Z) }
  m.libre = (x, z, dx, dz, max, r, bajo) => { const l = base.libre(x, z, dx, dz, max, r, bajo); if (!m.coches.length) return l; const p = {}; for (let d = .15; d <= l; d += .15) { p.x = x + dx * d; p.z = z + dz * d; if (saca(p, r)) return d - .15 } return l }
  return m
}
// ---- dibujarlos: de cerca con todo; a partir de LEJOS, una version sencilla. Cada modelo es una sola pieza repetida ----
const LEJOS = 34
export function hazCoches(grupo, m) {
  const E = estuche(), c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); for (let i = 0; i < 12; i++) { x.fillStyle = '#0000001c'; x.beginPath(); x.roundRect(i * 1.7, i * 1.7, 64 - i * 3.4, 64 - i * 3.4, 14); x.fill() } const som = new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), pl = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), G = MODELOS.map(() => [])
  let hechos = [], F = [], t = 0; const O = new T.Object3D(); O.rotation.order = 'YXZ'
  const quita = () => { for (const q of hechos) { grupo.remove(q); q.dispose() } hechos = []; F = []; m.coches = [] }
  // cuales van de cerca y cuales de lejos, segun donde este quien mira
  const reparteLejos = (X, Z) => { for (const f of F) { const I = f.I.filter(q => Math.hypot(q.x - X, q.z - Z) < LEJOS === f.cerca); for (const malla of f.L) { I.forEach((q, k) => { malla.setMatrixAt(k, q.M); if (malla.instanceColor) malla.setColorAt(k, q.col) }); malla.count = I.length; malla.visible = I.length > 0; malla.instanceMatrix.needsUpdate = true; if (malla.instanceColor) malla.instanceColor.needsUpdate = true } } }
  return { quita, get n() { return m.coches.length },
    pon(nivel, semilla) { quita(); const L = m.coches = reparte(nivel, semilla); if (!L.length) return; const I = L.map(([x, z, g, t, c]) => { const s = Math.sin(g), k = Math.cos(g), h = (l, d) => m.suelo(x + k * l + s * d, z - s * l + k * d), a = h(-.7, -1.2), b = h(.7, -1.2), e = h(-.7, 1.2), f = h(.7, 1.2), D = MODELOS[t]; O.position.set(x, (a + b + e + f) / 4, z); O.rotation.set(Math.atan2((a + b - e - f) / 2, 2.4), g, Math.atan2((b + f - a - e) / 2, 1.4)); O.scale.setScalar(1); O.updateMatrix(); const M = O.matrix.clone(); O.scale.set(D.an + .45, 1, D.la + .45); O.updateMatrix(); return { x, z, t, M, S: O.matrix.clone(), col: new T.Color(D.colores[c % D.colores.length]) } })
      const malla = (geo, mat, n, sombra) => { const q = new T.InstancedMesh(geo, mat, n); q.castShadow = q.receiveShadow = sombra; q.frustumCulled = false; grupo.add(q); hechos.push(q); return q }
      MODELOS.forEach((_, t) => { const J = I.filter(q => q.t === t); if (J.length) for (const cerca of [true, false]) { const P = G[t][+cerca] ??= piezasDe(t, cerca); F.push({ I: J, cerca, L: Object.entries(P).map(([k, g]) => { const q = malla(g, E.de(k), J.length, true); if (k === 'br') J.forEach((o, i) => q.setColorAt(i, o.col)); return q }) }) } })
      const so = malla(pl, som, I.length, false); I.forEach((q, i) => so.setMatrixAt(i, q.S)); so.position.y = .015; so.renderOrder = 1; t = 0; reparteLejos(1e6, 0) },
    mira(X, Z, dt) { if (F.length && (t -= dt) <= 0) { t = .35; reparteLejos(X, Z) } },
    cierra() { quita(); for (const g of G) for (const P of g) if (P) Object.values(P).forEach(q => q.dispose()); E.quita(); som.map.dispose(); som.dispose(); pl.dispose() } }
}
