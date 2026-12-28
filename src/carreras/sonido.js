// Sonido hecho por codigo: motor, derrape, golpes, turbo, estrellas y una melodia propia. Empieza apagado y solo se crea al encenderlo
export function sonido() {
  let A = null, sal = null, mo = null, si = false, calla = true, ruido = null
  const fuente = (tipo, f, g0, a) => { const o = A.createOscillator(), g = A.createGain(); o.type = tipo; o.frequency.value = f; g.gain.value = g0; o.connect(g).connect(a); o.start(); return { o, g } }
  const arranca = () => {
    const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return false; A = new C(); sal = A.createGain(); sal.gain.value = 0; const co = A.createDynamicsCompressor(); sal.connect(co).connect(A.destination)
    ruido = A.createBuffer(1, A.sampleRate, A.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    const fil = A.createBiquadFilter(), gm = A.createGain(); fil.type = 'lowpass'; fil.frequency.value = 900; gm.gain.value = 0; fil.connect(gm).connect(sal); const a = fuente('sawtooth', 90, .5, fil), b = fuente('square', 180, .22, fil), c = fuente('triangle', 540, .12, fil)
    const zumba = (tipo, f, q) => { const s = A.createBufferSource(), F = A.createBiquadFilter(), g = A.createGain(); s.buffer = ruido; s.loop = true; F.type = tipo; F.frequency.value = f; F.Q.value = q; g.gain.value = 0; s.connect(F).connect(g).connect(sal); s.start(); return { F, g } }
    mo = { a, b, c, fil, gm, chi: zumba('bandpass', 1500, 5), aire: zumba('bandpass', 700, .8), suelo: zumba('lowpass', 420, .4) }; return true }
  const sube = (p, v, s = .05) => p.setTargetAtTime(v, A.currentTime, s)
  const nota = (f, t, d, v = .16, tipo = 'triangle') => { const o = A.createOscillator(), g = A.createGain(), t0 = A.currentTime + t; o.type = tipo; o.frequency.value = f; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + .012); g.gain.exponentialRampToValueAtTime(.0008, t0 + d); o.connect(g).connect(sal); o.start(t0); o.stop(t0 + d + .03) }
  const suena = () => si && !calla && A
  return {
    get si() { return si }, get A() { return A }, get mo() { return mo },
    pon(v) { if (v && !A && !arranca()) return false; si = v; if (A) { if (v) A.resume?.(); sube(sal.gain, v && !calla ? .5 : 0, .03) } return si },
    calla(v) { if (v === calla) return; calla = v; if (A) sube(sal.gain, si && !v ? .5 : 0, .04) },
    paso(c, gas, tono = .72) { if (!suena()) return; const v = Math.abs(c.vel), aire = c.aire > .08, r = aire && gas ? 11 : v, f0 = 62 + r * 34 + (gas ? 14 : 0) + (c.echando ? 45 : 0), f = f0 * tono; sube(mo.a.o.frequency, f); sube(mo.b.o.frequency, f * 2.01); sube(mo.c.o.frequency, f * 6.1); sube(mo.fil.frequency, 500 + r * 130 + (gas ? 700 : 0)); sube(mo.gm.gain, .07 + Math.min(.1, r * .011) + (gas ? .05 : 0))
      sube(mo.chi.g.gain, c.derrapa && !aire ? .2 : 0, .04); sube(mo.chi.F.frequency, 1250 + v * 60); sube(mo.aire.g.gain, c.echando ? .3 : 0, .08); sube(mo.suelo.g.gain, aire ? 0 : Math.min(.16, v * .017), .06) },
    golpe(f) { if (!suena()) return; const s = A.createBufferSource(), F = A.createBiquadFilter(), g = A.createGain(), t = A.currentTime, v = Math.min(.8, .15 + f * .12); s.buffer = ruido; F.type = 'lowpass'; F.frequency.value = 500 + f * 160; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .16); s.connect(F).connect(g).connect(sal); s.start(t, Math.random() * .7, .2); nota(85, 0, .16, v * .7, 'sine') },
    // paredes que se caen: el golpe sordo, el retumbar y los cascotes que van cayendo. f, de 0 a 1,5
    derrumbe(f) { if (!suena()) return; f = Math.min(1.5, f); const t = A.currentTime, d = .35 + f * 1.5, tira = (tipo, fr, fr2, q, v, t0, dur, sube) => { const s = A.createBufferSource(), F = A.createBiquadFilter(), g = A.createGain(); s.buffer = ruido; s.loop = true; F.type = tipo; F.Q.value = q; F.frequency.setValueAtTime(fr, t0); F.frequency.exponentialRampToValueAtTime(fr2, t0 + dur); g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + sube); g.gain.exponentialRampToValueAtTime(.0008, t0 + dur); s.connect(F).connect(g).connect(sal); s.start(t0, Math.random() * .9); s.stop(t0 + dur + .05) }
      nota(62, 0, .3 + f * .25, .5 + f * .3, 'sine'); tira('lowpass', 900 + f * 700, 90, .6, .55 + f * .45, t, d, .012); tira('bandpass', 420, 160, .7, .3 + f * .5, t + .04, d * 1.15, .12); const n = Math.round(3 + f * 15); for (let i = 0; i < n; i++) { const a = Math.pow(Math.random(), 1.4) * d * 1.15; tira('bandpass', 350 + Math.random() * 1500, 180, 2.2, (.16 + Math.random() * .4) * Math.min(1, f + .3) * (1 - a / d * .55), t + .05 + a, .05 + Math.random() * .1, .004) } },
    estrella() { if (suena()) { nota(1175, 0, .12); nota(1760, .07, .25) } },
    pita(alto) { if (suena()) nota(alto ? 880 : 440, 0, alto ? .5 : .16, .2, 'square') },
    puerta(bien) { if (suena()) nota(bien ? 990 : 660, 0, .14, .12) },
    record() { if (suena()) [[523, 0], [659, .13], [784, .26], [1047, .39], [880, .59], [1047, .72], [1319, .85]].forEach(([f, t], i) => { nota(f, t, i === 6 ? .9 : .22, .17); nota(f / 2, t, i === 6 ? .9 : .2, .1, 'sine') }) },
    cierra() { si = false; A?.close?.(); A = null }
  }
}
