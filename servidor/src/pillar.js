// Una sala de «Pillar en bici»: de dos a cuatro, uno huye y los demas persiguen. Quien falte puede ser un robot: lo mueve el aparato de quien lleva la sala. Aprovecha de Sala las conexiones, los nombres y el borrado a las tres horas
import { Sala } from './sala.js'
const BICIS = ['paseo', 'cambios', 'btt', 'antigua'], CICLISTAS = ['chaval', 'chavala', 'senor', 'senora'], AGUANTA = { antigua: .4 }, VENTAJAS = [3, 5, 10], VIDA = 3 * 3600e3, VUELVE = 25e3, CARGA = 45e3, SALIDA = 4500, PASO = 24, MAX = 4, PARTE = [1, 1, .6, .45], TREGUA = 1000, MARGEN = 500, SITIOS = 1000, DATOS = ['metros', 'punta', 'media', 'sprint', 'golpes', 'bordillos', 'timbrazos', 'vista'], suerte = L => L[crypto.getRandomValues(new Uint32Array(1))[0] % L.length]
const entero = (v, a, b, x) => Number.isInteger(v) && v >= a && v <= b ? v : x
export class Pillar extends Sala {
  constructor(ctx, env) { super(ctx, env); this.sitios = new Map(); this.ultimo = 0 }      // sitios: por donde va cada uno; no se guarda
  get acabaEn() { const s = this.s; return s.salida + s.ventaja * 1000 + s.minutos * 60e3 }
  async despierta() { const s = this.s, T = [s.uso + VIDA]; if (s.fase === 'cargando') T.push(s.tope); if (s.fase === 'carrera') { T.push(this.acabaEn + MARGEN); for (const j of s.j) if (!this.esta(j)) T.push(j.fuera + VUELVE + 20) } await this.ctx.storage.setAlarm(Math.max(Date.now() + 50, Math.min(...T))) }
  esta(j) { return !!j.robot || this.con(j.n) }
  quienHuye() { const s = this.s; return s.j.some(j => j.n === s.huye) ? s.huye : (s.j[1] ?? s.j[0])?.n ?? 0 }
  cuenta() { const s = this.s, jefe = this.jefe(), j = s.j.map(({ llave, fuera, ...q }) => ({ ...q, con: this.esta(q) })), huye = this.quienHuye(), o = { t: 'sala', codigo: s.codigo, fase: s.fase, minutos: s.minutos, ventaja: s.ventaja, nivel: s.nivel, fuerza: s.fuerza, toques: s.toques, huye, persigue: s.j.find(j => j.n !== huye)?.n ?? 0, contra: s.contra, sitio: s.sitio, salida: s.salida, carrera: s.carrera, fin: s.fin, jefe, j }; for (const w of this.ctx.getWebSockets()) { const f = this.ficha(w); if (f) this.manda(w, { ...o, yo: f.n }) } }
  async fetch(req) {
    const u = new URL(req.url); if (u.pathname !== '/crea') return super.fetch(req)
    if (this.s) return new Response(null, { status: 409 }); this.s = { codigo: u.searchParams.get('c'), fase: 'sala', minutos: 3, ventaja: 5, nivel: 1, fuerza: 100, toques: 0, huye: 0, contra: 1, sitio: 0, salida: 0, tope: 0, carrera: 0, fin: null, jefe: 1, sig: 1, uso: Date.now(), j: [] }; await this.guarda(); return new Response(null, { status: 201 })
  }
  async webSocketMessage(ws, d) {
    const s = this.s; if (!s) return; const f = this.ficha(ws)
    // posiciones: la de cada uno, 24 bytes; las de los robots, todas juntas y con su numero delante, y solo de quien lleva la sala
    if (typeof d !== 'string') { if (!f || s.fase !== 'carrera') return; const k = d.byteLength / (PASO + 1), suyas = d.byteLength === PASO; if (!suyas && !(Number.isInteger(k) && k >= 1 && k < MAX && f.n === this.jefe())) return
      const t = Date.now(), R = this.ritmo.get(ws) || {}, r = R[suyas] ??= { t, n: 24 }; this.ritmo.set(ws, R); r.n = Math.min(24, r.n + (t - r.t) * .02); r.t = t; if (r.n < 1) return; r.n--
      const o = suyas ? new Uint8Array(PASO + 1) : new Uint8Array(d); if (suyas) { o[0] = f.n; o.set(new Uint8Array(d), 1) } else for (let i = 0; i < k; i++) if (!s.j.find(j => j.n === o[i * (PASO + 1)])?.robot) return
      for (let i = 0; i < o.length; i += PASO + 1) { const p = new DataView(o.buffer, i + 1, PASO); this.sitios.set(o[i], [p.getInt16(4) / 80, p.getInt16(8) / 80, t]) } for (const w of this.ctx.getWebSockets()) if (w !== ws && this.ficha(w)) try { w.send(o) } catch { /* se estaba yendo */ } return }
    if (d.length > 2500) return; let q; try { q = JSON.parse(d) } catch { return } if (!q || typeof q !== 'object') return
    if (q.t === 'reloj') return this.manda(ws, { t: 'reloj', c: q.c, s: Date.now() })
    if (q.t === 'hola') return this.entra(ws, q)
    if (!f) return; const yo = s.j.find(j => j.n === f.n), manda = f.n === this.jefe(); if (!yo) return; s.uso = Date.now()
    if (q.t === 'yo' && s.fase === 'sala') { if (BICIS.includes(q.veh)) yo.veh = q.veh; if (CICLISTAS.includes(q.cic)) yo.cic = q.cic }
    else if (q.t === 'reglas' && manda && s.fase === 'sala') { s.minutos = entero(q.minutos, 1, 5, s.minutos); if (VENTAJAS.includes(q.ventaja)) s.ventaja = q.ventaja; s.nivel = entero(q.nivel, 1, 3, s.nivel); if (Number.isInteger(q.robots)) this.robots(entero(q.robots, 0, 3, 0)); if (s.j.some(j => j.n === q.huye)) s.huye = q.huye; else if (s.j.length === 2 && s.j.some(j => j.n === q.persigue)) s.huye = s.j.find(j => j.n !== q.persigue).n }      // persigue: paginas de antes, abiertas todavia
    else if (q.t === 'empieza' && manda && s.fase === 'sala') { if (!this.todos()) return this.manda(ws, { t: 'mal', que: 'Hacen falta al menos dos: añade un robot o espera a alguien' }); s.huye = this.quienHuye(); this.prepara() }
    else if (q.t === 'cargado' && s.fase === 'cargando') { if (yo.listo) return; yo.listo = true; this.arranca(false) }
    // cada choque lo dice quien persigue, al tocar al otro en su pantalla, con la velocidad a la que se le echa encima; los de los robots, quien lleva la sala. Solo vale si de verdad iban cerca. Al quedarse sin fuerza, cae
    else if (q.t === 'pilla' && s.fase === 'carrera') { const j = this.suyo(yo, q.n); if (!j || j.n === s.huye) return; const t = Date.now(), a = this.sitios.get(j.n), b = this.sitios.get(s.huye); if (t < s.salida + s.ventaja * 1000 || t > this.acabaEn + MARGEN || !a || !b || Math.hypot(a[0] - b[0], a[1] - b[1]) > 9 || t - this.ultimo < TREGUA) return; this.ultimo = t; const v = Number(q.v); s.toques++; j.toques++; s.fuerza = Math.max(0, s.fuerza - Math.round(Math.min(60, 10 + 9 * (Number.isFinite(v) ? Math.max(0, v) : 0)) * (AGUANTA[s.j.find(j => j.n === s.huye)?.veh] || 1) * PARTE[s.contra])); if (!s.fuerza) this.acaba(j.n, 'pillado') }
    else if (q.t === 'datos' && s.fase === 'final') { const j = this.suyo(yo, q.n); if (!j || j.datos) return; j.datos = Object.fromEntries(DATOS.map(k => { const v = Number(q.datos?.[k]); return [k, Number.isFinite(v) ? Math.round(Math.min(1e5, Math.max(0, v)) * 100) / 100 : 0] })) }
    // la revancha: cuando la quieren todos, empieza sola y huye otro
    else if (q.t === 'revancha' && s.fase === 'final' && this.todos()) { yo.quiere = true; this.otraVez() }
    else if (q.t === 'otra' && manda && s.fase === 'final') this.otra()
    else if (q.t === 'sale') this.quita(ws, yo, true); else return
    await this.guarda(); this.cuenta()
  }
  limpia(j, i) { return { n: j.n, llave: j.llave, ...(j.robot && { robot: true }), nombre: j.nombre, veh: j.veh, cic: j.cic, puesto: i, toques: 0, listo: false, datos: null, quiere: false, fuera: j.fuera || 0 } }
  // de quien habla un aviso: de uno mismo o, si lleva la sala, de uno de sus robots
  suyo(yo, n) { if (n === undefined || n === yo.n) return yo; const j = this.s.j.find(j => j.n === n); return j?.robot && yo.n === this.jefe() ? j : null }
  todos() { const J = this.s.j; return J.length > 1 && J.some(j => !j.robot) && J.every(j => this.esta(j)) }
  // pone o quita robots, sin pasar de cuatro en total; cada uno con una bici a suertes y un ciclista que no este cogido
  robots(k) { const s = this.s, H = s.j.filter(j => !j.robot), R = s.j.filter(j => j.robot).slice(0, Math.max(0, Math.min(k, MAX - H.length))); while (R.length < Math.min(k, MAX - H.length)) R.push(this.limpia({ n: s.sig++, robot: true, veh: suerte(BICIS), cic: this.libre([...H, ...R]) })); R.forEach((j, i) => { j.nombre = i ? 'Robot ' + (i + 1) : 'Robot' }); s.j = [...H, ...R] }
  libre(L) { const Q = CICLISTAS.filter(c => !L.some(j => j.cic === c)); return suerte(Q.length ? Q : CICLISTAS) }
  // le toca huir a otro: al siguiente de los que juegan o, si solo hay uno, a el y a un robot por turnos. Y los robots cambian de bici
  cambia() { const s = this.s, H = s.j.filter(j => !j.robot), i = H.findIndex(j => j.n === s.huye), o = H.length > 1 || i < 0 ? H[(i + 1) % H.length] : s.j.find(j => j.robot); if (o) s.huye = o.n; for (const j of s.j) if (j.robot) j.veh = suerte(BICIS) }
  prepara() { const s = this.s; s.j = s.j.map((j, i) => this.limpia(j, i)); s.fase = 'cargando'; s.fin = null; s.fuerza = 100; s.toques = 0; s.contra = Math.min(3, s.j.length - 1); this.ultimo = 0; s.salida = 0; s.tope = Date.now() + CARGA; s.sitio = crypto.getRandomValues(new Uint32Array(1))[0] % SITIOS; s.carrera++; this.sitios.clear() }
  async entra(ws, q) {
    const s = this.s, llave = String(q.llave || '').slice(0, 64), fuera = que => { this.manda(ws, { t: 'mal', que, fuera: true }); ws.close(4003, 'no') }; if (llave.length < 16) return fuera('No se ha podido entrar'); if (this.ficha(ws)) return
    let j = s.j.find(j => j.llave === llave); if (!j) {
      if (s.j.length >= MAX && s.fase === 'sala') { let k = s.j.findIndex(j => !this.esta(j)); if (k < 0) k = s.j.findLastIndex(j => j.robot); if (k >= 0) s.j.splice(k, 1) }      // su sitio es de quien llegue, si se ha ido o es un robot
      if (s.j.length >= MAX) return fuera('La sala está llena: aquí caben cuatro'); if (s.fase !== 'sala') return fuera('La partida ya ha empezado')
      j = this.limpia({ n: s.sig++, llave, nombre: '', veh: 'paseo', cic: 'chaval' }, s.j.length); const k = s.j.findIndex(j => j.robot); s.j.splice(k < 0 ? s.j.length : k, 0, j); if (s.j.filter(j => !j.robot).length === 1) s.jefe = j.n }      // los robots, al final
    for (const w of this.ctx.getWebSockets()) if (w !== ws && this.ficha(w)?.n === j.n) { this.fichas.delete(w); w.serializeAttachment(null); try { w.close(4001, 'repetida') } catch { /* */ } }
    if (s.fase === 'sala') { j.nombre = this.nombre(q.nombre || j.nombre, j.n); if (BICIS.includes(q.veh)) j.veh = q.veh; if (CICLISTAS.includes(q.cic)) j.cic = q.cic } const f = { n: j.n }; this.fichas.set(ws, f); ws.serializeAttachment(f); s.uso = Date.now(); await this.guarda(); this.cuenta()
  }
  quita(ws, j, queriendo) { const s = this.s; j.fuera = Date.now(); if (queriendo) { this.fichas.delete(ws); ws.serializeAttachment(null); try { ws.close(1000, 'adios') } catch { /* */ } if (s.fase === 'cargando') this.aSala(); else if (s.fase === 'carrera') this.seVan([j]); s.j = s.j.filter(q => q !== j); if (s.fase === 'final' && s.fin?.porque !== 'ido') this.otraVez() } else if (s.fase === 'cargando') this.arranca(false) }
  // si se va el que huye, o el ultimo que perseguia, o no queda nadie de verdad, se acaba; si no, sigue con los que quedan
  seVan(F) { const s = this.s, Q = s.j.filter(j => !F.includes(j)), P = Q.filter(j => j.n !== s.huye); if (!Q.some(j => !j.robot) || !P.length || P.length === Q.length) this.acaba((P.length === Q.length ? P[0] : Q.find(j => j.n === s.huye))?.n ?? 0, 'ido'); else s.j = Q }
  otraVez() { if (this.todos() && this.s.j.every(j => j.robot || j.quiere)) { this.cambia(); this.prepara() } }
  aSala() { const s = this.s; s.fase = 'sala'; s.tope = s.salida = 0; s.fin = null }
  // en la siguiente se cambian los papeles, salvo que se elija otra cosa
  otra() { const s = this.s; this.aSala(); s.j = s.j.filter(j => this.esta(j)); this.cambia(); s.j = s.j.map((j, i) => this.limpia(j, i)) }
  arranca(ya) { const s = this.s; if (s.fase !== 'cargando') return; if (s.j.some(j => !j.robot && !j.listo)) { if (ya) this.aSala(); return } s.fase = 'carrera'; s.tope = 0; s.salida = Date.now() + SALIDA }
  // gana: el numero de quien gana; porque: pillado, tiempo o ido
  acaba(gana, porque) { const s = this.s; s.fase = 'final'; s.fin = { gana, porque, bando: gana === s.huye ? 'huye' : 'persigue', nombre: s.j.find(j => j.n === gana)?.nombre ?? '', ms: Math.max(0, Math.round(Math.min(Date.now(), this.acabaEn) - s.salida - s.ventaja * 1000)) } }
  repasa() { const s = this.s, t = Date.now(); if (s.fase !== 'carrera') return; const F = s.j.filter(j => !this.esta(j) && t - j.fuera >= VUELVE); if (F.length) this.seVan(F); if (s.fase === 'carrera' && t >= this.acabaEn + MARGEN - 20) this.acaba(s.huye, 'tiempo') }
}
