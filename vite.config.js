import { createHash } from 'node:crypto'
import { defineConfig } from 'vite'
import fs from 'node:fs'
import path from 'node:path'
import { empaca } from './herramientas/empaqueta.mjs'

// Con "npm run dev", lo que se señala en el paseo se guarda en notas/
const notas = {
  name: 'notas',
  configureServer(s) {
    s.middlewares.use('/guardar-nota', (req, res) => {
      if (req.method !== 'POST' || req.headers['x-penaflor'] !== '1') { res.statusCode = 405; return res.end() }
      let t = ''
      req.on('data', d => { t += d; if (t.length > 12e6) req.destroy() })
      req.on('end', () => {
        try {
          const { captura, ...n } = JSON.parse(t)
          const f = new Date().toISOString().replace(/[:.]/g, '-')
          fs.mkdirSync('notas', { recursive: true })
          fs.writeFileSync(path.join('notas', f + '.jpg'), Buffer.from(String(captura).split(',')[1], 'base64'))
          fs.writeFileSync(path.join('notas', f + '.json'), JSON.stringify({ ...n, captura: f + '.jpg' }, null, 1))
          res.end('ok')
        } catch { res.statusCode = 400; res.end() }
      })
    })
  }
}
// Un solo archivo que se abre con doble clic
const unSoloArchivo = {
  name: 'un-solo-archivo', enforce: 'post',
  generateBundle(_, b) {
    const h = b['index.html']; let js = ''
    for (const k of Object.keys(b)) if (b[k].type === 'chunk') { js += b[k].code; delete b[k] }
    h.source = h.source.replace(/<script type="module"[^>]*><\/script>/, '')
      .replace('</body>', () => '<script type="module">' + js.replace(/__VITE_PRELOAD__\w*/g, 'void 0').replace(/<\/script/g, '<\\/script') + '</script></body>')
  }
}
// Los datos y las texturas. En el archivo unico van dentro; en la web, en dos archivos aparte que el navegador guarda y no vuelve a bajar
const materiales = web => ({
  name: 'materiales', resolveId: id => /^virtual:(escena|texturas)$/.test(id) ? '\0' + id : null,
  async load(id) {
    const trae = `const pide = async (u, total, n = 2) => { try { const r = await fetch(u); if (!r.ok) throw Error(r.status); if (!r.body?.getReader) return await r.arrayBuffer(); const l = r.body.getReader(), o = new Uint8Array(total); let p = 0; for (;;) { const { done, value } = await l.read(); if (done) break; if (p + value.length > total) throw Error('tamano'); o.set(value, p); p += value.length; carga.baja(u, p) } if (p !== total) throw Error('cortado'); return o.buffer } catch (e) { if (n) { await new Promise(r => setTimeout(r, 1200)); return pide(u, total, n - 1) } carga.falla('No se ha podido cargar. Recarga la página'); throw e } }\n`
    if (id === '\0virtual:escena') { const { z, vistos } = await empaca('datos/escena.txt'); this.info?.(`datos ${z.length} bytes, ${vistos} valores iguales`); if (!web) return `const t = ${JSON.stringify(z.toString('base64'))}\nexport default async () => Uint8Array.from(atob(t), c => c.charCodeAt(0))`
      const ref = this.emitFile({ type: 'asset', name: 'mundo.bin', source: z }); return trae + `const u = import.meta.ROLLUP_FILE_URL_${ref}\nexport default () => pide(u, ${z.length})` }
    if (id === '\0virtual:texturas') { const d = 'src/texturas', F = fs.readdirSync(d).filter(f => f.endsWith('.webp')).sort(); if (!web) return 'export default {' + F.map(f => JSON.stringify(f.slice(0, -5)) + ':"data:image/webp;base64,' + fs.readFileSync(path.join(d, f), 'base64') + '"').join(',') + '}'
      const B = F.map(f => fs.readFileSync(path.join(d, f))), ref = this.emitFile({ type: 'asset', name: 'texturas.bin', source: Buffer.concat(B) }); return trae + `const u = import.meta.ROLLUP_FILE_URL_${ref}, L = ${JSON.stringify(F.map((f, i) => [f.slice(0, -5), B[i].length]))}, b = await pide(u, ${B.reduce((a, x) => a + x.length, 0)}), o = {}; let p = 0; for (const [n, l] of L) { o[n] = URL.createObjectURL(new Blob([b.slice(p, p + l)], { type: 'image/webp' })); p += l }\nexport default o` }
  }
})
// Contador de visitas: solo en la pagina publicada, no en el archivo que se abre en casa. La direccion va fija para que no salgan varias filas de lo mismo
const VISITAS = `<script data-goatcounter="https://penaflor3d.goatcounter.com/count" data-goatcounter-settings='{"path":"/penaflor-3d/"}' async src="https://gc.zgo.at/count.js"></script>`
// La pagina de la web: avisa cuanto antes de lo que hay que bajar, y dice a Netlify que lo guarde para siempre (si cambia, cambia de nombre)
const paraLaWeb = {
  name: 'para-la-web', enforce: 'post',
  generateBundle(_, b) { const h = b['index.html'], bin = Object.keys(b).filter(k => k.endsWith('.bin')); h.source = h.source.replace('/*TOTAL*/0', bin.reduce((a, k) => a + b[k].source.length, 0)); h.source = h.source.replace('</head>', bin.map(k => `<link rel="preload" as="fetch" crossorigin href="./${k}">`).join('') + '<link rel="icon" href="data:,"></head>').replace('</body>', () => VISITAS + '</body>'); const marca = createHash('sha1').update(h.source).digest('hex').slice(0, 12), ver = fs.readFileSync('src/version.js', 'utf8').replace(/^\/\/.*\n/gm, '').replace('__VERSION__', marca); h.source = h.source.replace('<title>', () => '<script>' + ver + '</script>\n<title>'); this.emitFile({ type: 'asset', fileName: 'version.txt', source: marca }); this.emitFile({ type: 'asset', fileName: '_headers', source: '/a/*\n  Cache-Control: public, max-age=31536000, immutable\n' }) }
}
export default defineConfig(({ mode }) => { const web = mode === 'web'; return {
  base: './', plugins: [notas, materiales(web), web ? paraLaWeb : unSoloArchivo],
  build: { outDir: web ? 'dist-web' : 'dist', assetsDir: 'a', assetsInlineLimit: web ? 0 : 1e8, chunkSizeWarningLimit: 1e5, modulePreload: false, rollupOptions: { output: { inlineDynamicImports: true } } }
} })
