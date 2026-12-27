// El coche: buggy de unos 45 cm hecho con formas sencillas. Sin marcas ni matricula
import * as T from 'three'
import { RUEDA, EJE, VIA } from './fisica.js'
export function hazCoche() {
  const g = new T.Group(), M = (c, r = .5, m = 0) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), pin = M('#e2571e', .35), osc = M('#1d1f22', .7), gris = M('#a9adb2', .35, .5), cla = M('#f2ead8', .45), cri = M('#26333c', .15, .2), goma = M('#17171a', .92), luz = new T.MeshStandardMaterial({ color: '#fff6d8', emissive: '#fff0c0', emissiveIntensity: .5 }), roj = new T.MeshStandardMaterial({ color: '#a3160f', emissive: '#d01b10', emissiveIntensity: .35 })
  const mete = (geo, m, x, y, z, p = g) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); p.add(o); return o }, caja = (a, b, c, m, x, y, z, rx = 0, p = g) => { const o = mete(new T.BoxGeometry(a, b, c), m, x, y, z, p); o.rotation.x = rx; return o }
  const perfil = (pts, w, m, bis = .008) => { const s = new T.Shape(pts.map(q => new T.Vector2(...q))), e = new T.ExtrudeGeometry(s, { depth: w - bis * 2, bevelEnabled: true, bevelSize: bis, bevelThickness: bis, bevelSegments: 2 }); e.translate(0, 0, -(w - bis * 2) / 2); e.rotateY(Math.PI / 2); return mete(e, m, 0, 0, 0) }      // de perfil: x hacia delante, y arriba
  const cu = new T.Group(); g.add(cu)
  perfil([[-.2, -.02], [.21, -.02], [.225, 0], [.2, .015], [-.19, .02]], .12, osc); perfil([[-.18, .02], [.215, .012], [.2, .034], [.08, .058], [.03, .062], [-.1, .066], [-.185, .058]], .125, pin)
  const te = [perfil([[-.1, .066], [.045, .06], [-.005, .108], [-.075, .112]], .098, cri), perfil([[-.082, .109], [-.004, .106], [-.01, .118], [-.074, .12]], .1, pin, .004)]
  for (const s of [-.5, .5]) caja(.018, .003, .19, cla, s * .06, .0505, -.125, -.165)                       // franjas del capo
  te.push(caja(.2, .006, .055, osc, 0, .128, .185, -.18)); for (const s of [-1, 1]) te.push(caja(.005, .06, .03, osc, s * .045, .098, .18, -.2), caja(.005, .028, .062, pin, s * .1, .132, .185, -.18))
  caja(.19, .012, .02, osc, 0, -.004, -.232); caja(.17, .012, .018, osc, 0, .004, .212); for (const s of [-1, 1]) { mete(new T.SphereGeometry(.013, 10, 8), luz, s * .042, .027, -.208).scale.z = .5; caja(.026, .012, .005, roj, s * .04, .04, .194) }
  const rueda = new T.CylinderGeometry(RUEDA, RUEDA, .046, 22), taco = new T.BoxGeometry(.05, .007, .012), aro = new T.CylinderGeometry(.031, .031, .05, 14), ta = new T.BoxGeometry(.052, .05, .007); rueda.rotateZ(Math.PI / 2); aro.rotateZ(Math.PI / 2)
  const ruedas = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([s, d]) => { const e = new T.Group(), r = new T.Group(); e.position.set(s * VIA, 0, d * EJE); e.add(r); g.add(e); mete(rueda, goma, 0, 0, 0, r); mete(aro, cla, 0, 0, 0, r); for (let i = 0; i < 3; i++) mete(ta, osc, 0, 0, 0, r).rotation.x = i * Math.PI / 3
    const t = new T.InstancedMesh(taco, goma, 15), m = new T.Object3D(); for (let i = 0; i < 15; i++) { const a = i / 15 * 6.2832; m.position.set(0, Math.cos(a) * RUEDA, Math.sin(a) * RUEDA); m.rotation.x = a; m.updateMatrix(); t.setMatrixAt(i, m.matrix) } r.add(t)
    const mu = mete(new T.CylinderGeometry(.009, .009, 1, 8), gris, 0, 0, 0), br = mete(new T.CylinderGeometry(.005, .005, 1, 6), osc, 0, 0, 0); return { e, r, mu, br, s, d } })
  const ant = new T.Group(); ant.position.set(-.045, .06, .1); g.add(ant); const pa = mete(new T.CylinderGeometry(.0016, .0022, .24, 5), osc, 0, .12, 0, ant); mete(new T.SphereGeometry(.007, 8, 6), pin, 0, .243, 0, ant)
  // sombra pegada al suelo: las sombras del mapa estan quietas
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 6, 32, 32, 31); gr.addColorStop(0, '#000c'); gr.addColorStop(.55, '#0007'); gr.addColorStop(1, '#0000'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64)
  const so = new T.Mesh(new T.PlaneGeometry(.42, .6).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); so.renderOrder = 3
  const a = new T.Vector3(), b = new T.Vector3(), ar = new T.Vector3(0, 1, 0), une = (o, p, q) => { a.subVectors(q, p); const l = a.length(); o.position.addVectors(p, q).multiplyScalar(.5); o.scale.y = l; o.quaternion.setFromUnitVectors(ar, a.divideScalar(l)) }
  return { g, so, te, ruedas, roj, ant, mueve(alturas, giro, giros) { ruedas.forEach((w, i) => { w.e.position.y = alturas[i]; w.e.rotation.y = i < 2 ? giro : 0; w.r.rotation.x = -giros[i]; une(w.mu, b.set(w.s * .05, .062, w.d * (EJE - .035)).clone(), new T.Vector3(w.s * .098, alturas[i] + .008, w.d * EJE)); une(w.br, b.set(w.s * .05, -.01, w.d * (EJE - .02)).clone(), new T.Vector3(w.s * .105, alturas[i] - .008, w.d * EJE)) }) },
    libera() { for (const o of [g, so]) o.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose() }) } }
}
