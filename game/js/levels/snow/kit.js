// Geometry kit. Static props are collected per 200 m of road and welded, so a stretch of world is one draw call. Belt draws many copies of one thing,
// only those near the player, always in one draw call.
import * as THREE from 'three'; import { enc } from './lit.js';
export const pick = (R, a) => a[R() * a.length | 0], SEG = 200;
export const C = { gold: [1, .58, .20], candle: [1, .46, .12], red: [1, .07, .05], green: [.08, .85, .25], blue: [.12, .42, 1], pink: [1, .13, .5], cyan: [.10, .85, 1], white: [1, .9, .75], violet: [.5, .2, 1], orange: [1, .3, .04] };
export const freeze = m => { m.updateMatrix(); m.matrixAutoUpdate = false; return m; };
export class Kit {
  constructor(track, lamps, cells) { this.track = track; this.L = lamps; this.cells = cells; this.ch = new Map(); this.glows = []; this.sn = 1; }
  /** stand on the road's frame: s along, d right, turned so local +z faces the road (or `yaw` extra); y = ground height if given */
  face(s, d, y = null, turn = 0) { const f = this.track.frame(s), p = this.track.at(s, d); return this.at(p.x, y ?? p.y, p.z, Math.atan2(f.tan.x, f.tan.z) + (d > 0 ? 1 : -1) * Math.PI / 2 + turn, s); }
  /** local +z looks along travel, local -x is the driver's right */
  along(s, d = 0, y = null, turn = 0) { const f = this.track.frame(s), p = this.track.at(s, d); return this.at(p.x, y ?? p.y, p.z, Math.atan2(f.tan.x, f.tan.z) + turn, s); }
  at(x, y, z, yaw, s, sc = 1) { this.M = { x, y, z, c: Math.cos(yaw) * sc, s: Math.sin(yaw) * sc, yaw, sc }; const n = Math.max(1, Math.round(this.track.length / SEG)), k = Math.floor(this.track.wrap(s) / this.track.length * n); this.C = this.ch.get(k) ?? this.ch.set(k, { p: [], n: [], u: [], c: [], l: [], i: [] }).get(k); return this; }
  w(x, y, z) { const M = this.M; return [M.x + x * M.c + z * M.s, M.y + y * M.sc, M.z - x * M.s + z * M.c]; }
  v(x, y, z, nx, ny, nz, u, v, m) { const c = this.C, M = this.M, e = m.r, k = M.sc; c.p.push(M.x + x * M.c + z * M.s, M.y + y * k, M.z - x * M.s + z * M.c); c.n.push((nx * M.c + nz * M.s) / k, ny, (-nx * M.s + nz * M.c) / k); c.u.push(e[0] + (e[2] - e[0]) * u, e[1] + (e[3] - e[1]) * v); c.c.push(m.c[0], m.c[1], m.c[2], m.g); c.l.push(m.sn ?? this.sn); return c.p.length / 3 - 1; }
  m(cell, c = [1, 1, 1], g = 1, sn) { return { r: this.cells[cell], c, g, sn }; }
  glow(c, g = 1.5) { return { r: this.cells.glow, c, g, sn: 0 }; } flat(c, sn) { return { r: this.cells.flat, c, g: 0, sn }; }
  quad(a, b, c, d, m, uv = [0, 0, 1, 1], N = null) { // bl br tr tl, counter-clockwise from outside
    if (!N) { const e = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], f = [d[0] - b[0], d[1] - b[1], d[2] - b[2]]; N = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...N) || 1; N = N.map(x => x / l); }
    const o = this.v(...a, ...N, uv[0], uv[1], m); this.v(...b, ...N, uv[2], uv[1], m); this.v(...c, ...N, uv[2], uv[3], m); this.v(...d, ...N, uv[0], uv[3], m); this.C.i.push(o, o + 1, o + 2, o, o + 2, o + 3); return this;
  }
  tri(a, b, c, m, N) { return this.quad(a, b, c, c, m, [0, 0, 1, 1], N); }
  wall(x, y, z, w, h, m, uv) { return this.quad([x, y, z], [x + w, y, z], [x + w, y + h, z], [x, y + h, z], m, uv, [0, 0, 1]); }
  /** x,z centre, y bottom; S metres per picture */
  box(x, y, z, w, h, d, m, { S = 3, faces = 'fblrt', top = null } = {}) {
    const X = w / 2, Z = d / 2, uw = Math.min(1, w / S), ud = Math.min(1, d / S), uh = Math.min(1, h / S), a = x - X, b = x + X, e = z - Z, f = z + Z, t = y + h;
    for (const q of faces) q === 'f' ? this.quad([a, y, f], [b, y, f], [b, t, f], [a, t, f], m, [0, 0, uw, uh], [0, 0, 1]) : q === 'b' ? this.quad([b, y, e], [a, y, e], [a, t, e], [b, t, e], m, [0, 0, uw, uh], [0, 0, -1]) : q === 'r' ? this.quad([b, y, f], [b, y, e], [b, t, e], [b, t, f], m, [0, 0, ud, uh], [1, 0, 0]) : q === 'l' ? this.quad([a, y, e], [a, y, f], [a, t, f], [a, t, e], m, [0, 0, ud, uh], [-1, 0, 0]) : q === 't' ? this.quad([a, t, f], [b, t, f], [b, t, e], [a, t, e], top ?? m, [0, 0, uw, ud], [0, 1, 0]) : this.quad([a, y, e], [b, y, e], [b, y, f], [a, y, f], m, [0, 0, uw, ud], [0, -1, 0]); return this;
  }
  /** tiled wall: repeats the picture every S metres instead of stretching it */
  sheet(x, y, z, w, h, m, S = 3, dir = 'f') { const nx = Math.max(1, Math.round(w / S)), ny = Math.max(1, Math.round(h / S)); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = i / nx * w, b = (i + 1) / nx * w, p = y + j / ny * h, q = y + (j + 1) / ny * h; dir === 'f' ? this.wall(x + a, p, z, b - a, q - p, m) : dir === 'r' ? this.quad([x, p, z - a], [x, p, z - b], [x, q, z - b], [x, q, z - a], m, undefined, [1, 0, 0]) : dir === 'l' ? this.quad([x, p, z + a], [x, p, z + b], [x, q, z + b], [x, q, z + a], m, undefined, [-1, 0, 0]) : this.quad([x - a, p, z], [x - b, p, z], [x - b, q, z], [x - a, q, z], m, undefined, [0, 0, -1]); } return this; }
  /** turned shape about (cx,cz): prof [[r,y],...] bottom to top */
  lathe(cx, cz, n, prof, m, { sq = 1, rep = 1 } = {}) { const K = prof.length, I = this.C.i, T = prof[K - 1][1] - prof[0][1] || 1; let o = -1; for (let j = 0; j < K; j++) { const a = prof[Math.max(0, j - 1)], b = prof[Math.min(K - 1, j + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1; for (let k = 0; k <= n; k++) { const t = k / n * 6.2832, c = Math.cos(t), s = Math.sin(t), q = this.v(cx + c * prof[j][0], prof[j][1], cz + s * prof[j][0] * sq, c * dy / l, -dr / l, s * dy / l, (k * rep / n) % 1.0001, (prof[j][1] - prof[0][1]) / T, m); if (o < 0) o = q; if (j && k < n) { const e = o + (j - 1) * (n + 1) + k, f = e + n + 1; I.push(e, f + 1, e + 1, e, f, f + 1); } } } return this; }
  ball(x, y, z, r, m, n = 8, k = 5, sy = 1) { const p = []; for (let j = 0; j <= k; j++) { const a = -Math.PI / 2 + Math.PI * j / k; p.push([Math.max(.002, Math.cos(a) * r), y + Math.sin(a) * r * sy]); } return this.lathe(x, z, n, p, m); }
  bar(p, q, r, m, n = 4, r1 = r) { const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d) || 1, t = d.map(x => x / L), up = Math.abs(t[1]) > .95 ? [1, 0, 0] : [0, 1, 0]; let a = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]]; const la = Math.hypot(...a); a = a.map(x => x / la); const b = [t[1] * a[2] - t[2] * a[1], t[2] * a[0] - t[0] * a[2], t[0] * a[1] - t[1] * a[0]]; let o = -1;
    for (let k = 0; k <= n; k++) { const g = (k + .5) / n * 6.2832, c = Math.cos(g), s = Math.sin(g), N = [0, 1, 2].map(i => a[i] * c + b[i] * s), i0 = this.v(p[0] + N[0] * r, p[1] + N[1] * r, p[2] + N[2] * r, ...N, k / n, 0, m); this.v(q[0] + N[0] * r1, q[1] + N[1] * r1, q[2] + N[2] * r1, ...N, k / n, 1, m); if (o < 0) o = i0; } for (let k = 0; k < n; k++) { const x = o + k * 2, y = x + 2; this.C.i.push(x, y, y + 1, x, y + 1, x + 1); } return this; }
  path(pts, r, m, n = 4) { for (let i = 0; i < pts.length - 1; i++) this.bar(pts[i], pts[i + 1], r, m, n); return this; }
  /** real lamp light on everything around it */
  light(x, y, z, c, r = 16, g = 1) { this.L.add(...this.w(x, y, z), c, r, g * 1.35); return this; }
  /** soft glow sprite: size in metres; kind 0 steady, 1 candle flicker, 2 flash */
  spark(x, y, z, c, size = 1.4, g = 1, kind = 0) { this.glows.push([...this.w(x, y, z), size, c[0] * g, c[1] * g, c[2] * g, kind]); return this; }
  /** bake everything collected so far. returns [{seg, mesh}] */
  build(root, mat, name = 'props', cast = true) {
    const out = [], o = [0, 0, 0]; for (const [k, c] of this.ch) { if (!c.i.length) continue; const n = c.p.length / 3, A = new Uint8Array(n * 4), B = new Uint8Array(n * 4), U = new Uint16Array(n * 2), N = new Int8Array(n * 4), P = new Float32Array(c.p);
      for (let i = 0; i < n; i++) { const a = i * 3; this.L.at(P[a], P[a + 1], P[a + 2], c.n[a], c.n[a + 1], c.n[a + 2], o); for (let j = 0; j < 3; j++) { A[i * 4 + j] = Math.min(255, c.c[i * 4 + j] * 255 + .5); B[i * 4 + j] = enc(o[j]); N[i * 4 + j] = Math.max(-127, Math.min(127, c.n[a + j] * 127)); } A[i * 4 + 3] = Math.min(255, c.c[i * 4 + 3] * 64 + .5); B[i * 4 + 3] = c.l[i] * 255; U[i * 2] = Math.max(0, c.u[i * 2]) * 65535; U[i * 2 + 1] = Math.max(0, c.u[i * 2 + 1]) * 65535; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2, true)); g.setAttribute('aC', new THREE.BufferAttribute(A, 4, true)); g.setAttribute('aL', new THREE.BufferAttribute(B, 4, true)); g.setIndex(c.i); g.computeBoundingSphere(); const m = freeze(new THREE.Mesh(g, mat)); m.name = name; m.castShadow = cast; m.receiveShadow = true; root.add(m); out.push({ seg: k, mesh: m }); } this.ch.clear(); return out;
  }
  /** one loose shape in its own space, for Belts */
  loose(fn) { const c = this.C, M = this.M, sv = this.glows; this.glows = []; this.C = { p: [], n: [], u: [], c: [], l: [], i: [] }; this.M = { x: 0, y: 0, z: 0, c: 1, s: 0, yaw: 0, sc: 1 }; fn(this); const q = this.C, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q.u, 2)); const A = new Uint8Array(q.c.length); for (let i = 0; i < A.length; i++) A[i] = Math.min(255, q.c[i] * (i % 4 === 3 ? 64 : 255) + .5); g.setAttribute('aC', new THREE.BufferAttribute(A, 4, true)); g.setIndex(q.i); this.C = c; this.M = M; this.glows = sv; return g; }
}
/** shows only the 200 m stretches near the player */
export class Stretches {
  constructor(track, ahead, behind = 60) { this.T = track; this.a = ahead; this.b = behind; this.n = Math.max(1, Math.round(track.length / SEG)); this.list = []; }
  add(items, ahead = this.a) { for (const q of items) this.list.push({ ...q, a: ahead }); }
  tick(s) { const L = this.T.length, w = L / this.n; for (const q of this.list) { if (s == null) { q.mesh.visible = true; continue; } const d = this.T.wrap(q.seg * w - s + this.b + w); q.mesh.visible = d < q.a + this.b + w; } }
}
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
export const mat4 = (x, y, z, yaw, sc = 1, sy = sc) => new THREE.Matrix4().compose(P.set(x, y, z), Q.setFromAxisAngle(Y, yaw), S.set(sc, sy, sc));
/** items: [{s, m:Matrix4, l:[r,g,b,snow], a?:[4 numbers for the shader]}] */
export class Belt {
  constructor(track, geo, mat, items, { ahead = 600, behind = 40, cast = false, name = 'belt' } = {}) {
    this.T = track; this.a = ahead; this.b = behind; this.last = 1e9; const L = track.length, it = items.map(q => ({ ...q, s: track.wrap(q.s) })).sort((a, b) => a.s - b.s), n = this.n = it.length; this.S = new Float32Array(n * 2); this.X = new Float32Array(n * 32); this.Lm = new Uint8Array(n * 8); this.Ax = items[0]?.a ? new Float32Array(n * 8) : null;
    for (let k = 0; k < 2; k++) it.forEach((q, i) => { const j = i + k * n; this.S[j] = q.s + k * L; this.X.set(q.m.elements, j * 16); if (this.Ax) this.Ax.set(q.a, j * 4); const l = q.l ?? [0, 0, 0, 1]; this.Lm.set([enc(l[0]), enc(l[1]), enc(l[2]), (l[3] ?? 1) * 255], j * 4); });
    const g = geo.clone(); this.lm = new THREE.InstancedBufferAttribute(new Uint8Array(n * 4), 4, true); g.setAttribute('aL', this.lm); if (this.Ax) g.setAttribute('iA', this.ax = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); const m = this.mesh = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; m.name = name; freeze(m); this.fill(0, n);
  }
  fill(i, n) { const m = this.mesh; m.instanceMatrix.array.set(this.X.subarray(i * 16, (i + n) * 16)); m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true; this.lm.array.set(this.Lm.subarray(i * 4, (i + n) * 4)); this.lm.clearUpdateRanges(); this.lm.addUpdateRange(0, n * 4); this.lm.needsUpdate = true; if (this.Ax) { this.ax.array.set(this.Ax.subarray(i * 4, (i + n) * 4)); this.ax.clearUpdateRanges(); this.ax.addUpdateRange(0, n * 4); this.ax.needsUpdate = true; } m.count = n; m.visible = n > 0; }
  lo(v) { let a = 0, b = this.S.length; while (a < b) { const c = (a + b) >> 1; this.S[c] < v ? a = c + 1 : b = c; } return a; }
  tick(s) { if (s == null) { if (this.last !== 1e9) { this.last = 1e9; this.fill(0, this.n); } return; } if (Math.abs(s - this.last) < 10) return; this.last = s; let f = s - this.b; if (f < 0) f += this.T.length; const i = this.lo(f), j = this.lo(f + this.a + this.b); this.fill(i, Math.min(this.n, j - i)); }
}
/** every lamp glow, candle and flashing beacon on the track in one draw call */
export function glowPoints(rows, uT) {
  const n = rows.length, A = new Float32Array(n * 3), B = new Float32Array(n * 4), K = new Float32Array(n); rows.forEach((r, i) => { A.set(r.slice(0, 3), i * 3); B.set(r.slice(3, 7), i * 4); K[i] = r[7]; }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(A, 3)); g.setAttribute('q', new THREE.BufferAttribute(B, 4)); g.setAttribute('k', new THREE.BufferAttribute(K, 1));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT, uH: { value: 720 } }, vertexShader: `attribute vec4 q; attribute float k; uniform float uT,uH; varying vec3 c; void main(){ vec4 v=viewMatrix*vec4(position,1.); v.z+=min(.6,-v.z*.05); gl_Position=projectionMatrix*v; float d=-v.z, s=q.x*uH*projectionMatrix[1][1]*.5/max(d,.5), h=position.x*3.1+position.z*2.3; gl_PointSize=clamp(s,1.6,150.); float a=k>1.5?pow(max(0.,sin(uT*7.+h)),6.)*1.6:k>.5?.8+.2*sin(uT*9.+h)*sin(uT*23.+h):.93+.07*sin(uT*1.3+h); c=q.yzw*a*clamp(s/1.6,.1,1.)*exp(-d*.0011)*smoothstep(1.5,7.,d); if(d>1400.||d<0.) gl_Position=vec4(2.,2.,2.,1.); }`, fragmentShader: `varying vec3 c; void main(){ float d=length(gl_PointCoord*2.-1.); float f=pow(max(0.,1.-d),2.6)*.55+smoothstep(.2,.06,d)*.9; gl_FragColor=vec4(c*f,1.); }` })); m.frustumCulled = false; m.renderOrder = 6; m.name = 'glows'; m.onBeforeRender = r => { m.material.uniforms.uH.value = r.getRenderTarget()?.height ?? r.domElement.height; }; return freeze(m);
}
