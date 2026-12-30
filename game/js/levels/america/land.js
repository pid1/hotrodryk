// Lawns, wheat, beaches, the harbour, the reflecting pool and the look of the road.
import * as THREE from 'three'; import { fogUniforms } from '../../lib/atmosphere.js'; import { fbm, noise2, smoothstep, clamp, tileFbm, tileNoise } from '../../lib/noise.js'; import { freeze, LOWLIGHT } from './kit.js'; import { SUN, SKYUV } from './sky.js';
export const SEA = -2.5, POOL = { x0: 200, x1: 400, z: 50, y: -.55, half: 11.6 }, BRIDGE = [-505, -165], TUN = [.6165, .6665], TOWN = [.306, .386];
export class Land {
  constructor(track) { this.t = track; this.L = track.length; const n = this.n = 160; this.p = []; for (let i = 0; i < n; i++) { const q = track.at(i / n * this.L); this.p.push([q.x, q.z, q.y]); } }
  near(x, z) { let w = 0, y = 0, b = 1e18, k = 0; for (let i = 0; i < this.n; i++) { const p = this.p[i], d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < b) { b = d; k = i; } const q = 1 / (d * d + 1e4); w += q; y += p[2] * q; }
    let bd = Math.sqrt(b), f = k / this.n, sd = 1; for (const o of [-1, 1]) { const a = this.p[k], c = this.p[(k + o + this.n) % this.n], ux = c[0] - a[0], uz = c[1] - a[1], t = clamp(((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz)), d = Math.hypot(a[0] + ux * t - x, a[1] + uz * t - z); if (d <= bd) { bd = d; f = k / this.n + o * t / this.n; } sd = o > 0 ? Math.sign(ux * (z - a[1]) - uz * (x - a[0])) || 1 : sd; } return { y: y / w, d: bd, f: (f + 1) % 1, sd }; }
  /** metres into the water (negative = on land) */
  sea(x, z) { const a = Math.min(-838 - x, z + 440), h = Math.min(x + 512, -160 - x, z + 300), s = Math.min(z - 205, -160 - x); return Math.max(a, h, s) + 9 * noise2(x * .018, z * .018) * smoothstep(20, 90, Math.abs(z)); }
  natural(x, z, q = this.near(x, z)) {
    const out = smoothstep(130, 760, q.d), mall = q.f < .15 || q.f > .96 ? 0 : 1; let h = q.y + out * (16 + 62 * fbm(x * .0019 + 4, z * .0019, 4)) + (1.6 * noise2(x * .017, z * .017) + .8 * noise2(x * .05, z * .05)) * smoothstep(26, 100, q.d) * (mall ? 1 : .25 * smoothstep(90, 200, q.d));
    h += 120 * Math.exp(-(((x + 700) / 330) ** 2) - ((z + 1010) / 210) ** 2) * (.75 + .6 * fbm(x * .006, z * .006, 4)) + 95 * Math.exp(-(((x + 1080) / 200) ** 2) - ((z + 720) / 170) ** 2);
    return h + (-9 - h) * smoothstep(-16, 24, this.sea(x, z)); }
  height(x, z, q = this.near(x, z)) { const n = this.natural(x, z, q); if (Math.abs(z) < 60 && x > BRIDGE[0] - 8 && x < BRIDGE[1] + 8) return Math.min(n, this.t.carve(x, z, n, { shoulder: 20, blend: 40, drop: .3 })); return this.t.carve(x, z, n, { shoulder: 21, blend: 46, drop: .22 }); }
}
/** weights: paving, sand, golden field, mown lawn */
function weights(land, x, z, q, o) {
  const f = q.f, d = q.d, mall = f < .145 || f > .972, s = land.sea(x, z); o[0] = f > TOWN[0] - .004 && f < TOWN[1] + .004 ? 1 - smoothstep(29, 33, d) : 0;
  o[1] = smoothstep(-46, -20, s); if (mall && d > 12 && d < 19) o[1] = .8; const F = (a, b) => smoothstep(a, a + .012, f) * (1 - smoothstep(b - .012, b, f)), ck = noise2(Math.floor(x / 90 + z * .003) * 3.1, Math.floor(z / 70) * 5.7);
  o[2] = F(.388, .57) * smoothstep(16, 22, d) * (1 - smoothstep(300, 420, d)) * (ck > -.25 ? 1 : .25); o[3] = f < .295 || f > .965 ? 1 - smoothstep(200, 300, d) : 0; return o;
}
/** one tile: r paving, g soft noise, b fine grain, a big noise */
export function groundTile(low) { const n = low ? 128 : 256, D = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = i / n, v = j / n, k = (j * n + i) * 4, cx = (u * 8) % 1, cy = (v * 8) % 1, e = Math.min(cx, 1 - cx, cy, 1 - cy); D[k] = clamp(smoothstep(.02, .06, e) * (.72 + .3 * tileNoise(Math.floor(u * 8) / 8, Math.floor(v * 8) / 8, 8, 3))) * 255; D[k + 1] = tileFbm(u, v, 5, 4, 2) * 255; D[k + 2] = tileNoise(u, v, 64, 5) * 160 + tileNoise(u, v, 32, 6) * 95; D[k + 3] = tileFbm(u, v, 3, 3, 9) * 255; } const t = new THREE.DataTexture(D, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = low ? 2 : 8; t.needsUpdate = true; return t; }
const ALB = `vec3 land(vec3 P,vec4 W,float dist){ vec4 a=texture2D(tG,P.xz*.115), b=texture2D(tG,P.xz*.013), f=texture2D(tG,P.xz*.42); float n=a.g*.5+b.g*.5, fine=mix(f.b,.5,smoothstep(15.,90.,dist));
 vec3 g=mix(vec3(.085,.165,.022),vec3(.235,.265,.055),smoothstep(.33,.68,n+ (b.a-.5)*.4)); vec3 lw=vec3(.105,.225,.030)*(1.+.34*smoothstep(-.12,.12,sin(P.x*.42+P.z*.18))); g=mix(g,lw,W.w*.85); g*=.62+.76*fine;
 vec3 gold=mix(vec3(.50,.31,.065),vec3(.74,.52,.17),n)*(.62+.6*fine)*(.86+.22*sin((P.x*.9+P.z*.44)*1.1)); { vec2 cl=floor((P.xz+vec2(17.,9.))/vec2(83.,66.)); float hs=fract(sin(dot(cl,vec2(12.9,78.2)))*437.5); gold=mix(gold,vec3(.17,.29,.045)*(.6+.5*fine)*(.85+.22*sin((P.x*.5+P.z*.86)*1.3)),step(.45,hs)); } g=mix(g,gold,smoothstep(.3,.7,W.z+(a.g-.5)*.4));
 vec3 sand=mix(vec3(.62,.49,.31),vec3(.80,.68,.47),n)*(.74+.24*fine); sand=mix(vec3(.30,.24,.17),sand,smoothstep(${(SEA + .1).toFixed(1)},${(SEA + 1.3).toFixed(1)},P.y)); g=mix(g,sand,smoothstep(.35,.65,W.y+(a.g-.5)*.5)); vec3 pv=mix(vec3(.23,.17,.14),vec3(.60,.50,.43),a.r)*(.8+.4*b.g); return mix(g,pv,smoothstep(.4,.6,W.x)); }`;
export function groundMaterial(tile, low) {
  if (low) return new THREE.ShaderMaterial({ fog: true, uniforms: { ...fogUniforms(), tG: { value: tile }, uSun: { value: SUN } }, vertexShader: `attribute vec4 aW; uniform vec3 uSun; varying vec3 vI,vP; varying vec4 vW; varying float vZ; ${LOWLIGHT}
#include <fog_pars_vertex>
void main(){ vW=aW; vP=position; vI=lowL(normal,1.); vec4 mvPosition=viewMatrix*vec4(position,1.); vZ=-mvPosition.z; gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`, fragmentShader: `varying vec3 vI,vP; varying vec4 vW; varying float vZ; uniform sampler2D tG;
#include <common>
#include <fog_pars_fragment>
${ALB}
void main(){ gl_FragColor=vec4(land(vP,vW,vZ)*vI,1.);
#include <fog_fragment>
}` });
  const m = new THREE.MeshStandardMaterial({ roughness: .95, envMapIntensity: .8 }); m.customProgramCacheKey = () => 'amLand'; m.onBeforeCompile = s => { s.uniforms.tG = { value: tile }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aW; varying vec4 vW; varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=aW; vP=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vW; varying vec3 vP; uniform sampler2D tG; ${ALB}`).replace('#include <map_fragment>', 'diffuseColor.rgb=land(vP,vW,vViewPosition.z);').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular*=.2;'); }; return m;
}
const mesh = (root, g, mat, name, sh = true) => { g.computeBoundingSphere(); const m = freeze(new THREE.Mesh(g, mat)); m.name = name; m.receiveShadow = sh; root.add(m); return m; };
export async function terrain(land, root, mat, low, tick) {
  const cell = low ? 25 : 12.5, x0 = -1500, z0 = -1350, nx = Math.round(2900 / cell), nz = Math.round(2250 / cell), N = (nx + 1) * (nz + 1), H = new Float32Array(N), W = new Uint8Array(N * 4), w = [0, 0, 0, 0]; let t0 = performance.now();
  for (let k = 0, i = 0; k <= nz; k++) { for (let j = 0; j <= nx; j++, i++) { const x = x0 + j * cell, z = z0 + k * cell, q = land.near(x, z); H[i] = land.height(x, z, q); if (q.f > TUN[0] - .004 && q.f < TUN[1] + .004 && q.d < 70) H[i] = Math.min(H[i], q.y - 1.5); weights(land, x, z, q, w); for (let c = 0; c < 4; c++) W[i * 4 + c] = clamp(w[c]) * 255; } if (performance.now() - t0 > 40) { await tick(); t0 = performance.now(); } }
  const hole = (x, z) => x > POOL.x0 && x < POOL.x1 && Math.abs(z) < POOL.z, cs = 58; for (let k = 0; k < nz; k += cs) for (let j = 0; j < nx; j += cs) { const I = [], id = new Map(), vp = [], vn = [], vw = [], V = i => { let r = id.get(i); if (r === undefined) { r = vp.length / 3; id.set(i, r); const a = i % (nx + 1), b = i / (nx + 1) | 0, X = H[a ? i - 1 : i] - H[a < nx ? i + 1 : i], Z = H[b ? i - nx - 1 : i] - H[b < nz ? i + nx + 1 : i], l = Math.hypot(X, 2 * cell, Z); vp.push(x0 + a * cell, H[i], z0 + b * cell); vn.push(X / l, 2 * cell / l, Z / l); vw.push(W[i * 4], W[i * 4 + 1], W[i * 4 + 2], W[i * 4 + 3]); } return r; };
    for (let b = 0; b < Math.min(cs, nz - k); b++) for (let a = 0; a < Math.min(cs, nx - j); a++) { const i = (k + b) * (nx + 1) + j + a, q = [i, i + 1, i + nx + 1, i + nx + 2]; if (q.every(e => H[e] < SEA - 2.5) || hole(x0 + (j + a + .5) * cell, z0 + (k + b + .5) * cell)) continue; const [e, f, g, h] = q.map(V); I.push(e, g, f, f, g, h); } if (!I.length) continue;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(vp, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(vn, 3)); g.setAttribute('aW', new THREE.BufferAttribute(new Uint8Array(vw), 4, true)); g.setIndex(I); mesh(root, g, mat, 'land'); }
  // verges: the clean edge beside the road
  const T = land.t, L = land.L, gaps = [[(POOL.x0) / L, POOL.x1 / L], [.8595, .953]], n = low ? 2 : 6, run = (s0, s1) => { const P = [], Nn = [], Ww = [], I = [], prof = [8.45, 12, 17, 22.5], hh = [-.02, .02, .02, -.5], st = Math.max(1, Math.round((s1 - s0) / (low ? 9 : 5))); for (const sd of [-1, 1]) { const o = P.length / 3; for (let i = 0; i <= st; i++) { const s = s0 + (s1 - s0) * i / st; for (let j = 0; j < 4; j++) { const p = T.at(s, prof[j] * sd, hh[j]); P.push(p.x, p.y, p.z); Nn.push(0, 1, 0); weights(land, p.x, p.z, { d: prof[j], f: T.wrap(s) / L }, w); for (let c = 0; c < 4; c++) Ww.push(clamp(w[c]) * 255); } } for (let i = 0; i < st; i++) for (let j = 0; j < 3; j++) { const a = o + i * 4 + j, b = a + 4; sd > 0 ? I.push(a, a + 1, b, a + 1, b + 1, b) : I.push(a, b, a + 1, a + 1, b, b + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('aW', new THREE.BufferAttribute(new Uint8Array(Ww), 4, true)); g.setIndex(I); mesh(root, g, mat, 'verge'); };
  for (let i = 0; i < n; i++) { let a = i / n; const b = (i + 1) / n; for (const [p, q] of gaps) { if (p >= b || q <= a) continue; if (p > a) run(a * L, p * L); a = q; } if (a < b) run(a * L, b * L); }
}
const WV = `varying vec3 vP;
#include <fog_pars_vertex>
void main(){ vP=position; vec4 mvPosition=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`;
/** sea and harbour: reflects the painted sky */
export function sea(root, sky, tile, time, low) {
  const g = new THREE.PlaneGeometry(5850, 6460).rotateX(-Math.PI / 2).translate(-150 - 2925, SEA, -450 + 3230); return mesh(root, g, new THREE.ShaderMaterial({ fog: true, uniforms: { ...fogUniforms(), tS: { value: sky }, tG: { value: tile }, uT: time, uSun: { value: SUN } }, vertexShader: WV, fragmentShader: `varying vec3 vP; uniform float uT; uniform vec3 uSun; uniform sampler2D tG,tS;
#include <common>
#include <fog_pars_fragment>
${SKYUV}
void main(){ vec3 V=vP-cameraPosition; float d=length(V); V/=d; float k=1.-smoothstep(60.,700.,d)*.75; vec2 a=texture2D(tG,vP.xz*.034+vec2(uT*.020,uT*.011)).ga-.5, b=texture2D(tG,vP.zx*.011-vec2(uT*.006,0.)).ga-.5, c2=texture2D(tG,vP.xz*.13-vec2(uT*.03,uT*.05)).ga-.5; vec3 n=normalize(vec3((a.x+b.x+c2.x*.6)*.30*k,1.,(a.y+b.y+c2.y*.6)*.30*k)); vec3 r=reflect(V,n); r.y=abs(r.y)+.02; r=normalize(r); float F=.03+.97*pow(1.-max(-dot(V,n),0.),4.2); vec3 sk=textureLod(tS,skyUV(r),0.).rgb; float s=max(dot(r,uSun),0.); vec3 c=mix(vec3(.012,.10,.17)+vec3(.0,.05,.05)*(a.x+.3),min(sk*vec3(.62,.70,.80),vec3(1.1)),F*.86)+vec3(1.,.66,.34)*(pow(s,420.)*6.+pow(s,40.)*.22); gl_FragColor=vec4(c,1.);
#include <fog_fragment>
}` }), 'sea', false);
}
/** reflecting pool: the upside-down world is real geometry (see build.js); this adds the sky under it and a thin film of ripples over it */
export function pool(root, sky, tile, time) {
  const mk = () => { const w = POOL.x1 - POOL.x0, g = new THREE.PlaneGeometry(w, POOL.z * 2).rotateX(-Math.PI / 2).translate((POOL.x0 + POOL.x1) / 2, POOL.y, 0); return g; }, u = { tS: { value: sky }, tG: { value: tile }, uT: time };
  const a = mesh(root, mk(), new THREE.ShaderMaterial({ depthWrite: false, uniforms: u, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 vP; uniform sampler2D tS; ${SKYUV} void main(){ vec3 V=normalize(vP-cameraPosition); V.y=abs(V.y); gl_FragColor=vec4(textureLod(tS,skyUV(V),0.).rgb*.94,1.); }` }), 'poolSky', false); a.renderOrder = -900;
  const b = mesh(root, mk(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 vP; uniform sampler2D tS,tG; uniform float uT; ${SKYUV} void main(){ vec3 V=vP-cameraPosition; float d=length(V); V/=d; vec2 n=texture2D(tG,vP.xz*.09+vec2(uT*.02,uT*.013)).ga+texture2D(tG,vP.zx*.05-vec2(uT*.017,0.)).ga-1.; float F=pow(1.-abs(V.y),3.); vec3 r=normalize(vec3(V.x+n.x*.35,abs(V.y)+.05+abs(n.y)*.12,V.z+n.y*.35)); vec3 s=textureLod(tS,skyUV(r),0.).rgb; float rip=smoothstep(.10,.34,abs(n.x+n.y))*.40; gl_FragColor=vec4(mix(vec3(.03,.10,.14),s,.35+.6*F),clamp(rip+.30*(1.-F),0.,.7)); }` }), 'poolFilm', false); b.renderOrder = 5; return [a, b];
}
export function skirt(root, mat) { const X = [-7000, POOL.x0, POOL.x1, 7000], Z = [-7000, -POOL.z, POOL.z, 7000], P = [], I = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { if (i === 1 && j === 1) continue; const o = P.length / 3, y = SEA - .9; P.push(X[i], y, Z[j], X[i + 1], y, Z[j], X[i], y, Z[j + 1], X[i + 1], y, Z[j + 1]); I.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } const n = P.length / 3, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('aW', new THREE.BufferAttribute(new Uint8Array(n * 4), 4, true)); g.setIndex(I); return mesh(root, g, mat, 'skirt', false); }
/** road: warm tint, paving in town, a wet shine beside the pool, dim in the tunnel, planks on nothing */
export function roadLook(road, L, low) {
  const mt = road.userData.roadMaterial, k0 = mt.customProgramCacheKey; mt.userData.extend = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
 float rS=fract(vMapUv.y*24./${L.toFixed(2)}), rT=smoothstep(${(TUN[0] + .001).toFixed(4)},${(TUN[0] + .007).toFixed(4)},rS)*(1.-smoothstep(${(TUN[1] - .007).toFixed(4)},${(TUN[1] - .001).toFixed(4)},rS)), rW=smoothstep(.055,.062,rS)*(1.-smoothstep(.112,.12,rS)); diffuseColor.rgb*=mix(vec3(1.),vec3(.66,.68,.74),rW);`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.16,rW*.75);').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n reflectedLight.indirectDiffuse*=1.-.8*rT; reflectedLight.indirectSpecular*=1.-.85*rT; ${low ? 'reflectedLight.directDiffuse*=1.-rT; reflectedLight.directSpecular*=1.-rT;' : ''} { float u=abs(vMapUv.x-.5)*17.; float sp=.5+.5*cos(vMapUv.y*24.*6.2832/14.); reflectedLight.indirectDiffuse+=rT*diffuseColor.rgb*vec3(3.2,1.9,.9)*(.35+.65*sp*sp)*(.4+.6*smoothstep(0.,8.,u)); }`); }; mt.customProgramCacheKey = () => 'america|' + k0();
}
