// Foliage: one atlas material (alpha-to-coverage, wind, light through leaves) + geometry builders + chunked LOD scatter.
import * as THREE from 'three';
import { rng, clamp, lerp } from '../../lib/noise.js';
import { AMB } from './batch.js';
export const U = { t: { value: 0 } };
const C = 256; // atlas cell; 4 x 4 cells
const CELL = { white: [0, 0], bark: [1, 0], frond: [2, 0], banana: [3, 0], leaves: [0, 1], bloom: [1, 1], canopy: [2, 1], fern: [3, 1], grass: [0, 2], flowers: [1, 2], hibiscus: [2, 2], vine: [3, 2], dry: [0, 3], white2: [1, 3], oats: [2, 3], agave: [3, 3] };
/** instance code that shifts a mesh from its own atlas cell to another one (both steps must be >= 0) */
export const shift = (from, to) => (CELL[to][0] - CELL[from][0]) + 4 * (CELL[to][1] - CELL[from][1]);
export function makeAtlas(k = 2) {
  const S = C * k, N = 4 * S, mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; }, ca = mk(), g = ca.getContext('2d', { willReadFrequently: true }), R = rng(77), r = (a, b) => a + (b - a) * R();
  const base = {}; const cell = (n, bg, draw) => { const [x, y] = CELL[n]; base[y * 4 + x] = bg; g.save(); g.beginPath(); g.rect(x * S, y * S, S, S); g.clip(); g.translate(x * S, y * S); g.scale(S, S); draw(); g.restore(); };
  const leaf = (x, y, a, l, w, col, vein) => { g.save(); g.translate(x, y); g.rotate(a); const q = g.createLinearGradient(0, -w, 0, w); q.addColorStop(0, col[0]); q.addColorStop(.5, col[1]); q.addColorStop(1, col[2] ?? col[0]); g.fillStyle = q; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * .45, -w, l, 0); g.quadraticCurveTo(l * .45, w, 0, 0); g.fill(); if (vein) { g.strokeStyle = vein; g.lineWidth = .003; g.beginPath(); g.moveTo(0, 0); g.lineTo(l, 0); g.stroke(); } g.restore(); };
  const H = (h, s, l) => `hsl(${h},${s}%,${l}%)`;
  cell('white', [255, 255, 255], () => { g.fillStyle = '#fff'; g.fillRect(0, 0, 1, 1); });
  cell('white2', [255, 255, 255], () => { g.fillStyle = '#fff'; g.fillRect(0, 0, 1, 1); });
  cell('bark', [150, 130, 105], () => { g.fillStyle = '#a8957c'; g.fillRect(0, 0, 1, 1); for (let i = 0; i < 11; i++) { const y = i / 11; const q = g.createLinearGradient(0, y, 0, y + .09); q.addColorStop(0, 'rgba(60,45,32,.75)'); q.addColorStop(.25, 'rgba(120,100,78,.2)'); q.addColorStop(.8, 'rgba(225,208,182,.55)'); q.addColorStop(1, 'rgba(60,45,32,.7)'); g.fillStyle = q; g.fillRect(0, y, 1, .091); } for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${R() < .5 ? '50,38,28' : '230,215,190'},${r(.05, .28)})`; g.fillRect(R(), R(), r(.004, .012), r(.03, .14)); } });
  cell('frond', [70, 95, 25], () => { g.strokeStyle = '#a9a552'; g.lineWidth = .014; g.beginPath(); g.moveTo(.5, 1); g.lineTo(.5, .02); g.stroke(); for (let i = 0; i < 30; i++) { const t = i / 30, y = 1 - t * .97, l = .5 * Math.pow(Math.sin(Math.PI * clamp(t * .84 + .12)), .85) * r(.9, 1.02); for (const s of [-1, 1]) leaf(.5, y, s > 0 ? -.42 - t * .7 : Math.PI + .42 + t * .7, l, .0115, [H(r(74, 92), 58, r(22, 32)), H(r(68, 84), 62, r(36, 48))]); } });
  cell('banana', [90, 125, 35], () => { leaf(.5, 1, -Math.PI / 2, 1, .56, ['hsl(88,55%,26%)', 'hsl(74,60%,46%)'], '#cfd98a'); g.strokeStyle = 'rgba(30,55,8,.3)'; g.lineWidth = .006; for (let i = 0; i < 34; i++) { const y = 1 - i / 34; g.beginPath(); g.moveTo(.5, y); g.lineTo(0, y - .14); g.moveTo(.5, y); g.lineTo(1, y - .14); g.stroke(); } g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 9; i++) { const y = r(.15, .85), s = R() < .5 ? 0 : 1; g.beginPath(); g.moveTo(s, y - .15); g.lineTo(lerp(s, .5, .72), y); g.lineTo(s, y - .11); g.fill(); } g.globalCompositeOperation = 'source-over'; });
  const cluster = (n, lmin, lmax, wf, hue, sat, lig, rad = .4) => { for (let i = 0; i < n; i++) { const a = r(0, 6.28), d = Math.sqrt(R()) * rad, q = i / n; leaf(.5 + Math.cos(a) * d, .5 + Math.sin(a) * d, a + r(-.9, .9), r(lmin, lmax), r(lmin, lmax) * wf, [H(r(...hue), sat, lerp(lig[0], lig[1], q) - 5), H(r(...hue), sat, lerp(lig[0], lig[1], q) + 5)], 'rgba(220,235,150,.22)'); } };
  cell('leaves', [52, 82, 22], () => cluster(130, .1, .17, .42, [80, 104], 52, [12, 40], .37));
  cell('canopy', [44, 74, 20], () => cluster(420, .045, .085, .5, [76, 108], 50, [9, 38], .43));
  cell('bloom', [200, 40, 120], () => { cluster(120, .08, .14, .45, [84, 104], 48, [12, 34], .40); for (let i = 0; i < 135; i++) { const a = r(0, 6.28), d = Math.sqrt(R()) * .42, x = .5 + Math.cos(a) * d, y = .5 + Math.sin(a) * d, b = r(0, 6.28); for (let k = 0; k < 3; k++) leaf(x, y, b + k * 2.1, r(.03, .046), .03, [H(r(316, 334), 68, r(30, 44)), H(r(318, 340), 74, r(46, 62))]); } });
  cell('hibiscus', [60, 90, 25], () => { cluster(120, .1, .16, .5, [90, 112], 52, [12, 36], .37); for (let i = 0; i < 13; i++) { const x = r(.16, .84), y = r(.16, .84), b = r(0, 6), h = R() < .5 ? r(2, 12) : r(36, 48); for (let k = 0; k < 5; k++) leaf(x, y, b + k * 1.257, .07, .056, [H(h, 92, 46), H(h, 95, 60)]); g.fillStyle = '#ffe27a'; g.beginPath(); g.arc(x, y, .011, 0, 7); g.fill(); } });
  cell('fern', [60, 100, 25], () => { for (let i = 0; i < 11; i++) { const a = -Math.PI / 2 + (i - 5) * .27; g.save(); g.translate(.5, .97); g.rotate(a); for (let k = 0; k < 20; k++) { const t = k / 20, y = t * t * .15 * Math.sign(i - 5.01); for (const s of [-1, 1]) leaf(t * .8 + .04, y, s * 1.05, .13 * Math.sin(Math.PI * clamp(t * .8 + .18)), .013, [H(r(80, 100), 56, 26), H(r(74, 94), 60, 42)]); } g.restore(); } });
  const tuft = (n, hue, sat, lig) => { for (let i = 0; i < n; i++) { const x = r(.12, .88), l = r(.35, .93), b = (x - .5) * .9 + r(-.2, .2), w = r(.008, .017), q = g.createLinearGradient(0, 1, 0, 1 - l), h = r(...hue); q.addColorStop(0, H(h, sat, lig[0])); q.addColorStop(1, H(h - 10, sat, lig[1] + r(-6, 6))); g.fillStyle = q; g.beginPath(); g.moveTo(x - w, 1); g.quadraticCurveTo(x + b * .2, 1 - l * .7, x + b * .5, 1 - l); g.quadraticCurveTo(x + b * .22 + w, 1 - l * .6, x + w, 1); g.fill(); } };
  cell('grass', [95, 120, 38], () => tuft(90, [66, 92], 52, [16, 48]));
  cell('dry', [140, 130, 70], () => tuft(80, [50, 72], 40, [18, 46]));
  cell('oats', [165, 150, 90], () => { tuft(46, [58, 78], 38, [24, 52]); for (let i = 0; i < 20; i++) { const x = r(.14, .86), y = r(.04, .3), e = .5 + (x - .5) * .5; g.strokeStyle = '#b9a466'; g.lineWidth = .007; g.beginPath(); g.moveTo(e, 1); g.quadraticCurveTo(e, .5, x, y); g.stroke(); for (let k = 0; k < 9; k++) leaf(x + r(-.012, .012) + (x - .5) * k * -.012, y + k * .022, r(.3, 2.8), .05, .015, [H(40, 46, 52), H(44, 56, 70)]); } });
  cell('agave', [95, 125, 100], () => { leaf(.5, 1, -Math.PI / 2, 1, .30, ['hsl(150,20%,34%)', 'hsl(135,24%,56%)', 'hsl(150,20%,38%)']); g.strokeStyle = 'rgba(235,232,190,.9)'; g.lineWidth = .02; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(.5, 1); g.quadraticCurveTo(.5 + s * .148, .55, .5, .01); g.stroke(); } });
  cell('flowers', [95, 120, 38], () => { tuft(60, [72, 96], 50, [16, 42]); for (let i = 0; i < 26; i++) { const x = r(.1, .9), y = r(.08, .55), c = [[52, 95, 58], [0, 0, 96], [326, 85, 66], [18, 95, 58]][(R() * 4) | 0]; g.strokeStyle = '#6b8a35'; g.lineWidth = .006; g.beginPath(); g.moveTo(x, y); g.lineTo(.5 + (x - .5) * .7, 1); g.stroke(); for (let k = 0; k < 6; k++) leaf(x, y, k * 1.05, .042, .024, [H(c[0], c[1], c[2] - 8), H(...c)]); g.fillStyle = '#f7b51e'; g.beginPath(); g.arc(x, y, .012, 0, 7); g.fill(); } });
  cell('vine', [50, 85, 25], () => { for (let i = 0; i < 26; i++) { let x = r(.04, .96); const l = r(.35, .98); for (let y = 0; y < l; y += .035) { x += r(-.008, .008); leaf(x, y, r(.3, 2.8), r(.04, .075), .035, [H(r(84, 108), 52, r(14, 24)), H(r(80, 100), 56, r(26, 42))]); } } });
  const im = g.getImageData(0, 0, N, N), d = im.data; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4, a = d[o + 3]; if (a < 250) { const b = base[((y / S) | 0) * 4 + ((x / S) | 0)] ?? [128, 128, 128], q = a / 255; for (let k = 0; k < 3; k++) d[o + k] = d[o + k] * q + b[k] * (1 - q); } }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), N, N, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t; // row 0 of the canvas is v=0
}
/** matte, wind-blown, sun shining through the leaves. Instance colour also carries codes: r += 4*atlas shift, g += 4*dither (1..32 fading in, 33..64 fading out) */
export function foliageMaterial(atlas, S, { fade = 0 } = {}) {
  const m = new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true, alphaTest: .38, alphaToCoverage: true, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    s.uniforms.uT = U.t; s.uniforms.uS = { value: S }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float sway;uniform float uT;varying vec3 vNoFlip;varying vec3 vWN;varying float vDz;').replace('#include <color_vertex>', `vColor=vec4(color,1.); vDz=0.;
#ifdef USE_INSTANCING_COLOR
 { float a=floor(instanceColor.r*.25),b=floor(instanceColor.g*.25); vColor.rgb*=instanceColor.rgb-vec3(a,b,0.)*4.; float cx=mod(a,4.); vMapUv+=vec2(cx,(a-cx)*.25)*.25; vDz=b>32.?-(b-32.)/32.:b/32.; }
#endif`).replace('#include <project_vertex>', `
 #ifdef USE_INSTANCING
 vec3 io=instanceMatrix[3].xyz; vec4 wq=instanceMatrix*vec4(transformed,1.);
 ${fade ? `float fk=1.-smoothstep(${(fade * .72).toFixed(1)},${fade.toFixed(1)},distance(io.xz,cameraPosition.xz)); wq.xyz=mix(io,wq.xyz,fk);` : ''}
 #else
 vec3 io=vec3(0.); vec4 wq=vec4(transformed,1.);
 #endif
 float g1=sin(uT*1.1+io.x*.045+io.z*.06),g2=sin(uT*2.7+io.x*.3+wq.x*.6),g3=sin(uT*5.3+wq.z*1.7+wq.x*1.3+wq.y);
 wq.xyz+=sway*(vec3(.62,0.,.4)*(g1*.55+.35)+vec3(.2,.32,.2)*g2*.55+vec3(.07,.12,.07)*g3);
 vec4 mvPosition=viewMatrix*wq; gl_Position=projectionMatrix*mvPosition; vNoFlip=transformedNormal; vWN=(vec4(transformedNormal,0.)*viewMatrix).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vNoFlip;varying vec3 vWN;varying float vDz;uniform vec3 uS;${AMB}`).replace('#include <map_fragment>', `
 if(vDz!=0.){ float dn=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); if(vDz>0.?dn>vDz:dn<-vDz)discard; }
 vec4 tx=texture2D(map,vMapUv); vec2 dq=fwidth(vMapUv)*${(4 * C * 2).toFixed(1)}; tx.a*=1.+clamp(log2(max(dq.x,dq.y)),0.,5.)*.19; diffuseColor*=tx;`)
      .replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNoFlip); vec3 nonPerturbedNormal=normal;')
      .replace('#include <lights_fragment_maps>', 'irradiance+=coastAmb(normalize(vWN),uS)*.92;').replace('#include <envmap_fragment>', '')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS>0
 { vec3 Ls=directionalLights[0].direction; float th=pow(saturate(dot(-geometryViewDir,Ls)*.5+.5),6.),bk=saturate(-dot(geometryNormal,Ls)*.6+.4); vec3 gl=pow(diffuseColor.rgb,vec3(.80))*vec3(.92,1.,.34); // light through a leaf comes out more saturated, not whiter
  reflectedLight.directDiffuse+=gl*directLight.color*(th*.050+bk*.030); }
#endif`);
  }; m.customProgramCacheKey = () => 'fol2' + fade; return m;
}
/** tiny mesh builder: position, normal, uv in an atlas cell, colour, sway */
export class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.w = []; this.i = []; }
  v(x, y, z, nx, ny, nz, cell, a, b, col, sway) { const [cx, cy] = CELL[cell]; this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push((cx + .012 + a * .976) / 4, (cy + .012 + b * .976) / 4); this.c.push(...col); this.w.push(sway); return this.p.length / 3 - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  build() { const g = new THREE.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); f('position', this.p, 3); f('normal', this.n, 3); f('uv', this.u, 2); f('color', this.c, 3); f('sway', this.w, 1); g.setIndex(this.i); return g; }
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export function palm(seed, { H = 10, lean = 2.4, fronds = 18, hi = true, L = 4.3, nuts = true, leaves = 19, segs = 3, flat = false, nut = 1 } = {}) {
  const g = new Geo(), R = rng(seed), r = (a, b) => a + (b - a) * R(), top = V(lean, H, r(-.4, .4)), P = t => V(lean * t * t * (1.5 - .5 * t) - .35 * Math.sin(t * 3.1), H * t, top.z * t * t);
  const ns = hi ? 9 : flat ? 2 : 4, nr = hi ? 8 : flat ? 3 : 4; let pr = null; for (let j = 0; j <= ns; j++) { const t = j / ns, p = P(t), rad = lerp(.2, .115, t) + .17 * Math.exp(-t * 16) + (t > .97 ? .05 : 0), row = []; for (let k = 0; k <= nr; k++) { const a = k / nr * 6.283, c = Math.cos(a), s = Math.sin(a), q = lerp(.72, 1.05, Math.min(1, t * 3)) * (t > .93 ? .72 : 1); row.push(g.v(p.x + c * rad, p.y - (j ? 0 : .5), p.z + s * rad, c, .1, s, 'bark', k / nr, (t * H / 2.2) % 1 * 0 + ((j % 2) ? 1 : 0), [q, q * .97, q * .92], t * t * .32)); } if (pr) for (let k = 0; k < nr; k++) g.quad(pr[k], row[k], row[k + 1], pr[k + 1]); pr = row; }
  const c0 = P(1), nf = hi ? fronds : Math.round(fronds * .78);
  for (let f = 0; f < nf; f++) {
    const age = (f + .5) / nf, az = f * 2.39996 + r(-.2, .2), el = lerp(1.32, -.62, Math.pow(age, .85)) + r(-.1, .1), len = L * r(.88, 1.08) * (age < .12 ? .75 : 1), dead = age > .93 && R() < .7; const D = V(Math.cos(az), 0, Math.sin(az)), Sd = V(-D.z, 0, D.x), nseg = hi ? 8 : segs, rp = []; let p = c0.clone(), e = el; const droop = r(1.05, 1.55) * (.8 + .5 * age);
    for (let k = 0; k <= nseg; k++) { rp.push({ p: p.clone(), t: V(D.x * Math.cos(e), Math.sin(e), D.z * Math.cos(e)) }); p = p.clone().addScaledVector(rp[k].t, len / nseg); e = Math.max(e - droop / nseg * (.5 + k / nseg), -1.45); }
    const tw = r(-.35, .35), at = t => { const q = Math.min(t * nseg, nseg - .001), k = q | 0, m = q - k; return [rp[k].p.clone().lerp(rp[k + 1].p, m), rp[k].t.clone().lerp(rp[k + 1].t, m).normalize()]; };
    const hue = r(0, 1), base = dead ? [.62, .46, .26] : [lerp(.055, .125, hue) + (1 - age) * .03, lerp(.16, .235, hue) + (1 - age) * .05, lerp(.020, .036, hue)], shade = lerp(1.12, .66, age);
    if (hi) {
      let q0 = null; for (let k = 0; k <= nseg; k++) { const { p, t } = rp[k], w = lerp(.055, .012, k / nseg), c = [.34 * shade, .34 * shade, .10 * shade], sw = .32 + (k / nseg) ** 1.5 * .9, a = g.v(p.x + Sd.x * w, p.y, p.z + Sd.z * w, 0, 1, 0, 'white', .5, .5, c, sw), b = g.v(p.x - Sd.x * w, p.y, p.z - Sd.z * w, 0, 1, 0, 'white', .5, .5, c, sw); if (q0) g.quad(q0[0], a, b, q0[1]); q0 = [a, b]; }
      const nl = leaves; for (let j = 0; j < nl; j++) { const t = .13 + .86 * j / (nl - 1), [b, T] = at(t), up = V().crossVectors(Sd, T).normalize(); if (up.y < 0) up.negate(); const ll = len * .235 * Math.pow(Math.sin(Math.PI * clamp(t * .80 + .13)), .7) * r(.86, 1.1); for (const s of [-1, 1]) {
          const fw = lerp(.45, 1.5, t * t), d = Sd.clone().multiplyScalar(s).addScaledVector(T, fw).addScaledVector(up, .30 + s * tw * .4).normalize(), m = b.clone().addScaledVector(d, ll * .5), tip = b.clone().addScaledVector(d, ll).add(V(0, -ll * (.34 + .25 * age), 0)); m.y -= ll * .035; const wd = T.clone().multiplyScalar((len * .015 + .012) * 19 / leaves), n = up.clone().addScaledVector(Sd, s * -.25).add(V(0, .35, 0)).normalize(), v = shade * r(.8, 1.16), sw = .34 + Math.pow(t, 1.5) * .9, c = base.map(q => q * v), c2 = base.map((q, i) => q * v * [1.25, 1.12, .9][i]);
          const a0 = g.v(b.x, b.y, b.z, n.x, n.y, n.z, 'white', .5, .5, c.map(q => q * .7), sw), a1 = g.v(m.x + wd.x, m.y + wd.y, m.z + wd.z, n.x, n.y, n.z, 'white', .5, .5, c, sw + .06), a2 = g.v(m.x - wd.x, m.y - wd.y, m.z - wd.z, n.x, n.y, n.z, 'white', .5, .5, c, sw + .06), a3 = g.v(tip.x, tip.y, tip.z, n.x, n.y * .8, n.z, 'white', .5, .5, c2, sw + .16); g.tri(a0, a1, a2); g.tri(a2, a1, a3); } }
    } else {
      let q0 = null; for (let k = 0; k <= nseg; k++) { const t = k / nseg, { p, t: T } = rp[k], up = V().crossVectors(Sd, T).normalize(); if (up.y < 0) up.negate(); const w = len * (segs < 3 ? .165 : .185), sw = .3 + t * .9, c = dead ? [1.8, .9, 1.2] : [lerp(.62, .92, hue) * shade, .86 * shade, 1.3 * shade], dy = -.06; const row = (flat ? [-1, 1] : [-1, 0, 1]).map(s => g.v(p.x + Sd.x * w * s, p.y + (s ? -.22 * w : 0), p.z + Sd.z * w * s, up.x + Sd.x * s * .3, up.y + .3, up.z + Sd.z * s * .3, 'frond', s * .5 + .5, 1 - t, c, sw)); if (q0) for (let j = 0; j < row.length - 1; j++) g.quad(q0[j], row[j], row[j + 1], q0[j + 1]); q0 = row; }
    }
  }
  if (nuts && hi) for (let k = 0; k < 6; k++) { const a = k * 1.05 + R(), c = c0.clone().add(V(Math.cos(a) * .27, -.32 - .16 * (k % 2), Math.sin(a) * .27)), s = new THREE.IcosahedronGeometry(nut ? .155 : .165, nut), q = s.attributes.position, col = k % 3 ? [.30, .33, .07] : [.40, .24, .09]; for (let i = 0; i < q.count; i += 3) g.tri(...[0, 1, 2].map(o => g.v(q.getX(i + o) + c.x, q.getY(i + o) * 1.15 + c.y, q.getZ(i + o) + c.z, q.getX(i + o) / .155, q.getY(i + o) / .155, q.getZ(i + o) / .155, 'white', .5, .5, col, .32))); s.dispose(); }
  return g.build();
}
/** leafy volume made of cards with outward normals */
function clump(g, R, c, rad, n, cell, size, col, sway, flat = .75) {
  const r = (a, b) => a + (b - a) * R(); for (let i = 0; i < n; i++) { const y = 1 - (i + .5) / n * 1.55, q = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996 + r(-.4, .4), d = V(Math.cos(a) * q, y, Math.sin(a) * q), p = d.clone().multiply(V(rad, rad * flat, rad)).multiplyScalar(r(.62, .9)).add(c), s = size * r(.8, 1.2);
    const f = d.clone().add(V(r(-.6, .6), r(-.2, .7), r(-.6, .6))).normalize(), t = V().crossVectors(V(0, 1, .01), f).normalize().applyAxisAngle(f, r(-.7, .7)), b = V().crossVectors(f, t), sh = lerp(.5, 1.12, clamp(y * .5 + .55)) * r(.85, 1.12);
    const v = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, z]) => { const w = p.clone().addScaledVector(t, x * s * .5).addScaledVector(b, z * s * .5), n = w.clone().sub(c).normalize().add(V(0, .35, 0)).normalize(), k = sh * (z > 0 ? 1.06 : .86); return g.v(w.x, w.y, w.z, n.x, n.y, n.z, cell, x * .5 + .5, .5 - z * .5, col.map(q => q * k), sway); }); g.quad(...v); }
}
export function bush(seed, { cell = 'leaves', w = 1.1, n = 15, col = [1, 1, 1], lobes = 3 } = {}) { const g = new Geo(), R = rng(seed); for (let i = 0; i < lobes; i++) { const a = i * 2.2 + R(), d = i ? w * .62 : 0; clump(g, R, V(Math.cos(a) * d, w * (i ? .32 : .5), Math.sin(a) * d), w * (i ? .62 : .8), Math.round(n * (i ? .7 : 1)), cell, w * .95, col, .1); } return g.build(); }
export function tree(seed, { H = 8, w = 3.6, hi = true } = {}) {
  const g = new Geo(), R = rng(seed), r = (a, b) => a + (b - a) * R(), n = hi ? 7 : 3, arm = (a, b, r0, r1) => { const d = b.clone().sub(a).normalize(), t = V().crossVectors(d, V(.3, .1, 1)).normalize(), u = V().crossVectors(d, t), k = 5, A = [], B = []; for (let i = 0; i <= k; i++) { const q = i / k * 6.283, o = t.clone().multiplyScalar(Math.cos(q)).addScaledVector(u, Math.sin(q)); A.push(g.v(a.x + o.x * r0, a.y + o.y * r0, a.z + o.z * r0, o.x, o.y, o.z, 'bark', i / k, 0, [.62, .55, .48], 0)); B.push(g.v(b.x + o.x * r1, b.y + o.y * r1, b.z + o.z * r1, o.x, o.y, o.z, 'bark', i / k, 1, [.5, .44, .38], .05)); } for (let i = 0; i < k; i++) g.quad(A[i], B[i], B[i + 1], A[i + 1]); };
  const f = V(r(-.3, .3), H * .42, r(-.3, .3)); arm(V(0, -.5, 0), f, .26, .19); for (let i = 0; i < n; i++) { const a = i * 2.39996, d = i ? w * r(.5, .75) : 0, c = V(Math.cos(a) * d, H * (i ? r(.62, .82) : .9), Math.sin(a) * d); if (hi && i < 5) arm(f, c, .13, .05); clump(g, R, c, w * (i ? .5 : .62), hi ? 13 : 9, 'canopy', w * (hi ? .8 : 1.15), [1, 1, 1], .16, .68); } return g.build();
}
/** the far tree: a few big cards and a trunk */
export function blob(seed, { w = 4, H = 4.5, n = 9, trunk = false } = {}) { const g = new Geo(), R = rng(seed); if (trunk) for (const a of [0, 1.57]) { const c = Math.cos(a) * .2, s = Math.sin(a) * .2; g.quad(...[[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([x, y]) => g.v(c * x, y * H * .6 - .5 * (1 - y), s * x, 0, .3, 1, 'bark', x * .5 + .5, y, [.5, .45, .38], 0))); } clump(g, R, V(0, H * .55, 0), w * .72, n, 'canopy', w * 1.25, [.95, .95, .95], .1, .85); return g.build(); }
export function tuft(seed, cell, { w = .9, h = .7, n = 3 } = {}) { const g = new Geo(), R = rng(seed); for (let i = 0; i < n; i++) { const a = i / n * 3.14159 + R() * .4, c = Math.cos(a), s = Math.sin(a), ox = (R() - .5) * .3, oz = (R() - .5) * .3, lx = -s * .16, lz = c * .16; g.quad(...[[-1, 0], [-1, 1], [1, 1], [1, 0]].map(([x, y]) => g.v(ox + c * x * w / 2 + lx * y, y * h - .06, oz + s * x * w / 2 + lz * y, lx * .8, 1, lz * .8, cell, x * .5 + .5, 1 - y, y ? [1.08, 1.08, 1.05] : [.55, .58, .5], y * .13))); } return g.build(); }
export function bananaPlant(seed, { n = 9, L = 2.6, cell = 'banana', segs = 5 } = {}) { const g = new Geo(), R = rng(seed), r = (a, b) => a + (b - a) * R(); for (let f = 0; f < n; f++) { const az = f * 2.4 + r(-.2, .2), D = V(Math.cos(az), 0, Math.sin(az)), Sd = V(-D.z, 0, D.x); let e = lerp(1.4, .55, f / n), p = V(0, .1, 0), q0 = null; const l = L * r(.8, 1.15), w = l * .15, sh = lerp(1.15, .75, f / n) * r(.9, 1.1); p.addScaledVector(V(D.x * .2, 1, D.z * .2), l * .35); for (let k = 0; k <= segs; k++) { const t = k / segs, up = V(-D.x * Math.sin(e), Math.cos(e), -D.z * Math.sin(e)), row = [-1, 0, 1].map(s => g.v(p.x + Sd.x * w * s, p.y + (s ? w * .35 : 0), p.z + Sd.z * w * s, up.x - Sd.x * s * .4, up.y + .3, up.z - Sd.z * s * .4, cell, s * .5 + .5, 1 - t, [sh, sh, sh], .1 + t * .45)); if (q0) for (let j = 0; j < 2; j++) g.quad(q0[j], row[j], row[j + 1], q0[j + 1]); q0 = row; p.addScaledVector(V(D.x * Math.cos(e), Math.sin(e), D.z * Math.cos(e)), l / segs); e -= (.36 + .1 * t) * 5 / segs; } } return g.build(); }
