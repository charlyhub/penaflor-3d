// Los robots de «Pillar en bici»: se saben el pueblo. Los mueve el aparato de quien lleva la sala. Y un servidor de mentira dentro de la pagina, para jugar solo sin necesitar ninguno
import { CICLISTAS } from './ciclistas.js'
import { Bici, bicide, BICIS, DT, separa, CHOQUE, GOLPE, quita, embiste } from './fisica.js'
import { empaqueta } from '../carreras/red.js'
import { ZONA } from './fisica.js'
import SITIOS from './sitios.json'
import PLANO from './plano.json'
const lim = (v, a, b) => v < a ? a : v > b ? b : v, giraA = a => ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI
// ---- el plano por dentro: casillas de 1 m por las que cabe una bici ----
// Medirlo entero lleva diez segundos, o casi un minuto en un movil: va medido en plano.json (herramientas/15_plano_robot.cjs) y aqui solo se repasa alrededor de los coches
const [X0, X1, Z0, Z1] = ZONA, NX = X1 - X0, NZ = Z1 - Z0, NT = NX * NZ
const V = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]], VA = V.map(v => v[0]), VC = V.map(v => v[1] * NX + v[0]), VD = V.map(v => v[2]), SALE = [0, 2, 4, 5], VUELVE = [1, , 3, , 7, 6]      // SALE: media vuelta de sentidos; la otra media es la misma al reves
const en = k => [X0 + k % NX + .5, Z0 + Math.floor(k / NX) + .5]
export function repasa(m, L, PA, K) {
  const t = { x: 0, y: 0, z: 0 }, cabe = (x, z, r) => { if (!m.dentro(x, z, 0)) return false; t.x = x; t.z = z; t.y = m.suelo(x, z) + .1; return m.empuja(t, r) < 1e-3 }
  for (const k of K) { const [x, z] = en(k); L[k] = cabe(x, z, .5) ? 1 : 0 }
  for (const k of K) { const i = k % NX, j = Math.floor(k / NX), [x, z] = en(k); for (let q = 0; q < 8; q++) { const a = VA[q], b = V[q][1], e = k + VC[q], r = SALE.includes(q) ? VUELVE[q] : SALE.find(w => VUELVE[w] === q); if (i + a < 0 || i + a >= NX || j + b < 0 || j + b >= NZ) continue; if (L[k] && L[e] && cabe(x + a * .5, z + b * .5, .34)) { PA[k] |= 1 << q; PA[e] |= 1 << r } else { PA[k] &= ~(1 << q); PA[e] &= ~(1 << r) } } }
}
// guardado: una letra por casilla (A, no se pasa; las demas, por cual de los cuatro SALE) y un numero detras si se repite
const abrePlano = s => { const L = new Uint8Array(NT), PA = new Uint8Array(NT); let k = 0; for (const [, c, n] of s.matchAll(/([A-Q])(\d*)/g)) for (let w = +n || 1; w--; k++) { const v = c.charCodeAt(0) - 65; if (!v) continue; L[k] = 1; SALE.forEach((q, b) => { if (v - 1 >> b & 1) { PA[k] |= 1 << q; PA[k + VC[q]] |= 1 << VUELVE[q] } }) } return { L, PA } }
let limpio = null
export function plano(m) {
  limpio ??= abrePlano(PLANO); const L = limpio.L.slice(), PA = limpio.PA.slice(), K = new Set(); for (const [x, z] of m.coches ?? []) for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) { const i = Math.floor(x - X0) + a, j = Math.floor(z - Z0) + b; if (i >= 0 && j >= 0 && i < NX && j < NZ && limpio.L[j * NX + i]) K.add(j * NX + i) }
  // los coches solo quitan sitio: lo que ya no se podia pasar sigue igual, y de lo demas basta mirar si toca un coche
  const t = { x: 0, z: 0 }, toca = (x, z, r) => { t.x = x; t.z = z; return m.saca(t, r) && Math.hypot(t.x - x, t.z - z) >= 1e-3 }; for (const k of K) { const [x, z] = en(k); if (toca(x, z, .5)) L[k] = 0; for (const q of SALE) if (PA[k] >> q & 1 && toca(x + VA[q] * .5, z + V[q][1] * .5, .34)) { PA[k] &= ~(1 << q); PA[k + VC[q]] &= ~(1 << VUELVE[q]) } }
  const H = limpio.H ??= (() => { const H = new Float32Array(NT); for (let k = 0; k < NT; k++) if (limpio.L[k]) H[k] = m.suelo(...en(k)); return H })()
  const de = (x, z) => { const i = Math.floor(x - X0), j = Math.floor(z - Z0); for (let r = 0; r < 6; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const u = i + a, v = j + b; if (u >= 0 && v >= 0 && u < NX && v < NZ && L[v * NX + u]) return v * NX + u } return -1 }
  // los vecinos de cada casilla y lo que cuesta llegar, ya echados: pegado a las paredes cuesta mas, y una bici no salta escalones
  const C = new Float32Array(NT).fill(1), VE = new Int32Array(NT * 8), CO = new Float32Array(NT * 8), NV = new Uint8Array(NT); for (let k = 0; k < NT; k++) { if (!L[k]) continue; const i = k % NX; if (i && i < NX - 1 && k >= NX && k < NT - NX) { let n = 0; for (let q = 0; q < 8; q++) if (!L[k + VC[q]]) n++; C[k] = 1 + n * .12 } }
  for (let k = 0; k < NT; k++) if (L[k]) for (let q = 0; q < 8; q++) { if (!(PA[k] >> q & 1)) continue; const e = k + VC[q], a = VA[q], b = VC[q] - a; if (!L[e] || a && b && !(L[k + a] && L[k + b]) || Math.abs(H[e] - H[k]) > .6) continue; const w = k * 8 + NV[k]++; VE[w] = e; CO[w] = VD[q] * C[e] }
  // distancia desde un sitio a todos los demas
  const B = Array.from({ length: 8 }, () => []), campo = (x, z) => { const D = new Float32Array(NT).fill(1e9), o = de(x, z); if (o < 0) return D; D[o] = 0; B[0].push(o); let hay = 1; for (let q = 0; hay; q++) { const Q = B[q & 7]; for (let w = 0; w < Q.length; w++) { const k = Q[w], d0 = D[k]; if (Math.floor(d0 * 2) !== q) continue; for (let v = k * 8, f = v + NV[k]; v < f; v++) { const e = VE[v], d = d0 + CO[v]; if (d < D[e] - 1e-4) { D[e] = d; B[Math.floor(d * 2) & 7].push(e); hay++ } } } hay -= Q.length; Q.length = 0 } return D }
  // fuera los rincones a los que no se llega
  for (const [x, z] of SITIOS.slice(0, 1)) { const D = campo(x, z); for (let k = 0; k < L.length; k++) if (D[k] > 1e8) L[k] = 0 }
  const libre = []; for (let k = 0; k < L.length; k++) if (L[k]) libre.push(k)
  // siguiente punto al que apuntar bajando por el campo: el mas lejano que se ve en linea recta
  const sigue = (D, x, z, max) => { let k = de(x, z), me = null; if (k < 0) return null; let giro = 0, ant = null; for (let n = 0; n < max; n++) { const i = k % NX; let b = k; for (let q = 0; q < 8; q++) { if (!(PA[k] >> q & 1)) continue; const [a, c] = V[q], u = i + a, e = k + c * NX + a; if (u < 0 || u >= NX || e < 0 || e >= L.length || !L[e]) continue; if (D[e] < D[b]) b = e } if (b === k) break; const p = en(b), dx = p[0] - x, dz = p[1] - z, d = Math.hypot(dx, dz); let bien = true; for (let s = 1; s < d; s += .5) { const a = Math.floor(x + dx * s / d - X0), c = Math.floor(z + dz * s / d - Z0); if (!L[c * NX + a]) { bien = false; break } } if (bien || !me) me = p; else { giro = ant ?? 0; break } ant = d; k = b } return me && { p: me, recta: Math.hypot(me[0] - x, me[1] - z) } }
  return { L, PA, nx: NX, nz: NZ, de, en, campo, sigue, libre, H } }
export const CORTA = [0, 1, 2]
// ---- robot. maña: de 0 a 1, lo que tarda en decidir y lo fino que va. sabe: si se sabe el pueblo (elige por donde despistar) o solo tira hacia delante. corta: cuantos segundos se adelanta a donde va el otro, para que varios no vayan en fila ----
export function robot(N, papel, { mana = .8, sabe = true, azar = Math.random, corta = 0 } = {}) {
  let D = null, meta = null, t = 0, espera = 0, atasco = 0, ux = 0, uz = 0, atras = 0, torpe = 0, ult = null, tu = 0, DU = null
  const guia = (M, b) => { if (!D) { Object.assign(M, { gas: 0, freno: 1, sprint: false, giro: 0 }); return } const o = N.sigue(D, b.x, b.z, torpe > 0 ? 3 : 26); torpe -= DT; if (!o) { meta = null; espera = 0; Object.assign(M, { gas: 1, freno: 0, sprint: false, giro: .5 }); return } const e = giraA(Math.atan2(-(o.p[0] - b.x), -(o.p[1] - b.z)) - b.g), ae = Math.abs(e); M.giro = lim(-e * 2.6, -1, 1); const v = b.v, tope = ae > 1.1 ? 2.5 : ae > .55 ? 4.5 : o.recta < 5 ? 5.2 + mana * .8 : 99; M.freno = v > tope + .8 ? 1 : 0; M.gas = v < tope ? 1 : 0; M.sprint = ae < .2 && o.recta > 9 && b.sprint > .05 && M.quiere
    atasco += DT; if (Math.hypot(b.x - ux, b.z - uz) > .8) { ux = b.x; uz = b.z; atasco = 0 } if (atasco > 1.3) { atras = .9; atasco = 0; torpe = 4 } if (atras > 0) { atras -= DT; atasco = 0; M.freno = 1; M.gas = 0; M.sprint = false; M.giro = -M.giro } }
  return (M, b, o) => { t += DT; espera -= DT
    // persigue de vista y de oido; si lo pierde, va al ultimo sitio y luego busca por donde ha podido llegar
    if (papel === 'persigue') { if (o) { ult = [o.x, o.z]; tu = t; DU = null } const sin = t - tu, d = o ? Math.hypot(o.x - b.x, o.z - b.z) : 99; M.quiere = d < 35 || b.sprint > .9
      if (o) { if (espera <= 0) { espera = .3 + (1 - mana) * .4; { const a = Math.min(corta, d / 12); D = N.campo(o.x - Math.sin(o.g || 0) * (o.v || 0) * a, o.z - Math.cos(o.g || 0) * (o.v || 0) * a) }; meta = null } } else if (ult && (!meta && (Math.hypot(ult[0] - b.x, ult[1] - b.z) < 6 || sin > 12) || meta && (Math.hypot(meta[0] - b.x, meta[1] - b.z) < 8 || espera <= 0))) { DU ??= N.campo(...ult); const mio = N.campo(b.x, b.z); let me = -1e9, k = -1; for (let i = 0; i < 80; i++) { const e = N.libre[Math.floor(azar() * N.libre.length)]; if (DU[e] > 1e8 || mio[e] > 1e8 || mio[e] < 25) continue; const [x, z] = N.en(e), ade = -(Math.sin(b.g) * (x - b.x) + Math.cos(b.g) * (z - b.z)) / (Math.hypot(x - b.x, z - b.z) + 1), p = -Math.abs(DU[e] - Math.min(140, sin * 6)) * .5 - mio[e] * .4 + ade * 14 + azar() * 25; if (p > me) { me = p; k = e } } if (k >= 0) { meta = N.en(k); D = N.campo(...meta); espera = 9 } }
      guia(M, b); if (o && d < 5) { const e = giraA(Math.atan2(-(o.x - b.x), -(o.z - b.z)) - b.g); M.giro = lim(-e * 3, -1, 1); if (Math.abs(e) < .8 && atras <= 0) { M.gas = 1; M.freno = 0; M.sprint = true } } return }
    const d = o ? Math.hypot(o.x - b.x, o.z - b.z) : 99; M.quiere = d < 22 || d > 300; const llega = meta && Math.hypot(meta[0] - b.x, meta[1] - b.z) < 7
    if (espera <= 0 && (!meta || llega || sabe)) { espera = sabe ? (d < 30 ? 1.6 : 3) + (1 - mana) : 2; const mio = N.campo(b.x, b.z), suyos = o && sabe ? (o.todos || [o]).map(q => N.campo(q.x, q.z)) : null, suyo = suyos && (e => { let a = 1e9; for (const F of suyos) if (F[e] < a) a = F[e]; return a }); let me = -1e9, k = -1; for (let i = 0; i < (sabe ? 70 : 12); i++) { const e = N.libre[Math.floor(azar() * N.libre.length)]; if (mio[e] > 1e8 || mio[e] < 25) continue; const [x, z] = N.en(e), ade = -(Math.sin(b.g) * (x - b.x) + Math.cos(b.g) * (z - b.z)) / (Math.hypot(x - b.x, z - b.z) + 1); const p = suyo ? Math.min(40, suyo(e) - mio[e]) * 1.5 + ade * 12 - Math.abs(mio[e] - 90) * .1 + azar() * 10 : ade * 30 + azar() * 10; if (p > me) { me = p; k = e } } if (k >= 0) { meta = N.en(k); D = N.campo(...meta) } }
    guia(M, b) } }
// hay linea de vista por las casillas libres
export const veo = (N, a, b, max = 90) => { const d = Math.hypot(b.x - a.x, b.z - a.z); if (d > max) return false; const [x0, , z0] = ZONA; for (let s = 1; s < d; s += .7) { const i = Math.floor(a.x + (b.x - a.x) * s / d - x0), j = Math.floor(a.z + (b.z - a.z) * s / d - z0); if (!N.L[j * N.nx + i]) return false } return true }
// ---- de donde sale cada uno: del mismo sitio, el que huye delante y los que persiguen en fila detras, hasta donde quepan ----
export const salida = (m, sitio, puesto) => { const [x, z, g] = SITIOS[sitio % SITIOS.length], a = Math.sin(g), b = Math.cos(g), d = puesto ? Math.min(1.3 + (puesto - 1) * 1.6, Math.max(1.3, m.libre(x, z, a, b, 6, .3) - .6)) : -1.3; return [x + a * d, z + b * d, g] }
// puesto de cada uno en la salida, y su color: 0 el que huye; 1, 2 y 3 los que persiguen
export const puestos = s => { let k = 1; return new Map(s.j.map(j => [j.n, j.n === s.huye ? 0 : k++])) }
// ---- los robots de una partida. donde(n): por donde va quien no es un robot de aqui; manda(bytes), pilla(n, v): lo que sale hacia la sala ----
let NP = null
export function cuadrilla({ m, sala, ahora, donde, manda, pilla }) {
  let L = new Map(), iv = 0, hecho = 0, env = 0, tq = 0, hechos = new Map()
  const empieza = s => s.salida + s.ventaja * 1000, quien = n => { const r = L.get(n); return r ? r.b : donde(n) }
  const para = () => { clearInterval(iv); iv = 0; for (const [n, r] of L) hechos.set(n, { ...r.D, media: r.D.metros / Math.max(1, r.D.t) }); L = new Map() }
  const prepara = () => { const s = sala(), ll = s.nivel > 1 ? s.nivel * 1e4 + s.sitio : 0; if (!NP || NP.ll !== ll) { NP = plano(m); NP.ll = ll } }
  // desde(n): si la partida ya iba (ha cambiado quien lleva la sala), por donde iba cada robot
  const sale = desde => { para(); prepara(); hechos = new Map(); const s = sala(), P = puestos(s), R = s.j.filter(j => j.robot), t = ahora(); let k = 0; hecho = Math.max(s.salida, desde ? t : 0); env = tq = 0
    for (const j of R) { const papel = j.n === s.huye ? 'huye' : 'persigue', b = new Bici(m, bicide(j.veh, papel, s.contra), ZONA), d = desde?.(j.n); b.pon(...(d ? [d.x, d.z, d.g] : salida(m, s.sitio, P.get(j.n)))); if (d) b.v = d.v; L.set(j.n, { n: j.n, papel, b, r: robot(NP, papel, { mana: .6, corta: papel === 'huye' ? 0 : CORTA[k++] }), M: {}, mira: Math.random() * .2, sabe: false, D: { metros: 0, punta: 0, t: 0, sprint: 0, golpes: 0, bordillos: 0, timbrazos: 0, vista: 0 } }) }
    if (L.size) iv = setInterval(late, 33) }
  const unPaso = (s, t) => { const em = empieza(s), P = []; for (const j of s.j) if (j.n !== s.huye) { const q = quien(j.n); if (q) P.push(q) } const H = quien(s.huye)
    for (const r of L.values()) { const { b, M, D } = r, caza = r.papel === 'persigue'; let o = H; if (!caza) { o = null; let me = 45; for (const q of P) { const d = Math.hypot(q.x - b.x, q.z - b.z); if (d < me) { me = d; o = q } } if (o) o = { x: o.x, z: o.z, todos: P } }
      if (caza && (r.mira -= DT) <= 0) { r.mira = .2; r.sabe = !!H && (t >= em && Math.hypot(H.x - b.x, H.z - b.z) < 30 || veo(NP, b, H)); if (t < em && r.sabe) r.r(M, b, H) }
      if (t < (caza ? em : s.salida)) continue
      r.r(M, b, !caza || r.sabe ? o : null); b.paso(M); D.metros += Math.abs(b.v) * DT; D.punta = Math.max(D.punta, b.v); D.t += DT; if (b.esprinta) D.sprint += DT; if (caza && r.sabe) D.vista += DT; for (const [q] of b.sucesos.splice(0)) if (q === 'golpe') D.golpes++; else if (q === 'bordillo') D.bordillos++
      // los que persiguen no se montan unos encima de otros: el robot se aparta
      if (caza) for (const q of P) { if (q === b) continue; const x = b.x - q.x, z = b.z - q.z, d = Math.hypot(x, z); if (d < 1.1) { const w = d > .01 ? DT * .9 / d : 0, lx = Math.cos(b.g), lz = -Math.sin(b.g), l = (x * lx + z * lz || .01) * w; b.x += lx * l; b.z += lz * l } } } }
  const late = () => { const s = sala(), t = ahora(); if (!s || s.fase !== 'carrera') { para(); return } const fin = empieza(s) + s.minutos * 60e3; hecho = Math.max(hecho, t - 1500); while (hecho < Math.min(t, fin)) { hecho += DT * 1000; unPaso(s, hecho) }
    if (t - env > 64) { env = t; const o = new Uint8Array(25 * L.size); let i = 0; for (const { n, b, M } of L.values()) { o[i] = n; o.set(new Uint8Array(empaqueta(t - s.salida, b, { x: 0, y: Math.sin(b.g / 2), z: 0, w: Math.cos(b.g / 2) }, b.manilla, Math.max(0, b.v), (b.esprinta ? 1 : 0) | (M.freno ? 2 : 0) | (b.pedalea ? 4 : 0), 0, 0)), i + 1); i += 25 } manda(o.buffer) }
    const H = quien(s.huye); if (H && t > empieza(s) && t < fin && t - tq > GOLPE.tregua * 1000) for (const { n, b, papel } of L.values()) if (papel === 'persigue' && Math.abs(b.y - (H.y ?? b.y)) < 1.2 && separa(b, H) < CHOQUE) { const v = embiste(b, H); tq = t; b.v *= GOLPE.rebota; b.sprint = Math.min(1, b.sprint + GOLPE.sprint); pilla(n, v); break } }
  return { prepara, sale, para, get viva() { return !!iv }, get L() { return L }, toca() { tq = ahora(); const r = L.get(sala().huye); if (r) r.b.v *= GOLPE.frena }, datos: n => hechos.get(n) } }
// ---- el servidor de mentira: misma forma que conecta() de red.js, y las mismas reglas que servidor/src/pillar.js ----
export function red(codigo, yo, avisa) {
  const ahora = () => performance.now(), suerte = L => L[Math.floor(Math.random() * L.length)], viste = () => { const L = [s.j[0].cic]; for (const j of s.j) if (j.robot) { j.veh = suerte(BICIS).id; j.cic = suerte(CICLISTAS.filter(c => !L.includes(c.id))).id; L.push(j.cic) } }
  const s = { t: 'sala', codigo, fase: 'sala', minutos: 3, ventaja: 5, nivel: 1, fuerza: 100, toques: 0, huye: 1, persigue: 2, contra: 1, sitio: 0, salida: 0, carrera: 0, fin: null, jefe: 1, yo: 1, j: [{ n: 1, nombre: yo().nombre || 'Jugador', veh: yo().veh, cic: yo().cic, con: true }] }; let sig = 2, tq = 0, viva = true, reloj = 0
  const cuantos = n => { while (s.j.length - 1 > n) { const q = s.j.pop(); if (s.huye === q.n) s.huye = 1 } while (s.j.length - 1 < n) { const k = s.j.length, L = s.j.map(j => j.cic); s.j.push({ n: sig++, nombre: k > 1 ? 'Robot ' + k : 'Robot', robot: true, con: true, veh: suerte(BICIS).id, cic: suerte(CICLISTAS.filter(c => !L.includes(c.id))).id, toques: 0 }) } }
  const di1 = () => { s.persigue = s.j.find(j => j.n !== s.huye).n; setTimeout(() => viva && avisa('sala', structuredClone(s)), 0) }, empieza = () => s.salida + s.ventaja * 1000, cambia = () => { s.huye = s.huye === 1 ? s.j[1].n : 1; viste() }
  const acaba = (gana, porque) => { clearTimeout(reloj); s.fase = 'final'; s.fin = { gana, porque, bando: gana === s.huye ? 'huye' : 'persigue', nombre: s.j.find(j => j.n === gana).nombre, ms: Math.max(0, Math.min(ahora() - empieza(), s.minutos * 60e3)) } }
  const di = o => { if (!viva) return false; if (o instanceof ArrayBuffer) return true
    if (o.t === 'yo') { s.j[0].veh = o.veh; s.j[0].cic = o.cic; for (const j of s.j) if (j.robot && j.cic === o.cic) j.cic = suerte(CICLISTAS.filter(c => !s.j.some(q => q.cic === c.id))).id } else if (o.t === 'reglas') { for (const k of ['minutos', 'ventaja', 'nivel', 'huye']) if (o[k]) s[k] = o[k]; if (o.robots) cuantos(o.robots) } else if (o.t === 'empieza' || o.t === 'revancha') { if (o.t === 'revancha') cambia(); for (const j of s.j) { j.datos = null; j.toques = 0 } s.contra = s.j.length - 1; s.fuerza = 100; s.toques = 0; tq = 0; s.carrera++; s.fase = 'cargando'; s.salida = 0; s.fin = null; s.sitio = Math.floor(Math.random() * 1000) }
    else if (o.t === 'cargado') { if (s.fase !== 'cargando') return true; s.fase = 'carrera'; s.salida = ahora() + 4500; clearTimeout(reloj); reloj = setTimeout(() => { if (viva && s.fase === 'carrera') { acaba(s.huye, 'tiempo'); di1() } }, 4500 + s.ventaja * 1000 + s.minutos * 60e3 + 60) }
    else if (o.t === 'pilla') { const n = o.n ?? 1, t = ahora(); if (s.fase !== 'carrera' || t - tq < 1000) return true; tq = t; s.toques++; s.j.find(j => j.n === n).toques++; s.fuerza = Math.max(0, s.fuerza - quita(o.v, s.j.find(j => j.n === s.huye).veh, s.contra)); if (!s.fuerza) acaba(n, 'pillado') }
    else if (o.t === 'datos') { const j = s.j.find(j => j.n === o.n); if (!j) return true; j.datos = o.datos } else if (o.t === 'otra') { s.fase = 'sala'; cambia() } else return true; di1(); return true }
  cuantos(1); di1(); return { di, ahora, medido: true, abierta: true, corta() { }, cierra() { viva = false; clearTimeout(reloj) } } }
