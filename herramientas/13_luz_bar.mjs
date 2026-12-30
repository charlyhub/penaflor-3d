// calcula la luz del interior del bar, con sus sombras, y la deja en datos/bar_luz.json. Repetir si cambia src/bar/plano.js. uso: node herramientas/13_luz_bar.mjs
import fs from 'node:fs'
import { plano } from '../src/bar/plano.js'
import { CUADROS } from '../src/bar/dibujos.js'
import { luzEn, cod, firma, enCosa } from '../src/bar/luz.js'
const t0 = Date.now(), P = plano(CUADROS), L = {}
for (const [n, g] of Object.entries(P.G)) { const N = g.p.length / 3, o = new Uint8Array(N * 3); for (let i = 0; i < N; i++) { const k = i * 3, [a, b, d] = n === 'neon' || n === 'pantalla' || n === 'cristal' ? [0, 0, 0] : luzEn(P.OC, g.p[k], g.p[k + 1], g.p[k + 2], g.n[k], g.n[k + 1], g.n[k + 2], 1); o[i] = cod(a); o[N + i] = cod(b); o[2 * N + i] = cod(d) } L[n] = Buffer.from(o).toString('base64') }
const C = {}; for (const [n, q] of Object.entries(P.copias)) C[n] = Buffer.from(q.flatMap(v => enCosa(P.OC, n, v, 1).map(cod))).toString('base64')
fs.writeFileSync(new URL('../datos/bar_luz.json', import.meta.url), JSON.stringify({ firma: firma(P), L, C })); console.log('hecho en', ((Date.now() - t0) / 1000).toFixed(0), 's,', fs.statSync(new URL('../datos/bar_luz.json', import.meta.url)).size, 'bytes, firma', firma(P))
