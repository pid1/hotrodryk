// Car materials. Everything that is not paint or glass shares ONE physical material driven by vertex attributes,
// so a whole car (carbon, rubber, alloy, lit LEDs, seats...) is a single draw call.
import * as THREE from 'three';
import '../lib/atmosphere.js';
import { dataTex, normalTex, canvasTex } from '../lib/tex.js';
import { tileFbm } from '../lib/noise.js';
import { LIVERY_HEAD, LIVERY_READ, LIVERY_MIX } from './livery.js';
const g = (v, r, m = 0, o = {}) => ({ c: Array.isArray(v) ? v : [v, v, v * 1.03], r, m, ...o });
/** base recipes. pat: 1 carbon twill, 2 honeycomb mesh, 3 horizontal slats, 4 drilled disc, 5 LED prism lens, 6 fabric */
export const MAT = {
  carbon: g(.06, .4, 0, { cc: 1, pat: 1 }), carbonLip: g(.04, .5, 0, { cc: .25, pat: 1 }), piano: g(.008, .3, 0, { cc: 1 }), black: g(.028, .55), matte: g(.022, .85), void: g(.006, .95), mesh: g(.075, .4, .7, { pat: 2 }), slats: g(.04, .4, .3, { pat: 3 }),
  rubber: g(.03, .8), seal: g(.006, .5), alloy: g(.62, .26, 1), darkAlloy: g(.10, .32, 1, { cc: .6 }), gun: g(.2, .3, 1, { cc: .5 }), chrome: g(.86, .07, 1), steel: g(.42, .32, 1), ti: g([.42, .34, .36], .25, 1), disc: g(.36, .3, 1, { pat: 4 }), seat: g(.03, .8, 0, { pat: 6 }), clad: g(.05, .72),
  led: { c: [.9, .9, .9], r: .3, e: [1, .97, .92], ch: 1, pat: 5 }, drl: { c: [.9, .9, .9], r: .3, e: [.86, .94, 1.1], ch: 3 }, tail: { c: [.25, .004, .006], r: .22, e: [1, .02, .025], ch: 2 }, amber: { c: [.6, .2, .01], r: .25, e: [1, .32, .02], ch: 4 }, redLens: { c: [.16, .002, .004], r: .1, cc: 1, e: [.12, .001, .002], ch: 2, pat: 5 }, hot: { c: [.05, .04, .04], r: .6, m: .5, e: [1, .35, .1], ch: 5 },
  // emergency lights: channels 6 and 7 take turns
  sirenR: { c: [.42, .008, .012], r: .12, cc: 1, e: [1, .02, .03], ch: 6, pat: 5 }, sirenB: { c: [.01, .05, .42], r: .12, cc: 1, e: [.03, .16, 1], ch: 7, pat: 5 }, sirenW: { c: [.62, .64, .68], r: .12, cc: 1, e: [.9, .95, 1], ch: 7, pat: 5 }, sirenA: { c: [.55, .20, .01], r: .12, cc: 1, e: [1, .36, .02], ch: 7, pat: 5 },
};
const COMMON_V = `attribute vec4 aCol,aPbr,aEm; varying vec4 vCol,vPbr,vEm; varying vec3 vOP,vON;
`, COMMON_F = `varying vec4 vCol,vPbr,vEm; varying vec3 vOP,vON;
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
`, AO = `{ float ao=vPbr.w, nv=saturate(dot(normal,geometryViewDir)); reflectedLight.indirectDiffuse*=ao; float so=saturate(pow(nv+ao,exp2(-16.*material.roughness-1.))-1.+ao); reflectedLight.indirectSpecular*=so*mix(.35,1.,ao);
#ifdef USE_CLEARCOAT
clearcoatSpecularIndirect*=saturate(so*mix(.3,1.,ao)); 
#endif
}`;
/** a low sun ahead of the car turned the whole boot lid white: its glint on the paint bends over above .5 and never passes 1.1 */
const SUNCAP = `{ vec3 g=reflectedLight.directSpecular; float q=max(max(g.r,g.g),g.b); if(q>.5) reflectedLight.directSpecular*=(.5+.6*(1.-exp((.5-q)/.6)))/q; }`;
function hook(m, uniforms, vert, frag) { m.onBeforeCompile = s => { Object.assign(s.uniforms, uniforms); s.vertexShader = COMMON_V + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvCol=aCol;vPbr=aPbr;vEm=aEm;vOP=position;vON=normal;${vert ?? ''}`); s.fragmentShader = frag(COMMON_F + s.fragmentShader); }; return m; }

/** liv: a livery() to lay over the paint */
export function paintMaterial(liv) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xff0000, roughness: .35, metalness: .5, clearcoat: 1, clearcoatRoughness: .03 }), U = { uFlop: { value: new THREE.Color() }, uK: { value: new THREE.Vector4(.6, .1, 0, 0) } }; m.userData.U = U; m.name = 'carPaint';
  hook(m, U, '', f => ('uniform vec3 uFlop; uniform vec4 uK;\n' + f).replace('#include <normal_fragment_maps>', `
   { float nv=saturate(dot(normal,normalize(vViewPosition))); diffuseColor.rgb=mix(diffuseColor.rgb,uFlop,uK.x*pow(1.-nv,1.6)); diffuseColor.rgb*=vCol.rgb;
     vec3 fw=fwidth(vOP); float px=max(max(fw.x,fw.y),fw.z)+1e-6, lv=exp2(ceil(log2(max(px*1.1,.0009)/.0009))); vec3 q=floor(vOP/(.0009*lv)); vec3 r=h33(q)*2.-1.; float amp=uK.y/(1.+.22*lv+.14*lv*lv);
     normal=normalize(normal+(viewMatrix*vec4(r,0.)).xyz*amp); diffuseColor.rgb*=1.+uK.y*(h31(q+7.)-.5)*1.6/(1.+.3*lv+.14*lv*lv); }`)
    .replace('#include <aomap_fragment>', AO + SUNCAP));
  if (liv) { Object.assign(U, { uLiv: { value: liv.tex }, uLBox: { value: liv.box }, uLK: { value: new THREE.Vector4(liv.hw, 0, liv.topY, 0) }, uSec: { value: new THREE.Color(1, 1, 1) }, uCon: { value: new THREE.Color(0, 0, 0) }, uGold: { value: new THREE.Color(liv.gold ?? 0xffb21c) } }); const o = m.onBeforeCompile;
    m.onBeforeCompile = s => { o(s); s.fragmentShader = LIVERY_HEAD + s.fragmentShader.replace('#include <color_fragment>', LIVERY_READ).replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mix(mix(metalness,uLK.y,lv.r),0.,max(lv.g,lv.b));').replace('diffuseColor.rgb*=vCol.rgb;', LIVERY_MIX + ' diffuseColor.rgb*=vCol.rgb;'); }; m.customProgramCacheKey = () => 'carPaintLivery'; }
  return m;
}
export function partsMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .5, metalness: 0, clearcoat: 1, clearcoatRoughness: .06 }), U = { uCh: { value: new Float32Array([0, 1.5, 1.2, 2.2, 0, 0, 0, 0]) }, uSpin: { value: 0 } }; m.userData.U = U; m.name = 'carParts';
  hook(m, U, `
  { float fl=floor(aEm.w/10.+.01); if(fl>8.5&&uSpin>.5) transformed*=0.; }`, f => ('uniform float uCh[8];\n' + f).replace('#include <color_fragment>', `diffuseColor.rgb*=vCol.rgb; float pat=floor(vEm.w/10.+.01), chn=vEm.w-pat*10.; float ptR=0., ptK=1.; vec3 ptN=vec3(0.);
   { vec3 an=abs(vON); vec2 q=an.y>an.x&&an.y>an.z?vOP.xz:an.x>an.z?vOP.zy:vOP.xy; vec2 fw=fwidth(q); float px=max(fw.x,fw.y);
     if(pat>.5&&pat<1.5){ vec2 c=q/.011; float fade=1.-smoothstep(.12,.45,px/.011); vec2 i=floor(c), f=fract(c); float k=mod(i.x+i.y*1.,4.)<2.?1.:0.; float s=k>.5?f.y-.5:f.x-.5; ptN=(k>.5?vec3(.0,1.,.0):vec3(.7,.0,.7))*s*.55*fade+(k>.5?vec3(.12,0,0):vec3(0,.12,0))*fade; diffuseColor.rgb*=mix(1.,k>.5?1.4:.68,fade); }
     else if(pat>1.5&&pat<2.5){ vec2 c=q/.02; const vec2 s=vec2(1.,1.732); vec2 a=mod(c,s)-s*.5,b=mod(c-s*.5,s)-s*.5; vec2 h=dot(a,a)<dot(b,b)?a:b; h=abs(h); float e=.5-max(h.x,dot(h,vec2(.5,.866))); float w=px/.02; float bar=1.-smoothstep(.1-w*.5,.1+w*.5,e); bar=mix(bar,.36,smoothstep(.35,1.1,w)); diffuseColor.rgb*=mix(.05,1.7,bar); ptK=mix(.06,1.,bar); }
     else if(pat>2.5&&pat<3.5){ float c=fract(vOP.y/.034), w=px/.034; float b=smoothstep(.38,.38+w+.12,c)*(1.-smoothstep(.93-w,.93,c)); b=mix(b,.5,smoothstep(.5,1.4,w)); diffuseColor.rgb*=mix(.08,1.6,b); ptK=mix(.05,1.,b); ptN=vec3(0.,(c-.6)*1.1,0.)*(1.-smoothstep(.3,1.,w)); }
     else if(pat>3.5&&pat<4.5){ float r=length(vOP.yz),a=atan(vOP.y,vOP.z); vec2 d=vec2(fract(a*36./6.2832+floor(r/.016)*.37)-.5,fract(r/.016)-.5); d.x*=r*6.2832/36./.016; float ho=smoothstep(.3,.18,length(d)); ho*=1.-smoothstep(.004,.012,px); diffuseColor.rgb*=1.-.9*ho; ptK=1.-.8*ho; diffuseColor.rgb*=.85+.3*fract(r*700.)*(1.-smoothstep(.0008,.003,px)); }
     else if(pat>4.5&&pat<5.5){ vec2 c=q/.0085; vec2 t=abs(fract(c)-.5); float w=px/.0085; ptN=vec3(t.x-.25,t.y-.25,0.)*1.2*(1.-smoothstep(.3,1.,w)); ptR=.0; }
     else if(pat>5.5&&pat<6.5){ vec2 c=q/.012; float w=px/.012; diffuseColor.rgb*=1.+(.5-step(.5,fract(c.x*.5+c.y*.5)))*.9*(1.-smoothstep(.3,1.,w)); }
   }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vPbr.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vPbr.y;')
    .replace('#include <normal_fragment_maps>', 'normal=normalize(normal+(viewMatrix*vec4(ptN,0.)).xyz);')
    .replace('#include <emissivemap_fragment>', `{ int ci=int(chn+.5); float k=uCh[ci]; vec3 e=vEm.rgb*k; if(pat>4.5&&pat<5.5) e*=.75+.5*fract(vOP.y/.0085)*fract((vOP.x+vOP.z)/.0085)*2.; float nv=saturate(dot(normal,normalize(vViewPosition))); totalEmissiveRadiance+=e*(.55+.45*nv); }`)
    .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat=vPbr.z;')
    .replace('#include <aomap_fragment>', AO + '\nreflectedLight.indirectSpecular*=ptK; reflectedLight.directSpecular*=ptK;'));
  const o = m.onBeforeCompile; m.onBeforeCompile = s => { o(s); s.vertexShader = 'uniform float uSpin;\n' + s.vertexShader; }; m.customProgramCacheKey = () => 'carParts';
  return m;
}
export function glassMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .015, metalness: 0, transparent: true, ior: 1.52, specularIntensity: 1, depthWrite: false }); m.name = 'carGlass';
  hook(m, {}, '', f => f.replace('#include <color_fragment>', 'diffuseColor=vCol;').replace('#include <aomap_fragment>', AO).replace('#include <opaque_fragment>', `
   { vec3 sp=totalSpecular; float F=saturate(max(max(sp.r,sp.g),sp.b)), a0=diffuseColor.a, nv=saturate(dot(normal,normalize(vViewPosition))); a0=mix(1.,a0,pow(nv,.35)); float a=1.-(1.-a0)*(1.-F); outgoingLight=(totalDiffuse*a0+sp)/max(a,.01); diffuseColor.a=a; }
   #include <opaque_fragment>`)); m.customProgramCacheKey = () => 'carGlass'; return m;
}
let tyreM; export function tyreMaterial() {
  if (tyreM) return tyreM; const S = 512;
  // v: 0-.3 outer sidewall, .3-.7 tread, .7-1 inner sidewall ; u repeats 8x around
  const h = (u, v) => { const n = tileFbm(u, v, 32, 2) * .06; if (v > .3 && v < .7) { const t = (v - .3) / .4, side = t < .5 ? 1 : -1, tt = Math.abs(t - .5) * 2; let c = 1; const sip = ((u * 4 + side * tt * .9) % 1 + 1) % 1; if (tt > .2 && sip < .1) c = .15; if (tt > .62 && ((u * 8 + tt * .7) % 1) < .09) c = .3; if (tt < .2 && ((u * 8 - t * 2 + 4) % 1) < .07) c = .45; return c + n; } const s = v < .5 ? v / .3 : (1 - v) / .3; let c = .5 + n; if (Math.abs(s - .1) < .03 || Math.abs(s - .9) < .025) c += .35; if (s > .72 && s < .86) c += (u * 48 % 1) < .5 ? .22 : 0; if (s > .36 && s < .56) { const q = u * 2 % 1; if (q > .12 && q < .62) c += .28 * ((q * 14 % 1) < .72 ? 1 : 0); } return c; };
  const normalMap = normalTex(S, h, 2.4); const map = dataTex(256, 256, (u, v) => { const n = .75 + .3 * tileFbm(u, v, 8, 4), d = v > .3 && v < .7 ? 1.25 : .9; return [.215 * n * d, .215 * n * d, .22 * n * d]; }, { srgb: true });
  tyreM = new THREE.MeshStandardMaterial({ map, normalMap, normalScale: new THREE.Vector2(.9, .9), roughness: .82, metalness: 0 }); tyreM.name = 'tyre'; tyreM.userData.shared = true; return tyreM;
}
let blurT; export const blurTexture = () => blurT ??= canvasTex(256, 256, (c, w) => { const im = c.createImageData(w, w), d = im.data; for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const X = x / w * 2 - 1, Y = y / w * 2 - 1, r = Math.hypot(X, Y), a = Math.atan2(Y, X), s = .8 + .2 * Math.sin(a * 5 + r * 3) + .06 * Math.sin(r * 90), i = (y * w + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255 * Math.min(1, s * (.65 + .35 * r)); d[i + 3] = r > .985 ? 0 : 255 * (r < .2 ? 1 : .62 - .22 * r + .25 * Math.max(0, (r - .86) / .12)); } c.putImageData(im, 0, 0); });
const contacts = new Map();
/** the shade right under a car, as one picture: darkest where each tire stands, softer under the body and paler the higher the body rides. w, l = size on the road in metres; clear = height of the body's underside */
export function contactTexture(def, clear, w, l) {
  let t = contacts.get(def.id); if (t) return t; const A = def.axles, D = def.dims, S = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, box = (x, z, a, b, soft) => S(1 - Math.hypot(Math.max(0, x - a), Math.max(0, z - b)) / soft), soft = .22 + clear * .45, under = .93 - .62 * Math.min(1, Math.max(0, clear - .1) / .7);
  t = dataTex(128, 256, (u, v) => { const x = Math.abs(u - .5) * w, z = (.5 - v) * l, body = under * box(x, Math.abs(z), D.width / 2 - .12 - soft * .35, D.length / 2 - .1 - soft * .5, soft) ** 1.4; let q = 1 - body; for (const a of [A.f, A.r]) { const X = Math.abs(x - a.x), Z = Math.abs(z - a.z), R = a.y ?? a.R; q *= (1 - .9 * box(X, Z, a.W * .42, R * .2, .05 + R * .28)) * (1 - .45 * box(X, Z, a.W * .4, R * .3, R * .8)); } const e = S((w / 2 - x) / .1) * S((l / 2 - Math.abs(z)) / .15); return [0, 0, 0, Math.min(.95, 1 - q) * e]; }, { repeat: false }); contacts.set(def.id, t); return t;
}

let glowG, glowT; /** additive light pools on the road: headlamps ahead (uA), red tail glow behind (uB) */
export function glowMesh(L, W) {
  glowT ??= dataTex(64, 64, (u, v) => { const x = Math.abs(u * 2 - 1), a = Math.max(0, 1 - x * x), b = Math.max(0, 1 - Math.abs(v * 2 - 1) ** 2); const k = a * a * b * b; return [k, k, k, 1]; }, { repeat: false });
  glowG ??= (() => { const g = new THREE.BufferGeometry(), P = [], U = [], K = [], I = []; const q = (z0, z1, w0, w1, k) => { const o = P.length / 3; P.push(-w0, 0, z0, w0, 0, z0, w1, 0, z1, -w1, 0, z1); U.push(0, 0, 1, 0, 1, 1, 0, 1); K.push(k, k, k, k); I.push(o, o + 2, o + 1, o, o + 3, o + 2); }; q(.35, 9.5, 1.5, 4.2, 0); q(-2.6, .5, 2.0, 1.4, 1); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('k', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I); return g; })();
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: glowT }, uL: { value: L / 2 }, uA: { value: new THREE.Color(0, 0, 0) }, uB: { value: new THREE.Color(0, 0, 0) } },
    vertexShader: 'attribute float k; varying float vk; varying vec2 v; uniform float uL; void main(){ v=uv; vk=k; vec3 p=position; p.z+=k<.5?uL-.6:-uL+.3; p.y=.035; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }', fragmentShader: 'uniform sampler2D t; uniform vec3 uA,uB; varying float vk; varying vec2 v; void main(){ gl_FragColor=vec4(texture2D(t,v).r*(vk<.5?uA:uB),1.); }' });
  const o = new THREE.Mesh(glowG, m); o.frustumCulled = false; o.renderOrder = 3; o.visible = false; return o;
}
