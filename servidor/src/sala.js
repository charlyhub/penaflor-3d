// Una sala: hasta seis jugadores, una carrera detras de otra. No guarda nada de nadie: a las tres horas sin uso se borra entera
import { DurableObject } from 'cloudflare:workers'
const MAX = 6, VEH = ['trueno', 'chispas', 'cosechadora', 'camion', 'utilitario', 'deportivo'], CIR = ['iglesia', 'triana', 'pueblo', 'ronda', 'ratonera'], VIDA = 3 * 3600e3, VUELVE = 25e3, CARGA = 30e3, SALIDA = 5000, PASO = 24      // PASO: bytes de cada posicion
const DATOS = ['media', 'punta', 'metros', 'saltos', 'aire', 'derrape', 'turbo', 'golpes', 'vuelcos', 'rescates', 'estrellas']
const num = (v, a, b) => typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : a
export class Sala extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.fichas = new WeakMap(); this.ritmo = new WeakMap(); ctx.blockConcurrencyWhile(async () => { this.s = await ctx.storage.get('s') || null }) }
  async guarda() { if (this.s) { await this.ctx.storage.put('s', this.s); await this.despierta() } }
  // un solo despertador: lo primero que toque
  async despierta() { const s = this.s, T = [s.uso + VIDA]; if (s.fase === 'cargando') T.push(s.tope); if (s.fase === 'carrera') { if (s.tope) T.push(s.tope); for (const j of s.j) if (!this.con(j.n) && !j.fin && !j.deja && j.fuera + VUELVE > Date.now()) T.push(j.fuera + VUELVE + 20) } await this.ctx.storage.setAlarm(Math.max(Date.now() + 50, Math.min(...T))) }
  ficha(ws) { let f = this.fichas.get(ws); if (!f) { f = ws.deserializeAttachment(); if (f) this.fichas.set(ws, f) } return f }
  con(n) { return this.ctx.getWebSockets().some(w => w.readyState === 1 && this.ficha(w)?.n === n) }
  manda(ws, o) { try { ws.send(typeof o === 'string' ? o : JSON.stringify(o)) } catch { /* se estaba yendo */ } }
  jefe() { const s = this.s, d = s.j.find(j => j.n === s.jefe); return d && this.con(d.n) ? d.n : s.j.find(j => this.con(j.n))?.n ?? s.jefe }
  // a cada uno, como esta la sala
  cuenta() { const s = this.s, jefe = this.jefe(), j = s.j.map(({ llave, ...q }) => ({ ...q, con: this.con(q.n) })), o = { t: 'sala', codigo: s.codigo, fase: s.fase, circuito: s.circuito, vueltas: s.vueltas, salida: s.salida, tope: s.fase === 'carrera' ? s.tope : 0, carrera: s.carrera, jefe, j }; for (const w of this.ctx.getWebSockets()) { const f = this.ficha(w); if (f) this.manda(w, { ...o, yo: f.n }) } }
  async fetch(req) {
    const u = new URL(req.url); if (u.pathname === '/crea') { if (this.s) return new Response(null, { status: 409 }); this.s = { codigo: u.searchParams.get('c'), fase: 'sala', circuito: 'iglesia', vueltas: 3, salida: 0, tope: 0, carrera: 0, jefe: 1, sig: 1, uso: Date.now(), j: [] }; await this.guarda(); return new Response(null, { status: 201 }) }
    const [a, b] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(b); if (!this.s) { this.manda(b, { t: 'mal', que: 'No hay ninguna sala con ese código', fuera: true }); b.close(4004, 'no existe') } else if (this.ctx.getWebSockets().length > 24) { this.manda(b, { t: 'mal', que: 'La sala está llena', fuera: true }); b.close(4003, 'llena') } return new Response(null, { status: 101, webSocket: a })
  }
  nombre(v, n) { let t = String(v ?? '').normalize('NFC').replace(/[^\p{L}\p{N} .\-_]/gu, '').replace(/\s+/g, ' ').trim(); t = [...t].slice(0, 12).join('').trim() || 'Jugador'; const L = this.s.j.filter(j => j.n !== n).map(j => j.nombre.toLowerCase()); let r = t, k = 2; while (L.includes(r.toLowerCase())) r = [...t].slice(0, 10).join('') + ' ' + k++; return r }
  async webSocketMessage(ws, d) {
    const s = this.s; if (!s) return; const f = this.ficha(ws)
    // posiciones: se reparten tal cual, sin guardarlas; el numero de quien la manda lo pone el servidor
    if (typeof d !== 'string') { if (!f || s.fase !== 'carrera' || d.byteLength !== PASO) return; const t = Date.now(), r = this.ritmo.get(ws) || { t, n: 24 }; r.n = Math.min(24, r.n + (t - r.t) * .018); r.t = t; this.ritmo.set(ws, r); if (r.n < 1) return; r.n--; const o = new Uint8Array(PASO + 1); o[0] = f.n; o.set(new Uint8Array(d), 1); for (const w of this.ctx.getWebSockets()) if (w !== ws && this.ficha(w)) try { w.send(o) } catch { /* */ } return }
    if (d.length > 2500) return; let q; try { q = JSON.parse(d) } catch { return } if (!q || typeof q !== 'object') return
    if (q.t === 'reloj') return this.manda(ws, { t: 'reloj', c: q.c, s: Date.now() })
    if (q.t === 'hola') return this.entra(ws, q)
    if (!f) return; const yo = s.j.find(j => j.n === f.n), manda = f.n === this.jefe(); if (!yo) return; s.uso = Date.now()
    if (q.t === 'yo' && s.fase === 'sala') { if (q.nombre !== undefined) yo.nombre = this.nombre(q.nombre, yo.n); if (VEH.includes(q.veh)) yo.veh = q.veh }
    else if (q.t === 'reglas' && manda && s.fase === 'sala') { if (CIR.includes(q.circuito)) s.circuito = q.circuito; if (Number.isInteger(q.vueltas)) s.vueltas = num(q.vueltas, 1, 5) }
    else if (q.t === 'empieza' && manda && s.fase === 'sala') { const L = s.j.filter(j => this.con(j.n)); if (L.length < 2) return this.manda(ws, { t: 'mal', que: 'Hacen falta al menos dos jugadores' }); s.j = L.map((j, i) => this.limpia(j, i)); s.fase = 'cargando'; s.salida = 0; s.tope = Date.now() + CARGA; s.carrera++ }
    else if (q.t === 'cargado' && (s.fase === 'cargando' || s.fase === 'carrera')) { if (yo.listo) return; yo.listo = true; this.arranca(false) }
    else if (q.t === 'vuelta' && s.fase === 'carrera' && !yo.fin && Date.now() > s.salida) { if (yo.v.length < s.vueltas - 1) yo.v.push(Math.round(num(q.ms, 1000, 36e5))) }
    else if (q.t === 'fin' && s.fase === 'carrera' && !yo.fin && !yo.deja) { const real = Date.now() - s.salida; if (real < 8000 * s.vueltas) return; let ms = Math.round(num(q.ms, 1000, 36e5)); if (ms > real + 2500 || ms < real - 25e3) ms = real;      /* si acabo durante un corte, vale su reloj */ yo.v = (Array.isArray(q.v) ? q.v : []).slice(0, s.vueltas).map(v => Math.round(num(v, 1000, 36e5))); yo.fin = ms; yo.datos = Object.fromEntries(DATOS.map(k => [k, Math.round(num(q.datos?.[k], 0, 1e5) * 10) / 10])); if (!s.tope) s.tope = Date.now() + Math.max(60e3, ms) + 30e3; this.repasa() }      // desde que llega el primero, los demas tienen otro tanto
    else if (q.t === 'otra' && manda && s.fase === 'final') { s.fase = 'sala'; s.tope = 0; s.j = s.j.filter(j => this.con(j.n) && !j.deja).map((j, i) => this.limpia(j, i)) }
    else if (q.t === 'sale') { this.quita(ws, yo, true) } else return
    await this.guarda(); this.cuenta()
  }
  limpia(j, i) { return { n: j.n, llave: j.llave, nombre: j.nombre, veh: j.veh, puesto: i, listo: false, v: [], fin: 0, datos: null, deja: false, fuera: j.fuera || 0 } }
  async entra(ws, q) {
    const s = this.s, llave = String(q.llave || '').slice(0, 64), fuera = que => { this.manda(ws, { t: 'mal', que, fuera: true }); ws.close(4003, 'no') }; if (llave.length < 16) return fuera('No se ha podido entrar'); if (this.ficha(ws)) return
    let j = s.j.find(j => j.llave === llave); if (!j) {
      if (s.fase !== 'sala') return fuera('La carrera ya ha empezado. Espera a que terminen y vuelve a entrar')
      if (s.j.length >= MAX) { const k = s.j.findIndex(j => !this.con(j.n) && Date.now() - j.fuera > VUELVE); if (k < 0) return fuera('La sala está llena: caben seis'); s.j.splice(k, 1) }
      j = this.limpia({ n: s.sig++, llave, nombre: '', veh: 'trueno' }, s.j.length); s.j.push(j); if (s.j.length === 1) s.jefe = j.n }
    for (const w of this.ctx.getWebSockets()) if (w !== ws && this.ficha(w)?.n === j.n) { this.fichas.delete(w); w.serializeAttachment(null); try { w.close(4001, 'repetida') } catch { /* */ } }      // el mismo jugador, que vuelve
    if (s.fase === 'sala') { j.nombre = this.nombre(q.nombre || j.nombre, j.n); if (VEH.includes(q.veh)) j.veh = q.veh } const f = { n: j.n }; this.fichas.set(ws, f); ws.serializeAttachment(f); s.uso = Date.now(); await this.guarda(); this.cuenta()
  }
  quita(ws, j, queriendo) { const s = this.s; if (queriendo) { this.fichas.delete(ws); ws.serializeAttachment(null); try { ws.close(1000, 'adios') } catch { /* */ } if (s.fase === 'sala' || s.fase === 'final' && !j.fin) s.j = s.j.filter(q => q !== j); else j.deja = true } j.fuera = Date.now(); if (s.fase === 'cargando') this.arranca(false); this.repasa() }
  // sale la carrera cuando todos la han cargado, o cuando se acaba la espera
  arranca(ya) { const s = this.s; if (s.fase !== 'cargando') return; if (!ya && s.j.some(j => !j.listo && !j.deja && this.con(j.n))) return; s.fase = 'carrera'; s.tope = 0; s.salida = Date.now() + SALIDA }
  repasa() { const s = this.s, t = Date.now(); if (s.fase !== 'carrera') return; if (s.tope && t >= s.tope) for (const j of s.j) if (!j.fin) j.deja = true; if (s.j.some(j => !j.fin && !j.deja && (this.con(j.n) || t - j.fuera < VUELVE))) return; for (const j of s.j) if (!j.fin) j.deja = true; s.fase = 'final'; s.tope = 0 }
  async adios(ws) { const f = this.ficha(ws), s = this.s; if (!f || !s) return; this.fichas.delete(ws); const j = s.j.find(j => j.n === f.n); if (!j || this.con(j.n)) return; this.quita(ws, j, false); await this.guarda(); this.cuenta() }
  async webSocketClose(ws, c) { try { ws.close(c >= 3000 || c === 1000 ? c : 1000) } catch { /* ya estaba */ } await this.adios(ws) }
  async webSocketError(ws) { await this.adios(ws) }
  async alarm() { const s = this.s; if (!s) return; if (Date.now() >= s.uso + VIDA) { for (const w of this.ctx.getWebSockets()) try { w.close(4000, 'fin') } catch { /* */ } this.s = null; await this.ctx.storage.deleteAll(); return } if (s.fase === 'cargando' && Date.now() >= s.tope) this.arranca(true); this.repasa(); await this.guarda(); this.cuenta() }
}
