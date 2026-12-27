// Coche teledirigido. Fase 1: el coche y la calle Mayor
import * as T from 'three'
import { prestado } from './mapa.js'
import { Coche, DT, TOPE } from './fisica.js'
import { hazCoche } from './coche.js'
import { GUIA, centra, idaYVuelta } from './trazados.js'
import { CSS, HTML } from './estilo.js'
import { robot as hazRobot } from './robot.js'
const lim = (v, a, b) => v < a ? a : v > b ? b : v, giraA = a => ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI
let m = null                                                 // el suelo se prepara una sola vez
export function abre(M) {
  const xs = GUIA.map(p => p[0]), zs = GUIA.map(p => -p[1]); m ??= prestado(M, [Math.min(...xs) - 24, Math.max(...xs) + 24, Math.min(...zs) - 24, Math.max(...zs) + 24])
  const { S, cam } = M, eje = centra(m, GUIA), pista = idaYVuelta(m, eje), grupo = new T.Group(), modelo = hazCoche(), c = new Coche(m); S.add(grupo); grupo.add(modelo.g, modelo.so)
  const cerca = (x, z) => { let k = 0, me = 1e9; for (let i = 0; i < pista.length; i++) { const d = Math.hypot(pista[i][0] - x, pista[i][1] - z); if (d < me) { me = d; k = i } } return k }
  const cercaE = (x, z) => { let k = 0, me = 1e9; eje.forEach((e, i) => { const d = Math.hypot(e[0] - x, e[1] - z); if (d < me) { me = d; k = i } }); return k }
  const rumboEn = i => { const a = pista[i % pista.length], b = pista[(i + 2) % pista.length]; return Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])) }
  // ---- rampa de tablones ----
  m.quita(); { const i = eje.findIndex(p => p[0] > 88), a = eje[i], b = eje[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), fx = (b[0] - a[0]) / l, fz = (b[1] - a[1]) / l, r = m.pon({ x: a[0] - fz * .8, z: a[1] + fx * .8, fx, fz, largo: 2.6, ancho: 1.5, alto: .5 }), g = new T.Group(), ma = ['#a9824f', '#9a7443', '#b48d5a'].map(q => new T.MeshStandardMaterial({ color: q, roughness: .85 })), n = 16, an = Math.atan2(r.alto, r.largo), pl = Math.hypot(r.alto, r.largo) / n
    for (let k = 0; k < n; k++) { const t = new T.Mesh(new T.BoxGeometry(r.ancho, .024, pl - .008), ma[k * 7 % 3]); t.position.set(0, (k + .5) / n * r.alto - .014, -(k + .5) / n * r.largo); t.rotation.x = an; g.add(t) }
    for (const s of [-1, 1]) { for (const u of [.45, .72, .98]) { const h = r.alto * u - .03, t = new T.Mesh(new T.BoxGeometry(.05, h + .1, .05), ma[1]); t.position.set(s * (r.ancho / 2 - .05), h / 2 - .05, -u * r.largo); g.add(t) } const t = new T.Mesh(new T.BoxGeometry(.03, .06, Math.hypot(r.alto, r.largo) - .3), ma[1]); t.position.set(s * (r.ancho / 2 - .02), r.alto / 2 - .055, -r.largo / 2 - .1); t.rotation.x = an; g.add(t) }
    const br = new T.Mesh(new T.BoxGeometry(r.ancho, .07, .012), new T.MeshStandardMaterial({ color: '#f0ead9', roughness: .6 })); br.position.set(0, r.alto - .06, -r.largo - .008); g.add(br); g.position.set(r.x, r.y, r.z); g.rotation.y = Math.atan2(-fx, -fz); grupo.add(g) }
  // ---- mandos ----
  const est = document.createElement('style'); est.textContent = CSS; document.head.append(est); const ui = document.createElement('div'); ui.id = 'cc'; ui.innerHTML = HTML; document.body.append(ui); document.body.classList.add('carrera')
  const $ = q => ui.querySelector(q), tactil = document.body.classList.contains('tactil'), mando = { giro: 0, gas: 0, freno: 0, derrape: false, turbo: false }, tec = new Set(), boton = {}, off = new AbortController(), con = { signal: off.signal }; let dedo = null, gx = 0
  $('.mq').textContent = tactil ? 'Gira con el pulgar izquierdo. Con el derecho, mantén «Acelerar» y deslízalo a «Derrape» en las curvas: sigue acelerando y carga el turbo. «Freno», ya parado, va marcha atrás.' : 'Flechas o W A S D para conducir. Espacio, derrapar. Mayúsculas, turbo. C, cámara. R, volver a la pista. P, pausa.'
  const izq = $('.izq'), bola = $('.guia b'); izq.addEventListener('pointerdown', e => { if (dedo) return; dedo = { id: e.pointerId, x: e.clientX }; izq.setPointerCapture(e.pointerId) }, con)
  izq.addEventListener('pointermove', e => { if (dedo?.id !== e.pointerId) return; let d = e.clientX - dedo.x; if (Math.abs(d) > 52) { dedo.x += d - Math.sign(d) * 52; d = Math.sign(d) * 52 } const a = Math.abs(d) < 4 ? 0 : (Math.abs(d) - 4) / 48; gx = Math.sign(d) * Math.pow(a, 1.25); bola.style.transform = `translateX(${d * .85}px)` }, con)
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) izq.addEventListener(t, e => { if (dedo?.id === e.pointerId) { dedo = null; gx = 0; bola.style.transform = '' } }, con)
  // el pulgar derecho puede deslizarse de un boton a otro sin levantarse
  const der = $('.der'), dedos = new Map(), pon = () => { for (const b of der.children) { const v = [...dedos.values()].includes(b); boton[b.dataset.m] = v; b.classList.toggle('on', v) } }, bajo = e => { let me = null, d0 = 26; for (const b of der.children) { const r = b.getBoundingClientRect(), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) - r.width / 2; if (d < d0) { d0 = d; me = b } } return me }
  der.addEventListener('pointerdown', e => { const b = bajo(e); if (!b) return; e.preventDefault(); der.setPointerCapture(e.pointerId); dedos.set(e.pointerId, b); pon() }, con); der.addEventListener('pointermove', e => { if (dedos.has(e.pointerId)) { const b = bajo(e); if (b && b !== dedos.get(e.pointerId)) { dedos.set(e.pointerId, b); pon() } } }, con)
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) der.addEventListener(t, e => { if (dedos.delete(e.pointerId)) pon() }, con)
  const suelta = () => { tec.clear(); dedos.clear(); dedo = null; gx = 0; bola.style.transform = ''; for (const k in boton) boton[k] = false; for (const b of ui.querySelectorAll('.on')) b.classList.remove('on') }
  addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (/^(Arrow|Space)/.test(e.code) && !pausa) e.preventDefault(); if (!e.repeat) { if (e.code === 'KeyC') hace('camara'); if (e.code === 'KeyR') hace('volver'); if (e.code === 'KeyP' || e.code === 'Escape') hace(pausa ? 'seguir' : 'pausa') } tec.add(e.code) }, con)
  addEventListener('keyup', e => tec.delete(e.code), con); addEventListener('blur', suelta, con); document.addEventListener('visibilitychange', () => { if (document.hidden && !pausa) hace('pausa') }, con); ui.addEventListener('contextmenu', e => e.preventDefault(), con)
  ui.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) { hace(b.dataset.a); b.blur() } }, con)
  const lee = () => { const k = (...a) => a.some(q => tec.has(q)); mando.giro = lim(gx + (k('ArrowRight', 'KeyD') ? 1 : 0) - (k('ArrowLeft', 'KeyA') ? 1 : 0), -1, 1); mando.freno = boton.freno || k('ArrowDown', 'KeyS') ? 1 : 0; mando.gas = !mando.freno && (boton.gas || boton.derrape || k('ArrowUp', 'KeyW')) ? 1 : 0; mando.derrape = !!boton.derrape || k('Space'); mando.turbo = !!boton.turbo || k('ShiftLeft', 'ShiftRight'); if (mando.turbo && !mando.freno) mando.gas = 1 }
  const msg = $('.msg'); let tm = 0; const dice = (t, s = .9) => { msg.textContent = t; msg.classList.add('v'); tm = s }
  // ---- marcha ----
  let pausa = false, antes = null, resto = 0, dentro = false, ultimo = 0, robot = null, dirC = 0, distC = 1.7, altC = .8, corta = true, altS = 0, inter = 1, fov = 0
  const sale = i => { const r = pista[i], p = eje[cercaE(r[0], r[1])]; c.pon(p[0], p[1], rumboEn(i)); corta = true }
  c.vuelve = () => { corta = true; const e = eje[cercaE(...pista[ultimo])]; return [e[0], e[1], rumboEn(ultimo)] }; c.meta = () => rumboEn(cerca(c.p.x, c.p.z))
  const ponPausa = v => { pausa = v; $('.pausa').hidden = !v; antes = null; suelta(); if (v) $('[data-a=seguir]').focus({ preventScroll: true }) }
  const hace = a => { if (a === 'camara' && !pausa) { dentro = !dentro; corta = true } if (a === 'volver' && !pausa) { const u = c.vuelve(); c.pon(...u) } if (a === 'pausa') ponPausa(true); if (a === 'seguir') ponPausa(false); if (a === 'otra') { sale(3); ultimo = 3; ponPausa(false) } if (a === 'salir') cierra() }
  const fisica = () => {
    if (robot) robot(mando, c); c.paso(mando); const i = cerca2(); if (c.toca !== 0 && c.vel > 2 && c.u.y > .9) ultimo = i
    for (const [q, v] of c.sucesos.splice(0)) { if (q === 'clavado' && v > .3) dice('¡Clavado! +turbo'); if (q === 'vuelve') dice('A la pista') }
  }; let pc = 0; const cerca2 = () => { if (++pc % 12) return ultimo; const i = cerca(c.p.x, c.p.z), a = giraA(rumboEn(i) - c.rumbo); if (Math.abs(a) < 1.2 && Math.hypot(pista[i][0] - c.p.x, pista[i][1] - c.p.z) < 1.6) return i; return ultimo }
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
      dirC = corta ? meta : dirC + lim(giraA(meta - dirC) * Math.min(1, dt * 5.5), -3.4 * dt, 3.4 * dt)
      const quiere = 1.75 + rapido * .35, sx = Math.sin(dirC), sz = Math.cos(dirC); let l = m.libre(p.x, p.z, sx, sz, quiere + .3, .2) - .1; l = lim(l, .6, quiere)            // se acerca antes de llegar a la pared
      distC += (l - distC) * (corta ? 1 : Math.min(1, dt * (l < distC ? 11 : 2.2))); distC = Math.min(distC, l + .12); const sube = .95 + (quiere - distC) * .42
      altS += (p.y - altS) * (corta ? 1 : Math.min(1, dt * 9)); altC += (sube - altC) * (corta ? 1 : Math.min(1, dt * 5)); cam.position.set(p.x + sx * distC, altS + altC, p.z + sz * distC); cam.position.y = Math.max(cam.position.y, m.suelo(cam.position.x, cam.position.z) + .4)
      const ad = .75 * lim((distC - .45) / .9, 0, 1); obj.set(p.x - sx * ad, altS + .13 - (.75 - ad) * .3, p.z - sz * ad); v1.subVectors(obj, cam.position); cam.rotation.set(Math.atan2(v1.y, Math.hypot(v1.x, v1.z)), Math.atan2(-v1.x, -v1.z), 0)
    }
    const f = (innerWidth < innerHeight ? 74 : 60) + rapido * 5 + (c.echando ? 7 : 0); fov += (f - fov) * (corta ? 1 : Math.min(1, dt * 5)); if (Math.abs(cam.fov - fov) > .02) { cam.fov = fov; cam.updateProjectionMatrix() } corta = false
  }
  const nv = $('.vel b'), nt = $('.vel u'), bt = $('.tu'); let vv = -1
  const paso = (t, mudo) => {
    if (antes === null) { antes = t; if (!mudo) { inter = 1; dibuja(0); M.dibuja(p.x, -p.z) } return } const real = (t - antes) / 1000; antes = t; if (real > 1.2 && !pausa) { ponPausa(true); return } if (pausa) { M.tiempo(Math.min(.05, real)); if (!mudo) M.dibuja(p.x, -p.z); return }        // el reloj es el de verdad, vaya como vaya el movil
    if (!robot) lee(); resto += real; while (resto >= DT) { resto -= DT; fisica() } inter = resto / DT; if (tm > 0 && (tm -= real) <= 0) msg.classList.remove('v')
    const k = Math.round(Math.max(0, Math.hypot(c.v.x, c.v.z)) * 3.6); if (k !== vv) nv.textContent = vv = k; nt.style.transform = `scaleX(${c.turbo.toFixed(3)})`; bt.dataset.n = c.turbo > .03 ? 1 : 0
    dibuja(Math.min(.1, real)); M.tiempo(Math.min(.05, real)); if (!mudo) M.dibuja(p.x, -p.z)
  }
  const cierra = () => { off.abort(); ui.remove(); est.remove(); document.body.classList.remove('carrera'); S.remove(grupo); grupo.traverse(o => { o.geometry?.dispose(); if (o.material && !Array.isArray(o.material)) { o.material.map?.dispose(); o.material.dispose() } }); m.quita(); M.alSalir() }
  document.activeElement?.blur?.(); sale(3); ultimo = 3; dice(tactil ? 'Mantén «Acelerar» para salir' : 'W o flecha arriba para acelerar', 2.6)
  return { paso, cierra, prueba: { hazRobot, c, m, pista, eje, mando, hace, robot: f => { robot = f }, vista: () => ({ dentro, dirC, distC }), sale, cam, fisica, modelo, alt, sube: () => subeV, estado: () => ({ pausa }) } }
}
