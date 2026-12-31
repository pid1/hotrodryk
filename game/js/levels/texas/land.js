// The ground: bluebonnet hills, ranch grass, desert, the river, the mountains, and the look of the road. All places are metres along the lap.
import * as THREE from 'three'; import { fogUniforms } from '../../lib/atmosphere.js'; import { fbm, noise2, smoothstep, clamp, tileFbm, tileNoise } from '../../lib/noise.js'; import { freeze, LOWLIGHT } from './kit.js'; import { SUN, SKYUV } from './sky.js';
/** where things are, metres from the start. gap = no road (the river), field = the football field, gas = the filling station */
export const AT = { cow: 235, bloom: [330, 800], herd: 965, big: 1345, alamo: 1625, smoker: [1755, 1835], chili: 1925, gap: [2171, 2197], canyon: [2222, 2446], rodeo: 2590, field: [2842, 3066], stadium: [2800, 3110], dance: 3290, gas: [3470, 3590], cars: [3680, 3790] };
export const WATER = 7.2, bump = (x, a, b, k = 40) => smoothstep(a - k, a, x) * (1 - smoothstep(b, b + k, x));
export class Land {
  constructor(track) { this.t = track; this.L = track.length; const n = this.n = 160; this.p = []; for (let i = 0; i < n; i++) { const q = track.at(i / n * this.L); this.p.push([q.x, q.z, q.y]); }
    // the river: from the north, across the road, then beside it through the canyon and out into the desert
    const g = AT.gap, c = (g[0] + g[1]) / 2, P = (s, d) => { const q = track.at(s, d); return [q.x, q.z]; }; this.river = [P(c - 60, -330), P(c - 30, -200), P(c, -90), P(c, -20), P(c, 8), P(c + 9, 24)]; for (let s = c + 28; s < 2450; s += 18) this.river.push(P(s, 31)); const e = this.river.at(-1), f = this.river.at(-2), l = Math.hypot(e[0] - f[0], e[1] - f[1]); for (let i = 1; i < 7; i++) this.river.push([e[0] + ((e[0] - f[0]) / l * .6) * i * 26, e[1] + ((e[1] - f[1]) / l + .5) * i * 26]); this.box = [1e9, -1e9, 1e9, -1e9]; for (const [x, z] of this.river) this.box = [Math.min(this.box[0], x), Math.max(this.box[1], x), Math.min(this.box[2], z), Math.max(this.box[3], z)]; }
  near(x, z) { let w = 0, y = 0, b = 1e18, k = 0; for (let i = 0; i < this.n; i++) { const p = this.p[i], d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < b) { b = d; k = i; } const q = 1 / (d * d + 1e4); w += q; y += p[2] * q; }
    let bd = Math.sqrt(b), f = k / this.n, sd = 1; for (const o of [-1, 1]) { const a = this.p[k], c = this.p[(k + o + this.n) % this.n], ux = c[0] - a[0], uz = c[1] - a[1], t = clamp(((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz)), d = Math.hypot(a[0] + ux * t - x, a[1] + uz * t - z); if (d <= bd) { bd = d; f = k / this.n + o * t / this.n; } sd = o > 0 ? Math.sign(ux * (z - a[1]) - uz * (x - a[0])) || 1 : sd; } f = (f + 1) % 1; return { y: y / w, d: bd, f, sd, s: f * this.L }; }
  /** metres from the middle of the river */
  riv(x, z) { const B = this.box; if (x < B[0] - 90 || x > B[1] + 90 || z < B[2] - 90 || z > B[3] + 90) return 999; let b = 1e9; const R = this.river; for (let i = 0; i < R.length - 1; i++) { const a = R[i], c = R[i + 1], ux = c[0] - a[0], uz = c[1] - a[1], t = clamp(((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz)); b = Math.min(b, Math.hypot(a[0] + ux * t - x, a[1] + uz * t - z)); } return b; }
  natural(x, z, q = this.near(x, z)) {
    const s = q.s, flat = Math.max(bump(s, AT.stadium[0], AT.stadium[1], 60) * (1 - smoothstep(120, 200, q.d)), bump(s, AT.gas[0], AT.gas[1], 50) * (1 - smoothstep(60, 110, q.d)), bump(s, 1560, 1690, 40) * (1 - smoothstep(110, 170, q.d))), out = smoothstep(90, 620, q.d), bl = bump(s, 380, 780, 60);
    let h = q.y + (1 - flat) * (out * (4 + 34 * fbm(x * .0022 + 4, z * .0022, 4)) + (2.2 * noise2(x * .012, z * .012) + .8 * noise2(x * .05, z * .05)) * smoothstep(24, 90, q.d) + bl * (13 * smoothstep(20, 85, q.d) * (.55 + .8 * fbm(x * .009, z * .009, 3)) - 5 * smoothstep(100, 220, q.d)));
    // the Chisos: jagged pink mountains in the east and north-east
    const e = Math.max(smoothstep(1010, 1300, x), smoothstep(-860, -1120, z) * smoothstep(60, 420, x)); if (e > 0) { const r = 1 - Math.abs(noise2(x * .0052 + 9, z * .0052)) * 1.7, r2 = 1 - Math.abs(noise2(x * .013, z * .013 + 5)) * 1.6; h += e * (46 + 175 * Math.max(0, r) ** 1.5 * (.6 + .6 * fbm(x * .003, z * .003, 3)) + 42 * r2); }
    return h; }
  height(x, z, q = this.near(x, z)) { let h = this.t.carve(x, z, this.natural(x, z, q), { shoulder: 21, blend: 46, drop: .22 }); const r = this.riv(x, z); if (r < 90) { h = Math.max(h, WATER + 1.5 + (h - WATER - 1.5) * smoothstep(40, 90, r)); h = WATER - 3.4 + (h - WATER + 3.4) * smoothstep(9.5, 19, r); } return h; }
}
/** weights: paving, desert, golden grass, bluebonnets */
function weights(land, x, z, q, o) {
  const s = q.s, d = q.d; o[0] = Math.max(bump(s, 1575, 1690, 14) * (1 - smoothstep(66, 72, d)) * (q.sd < 0 ? 1 : 0), bump(s, AT.gas[0] - 10, AT.gas[1] + 10, 12) * (1 - smoothstep(52, 56, d)), bump(s, AT.stadium[0] - 26, AT.stadium[1] + 18, 12) * (1 - smoothstep(96, 104, d)), bump(s, 3255, 3325, 10) * (1 - smoothstep(38, 42, d)) * (q.sd < 0 ? 1 : 0));
  o[1] = Math.max(bump(s, 1960, 2700, 90), smoothstep(900, 1050, x), smoothstep(-760, -900, z) * smoothstep(0, 300, x)); o[2] = 1 - Math.max(bump(s, 300, 830, 60), o[1]); if (s > 1500 && s < 1720) o[2] *= .25;
  o[3] = bump(s, 335, 800, 45) * smoothstep(9.5, 13, d) * (1 - smoothstep(230, 420, d)) * smoothstep(-.42, -.05, noise2(x * .021, z * .021)); return o;
}
/** one tile: r paving, g soft noise, b fine grain, a big noise */
export function groundTile(low) { const n = low ? 128 : 256, D = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = i / n, v = j / n, k = (j * n + i) * 4, cx = (u * 8) % 1, cy = (v * 8) % 1, e = Math.min(cx, 1 - cx, cy, 1 - cy); D[k] = clamp(smoothstep(.02, .06, e) * (.72 + .3 * tileNoise(Math.floor(u * 8) / 8, Math.floor(v * 8) / 8, 8, 3))) * 255; D[k + 1] = tileFbm(u, v, 5, 4, 2) * 255; D[k + 2] = tileNoise(u, v, 64, 5) * 160 + tileNoise(u, v, 32, 6) * 95; D[k + 3] = tileFbm(u, v, 3, 3, 9) * 255; } const t = new THREE.DataTexture(D, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = low ? 2 : 8; t.needsUpdate = true; return t; }
const ALB = `vec3 land(vec3 P,vec4 W,float dist){ vec4 a=texture2D(tG,P.xz*.115), b=texture2D(tG,P.xz*.013), f=texture2D(tG,P.xz*.42); float n=a.g*.5+b.g*.5, fine=mix(f.b,.5,smoothstep(15.,90.,dist));
 vec3 g=mix(vec3(.120,.165,.030),vec3(.265,.255,.062),smoothstep(.33,.68,n+(b.a-.5)*.4))*(.62+.76*fine);
 vec3 gold=mix(vec3(.36,.235,.060),vec3(.64,.45,.155),smoothstep(.3,.7,n))*(.60+.7*fine); g=mix(g,gold,smoothstep(.3,.75,W.z+(a.g-.5)*.7));
 vec3 ds=mix(vec3(.36,.185,.095),vec3(.60,.385,.215),smoothstep(.3,.7,n))*(.70+.45*fine); ds=mix(ds,vec3(.175,.185,.070),smoothstep(.58,.74,a.a*.5+a.g*.55)*.55); g=mix(g,ds,smoothstep(.3,.7,W.y+(a.g-.5)*.4));
 { float k=smoothstep(.36,.62,W.w+(a.g-.5)*.7); float fr=smoothstep(14.,60.,dist); vec3 bl=mix(vec3(.085,.105,.42),vec3(.20,.25,.74),smoothstep(.25,.8,mix(f.g,a.g,.5+.5*fr))); bl=mix(mix(vec3(.10,.165,.045),bl,.45+.35*smoothstep(.3,.65,f.g)),bl,fr); g=mix(g,bl,k*.94); }
 { float rv=smoothstep(250.,275.,P.x)*(1.-smoothstep(600.,640.,P.x))*step(P.z,-430.)*(1.-smoothstep(8.1,9.0,P.y+(a.g-.5)*1.2)); g=mix(g,vec3(.105,.078,.052)*(.8+.5*a.g),rv*.92); }
 vec3 pv=mix(vec3(.21,.165,.13),vec3(.50,.42,.34),a.r)*(.8+.4*b.g); return mix(g,pv,smoothstep(.4,.6,W.x)); }`;
export function groundMaterial(tile, low, dusk) {
  if (low) return new THREE.ShaderMaterial({ fog: true, uniforms: { ...fogUniforms(), tG: { value: tile }, uSun: { value: SUN }, uDusk: dusk }, vertexShader: `attribute vec4 aW; uniform vec3 uSun; varying vec3 vI,vP; varying vec4 vW; varying float vZ; ${LOWLIGHT}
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
  const m = new THREE.MeshStandardMaterial({ roughness: .95, envMapIntensity: .8 }); m.customProgramCacheKey = () => 'txLand'; m.onBeforeCompile = s => { s.uniforms.tG = { value: tile }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aW; varying vec4 vW; varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=aW; vP=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vW; varying vec3 vP; uniform sampler2D tG; ${ALB}`).replace('#include <map_fragment>', 'diffuseColor.rgb=land(vP,vW,vViewPosition.z);').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular*=.2;'); }; return m;
}
const mesh = (root, g, mat, name, sh = true) => { g.computeBoundingSphere(); const m = freeze(new THREE.Mesh(g, mat)); m.name = name; m.receiveShadow = sh; root.add(m); return m; };
export async function terrain(land, root, mat, low, tick, hi) {
  const cell = low ? 24 : hi ? 12 : 16, x0 = -1300, z0 = -1420, nx = Math.round(2976 / cell), nz = Math.round(2304 / cell), N = (nx + 1) * (nz + 1), H = new Float32Array(N), W = new Uint8Array(N * 4), w = [0, 0, 0, 0]; let t0 = performance.now();
  for (let k = 0, i = 0; k <= nz; k++) for (let j = 0; j <= nx; j++, i++) { const x = x0 + j * cell, z = z0 + k * cell, q = land.near(x, z); H[i] = land.height(x, z, q); weights(land, x, z, q, w); for (let c = 0; c < 4; c++) W[i * 4 + c] = clamp(w[c]) * 255; if ((i & 255) === 0 && performance.now() - t0 > 30) { await tick(); t0 = performance.now(); } }
  const cs = low ? 62 : hi ? 32 : 48; for (let k = 0; k < nz; k += cs) for (let j = 0; j < nx; j += cs) { const I = [], id = new Map(), vp = [], vn = [], vw = [], V = i => { let r = id.get(i); if (r === undefined) { r = vp.length / 3; id.set(i, r); const a = i % (nx + 1), b = i / (nx + 1) | 0, X = (H[a ? i - 1 : i] - H[a < nx ? i + 1 : i]), Z = H[b ? i - nx - 1 : i] - H[b < nz ? i + nx + 1 : i], l = Math.hypot(X, 2 * cell, Z); vp.push(x0 + a * cell, H[i], z0 + b * cell); vn.push(X / l, 2 * cell / l, Z / l); vw.push(W[i * 4], W[i * 4 + 1], W[i * 4 + 2], W[i * 4 + 3]); } return r; };
    for (let b = 0; b < Math.min(cs, nz - k); b++) for (let a = 0; a < Math.min(cs, nx - j); a++) { const i = (k + b) * (nx + 1) + j + a, q = [i, i + 1, i + nx + 1, i + nx + 2], [e, f, g, h] = q.map(V); Math.abs(H[q[0]] - H[q[3]]) < Math.abs(H[q[1]] - H[q[2]]) ? I.push(e, g, h, e, h, f) : I.push(e, g, f, f, g, h); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(vp, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(vn, 3)); g.setAttribute('aW', new THREE.BufferAttribute(new Uint8Array(vw), 4, true)); g.setIndex(I); mesh(root, g, mat, 'land'); }
  // the clean edge beside the road; none over the river
  const T = land.t, L = land.L, [g0, g1] = AT.gap, n = low ? 1 : hi ? 10 : 6, run = (s0, s1) => { const P = [], Nn = [], Ww = [], I = [], st = Math.max(1, Math.round((s1 - s0) / (low ? 9 : 5))); for (const sd of [-1, 1]) { const o = P.length / 3; for (let i = 0; i <= st; i++) { const s = s0 + (s1 - s0) * i / st, cn = sd > 0 && s > g1 - 1 && s < 2465, prof = cn ? [8.45, 10, 11.5, 12.6] : [8.45, 12, 17, 22.5], hh = cn ? [-.02, .02, .02, -.1] : [-.02, .02, .02, -.5]; for (let j = 0; j < 4; j++) { const p = T.at(s, prof[j] * sd, hh[j]); P.push(p.x, p.y, p.z); Nn.push(0, 1, 0); weights(land, p.x, p.z, { d: prof[j], sd, s: T.wrap(s), f: T.wrap(s) / L }, w); for (let c = 0; c < 4; c++) Ww.push(clamp(w[c]) * 255); } } for (let i = 0; i < st; i++) for (let j = 0; j < 3; j++) { const a = o + i * 4 + j, b = a + 4; sd > 0 ? I.push(a, a + 1, b, a + 1, b + 1, b) : I.push(a, b, a + 1, a + 1, b, b + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('aW', new THREE.BufferAttribute(new Uint8Array(Ww), 4, true)); g.setIndex(I); mesh(root, g, mat, 'verge'); };
  const cuts = [...Array.from({ length: n }, (_, i) => i / n * L), g0, g1, L].sort((a, b) => a - b); for (let i = 0; i < cuts.length - 1; i++) if (cuts[i] !== g0 && cuts[i + 1] - cuts[i] > .5) run(cuts[i], cuts[i + 1]);
}
export function skirt(root, mat) { const g = new THREE.PlaneGeometry(14000, 14000).rotateX(-Math.PI / 2).translate(180, -14, -260), n = g.attributes.position.count, W = new Uint8Array(n * 4); for (let i = 0; i < n; i++) W[i * 4 + 2] = 255; g.setAttribute('aW', new THREE.BufferAttribute(W, 4, true)); g.deleteAttribute('uv'); return mesh(root, g, mat, 'skirt', false); }
const WV = `varying vec3 vP;
#include <fog_pars_vertex>
void main(){ vP=position; vec4 mvPosition=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`;
/** the Rio Grande: calm, green-brown, mirrors the painted sky */
export function water(root, land, sky, tile, time, dusk) {
  const R = land.river, P = [], I = [], w = 24; R.forEach((p, i) => { const a = R[Math.max(0, i - 1)], b = R[Math.min(R.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * w, nz = (b[0] - a[0]) / l * w; P.push(p[0] - nx, WATER, p[1] - nz, p[0] + nx, WATER, p[1] + nz); if (i) { const k = i * 2; I.push(k - 2, k - 1, k, k - 1, k + 1, k); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  return mesh(root, g, new THREE.ShaderMaterial({ fog: true, side: THREE.DoubleSide, uniforms: { ...fogUniforms(), tS: { value: sky }, tG: { value: tile }, uT: time, uSun: { value: SUN }, uDusk: dusk }, vertexShader: WV, fragmentShader: `varying vec3 vP; uniform float uT,uDusk; uniform vec3 uSun; uniform sampler2D tG,tS;
#include <common>
#include <fog_pars_fragment>
${SKYUV}
void main(){ vec3 V=vP-cameraPosition; float d=length(V); V/=d; float k=1.-smoothstep(30.,260.,d)*.75, slot=smoothstep(335.,365.,vP.x)*(1.-smoothstep(545.,590.,vP.x));
 vec2 a=texture2D(tG,vP.xz*.045+vec2(uT*.022,uT*.012)).ga-.5, e=texture2D(tG,vP.xz*.13-vec2(uT*.045,uT*.02)).ga-.5, f=texture2D(tG,vP.xz*vec2(.31,.36)+vec2(-uT*.06,uT*.05)).ga-.5; vec2 w=a*.9+e*.8+f*.45;
 vec3 n=normalize(vec3(w.x*.42*k,1.,w.y*.42*k)), r=reflect(V,n); r.y=abs(r.y)+.03; r=normalize(r); float F=.06+.94*pow(1.-max(-dot(V,n),0.),4.);
 vec3 sk=textureLod(tS,skyUV(normalize(vec3(r.x,r.y+.22,r.z))),0.).rgb; sk=mix(sk*vec3(.50,.66,.80),vec3(.20,.36,.52),.45); sk=mix(sk,mix(vec3(.10,.125,.115),sk*.9,smoothstep(.10,.42,r.y+w.x*.55)),slot);
 vec3 body=mix(vec3(.062,.088,.046),vec3(.105,.125,.062),a.x+.5); vec3 c=mix(body,min(sk,vec3(.75)),clamp(F*.80,0.,.72)); float rip=smoothstep(.10,.30,w.x+w.y*.6); c+=vec3(.20,.30,.36)*rip*k*(1.-.45*slot); c*=mix(1.,.32,uDusk);
 float s=max(dot(r,uSun),0.); c+=(vec3(1.,.70,.38)*pow(s,120.)*2.2*(1.-slot)+vec3(.85,.92,1.)*smoothstep(.36,.50,f.x+e.y*.8+a.x*.5)*.55*k)*(1.-.8*uDusk); gl_FragColor=vec4(c,1.);
#include <fog_fragment>
}` }), 'river', false);
}
/** road: a dark ranch highway; nothing over the river; turf and yard lines across the football field; pale concrete at the pumps; dim and red inside the smoker */
export function roadLook(road, L, low) {
  const mt = road.userData.roadMaterial, k0 = mt.customProgramCacheKey, F = x => x.toFixed(1), A = AT; mt.userData.extend = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
 float rS=mod(vMapUv.y*24.,${L.toFixed(2)}), rD=(vMapUv.x-.5)*17.; if(rS>${F(A.gap[0])}&&rS<${F(A.gap[1])}) discard; float rI=smoothstep(${F(A.smoker[0])},${F(A.smoker[0] + 14)},rS)*(1.-smoothstep(${F(A.smoker[1] - 14)},${F(A.smoker[1])},rS));
 float rNt=smoothstep(2640.,2790.,rS)*(1.-smoothstep(3640.,3800.,rS));
 float rF=step(${F(A.field[0])},rS)*step(rS,${F(A.field[1])}); { float y=rS-${F(A.field[0])}, b=mod(y,20.); vec3 t=mix(vec3(.075,.190,.050),vec3(.100,.245,.070),step(10.,b)); t*=.94+.12*fract(sin(dot(floor(vec2(rD,y)*7.),vec2(12.9,78.2)))*437.); float ln=1.-smoothstep(.16,.24,abs(mod(y+5.,10.)-5.)); float hs=(1.-smoothstep(.10,.16,abs(mod(y+1.,2.)-1.)))*step(abs(abs(rD)-5.6),.5); t=mix(t,vec3(.62),max(ln,hs)*.92); diffuseColor.rgb=mix(diffuseColor.rgb,t,rF); }
 float rG=smoothstep(${F(A.gas[0] - 1)},${F(A.gas[0])},rS)*(1.-smoothstep(${F(A.gas[1])},${F(A.gas[1] + 1)},rS)); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*2.1+.03,rG);`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.95,rF);').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n reflectedLight.indirectDiffuse*=(1.-.75*rI)*mix(vec3(1.02,.99,.72),vec3(1.1,1.1,1.),rNt); reflectedLight.indirectSpecular*=mix(vec3(1.,.95,.66),vec3(1.),rNt); reflectedLight.indirectSpecular*=1.-.8*rI; ${low ? 'reflectedLight.directDiffuse*=1.-rI; reflectedLight.directSpecular*=1.-rI;' : ''} reflectedLight.indirectDiffuse+=rI*diffuseColor.rgb*vec3(2.3,.95,.36)*(.45+.55*smoothstep(1.,8.5,abs(rD)))+rG*diffuseColor.rgb*vec3(.8,.74,.62); reflectedLight.indirectDiffuse+=rF*diffuseColor.rgb*vec3(.92,.96,1.05);`); }; mt.customProgramCacheKey = () => 'texas|' + k0();
}
