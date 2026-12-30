// Los coches de los demas en una carrera con amigos: se mueven con lo que llega de cada uno, un poco por detras para que vayan suaves, y con su nombre encima
import * as T from 'three'
export const COLORES = ['#e8413a', '#2f7de1', '#f2b01e', '#37a853', '#a45be0', '#ff7f2a']
const RETRASO = 220, qa = new T.Quaternion(), qb = new T.Quaternion(), lim = (v, a, b) => v < a ? a : v > b ? b : v
export function letrero(texto, color) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), f = '700 44px system-ui,sans-serif'; g.font = f; const w = Math.ceil(g.measureText(texto).width) + 56; c.width = w; c.height = 72; g.font = f; g.textBaseline = 'middle'; g.fillStyle = '#1b1714d9'; g.beginPath(); g.roundRect(2, 4, w - 4, 62, 18); g.fill(); g.fillStyle = color; g.beginPath(); g.roundRect(2, 4, 16, 62, [18, 0, 0, 18]); g.fill(); g.fillStyle = '#fff'; g.fillText(texto, 34, 37)
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthWrite: false, transparent: true, toneMapped: false })); s.renderOrder = 20; s.userData.k = w / 72; s.center.set(.5, 0); s.tam = h => s.scale.set(h * s.userData.k, h, 1); return s
}
const suelta = s => { s.material.map.dispose(); s.material.dispose() }
export function hazRivales({ grupo, fabrica, DE, cam }) {
  const R = new Map(), hechos = new Map()      // hechos: modelos ya montados, para no repetirlos en cada carrera
  const saca = (id, usados) => { const L = hechos.get(id) ?? hechos.set(id, []).get(id); let m = L.find(m => !usados.has(m)); if (!m) { m = fabrica(DE(id)); m.g.visible = m.so.visible = false; grupo.add(m.g, m.so); L.push(m) } usados.add(m); return m }
  const vacia = () => { for (const r of R.values()) { r.m.g.visible = r.m.so.visible = false; grupo.remove(r.s); suelta(r.s) } R.clear() }
  return {
    R, vacia,
    pon(L) { vacia(); const usados = new Set(); for (const j of L) { const m = saca(j.veh, usados), k = DE(j.veh).mini.esc, s = letrero(j.nombre, COLORES[j.puesto % 6]); m.g.scale.setScalar(k); if (m.cuerpo) m.cuerpo.position.y = DE(j.veh).mini.alza; m.barro?.(0); const a = .055 * (1 - 1 / k) - .031 / k; grupo.add(s); R.set(j.n, { j, m, s, L: [], alt: [a, a, a, a], gira: 0, p: new T.Vector3(), q: new T.Quaternion(), vel: 0, vuelta: 0, avance: 0, marcas: 0, visto: false }) } },
    llega(o) { const r = R.get(o.n); if (!r) return; const u = r.L.at(-1); if (u && o.t <= u.t) return; r.L.push(o); if (r.L.length > 24) r.L.shift(); r.vuelta = o.vuelta; r.avance = o.avance },
    // t: reloj de la carrera en milisegundos
    paso(t, dt, m, oculto, visto) { const tt = t - RETRASO; for (const r of R.values()) { const L = r.L; if (!L.length) { r.m.g.visible = r.m.so.visible = r.s.visible = false; continue } while (L.length > 2 && L[1].t <= tt) L.shift(); const a = L[0], b = L[1]; let k = b ? lim((tt - a.t) / (b.t - a.t || 1), 0, 1.6) : 0; if (b && Math.hypot(b.p[0] - a.p[0], b.p[2] - a.p[2]) > 4) k = k < 1 ? 0 : 1      /* ha vuelto a la pista: sin cruzar volando */
        const B = b || a; r.p.set(...[0, 1, 2].map(i => a.p[i] + (B.p[i] - a.p[i]) * k)); r.q.copy(qa.set(...a.q)).slerp(qb.set(...B.q), Math.min(1, k)).normalize(); r.vel = a.vel + (B.vel - a.vel) * Math.min(1, k); r.marcas = B.marcas; /* el que se mete delante de la camara no se pinta: taparia la calle */ const cerca = r !== visto && Math.hypot(cam.position.x - r.p.x, cam.position.z - r.p.z) < 1.15, ve = !r.fuera && !cerca, { g, so } = r.m; g.visible = so.visible = ve; g.position.copy(r.p); g.quaternion.copy(r.q); r.gira += r.vel * dt / .055; const e = r.m.g.scale.x; r.m.mueve(r.alt, -(a.volante + (B.volante - a.volante) * Math.min(1, k)) * .5, [r.gira, r.gira, r.gira, r.gira].map(v => v / e)); r.m.roj.emissiveIntensity = r.marcas & 2 ? 2.2 : .5
        const s = m.suelo(r.p.x, r.p.z), h = Math.max(0, r.p.y - s - .09); so.position.set(r.p.x, s + .008, r.p.z); so.rotation.set(0, Math.atan2(2 * (r.q.x * r.q.z + r.q.w * r.q.y), 1 - 2 * (r.q.x * r.q.x + r.q.y * r.q.y)), 0); so.scale.setScalar((1 + h * .7) * (r.m.g.userData.so ?? 1)); so.material.opacity = .85 / (1 + h * 3)
        r.s.visible = ve && !oculto; const d = cam.position.distanceTo(r.p); r.s.tam(lim(d * .042, .075, .8)); r.s.position.set(r.p.x, r.p.y + .3 + Math.min(.4, d * .012), r.p.z) } },
    cierra() { vacia() }
  }
}
