// Estrellas de turbo: pegadas a la pared de dentro de las curvas, en la orilla de las rectas y en el aire de los saltos. Vuelven a salir en cada vuelta
import * as T from 'three'
const G = 9.81, CERCA = .44
export function premios(m, C, K) {
  const { P, n, dir, S, L } = K, pt = [], lejos = (x, z, d) => pt.every(q => Math.hypot(q.x - x, q.z - z) > d), rampa = (x, z) => C.rampas.some(r => { const u = (x - r.x) * r.fx + (z - r.z) * r.fz, l = Math.abs(-(x - r.x) * r.fz + (z - r.z) * r.fx); return u > -5 && u < r.largo + 9 && l < 4 })
  const orilla = (i, s, min) => {                          // lo mas pegada que deja pasar el coche
    const [x, z] = P[i], [fx, fz] = dir[i], a = m.libre(x, z, -fz * s, fx * s, 2.4, .19, true), d = Math.min(a - .1, 1.9); if (d < .5 || rampa(x, z) || !lejos(x, z, min)) return false
    const X = x - fz * s * d, Z = z + fx * s * d, y = m.suelo(X, Z); if (Math.abs(y - m.suelo(x, z)) > .3) return false; pt.push({ x: X, y: y + .2, z: Z, aire: false }); return true }
  for (const r of C.rampas) { const an = Math.atan2(r.alto, r.largo), v = r.cae || r.lanza ? 7.6 : 6.4, d = r.cae || r.lanza ? 1.5 : 1.1, y = r.y0 + r.alto + .14 + d * Math.tan(an) - G * d * d / 2 / (v * Math.cos(an)) ** 2; pt.push({ x: r.x + r.fx * (r.largo + d), y, z: r.z + r.fz * (r.largo + d), aire: true }) }
  for (const g of K.giros) if (Math.abs(g.a) > .6) { const i = Math.round((g.i + g.fin) / 2) % n; orilla(i, g.s, 16) || orilla((i + 3) % n, g.s, 16) }
  let s = 1; for (let i = 8; i < n - 5; i += 6) { if (K.puertas.some(k => Math.abs(k - i) < 5)) continue; if (orilla(i, s, 27)) s = -s }
  const e = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? .075 : .165; e[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r) } e.closePath()
  const geo = new T.ExtrudeGeometry(e, { depth: .03, bevelEnabled: true, bevelSize: .012, bevelThickness: .014, bevelSegments: 2 }).translate(0, 0, -.015), g = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ color: '#ffc21a', emissive: '#ff9d00', emissiveIntensity: .45, roughness: .3 }), pt.length), o = new T.Object3D(); g.frustumCulled = false
  const vuelve = () => { for (const q of pt) q.ida = 0 }; vuelve()
  return {
    g, pt, vuelve, guarda: () => pt.map(q => q.ida), repon: v => pt.forEach((q, i) => { q.ida = v[i] }),
    coge(c) { let r = null; for (const q of pt) if (!q.ida && Math.hypot(q.x - c.p.x, q.z - c.p.z) < CERCA && Math.abs(q.y - c.p.y) < .5) { q.ida = 1e-3; r = q } return r },
    onda(t, dt) { pt.forEach((q, i) => { if (q.ida) q.ida += dt; const k = q.ida ? Math.max(0, 1 - q.ida * 5) : 1; o.position.set(q.x, q.y + Math.sin(t * 2.4 + i) * .025 + (1 - k) * .4, q.z); o.rotation.y = t * 2.6 + i; o.scale.setScalar(k ? k + (1 - k) * .3 : 0); o.updateMatrix(); g.setMatrixAt(i, o.matrix) }); g.instanceMatrix.needsUpdate = true }
  }
}
