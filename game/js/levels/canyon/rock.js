// Rock/sand material (biplanar detail with distance tiers, baked sun visibility, bounce and lava glow) and the displaced sheet builder.
import * as THREE from 'three';
import '../../lib/atmosphere.js';
import { clamp, smoothstep, tileNoise } from '../../lib/noise.js';
import { dataTex } from '../../lib/tex.js';
import { gen, ROCK, GRAVEL, SAND, NOISE } from './texgen.js';
import { baseY } from './layout.js';
const Y0 = -80;

/** Large-scale light baked top-down: R = height below which the sun is blocked, G = mean height nearby (sky openness), B = mean blocked height nearby (how much sunlit rock is around), A = lava glow. */
export class SunBake {
  constructor(sun) { this.c = 4; this.x0 = -700; this.z0 = -1360; this.nx = 480; this.nz = 440; this.H = new Float32Array(this.nx * this.nz); this.sun = sun;
    this.U = { tBake: { value: null }, uBkR: { value: new THREE.Vector4(this.x0, this.z0, 1 / (this.nx * this.c), 1 / (this.nz * this.c)) }, uBkS: { value: new THREE.Vector3() }, uBounce: { value: new THREE.Color(1, .60, .40).multiplyScalar(2.3) }, uSkyA: { value: new THREE.Color(.66, .73, .92).multiplyScalar(2.1) }, uLava: { value: new THREE.Color(9, 2.3, .28) } };
    const h = Math.hypot(sun.x, sun.z); this.lx = sun.x / h; this.lz = sun.z / h; this.tan = sun.y / h; this.U.uBkS.value.set(this.lx, this.lz, this.tan); }
  base(fn) { for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) this.H[j * this.nx + i] = fn(this.x0 + (i + .5) * this.c, this.z0 + (j + .5) * this.c); }
  splat(geo) { const p = geo.attributes.position.array; for (let k = 0; k < p.length; k += 3) { const i = Math.floor((p[k] - this.x0) / this.c), j = Math.floor((p[k + 2] - this.z0) / this.c); if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) continue; const q = j * this.nx + i; if (p[k + 1] > this.H[q]) this.H[q] = p[k + 1]; } }
  blur(F, R) { const { nx, nz } = this; let B = F.slice(), T = new Float32Array(nx * nz); for (let pass = 0; pass < 2; pass++) { for (let j = 0; j < nz; j++) { let s = 0, o = j * nx; for (let i = -R; i <= R; i++) s += B[o + clamp(i, 0, nx - 1)]; for (let i = 0; i < nx; i++) { T[o + i] = s / (2 * R + 1); s += B[o + Math.min(nx - 1, i + R + 1)] - B[o + Math.max(0, i - R)]; } } for (let i = 0; i < nx; i++) { let s = 0; for (let j = -R; j <= R; j++) s += T[clamp(j, 0, nz - 1) * nx + i]; for (let j = 0; j < nz; j++) { B[j * nx + i] = s / (2 * R + 1); s += T[Math.min(nz - 1, j + R + 1) * nx + i] - T[Math.max(0, j - R) * nx + i]; } } } return B; }
  /** glow(x,z) -> 0..1 light from lava */
  finish(glow) {
    const { nx, nz, c, H } = this, S = new Float32Array(nx * nz).fill(-500), kx = this.lx / this.lz * Math.sign(this.lz), dz = Math.sign(this.lz), drop = c * Math.hypot(1, kx) * this.tan; // march row by row away from the sun
    for (let r = 1; r < nz; r++) { const j = dz > 0 ? nz - 1 - r : r, up = j + dz; for (let i = 0; i < nx; i++) { const f = clamp(i + kx, 0, nx - 1.001), a = f | 0, t = f - a, q = up * nx + a, m0 = Math.max(H[q], S[q]), m1 = Math.max(H[q + 1], S[q + 1]); S[j * nx + i] = m0 + (m1 - m0) * t - drop; } }
    const B = this.blur(H, 8), L = new Float32Array(nx * nz); for (let q = 0; q < nx * nz; q++) L[q] = Math.max(S[q], baseY(this.z0 + ((q / nx | 0) + .5) * c) - 4); const G = this.blur(L, 5);
    const d = new Uint16Array(nx * nz * 4), hf = THREE.DataUtils.toHalfFloat; for (let q = 0; q < nx * nz; q++) { const i = q % nx, j = (q / nx) | 0, e = i < 3 || j < 3 || i > nx - 4 || j > nz - 4; d[q * 4] = hf(e ? -500 : clamp(S[q], -500, 500)); d[q * 4 + 1] = hf(e ? -500 : B[q]); d[q * 4 + 2] = hf(e ? -500 : G[q]); d[q * 4 + 3] = hf(e ? 0 : glow(this.x0 + (i + .5) * c, this.z0 + (j + .5) * c)); }
    const t = new THREE.DataTexture(d, nx, nz, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; this.U.tBake.value = t; this.tex = t; this.S = S;
  }
  /** Coarse, slightly shrunken copy of the tall terrain that only casts shadows, so cars and props go dark in the canyon too. One mesh, sorted along the road; tick(s) limits what is drawn. */
  proxy(F, group) {
    const { nx, nz, c, H } = this, st = 2, gx = nx / st, gz = nz / st, h = new Float32Array(gx * gz), m = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }); m.shadowSide = THREE.DoubleSide; const L = F.track.length, SL = 80, nb = Math.ceil(L / SL), bins = Array.from({ length: nb }, () => []);
    for (let j = 0; j < gz; j++) for (let i = 0; i < gx; i++) { let v = 1e9; for (let b = -1; b <= st; b++) for (let a = -1; a <= st; a++) v = Math.min(v, H[clamp(j * st + b, 0, nz - 1) * nx + clamp(i * st + a, 0, nx - 1)]); h[j * gx + i] = v - 2.5; }
    const P = [], id = new Map(), at = (i, j) => { const k = j * gx + i; if (!id.has(k)) { id.set(k, P.length / 3); P.push(this.x0 + (i + .5) * st * c, h[k], this.z0 + (j + .5) * st * c); } return id.get(k); };
    for (let j = 0; j < gz - 1; j++) for (let i = 0; i < gx - 1; i++) { const k = j * gx + i, top = Math.max(h[k], h[k + 1], h[k + gx], h[k + gx + 1]), n = F.near(this.x0 + (i + 1) * st * c, this.z0 + (j + 1) * st * c); if (!n || n.dist > 130 || top - n.y < 9) continue; const a = at(i, j), b = at(i + 1, j), d = at(i, j + 1), e = at(i + 1, j + 1); bins[clamp(Math.floor(n.s / SL), 0, nb - 1)].push(a, d, b, b, d, e); }
    const I = [], off = [0]; for (const b of bins) { for (const x of b) I.push(x); off.push(I.length); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const o = new THREE.Mesh(g, m); o.name = 'proxy'; o.castShadow = true; o.frustumCulled = false; let a = 0, n = 0; o.onBeforeShadow = () => g.setDrawRange(a, n); o.onAfterShadow = () => g.setDrawRange(0, 0); g.setDrawRange(0, 0); group.add(o);
    return s => { const i0 = clamp(Math.floor((s - 190) / SL), 0, nb), i1 = clamp(Math.ceil((s + 330) / SL), 0, nb); a = off[i0]; n = off[i1] - a; o.visible = n > 0; };
  }
  /** is (x,y,z) sunlit according to the bake */
  lit(x, y, z) { const i = clamp(Math.floor((x - this.x0) / this.c), 0, this.nx - 1), j = clamp(Math.floor((z - this.z0) / this.c), 0, this.nz - 1); return y > this.S[j * this.nx + i]; }
}
const LFB = THREE.ShaderChunk.lights_fragment_begin.replace(/getDirectionalLightInfo\( directionalLight, directLight \);/, '$&\n directLight.color*=bkSun();');
/** Patch any built-in lit material so it respects the bake (sun visibility, sky openness, warm bounce). Lambert materials get the whole ambient from here (no env map needed). */
export function litPatch(s, bake, ao = '1.', occ = '.45', bnc = '1.') {
  Object.assign(s.uniforms, bake.U); const lam = /#define LAMBERT/.test(s.fragmentShader);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBk; varying vec3 vBn; varying vec3 vBo; uniform sampler2D tBake; uniform vec4 uBkR;').replace('#include <fog_vertex>', `#include <fog_vertex>
 { vec4 wq=vec4(transformed,1.); vec3 wn=objectNormal;
 #ifdef USE_INSTANCING
  wq=instanceMatrix*wq; wn=mat3(instanceMatrix)*wn;
 #endif
  vBk=(modelMatrix*wq).xyz; vBn=normalize(mat3(modelMatrix)*wn+vec3(0.,1e-5,0.)); vec3 g=textureLod(tBake,(vBk.xz-uBkR.xy)*uBkR.zw,0.).gba; vBo=vec3(smoothstep(2.,46.,g.x-vBk.y),1.-smoothstep(-6.,34.,g.y-vBk.y),g.z*exp(-max(0.,vBk.y-g.x)*.05)); }`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vBk; varying vec3 vBn; varying vec3 vBo; uniform sampler2D tBake; uniform vec4 uBkR; uniform vec3 uBkS,uBounce,uSkyA,uLava;
float bkSun(){ float r=texture2D(tBake,(vBk.xz+uBkS.xy*5.-uBkR.xy)*uBkR.zw).r; return smoothstep(-1.2,3.2,vBk.y+5.*uBkS.z-r); }
vec3 bkBounce(vec3 n){ return uBounce*(.10+.90*vBo.y)*(.60-.34*n.y)*(1.+.5*vBo.x)+uLava*vBo.z*(.75-.35*n.y); }
vec3 bkSky(vec3 n){ return uSkyA*(.58+.42*n.y)*(1.-.55*vBo.x)+vec3(1.2,.72,.42)*max(0.,dot(n.xz,uBkS.xy))*(1.-.75*vBo.x); }`)
    .replace('#include <lights_fragment_begin>', LFB + `\n float bkO=vBo.x, bkA=${ao};\n #if defined( RE_IndirectDiffuse )\n ${lam ? `vec3 bkN=normalize((vec4(normal,0.)*viewMatrix).xyz); irradiance=bkSky(bkN)+bkBounce(bkN)*${bnc};` : `irradiance+=bkBounce(normalize(vBn))*${bnc};`}\n #endif`)
    .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n { float k=bkA${lam ? '' : `*(1.-${occ}*bkO)`}; reflectedLight.indirectDiffuse*=k; ${lam ? '' : 'reflectedLight.indirectSpecular*=k;'} reflectedLight.directDiffuse*=mix(1.,bkA,.4); }`);
}
const mk = (C, opts, bake, extra, tag) => { const { key = '', ...rest } = opts, m = new C(rest); m.onBeforeCompile = s => { litPatch(s, bake); extra?.(s); }; m.customProgramCacheKey = () => tag + key + (extra ? extra.toString().length : ''); return m; };
/** PBR version (metal, paint, bone) */
export const litMaterial = (opts, bake, extra) => mk(THREE.MeshStandardMaterial, { roughness: 1, ...opts }, bake, extra, 'lit');
/** cheap diffuse version (plants, wood, stone) */
export const lamMaterial = (opts, bake, extra) => mk(THREE.MeshLambertMaterial, opts, bake, extra, 'lam');

let TX, REN; export const setRenderer = r => { REN = r; };
/** Entrada sandstone: broad salmon and orange beds, thin pale and dark partings. v = (height + 80) / 400 */
function strataTex() {
  const N = 2048, c = h => { const q = new THREE.Color(h).convertLinearToSRGB(); return [q.r, q.g, q.b]; }, beds = ['#cd7c50', '#d3865a', '#c67248', '#d08057', '#d79065', '#c06d47', '#ce7e55'].map(c), pale = c('#efc59c'), dark = c('#9a4c34'), h = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }, B = []; for (let y = Y0, i = 0; y < 330; i++) { const t = 2.2 + h(i) * 6.5; B.push([y, y + t, i]); y += t; } let b = 0;
  return dataTex(4, N, (u, v) => { const y = Y0 + v * 400; while (b < B.length - 1 && y >= B[b][1]) b++; while (b > 0 && y < B[b][0]) b--; const [y0, y1, i] = B[b], e = Math.min(y - y0, y1 - y), A = beds[Math.floor(h(i + .3) * 7)], lam = .90 + tileNoise(0, v, 700, 3) * .12 + tileNoise(0, v, 260, 5) * .08, p = h(i * 3.3) > .72 ? smoothstep(.9, .1, y - y0) * .45 : 0, d = h(i * 7.1) > .6 ? smoothstep(.45, .05, e) * .45 : 0; return [0, 1, 2].map(k => clamp((A[k] + (pale[k] - A[k]) * p + (dark[k] - A[k]) * d) * lam)).concat(clamp(.62 + e * 1.4)); }, { srgb: true, aniso: 1 });
}
export function rockTextures() {
  if (TX) return TX; const r = REN; return TX = { rock: gen(r, 1024, ROCK, { strength: 7, aniso: 4 }), gravel: gen(r, 1024, GRAVEL, { strength: 5, aniso: 8 }), sand: gen(r, 1024, SAND, { strength: 4, aniso: 8 }), noise: gen(r, 512, NOISE, { raw: true, aniso: 2 }), strata: strataTex() };
}
/** kind: 'rock' | 'ground'. aux = (ao, road proximity / rubble, bed coordinate, w). rock w: 0 Entrada, 1 Fisher Towers mudstone, 2 basalt, 3 pale Navajo slickrock, 4 snowy mountains. ground w: 0..1 ash, 0..-1 green river bank. */
export function rockMaterial(bake, { kind = 'rock', quality = 'high', shimmer } = {}) {
  const T = rockTextures(), m = new THREE.MeshLambertMaterial(), low = quality === 'low', G = kind === 'ground', I = kind === 'inst';
  m.customProgramCacheKey = () => 'moab' + kind + quality + !!shimmer;
  m.onBeforeCompile = s => {
    litPatch(s, bake, 'rAO'); Object.assign(s.uniforms, { tRk: { value: T.rock }, tSd: { value: T.sand }, tGr: { value: T.gravel }, tNz: { value: T.noise }, tSt: { value: T.strata } }); if (shimmer) s.uniforms.uT = shimmer;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n attribute vec4 aux; varying vec4 vAux; ${I ? 'varying float vHop;' : ''} ${shimmer ? 'uniform float uT;' : ''}`).replace('#include <fog_vertex>', `#include <fog_vertex>\n vAux=aux; ${I ? 'vHop=fract(instanceMatrix[3].x*.37+instanceMatrix[3].z*.71); vAux.z=(instanceMatrix*vec4(transformed,1.)).y+vHop*60.; vAux.x*=.55+.45*smoothstep(-.7,.35,position.y);' : ''}
 ${shimmer ? '{ float k=smoothstep(500.,1600.,-mvPosition.z)*smoothstep(90.,0.,vBk.y); gl_Position.x+=sin(vBk.y*.31+uT*5.1)*k*.0011*gl_Position.w; gl_Position.y+=sin(vBk.x*.05+vBk.z*.04+uT*4.3)*k*.0009*gl_Position.w; }' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vAux; ${I ? 'varying float vHop;' : ''} uniform sampler2D tRk,tSd,tNz,tSt,tGr; vec3 rN; float rAO;
vec2 un(vec4 c){return c.xy*2.-1.;}
// two side projections, only the ones that matter; explicit gradients so the branches are legal
void side(vec3 P,vec3 dx,vec3 dy,float wx,float f,float k,inout vec3 nd,inout vec2 h){ vec2 o=vec2(0.); if(wx>.03){ vec4 c=textureGrad(tRk,P.zy*f,dx.zy*f,dy.zy*f); vec2 n=un(c); nd+=vec3(0.,n.y,n.x)*wx*k; o+=c.ba*wx; } if(wx<.97){ vec4 c=textureGrad(tRk,P.xy*f,dx.xy*f,dy.xy*f); vec2 n=un(c); nd+=vec3(n.x,n.y,0.)*(1.-wx)*k; o+=c.ba*(1.-wx); } h=o; }`)
      .replace('#include <map_fragment>', `
 vec3 P=vBk, V=cameraPosition-P, N=normalize(vBn), dx=dFdx(P), dy=dFdy(P); float cd=length(V);
 vec3 fN=cross(dx,dy); fN/=max(length(fN),1e-7); if(dot(fN,V)<0.) fN=-fN; N=normalize(mix(N,fN,${I ? '.62' : G ? '.12' : '.5'}*(1.-smoothstep(${G ? '60.,200.' : '260.,800.'},cd))));
 ${I ? 'P+=vHop*37.;' : ''} vec4 nz=texture2D(tNz,P.xz*.0113); vec3 col=vec3(0.), nd=vec3(0.); rAO=vAux.x;
 float up=${G ? 'smoothstep(.70,.86,N.y+vAux.y*.22+(nz.r-.5)*.24)' : 'smoothstep(.50,.80,N.y+(nz.r-.5)*.3)*smoothstep(.35,.75,vAux.y+(nz.g-.5)*.5)'};
 if(up<.99){ // --- bare rock ---
  float ax=abs(N.x),az=abs(N.z); ax*=ax;az*=az;ax*=ax;az*=az; float wx=smoothstep(.12,.88,ax/(ax+az+1e-5)); vec2 h1=vec2(.5,1.),h2=h1,h3=h1; vec3 rn=vec3(0.);
  side(P,dx,dy,wx,.083,1.,rn,h1); if(cd<${low ? '60.' : '190.'}){ float k=1.-smoothstep(${low ? '30.,60.' : '90.,190.'},cd); side(P,dx,dy,wx,.37,.9*k,rn,h2); h2=mix(vec2(.5,1.),h2,k); }
  ${low ? '' : 'if(cd<34.){ float k=1.-smoothstep(12.,34.,cd); side(P,dx,dy,wx,1.63,.8*k,rn,h3); h3=mix(vec2(.5,1.),h3,k); }'}
  vec4 st=textureGrad(tSt,vec2(.5,(vAux.z+80.+(h1.x-.5)*.9+(nz.g-.5)*.5)*.0025),vec2(0.,dFdx(vAux.z)*.0025),vec2(0.,dFdy(vAux.z)*.0025)); vec3 c=st.rgb;
  vec4 vr=textureGrad(tNz,vec2((P.x+P.z)*.037,P.y*.0052),vec2(dx.x+dx.z,0.)*.037,vec2(dy.x+dy.z,0.)*.037); // streaks: desert varnish + mineral bleeding
  float fm=${G ? 'step(.5,vAux.w)*2.' : 'vAux.w'}; bool fis=abs(fm-1.)<.5,bas=abs(fm-2.)<.5,nav=abs(fm-3.)<.5; float lumi=dot(c,vec3(.33));
  if(fis) c=mix(vec3(.23,.062,.034),vec3(.40,.14,.075),smoothstep(.25,.75,st.a*.5+nz.a*.5)); else if(nav) c=mix(c*1.15,vec3(.47,.275,.16),.62+.25*nz.a); else if(bas) c=mix(vec3(.040,.036,.040),vec3(.105,.078,.068),nz.a*.7+h1.x*.3);
  c*=(.84+.34*nz.r)*.80;
  float vrn=smoothstep(.52,.74,vr.r*.72+nz.a*.34)*(1.-smoothstep(.3,.7,N.y)); if(!bas){ c=mix(c,vec3(.10,.045,.040),vrn*(fis?.3:nav?.35:.62)); c=mix(c,vec3(.74,.47,.30),smoothstep(.60,.80,vr.a)*.22); }
  float cav=(.60+.80*h1.x)*(.62+.76*h2.x)*(.66+.68*h3.x)*(.6+.4*h1.y)*(.7+.3*h2.y)*(.7+.3*h3.y); c*=clamp(cav,.18,1.55); rAO*=clamp(.35+.65*st.a+.2*h1.x,0.,1.)*(.55+.45*h2.y);
  if(fm>3.5){ float sn=smoothstep(.35,.62,(P.y-190.)*.0022+(h1.x-.5)*.5+(nz.r-.5)*.9+N.y*.35); c=mix(vec3(.10,.12,.17),vec3(.86,.90,1.),sn); }
  col=c; nd=rn*(nav?.5:.8);
 }
 if(up>.01){ // --- sand, gravel, dust ---
  vec4 pt=texture2D(tNz,P.xz*.0031+.2); float road=clamp(vAux.y,0.,1.), k1=1.-smoothstep(70.,210.,cd);
  vec4 g2=texture2D(tGr,P.xz*.047+.3); vec2 gu=P.xz*.235, su=mat2(.88,.47,-.47,.88)*P.xz*.071, gx=dx.xz, gy=dy.xz;
  float gm=clamp(smoothstep(.50,.72,pt.r*.7+nz.g*.35)+road*.85+${G ? '0.' : '.5'},0.,1.);
  vec3 sand=mix(vec3(.41,.18,.082),vec3(.53,.28,.14),smoothstep(.3,.72,nz.r*.55+pt.a*.45)); sand=mix(sand,vec3(.35,.14,.068),smoothstep(.50,.72,pt.g*.35+nz.a*.7)*.6); sand=mix(sand,vec3(.255,.115,.07),smoothstep(.56,.78,pt.b*.5+pt.a*.5)*.45*(1.-road));
  vec3 grit=mix(vec3(.38,.175,.09),vec3(.49,.255,.14),nz.a), sn=vec3(0.); float ao2=1.;
  if(cd<210.){ vec4 g1=textureGrad(tGr,gu,gx*.235,gy*.235), sd=textureGrad(tSd,su,mat2(.88,.47,-.47,.88)*gx*.071,mat2(.88,.47,-.47,.88)*gy*.071);
   float id=g1.a, on=smoothstep(.1,.22,id), t=smoothstep(.30,.62,gm*.85+g1.b*.38-.12+(nz.g-.5)*.5); vec3 stone=mix(vec3(.33,.155,.09),vec3(.56,.34,.21),fract(id*5.3)); stone=mix(stone,vec3(.40,.31,.25),step(.85,fract(id*9.1))*.6);
   vec3 gc=mix(grit*(.78+.6*g1.b),stone*(.55+.75*g1.b),on); vec2 rp=un(sd)*mat2(.88,.47,-.47,.88)*(1.-t)*(1.-road*.8);
   sand*=.88+.26*sd.b+.16*(sd.a-.5); sand=mix(sand,mix(sand,gc,.9),t*k1); sn+=vec3(rp.x,0.,rp.y)*.5*k1*(.35+.65*smoothstep(.45,.6,pt.a)); vec2 gn=un(g1); sn+=vec3(gn.x,0.,gn.y)*1.15*t*k1; ao2=mix(1.,.62+.5*g1.b,t*k1); }
  else sand=mix(sand,grit,gm*.5);
  float big=.45*smoothstep(.62,.7,g2.a)*smoothstep(.3,.5,g2.b)*(1.-smoothstep(260.,520.,cd))*(1.-road*.7); vec2 bn=un(g2); sand=mix(sand,mix(vec3(.30,.125,.07),vec3(.52,.29,.18),fract(g2.a*7.7))*(.6+.6*g2.b),big*.8); sn+=vec3(bn.x,0.,bn.y)*(.35+.6*big)*(1.-smoothstep(200.,450.,cd));
  ${G ? `float ash=smoothstep(.15,.7,vAux.w+(nz.r-.5)*.5), grn=smoothstep(.1,.7,-vAux.w+(nz.g-.5)*.6)*(1.-road*.75); float sl=dot(sand,vec3(.4)); sand=mix(sand,vec3(.052,.045,.046)*(.55+2.4*sl)+vec3(.03,.012,.006)*nz.a,ash*.96); sand=mix(sand,mix(vec3(.085,.13,.035),vec3(.19,.21,.07),nz.a)*(.45+2.2*sl),grn*.85);
  float cr=smoothstep(.55,.68,pt.b*.6+nz.g*.5)*(1.-road)*(1.-ash)*(1.-grn)*(1.-smoothstep(120.,260.,cd)); sand*=1.-cr*(.16+.22*step(.5,fract(g2.b*3.1))); // cryptobiotic crust` : ''}
  col=mix(col,sand,up); nd=mix(nd,sn,up); rAO*=mix(1.,ao2,up);
 }
 rN=normalize(N+nd); diffuseColor.rgb=col;`)
      .replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize((viewMatrix*vec4(rN,0.)).xyz); vec3 nonPerturbedNormal=normal;').replace('#include <normal_fragment_maps>', '');
  };
  return m;
}
/**
 * Grid surface fn(i,j,q): q = [x,y,z, rubble, ao, bed, form]. Adds smooth normals and cavity AO. Rows may collapse (flat rims): degenerate faces are dropped.
 * Returns geometries split into `chunks` along i; each has userData.lod = the same vertices with a coarser index (lodRow(j) keeps a row, every 2nd column).
 */
export function sheet(nu, nv, fn, { closed = false, chunks = 1, flip = false, ao = 1, r = 3, lodRow = null, overlap = 0, grid = false } = {}) {
  const W = nu + (closed ? 0 : 1), V = nv + 1, P = new Float32Array(W * V * 3), A = new Float32Array(W * V * 4), Nn = new Float32Array(W * V * 3), q = [0, 0, 0, 0, 1, 0, 0];
  for (let i = 0; i < W; i++) for (let j = 0; j < V; j++) { q[3] = 0; q[4] = 1; q[5] = 1e9; q[6] = 0; fn(i, j, q); const k = i * V + j; P[k * 3] = q[0]; P[k * 3 + 1] = q[1]; P[k * 3 + 2] = q[2]; A[k * 4] = q[4]; A[k * 4 + 1] = q[3]; A[k * 4 + 2] = q[5] > 1e8 ? q[1] : q[5]; A[k * 4 + 3] = q[6]; }
  const wi = i => closed ? (i + W) % W : clamp(i, 0, W - 1), sg = flip ? -1 : 1, far = (i, j, s) => { let k = clamp(j + s, 0, nv); const o = (i * V + j) * 3; for (; k > 0 && k < nv; k += s) { const e = (i * V + k) * 3; if (Math.abs(P[e] - P[o]) + Math.abs(P[e + 1] - P[o + 1]) + Math.abs(P[e + 2] - P[o + 2]) > .02) break; } return (i * V + k) * 3; };
  for (let i = 0; i < W; i++) for (let j = 0; j < V; j++) {
    const a = (wi(i + 1) * V + j) * 3, b = (wi(i - 1) * V + j) * 3, c = far(i, j, 1), d = far(i, j, -1);
    const ux = P[a] - P[b], uy = P[a + 1] - P[b + 1], uz = P[a + 2] - P[b + 2], vx = P[c] - P[d], vy = P[c + 1] - P[d + 1], vz = P[c + 2] - P[d + 2]; let x = (uy * vz - uz * vy) * sg, y = (uz * vx - ux * vz) * sg, z = (ux * vy - uy * vx) * sg; let l = Math.hypot(x, y, z); if (l < 1e-6) { x = z = 0; y = l = 1; } const k = (i * V + j) * 3; Nn[k] = x / l; Nn[k + 1] = y / l; Nn[k + 2] = z / l; }
  for (let i = 0; i < W; i++) for (let j = 0; j < V; j++) { const k = i * V + j; let o = 0; for (const R of [r, r * 2.5 | 0]) { let mx = 0, my = 0, mz = 0; for (const [a, b] of [[R, 0], [-R, 0], [0, R], [0, -R]]) { const e = (wi(i + a) * V + clamp(j + b, 0, nv)) * 3; mx += P[e]; my += P[e + 1]; mz += P[e + 2]; } const e = k * 3; o += ((mx / 4 - P[e]) * Nn[e] + (my / 4 - P[e + 1]) * Nn[e + 1] + (mz / 4 - P[e + 2]) * Nn[e + 2]) / R; } A[k * 4] *= clamp(1.02 - Math.max(0, o) * .95 * ao, .25, 1); }
  const keep = lodRow ? Array.from({ length: V }, (_, j) => j).filter(j => j === 0 || j === nv || lodRow(j)) : null;
  const out = []; for (let c = 0; c < chunks; c++) { const i0 = Math.floor(nu * c / chunks), i1 = Math.min(nu, Math.floor(nu * (c + 1) / chunks) + (c < chunks - 1 ? overlap : 0)), n = i1 - i0 + 1, g = new THREE.BufferGeometry(), p = new Float32Array(n * V * 3), nn = new Float32Array(n * V * 3), a = new Float32Array(n * V * 4);
    for (let i = 0; i < n; i++) { const w = wi(i0 + i) * V; p.set(P.subarray(w * 3, (w + V) * 3), i * V * 3); nn.set(Nn.subarray(w * 3, (w + V) * 3), i * V * 3); a.set(A.subarray(w * 4, (w + V) * 4), i * V * 4); }
    const same = (a, b) => Math.abs(p[a * 3] - p[b * 3]) + Math.abs(p[a * 3 + 1] - p[b * 3 + 1]) + Math.abs(p[a * 3 + 2] - p[b * 3 + 2]) < .015;
    const index = (cols, rows) => { const x = []; for (let u = 0; u < cols.length - 1; u++) for (let w = 0; w < rows.length - 1; w++) { const a0 = cols[u] * V + rows[w], a1 = cols[u] * V + rows[w + 1], b0 = cols[u + 1] * V + rows[w], b1 = cols[u + 1] * V + rows[w + 1], dA = same(a0, a1), dB = same(b0, b1); if (flip) { if (!dA) x.push(a0, a1, b0); if (!dB) x.push(b0, a1, b1); } else { if (!dA) x.push(a0, b0, a1); if (!dB) x.push(b0, b1, a1); } } return new Uint32Array(x); };
    const all = Array.from({ length: n }, (_, i) => i), rows = Array.from({ length: V }, (_, j) => j), full = index(all, rows), low = keep ? index(all.filter(i => i % 2 === 0 || i === n - 1), keep) : null;
    const map = new Int32Array(n * V).fill(-1); let cnt = 0; for (const ix of [full, low]) if (ix) for (let k = 0; k < ix.length; k++) { if (map[ix[k]] < 0) map[ix[k]] = cnt++; ix[k] = map[ix[k]]; } const pick = (F, m) => { const o = new Float32Array(cnt * m); for (let k = 0; k < n * V; k++) if (map[k] >= 0) for (let e = 0; e < m; e++) o[map[k] * m + e] = F[k * m + e]; return new THREE.BufferAttribute(o, m); }, pa = pick(p, 3), na = pick(nn, 3), aa = pick(a, 4), IX = x => new THREE.BufferAttribute(cnt < 65536 ? new Uint16Array(x) : x, 1);
    const set = (g, ix) => { g.setAttribute('position', pa); g.setAttribute('normal', na); g.setAttribute('aux', aa); g.setIndex(ix); return g; }; set(g, IX(full));
    if (keep) g.userData.lod = set(new THREE.BufferGeometry(), IX(low)); if (grid) g.userData.grid = P; out.push(g); }
  return out;
}
