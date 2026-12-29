// una sola tabla de ruido para suelo y copas: mirarla cuesta mucho menos que calcularlo en cada punto
import * as T from 'three'
const N = 256, d = new Uint8Array(N * N); { let s = 7919; for (let i = 0; i < d.length; i++) d[i] = (s = s * 16807 % 2147483647) >> 8 & 255 }
export const ruido = new T.DataTexture(d, N, N, T.RedFormat); ruido.wrapS = ruido.wrapT = T.RepeatWrapping; ruido.minFilter = ruido.magFilter = T.LinearFilter; ruido.unpackAlignment = 1; ruido.needsUpdate = true
export const NC = '\nuniform sampler2D rui;float nc(vec2 p){vec2 i=floor(p),f=p-i;return texture2D(rui,(i+f*f*(3.-2.*f)+.5)/256.).r;}\n'
