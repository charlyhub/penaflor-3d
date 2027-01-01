// Los coches aparcados de «Pillar en bici». Disenos propios y sencillos, sin marca ni matricula. Los sitios se sacaron probando donde cabe un coche y aun queda paso para una bici: no salen de ninguna fuente
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import HUECOS from './huecos.json'
export const NIVELES = [{ nombre: 'Fácil', que: 'el pueblo limpio', n: 0 }, { nombre: 'Medio', que: 'algún coche aparcado', n: 14 }, { nombre: 'Alto', que: 'muchos coches aparcados', n: 40 }]
export const LARGO = 3.9, ANCHO = 1.66
const lim = (v, a, b) => v < a ? a : v > b ? b : v, COLORES = ['#d9d9d4', '#8f979c', '#a33a30', '#33517a', '#4b5b49', '#2f3236', '#c9b98f', '#6d8ea3']
// la misma semilla da los mismos coches en los dos aparatos: [x, z, rumbo, modelo, color]
export function reparte(nivel, semilla) { let s = (semilla * 48271 + 11) % 2147483647 || 1; const az = () => (s = s * 16807 % 2147483647) / 2147483647, L = [...HUECOS]; az(); for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(az() * (i + 1)); [L[i], L[j]] = [L[j], L[i]] } return L.slice(0, NIVELES[nivel - 1]?.n ?? 0).map(([x, z, g]) => [x, z, az() < .5 ? g : g + Math.PI, Math.floor(az() * 3), Math.floor(az() * COLORES.length)]) }
// el mapa de siempre, mas los coches: solo lo ve quien juega a pillar
const puestos = new WeakMap()
export function conCoches(base) {
  if (puestos.has(base)) return puestos.get(base)
  const m = Object.create(base); puestos.set(base, m); m.coches = []
  const saca = (p, r) => { let toca = false; for (const [x, z, g] of m.coches) { const dx = p.x - x, dz = p.z - z; if (dx * dx + dz * dz > (2.4 + r) ** 2) continue; const s = Math.sin(g), c = Math.cos(g), a = dx * c - dz * s, b = dx * s + dz * c, A = ANCHO / 2, B = LARGO / 2, q = .3, na = lim(a, q - A, A - q), nb = lim(b, q - B, B - q); let ea = a - na, eb = b - nb, d = Math.hypot(ea, eb), R = r + q; if (d >= R) continue; if (d < 1e-6) { if (A - Math.abs(a) < B - Math.abs(b)) { ea = a < 0 ? -1 : 1; eb = 0 } else { ea = 0; eb = b < 0 ? -1 : 1 } d = 0 } else { ea /= d; eb /= d } const k = R - d; p.x += (ea * c + eb * s) * k; p.z += (-ea * s + eb * c) * k; toca = true } return toca }
  m.saca = saca; m.empuja = (p, r) => { const X = p.x, Z = p.z; base.empuja(p, r); if (m.coches.length && saca(p, r)) base.empuja(p, r); return Math.hypot(p.x - X, p.z - Z) }
  m.libre = (x, z, dx, dz, max, r, bajo) => { const l = base.libre(x, z, dx, dz, max, r, bajo); if (!m.coches.length) return l; const p = {}; for (let d = .15; d <= l; d += .15) { p.x = x + dx * d; p.z = z + dz * d; if (saca(p, r)) return d - .15 } return l }
  return m
}
// ---- los tres modelos: turismo pequeno, furgoneta y todoterreno. El morro hacia -z y el suelo en 0 ----
const MODELOS = [
  { r: .29, eje: 1.2, alto: .84, baja: [[-1.95, .3], [-1.93, .62], [-1.8, .74], [-.95, .86], [1.75, .88], [1.93, .78], [1.95, .3]], casa: [[-1, .84], [-.35, 1.4], [1.15, 1.42], [1.72, .86]], techo: [-.35, 1.15, 1.42], pilar: [.28] },
  { r: .3, eje: 1.22, alto: .95, baja: [[-1.95, .3], [-1.93, .7], [-1.75, .88], [-1.25, 1], [-.1, 1.02], [-.1, 1.78], [1.9, 1.78], [1.95, 1.7], [1.95, .3]], casa: [[-1.27, .98], [-.72, 1.72], [-.08, 1.77], [-.08, .98]], techo: [-.72, -.08, 1.77], pilar: [] },
  { r: .35, eje: 1.2, alto: 1.02, baja: [[-1.9, .42], [-1.9, .9], [-1.78, 1], [-.75, 1.05], [1.9, 1.05], [1.93, .95], [1.93, .42]], casa: [[-.8, 1.02], [-.48, 1.66], [1.8, 1.68], [1.88, 1.02]], techo: [-.48, 1.8, 1.68], pilar: [.2, 1.05] }
]
function geometrias(D) {
  const G = { chapa: [], luna: [], negro: [], claro: [], rojo: [] }, pon = (k, e, x = 0, y = 0, z = 0) => { e.translate(x, y, z); e = e.index ? e.toNonIndexed() : e; e.deleteAttribute('uv'); G[k].push(e) }, caja = (k, a, b, c, x, y, z) => pon(k, new T.BoxGeometry(a, b, c), x, y, z)
  const perfil = (k, P, an, bis) => { const s = new T.Shape(P.map(([z, y]) => new T.Vector2(-z, y))), e = new T.ExtrudeGeometry(s, { depth: an - bis * 2, bevelEnabled: true, bevelSize: bis, bevelThickness: bis, bevelSegments: 2 }); e.translate(0, 0, -an / 2 + bis); e.rotateY(Math.PI / 2); pon(k, e) }
  const W = ANCHO - .04; perfil('chapa', D.baja, W, .045); perfil('luna', D.casa, W - .16, .03)
  // techo y montantes encima de las lunas
  const [a, b, h] = D.techo; caja('chapa', W - .2, .05, b - a + .06, 0, h + .02, (a + b) / 2); for (const s of [-1, 1]) { for (const z of D.pilar) caja('chapa', .03, h - D.alto, .07, s * (W / 2 - .085), (h + D.alto) / 2, z)
    const une = (p, q) => { const e = new T.BoxGeometry(.035, Math.hypot(q[0] - p[0], q[1] - p[1]), .06); e.rotateX(Math.atan2(q[0] - p[0], q[1] - p[1])); pon('chapa', e, s * (W / 2 - .085), (p[1] + q[1]) / 2, (p[0] + q[0]) / 2) }; une(D.casa[0], D.casa[1]); une(D.casa[3], D.casa[2])
    for (const z of [-D.eje, D.eje]) { const e = new T.CylinderGeometry(D.r, D.r, .19, 20); e.rotateZ(Math.PI / 2); pon('negro', e, s * (W / 2 - .07), D.r, z); const q = new T.CylinderGeometry(D.r * .58, D.r * .58, .02, 14); q.rotateZ(Math.PI / 2); pon('claro', q, s * (W / 2 + .028), D.r, z); const o = new T.CylinderGeometry(D.r + .05, D.r + .05, .012, 20); o.rotateZ(Math.PI / 2); pon('negro', o, s * (W / 2 + .002), D.r, z) }
    const y = D.alto - .22; caja('claro', .3, .13, .03, s * .56, y, D.baja[1][0] - .05); caja('rojo', .16, .2, .03, s * .66, y, 1.985); caja('negro', .012, .014, 1.9, s * (W / 2 + .002), D.alto - .14, .1); caja('negro', .012, D.alto - .42, .014, s * (W / 2 + .002), (D.alto + .3) / 2, -.55); caja('negro', .012, D.alto - .42, .014, s * (W / 2 + .002), (D.alto + .3) / 2, .5); caja('negro', .02, .03, .15, s * (W / 2 + .008), D.alto - .2, .3); caja('negro', .17, .12, .09, s * (W / 2 + .045), D.alto + .1, -.72) }
  for (const z of [D.baja[0][0] - .03, 1.97]) caja('negro', W - .06, .17, .09, 0, .43, z); caja('negro', .7, .1, .03, 0, D.alto - .22, D.baja[1][0] - .045)
  return Object.fromEntries(Object.entries(G).map(([k, L]) => [k, mergeGeometries(L)]))
}
export function hazCoches(grupo, m) {
  const MAT = { chapa: new T.MeshStandardMaterial({ roughness: .38, metalness: .15 }), luna: new T.MeshStandardMaterial({ color: '#1d2830', roughness: .12, metalness: .3 }), negro: new T.MeshStandardMaterial({ color: '#1a1a1b', roughness: .85 }), claro: new T.MeshStandardMaterial({ color: '#cfd3d4', roughness: .35, metalness: .3 }), rojo: new T.MeshStandardMaterial({ color: '#a3201b', roughness: .35 }) }
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); for (let i = 0; i < 12; i++) { x.fillStyle = '#0000001c'; x.beginPath(); x.roundRect(i * 1.7, i * 1.7, 64 - i * 3.4, 64 - i * 3.4, 14); x.fill() } const som = new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), pl = new T.PlaneGeometry(ANCHO + .5, LARGO + .5).rotateX(-Math.PI / 2)
  let G = null, hechos = []; const O = new T.Object3D(), col = new T.Color(); O.rotation.order = 'YXZ'
  const quita = () => { for (const q of hechos) { grupo.remove(q); q.dispose() } hechos = []; m.coches = [] }
  return { quita, get n() { return m.coches.length },
    pon(nivel, semilla) { quita(); const L = m.coches = reparte(nivel, semilla); if (!L.length) return; G ??= MODELOS.map(geometrias); const P = L.map(([x, z, g]) => { const s = Math.sin(g), c = Math.cos(g), h = (l, d) => m.suelo(x + c * l + s * d, z - s * l + c * d), a = h(-.7, -1.2), b = h(.7, -1.2), e = h(-.7, 1.2), f = h(.7, 1.2); O.position.set(x, (a + b + e + f) / 4, z); O.rotation.set(Math.atan2((a + b - e - f) / 2, 2.4), g, Math.atan2((b + f - a - e) / 2, 1.4)); O.updateMatrix(); return O.matrix.clone() })
      const malla = (geo, mat, I, sombra) => { const q = new T.InstancedMesh(geo, mat, I.length); I.forEach((i, k) => { q.setMatrixAt(k, P[i]); if (mat === MAT.chapa) q.setColorAt(k, col.set(COLORES[L[i][4]])) }); q.castShadow = sombra; q.receiveShadow = sombra; q.frustumCulled = false; grupo.add(q); hechos.push(q); return q }
      MODELOS.forEach((_, t) => { const I = L.map((q, i) => i).filter(i => L[i][3] === t); if (I.length) for (const k of Object.keys(MAT)) malla(G[t][k], MAT[k], I, true) }); const so = malla(pl, som, L.map((_, i) => i), false); so.position.y = .015; so.renderOrder = 1 },
    cierra() { quita(); for (const g of G || []) Object.values(g).forEach(q => q.dispose()); Object.values(MAT).forEach(q => q.dispose()); som.map.dispose(); som.dispose(); pl.dispose() } }
}
