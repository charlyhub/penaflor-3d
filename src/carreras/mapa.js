// Lo que el mapa presta al juego, en metros de three.js: x este, y arriba, z sur
import { hazSuelo } from './suelo.js'
import { hazSolido } from './solido.js'
import { aparte, hazCosas } from './cosas.js'
let pueblo = null
export const puebloEntero = M => pueblo ??= prestado(M, null)      // uno solo para el tractor y las bicis
export function prestado(M, pista, pretiles = []) {
  // sin pista: el pueblo entero, para el tractor a tamano real
  const fuera = aparte(M.MU, !pista), xs = pista?.map(p => p[0]), zs = pista?.map(p => p[1]), S = !pista ? hazSuelo(M.MU, M.H, [-150, 250, -160, 220], null, .25, fuera) : hazSuelo(M.MU, M.H, [Math.min(...xs) - 14, Math.max(...xs) + 14, Math.min(...zs) - 14, Math.max(...zs) + 14], pista, .2, fuera), extra = [], ramp = [], movil = [], caja = pista ? [Math.min(...xs) - 10, Math.max(...xs) + 10, Math.min(...zs) - 10, Math.max(...zs) + 10] : [-150, 250, -160, 220], MAC = pista ? hazSolido(M.MU, S.real, caja, pista, .05, .07, .31, fuera) : hazSolido(M.MU, S.real, caja, null, .1, .36, 2.2, fuera)
  const cerca = (x, y) => m.cerca ? m.cerca(x, y) : m.base(x, y)      // con paredes rotas, las que quedan
  const porEncima = p => (p.y < 1e2 || m.vuela) && pretiles.some(q => p.y > q.y - .25 && Math.hypot(p.x - q.x, p.z - q.z) < q.r)       // el salto: por encima del pretil no hay pared
  const altoRampa = (x, z, real) => { let y = -1e9; for (const r of ramp) { const dx = x - r.x, dz = z - r.z, u = dx * r.fx + dz * r.fz, l = -dx * r.fz + dz * r.fx; if (u >= 0 && u <= r.largo && Math.abs(l) <= r.ancho / 2) y = Math.max(y, r.y + r.alto * u / r.largo) } return y }
  const suma = (s, x, z) => ramp.length ? Math.max(s, altoRampa(x, z)) : s
  const muros = (x, y, f, r = 0) => { if (r > .55) { const v = new Set(), e = r - .5; for (const a of [-e, e]) for (const b of [-e, e]) for (const s of cerca(x + a, y + b)) v.add(s); v.forEach(f) } else for (const s of cerca(x, y)) f(s); for (const s of extra) f(s); for (const s of movil) f(s) }
  // un escalon mas alto que la panza del coche para como una pared; si va por el aire y llega por encima, no
  const RAYOS = Array.from({ length: 16 }, (_, i) => [Math.cos(i * Math.PI / 8), Math.sin(i * Math.PI / 8)]), bordillo = (p, r) => {
    const g0 = S.real(p.x, p.z), y0 = p.y - g0 < .22 ? m.sube > .065 ? g0 + m.sube : Math.min(p.y - .04, g0 + .065) : p.y - .04; let mx = 0, bx = 0, bz = 0; for (const [a, b] of RAYOS) { if (S.real(p.x + a * r, p.z + b * r) < y0) continue; let ant = S.real(p.x, p.z); for (let d = .04; d < r + .039; d += .04) { const e = Math.min(d, r), h = S.real(p.x + a * e, p.z + b * e); if (h > y0 && h - ant > .05) { let a0 = Math.max(0, e - .04), b0 = e; for (let k = 0; k < 3; k++) { const c = (a0 + b0) / 2; S.real(p.x + a * c, p.z + b * c) > y0 ? b0 = c : a0 = c } const q = r - a0; if (q > mx) { mx = q; bx = a; bz = b } break } ant = h } }
    if (mx < .003) return false; p.x -= bx * mx; p.z -= bz * mx; return true }
  const m = {
    vuela: false, sube: 0, MAC, pasa: false, sinCosas: false, cosas: null, base: (x, y) => m.cosas?.cerca?.(x, y) ?? M.cercaDe(x, y),      // sube: hasta que altura de bordillo puede trepar ahora mismo quien pregunta
    pretiles, suelo: (x, z) => suma(S.real(x, z), x, z), suave: (x, z) => suma(S.suave(x, z), x, z), tierra: S.tierra, ramp,
    dentro: (x, z, y = 1e3) => M.dentro(x, -z) || m.abierto && x > caja[0] + 2 && x < caja[1] - 2 && z > caja[2] + 2 && z < caja[3] - 2 || m.cosas?.hueco(x, z) || porEncima({ x, y, z }),
    detras: (h, x, z, aqui) => h > aqui + .025 && !M.dentro(x, -z),      // terreno de detras de una pared: no es suelo para el coche
    // saca un punto de dentro de las paredes; devuelve cuanto lo ha movido
    empuja(p, r) {
      const X = p.x, Z = p.z, alto = porEncima(p); for (let v = 0; v < 3; v++) { let toca = false
        muros(p.x, -p.z, s => { if (alto && s.length < 6) return; const y = -p.z, t = Math.max(0, Math.min(1, ((p.x - s[0]) * s[2] + (y - s[1]) * s[3]) / s[4])), ex = p.x - s[0] - s[2] * t, ey = y - s[1] - s[3] * t, d = Math.hypot(ex, ey); if (d < r && d > 1e-6 && !(s[5] && p.y > s[5](t))) { p.x += ex / d * (r - d); p.z -= ey / d * (r - d); toca = true } }, r)
        for (const [a, b, q] of M.postes) { const ex = p.x - a, ez = p.z + b, d = Math.hypot(ex, ez); if (d < q + r && d > 1e-6) { p.x += ex / d * (q + r - d); p.z += ez / d * (q + r - d); toca = true } }
        if (p.y < 1e2 && !alto && (r > .3 || p.y - S.real(p.x, p.z) < .34)) { const e = MAC.saca(p.x, p.z, r); if (e) { p.x += e[0]; p.z += e[1]; toca = true } }
        if (m.cosas && !m.sinCosas) { const e = m.cosas.saca(p, r); if (e) { p.x += e[0]; p.z += e[1]; toca = true } }
        if (r < .3 && p.y < 1e2 && bordillo(p, r)) toca = true
        if (!toca) break }
      return Math.hypot(p.x - X, p.z - Z)
    },
    // paredes que puede haber delante, para los faros
    trozos(x, z, fx, fz, largo) { const v = new Set(); for (let d = 0; d <= largo + 1; d += 3) for (const l of [-.55, 0, .55]) for (const s of cerca(x + fx * d - fz * l * d, -(z + fz * d + fx * l * d))) v.add(s); for (const s of extra) v.add(s); for (const s of movil) v.add(s); return v },
    // hasta donde se llega en linea recta sin tocar pared
    libre(x, z, dx, dz, max, r, bajo) { const p = { x, y: 1e3, z }; for (let d = .15; d <= max; d += .15) { p.x = x + dx * d; p.z = z + dz * d; if (bajo) p.y = m.suave(x + dx * (d - .15), z + dz * (d - .15)) + .1; if (m.empuja(p, r) > 1e-4) { let a = d - .15, b = d; for (let k = 0; k < 4; k++) { const e = (a + b) / 2; p.x = x + dx * e; p.z = z + dz * e; m.empuja(p, r) > 1e-4 ? b = e : a = e } return a } } return max },
    impulso: (x, z) => ramp.find(r => { if (!r.cae && !r.lanza) return false; const dx = x - r.x, dz = z - r.z, u = dx * r.fx + dz * r.fz; return u > -.3 && u < r.largo && Math.abs(-dx * r.fz + dz * r.fx) < r.ancho / 2 }),      // la rampa del pretil lanza: nadie se queda corto
    pon(r) { const y = Math.min(S.real(r.x - r.fz * r.ancho / 2, r.z + r.fx * r.ancho / 2), S.real(r.x + r.fz * r.ancho / 2, r.z - r.fx * r.ancho / 2), S.real(r.x, r.z)) + .012; r.y0 = y; r = { ...r, y }; ramp.push(r)
      const q = (u, l) => [r.x + r.fx * u - r.fz * l, -(r.z + r.fz * u + r.fx * l)], w = r.ancho / 2, une = (a, b, alto) => extra.push([a[0], a[1], b[0] - a[0], b[1] - a[1], (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, alto]); for (const l of [-w, w]) une(q(.25, l), q(r.largo, l), t => r.y + r.alto * (.25 + (r.largo - .25) * t) / r.largo + .045); une(q(r.largo, -w), q(r.largo, w), () => r.y + r.alto - .02)
      if (r.cae) { const [a, b] = q(0, -w), d = m.libre(a, -b, r.fz, -r.fx, 5, .02), v = [q(-d * 1.2, -w - d), q(0, -w), q(r.largo + .25, -w)]; r.valla = v.map(e => [e[0], -e[1]]); une(v[0], v[1], () => r.y + .7); une(v[1], v[2], t => r.y + r.alto * t + .7) }      // valla que lleva hasta el salto
      return r },
    vallas(L) { movil.length = 0; movil.push(...L) },      // las de los cruces: cambian con la pasada
    quita() { ramp.length = extra.length = movil.length = 0 },
    agarre: () => M.activo('nevado') ? .55 : M.activo('mojado') ? .78 : 1
  }
  m.cosas = hazCosas({ M, m, grande: !pista, caja }); return m
}
