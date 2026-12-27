import { defineConfig } from 'vite'
import fs from 'node:fs'
import path from 'node:path'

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
export default defineConfig({
  base: './', plugins: [notas, unSoloArchivo],
  build: { assetsInlineLimit: 1e8, chunkSizeWarningLimit: 1e5, modulePreload: false, rollupOptions: { output: { inlineDynamicImports: true } } }
})
