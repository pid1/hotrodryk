// Light for Snowy Peak. One low sun (real shadows on high and medium), a blue-violet dusk sky, moving aurora green, and lamps baked into vertices while loading.
// Snow gets a soft wrap at the shadow line, blue shade, wind texture and sparkles. Everything outdoors goes through lit() so colours always agree.
import * as THREE from 'three'; import { FOGX } from '../../lib/atmosphere.js';
export const SUN = new THREE.Vector3(-.80, .235, -.42).normalize();
export const U = { uT: { value: 0 }, uAur: { value: new THREE.Color(.03, .11, .07) } };
/** warm lamps and coloured lights: add(x,y,z,colour,reach,gain), then at() sums them for a point and a normal */
export class Lamps {
  constructor() { this.m = new Map(); this.S = 24; }
  add(x, y, z, c, r = 16, g = 1) { const S = this.S, l = [x, y, z, c[0] * g, c[1] * g, c[2] * g, r]; for (let i = Math.floor((x - r) / S); i <= Math.floor((x + r) / S); i++) for (let k = Math.floor((z - r) / S); k <= Math.floor((z + r) / S); k++) { const q = i * 65537 + k; (this.m.get(q) ?? this.m.set(q, []).get(q)).push(l); } }
  at(x, y, z, nx, ny, nz, o) {
    o[0] = o[1] = o[2] = 0; const a = this.m.get(Math.floor(x / this.S) * 65537 + Math.floor(z / this.S)); if (!a) return o;
    for (const l of a) { const dx = l[0] - x, dy = l[1] - y, dz = l[2] - z, d2 = dx * dx + dy * dy + dz * dz, r = l[6]; if (d2 > r * r) continue; const d = Math.sqrt(d2) + .01, n = Math.max(0, (nx * dx + ny * dy + nz * dz) / d * .75 + .25), f = 1 - d / r, k = n * f * f * (1.4 / (1 + d2 * .03)); o[0] += l[3] * k; o[1] += l[4] * k; o[2] += l[5] * k; } return o;
  }
}
export const enc = v => Math.min(255, Math.sqrt(Math.max(0, v) / 4) * 255 + .5) | 0; // light in 8 bits: value = a*a*4
const SKY = `
uniform vec3 uAur; uniform float uT;
vec3 amb(vec3 n){ float u=n.y*.5+.5; vec3 a=mix(vec3(.066,.062,.130),vec3(.082,.108,.300),u); float g=max(0.,dot(n,vec3(-.86,.1,-.45))*.5+.5); a+=vec3(.20,.072,.075)*g*g*(1.-.55*abs(n.y)); return a+uAur*(.25+.75*max(n.y,0.)); }`;
export const LIT = `${SKY}
uniform sampler2D tSnow;
float sunShade(){
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
 return receiveShadow?getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowIntensity,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]):1.;
#else
 return 1.;
#endif
}
// alpenglow: the higher you are, the more of the last sun you catch
vec3 lit(vec3 alb,vec3 n,vec3 p,vec3 lamp,float occ,float snow){
 vec3 L=vec3(${SUN.toArray().map(v => v.toFixed(4)).join(',')}); float hi=smoothstep(-30.,95.,p.y); vec3 sc=mix(vec3(.80,.37,.37),vec3(1.22,.50,.32),hi)*(.40+.52*hi)*uSunK;
 float nl=dot(n,L), sh=sunShade(), w=.10+.22*snow, k=clamp((nl+w)/(1.+w),0.,1.); k*=mix(k,1.,.55); float s=sh*k;
 vec3 c=amb(n)*occ+sc*s+vec3(.16,.03,.10)*snow*sh*smoothstep(-.35,.05,nl)*(1.-smoothstep(.05,.4,nl)); // pink bleeding just past the edge of the light
 return alb*(c+lamp);
}
vec3 snowAlb=vec3(.80,.86,.93);`;
const VERT = o => `#define LAMBERT
varying vec3 vViewPosition; varying vec3 vW,vN3; varying vec4 vLm; ${o.vary ?? ''}
attribute vec4 aL; ${o.vattr ?? ''}
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <shadowmap_pars_vertex>
uniform float uT; ${o.vpars ?? ''}
void main(){
 #include <uv_vertex>
 #include <color_vertex>
 #include <beginnormal_vertex>
 #include <begin_vertex>
 ${o.vert ?? ''}
 #include <defaultnormal_vertex>
 #include <project_vertex>
 vViewPosition=-mvPosition.xyz; vec4 wp=vec4(transformed,1.); vec3 wn=objectNormal;
 #ifdef USE_INSTANCING
  wp=instanceMatrix*wp; mat3 iM=mat3(instanceMatrix); wn/=vec3(dot(iM[0],iM[0]),dot(iM[1],iM[1]),dot(iM[2],iM[2])); wn=iM*wn;
 #endif
 wp=modelMatrix*wp; vW=wp.xyz; vN3=normalize(mat3(modelMatrix)*wn); vLm=vec4(aL.rgb*aL.rgb*4.,aL.a); ${o.vert2 ?? ''}
 #include <worldpos_vertex>
 #include <shadowmap_vertex>
 #include <fog_vertex>
}`;
const FRAG = o => `#define LAMBERT
uniform float opacity; varying vec3 vViewPosition; varying vec3 vW,vN3; varying vec4 vLm; ${o.vary ?? ''}
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphatest_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
uniform float uSunK;
${LIT}
${o.pars ?? ''}
void main(){ vec3 N=normalize(vN3); if(!gl_FrontFacing) N=mix(N,-N,${(o.flip ?? 1).toFixed(1)}); vec3 col=vec3(0.); float alpha=1.;
 ${o.frag}
 gl_FragColor=vec4(col,alpha);
 #include <fog_fragment>
}`;
/** o: {map, frag, vert, vary, vattr, vpars, pars, side, uniforms, key, alphaTest, ...material options}. frag sets col from N, vW, vLm. */
export function litMat(o, T) {
  const m = new THREE.MeshLambertMaterial({ map: o.map ?? null, vertexColors: !!o.colors, side: o.side ?? THREE.FrontSide, alphaTest: o.alphaTest ?? 0, transparent: !!o.transparent, depthWrite: o.depthWrite ?? true });
  if (o.a2c) m.alphaToCoverage = true;
  m.onBeforeCompile = s => { s.vertexShader = VERT(o); s.fragmentShader = FRAG(o); Object.assign(s.uniforms, U, { tSnow: { value: T.snow }, uSunK: { value: 1 } }, o.uniforms); }; m.customProgramCacheKey = () => 'snow|' + o.key; return m;
}
export { FOGX, SKY };
