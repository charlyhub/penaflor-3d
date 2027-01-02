// Una sala de «Pillar en bici»: dos jugadores, uno persigue y el otro huye. Aprovecha de Sala las conexiones, los nombres y el borrado a las tres horas
import { Sala } from './sala.js'
const BICIS = ['paseo', 'cambios', 'btt', 'antigua'], CICLISTAS = ['chaval', 'chavala', 'senor', 'senora'], AGUANTA = { antigua: .4 }, VENTAJAS = [3, 5, 10], VIDA = 3 * 3600e3, VUELVE = 25e3, CARGA = 45e3, SALIDA = 4500, PASO = 24, TREGUA = 1000, MARGEN = 500, SITIOS = 1000, DATOS = ['metros', 'punta', 'media', 'sprint', 'golpes', 'bordillos', 'timbrazos', 'vista']
const entero = (v, a, b, x) => Number.isInteger(v) && v >= a && v <= b ? v : x
export class Pillar extends Sala {
  constructor(ctx, env) { super(ctx, env); this.sitios = new Map(); this.ultimo = 0 }      // sitios: por donde va cada uno; no se guarda
  get acabaEn() { const s = this.s; return s.salida + s.ventaja * 1000 + s.minutos * 60e3 }
  async despierta() { const s = this.s, T = [s.uso + VIDA]; if (s.fase === 'cargando') T.push(s.tope); if (s.fase === 'carrera') { T.push(this.acabaEn + MARGEN); for (const j of s.j) if (!this.con(j.n)) T.push(j.fuera + VUELVE + 20) } await this.ctx.storage.setAlarm(Math.max(Date.now() + 50, Math.min(...T))) }
  quienPersigue() { const s = this.s; return s.j.some(j => j.n === s.persigue) ? s.persigue : s.j[0]?.n ?? 0 }
  cuenta() { const s = this.s, jefe = this.jefe(), j = s.j.map(({ llave, fuera, ...q }) => ({ ...q, con: this.con(q.n) })), o = { t: 'sala', codigo: s.codigo, fase: s.fase, minutos: s.minutos, ventaja: s.ventaja, nivel: s.nivel, fuerza: s.fuerza, toques: s.toques, persigue: this.quienPersigue(), sitio: s.sitio, salida: s.salida, carrera: s.carrera, fin: s.fin, jefe, j }; for (const w of this.ctx.getWebSockets()) { const f = this.ficha(w); if (f) this.manda(w, { ...o, yo: f.n }) } }
  async fetch(req) {
    const u = new URL(req.url); if (u.pathname !== '/crea') return super.fetch(req)
    if (this.s) return new Response(null, { status: 409 }); this.s = { codigo: u.searchParams.get('c'), fase: 'sala', minutos: 3, ventaja: 5, nivel: 1, fuerza: 100, toques: 0, persigue: 0, sitio: 0, salida: 0, tope: 0, carrera: 0, fin: null, jefe: 1, sig: 1, uso: Date.now(), j: [] }; await this.guarda(); return new Response(null, { status: 201 })
  }
  async webSocketMessage(ws, d) {
    const s = this.s; if (!s) return; const f = this.ficha(ws)
    if (typeof d !== 'string') { if (!f || s.fase !== 'carrera' || d.byteLength !== PASO) return; const t = Date.now(), r = this.ritmo.get(ws) || { t, n: 24 }; r.n = Math.min(24, r.n + (t - r.t) * .02); r.t = t; this.ritmo.set(ws, r); if (r.n < 1) return; r.n--; const p = new DataView(d); this.sitios.set(f.n, [p.getInt16(4) / 80, p.getInt16(8) / 80, t]); const o = new Uint8Array(PASO + 1); o[0] = f.n; o.set(new Uint8Array(d), 1); for (const w of this.ctx.getWebSockets()) if (w !== ws && this.ficha(w)) try { w.send(o) } catch { /* se estaba yendo */ } return }
    if (d.length > 2500) return; let q; try { q = JSON.parse(d) } catch { return } if (!q || typeof q !== 'object') return
    if (q.t === 'reloj') return this.manda(ws, { t: 'reloj', c: q.c, s: Date.now() })
    if (q.t === 'hola') return this.entra(ws, q)
    if (!f) return; const yo = s.j.find(j => j.n === f.n), manda = f.n === this.jefe(); if (!yo) return; s.uso = Date.now()
    if (q.t === 'yo' && s.fase === 'sala') { if (BICIS.includes(q.veh)) yo.veh = q.veh; if (CICLISTAS.includes(q.cic)) yo.cic = q.cic }
    else if (q.t === 'reglas' && manda && s.fase === 'sala') { s.minutos = entero(q.minutos, 1, 5, s.minutos); if (VENTAJAS.includes(q.ventaja)) s.ventaja = q.ventaja; s.nivel = entero(q.nivel, 1, 3, s.nivel); if (s.j.some(j => j.n === q.persigue)) s.persigue = q.persigue }
    else if (q.t === 'empieza' && manda && s.fase === 'sala') { if (!this.dos()) return this.manda(ws, { t: 'mal', que: 'Hacen falta dos jugadores' }); s.persigue = this.quienPersigue(); this.prepara() }
    else if (q.t === 'cargado' && s.fase === 'cargando') { if (yo.listo) return; yo.listo = true; this.arranca(false) }
    // cada choque lo dice quien persigue, al tocar al otro en su pantalla, con la velocidad a la que se le echa encima; solo vale si de verdad iban cerca. Al quedarse sin fuerza, cae
    else if (q.t === 'pilla' && s.fase === 'carrera' && yo.n === s.persigue) { const t = Date.now(), [a, b] = s.j.map(j => this.sitios.get(j.n)); if (t < s.salida + s.ventaja * 1000 || t > this.acabaEn + MARGEN || !a || !b || Math.hypot(a[0] - b[0], a[1] - b[1]) > 9 || t - this.ultimo < TREGUA) return; this.ultimo = t; const v = Number(q.v); s.toques++; s.fuerza = Math.max(0, s.fuerza - Math.round(Math.min(60, 10 + 9 * (Number.isFinite(v) ? Math.max(0, v) : 0)) * (AGUANTA[s.j.find(j => j.n !== s.persigue)?.veh] || 1))); if (!s.fuerza) this.acaba(yo.n, 'pillado') }
    else if (q.t === 'datos' && s.fase === 'final' && !yo.datos) yo.datos = Object.fromEntries(DATOS.map(k => { const v = Number(q.datos?.[k]); return [k, Number.isFinite(v) ? Math.round(Math.min(1e5, Math.max(0, v)) * 100) / 100 : 0] }))
    // la revancha: cuando la quieren los dos, empieza sola con los papeles cambiados
    else if (q.t === 'revancha' && s.fase === 'final' && this.dos()) { yo.quiere = true; if (s.j.every(j => j.quiere)) { s.persigue = s.j.find(j => j.n !== s.persigue).n; this.prepara() } }
    else if (q.t === 'otra' && manda && s.fase === 'final') this.otra()
    else if (q.t === 'sale') this.quita(ws, yo, true); else return
    await this.guarda(); this.cuenta()
  }
  limpia(j, i) { return { n: j.n, llave: j.llave, nombre: j.nombre, veh: j.veh, cic: j.cic, puesto: i, listo: false, datos: null, quiere: false, fuera: j.fuera || 0 } }
  dos() { return this.s.j.length === 2 && this.s.j.every(j => this.con(j.n)) }
  prepara() { const s = this.s; s.j = s.j.map((j, i) => this.limpia(j, i)); s.fase = 'cargando'; s.fin = null; s.fuerza = 100; s.toques = 0; this.ultimo = 0; s.salida = 0; s.tope = Date.now() + CARGA; s.sitio = crypto.getRandomValues(new Uint32Array(1))[0] % SITIOS; s.carrera++; this.sitios.clear() }
  async entra(ws, q) {
    const s = this.s, llave = String(q.llave || '').slice(0, 64), fuera = que => { this.manda(ws, { t: 'mal', que, fuera: true }); ws.close(4003, 'no') }; if (llave.length < 16) return fuera('No se ha podido entrar'); if (this.ficha(ws)) return
    let j = s.j.find(j => j.llave === llave); if (!j) {
      if (s.j.length >= 2 && s.fase === 'sala') { const k = s.j.findIndex(j => !this.con(j.n)); if (k >= 0) s.j.splice(k, 1) }      // su sitio es de quien llegue, si se ha ido
      if (s.j.length >= 2) return fuera('La sala está llena: aquí solo juegan dos'); if (s.fase !== 'sala') return fuera('La partida ya ha empezado')
      j = this.limpia({ n: s.sig++, llave, nombre: '', veh: 'paseo', cic: s.j.some(j => j.cic === 'chaval') ? 'chavala' : 'chaval' }, s.j.length); s.j.push(j); if (s.j.length === 1) s.jefe = j.n }
    for (const w of this.ctx.getWebSockets()) if (w !== ws && this.ficha(w)?.n === j.n) { this.fichas.delete(w); w.serializeAttachment(null); try { w.close(4001, 'repetida') } catch { /* */ } }
    if (s.fase === 'sala') { j.nombre = this.nombre(q.nombre || j.nombre, j.n); if (BICIS.includes(q.veh)) j.veh = q.veh; if (CICLISTAS.includes(q.cic)) j.cic = q.cic } const f = { n: j.n }; this.fichas.set(ws, f); ws.serializeAttachment(f); s.uso = Date.now(); await this.guarda(); this.cuenta()
  }
  quita(ws, j, queriendo) { const s = this.s; j.fuera = Date.now(); if (queriendo) { this.fichas.delete(ws); ws.serializeAttachment(null); try { ws.close(1000, 'adios') } catch { /* */ } if (s.fase === 'cargando') this.aSala(); else if (s.fase === 'carrera') this.acaba(s.j.find(q => q !== j)?.n ?? 0, 'ido'); s.j = s.j.filter(q => q !== j) } else if (s.fase === 'cargando') this.arranca(false) }
  aSala() { const s = this.s; s.fase = 'sala'; s.tope = s.salida = 0; s.fin = null }
  // en la siguiente se cambian los papeles, salvo que se elija otra cosa
  otra() { const s = this.s, o = s.j.find(j => j.n !== s.persigue); if (o) s.persigue = o.n; this.aSala(); s.j = s.j.filter(j => this.con(j.n)).map((j, i) => this.limpia(j, i)) }
  arranca(ya) { const s = this.s; if (s.fase !== 'cargando') return; if (s.j.some(j => !j.listo)) { if (ya) this.aSala(); return } s.fase = 'carrera'; s.tope = 0; s.salida = Date.now() + SALIDA }
  // gana: el numero de quien gana; porque: pillado, tiempo o ido
  acaba(gana, porque) { const s = this.s; s.fase = 'final'; s.fin = { gana, porque, nombre: s.j.find(j => j.n === gana)?.nombre ?? '', ms: Math.max(0, Math.round(Math.min(Date.now(), this.acabaEn) - s.salida - s.ventaja * 1000)) } }
  repasa() { const s = this.s, t = Date.now(); if (s.fase !== 'carrera') return; const F = s.j.filter(j => !this.con(j.n) && t - j.fuera >= VUELVE); if (F.length) this.acaba(s.j.find(j => !F.includes(j))?.n ?? 0, 'ido'); else if (t >= this.acabaEn + MARGEN - 20) this.acaba(s.j.find(j => j.n !== s.persigue)?.n ?? 0, 'tiempo') }
}
