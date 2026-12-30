// Marcas de goma, humo, polvo, salpicaduras y chispas. Todo va en dos mallas de tamano fijo: no crece por mucho que se juegue
import * as T from 'three'
const NM = 420, NP = 260, VIDA = 10
export function efectos(m) {
  const g = new T.Group(), azar = (a, b) => a + Math.random() * (b - a), U = { t: { value: 0 }, luz: { value: 1 }, pix: { value: 800 } }; let t = 0
  const at = (n, k) => { const a = new T.BufferAttribute(new Float32Array(n * k), k); a.setUsage(T.DynamicDrawUsage); return a }, sube = (a, i, n) => { a.addUpdateRange(i * a.itemSize, n * a.itemSize); a.needsUpdate = true }
  // ---- marcas: cada una es un trozo de tira; al llegar al final se reusa la mas vieja ----
  const gm = new T.BufferGeometry(), mp = at(NM * 4, 3), md = at(NM * 4, 2), ix = []; md.array.fill(-99); for (let i = 0; i < NM; i++) { const b = i * 4; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2) } gm.setAttribute('position', mp); gm.setAttribute('d', md); gm.setIndex(ix)
  const marcas = new T.Mesh(gm, new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, vertexShader: 'attribute vec2 d;uniform float t;varying float a;void main(){a=d.y*clamp((' + VIDA + '.-(t-d.x))/5.,0.,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float a;void main(){if(a<.01)discard;gl_FragColor=vec4(.035,.032,.03,a);}' })); marcas.frustumCulled = false; marcas.renderOrder = 2; g.add(marcas)
  let im = 0; const ult = [null, null], pisa = (k, x, z, fx, fz, fuerza) => {
    const y = m.suelo(x, z) + .009, a = ult[k]; if (!fuerza || a && Math.abs(a.y - y) > .12) { ult[k] = null; if (!fuerza) return } const l = a ? Math.hypot(x - a.x, z - a.z) : 0; if (ult[k] && l < .09) return; if (ult[k] && l < .8) {
      let dx = (x - a.x) / l, dz = (z - a.z) / l; const w = .021, b = im * 4, nx = -dz * w, nz = dx * w, p0 = a.b ?? [a.x + nx, a.y, a.z + nz, a.x - nx, a.y, a.z - nz], p1 = [x + nx, y, z + nz, x - nx, y, z - nz]; mp.array.set(p0, b * 3); mp.array.set(p1, b * 3 + 6); for (let i = 0; i < 4; i++) { md.array[(b + i) * 2] = i < 2 ? a.t : t; md.array[(b + i) * 2 + 1] = i < 2 ? a.f : fuerza } sube(mp, b, 4); sube(md, b, 4); im = (im + 1) % NM; ult[k] = { x, y, z, t, f: fuerza, b: p1 } } else ult[k] = { x, y, z, t, f: 0 } }
  // ---- puntos ----
  const gp = new T.BufferGeometry(), pp = at(NP, 3), pv = at(NP, 4), pd = at(NP, 4), pc = at(NP, 4); for (let i = 0; i < NP; i++) pd.array[i * 4] = -99; gp.setAttribute('position', pp); gp.setAttribute('v', pv); gp.setAttribute('d', pd); gp.setAttribute('c', pc)
  const puntos = new T.Points(gp, new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: 'attribute vec4 v,d,c;uniform float t,pix;varying vec4 k;varying float dur;void main(){float a=t-d.x,u=a/d.y;if(u<0.||u>1.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;return;}vec3 p=position+v.xyz*(v.w>1.?a:(1.-exp(-2.5*a))/2.5);p.y-=.5*v.w*a*a;vec4 q=modelViewMatrix*vec4(p,1.);k=vec4(c.rgb,c.a*(1.-u)*min(1.,u*12.+.3));dur=v.w>1.?1.:0.;gl_Position=projectionMatrix*q;gl_PointSize=min(pix*.4,pix*(d.z+d.w*a)/max(-q.z,.3));}', fragmentShader: 'uniform float luz;varying vec4 k;varying float dur;void main(){float r=length(gl_PointCoord-.5)*2.;float s=mix(smoothstep(1.,.0,r),smoothstep(1.,.7,r),dur);if(s*k.a<.01)discard;float f=k.a>1.?1.:luz;gl_FragColor=vec4(k.rgb*f,min(1.,k.a)*s);}' })); puntos.frustumCulled = false; puntos.renderOrder = 5; g.add(puntos)
  let ip = 0; const echa = (x, y, z, vx, vy, vz, peso, vida, tam, crece, c, a) => { const i = ip; pp.array.set([x, y, z], i * 3); pv.array.set([vx, vy, vz, peso], i * 4); pd.array.set([t, vida, tam, crece], i * 4); pc.array.set([c[0], c[1], c[2], a], i * 4); for (const q of [pp, pv, pd, pc]) sube(q, i, 1); ip = (ip + 1) % NP }
  const NEGRO = [.055, .052, .05], HUMO = [.86, .85, .83], POLVO = [.62, .5, .35], AGUA = [.72, .77, .8], NIEVE = [.97, .98, 1], ORO = [1, .78, .2], LUMBRE = [1, .5, .12], v = new T.Vector3(); let deb = 0, turno = 0, negro = 0
  return {
    g, U, cuenta: { goma: 0, humo: 0, polvo: 0, agua: 0, nieve: 0, turbo: 0 },
    estalla(x, y, z, que, n = 10) { const c = que === 'estrella' ? ORO : POLVO; for (let i = 0; i < n; i++) { const a = azar(0, 6.283), f = azar(.6, 1.9); echa(x, y, z, Math.cos(a) * f, azar(.6, 2.4), Math.sin(a) * f, 7, azar(.3, .6), que === 'estrella' ? .035 : .022, 0, c, que === 'estrella' ? 1.5 : .8) } },
    // polvo de pared rota: una nube que sale hacia la calle
    nube(x, y, z, nx, nz, n) { for (let i = 0; i < n; i++) { const c = azar(.8, 1.1); echa(x + azar(-.7, .7), y + azar(-.3, 1.2), z + azar(-.7, .7), nx * azar(.2, 2.4) + azar(-.9, .9), azar(.1, 1.1), nz * azar(.2, 2.4) + azar(-.9, .9), 0, azar(1, 2.4), azar(.4, .8), azar(.5, 1.1), [.74 * c, .66 * c, .55 * c], azar(.3, .6)) } },
    // el tamo que levanta la paja
    tamo(x, y, z, vx, vz) { echa(x, y, z, vx + azar(-.3, .3), azar(.1, .45), vz + azar(-.3, .3), 0, azar(.7, 1.4), .1, .55, [.9, .72, .3], .42) },
    // humo negro del escape: mucho al arrancar y al pedirle fuerza, un hilo a marcha constante
    escape(dt, b, c, gas, tope, esc = 1) { const v = Math.max(0, c.vel), pide = gas ? c.echando ? 1 : Math.max(.22, 1 - v / tope * 1.05) : 0; negro = Math.min(negro + dt * (pide ? 6 + 30 * pide : 0), 4); while (negro >= 1) { negro--; const k = esc > 1 ? esc * .75 : 1; this.cuenta.negro = (this.cuenta.negro || 0) + 1; echa(b.x + azar(-.004, .004) * k, b.y, b.z + azar(-.004, .004) * k, c.v.x * .3 + azar(-.07, .07) * k ** .6, (.35 + pide * .5 + azar(0, .2)) * k ** .6, c.v.z * .3 + azar(-.07, .07) * k ** .6, 0, azar(.6, 1) * (esc > 1 ? 1.7 : 1), .028 * k, (.1 + .16 * pide) * k * (esc > 1 ? .6 : 1), NEGRO, .3 + .5 * pide) }
      if (c.echando) { this.cuenta.turbo++; echa(b.x, b.y + .004, b.z, c.v.x * .9, .5, c.v.z * .9, 0, .09, .045, -.1, LUMBRE, 1.2) } },
    // c, el coche; que hace falta echar y cuanto
    pasa(dt) { t += dt; if (t > 6000) { t = 0; md.array.fill(-99); md.clearUpdateRanges(); md.needsUpdate = true; for (let i = 0; i < NP; i++) pd.array[i * 4] = -99; pd.clearUpdateRanges(); pd.needsUpdate = true; ult[0] = ult[1] = null } U.t.value = t },
    paso(dt, c, frena, tiempo) { this.pasa(dt)
      const vel = Math.hypot(c.v.x, c.v.z), fx = c.f.x, fz = c.f.z, cu = this.cuenta; deb = Math.min(deb + dt * 60, 6); const toca = deb >= 1; let n = Math.floor(deb); deb -= n
      for (let k = 0; k < 2; k++) {
        const o = c.ruedas[k + 2]; v.copy(o.l).applyQuaternion(c.q).add(c.p); const tie = m.tierra(v.x, v.z), arrastra = o.toca && vel > 1.6 && (c.derrapa || frena && c.vel > 2.2), y = v.y - .05
        pisa(k, v.x, v.z, fx, fz, arrastra && tiempo !== 'nieve' ? tie ? .28 : tiempo === 'lluvia' ? .22 : .5 : 0); if (arrastra) cu.goma++
        if (!toca || !o.toca) continue; for (let i = 0; i < n; i++) if (++turno, Math.random() < .75) {
          if (tie && vel > 1.4 && tiempo === '') { cu.polvo++; echa(v.x, y + .02, v.z, -fx * .5 + azar(-.3, .3), azar(.15, .5), -fz * .5 + azar(-.3, .3), 0, azar(.7, 1.3), .13, .6, POLVO, .45) }
          else if (c.derrapa && tiempo === '') { cu.humo++; echa(v.x, y + .02, v.z, c.v.x * .12 + azar(-.2, .2), azar(.12, .4), c.v.z * .12 + azar(-.2, .2), 0, azar(.7, 1.2), .13, .6, HUMO, .5) }
          else if (tiempo === 'lluvia' && vel > 2) { cu.agua++; echa(v.x, y, v.z, -fx * vel * .28 + azar(-.4, .4), azar(.6, 1.7), -fz * vel * .28 + azar(-.4, .4), 9.8, azar(.25, .42), .022, 0, AGUA, .95); if (turno % 6 < 2) echa(v.x, y + .02, v.z, c.v.x * .3, azar(.1, .3), c.v.z * .3, 0, .5, .12, .6, AGUA, .3) }
          else if (tiempo === 'nieve' && vel > 2) { cu.nieve++; echa(v.x, y, v.z, -fx * vel * .15 + azar(-.3, .3), azar(.3, 1), -fz * vel * .15 + azar(-.3, .3), 3, azar(.3, .5), .03, .1, NIEVE, .7) } } }
    }, corta() { ult[0] = ult[1] = null }
  }
}
