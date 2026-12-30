// Land, verges, garlands, flower rows, the lake and the look of the road itself. Light is baked into vertices (land) or a small strip texture (road).
import * as THREE from 'three'; import { fogUniforms } from '../../lib/atmosphere.js'; import { fbm, noise2, smoothstep, clamp, rng } from '../../lib/noise.js'; import { bakeGeo, enc, freeze, LDEC } from './kit.js'; import { Z } from './route.js';
import { mergeGeometries } from '../../../vendor/jsm/utils/BufferGeometryUtils.js';
export const WATER = -1.2, LAKE = { x: -905, z: -210, rx: 405, rz: 430 }, ISLE = { x: -835, z: -235, r: 62, h: 52 };
export class Land {
  constructor(track) {
    this.t = track; this.L = track.length; const n = this.n = 160; this.p = []; for (let i = 0; i < n; i++) { const q = track.at(i / n * this.L); this.p.push([q.x, q.z, q.y, i / n]); }
    this.ax = []; for (let f = .305; f <= .445; f += .01) { const q = track.at(f * this.L); this.ax.push([q.x, q.z]); }
  }
  /** soft road height around x,z + distance and lap fraction of the closest road point */
  near(x, z) { let w = 0, y = 0, b = 1e18, k = 0; for (let i = 0; i < this.n; i++) { const p = this.p[i], d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < b) { b = d; k = i; } const q = 1 / (d * d + 1e4); w += q; y += p[2] * q; } // refine between samples
    let bd = Math.sqrt(b), f = k / this.n; for (const o of [-1, 1]) { const a = this.p[k], c = this.p[(k + o + this.n) % this.n], ux = c[0] - a[0], uz = c[1] - a[1], l2 = ux * ux + uz * uz, t = clamp(((x - a[0]) * ux + (z - a[1]) * uz) / l2), d = Math.hypot(a[0] + ux * t - x, a[1] + uz * t - z); if (d < bd) { bd = d; f = k / this.n + o * t / this.n; } } return { y: y / w, d: bd, f: (f + 1) % 1, i: k }; }
  side(x, z, i) { const a = this.p[i], b = this.p[(i + 1) % this.n]; return Math.sign((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0])) || 1; }
  natural(x, z, q = this.near(x, z)) {
    let D = 1e18; for (const a of this.ax) D = Math.min(D, (a[0] - x) ** 2 + (a[1] - z) ** 2); D = Math.sqrt(D); const st = smoothstep(.30, .33, q.f); let h = q.y + 66 * Math.exp(-((D / 175) ** 2)) * smoothstep(24, 125, q.d) * (1 + .22 * noise2(x * .013, z * .013));
    const out = smoothstep(110, 700, q.d); h += out * (34 + 60 * fbm(x * .0021 + 4, z * .0021, 4)) + 1.4 * noise2(x * .02, z * .02) * smoothstep(30, 90, q.d);
    const e = Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz); h += (-7 - h) * (1 - smoothstep(.94, 1.03, e)); const r = Math.hypot(x - ISLE.x, z - ISLE.z); return Math.max(h, -7 + (ISLE.h + 7) * Math.exp(-((r / ISLE.r) ** 2)));
  }
  height(x, z, q = this.near(x, z)) { let h = this.t.carve(x, z, this.natural(x, z, q), { shoulder: 17, blend: 45, drop: .16 }); if (q.f > Z.lake0 - .004 && q.f < Z.lake1 + .004 && q.d < 90 && this.side(x, z, q.i) > 0) h = Math.min(h, h + (-5 - h) * smoothstep(19, 24, q.d)); return h; }
}
const inTun = f => f > Z.tun0 && f < Z.tun1;
/** weights: cobble, petals, flower carpet, dryness */
function weights(land, x, z, q, o) {
  const f = q.f, town = f < .3 || f > .955 ? 1 : 1 - smoothstep(.3, .33, f); const pl = f < .1 || f > .955; o[0] = town * (pl ? 1 - smoothstep(70, 95, q.d) : 1 - smoothstep(24, 34, q.d)); if (f > Z.lake0 && f < Z.garden1) o[0] = Math.max(o[0], .8 * (1 - smoothstep(16, 22, q.d)));
  const fl = smoothstep(Z.field0 - .006, Z.field0 + .012, f) * (1 - smoothstep(Z.field1 - .012, Z.field1, f)); o[2] = fl * smoothstep(20, 30, q.d) * (1 - smoothstep(170, 260, q.d)); o[1] = clamp(.25 + .9 * fl + (f > Z.lake1 - .01 && f < .95 ? .9 : 0) + (pl ? .35 : 0)) * (1 - smoothstep(14, 40, q.d)); o[3] = .5 + .5 * noise2(x * .009, z * .009); return o;
}
export function groundMaterial(tile, flowers, hero, low, rows = false) {
  return new THREE.ShaderMaterial({ fog: true, uniforms: { ...fogUniforms(), tG: { value: tile }, tF: { value: flowers }, uHero: hero }, vertexShader: `attribute vec4 aL,aW; varying vec3 vL,vP; varying vec4 vW; uniform vec4 uHero; ${rows ? 'attribute vec4 aF; varying vec4 vF;' : ''}
#include <fog_pars_vertex>
${LDEC}
void main(){ ${rows ? 'vF=aF;' : ''} vW=aW; vP=position; vL=ldec(aL.rgb); vec3 h=uHero.xyz-position; vL+=vec3(.25,.8,1.)*uHero.w*420./(420.+dot(h,h)); vec4 mvPosition=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`, fragmentShader: `varying vec3 vL,vP; varying vec4 vW; uniform sampler2D tG,tF; ${rows ? 'varying vec4 vF;' : ''}
#include <common>
#include <fog_pars_fragment>
void main(){ ${rows ? `if(vF.z>.5){ vec3 f=texture2D(tF,vF.xy).rgb; f=mix(f,vec3(f.r*.85,f.g*.16,f.r*.42+f.g*.35),step(vF.w,.5)); gl_FragColor=vec4(f*vL+f*f*.42,1.);
#include <fog_fragment>
 return; }` : ''} vec4 a=texture2D(tG,vP.xz*.115), b=texture2D(tG,vP.xz*.0171); float n=a.g*.55+b.g*.45;
 vec3 g=mix(vec3(.045,.085,.05),vec3(.17,.15,.075),smoothstep(.36,.66,n*.7+vW.w*.3))*(.55+.9*a.a); vec3 c=mix(vec3(.13,.10,.10),vec3(.56,.44,.40),a.r)*(.7+.6*b.g); vec3 al=mix(g,c,smoothstep(.35,.65,vW.x+(a.g-.5)*.5));
 float p=texture2D(tG,vP.zx*.21+.37).b; al=mix(al,mix(vec3(.95,.30,.02),vec3(1.,.55,.06),fract(p*7.)),step(.05,p)*step(1.-vW.y,b.a+.42*a.g)*.95);
 vec3 em=vec3(0.); if(vW.z>.02){ vec3 f=texture2D(tF,vP.xz*.12).rgb; float r=smoothstep(.1,.35,abs(fract((vP.x*.6+vP.z*.8)*.2)-.5)); f*=.35+.75*r; al=mix(al,f,vW.z*.95); em=f*f*vW.z*.34; }
 gl_FragColor=vec4(al*(vL*1.15+vec3(.09,.08,.17))+em,1.);
#include <fog_fragment>
}` });
}
const chunked = (root, mat, name) => { const out = []; return { out, add(g) { g.computeBoundingSphere(); const m = freeze(new THREE.Mesh(g, mat)); m.name = name; root.add(m); out.push(m); return m; } }; };
export function terrain(land, L, root, mat, low) {
  const cell = low ? 25 : 15, x0 = -1500, z0 = -1350, nx = Math.round(2850 / cell), nz = Math.round(2100 / cell), N = (nx + 1) * (nz + 1), H = new Float32Array(N), W = new Uint8Array(N * 4), w = [0, 0, 0, 0], P = new Float32Array(N * 3), Q = [];
  for (let k = 0, i = 0; k <= nz; k++) for (let j = 0; j <= nx; j++, i++) { const x = x0 + j * cell, z = z0 + k * cell, q = land.near(x, z); H[i] = land.height(x, z, q); if (inTun(q.f) && q.d < 40) H[i] = Math.min(H[i], q.y - 1); P[i * 3] = x; P[i * 3 + 1] = H[i]; P[i * 3 + 2] = z; weights(land, x, z, q, w); for (let c = 0; c < 4; c++) W[i * 4 + c] = clamp(w[c]) * 255; }
  const nor = new Float32Array(N * 3); for (let k = 0, i = 0; k <= nz; k++) for (let j = 0; j <= nx; j++, i++) { const a = H[j ? i - 1 : i], b = H[j < nx ? i + 1 : i], c = H[k ? i - nx - 1 : i], d = H[k < nz ? i + nx + 1 : i], X = a - b, Zz = c - d, l = Math.hypot(X, 2 * cell, Zz); nor[i * 3] = X / l; nor[i * 3 + 1] = 2 * cell / l; nor[i * 3 + 2] = Zz / l; }
  const C = chunked(root, mat, 'land'), cs = low ? 58 : 32; for (let k = 0; k < nz; k += cs) for (let j = 0; j < nx; j += cs) { const kx = Math.min(cs, nx - j), kz = Math.min(cs, nz - k), I = [], id = new Map(), vp = [], vn = [], vw = [], V = i => { let r = id.get(i); if (r === undefined) { r = vp.length / 3; id.set(i, r); vp.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); vn.push(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]); vw.push(W[i * 4], W[i * 4 + 1], W[i * 4 + 2], W[i * 4 + 3]); } return r; };
    for (let b = 0; b < kz; b++) for (let a = 0; a < kx; a++) { const i = (k + b) * (nx + 1) + j + a, q = [i, i + 1, i + nx + 1, i + nx + 2]; if (q.every(e => H[e] < WATER - 3.4)) continue; const [e, f, g, h] = q.map(V); I.push(e, g, f, f, g, h); } if (!I.length) continue;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(vp, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(vn, 3)); g.setAttribute('aW', new THREE.BufferAttribute(new Uint8Array(vw), 4, true)); g.setIndex(I); bakeGeo(g, L); C.add(g); } return C.out;
}
/** flat verge beside the road, both sides */
export function verges(land, L, root, mat, low, extra = null) {
  const T = land.t, len = T.length, n = low ? 8 : 13, C = chunked(root, mat, 'verge'), w = [0, 0, 0, 0]; for (let i = 0; i < n; i++) { const s0 = len * i / n, s1 = len * (i + 1) / n, gs = []; for (const sd of [-1, 1]) { const prof = [[8.5, .015], [10, .05], [12.4, .1], [15.5, .1], [19.6, .09], [25.4, -.02]].map(([d, h]) => [d * sd, h]); const g = T.sweep(sd > 0 ? prof : prof.reverse(), { s0, s1, step: low ? 9 : 5 }), p = g.attributes.position, W = new Uint8Array(p.count * 4);
      for (let k = 0; k < p.count; k++) { const x = p.getX(k), z = p.getZ(k), r = Math.floor(k / 6), s = s0 + (s1 - s0) * r / (p.count / 6 - 1), pr = prof[k % 6], f = T.wrap(s) / len; weights(land, x, z, { d: Math.abs(pr[0]), f }, w); if (f > Z.lake0 && f < Z.lake1 && sd > 0 && pr[0] > 20) p.setXYZ(k, x - 0, -5, z); for (let c = 0; c < 4; c++) W[k * 4 + c] = clamp(w[c]) * 255; }
      g.deleteAttribute('uv'); g.setAttribute('aW', new THREE.BufferAttribute(W, 4, true)); bakeGeo(g, L); gs.push(g); } if (extra) { const s = gs.reduce((a, g) => a + g.attributes.position.count, 0); for (const g of gs) g.setAttribute('aF', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 4), 4)); for (const g of extra) if (g.userData.s >= s0 && g.userData.s < s1) { const c = g.attributes.position.count, F = new Float32Array(c * 4), u = g.attributes.uv, l = g.attributes.aL; for (let k = 0; k < c; k++) F.set([u.getX(k), u.getY(k), 1, l.getW(k)], k * 4); g.setAttribute('aF', new THREE.BufferAttribute(F, 4)); g.setAttribute('aW', new THREE.BufferAttribute(new Uint8Array(c * 4), 4, true)); g.deleteAttribute('uv'); gs.push(g); } } C.add(mergeGeometries(gs)); } return C.out;
}
/* ---------- flowers in rows ---------- */
export function flowerMaterial(tex, low) {
  return new THREE.ShaderMaterial({ fog: true, uniforms: { ...fogUniforms(), tF: { value: tex } }, vertexShader: `attribute vec4 aL; varying vec2 vU; varying vec4 vL;
#include <fog_pars_vertex>
${LDEC}
void main(){ vU=uv; vL=vec4(ldec(aL.rgb),aL.a); vec4 mvPosition=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`, fragmentShader: `varying vec2 vU; varying vec4 vL; uniform sampler2D tF;
#include <common>
#include <fog_pars_fragment>
void main(){ vec3 f=texture2D(tF,vU${low ? '' : ',-.4'}).rgb; f=mix(f,vec3(f.r*.85,f.g*.16,f.r*.42+f.g*.35),step(vL.a,.5)); gl_FragColor=vec4(f*vL.rgb+f*f*.42,1.);
#include <fog_fragment>
}` });
}
/** rows: [{d,w,h,s0,s1,pink,lift}] -> hump-shaped hedges of marigolds following the track */
export function flowerRows(land, L, root, mat, rows, { step = 4, len = 260, name = 'rows', loose = null } = {}) {
  const T = land.t, by = new Map(), R = rng(4), v = new THREE.Vector3(); for (const r of rows) { const n = Math.max(1, Math.round((r.s1 - r.s0) / len)); for (let i = 0; i < n; i++) { const s0 = r.s0 + (r.s1 - r.s0) * i / n, s1 = r.s0 + (r.s1 - r.s0) * (i + 1) / n, w = r.w / 2, h = r.h, y = r.lift ?? 0, g = T.sweep([[r.d - w, y - .12], [r.d - w * .8, y + h * .62], [r.d, y + h], [r.d + w * .8, y + h * .62], [r.d + w, y - .12]], { s0, s1, step }), p = g.attributes.position, u = g.attributes.uv, a0 = R();
    const per = (r.w + h * 1.3) / 1.9; for (let k = 0; k < p.count; k++) { const c = k % 5, s = s0 + (s1 - s0) * Math.floor(k / 5) / (p.count / 5 - 1); u.setXY(k, u.getX(k) * per + a0, s / 1.9); if (c > 0 && c < 4 && r.bump) { v.fromBufferAttribute(p, k); const q = r.bump * noise2(s * .9 + r.d, c * 1.7); p.setXYZ(k, v.x, v.y + q, v.z); } } bakeGeo(g, L, 1, () => r.pink ? 0 : 1); if (loose) { g.userData.s = (s0 + s1) / 2; loose.push(g); continue; } const k = Math.floor((s0 + s1) / 2 / len); (by.get(k) ?? by.set(k, []).get(k)).push(g); } }
  const C = chunked(root, mat, name); for (const l of by.values()) C.add(mergeGeometries(l)); return C.out;
}
/* ---------- road ---------- */
export function roadLook(road, land, L, tile, low) {
  const T = land.t, len = T.length, n = low ? 1024 : 2048, m = 16, D = new Uint8Array(n * m * 4), o = [0, 0, 0], v = new THREE.Vector3(), w = [0, 0, 0, 0]; for (let i = 0; i < n; i++) { const s = (i + .5) / n * len, f = s / len; for (let j = 0; j < m; j++) { const d = ((j + .5) / m - .5) * 17; T.at(s, d, .05, v); L.at(v.x, v.y, v.z, 0, 1, 0, o); { const e = 1 + .5 * (1 - Math.abs(d) / 8.5); o[0] = o[0] * e + .10; o[1] = o[1] * e + .075; o[2] = o[2] * e * .8 + .06; } const k = (j * n + i) * 4; for (let c = 0; c < 3; c++) D[k + c] = enc(o[c]); weights(land, v.x, v.z, { d: 5, f }, w); D[k + 3] = inTun(f) ? 0 : clamp(w[1] * smoothstep(2.5, 8.5, Math.abs(d)) * 1.15) * 255; } }
  const t = new THREE.DataTexture(D, n, m, THREE.RGBAFormat); t.wrapS = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; const mt = road.userData.roadMaterial;
  mt.userData.extend = s => { Object.assign(s.uniforms, { tRL: { value: t }, tGd: { value: tile } }); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D tRL,tGd; vec4 mRL; ${LDEC}`).replace('#include <map_fragment>', `#include <map_fragment>
 { float ss=vMapUv.y*24., ff=fract(ss/${len.toFixed(2)}); vec2 q=vec2(vMapUv.x*17.,ss); mRL=texture2D(tRL,vec2(ff,vMapUv.x)); vec4 a=texture2D(tGd,q*.115); float tw=1.-smoothstep(.29,.31,ff)*(1.-smoothstep(.95,.965,ff)); diffuseColor.rgb*=mix(vec3(1.),vec3(.62,.54,.52)+vec3(.95,.84,.78)*a.r,tw*.8);
  float p=texture2D(tGd,q.yx*.21+.37).b, nn=texture2D(tGd,q*.02).a; diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.95,.30,.02),vec3(1.,.55,.06),fract(p*7.)),step(.05,p)*step(1.-mRL.a,nn+.4*a.g)); }`)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n reflectedLight.indirectDiffuse+=ldec(mRL.rgb)*diffuseColor.rgb*1.15; reflectedLight.indirectSpecular*=.45;`); };
  const k0 = mt.customProgramCacheKey; mt.customProgramCacheKey = () => 'muertos|' + k0(); return t;
}
/* ---------- lake ---------- */
export function lake(root, time, moon, lamps, tile, low) {
  const g = new THREE.PlaneGeometry(1100, 1100).rotateX(-Math.PI / 2).translate(-1010, WATER, -230), m = new THREE.Mesh(g, new THREE.ShaderMaterial({ fog: true, uniforms: { ...fogUniforms(), uTime: time, uM: { value: moon }, tG: { value: tile } }, vertexShader: `varying vec3 vP;
#include <fog_pars_vertex>
void main(){ vP=position; vec4 mvPosition=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`, fragmentShader: `varying vec3 vP; uniform float uTime; uniform vec3 uM; uniform sampler2D tG;
#include <common>
#include <fog_pars_fragment>
void main(){ vec3 V=vP-cameraPosition; float d=length(V); V/=d; vec2 a=texture2D(tG,vP.xz*.021+vec2(uTime*.012,uTime*.007)).ga-.5, b=texture2D(tG,vP.zx*.0063-vec2(uTime*.004,.0)).ga-.5; vec3 n=normalize(vec3((a.x*.9+b.x)*.22,1.,(a.y*.9+b.y)*.22)); vec3 r=reflect(V,n); r.y=abs(r.y); float F=.04+.96*pow(1.-max(-dot(V,n),0.),4.);
 vec3 sk=mix(vec3(.30,.13,.25),mix(vec3(.06,.055,.23),vec3(.012,.012,.07),smoothstep(.15,.7,r.y)),smoothstep(0.,.22,r.y)); float s=max(dot(r,uM),0.); sk+=vec3(1.,.86,.62)*(pow(s,240.)*5.+pow(s,24.)*.28); vec3 c=mix(vec3(.008,.035,.075),sk,F); gl_FragColor=vec4(c,1.);
#include <fog_fragment>
}` })); m.name = 'lake'; freeze(m); root.add(m);
  // long wavering reflections of every lamp on the shore, boats and island: flat strips laid on the water toward the camera
  const P = [], Q = [], K = [], I = []; for (const [x, y, z, c, w] of lamps) { const o = P.length / 3; for (const [i, j] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(x, y - WATER, z); Q.push(i, j, w, (x * 7.3 + z) % 6); K.push(...c); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); h.setAttribute('q', new THREE.Float32BufferAttribute(Q, 4)); h.setAttribute('c', new THREE.Float32BufferAttribute(K, 3)); h.setIndex(I);
  const st = new THREE.Mesh(h, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: time }, vertexShader: `attribute vec4 q; attribute vec3 c; varying vec2 u; varying vec3 vC; varying float vS,vD; void main(){ vec2 d=cameraPosition.xz-position.xz; float D=length(d); d/=D; float hc=max(cameraPosition.y-(${WATER.toFixed(1)}),.5), y=max(position.y,.3); float a=D*max(y-2.2,0.)/(max(y-2.2,0.)+hc), b=D*(y+3.5)/(y+3.5+hc); float t=mix(a,b,q.y); vec2 w=position.xz+d*t+vec2(-d.y,d.x)*q.x*q.z*(.6+.5*q.y); u=q.xy; vC=c; vS=t*.9+q.w; vD=D; gl_Position=projectionMatrix*viewMatrix*vec4(w.x,${(WATER + .06).toFixed(2)},w.y,1.); }`, fragmentShader: `varying vec2 u; varying vec3 vC; varying float vS,vD; uniform float uTime; void main(){ float w=sin(vS*2.1-uTime*2.4)*.28+sin(vS*.83+uTime*1.3)*.22; float x=abs(u.x+w); float g=smoothstep(1.,.1,x)*sin(3.1416*u.y)*(.55+.45*sin(vS*3.7-uTime*3.1)); gl_FragColor=vec4(vC*g*1.5,1.); }` })); st.frustumCulled = false; st.renderOrder = 2; st.name = 'glints'; freeze(st); root.add(st); return [m, st];
}
