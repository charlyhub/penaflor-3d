import * as T from 'three'
// Hora del dia, faroles, lluvia y nieve. Sol calculado para la latitud del pueblo (41,72 N) a primeros de septiembre.
const RAD = Math.PI / 180, LAT = 41.72 * RAD, DEC = 8 * RAD, MEDIODIA = 14.33, LUNA = new T.Vector3(.45, .72, .53).normalize()
export const solEn = h => { const a = (h - MEDIODIA) * 15 * RAD; return new T.Vector3(-Math.cos(DEC) * Math.sin(a), Math.sin(LAT) * Math.sin(DEC) + Math.cos(LAT) * Math.cos(DEC) * Math.cos(a), Math.sin(LAT) * Math.cos(DEC) * Math.cos(a) - Math.cos(LAT) * Math.sin(DEC)) }
// altura del sol, color y fuerza del sol, luz del cielo, luz del suelo, fuerza, cenit, horizonte, bruma, nubes, resplandor, faroles
const TABLA = [
  [36, '#fff5e6', 3.5, '#e3e8ee', '#c0b096', 2.1, [.25, .46, .76], [.79, .85, .89], '#c9d5dc', [.96, .965, .97], 0, 0],
  [12, '#ffe2b6', 3.0, '#dfe3ea', '#bda88c', 1.75, [.26, .44, .72], [.85, .83, .77], '#d2cfc5', [.98, .94, .88], .25, 0],
  [3, '#ffb274', 1.9, '#d2cfda', '#a58d7c', 1.6, [.2, .31, .54], [.88, .6, .38], '#cbb09a', [.95, .62, .44], .6, 0],
  [-2, '#ff8a50', 0, '#a4acca', '#8a8390', 1.35, [.09, .15, .34], [.55, .31, .24], '#8a7a82', [.5, .29, .28], .35, .75],
  [-8, '#9db4e0', 0, '#8794b8', '#666878', 1.0, [.014, .026, .072], [.055, .07, .14], '#3a425a', [.045, .052, .09], 0, 1],
  [-14, '#a9bbe0', .42, '#7f8db2', '#5a5d70', .8, [.005, .01, .03], [.02, .03, .062], '#1f273a', [.022, .027, .046], 0, 1]
].map(f => f.map(v => typeof v === 'string' ? new T.Color(v) : Array.isArray(v) ? new T.Vector3(...v) : v))
const RUIDO = 'uniform sampler2D aRuido;float na(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture2D(aRuido,(i+f+.5)/256.).r;}'
const grano = (() => { const d = new Uint8Array(65536); let s = 77; for (let i = 0; i < 65536; i++) d[i] = (s = s * 16807 % 2147483647) >> 8 & 255; const t = new T.DataTexture(d, 256, 256, T.RedFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t })()
const TECHO = `uniform highp sampler2D aTecho;uniform vec4 aZona;uniform vec2 aAlto;
float techo(vec2 p){vec2 u=(p-aZona.xy)/aZona.zw;if(aAlto.y<=0.||u.x<0.||u.y<0.||u.x>1.||u.y>1.)return -999.;return aAlto.x-texture2D(aTecho,vec2(u.x,1.-u.y)).r*aAlto.y;}`
const vacia = new T.DataTexture(new Float32Array(4), 1, 1, T.RGBAFormat, T.FloatType); vacia.needsUpdate = true
const U = { aAmb: { value: new T.Vector3() }, aLuces: { value: vacia }, aReja: { value: new T.Vector4(0, 0, 0, 0) }, aCielo: { value: new T.Vector3() }, aTecho: { value: vacia }, aZona: { value: new T.Vector4(0, 0, 1, 1) }, aAlto: { value: new T.Vector2() }, aRuido: { value: grano }, aSuelo: { value: vacia }, aZonS: { value: new T.Vector4(0, 0, 1, 1) } }
const CELDA = 8, POR = 6, ALCANCE = 17
// desgaste: humedad y polvo al pie de las paredes, chorretones, manchas grandes, sombra en los encuentros con el suelo y bajo los aleros, y grano fino de cerca
const DESGASTE = `{vec3 nq=(vec4(nonPerturbedNormal,0.)*viewMatrix).xyz;float ld=length(vViewPosition);vec2 us=(aw.xz-aZonS.xy)/aZonS.zw;
 vec2 su=us.x>0.&&us.y>0.&&us.x<1.&&us.y<1.?texture2D(aSuelo,us).rg:vec2(-999.,0.);float hs=aw.y-su.x;vec2 wp;
 if(abs(nq.y)<.4){wp=vec2(dot(aw.xz,normalize(vec2(-nq.z,nq.x)+1e-5)),aw.y);
  float gr=na(wp*.21+11.)*.62+na(wp*.83+3.)*.38,ch=smoothstep(.3,.65,na(wp*vec2(.13,.09)+21.)),ba=smoothstep(1.,.05,hs+(na(wp*1.6)-.5)*1.1)*step(-3.,hs);
  if(ch>.01)ch*=smoothstep(.34,.62,na(vec2(wp.x*1.9,wp.y*.17))*(.45+na(vec2(wp.x*6.3,wp.y*.4))));
  diffuseColor.rgb*=(.89+.22*gr)*(1.-.12*ch);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.76,.7,.62),ba*.62);diffuseColor.rgb*=mix(.74,1.,smoothstep(-.05,.3,hs)+step(hs,-3.));
  if(hs>1.4){vec2 nt=normalize(nq.xz+1e-5),pe=aw.xz+nt*.15,tg=vec2(-nt.y,nt.x)*.17;float so=0.;for(int i=-1;i<2;i++){float tj=techo(pe+tg*float(i))-aw.y;so+=smoothstep(1.15,.1,tj)*smoothstep(-.12,.02,tj);}diffuseColor.rgb*=1.-.1*so*smoothstep(1.4,2.1,hs);}}
 else{wp=aw.xz;if(nq.y>.7&&hs<.8&&hs>-3.){float o=smoothstep(.06,.5,su.y);diffuseColor.rgb*=(1.-.36*o)*(.88+.24*(na(wp*.16+5.)*.6+na(wp*.71)*.4));}}
 if(ld<11.){float g1=na(wp*41.),g2=na(wp*97.),ce=smoothstep(11.,2.5,ld);diffuseColor.rgb*=1.+((g1-.5)*.2+(g2-.5)*.17)*ce;vec3 tu=abs(nq.y)<.4?normalize(vec3(-nq.z,0.,nq.x)):vec3(1.,0.,0.),tv=abs(nq.y)<.4?vec3(0.,1.,0.):vec3(0.,0.,1.);float e1=na(wp*41.+vec2(.6,0.))-g1,e2=na(wp*41.+vec2(0.,.6))-g1;normal=normalize(normal-(viewMatrix*vec4(tu*e1+tv*e2,0.)).xyz*.19*ce);}}`
// revocos: grietas finas y alguna calva abajo, donde la humedad levanta la cal. Solo en unos pocos trozos de pared
const REVOCO = `{vec3 nq=(vec4(nonPerturbedNormal,0.)*viewMatrix).xyz;float ld=length(vViewPosition);if(abs(nq.y)<.4&&ld<48.){vec2 wp=vec2(dot(aw.xz,normalize(vec2(-nq.z,nq.x)+1e-5)),aw.y),us=(aw.xz-aZonS.xy)/aZonS.zw;float ce=smoothstep(48.,26.,ld),z=na(wp*.12+31.);
 float hs=z>.57&&us.x>0.&&us.y>0.&&us.x<1.&&us.y<1.?aw.y-texture2D(aSuelo,us).r:99.;
 if(hs<2.){float bo=na(wp*1.1+40.)*.55+na(wp*3.7)*.3+na(wp*13.)*.15,ca=(smoothstep(.56,.72,z)*.62+bo-.74)-max(hs,0.)*.42;
  if(hs>-.5&&ca>-.05){float d=smoothstep(0.,.02,ca),e=smoothstep(-.035,0.,ca)*(1.-d);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.86,.79,.69)*(.76+.46*na(wp*23.)),d*ce);diffuseColor.rgb*=1.-.3*e*ce;}}
 float mg=ld<20.?smoothstep(.66,.8,na(wp*.27+50.)):0.;if(mg>.01){vec2 q=wp*vec2(.62,.1)+(vec2(na(wp*3.1),na(wp*2.7+9.))-.5)*.1+(vec2(na(wp*11.),na(wp*9.+4.))-.5)*.022;float g=na(q+3.)-.5,px=length(vec2(length(dFdx(wp)),length(dFdy(wp))))*.7,gd=abs(g)/max(length(vec2(dFdx(g),dFdy(g))),1e-5)*px,an=.0035*(.4+na(wp*1.9));diffuseColor.rgb*=1.-.5*smoothstep(an+px,an*.3,gd)*min(1.,an/px+.15)*mg*smoothstep(20.,9.,ld);}}}`
// cristales: reflejan el cielo segun se miran
const CRISTAL = `{vec3 vd=normalize(vViewPosition),rf=(vec4(reflect(-vd,nonPerturbedNormal),0.)*viewMatrix).xyz;float fr=.07+.75*pow(1.-max(dot(nonPerturbedNormal,vd),0.),4.);float al=smoothstep(-.06,.12,rf.y+(na(aw.xz*.8+aw.y)-.5)*.1);totalEmissiveRadiance+=mix(aCielo*.16,aCielo*mix(1.,.72,rf.y),al)*fr;}`
// sombra: la fina si el punto cae dentro de su recuadro, la del pueblo si no
const LUZ = T.ShaderChunk.lights_fragment_begin.replace(/getShadow\( directionalShadowMap\[ i \][^;]*?vDirectionalShadowCoord\[ i \] \)/, 'sombraDos()').replace(/(directionalLight = directionalLights\[ i \];)/, '#if UNROLLED_LOOP_INDEX == 0\n$1').replace(/(directLight\.color \*= \( directLight\.visible && receiveShadow \) \? sombraDos[\s\S]*?RE_Direct\([^;]*;)/, '$1\n#endif')
// paredes, suelos, tejas y hojas no brillan: basta la luz difusa y se ahorra calculo
const MATE = LUZ.replace(/RE_Direct\( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight \);(?=\s*#endif)/, 'reflectedLight.directDiffuse+=max(dot(geometryNormal,directLight.direction),0.)*directLight.color*BRDF_Lambert(material.diffuseColor);')
const SOMBRA = `
#if NUM_DIR_LIGHT_SHADOWS > 1
float sombraDos(){vec3 q=vDirectionalShadowCoord[1].xyz/vDirectionalShadowCoord[1].w;vec2 b=abs(q.xy-.5);float k=smoothstep(.49,.44,max(b.x,b.y))*step(q.z,1.),a=1.;DirectionalLightShadow s;
 if(k<1.){s=directionalLightShadows[0];a=getShadow(directionalShadowMap[0],s.shadowMapSize,s.shadowIntensity,s.shadowBias,s.shadowRadius,vDirectionalShadowCoord[0]);}
 if(k>0.){s=directionalLightShadows[1];a=mix(a,getShadow(directionalShadowMap[1],s.shadowMapSize,s.shadowIntensity,s.shadowBias,s.shadowRadius,vDirectionalShadowCoord[1]),k);}return a;}
#endif`
const parche = (previo, holgura, extra = '', mate) => function (s, r) {
  previo?.call(this, s, r); Object.assign(s.uniforms, U)
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform vec3 aAmb,aCielo;uniform highp sampler2D aSuelo;uniform vec4 aZonS;uniform highp sampler2D aLuces;uniform vec4 aReja;${RUIDO}${TECHO}
float raso(vec3 w){float s=0.;vec2 q=(vec2(na(w.xz*3.1),na(w.zx*3.7+5.))-.5)*.9;for(int i=0;i<6;i++){float a=float(i)*1.047;s+=step(techo(w.xz+q+vec2(cos(a),sin(a))*.38)-${holgura},w.y);}return s/6.;}`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
vec3 aw=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz;float aMoja=0.;${extra}
if(aAmb.y+aAmb.z>.001){vec3 nw=(vec4(nonPerturbedNormal,0.)*viewMatrix).xyz;float aire=raso(aw+nw*.1),lej=length(vViewPosition);
 aMoja=aAmb.y*mix(.35,1.,smoothstep(.3,.8,nw.y))*mix(.25,1.,aire);
 float ch=nw.y>.95&&roughness<.97?smoothstep(.66,.74,na(aw.xz*.62)*.72+na(aw.xz*2.1)*.28)*aAmb.y*aire*smoothstep(75.,30.,lej):0.;
 diffuseColor.rgb*=1.-aMoja*.36-ch*.18;roughnessFactor=mix(roughnessFactor,.34,aMoja*.75);roughnessFactor=mix(roughnessFactor,.09,ch);normal=normalize(mix(normal,nonPerturbedNormal,ch*.93));
 float fr=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),5.);totalEmissiveRadiance+=aCielo*fr*max(aMoja*.2*smoothstep(.5,.9,nw.y)*step(roughness,.97),ch*.62);
 float ni=aAmb.z>.001&&roughness>.2?smoothstep(.3,.62,aAmb.z*smoothstep(.25,.62,nw.y)*aire+(na(aw.xz*1.3)*.6+na(aw.xz*5.1)*.4-.5)*.42):0.;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.885,.93)*(.94+.1*na(aw.xz*3.)),ni);roughnessFactor=mix(roughnessFactor,.92,ni);normal=normalize(mix(normal,nonPerturbedNormal,ni*.75));aMoja*=1.-ni;}`)
    .replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>' + SOMBRA).replace('#include <lights_fragment_begin>', mate ? MATE : LUZ)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
if(aAmb.x>.001){reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,vec3(dot(reflectedLight.indirectDiffuse,vec3(.3,.59,.11)))*vec3(.88,.97,1.2),aAmb.x*.6);reflectedLight.directDiffuse=mix(reflectedLight.directDiffuse,vec3(dot(reflectedLight.directDiffuse,vec3(.3,.59,.11)))*vec3(.9,.98,1.15),aAmb.x*.6);ivec2 ce=ivec2(floor((aw.xz-aReja.xy)/${CELDA}.));if(ce.x>=0&&ce.y>=0&&ce.x<int(aReja.z)&&ce.y<int(aReja.w)){vec3 su=vec3(0.),sp=vec3(0.),vv=normalize(vViewPosition);
 for(int i=0;i<${POR};i++){vec4 l=texelFetch(aLuces,ivec2(ce.x*${POR}+i,ce.y),0);if(l.w<-50.)break;vec3 L=l.xyz-aw;float d=length(L);if(d>${ALCANCE}.)continue;
  float q=d/${ALCANCE}.,at=(1.-q*q);at=at*at/(1.+d*d*.075);if(l.w<50.)at*=smoothstep(-1.7,-.95,dot(-L.xz,vec2(cos(l.w),sin(l.w))));at*=smoothstep(-.55,.2,L.y/d);
  vec3 lv=(viewMatrix*vec4(L/d,0.)).xyz;su+=at*max(dot(normal,lv)*.8+.2,0.)*step(0.,dot(nonPerturbedNormal,lv)+.05);if(aMoja>.01){float e=max(dot(normal,normalize(lv+vv)),0.);sp+=at*pow(e,mix(24.,220.,1.-roughnessFactor))*aMoja;}}
 vec3 co=vec3(1.,.72,.42)*aAmb.x;reflectedLight.directDiffuse+=su*co*diffuseColor.rgb*2.6;reflectedLight.directSpecular+=sp*co*1.5;}}`)
}
export function ambiente({ R, S, sol, hemi, cielo, fijaSol }) {
  const cu = cielo.material.uniforms, ini = { h: 16, ll: 0, ni: 0 }, act = { ...ini }, meta = { ...ini }, F = TABLA[0].map(v => v.clone ? v.clone() : v), gris = new T.Vector3(), cg = new T.Color()
  let t = 0, MU = null, hechoTecho = false, dirAntes = null, luz = null, halo = null, sombraEn = 0
  const pon = () => {
    const d = solEn(act.h), al = Math.asin(d.y) / RAD; let i = 0; while (i < TABLA.length - 2 && al < TABLA[i + 1][0]) i++
    const a = TABLA[i], b = TABLA[i + 1], k = Math.max(0, Math.min(1, (a[0] - al) / (a[0] - b[0]))); for (let j = 1; j < a.length; j++) a[j].clone ? F[j].copy(a[j]).lerp(b[j], k) : F[j] = a[j] + (b[j] - a[j]) * k
    const nub = Math.max(act.ll, Math.min(1, act.ni * 1.6)), L = v => v.x * .3 + v.y * .59 + v.z * .11, g = (L(F[6]) * .35 + L(F[7]) * .65) * .74; gris.set(g * .95, g, g * 1.06)
    const dia = al > -4; sol.color.copy(F[1]).lerp(cg.set('#dfe4ea'), nub * .6); sol.intensity = F[2] * (1 - .9 * nub); hemi.color.copy(F[3]).lerp(cg.set('#dfe3e8').multiplyScalar(F[5] / 2.1 * .5 + .5), nub * .5); hemi.groundColor.copy(F[4]).lerp(cg.set('#d5dbe4'), act.ni * .5); hemi.intensity = F[5] * (1 - .2 * act.ll + (al < -4 ? .3 : .04) * act.ni)
    const v = dia ? d.clone().setY(Math.max(d.y, .06)).normalize() : LUNA; if (!dirAntes || dirAntes.distanceTo(v) > .002) { dirAntes = v.clone(); fijaSol(v) }
    cu.cen.value.copy(F[6]); cu.hor.value.copy(F[7]); cu.nube.value.copy(F[9]); cu.gris.value.copy(gris); cu.ast.value.copy(dia ? d : LUNA); cu.k.value.set(nub, F[10], Math.max(0, Math.min(1, (-al - 4) / 8)), dia ? 0 : 1)
    S.fog.color.copy(F[8]).lerp(cg.setRGB(gris.x, gris.y, gris.z), nub); S.fog.near = 320 - 280 * nub; S.fog.far = 1500 - 700 * act.ll - 1000 * act.ni * (1 - act.ll)
    const no = Math.max(F[11], 0); U.aAmb.value.set(no, act.ll, act.ni); U.aCielo.value.copy(F[7]).lerp(gris, nub).multiplyScalar(.75); if (luz) luz.emissiveIntensity = no * 1.9; if (halo) { halo.visible = no > .01; halo.material.uniforms.a.value = no * (.42 + .3 * nub) }
    const claro = Math.min(1, F[5] / 2.1 + .08); lluvia.material.uniforms.c.value.setRGB(.72 * claro, .77 * claro, .84 * claro); copos.material.uniforms.c.value.setRGB(.96 * claro + .06, .97 * claro + .06, claro + .07)
    lluvia.visible = act.ll > .02; lluvia.material.uniforms.a.value = act.ll; copos.visible = meta.ni > 0 && act.ni > .01; copos.material.uniforms.a.value = Math.min(1, act.ni * 3)
  }
  // ---- gotas y copos: siguen a quien anda, y no caen donde hay techo ----
  const particulas = (n, dos) => { const p = new Float32Array(n * 3 * (dos ? 2 : 1)), e = new Float32Array(n * (dos ? 2 : 1)); for (let i = 0; i < n; i++) { const q = [Math.random(), Math.random(), Math.random()]; for (let k = 0; k < (dos ? 2 : 1); k++) { const j = i * (dos ? 2 : 1) + k; p.set(q, j * 3); e[j] = k } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('e', new T.BufferAttribute(e, 1)); return g }
  const comun = () => ({ t: { value: 0 }, a: { value: 0 }, c: { value: new T.Color() }, pix: { value: 1 }, aTecho: U.aTecho, aZona: U.aZona, aAlto: U.aAlto })
  const mat = (vs, fs) => new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: comun(), vertexShader: `attribute float e;uniform float t,pix;varying float f;${TECHO}\n` + vs, fragmentShader: 'uniform vec3 c;uniform float a;varying float f;' + fs })
  const lluvia = new T.LineSegments(particulas(3200, true), mat(`void main(){vec3 B=vec3(20.,13.,20.),q=position*B+vec3(.9,-1.,.3)*vec3(t,t*9.5,t)*(.85+.3*fract(position.x*37.));vec3 w=cameraPosition+mod(q-cameraPosition,B)-B*.5;
    float r=length(w.xz-cameraPosition.xz);f=smoothstep(.5,1.6,r)*smoothstep(10.,6.,r)*(1.-e*.75);if(w.y<techo(w.xz)-.05)f=0.;w+=e*vec3(-.035,.4,-.012);gl_Position=f<=0.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(w,1.);}`, 'void main(){gl_FragColor=vec4(c,f*a*.42);\n#include <colorspace_fragment>\n}'))
  const copos = new T.Points(particulas(5200, false), mat(`void main(){vec3 B=vec3(26.,14.,26.),q=position*B+vec3(.35*t,-1.15*t*(.75+.5*fract(position.z*91.)),.15*t);float s=position.x*50.;q.xz+=vec2(sin(t*.9+s),cos(t*.7+s*1.7))*.28;vec3 w=cameraPosition+mod(q-cameraPosition,B)-B*.5;
    float r=length(w-cameraPosition);f=smoothstep(.5,1.4,r)*smoothstep(13.,8.,r);if(w.y<techo(w.xz)-.05)f=0.;vec4 m=viewMatrix*vec4(w,1.);gl_Position=f<=0.?vec4(2.,2.,2.,1.):projectionMatrix*m;gl_PointSize=min(pix*(.018+.02*fract(position.y*57.))/max(-m.z,.3),pix*.02);}`, 'void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c,f*a*smoothstep(.5,.22,d)*.92);\n#include <colorspace_fragment>\n}'))
  for (const o of [lluvia, copos]) { o.frustumCulled = false; o.visible = false; o.raycast = () => {}; o.renderOrder = 5; S.add(o) }
  const mideTecho = () => {                                 // vista desde arriba, una sola vez: a que altura esta lo primero que toca el agua
    if (hechoTecho || !MU) return; hechoTecho = true; const X = -200, Y = -400, A = 640, y1 = 110, y0 = -140, c = new T.OrthographicCamera(-A / 2, A / 2, A / 2, -A / 2, 0, y1 - y0); c.position.set(X + A / 2, y1, Y + A / 2); c.up.set(0, 0, -1); c.lookAt(X + A / 2, y0, Y + A / 2); c.updateMatrixWorld()
    const w = new T.WebGLRenderTarget(2048, 2048); w.depthTexture = new T.DepthTexture(2048, 2048, T.UnsignedIntType); w.depthTexture.minFilter = w.depthTexture.magFilter = T.NearestFilter
    const oc = [cielo, lluvia, copos, halo].map(o => { const v = o.visible; o.visible = false; return [o, v] }), ve = [MU.userData.cristo, MU.userData.escuela].map(o => { const v = o.visible; o.visible = true; return [o, v] }), sa = R.shadowMap.enabled
    S.overrideMaterial = new T.MeshBasicMaterial({ side: T.DoubleSide }); R.setRenderTarget(w); R.clear(); R.render(S, c); R.setRenderTarget(null); S.overrideMaterial = null; R.shadowMap.enabled = sa; for (const [o, v] of [...oc, ...ve]) o.visible = v
    U.aTecho.value = w.depthTexture; U.aZona.value.set(X, Y, A, A); U.aAlto.value.set(y1, y1 - y0)
  }
  // altura del suelo y cercania a los edificios, en una rejilla de 62 cm
  const mideSuelo = (E, H) => {
    const N = 1024, A = 640, X = -200, Z = -400, k = N / A, c = Object.assign(document.createElement('canvas'), { width: N, height: N }), x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, N, N); x.fillStyle = '#000'
    for (const e of E.cuerpos) if (!e.base) for (const { g } of e.tejado) { x.beginPath(); for (const r of g) { r.forEach((p, i) => x[i ? 'lineTo' : 'moveTo']((p[0] - X) * k, (-p[1] - Z) * k)); x.closePath() } x.fill('evenodd') }
    const px = x.getImageData(0, 0, N, N).data; let a = new Float32Array(N * N), b = new Float32Array(N * N); for (let i = 0; i < N * N; i++) a[i] = 1 - px[i * 4] / 255
    for (let v = 0; v < 2; v++) { for (let j = 0; j < N; j++) for (let i = 1; i < N - 1; i++) { const q = j * N + i; b[q] = (a[q - 1] + a[q] * 2 + a[q + 1]) / 4 } for (let j = 1; j < N - 1; j++) for (let i = 0; i < N; i++) { const q = j * N + i; a[q] = (b[q - N] + b[q] * 2 + b[q + N]) / 4 } }
    const d = new Uint16Array(N * N * 2), h = T.DataUtils.toHalfFloat, R4 = 4, M = N / R4, al = new Float32Array((M + 1) * (M + 1)); for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) al[j * (M + 1) + i] = H(X + i * R4 / k, -(Z + j * R4 / k))
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = (i + .5) / R4, w = (j + .5) / R4, I = u | 0, J = w | 0, fu = u - I, fw = w - J, q = J * (M + 1) + I; d[(j * N + i) * 2] = h((al[q] * (1 - fu) + al[q + 1] * fu) * (1 - fw) + (al[q + M + 1] * (1 - fu) + al[q + M + 2] * fu) * fw); d[(j * N + i) * 2 + 1] = h(a[j * N + i]) }
    const t = new T.DataTexture(d, N, N, T.RGFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; U.aSuelo.value = t; U.aZonS.value.set(X, Z, A, A)
  }
  let luces = null
  const monta = (g, mats, E, H) => {
    mideSuelo(E, H); const gasta = new Set(Object.entries(mats).filter(([k]) => /^(piedra|sillar|ladrillo|revoco|arido|adobe|g_|bloque|canto|cemento|adoquin|baldosa|tierra|losa|losetas|verde)/.test(k)).map(q => q[1]))
    const rev = new Set(Object.entries(mats).filter(([k]) => /^(revoco|g_(crema|claro|ocre|gris))/.test(k)).map(q => q[1])); MU = g; luz = mats.luz; luz.emissive.set('#ffc98a'); const vistos = new Set()
    g.traverse(o => { for (const m of o.material ? [o.material].flat() : []) if (m.isMeshStandardMaterial && !vistos.has(m)) { vistos.add(m); const ho = o.isInstancedMesh ? '2.6' : '.45'; const previo = Object.hasOwn(m, 'onBeforeCompile') ? m.onBeforeCompile : null; const mate = ![mats.vidrio, mats.metal, mats.liso, mats.luz].includes(m), ex = m === mats.vidrio ? CRISTAL : gasta.has(m) ? DESGASTE + (rev.has(m) ? REVOCO : '') : '', cl = (previo ? 'amb-' + previo.length + String(previo).length : 'amb') + ho + ex.length + mate + (m.userData.tipo || ''); m.onBeforeCompile = parche(previo, ho, ex, mate); m.customProgramCacheKey = () => cl; m.needsUpdate = true } })
    const L = g.userData.luces, x0 = Math.min(...L.map(l => l[0])) - ALCANCE, z0 = Math.min(...L.map(l => l[2])) - ALCANCE, nx = Math.ceil((Math.max(...L.map(l => l[0])) + ALCANCE - x0) / CELDA), nz = Math.ceil((Math.max(...L.map(l => l[2])) + ALCANCE - z0) / CELDA), d = new Float32Array(nx * POR * nz * 4)
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = x0 + i * CELDA, b = z0 + j * CELDA, ce = L.map(l => [Math.hypot(Math.max(a - l[0], 0, l[0] - a - CELDA), Math.max(b - l[2], 0, l[2] - b - CELDA)), l]).filter(q => q[0] < ALCANCE).sort((p, q) => p[0] - q[0]).slice(0, POR); for (let k = 0; k < POR; k++) d.set(ce[k] ? ce[k][1] : [0, 0, 0, -99], ((j * nx * POR) + i * POR + k) * 4) }
    const tx = new T.DataTexture(d, nx * POR, nz, T.RGBAFormat, T.FloatType); tx.needsUpdate = true; U.aLuces.value = tx; const d0 = d.slice(), h0 = L.flatMap(l => l.slice(0, 3)); luces = ([a, b], v) => { for (let q = 0; q < d.length; q += 4) for (let i = a; i < b; i++) if (d0[q] === Math.fround(L[i][0]) && d0[q + 1] === Math.fround(L[i][1]) && d0[q + 2] === Math.fround(L[i][2])) { if (v) d.set(d0.subarray(q, q + 4), q); else d.set([0, 0, 0, -99], q) } tx.needsUpdate = true; const P = halo.geometry.attributes.position; for (let i = a; i < b; i++) P.setY(i, v ? h0[i * 3 + 1] : -1e4); P.needsUpdate = true }; U.aReja.value.set(x0, z0, nx, nz)
    const hg = new T.BufferGeometry(); hg.setAttribute('position', new T.Float32BufferAttribute(L.flatMap(l => l.slice(0, 3)), 3))
    halo = new T.Points(hg, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { a: { value: 0 }, pix: { value: 1 } }, vertexShader: 'uniform float pix;varying float f;void main(){vec4 m=modelViewMatrix*vec4(position,1.);f=smoothstep(260.,60.,-m.z);m.xyz*=1.-.35/max(-m.z,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(pix*1.5/max(-m.z,.5),pix*.5);}', fragmentShader: 'uniform float a;varying float f;void main(){float d=length(gl_PointCoord-.5)*2.;float k=max(0.,1.-d);gl_FragColor=vec4(vec3(1.,.66,.34)*k*k*k*a*f,1.);}' }))
    halo.frustumCulled = false; halo.raycast = () => {}; S.add(halo); pon()
  }
  const igual = () => act.h === meta.h && act.ll === meta.ll && act.ni === meta.ni
  return {
    monta, meta, pon, luces: (q, v) => luces?.(q, v), noche: () => U.aAmb.value.x,
    fija(h, c, ya) { meta.h = h; meta.ll = c === 'lluvia' ? 1 : 0; meta.ni = c === 'nieve' ? 1 : 0; if (c !== 'despejado') mideTecho(); act.h = h; if (ya) Object.assign(act, meta); pon() },
    paso(dt) { t += dt; if (t > 4000) t = 0; if (igual()) return; const ir = (a, b, v) => a < b ? Math.min(b, a + v * dt) : Math.max(b, a - v * dt); act.ll = ir(act.ll, meta.ll, .7); act.ni = ir(act.ni, meta.ni, meta.ni ? .22 : .7); pon() },
    antes(cam) { mideTecho(); const p = R.domElement.height / 2 / Math.tan(cam.fov * RAD / 2); lluvia.material.uniforms.t.value = copos.material.uniforms.t.value = t; copos.material.uniforms.pix.value = p; if (halo) halo.material.uniforms.pix.value = p }
  }
}
