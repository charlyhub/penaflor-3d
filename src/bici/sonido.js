// Sonido de «Pillar en bici», hecho por codigo: rodar, aire, carraca al dejar de pedalear, golpes y avisos. Empieza encendido: oir a la otra bici es parte del juego
import mp3 from './gritos.mp3?url'
// trozos de gritos.mp3: [donde empieza, lo que dura], en segundos
const GRITOS = { susto: [[0.09, 1.43], [1.62, 1.361], [3.081, 1.15], [4.331, 1.239], [5.67, 1.1]], golpe: [[6.87, 0.373], [7.344, 0.729], [8.173, 0.694]], caida: [[8.967, 1.175]] }
export function sonido() {
  let A = null, sal, ru, suelo, aire, otra, otraP, si = false, toc = 0, toc2 = 0
  const crea = () => { const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return false; A = new C(); sal = A.createGain(); sal.gain.value = 0; sal.connect(A.createDynamicsCompressor()).connect(A.destination); ru = A.createBuffer(1, A.sampleRate, A.sampleRate); const d = ru.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    const z = (t, f, a = sal) => { const s = A.createBufferSource(), F = A.createBiquadFilter(), g = A.createGain(); s.buffer = ru; s.loop = true; F.type = t; F.frequency.value = f; g.gain.value = 0; s.connect(F).connect(g).connect(a); s.start(); return g }; suelo = z('lowpass', 380); aire = z('bandpass', 800); otraP = A.createStereoPanner(); otraP.connect(sal); otra = z('bandpass', 620, otraP); trae(3); return true }
  const nota = (f, t, d, v = .16, tipo = 'triangle', a = sal) => { const o = A.createOscillator(), g = A.createGain(), t0 = A.currentTime + t; o.type = tipo; o.frequency.value = f; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + .012); g.gain.exponentialRampToValueAtTime(.0008, t0 + d); o.connect(g).connect(a); o.start(t0); o.stop(t0 + d + .03) }
  const tris = (f, d, v, a = sal) => { const s = A.createBufferSource(), F = A.createBiquadFilter(), g = A.createGain(), t = A.currentTime; s.buffer = ru; F.type = 'bandpass'; F.frequency.value = f; F.Q.value = .8; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(F).connect(g).connect(a); s.start(t, Math.random() * .4, d + .05) }
  // los gritos son grabaciones de personas, de uso libre (CC0; ver FUENTES.md), todas seguidas en gritos.mp3. Se bajan al encender el sonido; si falla la red, se vuelve a intentar
  let voces = null; const trae = async n => { const Y = A; try { let b; if (mp3.startsWith('data:')) b = Uint8Array.from(atob(mp3.slice(mp3.indexOf(',') + 1)), c => c.charCodeAt(0)).buffer; else { const r = await fetch(mp3); if (!r.ok) throw Error(r.status); b = await r.arrayBuffer() } const v = await Y.decodeAudioData(b); if (Y === A) voces = v } catch { if (n && Y === A) { await new Promise(r => setTimeout(r, 2500)); return trae(n - 1) } } }
  let sonando = null; const turno = {}, calla = () => { if (!sonando) return; const { s, g } = sonando, t = A.currentTime; sonando = null; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .02); s.stop(t + .12) }
  const grito = ([t, d], k, lado, voz) => { calla(); const s = A.createBufferSource(), g = A.createGain(), p = A.createStereoPanner(); s.buffer = voces; s.playbackRate.value = voz * (.97 + Math.random() * .06); g.gain.value = k * 1.15; p.pan.value = lado * .85; s.connect(g).connect(p).connect(sal); s.start(0, t, d); const yo = sonando = { s, g }; s.onended = () => { p.disconnect(); if (sonando === yo) sonando = null } }
  return {
    // q: susto, golpe o caida; k: volumen; voz: 1, tal cual; mas, mas aguda. Un grito corta al anterior. Devuelve lo que dura
    grita(q, k, lado = 0, voz = 1) { const L = GRITOS[q], V = L[turno[q] = ((turno[q] ?? Math.floor(Math.random() * L.length)) + 1) % L.length]; if (si && voces && k > 0) grito(V, k, lado, voz); return V[1] / voz },
    get si() { return si }, pon(v) { if (v && !A && !crea()) return false; si = v; if (A) { if (v) A.resume?.(); sal.gain.setTargetAtTime(v ? .5 : 0, A.currentTime, .03) } return si },
    paso(b, dt) { if (!si) return; const v = Math.abs(b.v), t = A.currentTime; suelo.gain.setTargetAtTime(Math.min(.3, v * .03), t, .06); aire.gain.setTargetAtTime(b.esprinta ? .16 : v * .008, t, .1); if (!b.pedalea && v > .8 && (toc += v * dt * 2.4) > 1) { toc = 0; tris(3600, .012, .22) } },
    // la otra bici: cadena y ruedas, mas fuerte cuanto mas cerca y por el lado por el que va
    cerca(o, d, lado, dt) { if (!si) return; const k = Math.max(0, 1 - d / 38) ** 1.6; otraP.pan.setTargetAtTime(lado * .9, A.currentTime, .06); otra.gain.setTargetAtTime(k * Math.min(.5, o.v * .06), A.currentTime, .06); if (k > 0 && o.v > .5 && (toc2 += dt * Math.max(3, o.v * 1.3)) > 1) { toc2 = 0; tris(o.marcas & 4 ? 1900 : 3600, .03, k * .6, otraP) } },
    timbre(k, lado) { if (!si || k <= 0) return; const p = A.createStereoPanner(); p.pan.value = lado * .9; p.connect(sal); for (const t of [0, .11, .22, .42, .53]) for (const [f, v] of [[2350, .2], [3130, .12], [5480, .05]]) nota(f, t, .5, v * k, 'sine', p) },
    quieto() { if (A) for (const g of [suelo, aire, otra]) g.gain.setTargetAtTime(0, A.currentTime, .05) },
    golpe(f) { if (!si) return; tris(500 + f * 120, .16, Math.min(.9, .25 + f * .1)); nota(85, 0, .16, .4, 'sine') }, bordillo() { if (si) { tris(300, .07, .5); nota(70, 0, .1, .35, 'sine') } },
    caida() { if (!si) return; tris(700, .3, .9); nota(70, 0, .25, .6, 'sine'); for (const [f, t] of [[1400, .05], [2100, .16], [1750, .3]]) nota(f, t, .2, .1) },
    pita(alto) { if (si) nota(alto ? 880 : 440, 0, alto ? .5 : .16, .2, 'square') }, gana() { if (si) [[523, 0], [659, .13], [784, .26], [1047, .39]].forEach(([f, t]) => nota(f, t, .35, .17)) }, pierde() { if (si) [[392, 0], [330, .18], [262, .36]].forEach(([f, t]) => nota(f, t, .35, .15)) },
    cierra() { si = false; A?.close?.(); A = voces = sonando = null }
  }
}
