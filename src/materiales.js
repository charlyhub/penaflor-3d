import { ruido, NC } from './ruido.js'
import * as T from 'three'
import arch from 'virtual:texturas'
// nombre: [textura, color, ancho en metros, alto en metros, fuerza del relieve, brillo]
const D = {
  piedra: ['piedra', '#f3efe9', 1.9, 1.9, .7, .95], sillar: ['sillar', '#ffffff', 3, 3, .9, .95],
  ladrillo: ['ladrillo', '#f4efe8', 1.56, 1.56, .7, .9], ladrillo_nuevo: ['ladrillo_nuevo', '#fffaf4', 1.56, 1.56, .8, .9], ladrillo_oscuro: ['ladrillo_oscuro', '#ffffff', 1.56, 1.56, .8, .85],
  revoco_crema: ['revoco', '#e6dbbb', 3, 3, .8, 1], revoco_claro: ['revoco', '#e8e0d4', 3, 3, .6, 1], revoco_blanco: ['revoco', '#e4dfd6', 3, 3, .4, 1], revoco_gris: ['revoco', '#b5aea2', 3, 3, .7, 1],
  revoco_salmon: ['revoco', '#ecc9a6', 3, 3, .6, 1], revoco_rojo: ['revoco', '#b4746a', 3, 3, .8, 1], arido: ['arido', '#f6ede2', 1.1, 1.1, 1, 1], adobe: ['adobe', '#ffffff', 3.4, 3.4, 1, 1],
  g_adobe: ['adobe', '#f0e6d6', 4, 4, .8, 1], g_crema: ['revoco', '#e4dac2', 3, 3, .5, 1], g_claro: ['revoco', '#ddd6c8', 3, 3, .5, 1], g_ocre: ['revoco', '#dfc8a4', 3, 3, .5, 1], g_gris: ['revoco', '#bdb5a8', 3, 3, .5, 1],
  t_vieja: ['teja', '#e8dccb', 3.36, 3.6, 1, .95], t_roja: ['teja_nueva', '#ffffff', 3, 3.3, 1, .9], t_gris: ['teja', '#cfc4b4', 3.36, 3.6, 1, .95], t_nueva: ['teja_nueva', '#ffffff', 3, 3.3, 1, .9], t_uralita: ['uralita', '#ffffff', 2.12, 2.6, 1, .95], cumbre: ['cumbre', '#ffffff', 1, 2.1, .8, .95], t_losa: ['sillar', '#cfc8b8', 3, 3, .5, 1],
  canto: ['canto', '#ffffff', 2.6, 2.6, 1, .95],
  adoquin: ['adoquin', '#ffffff', 1.75, 1.75, .8, .92], cemento: ['cemento', '#ffffff', 5, 5, .7, .95], baldosa: ['baldosa', '#ffffff', 1.6, 1.6, .7, .9], tierra: ['tierra', '#ffffff', 4, 4, 1, 1],
  piedra_blanca: ['piedra', '#ffffff', 1.9, 1.9, .7, .95], losa: ['sillar', '#e6dfd2', 2.4, 2.4, .6, .95], hierba: ['cesped', '#f4f2e4', 1.3, 1.3, 1, 1],
  losetas: ['sillar', '#ccd3e2', 1.7, 1.7, .35, .95],
  verde: ['revoco', '#6d7f74', 1.2, 1.2, .5, .75], bloque: ['sillar', '#cfccc2', 1.7, 1.4, .5, 1], piedra_clara: ['piedra', '#fdfaf6', 1.7, 1.7, .6, .95], sillar_gris: ['sillar', '#c3c8d2', 3, 3, .8, 1],
  ladrillo_mixto: ['ladrillo', '#e6b69a', 1.56, 1.56, .8, .9], ladrillo_claro: ['ladrillo_claro', '#ffffff', 1.56, 1.56, .8, .9],
  revoco: ['revoco', '#ffffff', 3, 3, .48, 1], t_color: ['teja', '#ffffff', 3.36, 3.6, 1, .95],
  campo: ['campo', '#ffffff', 1, 1, 0, 1], valle: ['campo', '#ffffff', 1, 1, 0, 1], lejos: ['campo_lejos', '#ffffff', 1, 1, 0, 1],
  lama: ['lama', '#ffffff', .44, .44, .7, .7], madera: ['madera', '#ffffff', 1.1, 2.4, 1, .85], panel: ['chapa', '#ffffff', 2.8, 2.8, .7, .7], piedra_cem: ['piedra', '#fffaf0', 1.7, 1.7, .6, .95], chapa: ['chapa', '#ffffff', 1.3, 1.3, 1, .55], liso: [null, '#ffffff', 1, 1, 0, .8], metal: [null, '#ffffff', 1, 1, 0, .5], vidrio: [null, '#ffffff', 1, 1, 0, .12], luz: [null, '#ffffff', 1, 1, 0, .3]
}
const cache = {}
export function preparar(anis) {
  const L = new T.TextureLoader(), esperas = []
  const tx = (n, color) => cache[n] ??= (() => { let t; esperas.push(new Promise((r, f) => { t = L.load(arch[n], r, undefined, f) })); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = color ? (n.startsWith('campo') ? Math.min(4, anis) : anis) : Math.min(2, anis); if (color) t.colorSpace = T.SRGBColorSpace; return t })()
  const terr = tx('terreno'); terr.minFilter = T.LinearFilter; terr.generateMipmaps = false
  const tie = tx('tierra', true), tien = tx('tierra_n'), m = {}
  for (const [k, [t, c, , , f, r]] of Object.entries(D)) {
    m[k] = new T.MeshStandardMaterial({ color: c, roughness: r, metalness: k === 'metal' ? .3 : 0, vertexColors: true, side: T.FrontSide, shadowSide: T.DoubleSide })
    if (k === 'piedra_cem') m[k].color.setRGB(1.36, 1.38, 1.46)
    if (k === 'piedra_blanca') m[k].color.setRGB(1.4, 1.46, 1.66)
    if (k === 'campo' || k === 'valle') { m[k].onBeforeCompile = s => {      // la foto aerea, de cerca, se ve borrosa: grano, terrones, hierba y los surcos segun la direccion de cada finca (terreno.webp, sacado de la foto y del Catastro)
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCu;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCu=vec2(position.y,normal.y);'); s.uniforms.terr = { value: terr }; s.uniforms.tie = { value: tie }; s.uniforms.tien = { value: tien }; s.uniforms.rui = { value: ruido }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vCu;uniform sampler2D terr,tie,tien;' + RUIDO)
        .replace('#include <map_fragment>', `#include <map_fragment>
vec2 wc=vMapUv*vec2(1800.,1400.);float lc=length(vViewPosition);vec4 tc=texture2D(terr,vMapUv);float ga=texelFetch(terr,ivec2(clamp(vMapUv,0.,.9999)*vec2(900.,700.)),0).r*3.14159;
float lab=smoothstep(.5,.6,tc.g)*(1.-smoothstep(.74,.86,tc.g)),mat=smoothstep(.75,.95,tc.g);
diffuseColor.rgb=GRADO(diffuseColor.rgb);float ro=smoothstep(.1,.28,(diffuseColor.r-diffuseColor.g)/(diffuseColor.r+diffuseColor.g+.001));diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.3,.59,.11))*vec3(1.16,.98,.74),ro*.85);      // rojo de los tejados, que en la foto se corre al suelo de al lado
float lb=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(diffuseColor.rgb,lb*vec3(1.07,.985,.83),smoothstep(.3,.62,lb)*.6)*(1.-.38*smoothstep(.36,.75,lb)*smoothstep(400.,60.,lc));      // los claros de la foto salen quemados y amarillos
float dc=(nc(wc*.13)-.5)*.13;if(lc<600.)dc+=(nc(wc*.42+5.)-.5)*.16*smoothstep(600.,150.,lc);if(lc<240.)dc+=(nc(wc*1.7)-.5)*.2*smoothstep(240.,60.,lc);
float su=dot(wc,vec2(-sin(ga),cos(ga)))+(nc(wc*.21)-.5)*.5,w1=fwidth(su/.8),w2=fwidth(su/11.);
if(lab>.01)dc+=lab*((sin(su*7.854)*.13+sin(su*15.7+1.)*.05)*(1.-smoothstep(.22,.6,w1))+(smoothstep(.9,1.,sin(su*.5712))*-.1+sin(su*.2856)*.035)*(1.-smoothstep(.12,.4,w2)));
diffuseColor.rgb*=1.+dc;
if(lc<55.){float kt=smoothstep(55.,14.,lc)*(1.-mat*.2);vec3 ti=texture2D(tie,wc*.27).rgb,tj=texture2D(tie,wc.yx*.83+.37).rgb;float li=dot(ti*tj,vec3(.333));diffuseColor.rgb*=mix(1.,clamp(pow(li*13.,1.15),.35,2.),kt);}
if(lc<150.)diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.03,.97,.74),(1.-lab)*smoothstep(.42,.72,nc(wc*.9+9.))*.5*smoothstep(150.,30.,lc));
diffuseColor.rgb*=1.-mat*.12;
float so=smoothstep(.17,.035,dot(diffuseColor.rgb,vec3(.3,.59,.11)))*smoothstep(190.,70.,lc);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.27,.19)*(.75+.5*nc(wc*.9)),so*.8);
float cu=smoothstep(.98,.86,vCu.y)*smoothstep(260.,70.,lc);if(cu>.01){float lar=(wc.x-wc.y)*.7,n1=nc(vec2(lar*.35,vCu.x*.9)),n2=nc(vec2(lar*1.3+7.,vCu.x*3.1)),n3=lc<60.?nc(vec2(lar*6.1,vCu.x*9.3)):.5;
diffuseColor.rgb*=1.-.14*cu;diffuseColor.rgb*=1.+cu*((n1-.5)*.75+(n2-.5)*.65+(n3-.5)*.6);float ye=smoothstep(.45,.62,n1*.6+n2*.4)*smoothstep(.3,.6,dot(diffuseColor.rgb,vec3(.33)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.71,.64)*(.8+.4*n3),cu*ye*.6);}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if(lc<60.){vec3 tn=(texture2D(tien,wc*.27).xyz+texture2D(tien,wc*.83+.37).xyz-1.)*smoothstep(60.,12.,lc);normal=normalize(normal+(viewMatrix*vec4(tn.x,0.,-tn.y,0.)).xyz*.75);}`) } }
    if (k === 'lejos') m[k].onBeforeCompile = s => { s.uniforms.rui = { value: ruido }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + RUIDO).replace('#include <map_fragment>', '#include <map_fragment>\nvec2 wc=vMapUv*3200.;float lc=length(vViewPosition);diffuseColor.rgb=GRADO(diffuseColor.rgb);diffuseColor.rgb*=1.+(nc(wc*.13+3.)-.5)*.13+(nc(wc*.42)-.5)*.14*smoothstep(900.,200.,lc);') }
    if (k.startsWith('t_') && k !== 't_losa') m[k].onBeforeCompile = s => {   // manchas grandes para que el dibujo no se repita
      s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nvec2 wt=vMapUv*3.3;float mt=na(wt*.31+7.)*.5+na(wt*vec2(1.1,.55))*.3+na(wt*vec2(3.1,1.3)+3.)*.2;diffuseColor.rgb*=mix(vec3(.80,.82,.84),vec3(1.2,1.17,1.13),mt);')
    }
    if (/revoco|adobe|arido|^g_/.test(k) || ['cemento', 'hierba', 'ladrillo', 'ladrillo_nuevo', 'ladrillo_oscuro', 'ladrillo_claro', 'ladrillo_mixto', 'piedra', 'piedra_blanca', 'piedra_cem', 'piedra_clara', 'tierra', 'sillar', 'sillar_gris', 'canto', 'adoquin', 'losetas'].includes(k)) { const [, , ex, ey] = D[k], uE = { value: new T.Vector2(ex, ey) }, suelo = ['cemento', 'hierba', 'canto', 'adoquin', 'losetas'].includes(k); m[k].userData.tipo = k.startsWith('ladrillo') ? 'ladrillo' : ['cemento', 'hierba'].includes(k) ? k : suelo ? 'suelo' : 'pared'      // que no compartan dibujo los suelos con las paredes
      m[k].onBeforeCompile = s => {      // manchas grandes para que el dibujo no se repita, y grano fino al arrimarse
      s.uniforms.rui = { value: ruido }; s.uniforms.uE = uE; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uE;' + NC).replace('#include <map_fragment>', `#include <map_fragment>
vec2 wq=vMapUv*uE;float lq=length(vViewPosition),dq=0.;
` + (suelo ? `if(lq<320.)dq=((nc(wq*.11+3.)-.5)*.2+(nc(wq*.47+9.)-.5)*.13)*smoothstep(320.,140.,lq);if(lq<40.){float gq=nc(wq*2.3);dq+=(gq-.5)*.12*smoothstep(40.,12.,lq);}if(lq<12.)dq+=((nc(wq*27.)-.5)*.2+(nc(wq*61.)-.5)*.26)*smoothstep(12.,2.5,lq);`
        : `if(lq<220.)dq=(nc(wq*vec2(.19,.27)+5.)-.5)*.2*smoothstep(220.,110.,lq);if(lq<4.)dq+=(nc(wq*73.)-.5)*.2*smoothstep(4.,1.5,lq);`) + (k === 'hierba' ? 'dq*=1.5;{float se=smoothstep(.5,.85,nc(wq*.55+17.)*.65+nc(wq*2.1)*.35);diffuseColor.rgb*=mix(vec3(1.),vec3(1.3,1.1,.86),se*.55);}' : '')
        + (k === 'cemento' ? 'if(vColor.g>vColor.r*1.2){float g1=nc(wq*95.),g2=nc(wq*210.);diffuseColor.rgb=vec3(.4)*(1.+((g1-.5)*.5+(g2-.5)*.45)*smoothstep(16.,3.,lq)+(nc(wq*.7)-.5)*.1);}' : '')      // suelo de goma de los columpios: granza, sin las grietas del cemento
        + (k.startsWith('ladrillo') ? 'if(lq<45.){float fi=floor(vMapUv.y*24.),co=floor(vMapUv.x*6.+.5*mod(fi,2.)+.5);vec2 hc=mod(vec2(co,fi),251.);float h=texture2D(rui,(hc*vec2(7.,13.)+.5)/256.).r,h2=texture2D(rui,(hc*vec2(17.,5.)+90.5)/256.).r;diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.84,.8,.79),vec3(1.1,1.1,1.1),h)*(h2>.93?.74:1.),smoothstep(45.,18.,lq));}' : '')      // cada ladrillo con su cochura
        + 'diffuseColor.rgb*=1.+dq;'); if (k === 'cemento') s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(vColor.g>vColor.r*1.2)normal=nonPerturbedNormal;') } }
    if (t) { m[k].map = tx(t, true); if (f) m[k].normalMap = tx(t + '_n'); if (f) m[k].normalScale.setScalar(t === 'revoco' ? f * .55 : f) }
  }
  m.hojas = new T.MeshStandardMaterial({ map: tx('hojas', true), alphaTest: .42, side: T.DoubleSide, shadowSide: T.DoubleSide, roughness: 1 })
  return Promise.all(esperas).then(() => { m.campo.userData.terreno = terr.image; return m })
}
// ruido y revelado de la foto aerea: algo mas de color y de contraste, que de origen viene palida
const RUIDO = NC + 'vec3 GRADO(vec3 c){float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.38);return max(c*mix(.62,1.02,smoothstep(.02,.55,l))*vec3(1.02,.985,.9),0.);}'
export const escala = k => [D[k][2], D[k][3]]
