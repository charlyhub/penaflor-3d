// Solo para la pagina de ensayo y las pruebas (vite --mode ensayo): partidas enteras entre dos robots, para equilibrar. No va en la web publicada
import { Bici, BICI, CONTRA, DT, separa, CHOQUE, GOLPE, embiste } from './fisica.js'
import { robot, repasa, salida, CORTA } from './robot.js'
import { ZONA } from './fisica.js'
export * from './robot.js'
export { reparte } from './coches.js'
export { GOLPE }
// mide el plano entero del pueblo limpio, para plano.json
export function midePlano(m) { const [x0, x1, z0, z1] = ZONA, n = (x1 - x0) * (z1 - z0), L = new Uint8Array(n), PA = new Uint8Array(n); repasa(m, L, PA, Array.from({ length: n }, (_, k) => k)); let s = '', u = '', c = 0; const echa = () => { if (c) s += u + (c > 1 ? c : '') }; for (let k = 0; k < n; k++) { const l = L[k] ? String.fromCharCode(66 + [0, 2, 4, 5].reduce((v, q, b) => v | (PA[k] >> q & 1) << b, 0)) : 'A'; if (l === u) c++; else { echa(); u = l; c = 1 } } echa(); return s }
// una partida entera sin dibujar, para equilibrar. pe: la bici de cada uno de los que persiguen. Devuelve { pillado, t }
export function simula(m, N, { pe, hu, ventaja = 10, minutos = 3, sitio, corta = CORTA, sabeHu = true, mana = .8, seVe, azar = Math.random, oido = 30, contra, G = GOLPE }) {
  pe = [pe].flat(); const [plus, parte] = contra || CONTRA[pe.length], B = new Bici(m, BICI(hu), ZONA), rb = robot(N, 'huye', { mana, sabe: sabeHu, azar }), mb = {}; B.pon(...salida(m, sitio, 0))
  const P = pe.map((id, i) => { const A = new Bici(m, BICI(id), ZONA); A.T = { ...A.T, tope: A.T.tope * plus }; A.pon(...salida(m, sitio, i + 1)); return { A, r: robot(N, 'persigue', { mana, azar, corta: corta[i] }), M: {}, mi: i * .07, sabe: true, toques: 0 } }), todos = P.map(p => p.A); let fu = 100, tq = -9, toques = 0
  for (let t = -ventaja; t < minutos * 60; t += DT) { let o = null, me = oido + 15; for (const A of todos) { const d = Math.hypot(A.x - B.x, A.z - B.z); if (d < me) { me = d; o = A } } rb(mb, B, t > 0 && o ? { x: o.x, z: o.z, todos } : null); B.paso(mb); B.sucesos.length = 0
    for (const p of P) { const { A } = p, d = Math.hypot(A.x - B.x, A.z - B.z); if ((p.mi -= DT) <= 0) { p.mi = .2; p.sabe = t > 0 && d < oido || seVe(A, B); if (t <= 0 && p.sabe) p.r(p.M, A, B) } if (t <= 0) continue; p.r(p.M, A, p.sabe ? B : null); A.paso(p.M); A.sucesos.length = 0
      if (d < 3 && t - tq > G.tregua && separa(A, B) < CHOQUE) { tq = t; toques++; p.toques++; fu -= Math.round(Math.min(G.max, G.base + G.porV * embiste(A, B)) * (B.T.aguanta || 1) * parte); A.v *= G.rebota; B.v *= G.frena; A.sprint = Math.min(1, A.sprint + G.sprint) } if (fu <= 0) return { pillado: true, toques, t, de: P.map(p => p.toques) } } }
  return { pillado: false, toques, t: minutos * 60, de: P.map(p => p.toques) } }
