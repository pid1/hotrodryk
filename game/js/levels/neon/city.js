// Merged static city: a tiny geometry builder writing into spatial chunks, one "uber" material (plain / facade / shop / emissive), tower generators.
import * as THREE from 'three';
import { PALF, wide, tall, square, wideCol, tallCol, squareCol } from './signs.js';
// night palette: neon first, warm light second
export const GOLD = [1, .5, .16], CYAN = [.02, .55, 1], PINK = [1, .04, .34], VIOLET = [.36, .08, 1], CREAM = [1, .74, .48], WHITE = [.82, .9, 1], RED = [1, .03, .03], BLUE = [.03, .16, 1], MINT = [.05, 1, .6];
export const E = (c, g) => ({ c, a: [0, .5, 0, g] }), P = (c, r = .6, m = 0) => ({ c, a: [0, r, m, 0] }), Fz = (style, seed, c, g = 1) => ({ c, a: [1, style, seed, g] }), Lz = (c, g = 2) => ({ c, a: [3, 0, 0, g] }), SHOP = seed => ({ c: [.2, .2, .2], a: [2, 0, seed, 1] });
export const frame = (x, z, yaw) => ({ x, z, c: Math.cos(yaw), s: Math.sin(yaw), yaw });
const boxPoly = (w, d, x = 0, z = 0) => [[x - w / 2, z + d / 2], [x + w / 2, z + d / 2], [x + w / 2, z - d / 2], [x - w / 2, z - d / 2]];
export const ngon = (n, r, a0 = 0, sq = 1) => [...Array(n).keys()].map(k => { const a = a0 - k / n * Math.PI * 2 + Math.PI / 2; return [Math.cos(a) * r, Math.sin(a) * r * sq]; });
const roundBox = (w, d, r, k = 3) => { const o = []; for (const [sx, sz, a0] of [[1, 1, 90], [1, -1, 0], [-1, -1, -90], [-1, 1, 180]]) for (let i = 0; i <= k; i++) { const a = (a0 - i / k * 90) * Math.PI / 180; o.push([sx * (w / 2 - r) + Math.cos(a) * r, sz * (d / 2 - r) + Math.sin(a) * r]); } return o; };
class Chunk { constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.a = []; this.i = []; this.sp = []; this.su = []; this.sa = []; this.si = []; } }
export class City {
  /** S = chunk size in metres; mir = City that receives a simplified copy of everything big or bright (for the road mirror) */
  constructor(S = 260, mir = null) { this.S = S; this.mir = mir; this.fine = null; this.chunks = new Map(); this.halos = []; this.sprites = []; this.far = false; this.lo = false; this.farS = 2600; }
  ch(x, z) { const S = this.far ? this.farS : this.S, k = (this.far ? 'f' : 'n') + Math.floor(x / S + .5) + ',' + Math.floor(z / S + .5); let c = this.chunks.get(k); if (!c) this.chunks.set(k, c = new Chunk()); return c; }
  use(M) { this.M = M; this.C = this.ch(M.x, M.z); if (this.mir) { this.mir.far = this.far; this.mir.use(M); } this.fine?.use(M); return this; }
  w(x, y, z) { const M = this.M; return [M.x + x * M.c + z * M.s, y, M.z - x * M.s + z * M.c]; }
  v(x, y, z, nx, ny, nz, u, v, m) { const C = this.C, M = this.M; C.p.push(M.x + x * M.c + z * M.s, y, M.z - x * M.s + z * M.c); C.n.push(nx * M.c + nz * M.s, ny, -nx * M.s + nz * M.c); C.u.push(u, v); C.c.push(...m.c); C.a.push(...m.a); return C.p.length / 3 - 1; }
  /** extrude a footprint from y0 to y1; top = footprint at the top (same count). m side material, cap material or null */
  prism(poly, y0, y1, m, { top = poly, cap = null, smooth = false, u0 = 0, v0 = y0, center = [0, 0], bottom = false } = {}) {
    if (this.mir && m && (m.a[0] > 0 || m.a[3] > 1)) this.mir.prism(poly, y0, y1, m, { top, smooth, u0, v0, center, bottom });
    const n = poly.length; let u = u0; const I = this.C.i;
    const nm = (x, z) => { const l = Math.hypot(x - center[0], z - center[1]) || 1; return [(x - center[0]) / l, 0, (z - center[1]) / l]; };
    for (let k = 0; k < n; k++) { const p = poly[k], q = poly[(k + 1) % n], a = top[k], b = top[(k + 1) % n], dx = q[0] - p[0] + b[0] - a[0], dz = q[1] - p[1] + b[1] - a[1], L = Math.max(Math.hypot(q[0] - p[0], q[1] - p[1]), Math.hypot(b[0] - a[0], b[1] - a[1])); if (L < 1e-3) continue;
      let N = [-dz, 0, dx]; const ln = Math.hypot(...N) || 1; N = N.map(x => x / ln); const lean = ((p[0] - a[0] + q[0] - b[0]) * N[0] + (p[1] - a[1] + q[1] - b[1]) * N[2]) / 2 / (y1 - y0 || 1), l2 = Math.hypot(1, lean); N = [N[0] / l2, lean / l2, N[2] / l2];
      const s = (x, z) => smooth ? nm(x, z) : N, v1 = v0 + y1 - y0; const A = this.v(p[0], y0, p[1], ...s(...p), u, v0, m); this.v(q[0], y0, q[1], ...s(...q), u + L, v0, m); this.v(b[0], y1, b[1], ...s(...b), u + L, v1, m); this.v(a[0], y1, a[1], ...s(...a), u, v1, m); I.push(A, A + 1, A + 2, A, A + 2, A + 3); u += L; }
    if (cap) { const o = this.C.p.length / 3; for (const [x, z] of top) this.v(x, y1, z, 0, 1, 0, x, z, cap); for (let k = 1; k < n - 1; k++) I.push(o, o + k, o + k + 1); }
    if (bottom) { const o = this.C.p.length / 3; for (const [x, z] of poly) this.v(x, y0, z, 0, -1, 0, x, z, cap ?? m); for (let k = 1; k < n - 1; k++) I.push(o, o + k + 1, o + k); }
    return this;
  }
  box(x, y, z, w, h, d, m, o = {}) { return this.prism(boxPoly(w, d, x, z), y, y + h, m, { cap: o.cap ?? (m.a[0] > 0 ? P([.05, .06, .065], .8) : m), bottom: o.bottom ?? false, ...o }); }
  /** surface of revolution. prof [[r,y],...] bottom->top */
  lathe(cx, cz, n, prof, m, { sq = 1, a0 = 0 } = {}) {
    const rm = Math.max(...prof.map(p => p[0])); if (this.mir && (m.a[0] > 0 || m.a[3] > 1) && rm > 1) this.mir.lathe(cx, cz, Math.min(n, rm > 6 ? 12 : 7), prof, m, { sq, a0 });
    const I = this.C.i, o = this.C.p.length / 3, K = prof.length;
    for (let j = 0; j < K; j++) { const a = prof[Math.max(0, j - 1)], b = prof[Math.min(K - 1, j + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1; for (let k = 0; k <= n; k++) { const t = a0 - k / n * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); this.v(cx + c * prof[j][0], prof[j][1], cz + s * prof[j][0] * sq, c * dy / l, -dr / l, s * dy / l, k / n * Math.PI * 2 * rm, prof[j][1], m); } }
    for (let j = 0; j < K - 1; j++) for (let k = 0; k < n; k++) { const q = o + j * (n + 1) + k, r = q + n + 1; I.push(q, q + 1, r + 1, q, r + 1, r); } return this;
  }
  /** thin bar between two local points */
  bar(p, q, r, m, n = 4) {
    if (this.mir && r > .2 && m.a[3] > 1) this.mir.bar(p, q, r, m, 3);
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d) || 1, t = d.map(x => x / L), up = Math.abs(t[1]) > .95 ? [1, 0, 0] : [0, 1, 0]; let a = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]]; const la = Math.hypot(...a); a = a.map(x => x / la); const b = [t[1] * a[2] - t[2] * a[1], t[2] * a[0] - t[0] * a[2], t[0] * a[1] - t[1] * a[0]], o = this.C.p.length / 3, I = this.C.i;
    for (let k = 0; k < n; k++) { const g = (k + .5) / n * Math.PI * 2, c = Math.cos(g), s = Math.sin(g), N = [0, 1, 2].map(i => a[i] * c + b[i] * s); this.v(p[0] + N[0] * r, p[1] + N[1] * r, p[2] + N[2] * r, ...N, 0, 0, m); this.v(q[0] + N[0] * r, q[1] + N[1] * r, q[2] + N[2] * r, ...N, 0, L, m); }
    for (let k = 0; k < n; k++) { const x = o + k * 2, y = o + (k + 1) % n * 2; I.push(x, y, y + 1, x, y + 1, x + 1); } return this;
  }
  path(pts, r, m, n = 4) { for (let i = 0; i < pts.length - 1; i++) this.bar(pts[i], pts[i + 1], r, m, n); return this; }
  /** flat sign quad. yaw local: 0 faces +z */
  sign(x, y, z, w, h, yaw, uv, gain = 1, seed = 0) {
    const C = this.C, c = Math.cos(yaw), s = Math.sin(yaw), o = C.sp.length / 3; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { C.sp.push(...this.w(x + c * i * w / 2, y + j * h / 2, z - s * i * w / 2)); C.su.push(i < 0 ? uv[0] : uv[2], j < 0 ? uv[1] : uv[3]); C.sa.push(gain, seed); } C.si.push(o, o + 1, o + 2, o, o + 2, o + 3); if (this.mir && w > 2) this.mir.sign(x, y, z, w, h, yaw, uv, gain, seed); return this;
  }
  /** glowing paper lantern: ribbed bulb (radius r, height h, centre y) with caps; seen in the mirror as a sprite */
  lamp(x, y, z, r, h, col, g = 2, n = 8, cap = null) { if (this.flat && r < .7 && n < 10) { this.sprites.push([...this.w(x, y, z), Math.max(r * 2, h) * 1.15, col[0] * g * .7, col[1] * g * .7, col[2] * g * .7, 0]); return this; } if (this.lo) n = Math.max(6, n * .7 | 0); const q = [[.35, -.5], [.8, -.36], [1, -.05], [.92, .22], [.6, .43], [.35, .5]], l = this.lo ? q.filter((_, i) => i % 2 === 0 || i === 5) : q; this.lathe(x, z, n, l.map(([a, b]) => [a * r, y + b * h]), Lz(col, g)); if (cap) { this.lathe(x, z, 5, [[r * .4, y + h * .49], [r * .32, y + h * .6]], cap); this.lathe(x, z, 5, [[r * .1, y - h * .62], [r * .36, y - h * .49]], cap); } if (!this.flat) this.sprites.push([...this.w(x, y, z), Math.max(r * 2, h) * 1.5, col[0] * g * .5, col[1] * g * .5, col[2] * g * .5, 0]); return this; }
  /** take over another City's signs so they share one draw */
  absorb(o) { const T = this.ch(0, 0); for (const c of o.chunks.values()) { const q = T.sp.length / 3; for (const k of ['sp', 'su', 'sa']) for (const v of c[k]) T[k].push(v); for (const v of c.si) T.si.push(v + q); c.sp = []; c.su = []; c.sa = []; c.si = []; } return this; }
  halo(x, y, z, size, col, g = 1, blink = 0) { this.halos.push([...this.w(x, y, z), size, col[0] * g, col[1] * g, col[2] * g, blink]); return this; }
  /** -> meshes; signs of all chunks become one mesh named 'signs' */
  build(root, mat, signMat, tag = 'city') {
    const out = [], sp = [], su = [], sa = [], si = []; for (const [key, c] of this.chunks) {
      if (c.sp.length) { const o = sp.length / 3; for (const v of c.sp) sp.push(v); for (const v of c.su) su.push(v); for (const v of c.sa) sa.push(v); for (const v of c.si) si.push(v + o); } if (!c.i.length) continue;
      const n = c.p.length / 3, g = new THREE.BufferGeometry(), N = new Int8Array(n * 4), C = new Uint8Array(n * 4), A = new Uint8Array(n * 4), b8 = x => x < 0 ? 0 : x > 255 ? 255 : Math.round(x);
      for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) { N[i * 4 + j] = Math.round(c.n[i * 3 + j] * 127); C[i * 4 + j] = b8(c.c[i * 3 + j] * 255); } const k = c.a[i * 4]; A[i * 4] = k; A[i * 4 + 1] = b8(c.a[i * 4 + 1] * (k ? 32 : 255)); A[i * 4 + 2] = b8(c.a[i * 4 + 2] * 255); A[i * 4 + 3] = b8(c.a[i * 4 + 3] * 32); }
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(c.p), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(c.u), 2)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('aC', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('aA', new THREE.BufferAttribute(A, 4, true)); g.setIndex(c.i); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat); m.name = tag + key[0]; root.add(m); out.push(m); freeze(m);
    } this.chunks.clear();
    if (sp.length) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2)); q.setAttribute('aS', new THREE.Float32BufferAttribute(sa, 2)); q.setIndex(si); const s = new THREE.Mesh(q, signMat); s.renderOrder = 3; s.frustumCulled = false; s.name = tag + 'signs'; root.add(s); freeze(s); } return out;
  }
}
/** static mesh: never recompute its matrix */
export const freeze = m => { m.updateMatrix(); m.matrixAutoUpdate = false; return m; };
export const pick = (R, a) => a[R() * a.length | 0];
export { boxPoly, roundBox, wide, tall, square, wideCol, tallCol, squareCol, PALF };

/** builder that draws nothing: stands in for the fine layer on phones */
export const sink = b => { const o = { halo: (...a) => (b.halo(...a), o) }; for (const k of ['use', 'bar', 'path', 'box', 'prism', 'lathe']) o[k] = () => o; return o; };
