// Geometry kit for the Texas track (the one America uses, with dusk added). Everything static goes into ONE mesh sorted by position on the lap; only the stretch around the player is drawn (one draw call).
// Moving things (flags, people, aircraft, balloons) use the same material with joint data, so all of them are one draw as well. Leaves, crops and flowers are a third mesh with cut-out pictures.
import * as THREE from 'three'; import { fogUniforms } from '../../lib/atmosphere.js'; import { SUN } from './sky.js'; import { LI } from './tex.js';
const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
export const hex = h => typeof h === 'string' ? (h.length === 4 ? h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3] : 0, [1, 3, 5].map(i => lin(parseInt(h.slice(i, i + 2), 16) / 255))) : h;
export const pick = (R, a) => a[R() * a.length | 0], freeze = m => { m.updateMatrix(); m.matrixAutoUpdate = false; return m; };
/** material: texture layer, colour, own light */
export const m = (layer, c = '#fff', e = 0) => ({ k: LI[layer], c: hex(c), e });
const enc = l => Math.min(255, Math.sqrt(l / 4) * 255 + .5) | 0, V = (x, y, z) => [x, y, z];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export { add, sub, cross, nrm };
const I3 = { o: [0, 0, 0], X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1] };
export class Kit {
  constructor(track, { anim = false } = {}) { this.t = track; this.amb = [0, 0, 0]; this.anim = anim; this.ch = []; this.far = false; this.sun = 1; this.J = null; this.glows = []; this.M = I3; }
  /* ---- frames: local x right, y up, z towards the oncoming player ---- */
  /** start an object with frame M at s metres along the lap */
  use(M, s) { this.M = M; this.ch.push(this.C = { s: this.t.wrap(s), far: this.far, p: [], n: [], u: [], c: [], l: [], j: [], i: [] }); return this; }
  /** frame on the road surface (follows banking) */
  road(s, d = 0, h = 0, flat = false) { const f = this.t.frame(s); const R = f.right.toArray(), U = f.up.toArray(), T = f.tan.toArray(), o = add(add(f.pos.toArray(), R, d), U, h); if (!flat) return { o, X: R, Y: U, Z: [-T[0], -T[1], -T[2]] }; const Z = nrm([-T[0], 0, -T[2]]); return { o, X: cross([0, 1, 0], Z), Y: [0, 1, 0], Z }; }
  /** upright frame beside the road, local +z facing the road */
  face(s, d, h = 0, turn = 0) { const f = this.t.frame(s), q = -Math.sign(d) || 1, z = nrm([f.right.x * q, 0, f.right.z * q]), o = add(add(f.pos.toArray(), nrm([f.right.x, 0, f.right.z]), d), [0, 1, 0], h), c = Math.cos(turn), n = Math.sin(turn), x = cross([0, 1, 0], z), Z = add([z[0] * c, 0, z[2] * c], x, n); return { o, X: cross([0, 1, 0], Z), Y: [0, 1, 0], Z }; }
  /** the current frame moved and turned */
  sub(x, y, z, rx = 0, ry = 0, rz = 0, k = 1) { const M = this.M, e = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).elements, g = v => add(add(M.X.map(q => q * v[0]), M.Y, v[1]), M.Z, v[2]); return { o: this.w(x, y, z), X: g([e[0] * k, e[1] * k, e[2] * k]), Y: g([e[4] * k, e[5] * k, e[6] * k]), Z: g([e[8] * k, e[9] * k, e[10] * k]) }; }
  in(M, f) { const o = this.M; this.M = M; f(); this.M = o; return this; }
  w(x, y, z) { const M = this.M; return [M.o[0] + M.X[0] * x + M.Y[0] * y + M.Z[0] * z, M.o[1] + M.X[1] * x + M.Y[1] * y + M.Z[1] * z, M.o[2] + M.X[2] * x + M.Y[2] * y + M.Z[2] * z]; }
  dir(x, y, z) { const M = this.M; return [M.X[0] * x + M.Y[0] * y + M.Z[0] * z, M.X[1] * x + M.Y[1] * y + M.Z[1] * z, M.X[2] * x + M.Y[2] * y + M.Z[2] * z]; }
  /** joint for the vertices that follow: turn round axis at (x,y,z), amp radians * sin(speed t + phase); spin = turn for ever; bob metres. mv = mover number */
  joint(o = null) { if (!o) { this.J = null; return this; } const p = this.w(...(o.at ?? [0, 0, 0])), a = nrm(this.dir(...(o.axis ?? [0, 0, 1]))); this.J = [...p, o.mv ?? 0, ...a, o.amp ?? 0, o.phase ?? 0, o.speed ?? 1, o.bob ?? 0, o.spin ?? 0]; return this; }
  /* ---- vertices ---- */
  v(x, y, z, nx, ny, nz, u, v, m) { const C = this.C, p = this.w(x, y, z), n = nrm(this.dir(nx, ny, nz)); C.p.push(p[0], p[1], p[2]); C.n.push(n[0] * 127, n[1] * 127, n[2] * 127, m.k); C.u.push(u, v); C.c.push(Math.min(255, m.c[0] * 255), Math.min(255, m.c[1] * 255), Math.min(255, m.c[2] * 255), Math.min(255, m.e * 25)); const A = m.a ?? this.amb; C.l.push((m.s ?? this.sun) * 255, enc(A[0]), enc(A[1]), enc(A[2])); if (this.anim) C.j.push(...(this.J ?? [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])); return C.p.length / 3 - 1; }
  /** bl, br, tr, tl seen from outside; uv in repeats */
  quad(a, b, c, d, m, uv = [0, 0, 1, 1], N = null) { N ??= nrm(cross(sub(c, a), sub(d, b))); const o = this.v(...a, ...N, uv[0], uv[1], m); this.v(...b, ...N, uv[2], uv[1], m); this.v(...c, ...N, uv[2], uv[3], m); this.v(...d, ...N, uv[0], uv[3], m); this.C.i.push(o, o + 1, o + 2, o, o + 2, o + 3); return this; }
  tri(a, b, c, m, ua = [0, 0], ub = [1, 0], uc = [.5, 1]) { const N = nrm(cross(sub(b, a), sub(c, a))), o = this.v(...a, ...N, ...ua, m); this.v(...b, ...N, ...ub, m); this.v(...c, ...N, ...uc, m); this.C.i.push(o, o + 1, o + 2); return this; }
  /** wall facing +z; S metres per repeat, 0 = once */
  wall(x, y, z, w, h, m, S = 0) { return this.quad([x, y, z], [x + w, y, z], [x + w, y + h, z], [x, y + h, z], m, [0, 0, S ? w / S : 1, S ? h / S : 1], [0, 0, 1]); }
  /** x,z centre, y bottom. faces f b l r t u; bev = chamfer of the top edge */
  box(x, y, z, w, h, d, m, { S = 4, faces = 'fblrtu', top = m } = {}) { const X = w / 2, Z = d / 2, uw = w / S, ud = d / S, uh = h / S, x0 = x - X, x1 = x + X, z0 = z - Z, z1 = z + Z, y1 = y + h; for (const f of faces) f === 'f' ? this.quad([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], m, [0, 0, uw, uh], [0, 0, 1]) : f === 'b' ? this.quad([x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], m, [0, 0, uw, uh], [0, 0, -1]) : f === 'r' ? this.quad([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], m, [0, 0, ud, uh], [1, 0, 0]) : f === 'l' ? this.quad([x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], m, [0, 0, ud, uh], [-1, 0, 0]) : f === 't' ? this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top, [0, 0, uw, ud], [0, 1, 0]) : this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], m, [0, 0, uw, ud], [0, -1, 0]); return this; }
  /** surface of revolution about the local y axis; prof [[r,y],...] bottom to top; m may be a list, one per band */
  lathe(cx, cz, n, prof, m, { ru = 1, rv = 1, a0 = 0, arc = 6.28318, sq = 1, inside = false, hard = false } = {}) {
    const K = prof.length, len = [0]; for (let j = 1; j < K; j++) len.push(len[j - 1] + Math.hypot(prof[j][0] - prof[j - 1][0], prof[j][1] - prof[j - 1][1])); const T = len[K - 1] || 1, g = inside ? -1 : 1, many = Array.isArray(m);
    const nm = (j0, j1) => { const a = prof[j0], b = prof[j1], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1; return [dy / l * g, -dr / l * g]; }, put = (j, t, q, w, mm) => { const c = Math.cos(t), s = Math.sin(t); return this.v(cx + c * prof[j][0], prof[j][1], cz + s * prof[j][0] * sq, c * q[0], q[1], s * q[0], w * ru, len[j] / T * rv, mm); };
    if (many || hard) { for (let j = 0; j < K - 1; j++) { const q = nm(j, j + 1), mm = many ? m[j] : m; let o = -1; for (let k = 0; k <= n; k++) { const t = a0 - k / n * arc, i = put(j, t, q, k / n, mm); put(j + 1, t, q, k / n, mm); if (o < 0) o = i; } for (let k = 0; k < n; k++) { const e = o + k * 2; inside ? this.C.i.push(e, e + 3, e + 2, e, e + 1, e + 3) : this.C.i.push(e, e + 2, e + 3, e, e + 3, e + 1); } } return this; }
    let o = -1; for (let k = 0; k <= n; k++) { const t = a0 - k / n * arc; for (let j = 0; j < K; j++) { const i = put(j, t, nm(Math.max(0, j - 1), Math.min(K - 1, j + 1)), k / n, m); if (o < 0) o = i; } } for (let k = 0; k < n; k++) for (let j = 0; j < K - 1; j++) { const e = o + k * K + j, f = e + K; inside ? this.C.i.push(e, f + 1, f, e, e + 1, f + 1) : this.C.i.push(e, f, f + 1, e, f + 1, e + 1); } return this;
  }
  ball(x, y, z, r, m, n = 10, k = 6, sy = 1, o = {}) { const p = []; for (let j = 0; j <= k; j++) { const a = -Math.PI / 2 + Math.PI * j / k; p.push([Math.max(.001, Math.cos(a) * r), y + Math.sin(a) * r * sy]); } return this.lathe(x, z, n, p, m, o); }
  /** round bar; r1 = end radius */
  bar(p, q, r, m, n = 5, r1 = r, S = 2) { const t = nrm(sub(q, p)), L = Math.hypot(...sub(q, p)), a = nrm(cross(t, Math.abs(t[1]) > .95 ? [1, 0, 0] : [0, 1, 0])), b = cross(t, a), o = this.C.p.length / 3; for (let k = 0; k <= n; k++) { const g = k / n * 6.28318, c = Math.cos(g), s = Math.sin(g), N = [0, 1, 2].map(i => a[i] * c + b[i] * s); this.v(...add(p, N, r), ...N, k / n, 0, m); this.v(...add(q, N, r1), ...N, k / n, L / S, m); } for (let k = 0; k < n; k++) { const e = o + k * 2; this.C.i.push(e, e + 3, e + 1, e, e + 2, e + 3); } return this; }
  path(P, r, m, n = 5) { for (let i = 0; i < P.length - 1; i++) this.bar(P[i], P[i + 1], r, m, n); return this; }
  /** closed can along two points with domed ends */
  can(p, q, r, m, n = 12, { cap = m, dome = .35, ru = 2, rv = 1 } = {}) { const t = nrm(sub(q, p)), L = Math.hypot(...sub(q, p)), a = nrm(cross(Math.abs(t[1]) > .95 ? [1, 0, 0] : [0, 1, 0], t)), b = cross(t, a), M = this.M, F = { o: this.w(...p), X: this.dir(...a), Y: this.dir(...t), Z: this.dir(...cross(a, t)) }; this.M = F; const d = r * dome; this.lathe(0, 0, n, [[r, 0], [r, L]], m, { ru, rv }); this.lathe(0, 0, n, [[.01, -d], [r * .55, -d * .82], [r * .88, -d * .4], [r, 0]], cap, { ru }); this.lathe(0, 0, n, [[r, L], [r * .88, L + d * .4], [r * .55, L + d * .82], [.01, L + d]], cap, { ru }); this.M = M; return this; }
  /** ring around the local z axis */
  torus(x, y, z, R, r, m, n = 24, k = 6, { a0 = 0, a1 = 6.28318, ru = 8, rv = 1, sx = 1 } = {}) { const o = this.C.p.length / 3; for (let i = 0; i <= n; i++) { const t = a0 + (a1 - a0) * i / n, c = Math.cos(t), s = Math.sin(t); for (let j = 0; j <= k; j++) { const g = j / k * 6.28318, cg = Math.cos(g), sg = Math.sin(g); this.v(x + (R + r * cg) * c, y + (R + r * cg) * s, z + r * sg * sx, cg * c, cg * s, sg, i / n * ru, j / k * rv, m); } } for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = o + i * (k + 1) + j, b = a + k + 1; this.C.i.push(a, b + 1, a + 1, a, b, b + 1); } return this; }
  /** open lattice beam between two points, w across. lite = only what reads from afar */
  truss(p, q, w, m, { bays = 0, r = .16, lite = false } = {}) { const t = sub(q, p), L = Math.hypot(...t), d = nrm(t), a = nrm(cross(d, Math.abs(d[1]) > .95 ? [1, 0, 0] : [0, 1, 0])), b = cross(d, a), n = bays || Math.max(1, Math.round(L / w)), P = (i, k) => add(add(add(p, d, L * i / n), a, (k === 0 || k === 3 ? -1 : 1) * w / 2), b, (k < 2 ? -1 : 1) * w / 2), N = lite ? 3 : 4; for (let k = 0; k < 4; k++) this.bar(P(0, k), P(n, k), r, m, N); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const e = (k + 1) % 4; this.bar(i % 2 ? P(i, k) : P(i, e), i % 2 ? P(i + 1, e) : P(i + 1, k), r * .6, m, 3); if (!lite) this.bar(P(i, k), P(i, e), r * .6, m, 3); } return this; }
  /** soft light sprite: size in metres, blink per second */
  glow(x, y, z, c, size = 1, g = 1, blink = 0) { this.glows.push([...this.w(x, y, z), c[0] * g, c[1] * g, c[2] * g, size, blink]); return this; }
  /** smooth surface from rows of points. m = material or (i,j) => material; closed = rows are rings. out: 1 / -1 picks the visible side, 0 = work it out (closed bodies) */
  grid(rows, m, { closed = false, uv = null, out = 1, su = 1, sv = 1, caps = false } = {}) {
    const nr = rows.length, n = rows[0].length, nc = closed ? n : n - 1, N = rows.map(r => r.map(() => [0, 0, 0])); let vol = 0;
    const tri = (a, b, c) => { const p = rows[a[0]][a[1]], q = rows[b[0]][b[1]], r = rows[c[0]][c[1]], x = cross(sub(q, p), sub(r, p)); vol += x[0] * p[0] + x[1] * p[1] + x[2] * p[2]; for (const e of [a, b, c]) { const t = N[e[0]][e[1]]; t[0] += x[0]; t[1] += x[1]; t[2] += x[2]; } };
    for (let i = 0; i < nr - 1; i++) for (let j = 0; j < nc; j++) { const k = (j + 1) % n; tri([i, j], [i, k], [i + 1, k]); tri([i, j], [i + 1, k], [i + 1, j]); }
    if (!out) { const c0 = rows[0].reduce((s, p) => add(s, p, 1 / n), [0, 0, 0]); let v = 0; for (let i = 0; i < nr - 1; i++) for (let j = 0; j < nc; j++) { const k = (j + 1) % n, p = sub(rows[i][j], c0), q = sub(rows[i][k], c0), r = sub(rows[i + 1][k], c0), t = sub(rows[i + 1][j], c0); const d = (a, b, c) => { const x = cross(b, c); return a[0] * x[0] + a[1] * x[1] + a[2] * x[2]; }; v += d(p, q, r) + d(p, r, t); } out = v >= 0 ? 1 : -1; }
    const o = this.C.p.length / 3, w = closed ? n + 1 : n; for (let i = 0; i < nr; i++) for (let j = 0; j < w; j++) { const k = j % n, q = N[i][k], l = Math.hypot(...q) || 1, u = uv ? uv(i, j) : [j / (w - 1) * su, i / (nr - 1) * sv]; this.v(...rows[i][k], q[0] / l * out, q[1] / l * out, q[2] / l * out, u[0], u[1], typeof m === 'function' ? m(i, k) : m); }
    for (let i = 0; i < nr - 1; i++) for (let j = 0; j < w - 1; j++) { const a = o + i * w + j, b = a + 1, c = a + w + 1, d = a + w; out > 0 ? this.C.i.push(a, b, c, a, c, d) : this.C.i.push(a, c, b, a, d, c); }
    if (caps) for (const e of [0, nr - 1]) { const r = rows[e], c = r.reduce((s, p) => add(s, p, 1 / n), [0, 0, 0]), mm = typeof m === 'function' ? m(e, 0) : m; for (let j = 0; j < n; j++) { const a = r[j], b = r[(j + 1) % n]; if (Math.hypot(...sub(a, b)) < 1e-4) continue; (e === 0) === (out > 0) ? this.tri(b, a, c, mm) : this.tri(a, b, c, mm); } }
    return this;
  }
  /** ready-made mesh: rows of [x,y,z,nx,ny,nz,openness] ; quads dropped where skip(i,j) */
  mesh(rows, m, uvS = 12, skip = null) { const o = this.C.p.length / 3, w = rows[0].length, h = this.sun; for (const r of rows) for (const p of r) { this.sun = h * p[6]; this.v(p[0], p[1], p[2], p[3], p[4], p[5], (p[0] + p[2] * .6) / uvS, (p[1] + p[2] * .3) / uvS, typeof m === 'function' ? m(p) : m); } this.sun = h; for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < w - 1; j++) { if (skip?.(i, j)) continue; const a = o + i * w + j; this.C.i.push(a, a + 1, a + w + 1, a, a + w + 1, a + w); } return this; }
  /** lifting surface between a root and a tip section. each: [leading edge point, trailing edge point, thickness]; up = thickness direction. n points per side */
  wing(secs, up, m, { n = 4, cap = true } = {}) { const rows = secs.map(([a, b, th]) => { const r = []; for (let i = 0; i <= n; i++) { const t = i / n, h = th * Math.sqrt(t) * (1 - t) * 1.3; r.push(add(add(a, sub(b, a), t), up, h)); } for (let i = n - 1; i > 0; i--) { const t = i / n, h = th * Math.sqrt(t) * (1 - t) * 1.3; r.push(add(add(a, sub(b, a), t), up, -h)); } return r; }); return this.grid(rows, m, { closed: true, out: 0, caps: cap, su: 2 }); }
  /** egg-shaped blob: radii, optional turn about x (ry etc. through sub()) */
  egg(x, y, z, a, b, c, m, n = 12, k = 8) { const M = this.M; this.M = { o: this.w(x, y, z), X: M.X.map(v => v * a), Y: M.Y.map(v => v * b), Z: M.Z.map(v => v * c) }; const rows = []; for (let j = 0; j <= k; j++) { const t = -Math.PI / 2 + Math.PI * j / k, r = Math.max(.002, Math.cos(t)), row = []; for (let i = 0; i < n; i++) { const g = -i / n * 6.28318; row.push([Math.cos(g) * r, Math.sin(t), Math.sin(g) * r]); } rows.push(row); } const o = this.C.n.length; this.grid(rows, m, { closed: true }); const N = this.C.n, X = M.X, Y = M.Y, Z = M.Z; let q = o; for (const row of rows) for (let i = 0; i <= n; i++) { const p = row[i % n], e = [p[0] / a, p[1] / b, p[2] / c], v = nrm([0, 1, 2].map(h => X[h] * e[0] + Y[h] * e[1] + Z[h] * e[2])); N[q] = v[0] * 127; N[q + 1] = v[1] * 127; N[q + 2] = v[2] * 127; q += 4; } this.M = M; return this; }
  build(root, mat, name, { ahead = 700, behind = 50, cast = false, shadowAhead = 130 } = {}) {
    const L = this.t.length, near = this.ch.filter(c => c.i.length && !c.far).sort((a, b) => a.s - b.s), far = this.ch.filter(c => c.i.length && c.far), out = { tick() { } };
    const mesh = (list, nm) => { let nv = 0; for (const c of list) nv += c.p.length / 3; const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), U = new Float32Array(nv * 2), K = new Uint8Array(nv * 4), B = new Uint8Array(nv * 4), J = this.anim ? new Float32Array(nv * 12) : null, I = [], S = [], O = [0]; let o = 0; for (const c of list) { const k = c.p.length / 3; P.set(c.p, o * 3); N.set(c.n, o * 4); U.set(c.u, o * 2); K.set(c.c, o * 4); J?.set(c.j, o * 12); for (let i = 0; i < k; i++) { const q = (o + i) * 4; B[q] = c.l[i * 4 + 1]; B[q + 1] = c.l[i * 4 + 2]; B[q + 2] = c.l[i * 4 + 3]; B[q + 3] = c.l[i * 4]; } for (const i of c.i) I.push(i + o); o += k; S.push(c.s); O.push(I.length); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); { const n = new THREE.BufferAttribute(N, 4, true); g.setAttribute('normal', n); g.setAttribute('aN', n); } /* same buffer twice: .w carries the texture layer */ g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('aC', new THREE.BufferAttribute(K, 4, true)); g.setAttribute('aL', new THREE.BufferAttribute(B, 4, true)); if (J) { const ib = new THREE.InterleavedBuffer(J, 12); g.setAttribute('aJ', new THREE.InterleavedBufferAttribute(ib, 4, 0)); g.setAttribute('aX', new THREE.InterleavedBufferAttribute(ib, 4, 4)); g.setAttribute('aF', new THREE.InterleavedBufferAttribute(ib, 4, 8)); } return { g, I, S, O, nm }; };
    const fin = r => { r.g.setIndex(new THREE.BufferAttribute(new Uint32Array(r.I), 1)); const m = freeze(new THREE.Mesh(r.g, mat)); m.name = r.nm; m.receiveShadow = true; m.frustumCulled = false; root.add(m); return m; };
    if (near.length) { const r = mesh(near, name), win = windowed(r, L, ahead, behind), m = fin(r), g = r.g; let a, b = [0, Infinity]; if (cast) { m.castShadow = true; m.customDepthMaterial = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); m.customDepthMaterial.onBeforeCompile = q => { q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aL;').replace('#include <project_vertex>', '#include <project_vertex>\nif(aL.w<.2) gl_Position=vec4(2.,2.,2.,1.);'); }; /* rooms are lit by their own lamps: their walls cast nothing, so cars inside keep their shape */ m.onBeforeShadow = () => { if (a) g.setDrawRange(...a); }; m.onAfterShadow = () => g.setDrawRange(...b); } out.tick = s => { b = win(s); if (cast) a = win(s, shadowAhead, 45); g.setDrawRange(...b); m.visible = b[1] > 0; }; out.all = () => { a = null; b = [0, Infinity]; g.setDrawRange(...b); m.visible = true; }; out.mesh = m; out.tris = r.O.at(-1) / 3; out.max = () => { let k = 0; for (let s = 0; s < L; s += 20) k = Math.max(k, win(s)[1] / 3); return k; }; }
    if (far.length) out.far = fin(mesh(far, name + 'Far')); this.ch.length = 0; return out;
  }
}
/** repeats the first stretch at the end so the window never wraps. s -> [start, count] */
function windowed(r, L, ahead, behind) { const n = r.S.length, e = ahead + behind + 5; for (let k = 0; k < n && r.S[k] < e; k++) { for (let i = r.O[k]; i < r.O[k + 1]; i++) r.I.push(r.I[i]); r.S.push(r.S[k] + L); r.O.push(r.I.length); } const lb = x => { let a = 0, b = r.S.length; while (a < b) { const m = (a + b) >> 1; r.S[m] < x ? a = m + 1 : b = m; } return a; }; return (s, A = ahead, B = behind) => { const x = ((s - B) % L + L) % L, i = lb(x), j = lb(x + A + B); return [r.O[i], r.O[j] - r.O[i]]; }; }
/* ---- materials ---- */
export const MOVERS = 14;
/** uniforms shared by every material of the level */
export const shared = (tex, time) => ({ tA: { value: tex.a }, tB: { value: tex.b }, tL: { value: tex.leaf }, uT: time, uMv: { value: Array.from({ length: MOVERS }, () => new THREE.Matrix4()) }, uSun: { value: SUN }, uFlap: { value: new THREE.Vector4(0, .5, 0, 0) }, uHero: { value: new THREE.Vector4(0, -999, 0, 0) }, uDusk: { value: 0 } });
// joint modes in aF.w: > -50 spin (radians a second), -99 wing beat (aX.w = half span), -98 cloth: a flag waving from its pole (aX.w = length)
const ANIM = `attribute vec4 aJ,aX,aF; uniform mat4 uMv[${MOVERS}]; uniform vec4 uFlap; vec3 turn(vec3 v,vec3 k,float a){ float c=cos(a),s=sin(a); return v*c+cross(k,v)*s+k*dot(k,v)*(1.-c); }
void anim(inout vec3 p,inout vec3 n){ if(aF.w<-98.5){ float x=p.x-aJ.x, u=max(0.,abs(x)-.09)/aX.w, sg=sign(x), w=uFlap.x-u*1.25, a=uFlap.y*sin(w)*(.55+.6*u)+uFlap.z-.10*u; float L=u*aX.w; p.y+=L*sin(a); p.x=aJ.x+sg*(min(abs(x),.09)+L*cos(a)); float c=cos(a*1.15),s=sin(a*1.15)*sg; n=vec3(n.x*c-n.y*s,n.x*s+n.y*c,n.z); }
 else if(aF.w<-97.5){ vec3 q=p-aJ.xyz; float u=dot(q,aX.xyz)/aX.w; vec3 z=normalize(cross(aX.xyz,vec3(0.,1.,0.))); float w=u*7.5-uT*aF.y+aF.x+q.y*.12, am=aX.w*.085*smoothstep(0.,.35,u)*(1.+.3*sin(uT*.7+aF.x)); p+=z*am*sin(w)-vec3(0.,1.,0.)*aX.w*(.10*u*u+.02*u*sin(w*.7)); float d=am*cos(w)*7.5/aX.w; n=normalize(n-aX.xyz*d*dot(n,z)); }
 else { float a=aF.w*uT+aX.w*sin(aF.y*uT+aF.x); if(a!=0.){ p=turn(p-aJ.xyz,aX.xyz,a)+aJ.xyz; n=turn(n,aX.xyz,a); } } if(aF.w>-97.) p.y+=aF.z*sin(uT*1.3+aF.x*1.7); int m=int(aJ.w+.5); if(m>0){ p=(uMv[m]*vec4(p,1.)).xyz; n=normalize(mat3(uMv[m])*n+vec3(0.,1e-5,0.)); } }`;
const VP = anim => `attribute vec4 aC,aL,aN; varying vec3 vU; varying vec4 vC,vL; uniform float uT; uniform vec4 uHero; ${anim ? ANIM : ''}
 vec3 heroL(vec3 p,vec3 n){ vec3 h=uHero.xyz-p; float d=dot(h,h); return vec3(1.,.52,.2)*uHero.w*(.35+.65*max(0.,dot(n,h)/sqrt(d+1.)))*1600./(1600.+d); }`;
const VB = `vU=vec3(uv,floor(aN.w*127.+.5)); vC=vec4(aC.rgb,aC.a*10.2); vL=vec4(aL.rgb*aL.rgb*4.,aL.a);`;
/** quick light for phones: golden sun + sky above + warm ground */
export const LOWLIGHT = `uniform float uDusk; vec3 lowL(vec3 n,float o){ float s=max(0.,dot(n,uSun)); return mix(vec3(1.,.70,.42),vec3(1.,.42,.30),uDusk)*s*(2.35-1.55*uDusk)*o+mix(mix(vec3(.44,.33,.27),vec3(.52,.52,.72),n.y*.5+.5),mix(vec3(.24,.18,.24),vec3(.30,.30,.56),n.y*.5+.5),uDusk)*(.35+.65*o)+vec3(.26,.16,.13)*(1.-.5*uDusk)*max(0.,-dot(n,uSun))*o; }`;
export function hullMaterial(U, quality, anim = false) {
  if (quality === 'low') return new THREE.ShaderMaterial({ fog: true, uniforms: { ...fogUniforms(), ...U }, vertexShader: VP(anim) + `uniform vec3 uSun; varying vec3 vI; ${LOWLIGHT}
#include <fog_pars_vertex>
void main(){ ${VB} vec3 p=position,n=normalize(aN.xyz); ${anim ? 'anim(p,n);' : ''} vI=vL.rgb+lowL(n,vL.a)+heroL(p,n); vec4 mvPosition=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`, fragmentShader: `precision highp sampler2DArray; uniform sampler2DArray tA; varying vec3 vU,vI; varying vec4 vC,vL;
#include <common>
#include <fog_pars_fragment>
void main(){ vec4 t=texture(tA,vU); vec3 a=t.rgb*vC.rgb; gl_FragColor=vec4(a*vI+a*t.a*vC.a,1.);
#include <fog_fragment>
}` });
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 }); m.customProgramCacheKey = () => 'txHull' + anim + quality;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VP(anim)}`).replace('#include <beginnormal_vertex>', `vec3 transformed=vec3(position),objectNormal=normalize(aN.xyz); ${VB} ${anim ? 'anim(transformed,objectNormal);' : ''} vL.rgb+=heroL(transformed,objectNormal);`).replace('#include <begin_vertex>', '');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray tA,tB; varying vec3 vU; varying vec4 vC,vL; vec4 tx,tb;')
      .replace('#include <map_fragment>', 'tx=texture(tA,vU); tb=texture(tB,vU); diffuseColor.rgb=tx.rgb*vC.rgb;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=tb.g;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=tb.b;')
      .replace('#include <normal_fragment_maps>', `{ vec3 P=-vViewPosition,sx=dFdx(P),sy=dFdy(P),r1=cross(sy,normal),r2=cross(normal,sx); float det=dot(sx,r1),h=tb.r; vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2)*.07; float k=1.-smoothstep(20.,90.,vViewPosition.z); normal=normalize(abs(det)*normal-g*k); }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance=diffuseColor.rgb*(tx.a*vC.a);').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n float so=smoothstep(.1,.6,vL.a); reflectedLight.directDiffuse*=so; reflectedLight.directSpecular=min(reflectedLight.directSpecular*so,vec3(2.5)); float oc=.12+.88*vL.a; reflectedLight.indirectDiffuse*=oc; reflectedLight.indirectSpecular*=oc; reflectedLight.indirectDiffuse+=diffuseColor.rgb*vL.rgb;`);
  }; return m;
}
/** leaves, blossom, crops, grass: cut-out cards, lit softly from both sides, swaying (aC.a*10 = how far) */
export function leafMaterial(U, quality) {
  const low = quality === 'low', sway = `vec3 p=position; { float w=aC.a*1.2; p.xz+=w*vec2(sin(uT*1.7+position.x*.13+position.z*.11),cos(uT*1.3+position.z*.17))*.5; }`;
  if (low) return new THREE.ShaderMaterial({ fog: true, side: THREE.DoubleSide, uniforms: { ...fogUniforms(), ...U }, vertexShader: `attribute vec4 aC,aL,aN; varying vec3 vU,vI; uniform float uT; uniform vec3 uSun; ${LOWLIGHT}
#include <fog_pars_vertex>
void main(){ vU=vec3(uv,floor(aN.w*127.+.5)); ${sway} vec3 n=normalize(aN.xyz); vI=aC.rgb*(lowL(normalize(n+uSun*.45),aL.a)*.95); vec4 mvPosition=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`, fragmentShader: `precision highp sampler2DArray; uniform sampler2DArray tL; varying vec3 vU,vI;
#include <common>
#include <fog_pars_fragment>
void main(){ vec4 t=texture(tL,vU); if(t.a<.42) discard; gl_FragColor=vec4(t.rgb*vI,1.);
#include <fog_fragment>
}` });
  const m = new THREE.MeshStandardMaterial({ roughness: .85, side: THREE.DoubleSide, envMapIntensity: .9 }); m.customProgramCacheKey = () => 'txLeaf' + quality;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC,aL,aN; varying vec3 vU,vK; varying float vO; uniform float uT;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(aN.xyz); vU=vec3(uv,floor(aN.w*127.+.5)); vK=aC.rgb; vO=aL.a;').replace('#include <begin_vertex>', sway + ' vec3 transformed=p;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray tL; uniform vec3 uSun; uniform float uDusk; varying vec3 vU,vK; varying float vO;').replace('#include <map_fragment>', 'vec4 tx=texture(tL,vU); float cut=.42; tx.a=(tx.a-cut)/max(fwidth(tx.a),.0001)+.5; if(tx.a<.5) discard; diffuseColor.rgb=tx.rgb*vK;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
 { vec3 V=normalize(vViewPosition), S=normalize((viewMatrix*vec4(uSun,0.)).xyz); float sh=1.;
 #if NUM_DIR_LIGHT_SHADOWS > 0
  sh=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowIntensity,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]);
 #endif
  reflectedLight.directSpecular*=.25; reflectedLight.directDiffuse*=vO; reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.66,.36)*(1.-.6*uDusk)*(.30+.9*pow(max(0.,-dot(V,S)),3.))*vO*(.25+.75*sh); reflectedLight.indirectDiffuse*=.35+.65*vO; reflectedLight.indirectSpecular*=.3*vO; }`); };
  return m;
}
