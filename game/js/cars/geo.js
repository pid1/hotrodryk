// Mesh toolkit for the cars: splines, 2D distance shapes, small primitives and an attribute collector.
import * as THREE from 'three';
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
/** C2 smooth max / min (cubic) with blend radius k */
export const smax = (a, b, k) => { const h = k - Math.abs(a - b); return h <= 0 ? (a > b ? a : b) : (a > b ? a : b) + h * h * h / (6 * k * k); };
export const smin = (a, b, k) => -smax(-a, -b, k);
/** soft |x| : crisp crease with radius r */
export const sabs = (x, r) => Math.sqrt(x * x + r * r) - r;
export const bump = (x, w) => { const t = x / w; return Math.exp(-t * t); };

/** keys [[z,v]...] -> C2 function: monotone interpolation of the keys, then uniform cubic B-spline smoothing (h = knot spacing) */
export function curve(keys, h = .09) {
  const k = [...keys].sort((a, b) => a[0] - b[0]), n = k.length, z0 = k[0][0] - 3 * h, N = Math.ceil((k[n - 1][0] - k[0][0]) / h) + 8, c = new Float64Array(N);
  const d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((k[i + 1][1] - k[i][1]) / (k[i + 1][0] - k[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]));
  const pch = z => { if (z <= k[0][0]) return k[0][1] + m[0] * (z - k[0][0]); if (z >= k[n - 1][0]) return k[n - 1][1] + m[n - 1] * (z - k[n - 1][0]); let i = 0; while (z > k[i + 1][0]) i++; const w = k[i + 1][0] - k[i][0], t = (z - k[i][0]) / w, t2 = t * t, t3 = t2 * t; return k[i][1] * (2 * t3 - 3 * t2 + 1) + m[i] * w * (t3 - 2 * t2 + t) + k[i + 1][1] * (3 * t2 - 2 * t3) + m[i + 1] * w * (t3 - t2); };
  for (let i = 0; i < N; i++) c[i] = pch(z0 + i * h);
  return z => { let x = (z - z0) / h; x = x < 1 ? 1 : x > N - 2.001 ? N - 2.001 : x; const i = x | 0, t = x - i, u = 1 - t, t2 = t * t, t3 = t2 * t; return (c[i - 1] * u * u * u + c[i] * (3 * t3 - 6 * t2 + 4) + c[i + 1] * (-3 * t3 + 3 * t2 + 3 * t + 1) + c[i + 2] * t3) / 6; };
}
/** signed distance to polygon [[a,b]...] with rounded corners r (negative inside) */
export function poly(pts, r = 0) {
  let p = pts; if (r > 0) p = inset(pts, r); const n = p.length;
  return (x, y) => {
    let d = 1e9, s = 1; for (let i = 0, j = n - 1; i < n; j = i++) {
      const ex = p[j][0] - p[i][0], ey = p[j][1] - p[i][1], wx = x - p[i][0], wy = y - p[i][1], t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey)), bx = wx - ex * t, by = wy - ey * t; d = Math.min(d, bx * bx + by * by);
      const c1 = y >= p[i][1], c2 = y < p[j][1], c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
    } return s * Math.sqrt(d) - r;
  };
}
function inset(pts, r) {
  let A = 0; const n = pts.length; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; A += a[0] * b[1] - b[0] * a[1]; } const s = A > 0 ? 1 : -1;
  return pts.map((p, i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n]; let d1 = [p[0] - a[0], p[1] - a[1]], d2 = [b[0] - p[0], b[1] - p[1]]; const l1 = Math.hypot(...d1), l2 = Math.hypot(...d2); d1 = [d1[0] / l1, d1[1] / l1]; d2 = [d2[0] / l2, d2[1] / l2];
    const n1 = [-d1[1] * s, d1[0] * s], n2 = [-d2[1] * s, d2[0] * s], k = 1 + n1[0] * n2[0] + n1[1] * n2[1], q = r / Math.max(k, .25); return [p[0] + (n1[0] + n2[0]) * q, p[1] + (n1[1] + n2[1]) * q];
  });
}
/** Catmull-Rom resample of a point list (any dimension) */
export function spline(pts, n, closed = false) {
  const m = pts.length, D = pts[0].length, out = [], L = [0], seg = closed ? m : m - 1; const g = i => closed ? pts[(i + m) % m] : pts[clamp(i, 0, m - 1)];
  const ev = x => { const i = Math.min(seg - 1, Math.floor(x)), t = x - i, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), r = []; for (let k = 0; k < D; k++) r.push(.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)); return r; };
  const M = seg * 16; let p = ev(0); for (let i = 1; i <= M; i++) { const q = ev(i / M * seg); L.push(L[i - 1] + Math.hypot(...q.map((v, k) => v - p[k]))); p = q; }
  const cnt = closed ? n : n - 1; let j = 0; for (let i = 0; i < n; i++) { const t = L[M] * i / cnt; while (j < M - 1 && L[j + 1] < t) j++; out.push(ev((j + clamp((t - L[j]) / (L[j + 1] - L[j] || 1))) / M * seg)); } return out;
}

// ---------- tiny vec3 on arrays ----------
export const V = { add: (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, len: a => Math.hypot(a[0], a[1], a[2]), mix: (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)] };

// ---------- primitives: each returns {p:[[x,y,z]], n:[[..]], t:[[a,b,c]]} ----------
/** polygon soup faces -> mesh with creased smooth normals */
export function creased(p, t, deg = 35) {
  const fn = t.map(([a, b, c]) => V.cross(V.sub(p[b], p[a]), V.sub(p[c], p[a]))), un = fn.map(V.norm), at = p.map(() => []), cs = Math.cos(deg * Math.PI / 180), key = new Map(), rep = p.map((q, i) => { const k = q.map(v => Math.round(v * 2e4)).join(); if (!key.has(k)) key.set(k, i); return key.get(k); });
  t.forEach((f, i) => f.forEach(v => at[rep[v]].push(i))); const P = [], N = [], T = [], cache = new Map();
  t.forEach((f, i) => { if (V.len(fn[i]) < 1e-10) return; T.push(f.map(v => { let s = [0, 0, 0]; for (const j of at[rep[v]]) if (V.dot(un[i], un[j]) > cs) s = V.add(s, fn[j]); s = V.norm(s); const k = rep[v] + '|' + s.map(x => Math.round(x * 200)).join(); if (cache.has(k)) return cache.get(k); P.push(p[v]); N.push(s); cache.set(k, P.length - 1); return P.length - 1; })); });
  return { p: P, n: N, t: T };
}
/** loft closed rings (arrays of equal length); caps optional */
export function loft(rings, { caps = true, deg = 35, closed = true, loop = false } = {}) {
  const p = rings.flat(), t = [], m = rings[0].length, R = rings.length; for (let i = 0; i < (loop ? R : R - 1); i++) for (let j = 0; j < (closed ? m : m - 1); j++) { const a = i * m + j, b = i * m + (j + 1) % m, i2 = (i + 1) % R, c = i2 * m + j, d = i2 * m + (j + 1) % m; t.push([a, b, d], [a, d, c]); }
  if (caps && !loop) for (const [r, f] of [[0, 1], [R - 1, 0]]) { const c = p.length, o = r * m; p.push(rings[r].reduce((s, q) => V.add(s, q, 1 / m), [0, 0, 0])); for (let j = 0; j < m; j++) t.push(f ? [c, o + (j + 1) % m, o + j] : [c, o + j, o + (j + 1) % m]); }
  return creased(p, t, deg);
}
/** flip triangles + normals if the closed mesh is inside out */
export function outward(m) { const c0 = m.p.reduce((s, q) => V.add(s, q, 1 / m.p.length), [0, 0, 0]); let vol = 0; for (const [a, b, c] of m.t) vol += V.dot(V.sub(m.p[a], c0), V.cross(V.sub(m.p[b], c0), V.sub(m.p[c], c0))); return vol < 0 ? flip(m) : m; }
/** bevelled box centred at c, size s; bevel b. Optional shear/taper function map(p)->p */
export function box(c, s, b = .01, map) {
  const h = s.map(v => v / 2); b = Math.min(b, ...h.map(v => v * .98)); const ring = (y, k) => { const x = h[0] - k, z = h[2] - k, q = Math.min(b, x, z) * .8; return [[-x, y, -z + q], [-x, y, z - q], [-x + q, y, z], [x - q, y, z], [x, y, z - q], [x, y, -z + q], [x - q, y, -z], [-x + q, y, -z]]; };
  return outward(loft([ring(-h[1], b), ring(-h[1] + b, 0), ring(h[1] - b, 0), ring(h[1], b)].map(R => R.map(p => V.add(map ? map(p) : p, c))), { deg: 30 }));
}
/** extruded 2D outline. f(a,b,w)->[x,y,z], w from w0..w1, bevel */
export function plate(pts, w0, w1, f, bev = 0) {
  let A = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; A += p[0] * q[1] - q[0] * p[1]; }); if (A < 0) pts = [...pts].reverse();
  const rings = bev > 0 ? [[inset(pts, bev), w0], [pts, w0 + bev], [pts, w1 - bev], [inset(pts, bev), w1]] : [[pts, w0], [pts, w1]], m = pts.length, p = [], t = []; rings.forEach(([q, w]) => q.forEach(a => p.push(f(a[0], a[1], w))));
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m; t.push([a, b, b + m], [a, b + m, a + m]); }
  const cap = THREE.ShapeUtils.triangulateShape(rings[0][0].map(a => new THREE.Vector2(...a)), []), o = (rings.length - 1) * m; cap.forEach(([a, b, c]) => { t.push([a, c, b], [a + o, b + o, c + o]); });
  return outward(creased(p, t, 30));
}
/** sweep a 2D profile [[u,v]...] along points with a per-point up vector: u = side (tangent x up), v = up */
export function sweep(pts, ups, prof, { closed = false, profClosed = true, caps = true, deg = 40, scale } = {}) {
  const n = pts.length, rings = pts.map((p, i) => { const a = pts[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], T = V.norm(V.sub(b, a)); let U = typeof ups === 'function' ? ups(p, i) : Array.isArray(ups[0]) ? ups[i] : ups; const S = V.norm(V.cross(T, U)); U = V.norm(V.cross(S, T)); const k = scale ? scale(i / (n - 1)) : 1; return prof.map(([u, v]) => V.add(V.add(p, S, u * k), U, v * k)); });
  const m = loft(rings, { caps: caps && profClosed, closed: profClosed, loop: closed, deg });
  return profClosed ? outward(m) : m;
}
export const circ = (r, n = 10, a0 = 0) => [...Array(n)].map((_, i) => { const a = a0 + i / n * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r]; });
export const rrect = (w, h, b) => { w /= 2; h /= 2; b = Math.min(b, w * .95, h * .95); return [[-w + b, -h], [w - b, -h], [w, -h + b], [w, h - b], [w - b, h], [-w + b, h], [-w, h - b], [-w, -h + b]]; };
export const tube = (pts, r, n = 8, o) => sweep(pts, [.013, 1, .021], circ(r, n), { deg: 60, ...o });
/** lathe around +X axis: prof [[x, r]...] ; angle range */
export function lathe(prof, seg, { deg = 32, a0 = 0, a1 = Math.PI * 2 } = {}) {
  const full = Math.abs(a1 - a0 - Math.PI * 2) < 1e-6, rings = [...Array(full ? seg : seg + 1)].map((_, i) => { const a = a0 + (a1 - a0) * i / seg; return prof.map(([x, r]) => [x, Math.sin(a) * r, Math.cos(a) * r]); }); return loft(rings, { closed: false, loop: full, caps: false, deg });
}
export const xf = (m, f) => { const F0 = f([0, 0, 0]); return { p: m.p.map(f), n: m.n.map(n => V.norm(V.sub(f(n), F0))), t: m.t }; };
export const flip = m => ({ p: m.p, n: m.n.map(n => [-n[0], -n[1], -n[2]]), t: m.t.map(t => [t[0], t[2], t[1]]) });
/** make every triangle/normal of an open sheet face the given direction field */
export const face = (m, dir) => { let s = 0; m.p.forEach((p, i) => s += V.dot(m.n[i], typeof dir === 'function' ? dir(p) : dir)); return s < 0 ? flip(m) : m; };

/** Accumulates meshes with per-vertex material attributes. */
export class Collector {
  constructor() { this.P = []; this.N = []; this.C = []; this.S = []; this.E = []; this.I = []; this.n = 0; }
  /** mat: {c:[r,g,b], r, m, cc, pat, e:[r,g,b], ch, a}; opts: mirror, ao(p,n)->0..1, mat may be function(p,n) */
  add(mesh, mat, { mirror = false, ao } = {}) {
    for (const sx of mirror ? [1, -1] : [1]) {
      const o = this.n; for (let i = 0; i < mesh.p.length; i++) {
        const p = mesh.p[i], n = mesh.n[i], k = typeof mat === 'function' ? mat(p, n) : mat, A = ao ? (typeof ao === 'number' ? ao : ao(p, n)) : 1, c = k.c ?? [1, 1, 1], e = k.e ?? [0, 0, 0];
        this.P.push(p[0] * sx, p[1], p[2]); this.N.push(n[0] * sx, n[1], n[2]); this.C.push(c[0], c[1], c[2], k.a ?? 1); this.S.push(k.r ?? .5, k.m ?? 0, k.cc ?? 0, A); this.E.push(e[0], e[1], e[2], (k.ch ?? 0) + 10 * (k.pat ?? 0));
      }
      for (const t of mesh.t) sx > 0 ? this.I.push(o + t[0], o + t[1], o + t[2]) : this.I.push(o + t[0], o + t[2], o + t[1]); this.n += mesh.p.length;
    } return this;
  }
  get tris() { return this.I.length / 3; }
  build() {
    const g = new THREE.BufferGeometry(), F = (k, a, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); F('position', this.P, 3); F('normal', this.N, 3); F('aCol', this.C, 4); F('aPbr', this.S, 4); F('aEm', this.E, 4);
    g.setIndex(this.n > 65535 ? new THREE.Uint32BufferAttribute(this.I, 1) : new THREE.Uint16BufferAttribute(this.I, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}
