import * as THREE from 'three';
import { tileFbm, tileNoise, smoothstep, clamp, rng } from './noise.js';
import { dataTex, normalTex, canvasTex } from './tex.js';
let cache = {};
/** Asphalt + markings, ramps, boost pads. opts from level.road */
export function buildRoad(track, o = {}, quality = 'high') {
  o = { asphalt: 0x55565a, line: 0xf2efe6, edge: 0xf2efe6, lanes: 3, wet: 0, rough: 1, dust: 0, dustColor: 0xb98a5a, curb: null, glow: 0x35d6ff, ...o };
  const g = new THREE.Group(); g.name = 'road'; const W = track.width;
  const aggr = cache.aggr ??= normalTex(256, (u, v) => tileFbm(u, v, 32, 3, 3) * .7 + tileNoise(u, v, 90, 9) * .3, 3.2);
  const TILE = 24; // metres per texture tile along the road
  const line = new THREE.Color(o.line).convertLinearToSRGB(), edge = new THREE.Color(o.edge).convertLinearToSRGB(), asp = new THREE.Color(o.asphalt).convertLinearToSRGB(), dc = new THREE.Color(o.dustColor).convertLinearToSRGB();
  const w = quality === 'low' ? 512 : 1024, h = w, rough = new Float32Array(w * h), key = JSON.stringify([o, W, w]), kept = (cache.road ??= new Map()).get(key); // same road again: reuse
  const map = kept?.map ?? dataTex(w, h, (u, v, x, y) => {
    const d = (u - .5) * W, n = tileFbm(u, v, 8, 6, 1), fine = tileNoise(u, v, 250, 4), blot = tileFbm(u, v, 3, 4, 7);
    let c = [asp.r, asp.g, asp.b].map(q => q * (.72 + n * .38 + fine * .07)), r = .86 - n * .12;
    const lw = W / o.lanes, lp = ((d + W / 2) % lw) / lw, wear = Math.max(0, 1 - Math.abs(Math.abs(lp - .5) - .24) * 9) * (.55 + blot * .5); // tyre tracks
    c = c.map(q => q * (1 - wear * .2)); r -= wear * .16;
    const patch = smoothstep(.56, .6, tileFbm(u, v, 3, 3, 11)); c = c.map(q => q * (1 - patch * .1)); r -= patch * .06; // faint repair patches
    const scuff = tileNoise(u, v, 60, 2) * .5 + n * .5; let k = 0, col = line;
    if (Math.abs(Math.abs(d) - (W / 2 - .7)) < .11) { k = 1; col = edge; }
    for (let i = 1; i < o.lanes; i++) if (Math.abs(d - (-W / 2 + lw * i)) < .08 && ((v * TILE) % 12) < 4.5) k = 1;
    if (k) { k *= smoothstep(.18, .5, scuff); c = [col.r, col.g, col.b].map((q, i) => c[i] + (q * .92 - c[i]) * k); r = r + (.55 - r) * k; }
    if (o.dust) { const e = smoothstep(W * .2, W * .5, Math.abs(d)), q = clamp(o.dust * (e * 1.3 + (blot - .45) * 1.6) * (.6 + n)); c = c.map((z, i) => z + ([dc.r, dc.g, dc.b][i] * (.8 + n * .3) - z) * q); r = r + (.97 - r) * q; }
    rough[y * w + x] = r; return c;
  }, { srgb: true, aniso: 16 });
  const rm = kept?.rm ?? dataTex(w, h, (u, v, x, y) => { const pud = smoothstep(.5, .62, tileFbm(u, v, 3, 5, 21)), r = rough[y * w + x] * o.rough; const wr = r * (1 - o.wet * .55); return [1, clamp(o.wet ? wr + (.035 - wr) * pud * o.wet : r), 0]; }, { aniso: 16 });
  cache.road.set(key, { map, rm });
  const m = new THREE.MeshStandardMaterial({ map, roughnessMap: rm, roughness: 1, metalness: 0, normalMap: aggr, normalScale: new THREE.Vector2(.3, .3).multiplyScalar(1 - o.wet * .55), envMapIntensity: 1 });
  m.onBeforeCompile = s => { // finer tiling for the aggregate + big-scale variation to hide the repeat
    s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\n vNormalMapUv = uv*vec2(${(W / 1.1).toFixed(2)},${(TILE / 1.1).toFixed(2)});`);
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n diffuseColor.rgb*=.86+.28*texture2D(map,vMapUv*vec2(.13,.071)).g/.25*.25+.1*sin(vMapUv.y*.61);`);
    m.userData.extend?.(s);
  };
  m.customProgramCacheKey = () => `road|${W}|${m.userData.extend?.toString() ?? ''}`; // levels extend this shader: never share programs between them
  const road = track.sweepChunks([-W / 2, -W / 4, 0, W / 4, W / 2].map(d => [d, .02, (d + W / 2) / W]), m, { vScale: TILE, step: 3 }); g.add(road); g.userData.roadMaterial = m;
  g.userData.roadMeshes = road.children;
  if (o.curb) { // striped kerbs on the inside of bends
    const ct = canvasTex(64, 128, (c, w, h) => { c.fillStyle = o.curb[0]; c.fillRect(0, 0, w, h / 2); c.fillStyle = o.curb[1]; c.fillRect(0, h / 2, w, h / 2); }, { repeat: true }), cm = new THREE.MeshStandardMaterial({ map: ct, roughness: .6 });
    for (const side of [-1, 1]) for (let i = 0; i < track.n;) { if (track.K[i] * side > .006) { let j = i; while (j < track.n && track.K[j] * side > .004) j++; if (j - i > 12) { const a = W / 2 * side, b = (W / 2 + .9) * side, pr = side > 0 ? [[a, .03], [a + .15, .1], [b, .12], [b + .05, -.3]] : [[b - .05, -.3], [b, .12], [a - .15, .1], [a, .03]]; g.add(track.sweepChunks(pr, cm, { s0: i * track.step, s1: j * track.step, vScale: 3, step: 2 })); } i = j; } else i++; }
  }
  return g;
}
/** ramps: [{s, d, width, len, height}] wedge starting at s, lip at s+len */
export function buildRamps(track, ramps, { glow = 0x35d6ff, body = 0x23262b } = {}) {
  const g = new THREE.Group(); g.name = 'ramps'; const gc = new THREE.Color(glow);
  const chev = canvasTex(256, 512, (c, w, h) => { c.fillStyle = '#15171b'; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 26; c.lineJoin = 'miter'; for (let i = 0; i < 4; i++) { const y = h - 40 - i * 128; c.globalAlpha = 1; c.beginPath(); c.moveTo(38, y); c.lineTo(w / 2, y - 66); c.lineTo(w - 38, y); c.stroke(); } c.fillStyle = '#fff'; c.fillRect(0, 0, 10, h); c.fillRect(w - 10, 0, 10, h); });
  const top = new THREE.MeshStandardMaterial({ color: 0x2c2f35, map: chev, emissiveMap: chev, emissive: gc, emissiveIntensity: 2.4, roughness: .38, metalness: .6 });
  const side = new THREE.MeshStandardMaterial({ color: body, roughness: .45, metalness: .7 });
  for (const r of ramps) {
    const n = 14, hw = r.width / 2, pt = (t, d, h) => track.at(r.s + r.len * t, r.d + d, h), H = t => rampProfile(t) * r.height + .03, tp = [], tu = [], ti = [], sp = [], si = [];
    for (let i = 0; i <= n; i++) { const t = i / n, a = pt(t, -hw, H(t)), b = pt(t, hw, H(t)); tp.push(...a, ...b); tu.push(0, t, 1, t); if (i < n) { const q = i * 2; ti.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
      const a0 = pt(t, -hw, -.2), b0 = pt(t, hw, -.2); sp.push(...a, ...a0, ...b, ...b0); if (i < n) { const q = i * 4; si.push(q, q + 4, q + 1, q + 1, q + 4, q + 5, q + 2, q + 3, q + 6, q + 3, q + 7, q + 6); } }
    const e = n * 4; si.push(e, e + 2, e + 1, e + 1, e + 2, e + 3);
    const mk = (p, i, u, m) => { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); if (u) b.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); b.setIndex(i); const x = u ? b : b.toNonIndexed(); x.computeVertexNormals(); const q = new THREE.Mesh(x, m); q.castShadow = q.receiveShadow = true; g.add(q); };
    mk(tp, ti, tu, top); side.side = THREE.DoubleSide; mk(sp, si, null, side);
  }
  g.userData.tick = t => { top.emissiveIntensity = 1.8 + Math.sin(t * 6) * .9; }; return g;
}
export const rampProfile = t => t * t * (1.6 - .6 * t); // smooth entry, steep lip
/** glowing strips that give a free speed kick. pads: [{s,d,width?,len?}] */
export function buildPads(track, pads, { color = 0xffa31a } = {}) {
  const g = new THREE.Group(); g.name = 'pads'; const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, c: { value: new THREE.Color(color) } }, vertexShader: `varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `varying vec2 u;uniform float t;uniform vec3 c;void main(){float y=u.y*3.-t*2.5+abs(u.x-.5)*1.4;float a=smoothstep(.45,.5,fract(y))*smoothstep(1.,.92,fract(y));float e=smoothstep(.5,.44,abs(u.x-.5));float b=smoothstep(.44,.47,abs(u.x-.5))*e;gl_FragColor=vec4(c*(a*2.6*e+b*2.+.12*e),1.);}` });
  for (const p of pads) { const w = p.width ?? 4, l = p.len ?? 14; g.add(new THREE.Mesh(track.sweep([[p.d - w / 2, .06, 0], [p.d + w / 2, .06, 1]], { s0: p.s, s1: p.s + l, step: 2, vScale: l }), m)); }
  g.userData.tick = t => { m.uniforms.t.value = t; }; return g;
}
