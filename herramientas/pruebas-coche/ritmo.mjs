// la calidad que se ajusta sola, con aparatos de mentira. uso: node ritmo.mjs
import fs from 'fs'
const t = fs.readFileSync(new URL('../../src/carreras/visibles.js', import.meta.url), 'utf8'), ritmo = new Function(t.slice(t.indexOf('export function ritmo')).replace('export ', '') + ';return ritmo')()
const A = { 'va sobrado': p => 16.7, 'limitado a 30': p => 33.3, 'flojo de grafica': p => Math.max(16.7, 28 * (p / 2) ** 2), 'muy flojo': p => 10 + 45 * (p / 2) ** 2, 'flojo de procesador': p => 30, 'pantalla de 120': p => 8.3 }
for (const [n, f] of Object.entries(A)) { let p = 2, c = 0; const r = ritmo({ getPixelRatio: () => 2, setPixelRatio: v => { p = v; c++ } }), v = []; for (let i = 0; i < 9000; i++) { r.paso(f(p)); if (i % 1500 === 1499) v.push(p.toFixed(2) + '(' + f(p).toFixed(0) + 'ms)') } console.log(n.padEnd(20), v.join(' '), 'cambios', c) }
