// Lo que el mapa presta al juego, en metros de three.js: x este, y arriba, z sur
import { hazSuelo } from './suelo.js'
export function prestado(M, caja) {
  const S = hazSuelo(M.MU, M.H, caja), extra = [], ramp = []
  const altoRampa = (x, z, real) => { let y = -1e9; for (const r of ramp) { const dx = x - r.x, dz = z - r.z, u = dx * r.fx + dz * r.fz, l = -dx * r.fz + dz * r.fx; if (u >= 0 && u <= r.largo && Math.abs(l) <= r.ancho / 2) y = Math.max(y, r.y + r.alto * u / r.largo) } return y }
  const suma = (s, x, z) => ramp.length ? Math.max(s, altoRampa(x, z)) : s
  const muros = (x, y, f) => { for (const s of M.cercaDe(x, y)) f(s); for (const s of extra) f(s) }
  const m = {
    suelo: (x, z) => suma(S.real(x, z), x, z), suave: (x, z) => suma(S.suave(x, z), x, z), tierra: S.tierra, ramp,
    dentro: (x, z) => M.dentro(x, -z),
    detras: (h, x, z, aqui) => h > aqui + .025 && !M.dentro(x, -z),      // terreno de detras de una pared: no es suelo para el coche
    // saca un punto de dentro de las paredes; devuelve cuanto lo ha movido
    empuja(p, r) {
      const X = p.x, Z = p.z; for (let v = 0; v < 3; v++) { let toca = false
        muros(p.x, -p.z, s => { const y = -p.z, t = Math.max(0, Math.min(1, ((p.x - s[0]) * s[2] + (y - s[1]) * s[3]) / s[4])), ex = p.x - s[0] - s[2] * t, ey = y - s[1] - s[3] * t, d = Math.hypot(ex, ey); if (d < r && d > 1e-6 && !(s[5] && p.y > s[5](t))) { p.x += ex / d * (r - d); p.z -= ey / d * (r - d); toca = true } })
        for (const [a, b, q] of M.postes) { const ex = p.x - a, ez = p.z + b, d = Math.hypot(ex, ez); if (d < q + r && d > 1e-6) { p.x += ex / d * (q + r - d); p.z += ez / d * (q + r - d); toca = true } }
        if (!toca) break }
      return Math.hypot(p.x - X, p.z - Z)
    },
    // hasta donde se llega en linea recta sin tocar pared
    libre(x, z, dx, dz, max, r) { const p = { x, y: 1e3, z }; for (let d = .15; d <= max; d += .15) { p.x = x + dx * d; p.z = z + dz * d; if (m.empuja(p, r) > 1e-4) return d - .15 } return max },
    pon(r) { const y = Math.min(S.real(r.x - r.fz * r.ancho / 2, r.z + r.fx * r.ancho / 2), S.real(r.x + r.fz * r.ancho / 2, r.z - r.fx * r.ancho / 2), S.real(r.x, r.z)) + .012; r = { ...r, y }; ramp.push(r)
      const q = (u, l) => [r.x + r.fx * u - r.fz * l, -(r.z + r.fz * u + r.fx * l)], w = r.ancho / 2, une = (a, b, alto) => extra.push([a[0], a[1], b[0] - a[0], b[1] - a[1], (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, alto]); for (const l of [-w, w]) une(q(.25, l), q(r.largo, l), t => r.y + r.alto * (.25 + (r.largo - .25) * t) / r.largo + .045); une(q(r.largo, -w), q(r.largo, w), () => r.y + r.alto - .02); return r },
    quita() { ramp.length = extra.length = 0 },
    agarre: () => M.activo('nevado') ? .55 : M.activo('mojado') ? .78 : 1
  }
  return m
}
