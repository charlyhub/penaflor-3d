// Coche teledirigido. Fase 2: circuitos, tiempos, puertas y fantasma
import * as T from 'three'
import { prestado } from './mapa.js'
import { Coche, DT, TOPE } from './fisica.js'
import { hazCoche } from './coche.js'
import { preparaPista, decora } from './circuito.js'
import { Fantasma, leeRecord, guardaRecord } from './tiempos.js'
import CIRCUITOS from './circuitos.json'
import { CSS, HTML } from './estilo.js'
import { robot as hazRobot } from './robot.js'
const lim = (v, a, b) => v < a ? a : v > b ? b : v, giraA = a => ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI
const reloj = t => { const c = Math.round(t * 100); return Math.floor(c / 6000) + ':' + String(Math.floor(c / 100) % 60).padStart(2, '0') + ',' + String(c % 100).padStart(2, '0') }, dif = d => (d < 0 ? '−' : '+') + Math.abs(d).toFixed(2).replace('.', ',')
const plano = (L, w, h, g, m = 6) => { const xs = L.map(p => p[0]), zs = L.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), k = Math.min((w - 2 * m) / (x1 - x0), (h - 2 * m) / (z1 - z0)), a = (w - (x1 - x0) * k) / 2 - x0 * k, b = (h - (z1 - z0) * k) / 2 - z0 * k; if (g) { g.beginPath(); L.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0] * k + a, p[1] * k + b)); g.closePath() } return (x, z) => [x * k + a, z * k + b] }
let hecho = null                                             // el suelo del ultimo circuito, por si se repite
export function abre(M) {
  const { S, cam } = M, grupo = new T.Group(), modelo = hazCoche(), fant = hazCoche(); S.add(grupo); grupo.add(modelo.g, modelo.so, fant.g); fant.g.visible = modelo.g.visible = modelo.so.visible = false
  fant.g.traverse(o => { if (o.material) { o.material = new T.MeshStandardMaterial({ color: '#bfe6ff', roughness: .6, transparent: true, opacity: .3, depthWrite: false }) } })
  let m = null, c = null, C = null, K = null, deco = null, idx = 0, sig = 1, tV = 0, parc = [], record = null, graba = null, rep = null, cuenta = 0, pasada = 0, u0 = null, vueltas = 0, estado = 'menu'
  const quita = () => { if (!deco) return; grupo.remove(deco.g); deco.g.traverse(o => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose() } }); deco = null; m.quita() }
  const carga = id => { quita(); C = CIRCUITOS.find(q => q.id === id); K = preparaPista(C); if (hecho?.id !== id) hecho = { id, m: prestado(M, C.p, C.pretiles) }; m = hecho.m; m.quita(); deco = decora(m, C, K); grupo.add(deco.g); c = new Coche(m); c.vuelve = () => { corta = true; const q = deco.puertas[pasada]; return [q.x, q.z, Math.atan2(-q.fx, -q.fz)] }; c.meta = () => rumboEn(idx); modelo.g.visible = modelo.so.visible = true; pintaPlano(); empieza() }
  const rumboEn = i => { const d = K.dir[((i % K.n) + K.n) % K.n]; return Math.atan2(-d[0], -d[1]) }
  // ---- vuelta: salida, puertas en orden y meta ----
  const nueva = () => { sig = 1; tV = 0; parc = []; graba = new Fantasma(); deco.marca(1) }
  const empieza = () => { const i = K.n - 3; record = leeRecord(C); rep = record?.g ? new Fantasma(record.g) : null; idx = i; pasada = 0; vueltas = 0; u0 = null; nueva(); c.pon(C.p[i][0], C.p[i][1], rumboEn(i)); corta = true; cuenta = 3; estado = 'cuenta'; td = 0; reD.classList.remove('v'); msg.classList.remove('v'); ya = 0; ponMejor(); dibCuenta() }
  const sigue = () => { let me = 1e9, k = idx; const mira = j => { const p = C.p[((j % K.n) + K.n) % K.n], d = Math.hypot(p[0] - c.p.x, p[1] - c.p.z); if (d < me) { me = d; k = ((j % K.n) + K.n) % K.n } }; for (let j = -5; j <= 8; j++) mira(idx + j); if (me > 5) { const v = me; for (let j = 0; j < K.n; j++) mira(j); if (me > v - 2) return } idx = k }
  const puertas = () => {
    const x = c.p.x, z = c.p.z, u = deco.puertas.map(q => (x - q.x) * q.fx + (z - q.z) * q.fz); if (u0) for (let k = 0; k < u.length; k++) { if (!(u0[k] < 0 && u[k] >= 0 && u[k] < 1)) continue; const q = deco.puertas[k], l = Math.abs(-(x - q.x) * q.fz + (z - q.z) * q.fx); if (l > q.w || Math.abs(c.p.y - m.suelo(q.x, q.z)) > 2) continue
      if (k === sig) { pasada = k; if (k === 0) { llega(); break } parc[k] = tV; const r = record?.p?.[k]; if (r) parcial(tV - r); sig = (k + 1) % u.length; deco.marca(sig) }
      else if (k === 0 && tV > 8) { dice('Vuelta sin validar: faltan puertas', 2.2); nueva(); pasada = 0 } else if (k !== pasada && k !== 0 && (k > sig || sig === 0)) dice('Te has saltado una puerta. Pulsa Volver', 1.8) } u0 = u }
  const llega = () => { vueltas++; const t = tV, mejor = !record || t < record.t, d = record ? t - record.t : null; parc[0] = t; if (mejor) { graba.fin(); record = { t, p: parc.slice(), g: graba.texto() }; guardaRecord(C, record); rep = new Fantasma(record.g) } dice(mejor ? '¡Mejor vuelta! ' + reloj(t) : reloj(t) + '  ' + dif(d), 3); ponMejor(); nueva() }
  // ---- mandos ----
  const est = document.createElement('style'); est.textContent = CSS; document.head.append(est); const ui = document.createElement('div'); ui.id = 'cc'; ui.innerHTML = HTML; document.body.append(ui); document.body.classList.add('carrera')
  const $ = q => ui.querySelector(q), tactil = document.body.classList.contains('tactil'), mando = { giro: 0, gas: 0, freno: 0, derrape: false, turbo: false }, tec = new Set(), boton = {}, off = new AbortController(), con = { signal: off.signal }; let dedo = null, gx = 0, gt = 0; const REC = 54, curva = a => Math.pow(a, 1.25)                   // recorrido del pulgar hasta el tope, como en la palanca de andar
  $('.mq').textContent = tactil ? 'Gira con el pulgar izquierdo. Con el derecho, mantén «Acelerar» y deslízalo a «Derrape» en las curvas: sigue acelerando y carga el turbo. «Freno», ya parado, va marcha atrás.' : 'Flechas o W A S D para conducir. Espacio, derrapar. Mayúsculas, turbo. C, cámara. R, volver a la pista. P, pausa.'
  const izq = $('.izq'), bola = $('.guia b'); izq.addEventListener('pointerdown', e => { if (dedo) return; dedo = { id: e.pointerId, x: e.clientX, y: e.clientY }; izq.setPointerCapture(e.pointerId) }, con)
  izq.addEventListener('pointermove', e => { if (dedo?.id !== e.pointerId) return; let d = e.clientX - dedo.x; if (Math.abs(d) > REC) { dedo.x += d - Math.sign(d) * REC; d = Math.sign(d) * REC } const a = Math.abs(d) < 4 ? 0 : (Math.abs(d) - 4) / (REC - 4), dy = lim(e.clientY - dedo.y, -1, 1) * Math.min(Math.abs(e.clientY - dedo.y), Math.sqrt(REC * REC - d * d)); gx = Math.sign(d) * curva(a); bola.style.transform = `translate(${d * .72}px,${dy * .72}px)` }, con)
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) izq.addEventListener(t, e => { if (dedo?.id === e.pointerId) { dedo = null; gx = 0; bola.style.transform = '' } }, con)
  // el pulgar derecho puede deslizarse de un boton a otro sin levantarse
  const der = $('.der'), dedos = new Map(), pon = () => { for (const b of der.children) { const v = [...dedos.values()].includes(b); boton[b.dataset.m] = v; b.classList.toggle('on', v) } }, bajo = e => { let me = null, d0 = 26; for (const b of der.children) { const r = b.getBoundingClientRect(), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) - r.width / 2; if (d < d0) { d0 = d; me = b } } return me }
  der.addEventListener('pointerdown', e => { const b = bajo(e); if (!b) return; e.preventDefault(); der.setPointerCapture(e.pointerId); dedos.set(e.pointerId, b); pon() }, con); der.addEventListener('pointermove', e => { if (dedos.has(e.pointerId)) { const b = bajo(e); if (b && b !== dedos.get(e.pointerId)) { dedos.set(e.pointerId, b); pon() } } }, con)
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) der.addEventListener(t, e => { if (dedos.delete(e.pointerId)) pon() }, con)
  const suelta = () => { tec.clear(); dedos.clear(); dedo = null; gx = gt = 0; bola.style.transform = ''; for (const k in boton) boton[k] = false; for (const b of ui.querySelectorAll('.on')) b.classList.remove('on') }
  addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (/^(Arrow|Space)/.test(e.code) && !pausa && estado !== 'menu') e.preventDefault(); if (!e.repeat) { if (e.code === 'KeyC') hace('camara'); if (e.code === 'KeyR') hace('volver'); if (e.code === 'KeyP' || e.code === 'Escape') hace(estado === 'menu' ? e.code === 'Escape' ? 'salir' : '' : pausa ? 'seguir' : 'pausa') } tec.add(e.code) }, con)
  addEventListener('keyup', e => tec.delete(e.code), con); addEventListener('blur', suelta, con); document.addEventListener('visibilitychange', () => { if (document.hidden && !pausa) hace('pausa') }, con); ui.addEventListener('contextmenu', e => e.preventDefault(), con)
  ui.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) { hace(b.dataset.a); b.blur() } }, con)
  const lee = dt => { const k = (...a) => a.some(q => tec.has(q)), q = (k('ArrowRight', 'KeyD') ? 1 : 0) - (k('ArrowLeft', 'KeyA') ? 1 : 0), v = q ? (q * gt < 0 ? 7 : 2.3) : 6; gt += lim(q - gt, -v * dt, v * dt); mando.giro = lim(gx + Math.sign(gt) * (.35 * Math.abs(gt) + .65 * gt * gt), -1, 1);      // con teclas, un toque gira poco y mantenerla gira mas
    mando.freno = boton.freno || k('ArrowDown', 'KeyS') ? 1 : 0; mando.gas = !mando.freno && (boton.gas || boton.derrape || k('ArrowUp', 'KeyW')) ? 1 : 0; mando.derrape = !!boton.derrape || k('Space'); mando.turbo = !!boton.turbo || k('ShiftLeft', 'ShiftRight'); if (mando.turbo && !mando.freno) mando.gas = 1 }
  const msg = $('.msg'); let tm = 0; const dice = (t, s = .9) => { msg.textContent = t; msg.classList.add('v'); tm = s }
  // ---- marcador ----
  const reT = $('.reloj b'), reM = $('.reloj i'), reD = $('.dif'), gi = $('.giro'), giF = $('.giro svg'), giT = $('.giro span'), lie = $('.plano'), lg = lie.getContext('2d'), luces = $('.luces'); let base = null, aPx = null, td = 0
  const ponMejor = () => { reM.textContent = record ? 'Mejor ' + reloj(record.t) : 'Sin tiempo todavía' }, parcial = d => { reD.textContent = dif(d); reD.className = 'dif v ' + (d < .005 ? 'bien' : 'mal'); td = 1.8 }
  const pintaPlano = () => { base = document.createElement('canvas'); base.width = lie.width; base.height = lie.height; const g = base.getContext('2d'); g.lineJoin = 'round'; for (const [w, q] of [[13, '#2b2620cc'], [6, '#f6efe2']]) { g.lineWidth = w; g.strokeStyle = q; aPx = plano(C.p, base.width, base.height, g, 14); g.stroke() } const [x, y] = aPx(...C.p[0]); g.fillStyle = '#d8321f'; g.fillRect(x - 7, y - 7, 14, 14) }
  const dibCuenta = () => { luces.hidden = false; luces.textContent = cuenta > 0 ? Math.ceil(cuenta) : '¡Ya!' }
  const marcador = real => {
    reT.textContent = reloj(tV); if (td > 0 && (td -= real) <= 0) reD.classList.remove('v')
    lg.clearRect(0, 0, lie.width, lie.height); lg.drawImage(base, 0, 0); const pt = (x, z, r, q) => { const [a, b] = aPx(x, z); lg.beginPath(); lg.arc(a, b, r, 0, 6.29); lg.fillStyle = '#2b2620'; lg.fill(); lg.beginPath(); lg.arc(a, b, r - 2.5, 0, 6.29); lg.fillStyle = q; lg.fill() }; const q = deco.puertas[sig]; pt(q.x, q.z, 8, '#ff8a1f'); if (fant.g.visible) pt(fant.g.position.x, fant.g.position.z, 8, '#bfe6ff'); pt(p.x, p.z, 11, '#e2571e')
    let G = null, d = 0; for (const e of K.giros) if (idx <= e.fin && idx >= e.i) { G = e; d = 0; break } if (!G) { let me = 1e9; for (const e of K.giros) { const l = (K.S[e.i] - K.S[idx] + K.L) % K.L; if (l < me) { me = l; G = e } } d = me } gi.hidden = !G || d > 70; if (G) { giF.style.transform = `rotate(${lim(G.a, -2.6, 2.6)}rad)`; giT.textContent = d < 2 ? 'Ahora' : Math.round(d / 5) * 5 + ' m' }
  }
  // ---- menu ----
  const menu = $('.menu'), abreMenu = () => { estado = 'menu'; pausa = false; $('.pausa').hidden = true; menu.hidden = false; ui.classList.add('eligiendo'); suelta(); const L = $('.lista'); L.replaceChildren(...CIRCUITOS.map(q => { const b = document.createElement('button'), v = document.createElement('canvas'), t = document.createElement('span'), r = leeRecord(q); v.width = v.height = 132; const g = v.getContext('2d'); g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = '#8a3f26'; const f = plano(q.p, 132, 132, g, 10); g.stroke(); const [x, y] = f(...q.p[0]); g.fillStyle = '#2b2620'; g.fillRect(x - 6, y - 6, 12, 12); t.innerHTML = '<b></b><i></i><em></em>'; t.children[0].textContent = q.nombre; t.children[1].textContent = q.metros + ' m · ' + q.lema; t.children[2].textContent = r ? 'Tu mejor vuelta: ' + reloj(r.t) : 'Sin tiempo todavía'; b.append(v, t); b.onclick = () => { t.children[2].textContent = 'Preparando…'; setTimeout(() => { menu.hidden = true; ui.classList.remove('eligiendo'); carga(q.id); antes = null }, 60) }; return b })) }
  // ---- marcha ----
  let pausa = false, antes = null, resto = 0, dentro = false, robot = null, dirC = 0, distC = 1.7, altC = .8, corta = true, altS = 0, inter = 1, fov = 0
  let dirV = 0
  const ponPausa = v => { if (estado === 'menu') return; pausa = v; $('.pausa').hidden = !v; antes = null; suelta(); if (v) $('[data-a=seguir]').focus({ preventScroll: true }) }
  const hace = a => { if (a === 'salir') return cierra(); if (a === 'circuitos') return abreMenu(); if (estado === 'menu') return; if (a === 'camara' && !pausa) { dentro = !dentro; corta = true } if (a === 'volver' && !pausa && estado === 'corre') { c.pon(...c.vuelve()); idx = deco.puertas[pasada].i; u0 = null } if (a === 'pausa') ponPausa(true); if (a === 'seguir') ponPausa(false); if (a === 'otra') { empieza(); ponPausa(false) } }
  const quieto = { giro: 0, gas: 0, freno: 0, derrape: false, turbo: false }; let pc = 0
  const fisica = () => {
    if (estado === 'cuenta') { cuenta -= DT; c.paso(quieto); if (cuenta <= 0) { estado = 'corre'; ya = .8 } return }
    if (robot) robot(mando, c); c.paso(mando); tV += DT; graba.apunta(tV, c); if (++pc % 6 === 0) sigue(); puertas()
    for (const [q, v] of c.sucesos.splice(0)) { if (q === 'clavado' && v > .3) dice('¡Clavado! +turbo'); if (q === 'vuelve') { dice('A la última puerta'); u0 = null } }
  }; let ya = 0
  // ---- dibujo: la fisica usa el suelo suavizado, pero las ruedas se apoyan en el de verdad ----
  const p = new T.Vector3(), q = new T.Quaternion(), v1 = new T.Vector3(), v2 = new T.Vector3(), obj = new T.Vector3(), eul = new T.Euler(0, 0, 0, 'YXZ'), alt = [0, 0, 0, 0], ant = { x: 0, z: 0, vx: 0, vz: 0 }, vA = new T.Vector3(); let subeV = 0
  const dibuja = dt => {
    p.lerpVectors(c.pa, c.p, inter); q.slerpQuaternions(c.qa, c.q, inter); const u = v1.set(0, 1, 0).applyQuaternion(q), uy = Math.max(.5, u.y), gr = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y)), ax0 = -Math.sin(gr), az0 = -Math.cos(gr)
    // altura a la que tiene que ir el eje de cada rueda para que la goma no se meta en el escalon
    const aqui = Math.min(m.suelo(p.x, p.z), p.y - .03), vale = (s, x, z, y) => s < y + .16 && !m.detras(s, x, z, aqui); let falta = 0; const suelos = c.ruedas.map((o, i) => { v2.copy(o.l).applyQuaternion(q).add(p); let e = -1e9; for (const w of [-.018, .018]) for (const d of [-.05, -.034, -.017, 0, .017, .034, .05]) { const x = v2.x + ax0 * d - az0 * w, z = v2.z + az0 * d + ax0 * w, s0 = m.suelo(x, z), s = m.detras(s0, x, z, aqui) ? aqui : s0; if (s < v2.y + .16) e = Math.max(e, s + Math.sqrt(Math.max(0, .055 * .055 - d * d))) } if (e < -1e8) e = aqui + .055; falta = Math.max(falta, e - v2.y - .022); return [v2.y, e] })
    for (const d of [-.19, -.1, 0, .1, .18]) for (const w of [-.05, .05]) { v2.set(w, -.03, d).applyQuaternion(q).add(p); const s = m.suelo(v2.x, v2.z); if (vale(s, v2.x, v2.z, v2.y)) falta = Math.max(falta, s + .006 - v2.y) }
    subeV = Math.max(falta, subeV + (falta - subeV) * Math.min(1, dt * 9)); modelo.g.position.copy(p); modelo.g.position.y += subeV; modelo.g.quaternion.copy(q)
    suelos.forEach(([y, e], i) => { alt[i] = lim((e - y - subeV) / uy, -.075, .024) }); modelo.mueve(alt, -c.volante * .5, c.ruedas.map(o => o.gira)); modelo.roj.emissiveIntensity = mando.freno ? 2.2 : .35
    const ax = dt ? (c.v.x - vA.x) / dt : 0, az = dt ? (c.v.z - vA.z) / dt : 0; vA.copy(c.v); v2.set(ax, 0, az).applyQuaternion(q.clone().invert()); ant.vx += (-ant.x * 260 - ant.vx * 9 + v2.z * 1.3) * dt; ant.vz += (-ant.z * 260 - ant.vz * 9 + v2.x * 1.3) * dt; ant.x = lim(ant.x + ant.vx * dt, -.7, .7); ant.z = lim(ant.z + ant.vz * dt, -.7, .7); modelo.ant.rotation.set(ant.x, 0, ant.z)
    const s = m.suelo(p.x, p.z), h = Math.max(0, p.y - s - .09), e = .16, nx = m.suave(p.x - e, p.z) - m.suave(p.x + e, p.z), nz = m.suave(p.x, p.z - e) - m.suave(p.x, p.z + e); modelo.so.position.set(p.x, s + .008, p.z); v2.set(nx, 2 * e, nz).normalize(); modelo.so.quaternion.setFromUnitVectors(v1.set(0, 1, 0), v2).multiply(q2.setFromAxisAngle(v1.set(0, 1, 0), c.rumbo)); modelo.so.scale.setScalar(1 + h * .7); modelo.so.material.opacity = .85 / (1 + h * 3)
    camara(dt)
  }; const q2 = new T.Quaternion()
  const veTecho = v => { modelo.ant.visible = v; for (const o of modelo.te) o.visible = v }
  function camara(dt) {
    const rapido = lim(c.vel / TOPE, 0, 1), g = Math.atan2(-(v1.set(0, 0, -1).applyQuaternion(q)).x, -v1.z)
    if (dentro) {                                            // sobre el techo, mirando el morro: solo sigue una parte de los botes
      eul.setFromQuaternion(q); altS += (p.y - altS) * (corta ? 1 : Math.min(1, dt * 16)); altS = lim(altS, p.y - .05, p.y + .05); dirC = g; cam.position.set(p.x + Math.sin(g) * .2, altS + .215, p.z + Math.cos(g) * .2); cam.rotation.set(-.23 + eul.x * .4, g, eul.z * .22); veTecho(false)
      const t = m.libre(p.x, p.z, Math.sin(g), Math.cos(g), .3, .07); if (t < .2) { cam.position.x = p.x + Math.sin(g) * t; cam.position.z = p.z + Math.cos(g) * t }
    } else {
      veTecho(true); const vh = Math.hypot(c.v.x, c.v.z), rv = Math.atan2(-c.v.x, -c.v.z), dv = vh > 1.5 && c.vel > 0 ? giraA(rv - g) : 0, meta = g + dv * (c.derrapa ? .85 : .4)              // al derrapar mira por donde va, y se ve el costado
      if (corta) { dirC = meta; dirV = 0 } else { const w = 6.2, n = Math.max(1, Math.ceil(dt * 90)), h = dt / n; for (let k = 0; k < n; k++) { dirV += (giraA(meta - dirC) * w * w - 2 * w * (dirV - c.w.y * .7)) * h; dirV = lim(dirV, -4.2, 4.2); dirC += dirV * h } }                  // muelle: entra y sale del giro sin tirones
      const quiere = 1.75 + rapido * .35, sx = Math.sin(dirC), sz = Math.cos(dirC); const pr = m.pretiles.find(q => Math.hypot(p.x - q.x, p.z - q.z) < 4.5 && p.y > q.y - .35); m.vuela = !!pr; let l = m.libre(p.x, p.z, sx, sz, quiere + .3, .2) - .1; m.vuela = false; l = lim(l, .6, quiere)            // se acerca antes de llegar a la pared
      distC += (l - distC) * (corta ? 1 : Math.min(1, dt * (l < distC ? 9 : 2))); distC = Math.min(distC, l + .22); const sube = .95 + (quiere - distC) * .42
      altS += (p.y - altS) * (corta ? 1 : Math.min(1, dt * 9)); altC += (sube - altC) * (corta ? 1 : Math.min(1, dt * 5)); cam.position.set(p.x + sx * distC, altS + altC, p.z + sz * distC); cam.position.y = Math.max(cam.position.y, m.suelo(cam.position.x, cam.position.z) + .4); for (const q of m.pretiles) if (pr === q && Math.hypot(cam.position.x - q.x, cam.position.z - q.z) < 1.6) cam.position.y = Math.max(cam.position.y, q.y + .4)
      const ad = .75 * lim((distC - .45) / .9, 0, 1); obj.set(p.x - sx * ad, altS + .13 - (.75 - ad) * .3, p.z - sz * ad); v1.subVectors(obj, cam.position); cam.rotation.set(Math.atan2(v1.y, Math.hypot(v1.x, v1.z)), Math.atan2(-v1.x, -v1.z), 0)
    }
    const f = (innerWidth < innerHeight ? 74 : 60) + rapido * 5 + (c.echando ? 7 : 0); fov += (f - fov) * (corta ? 1 : Math.min(1, dt * 5)); if (Math.abs(cam.fov - fov) > .02) { cam.fov = fov; cam.updateProjectionMatrix() } corta = false
  }
  const nv = $('.vel b'), nt = $('.vel u'), bt = $('.tu'); let vv = -1
  const paso = (t, mudo) => {
    const real = antes === null ? 0 : (t - antes) / 1000; antes = t; if (estado === 'menu') { M.tiempo(Math.min(.05, real)); if (!mudo) M.dibuja(...M.sitio); return }
    if (real > 1.2 && !pausa) { ponPausa(true); return } if (pausa) { M.tiempo(Math.min(.05, real)); if (!mudo) M.dibuja(p.x, -p.z); return }        // el reloj es el de verdad, vaya como vaya el movil
    if (!robot) lee(real); resto += real; while (resto >= DT) { resto -= DT; fisica() } inter = resto / DT; if (tm > 0 && (tm -= real) <= 0) msg.classList.remove('v'); if (estado === 'cuenta') dibCuenta(); else if (ya > 0) { ya -= real; dibCuenta(); if (ya <= 0) luces.hidden = true }
    const k = Math.round(Math.max(0, Math.hypot(c.v.x, c.v.z)) * 3.6); if (k !== vv) nv.textContent = vv = k; nt.style.transform = `scaleX(${c.turbo.toFixed(3)})`; bt.dataset.n = c.turbo > .03 ? 1 : 0
    fant.g.visible = !!rep && estado === 'corre' && rep.en(tV, fant.g) && Math.hypot(fant.g.position.x - c.p.x, fant.g.position.z - c.p.z) > .5; deco.onda(t / 1000); dibuja(Math.min(.1, real)); if (!mudo) { marcador(real); M.tiempo(Math.min(.05, real)); M.dibuja(p.x, -p.z) }
  }
  const cierra = () => { off.abort(); ui.remove(); est.remove(); document.body.classList.remove('carrera'); quita(); S.remove(grupo); grupo.traverse(o => { o.geometry?.dispose(); if (o.material && !Array.isArray(o.material)) { o.material.map?.dispose(); o.material.dispose() } }); M.alSalir() }
  document.activeElement?.blur?.(); abreMenu()
  return { paso, cierra, prueba: { CIRCUITOS, carga: id => { menu.hidden = true; ui.classList.remove('eligiendo'); carga(id); antes = null }, corre: () => { cuenta = 0; estado = 'corre'; luces.hidden = true }, hazRobot, get c() { return c }, get m() { return m }, get K() { return K }, get pista() { return C.p }, get deco() { return deco }, mando, hace, robot: f => { robot = f }, vista: () => ({ dentro, dirC, distC }), cam, fisica, modelo, alt, sube: () => subeV, estado: () => ({ pausa, estado, sig, pasada, tV, vueltas, record, idx, fantasma: fant.g.visible }) } }
}
