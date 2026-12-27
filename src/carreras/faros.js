// Faros: una mancha de luz que se posa en el suelo y sube por la pared que encuentra. Aclara lo que ya hay, sin anadir luces al mapa (eso haria mas lento todo)
import * as T from 'three'
const NA = 15, NR = 16, ABRE = .56
export function faros(m) {
  const g = new T.Group(), ge = new T.BufferGeometry(), p = new T.BufferAttribute(new Float32Array(NA * NR * 3), 3), l = new T.BufferAttribute(new Float32Array(NA * NR), 1), ix = []; p.setUsage(T.DynamicDrawUsage); l.setUsage(T.DynamicDrawUsage)
  for (let i = 0; i < NA - 1; i++) for (let j = 0; j < NR - 1; j++) { const a = i * NR + j; ix.push(a, a + 1, a + NR + 1, a, a + NR + 1, a + NR) } ge.setAttribute('position', p); ge.setAttribute('l', l); ge.setIndex(ix)
  const K = { value: 0 }, mat = (f, mult) => new T.ShaderMaterial({ uniforms: { k: K }, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: mult ? T.DstColorFactor : T.OneFactor, blendDst: T.OneFactor, vertexShader: 'attribute float l;varying float v;void main(){v=l;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float k;varying float v;void main(){gl_FragColor=vec4(vec3(1.,.93,.76)*min(1.,v*k*${f}),0.);}` })
  for (const [f, u] of [['1.5', 1], ['1.1', 1], ['.05', 0]]) { const o = new T.Mesh(ge, mat(f, u)); o.frustumCulled = false; o.renderOrder = 4; g.add(o) }
  return { g, paso(x, z, y, rumbo, fuerza, esc = 1) {
    const LEJOS = esc > 1 ? 19 : 9.5, salto = esc > 1 ? 2 : .8, alza = esc > 1 ? 2.6 : 1.05;
    g.visible = fuerza > .02; if (!g.visible) return; K.value = fuerza * (esc > 1 ? 2.4 : 1.3); const fx = -Math.sin(rumbo), fz = -Math.cos(rumbo), ox = x + fx * .23 * esc, oz = z + fz * .23 * esc, S = m.trozos(ox, oz, fx, fz, LEJOS)
    for (let i = 0; i < NA; i++) { const u = i / (NA - 1) * 2 - 1, a = u * ABRE, dx = fx * Math.cos(a) - fz * Math.sin(a), dz = fz * Math.cos(a) + fx * Math.sin(a); let D = 99
      for (const s of S) { const ax = s[0] - ox, az = -s[1] - oz, ux = s[2], uz = -s[3], de = dx * uz - dz * ux; if (Math.abs(de) < 1e-6) continue; const q = (ax * uz - az * ux) / de, w = (ax * dz - az * dx) / de; if (q > .02 && q < D && w >= -.01 && w <= 1.01) D = q }
      const lado = Math.pow(Math.max(0, 1 - u * u), 1.2); let py = 0, antes = 0; for (let j = 0; j < NR; j++) { let r = .12 + (LEJOS - .12) * Math.pow(j / (NR - 1), 1.5), sube = 0; if (r > D) { if (antes < D) r = D; else sube = r - D; } antes = r; const R = Math.min(r, D - .025), X = ox + dx * R, Z = oz + dz * R; if (!sube) { const s = m.suelo(X, Z); py = j && Math.abs(s - py) > salto ? py : s } const k = i * NR + j; p.array[k * 3] = X; p.array[k * 3 + 1] = py + (esc > 1 ? .07 : .014) + sube; p.array[k * 3 + 2] = Z
        l.array[k] = lado * Math.pow(Math.max(0, 1 - Math.min(r, D) / LEJOS), 1.1) * Math.min(1, r * 1.6) * Math.max(0, 1 - sube / alza) } }
    p.needsUpdate = l.needsUpdate = true } }
}
