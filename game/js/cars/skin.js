// Turns an implicit car body F(x,y,z)<0 into a clean, curvature-adaptive, exactly shaded half-shell and lets features be
// cut out of it (glass, arches, intakes, lamps) with smooth boundaries.
import { V, clamp } from './geo.js';
export class Skin {
  /** o: {F, outer:[x1,y0,y1,z0,z1], inner:[x,y0,y1,z0,z1], nz, ns, nt} */
  constructor(o) { Object.assign(this, o); this.D = []; this.P = []; this.lock = []; this.T = []; this.grid(); for (let i = 0; i < (this.passes ?? 2); i++) this.refine(this.maxDeg ?? 13, this.minLen ?? .011); }
  cast(D) {
    const [X1, Y0, Y1, Z0, Z1] = this.outer, [ix, iy0, iy1, iz0, iz1] = this.inner, F = this.F, a = D[0] / X1 * ix, b = iy0 + (D[1] - Y0) / (Y1 - Y0) * (iy1 - iy0), c = iz0 + (D[2] - Z0) / (Z1 - Z0) * (iz1 - iz0), dx = D[0] - a, dy = D[1] - b, dz = D[2] - c;
    let t0 = 0, f0 = F(a, b, c), t1 = 0, f1 = f0; const S = 14; for (let i = 1; i <= S + 3; i++) { t1 = i / S; f1 = F(a + dx * t1, b + dy * t1, c + dz * t1); if (f1 > 0) break; t0 = t1; f0 = f1; }
    let side = 0; for (let i = 0; i < 12 && Math.abs(t1 - t0) > 1e-6; i++) { const t = t0 + (t1 - t0) * clamp(-f0 / (f1 - f0 || 1), .02, .98), f = F(a + dx * t, b + dy * t, c + dz * t); if (Math.abs(f) < 1e-6) { t0 = t1 = t; break; } if (f > 0) { t1 = t; f1 = f; if (side === 1) f0 *= .5; side = 1; } else { t0 = t; f0 = f; if (side === -1) f1 *= .5; side = -1; } }
    const t = (t0 + t1) / 2; return [a + dx * t, b + dy * t, c + dz * t];
  }
  normal(p, e = .0015) { const F = this.F, [x, y, z] = p; const X = x < 1e-5; return V.norm([X ? 0 : F(x + e, y, z) - F(x - e, y, z), F(x, y + e, z) - F(x, y - e, z), F(x, y, z + e) - F(x, y, z - e)]); }
  grid() {
    const [X1, Y0, Y1, Z0, Z1] = this.outer, { nz, ns, nt } = this, nr = ns + nt;
    const ringPt = (r, z) => r <= 1 ? [X1, Y0 + (Y1 - Y0) * r, z] : [X1 * (2 - r), Y1, z], cast = D => this.cast(D);
    const M = 90, K = 16, w = new Float64Array(M + 1), pr = []; for (let i = 0; i <= M; i++) { const z = Z0 + (Z1 - Z0) * i / M; pr.push([...Array(K + 1)].map((_, k) => cast(ringPt(k / K * 2, z)))); }
    const bend = (u, v) => Math.acos(clamp(V.dot(V.norm(u), V.norm(v)), -1, 1));
    for (let i = 0; i <= M; i++) { let s = 0; const a = Math.max(1, Math.min(M - 1, i)); for (let k = 0; k <= K; k++) { const u = V.sub(pr[a][k], pr[a - 1][k]), v = V.sub(pr[a + 1][k], pr[a][k]); s += (V.len(u) + V.len(v)) / 2 + .16 * Math.min(bend(u, v), .5); } w[i] = s / K; }
    const zs = equi(smooth(w, 3), nz).map(t => Z0 + (Z1 - Z0) * t);
    const Rs = zs.map(z => [[0, 1, ns], [1, 2, nt]].map(([a, b, n]) => { const Q = 48, q = [...Array(Q + 1)].map((_, i) => cast(ringPt(a + (b - a) * i / Q, z))), ww = new Float64Array(Q + 1); for (let i = 0; i <= Q; i++) { const j = Math.max(1, Math.min(Q - 1, i)), u = V.sub(q[j], q[j - 1]), v = V.sub(q[j + 1], q[j]); ww[i] = (V.len(u) + V.len(v)) / 2 + .07 * Math.min(.8, bend(u, v)); } return equi(smooth(ww, 2), n).map(t => a + (b - a) * t); }).reduce((s, r) => [...s, ...r.slice(1)]));
    for (let k = 0; k < 4; k++) { const c = Rs.map(r => [...r]); for (let i = 0; i <= nz; i++) for (let j = 1; j < nr; j++) { const a = c[Math.max(0, i - 1)][j], b = c[Math.min(nz, i + 1)][j]; Rs[i][j] = (a + b) * .25 + c[i][j] * .5; } }
    const add = D => { this.D.push(D); this.P.push(cast(D)); this.lock.push(0); return this.P.length - 1; }, G = zs.map((z, i) => Rs[i].map(r => add(ringPt(r, z))));
    const quad = (a, b, c, d) => { const P = this.P, d1 = V.len(V.sub(P[a], P[c])), d2 = V.len(V.sub(P[b], P[d])); d1 < d2 ? this.T.push([a, b, c, 'paint'], [a, c, d, 'paint']) : this.T.push([a, b, d, 'paint'], [b, c, d, 'paint']); };
    for (let i = 0; i < nz; i++) for (let j = 0; j < nr; j++) quad(G[i][j], G[i][j + 1], G[i + 1][j + 1], G[i + 1][j]);
    for (const [gi, z] of [[0, Z0], [nz, Z1]]) { const R = Rs[gi], C = [...Array(ns + 1)].map((_, j) => [...Array(nt + 1)].map((_, k) => k === 0 ? G[gi][j] : j === ns ? G[gi][ns + k] : add([X1 * (2 - R[ns + k]), Y0 + (Y1 - Y0) * R[j], z]))); for (let j = 0; j < ns; j++) for (let k = 0; k < nt; k++) quad(C[j][k], C[j][k + 1], C[j + 1][k + 1], C[j + 1][k]); }
  }
  /** conforming subdivision wherever the surface bends too much between neighbouring vertices */
  refine(deg, minLen) {
    const { D, P, lock } = this, N = P.map(p => this.normal(p)), cs = Math.cos(deg * Math.PI / 180), mid = new Map(), out = [], ek = (a, b) => a < b ? a * 1e6 + b : b * 1e6 + a, seen = new Set();
    for (const q of this.T) for (let k = 0; k < 3; k++) { const a = q[k], b = q[(k + 1) % 3], e = ek(a, b); if (seen.has(e)) continue; seen.add(e); if (V.dot(N[a], N[b]) < cs && V.len(V.sub(P[a], P[b])) > minLen * 2) { const d = V.mix(D[a], D[b], .5), p = this.cast(d); if (D[a][0] < 1e-7 && D[b][0] < 1e-7) d[0] = 0; D.push(d); P.push(p); lock.push(0); mid.set(e, P.length - 1); } }
    for (const [a, b, c, m] of this.T) { const x = mid.get(ek(a, b)), y = mid.get(ek(b, c)), z = mid.get(ek(c, a)), n = (x !== undefined) + (y !== undefined) + (z !== undefined);
      if (!n) out.push([a, b, c, m]); else if (n === 3) out.push([a, x, z, m], [x, b, y, m], [z, y, c, m], [x, y, z, m]);
      else { let A = a, B = b, C = c, X = x, Y = y, Z = z; if (n === 1) { while (X === undefined) [A, B, C, X, Y, Z] = [B, C, A, Y, Z, X]; out.push([A, X, C, m], [X, B, C, m]); } else { while (Z !== undefined) [A, B, C, X, Y, Z] = [B, C, A, Y, Z, X]; /* X on AB, Y on BC */ out.push([X, B, Y, m]); V.len(V.sub(P[A], P[Y])) < V.len(V.sub(P[X], P[C])) ? out.push([A, X, Y, m], [A, Y, C, m]) : out.push([A, X, C, m], [X, Y, C, m]); } } }
    this.T = out;
  }
  /** split the shell along f(p)=0; triangles of `from` with f<0 become material `to` */
  cut(f, to, from = ['paint'], snap = .22) {
    const { D, P, T, lock } = this, n0 = P.length, fv = new Float64Array(n0); for (let i = 0; i < n0; i++) fv[i] = f(P[i]) || 1e-9;
    const root = (a, b) => { let t0 = 0, t1 = 1, f0 = fv[a], f1 = fv[b], d, p, t; for (let i = 0; i < 7; i++) { t = t0 + (t1 - t0) * clamp(f0 / (f0 - f1), .04, .96); d = V.mix(D[a], D[b], t); p = this.cast(d); const g = f(p); if (Math.abs(g) < 1e-5) break; if (g * f0 > 0) { t0 = t; f0 = g; } else { t1 = t; f1 = g; } } return [t, d, p]; };
    const best = new Map(), seen = new Set(), ctr = i => D[i][0] < 1e-7, act = new Set(from);
    for (const q of T) if (act.has(q[3])) for (let k = 0; k < 3; k++) { let a = q[k], b = q[(k + 1) % 3]; if (fv[a] * fv[b] >= 0) continue; if (a > b) [a, b] = [b, a]; const key = a * 1e6 + b; if (seen.has(key)) continue; seen.add(key); const t = fv[a] / (fv[a] - fv[b]); for (const [v, o, s] of [[a, b, t], [b, a, 1 - t]]) if (s < snap && !lock[v] && !(ctr(v) && !ctr(o)) && (!best.has(v) || best.get(v)[1] > s)) best.set(v, [o, s]); }
    for (const [v, [o]] of best) { const [, d, p] = root(v, o); best.set(v, [o, 0, d, p]); } for (const [v, b] of best) { D[v] = b[2]; P[v] = b[3]; fv[v] = 0; lock[v] = 1; }
    const F = [...fv], cache = new Map(), mid = (a, b) => { const key = a < b ? a * 1e6 + b : b * 1e6 + a; if (cache.has(key)) return cache.get(key); if (a > b) [a, b] = [b, a]; const [, d, p] = root(a, b); D.push(d); P.push(p); lock.push(1); F.push(0); cache.set(key, P.length - 1); return P.length - 1; }, out = [];
    for (const q of T) { const m = q[3], s = [F[q[0]], F[q[1]], F[q[2]]], ne = s.some(v => v < 0), po = s.some(v => v > 0); if (!ne || !po) { out.push(ne && act.has(m) ? [q[0], q[1], q[2], to] : q); continue; }
      const A = [], B = []; for (let k = 0; k < 3; k++) { const a = q[k], b = q[(k + 1) % 3]; if (F[a] <= 0) A.push(a); if (F[a] >= 0) B.push(a); if (F[a] * F[b] < 0) { const c = mid(a, b); A.push(c); B.push(c); } }
      for (const [L, mm] of [[A, act.has(m) ? to : m], [B, m]]) for (let k = 1; k < L.length - 1; k++) out.push([L[0], L[k], L[k + 1], mm]); }
    this.T = out;
  }
  /** ordered boundary chains of a material region, each {idx,closed} */
  loops(mat) {
    const cnt = new Map(); for (const q of this.T) if (q[3] === mat) for (let k = 0; k < 3; k++) { const a = Math.min(q[k], q[(k + 1) % 3]), b = Math.max(q[k], q[(k + 1) % 3]), key = a * 1e6 + b; cnt.set(key, (cnt.get(key) ?? 0) + 1); }
    const adj = new Map(), L = (a, b) => { if (!adj.has(a)) adj.set(a, []); adj.get(a).push(b); }; for (const [k, c] of cnt) if (c === 1) { const a = Math.floor(k / 1e6), b = k % 1e6; if (this.D[a][0] < 1e-7 && this.D[b][0] < 1e-7) continue; L(a, b); L(b, a); }
    const used = new Set(), res = [], starts = [...adj.keys()].sort((a, b) => adj.get(a).length - adj.get(b).length);
    for (const s of starts) { if (used.has(s)) continue; const c = [s]; used.add(s); let cur = s, nx; while ((nx = adj.get(cur).find(v => !used.has(v))) !== undefined) { c.push(nx); used.add(nx); cur = nx; } if (c.length > 2) res.push({ idx: c, closed: adj.get(cur).includes(s) && adj.get(s).length > 1 }); }
    return res;
  }
  /** mesh of one region (optionally displaced), vertices welded */
  region(mat, disp) {
    const map = new Map(), m = { p: [], n: [], t: [] }, id = v => { if (map.has(v)) return map.get(v); const N = this.normal(this.P[v]); m.p.push(disp ? disp(this.P[v], N) : this.P[v]); m.n.push(N); map.set(v, m.p.length - 1); return m.p.length - 1; };
    for (const q of this.T) if (q[3] === mat) { const g = V.cross(V.sub(this.P[q[1]], this.P[q[0]]), V.sub(this.P[q[2]], this.P[q[0]])); if (V.len(g) < 1e-9) continue; const a = id(q[0]), b = id(q[1]), c = id(q[2]), nn = V.add(V.add(m.n[a], m.n[b]), m.n[c]); m.t.push(V.dot(g, nn) < 0 ? [a, c, b] : [a, b, c]); }
    return m;
  }
  /** ray-march the finished shape along an axis. view: front|rear (x,y) side (z,y) top (x,z); returns {p,n} or null */
  proj(view, a, b) {
    const F = this.F, [d, o] = view === 'front' ? [[0, 0, -1], [a, b, 3.2]] : view === 'rear' ? [[0, 0, 1], [a, b, -3.2]] : view === 'side' ? [[-1, 0, 0], [1.5, b, a]] : [[0, -1, 0], [a, Math.max(2.4, this.outer[2] + .3), b]];
    const at = t => F(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t);
    for (let t = 0; t < 6.4; t += .012) if (at(t) < 0) { let lo = t - .012, hi = t; for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; at(m) < 0 ? hi = m : lo = m; } const p = V.add(o, d, hi); return { p, n: this.normal(p) }; }
    return null;
  }
  ao(p, n) { let s = 0, w = 1; for (const h of [.03, .07, .14, .26]) { s += w * Math.max(0, h - this.F(p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h)) / h; w *= .75; } return clamp(1 - .42 * s, .12, 1); }
}
const smooth = (w, k) => { for (; k--;) { const c = [...w]; for (let i = 0; i < w.length; i++) w[i] = (c[Math.max(0, i - 1)] + 2 * c[i] + c[Math.min(w.length - 1, i + 1)]) / 4; } return w; };
/** n+1 parameters in 0..1 equidistributing density w; a floor keeps spacing sane */
function equi(w, n) { const M = w.length - 1, mean = w.reduce((a, b) => a + b, 0) / (M + 1), C = [0]; for (let i = 0; i < M; i++) C.push(C[i] + Math.max(mean * .35, (w[i] + w[i + 1]) / 2)); const out = []; let j = 0; for (let i = 0; i <= n; i++) { const t = C[M] * i / n; while (j < M - 1 && C[j + 1] < t) j++; out.push(clamp((j + (t - C[j]) / (C[j + 1] - C[j])) / M)); } out[0] = 0; out[n] = 1; return out; }
