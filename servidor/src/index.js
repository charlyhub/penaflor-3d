// Puerta de entrada: crear una sala (solo con la clave) y entrar en ella con su codigo
export { Sala } from './sala.js'
export { Pillar } from './pillar.js'
const LETRAS = 'ABCDEFGHJKMNPQRTUVWXYZ2346789', CODIGO = /^[A-HJKMNP-RT-Z2-46-9]{5}$/      // sin las que se confunden: I, L, O, S, 0, 1 y 5
const igual = async (a, b) => { const h = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), [x, y] = await Promise.all([h(a), h(b)]); let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i]; return d === 0 }
export default {
  async fetch(req, env) {
    const u = new URL(req.url), de = req.headers.get('Origin') || '', vale = (env.ORIGENES || '').split(',').map(s => s.trim()).includes(de)
    const cab = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...(vale ? { 'access-control-allow-origin': de, 'access-control-allow-headers': 'x-clave', 'access-control-allow-methods': 'GET,POST', 'access-control-max-age': '86400', vary: 'Origin' } : {}) }, di = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: cab })
    if (u.pathname === '/') return di({ bien: true, clave: !!env.CLAVE })
    if (!vale) return di({ mal: 'Desde aquí no se puede entrar' }, 403)
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cab })
    const pi = u.pathname.startsWith('/pillar'), SALAS = pi ? env.PILLAR : env.SALAS      // dos juegos: carreras y pillar en bici
    if ((u.pathname === '/sala' || u.pathname === '/pillar') && req.method === 'POST') {
      if (!env.CLAVE) return di({ mal: 'Al servidor le falta la clave' }, 503)
      if (!await igual(req.headers.get('x-clave') || '', env.CLAVE)) return di({ mal: 'Este enlace no permite crear salas' }, 403)
      for (let k = 0; k < 6; k++) { const c = [...crypto.getRandomValues(new Uint32Array(5))].map(n => LETRAS[n % LETRAS.length]).join(''), r = await SALAS.get(SALAS.idFromName(c)).fetch('https://sala/crea?c=' + c, { method: 'POST' }); if (r.ok) return di({ codigo: c }) }
      return di({ mal: 'No se ha podido crear la sala. Prueba otra vez' }, 503)
    }
    const m = u.pathname.match(/^\/(?:sala|pillar)\/([^/]+)$/); if (m) {
      const c = m[1].toUpperCase(); if (!CODIGO.test(c)) return di({ mal: 'Ese código no es válido' }, 404)
      if (req.headers.get('Upgrade') !== 'websocket') return di({ mal: 'Falta la conexión' }, 426)
      return SALAS.get(SALAS.idFromName(c)).fetch(req)
    }
    return di({ mal: 'No existe' }, 404)
  }
}
