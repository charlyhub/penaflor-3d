// Mejor vuelta y fantasma, guardados en el aparato con el nombre y los metros del circuito
import { Quaternion as Q, Vector3 as V } from 'three'
const HZ = 8, clave = (C, t) => 'penaflor-coche|' + C.id + '|' + C.metros + (t && t !== 'trueno' ? '|' + t : '')      // cada tractor, sus tiempos; los de antes son de Trueno
export function leeRecord(C, t) { try { const r = JSON.parse(localStorage.getItem(clave(C, t))); return r && r.t > 3 && r.t < 3600 && Array.isArray(r.p) ? r : null } catch { return null } }
export function guardaRecord(C, r, t) { try { localStorage.setItem(clave(C, t), JSON.stringify({ t: +r.t.toFixed(3), p: r.p.map(v => v && +v.toFixed(2)), g: r.g })) } catch { /* sin memoria: vale mientras no se cierre */ } }
export class Fantasma {
  constructor(t) { this.d = []; if (t) try { this.d = Array.from(new Int16Array(Uint8Array.from(atob(t), c => c.charCodeAt(0)).buffer)) } catch { this.d = [] } this.n = Math.floor(this.d.length / 7) }
  apunta(t, c) { if (this.n > 5000 || t < this.n / HZ) return; const { p, q } = c; this.d.push(...[p.x * 60, p.y * 60, p.z * 60, q.x * 3e4, q.y * 3e4, q.z * 3e4, q.w * 3e4].map(Math.round)); this.n++ }
  fin() { }
  posa(x, y, z, g, n) { const a = new Q().setFromUnitVectors(new V(0, 1, 0), new V(...n).normalize()).multiply(new Q().setFromAxisAngle(new V(0, 1, 0), g)); this.d.push(...[x * 60, y * 60, z * 60, a.x * 3e4, a.y * 3e4, a.z * 3e4, a.w * 3e4].map(Math.round)); this.n++ }
  texto() { const a = new Uint8Array(new Int16Array(this.d).buffer); let s = ''; for (let i = 0; i < a.length; i += 4096) s += String.fromCharCode(...a.subarray(i, i + 4096)); return btoa(s) }
  en(t, o) { const u = t * HZ, i = Math.floor(u), k = u - i, d = this.d; if (i + 1 >= this.n) return false; const a = i * 7, b = a + 7; o.position.set(...[0, 1, 2].map(j => (d[a + j] * (1 - k) + d[b + j] * k) / 60)); let s = 0; for (let j = 3; j < 7; j++) s += d[a + j] * d[b + j]; s = s < 0 ? -1 : 1; o.quaternion.set(...[3, 4, 5, 6].map(j => d[a + j] * (1 - k) + s * d[b + j] * k)).normalize(); return true }
}
