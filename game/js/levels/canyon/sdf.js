// Tiny signed-distance modeller: smooth-blended round cones -> surface nets -> indexed geometry with SDF normals.
import * as THREE from 'three';
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
/** prims: [ax,ay,az,ra, bx,by,bz,rb, k?, sx?] mirrored in x when mirror=true. sub: carved shapes, same format */
export function field(prims, { mirror = true, sub = [], extra } = {}) {
  const L = prims.map(p => ({ a: p.slice(0, 4), b: p.slice(4, 8), k: p[8] ?? .6, sx: p[9] ?? 1 })), S = sub.map(p => ({ a: p.slice(0, 4), b: p.slice(4, 8), k: p[8] ?? .15, sx: p[9] ?? 1 }));
  const one = (q, x, y, z) => { const { a, b } = q, X = x / q.sx, ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], l = ex * ex + ey * ey + ez * ez; let t = l ? ((X - a[0]) * ex + (y - a[1]) * ey + (z - a[2]) * ez) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; return (Math.hypot(X - a[0] - ex * t, y - a[1] - ey * t, z - a[2] - ez * t) - a[3] - (b[3] - a[3]) * t) * Math.min(1, q.sx); };
  return (x, y, z) => { if (mirror) x = Math.abs(x); let d = 1e9; for (const q of L) { const e = one(q, x, y, z); d = d > 1e8 ? e : smin(d, e, q.k); } for (const q of S) d = -smin(-d, one(q, x, y, z), q.k); return extra ? extra(d, x, y, z) : d; };
}
export function mesh(f, min, max, h) {
  const nx = Math.ceil((max[0] - min[0]) / h) + 1, ny = Math.ceil((max[1] - min[1]) / h) + 1, nz = Math.ceil((max[2] - min[2]) / h) + 1, F = new Float32Array(nx * ny * nz).fill(1), B = 6, id = (i, j, k) => i + nx * (j + ny * k), rad = B * h * .9 + h;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) { const c = f(min[0] + (i + B / 2) * h, min[1] + (j + B / 2) * h, min[2] + (k + B / 2) * h); if (Math.abs(c) > rad * 1.5) { if (c < 0) for (let c2 = k; c2 < Math.min(k + B, nz); c2++) for (let b = j; b < Math.min(j + B, ny); b++) for (let a = i; a < Math.min(i + B, nx); a++) F[id(a, b, c2)] = -1; continue; }
    for (let c2 = k; c2 < Math.min(k + B, nz); c2++) for (let b = j; b < Math.min(j + B, ny); b++) for (let a = i; a < Math.min(i + B, nx); a++) F[id(a, b, c2)] = f(min[0] + a * h, min[1] + b * h, min[2] + c2 * h); }
  const V = new Int32Array(nx * ny * nz).fill(-1), P = [], N = [], I = [], C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const v = C.map(c => F[id(i + c[0], j + c[1], k + c[2])]); let m = 0; for (let q = 0; q < 8; q++) if (v[q] < 0) m |= 1 << q; if (m === 0 || m === 255) continue; let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += C[a][0] + (C[b][0] - C[a][0]) * t; y += C[a][1] + (C[b][1] - C[a][1]) * t; z += C[a][2] + (C[b][2] - C[a][2]) * t; n++; }
    let p = [min[0] + (i + x / n) * h, min[1] + (j + y / n) * h, min[2] + (k + z / n) * h], g; const e = h * .35; for (let it = 0; it < 2; it++) { const d = f(...p); g = [f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]), f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]), f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)]; const l = Math.hypot(...g) || 1; g = g.map(q => q / l); const s = Math.max(-h * .5, Math.min(h * .5, d)); p = p.map((q, w) => q - g[w] * s); }
    V[id(i, j, k)] = P.length / 3; P.push(...p); N.push(...g); }
  const quad = (a, b, c, d, s) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; s ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const o = F[id(i, j, k)] < 0;
    if (o !== F[id(i + 1, j, k)] < 0) quad(V[id(i, j - 1, k - 1)], V[id(i, j, k - 1)], V[id(i, j, k)], V[id(i, j - 1, k)], o);
    if (o !== F[id(i, j + 1, k)] < 0) quad(V[id(i - 1, j, k - 1)], V[id(i - 1, j, k)], V[id(i, j, k)], V[id(i, j, k - 1)], o);
    if (o !== F[id(i, j, k + 1)] < 0) quad(V[id(i - 1, j - 1, k)], V[id(i, j - 1, k)], V[id(i, j, k)], V[id(i - 1, j, k)], o); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
}
