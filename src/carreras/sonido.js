// Sonido: los motores salen de motores.mp3; lo demas se hace por codigo: derrape, golpes, turbo, estrellas y una melodia propia. Empieza apagado y solo se crea al encenderlo
import { arrancaMotor } from './motor.js'
import { LARGA } from './fisica.js'
import trozos from './trozos.js'
import mp3 from './motores.mp3?url'
export function sonido() {
  let motor = null, A = null, sal = null, mo = null, si = false, calla = true, ruido = null, suyo = null, antes = 0, iba = 0, simu = null, baja = null
  // los motores se bajan al encender el sonido; si falla la red, se vuelve a intentar
  const trae = async (Y, n) => { try { let b; if (mp3.startsWith('data:')) b = Uint8Array.from(atob(mp3.slice(mp3.indexOf(',') + 1)), c => c.charCodeAt(0)).buffer; else { const r = await fetch(mp3); if (!r.ok) throw Error(r.status); b = await r.arrayBuffer() } const audio = await Y.decodeAudioData(b);      /* en el archivo unico va dentro: sin pedirlo, que algunos visores no dejan */
    if (Y === A) simu = { audio, trozos } } catch { if (n && Y === A) { await new Promise(r => setTimeout(r, 2500)); return trae(Y, n - 1) } } }
  const arranca = () => {
    const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return false; A = new C(); sal = A.createGain(); sal.gain.value = 0; const co = A.createDynamicsCompressor(); sal.connect(co).connect(A.destination)
    ruido = A.createBuffer(1, A.sampleRate, A.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    const zumba = (tipo, f, q) => { const s = A.createBufferSource(), F = A.createBiquadFilter(), g = A.createGain(); s.buffer = ruido; s.loop = true; F.type = tipo; F.frequency.value = f; F.Q.value = q; g.gain.value = 0; s.connect(F).connect(g).connect(sal); s.start(); return { F, g } }
    mo = { goma: hazGoma(), chi: zumba('bandpass', 1500, 1.4), aire: zumba('bandpass', 700, .8), suelo: zumba('lowpass', 420, .4) }; baja = trae(A, 3); return true }
  const sube = (p, v, s = .05) => p.setTargetAtTime(v, A.currentTime, s)
  const nota = (f, t, d, v = .16, tipo = 'triangle') => { const o = A.createOscillator(), g = A.createGain(), t0 = A.currentTime + t; o.type = tipo; o.frequency.value = f; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + .012); g.gain.exponentialRampToValueAtTime(.0008, t0 + d); o.connect(g).connect(sal); o.start(t0); o.stop(t0 + d + .03) }
  const tris = (f, d, v) => { const s = A.createBufferSource(), F = A.createBiquadFilter(), g = A.createGain(), t = A.currentTime; s.buffer = ruido; F.type = 'bandpass'; F.frequency.value = f; F.Q.value = .7; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(F).connect(g).connect(sal); s.start(t, Math.random() * .4, d + .05) }
  // la goma: un chillido con temblor, mas ronco cuanto mas grande la rueda, y el roce de debajo; en tierra solo rasca y en mojado sisea
  const VOZ = { deportivo: [1060, 1], utilitario: [980, .85], camion: [610, 1], trueno: [430, .8], chispas: [520, .8], cosechadora: [400, .75] }
  const hazGoma = () => { const bp = A.createBiquadFilter(), g = A.createGain(), tiembla = A.createBufferSource(), lp = A.createBiquadFilter(), hondo = A.createGain(), O = [1, 1.013, 1.52].map((k, i) => { const o = A.createOscillator(), v = A.createGain(); o.type = i < 2 ? 'sawtooth' : 'triangle'; v.gain.value = [.5, .42, .3][i]; o.connect(v).connect(bp); hondo.connect(o.detune); o.start(); return [o, k] }); bp.type = 'bandpass'; bp.Q.value = 2.6; g.gain.value = 0; tiembla.buffer = ruido; tiembla.loop = true; tiembla.playbackRate.value = .35; lp.type = 'lowpass'; lp.frequency.value = 22; hondo.gain.value = 1500; tiembla.connect(lp).connect(hondo); tiembla.start(); bp.connect(g).connect(sal); return { O, bp, g } }
  // q: { freno, tierra, moja }
  const chirria = (c, v, aire, q, G) => { const vel = c.vel, f = q.freno && vel > (G ? 1.2 : .9) && !aire ? Math.min(1, .35 + vel / (G ? 9 : 7)) : 0, d = c.derrapa && !aire ? Math.min(1, .55 + v / 14) : 0, k = Math.max(f, d), [h, m] = VOZ[motor?.id] || [900, 1], F = h * (G ? .72 : 1) * (.82 + Math.min(.3, v * .03) + (d > f ? .07 * Math.sin(A.currentTime * 7) : 0)), seco = q.tierra ? 0 : q.moja ? .25 : 1
    for (const [o, r] of mo.goma.O) sube(o.frequency, F * r, .04); sube(mo.goma.bp.frequency, F * 1.5, .04); sube(mo.goma.g.gain, k * m * seco * .62, k ? .025 : .05); sube(mo.chi.g.gain, k * (q.tierra ? .75 : q.moja ? .5 : .26), k ? .03 : .06); sube(mo.chi.F.frequency, q.tierra ? 620 + v * 40 : q.moja ? 2600 : 1250 + v * 60) }
  const suena = () => si && !calla && A
  return {
    get si() { return si }, get A() { return A }, get sal() { return sal }, get mo() { return mo },
    pon(v) { if (v && !A && !arranca()) return false; si = v; if (A) { if (v) A.resume?.(); sube(sal.gain, v && !calla ? .5 : 0, .03) } return si },
    motor(t) { motor = { id: t.id, tope: t.mini.tope, topeG: t.tope || 8 }; antes = 0 },
    calla(v) { if (v === calla) return; calla = v; if (A) sube(sal.gain, si && !v ? .5 : 0, .04) },
    paso(c, gas, tono = .72, q = {}) { if (!suena()) return; const deruedas = () => { const v = Math.abs(c.vel), aire = c.aire > .08; chirria(c, v, aire, q, tono < .5); sube(mo.aire.g.gain, c.echando ? .3 : 0, .08); sube(mo.suelo.g.gain, aire ? 0 : Math.min(.16, v * .017), .06) }
      if (!simu || !motor) return deruedas()
      const t = A.currentTime, dt = Math.min(.1, Math.max(0, t - antes)), G = tono < .5, v = Math.abs(c.vel) / (G ? motor.topeG : motor.tope); antes = t; suyo ||= arrancaMotor(A, sal); suyo.pon(motor.id, simu); const que = suyo.paso(v, gas || c.vel < -.3, c.aire > .08, !!c.echando, dt, t, G ? .82 : 1, !G && c.larga > 0 ? LARGA / motor.tope : 0) // marcha atras tambien es con gas
      if (que === 'cambio') tris(1400, .03, .1); else if (que === 'larga') { tris(900, .05, .5); tris(2400, .16, .28); nota(95, 0, .09, .5, 'sine') } else if (que === 'petardeo') { tris(520, .07, .5); tris(1900, .03, .22) } if (suyo.E.frenos) { iba = Math.max(iba - dt * .25, v); if (v < .05 && iba > .3) { iba = 0; tris(3200, .55, .3) } } deruedas() }, // el camion, al pararse, suelta el aire de los frenos
    golpe(f) { if (!suena()) return; const s = A.createBufferSource(), F = A.createBiquadFilter(), g = A.createGain(), t = A.currentTime, v = Math.min(.8, .15 + f * .12); s.buffer = ruido; F.type = 'lowpass'; F.frequency.value = 500 + f * 160; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .16); s.connect(F).connect(g).connect(sal); s.start(t, Math.random() * .7, .2); nota(85, 0, .16, v * .7, 'sine') },
    // paredes que se caen: el golpe sordo, el retumbar y los cascotes que van cayendo. f, de 0 a 1,5
    derrumbe(f) { if (!suena()) return; f = Math.min(1.5, f); const t = A.currentTime, d = .35 + f * 1.5, tira = (tipo, fr, fr2, q, v, t0, dur, sube) => { const s = A.createBufferSource(), F = A.createBiquadFilter(), g = A.createGain(); s.buffer = ruido; s.loop = true; F.type = tipo; F.Q.value = q; F.frequency.setValueAtTime(fr, t0); F.frequency.exponentialRampToValueAtTime(fr2, t0 + dur); g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(v * 1.6, t0 + sube); g.gain.exponentialRampToValueAtTime(.0008, t0 + dur); s.connect(F).connect(g).connect(sal); s.start(t0, Math.random() * .9); s.stop(t0 + dur + .05) }
      nota(62, 0, .3 + f * .25, .5 + f * .3, 'sine'); tira('lowpass', 900 + f * 700, 90, .6, .55 + f * .45, t, d, .012); tira('bandpass', 420, 160, .7, .3 + f * .5, t + .04, d * 1.15, .12); const n = Math.round(3 + f * 15); for (let i = 0; i < n; i++) { const a = Math.pow(Math.random(), 1.4) * d * 1.15; tira('bandpass', 350 + Math.random() * 1500, 180, 2.2, (.16 + Math.random() * .4) * Math.min(1, f + .3) * (1 - a / d * .55), t + .05 + a, .05 + Math.random() * .1, .004) } },
    // chapa, hierro o madera: silla que sale volando, farola que cae, banco que cruje
    trasto(q, f) { if (!suena()) return; f = Math.min(1.4, f); if (q === 'madera') { tris(420, .12, .55 * f); tris(1100, .05, .3 * f); nota(140, 0, .1, .22 * f, 'sine'); return } const h = q === 'hierro', b = h ? 210 : 640 + Math.random() * 380; tris(h ? 900 : 2600, h ? .12 : .06, .4 * f); for (const [k, d, v] of [[1, .5, 1], [2.76, .34, .6], [5.4, .2, .4], [8.9, .1, .25]]) nota(b * k * (.98 + Math.random() * .04), 0, d * (h ? 1.6 : .5), .13 * f * v, 'sine'); if (h) nota(70, 0, .25, .4 * f, 'sine') },
    estrella() { if (suena()) { nota(1175, 0, .12); nota(1760, .07, .25) } },
    pita(alto) { if (suena()) nota(alto ? 880 : 440, 0, alto ? .5 : .16, .2, 'square') },
    puerta(bien) { if (suena()) nota(bien ? 990 : 660, 0, .14, .12) },
    record() { if (suena()) [[523, 0], [659, .13], [784, .26], [1047, .39], [880, .59], [1047, .72], [1319, .85]].forEach(([f, t], i) => { nota(f, t, i === 6 ? .9 : .22, .17); nota(f / 2, t, i === 6 ? .9 : .2, .1, 'sine') }) },
    get simu() { return simu }, get suyo() { return suyo }, listo: () => baja,
    cierra() { si = false; simu = null; suyo = null; A?.close?.(); A = null }
  }
}
