// Solo para la pagina de ensayo y las pruebas (vite --mode ensayo): partidas enteras entre dos robots, para equilibrar. No va en la web publicada
import { Bici, BICI, PERSIGUE, DT, separa, CHOQUE, GOLPE, embiste } from './fisica.js'
import { robot, repasa } from './robot.js'
import { ZONA } from './fisica.js'
import SITIOS from './sitios.json'
export * from './robot.js'
export { reparte } from './coches.js'
export { GOLPE }
// mide el plano entero del pueblo limpio, para plano.json
export function midePlano(m) { const [x0, x1, z0, z1] = ZONA, n = (x1 - x0) * (z1 - z0), L = new Uint8Array(n), PA = new Uint8Array(n); repasa(m, L, PA, Array.from({ length: n }, (_, k) => k)); let s = '', u = '', c = 0; const echa = () => { if (c) s += u + (c > 1 ? c : '') }; for (let k = 0; k < n; k++) { const l = L[k] ? String.fromCharCode(66 + [0, 2, 4, 5].reduce((v, q, b) => v | (PA[k] >> q & 1) << b, 0)) : 'A'; if (l === u) c++; else { echa(); u = l; c = 1 } } echa(); return s }
// una partida entera sin dibujar, para equilibrar. Devuelve { pillado, t }
export function simula(m, N, { pe, hu, ventaja = 10, minutos = 3, sitio, sabeHu = true, mana = .8, seVe, azar = Math.random, oido = 30, plus = PERSIGUE, G = GOLPE }) {
  const [x, z, g] = SITIOS[sitio % SITIOS.length], A = new Bici(m, BICI(pe), ZONA), B = new Bici(m, BICI(hu), ZONA); A.T = { ...A.T, tope: A.T.tope * plus }; A.pon(x + Math.sin(g) * 1.3, z + Math.cos(g) * 1.3, g); B.pon(x - Math.sin(g) * 1.3, z - Math.cos(g) * 1.3, g); const ra = robot(N, 'persigue', { mana, azar }), rb = robot(N, 'huye', { mana, sabe: sabeHu, azar }), ma = {}, mb = {}; let fu = 100, tq = -9, toques = 0, sabe = true, mi = 0, pierde = 0, vis = 0, pasos = 0, mA = 0, mB = 0
  for (let t = -ventaja; t < minutos * 60; t += DT) { const cerca = Math.hypot(A.x - B.x, A.z - B.z); rb(mb, B, t > 0 && cerca < oido + 15 ? A : null); B.paso(mb); mB += Math.abs(B.v) * DT; if (t <= 0 && (mi -= DT) <= 0) { mi = .2; if (seVe(A, B)) ra(ma, A, B) } if (t > 0) { if ((mi -= DT) <= 0) { mi = .2; pasos++; const v = seVe(A, B); if (v) vis++; if (sabe && !(v || cerca < oido)) pierde++; sabe = v || cerca < oido } ra(ma, A, sabe ? B : null); A.paso(ma); mA += Math.abs(A.v) * DT; if (cerca < 3 && t - tq > G.tregua && separa(A, B) < CHOQUE) { tq = t; toques++; fu -= Math.min(G.max, G.base + G.porV * embiste(A, B)) * (B.T.aguanta || 1); A.v *= G.rebota; B.v *= G.frena; A.sprint = Math.min(1, A.sprint + G.sprint) } if (fu <= 0) return { pillado: true, toques, t, vis: vis / pasos, pierde } } A.sucesos.length = B.sucesos.length = 0 }
  return { pillado: false, toques, t: minutos * 60, vis: vis / pasos, pierde, vA: mA / minutos / 60, vB: mB / (minutos * 60 + ventaja) } }
