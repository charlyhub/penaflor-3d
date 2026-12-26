import * as T from 'three'
const arch = import.meta.glob('./texturas/*.webp', { eager: true, query: '?url', import: 'default' })
// nombre: [textura, color, ancho en metros, alto en metros, fuerza del relieve, brillo]
const D = {
  piedra: ['piedra', '#fff6e6', 2.1, 2.1, .7, .95], sillar: ['sillar', '#ffffff', 3, 3, .9, .95],
  ladrillo: ['ladrillo', '#f4efe8', 1.56, 1.56, .7, .9], ladrillo_nuevo: ['ladrillo_nuevo', '#fffaf4', 1.56, 1.56, .8, .9], ladrillo_oscuro: ['ladrillo_oscuro', '#ffffff', 1.56, 1.56, .8, .85],
  revoco_crema: ['revoco', '#e6dbbb', 3, 3, .8, 1], revoco_claro: ['revoco', '#e8e0d4', 3, 3, .6, 1], revoco_blanco: ['revoco', '#e4dfd6', 3, 3, .4, 1], revoco_gris: ['revoco', '#b5aea2', 3, 3, .7, 1],
  revoco_salmon: ['revoco', '#ecc9a6', 3, 3, .6, 1], revoco_rojo: ['revoco', '#b4746a', 3, 3, .8, 1], arido: ['arido', '#f6ede2', 1.1, 1.1, 1, 1], adobe: ['adobe', '#ffffff', 3.4, 3.4, 1, 1],
  g_adobe: ['adobe', '#f0e6d6', 4, 4, .8, 1], g_crema: ['revoco', '#e4dac2', 3, 3, .5, 1], g_claro: ['revoco', '#ddd6c8', 3, 3, .5, 1], g_ocre: ['revoco', '#dfc8a4', 3, 3, .5, 1], g_gris: ['revoco', '#bdb5a8', 3, 3, .5, 1],
  t_vieja: ['teja', '#e8dccb', 3.36, 3.6, 1, .95], t_roja: ['teja_nueva', '#ffffff', 3, 3.3, 1, .9], t_gris: ['teja', '#cfc4b4', 3.36, 3.6, 1, .95], t_nueva: ['teja_nueva', '#ffffff', 3, 3.3, 1, .9], t_uralita: ['uralita', '#ffffff', 2.12, 2.6, 1, .95], cumbre: ['cumbre', '#ffffff', 1, 2.1, .8, .95], t_losa: ['sillar', '#cfc8b8', 3, 3, .5, 1],
  canto: ['canto', '#ffffff', 2.6, 2.6, 1, .95],
  adoquin: ['adoquin', '#ffffff', 1.75, 1.75, .8, .92], cemento: ['cemento', '#ffffff', 5, 5, .7, .95], baldosa: ['baldosa', '#ffffff', 1.6, 1.6, .7, .9], tierra: ['tierra', '#ffffff', 4, 4, 1, 1],
  piedra_blanca: ['piedra', '#ffffff', 1.9, 1.9, .7, .95], losa: ['sillar', '#e6dfd2', 2.4, 2.4, .6, .95], hierba: ['arido', '#84b45a', .9, .9, 1, 1],
  losetas: ['sillar', '#ccd3e2', 1.7, 1.7, .35, .95],
  verde: ['revoco', '#6d7f74', 1.2, 1.2, .5, .75], bloque: ['sillar', '#cfccc2', 1.7, 1.4, .5, 1], piedra_clara: ['piedra', '#fffaf0', 1.7, 1.7, .6, .95], sillar_gris: ['sillar', '#c3c8d2', 3, 3, .8, 1],
  ladrillo_mixto: ['ladrillo', '#e6b69a', 1.56, 1.56, .8, .9], ladrillo_claro: ['ladrillo_claro', '#ffffff', 1.56, 1.56, .8, .9],
  revoco: ['revoco', '#ffffff', 3, 3, .6, 1], t_color: ['teja', '#ffffff', 3.36, 3.6, 1, .95],
  campo: ['campo', '#ffffff', 1, 1, 0, 1], lejos: ['campo_lejos', '#ffffff', 1, 1, 0, 1],
  lama: ['lama', '#ffffff', .44, .44, .7, .7], madera: ['madera', '#ffffff', 1.1, 2.4, 1, .85], panel: ['chapa', '#ffffff', 2.8, 2.8, .7, .7], piedra_cem: ['piedra', '#fffaf0', 1.7, 1.7, .6, .95], chapa: ['chapa', '#ffffff', 1.3, 1.3, 1, .55], liso: [null, '#ffffff', 1, 1, 0, .8], metal: [null, '#ffffff', 1, 1, 0, .5], vidrio: [null, '#ffffff', 1, 1, 0, .12], luz: [null, '#ffffff', 1, 1, 0, .3]
}
const cache = {}
export function preparar(anis) {
  const L = new T.TextureLoader(), esperas = []
  const tx = (n, color) => cache[n] ??= (() => { let t; esperas.push(new Promise((r, f) => { t = L.load(arch[`./texturas/${n}.webp`], r, undefined, f) })); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = color ? anis : Math.min(2, anis); if (color) t.colorSpace = T.SRGBColorSpace; return t })()
  const m = {}
  for (const [k, [t, c, , , f, r]] of Object.entries(D)) {
    m[k] = new T.MeshStandardMaterial({ color: c, roughness: r, metalness: k === 'metal' ? .3 : 0, vertexColors: true, side: T.FrontSide, shadowSide: T.DoubleSide })
    if (k === 'piedra_cem') m[k].color.setRGB(1.36, 1.38, 1.46)
    if (k === 'piedra_blanca') m[k].color.setRGB(1.4, 1.46, 1.66)
    if (k === 'campo') m[k].onBeforeCompile = s => {          // de cerca, la foto aerea se ve borrosa: se le suma grano de tierra y hierba seca
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nfloat hc(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float nc(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hc(i),hc(i+vec2(1,0)),f.x),mix(hc(i+vec2(0,1)),hc(i+vec2(1,1)),f.x),f.y);}')
        .replace('#include <map_fragment>', '#include <map_fragment>\nvec2 wc=vMapUv*vec2(1800.,1400.);float lc=length(vViewPosition),dc=(nc(wc*1.7)-.5)*.16+(nc(wc*6.3+3.)-.5)*.24*smoothstep(60.,12.,lc)+(nc(wc*vec2(23.,31.))-.5)*.3*smoothstep(22.,4.,lc);diffuseColor.rgb*=.93+dc;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.96,.93,.72),smoothstep(.45,.75,nc(wc*.9+9.))*.5*smoothstep(80.,20.,lc));')
    }
    if (k.startsWith('t_') && k !== 't_losa') m[k].onBeforeCompile = s => {   // manchas grandes para que el dibujo no se repita
      s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nvec2 wt=vMapUv*3.3;float mt=na(wt*.31+7.)*.5+na(wt*vec2(1.1,.55))*.3+na(wt*vec2(3.1,1.3)+3.)*.2;diffuseColor.rgb*=mix(vec3(.80,.82,.84),vec3(1.2,1.17,1.13),mt);')
    }
    if (t) { m[k].map = tx(t, true); if (f) m[k].normalMap = tx(t + '_n'); if (f) m[k].normalScale.set(f, f) }
  }
  m.hojas = new T.MeshStandardMaterial({ map: tx('hojas', true), alphaTest: .42, side: T.DoubleSide, shadowSide: T.DoubleSide, roughness: 1 })
  return Promise.all(esperas).then(() => m)
}
export const escala = k => [D[k][2], D[k][3]]
