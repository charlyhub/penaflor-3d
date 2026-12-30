// Motores simulados cilindro a cilindro con firing-order (Copyright 2026 Meenic, licencia MIT; ver herramientas/motores). Aqui solo lo que cambia al conducirlos
export const SIMULADOS = {
  trueno: { ral: 700, max: 2300, marchas: 4, fuerza: 1, perezoso: 1.5 }, chispas: { ral: 470, max: 1850, marchas: 3, fuerza: 1, perezoso: 1.2 }, cosechadora: { ral: 1250, max: 2150, marchas: 1, fuerza: .95, perezoso: 1.2 },
  camion: { ral: 600, max: 2150, marchas: 5, frenos: true, fuerza: 1.05, perezoso: 1.7 }, utilitario: { ral: 850, max: 5800, marchas: 4, fuerza: .9, perezoso: 3 }, deportivo: { ral: 950, max: 9000, marchas: 5, petardea: true, fuerza: 1, perezoso: 4.5 }
}
// el motor sonando: trozos a vueltas fijas, con gas y sin gas, que se funden segun las vueltas, y una caja de cambios que sube y baja marchas
export function arrancaMotor(A, salida) {
  const agu = A.createBiquadFilter(), vol = A.createGain(); agu.type = 'highpass'; agu.frequency.value = 38; vol.gain.value = 0; agu.connect(vol).connect(salida); let E = null, capas = [], rpm = 700, marcha = 0, corte = 0, pet = 0
  return {
    get E() { return E }, get rpm() { return rpm }, get marcha() { return marcha }, vol,
    pon(id, { audio, trozos }) { if (E === SIMULADOS[id]) return; for (const c of capas) { c.s.stop(); c.s.disconnect(); c.g.disconnect() } E = SIMULADOS[id]; rpm = E.ral; marcha = 0
      capas = trozos[id].map(([on, r, a, z]) => { const s = A.createBufferSource(), g = A.createGain(); s.buffer = audio; s.loop = true; s.loopStart = a; s.loopEnd = z; g.gain.value = 0; s.connect(g).connect(agu); s.start(0, a); return { on, r, s, g } }) },
    // v: velocidad de 0 a 1; aire: ruedas en el aire; t: momento; hondo: menos de 1, motor mas grande y mas grave. Devuelve lo que acaba de pasar: 'cambio', 'petardeo' o ''
    paso(v, gas, aire, turbo, dt, t, hondo = 1, larga = 0) {      // larga: con la marcha larga metida, cuanto llega de mas
      if (!E) return ''; let pasa = ''; const n = E.marchas, tapa = k => ((k + 1) / n) ** .8, sube = n > 1 && marcha < n - 1 && v > tapa(marcha) * .93 && gas, baja = marcha > 0 && v < tapa(marcha - 1) * (gas ? .74 : .6); corte = Math.max(0, corte - dt); if (larga ? marcha < n : marcha === n) { marcha = larga ? n : n - 1; corte = larga ? .3 : .16; pasa = larga ? 'larga' : 'cambio' } else if (marcha < n && corte <= 0 && (sube || baja) && !aire) { marcha += sube ? 1 : -1; corte = E.max > 4000 ? .13 : .24; pasa = 'cambio' }
      let q = marcha === n ? v / (1 + larga) : n > 1 ? Math.min(1.04, v / tapa(marcha)) : .15 + v * .6 + (gas ? .25 : 0); if (gas && marcha === 0) q = Math.max(q, .3); if (aire && gas) q = 1.03; q = Math.max(0, q) ** .9; const quiere = E.ral + (E.max - E.ral) * Math.min(1.04, q), ant = rpm; rpm += (quiere - rpm) * Math.min(1, dt * E.perezoso * (quiere > rpm ? 2.2 : 1.7) * (corte > 0 ? 1.8 : 1)); const x = (rpm - E.ral) / (E.max - E.ral)
      const cojo = x < .12 ? 1 + .022 * Math.sin(t * 5.1) * Math.sin(t * 2.3 + 1) : 1, L = Math.log(rpm), pie = corte > 0 ? .1 : gas ? 1 : 0; for (const on of [1, 0]) { const K = capas.filter(c => c.on === on), P = K.map(c => Math.log(c.r)), u = K.length - 1, f = Math.sqrt(on ? pie : 1 - pie); K.forEach((c, i) => { let k = i ? L <= P[i - 1] ? 0 : L >= P[i] ? 1 : (L - P[i - 1]) / (P[i] - P[i - 1]) : 1; if (i < u && L > P[i]) k = Math.max(0, 1 - (L - P[i]) / (P[i + 1] - P[i])); c.g.gain.setTargetAtTime(Math.sin(k * Math.PI / 2) * f, t, .05); c.s.playbackRate.setTargetAtTime(rpm * cojo * hondo / c.r, t, .025) }) }
      const carga = corte > 0 ? .25 : gas ? 1 : .35; vol.gain.setTargetAtTime(E.fuerza * 2.6 * (.42 + .1 * x + .16 * carga) * (corte > 0 ? .6 : 1) + (turbo ? .05 : 0), t, .035);
      if (E.petardea && !gas && ant - rpm > 0 && x > .3 && (pet -= dt) < 0) { pet = .05 + Math.random() * .16; pasa = 'petardeo' } return pasa }
  }
}
