// The lie of the land: route, zones, creek, railway line and the terrain height function. No rendering here.
import * as THREE from 'three'; import { fbm, noise2, ridged, smoothstep, clamp, lerp } from '../../lib/noise.js';
/** zones as lap fractions */
export const Z = { town0: .895, town1: .098, rail0: .012, rail1: .425, valley0: .262, ford: .2925, valley1: .325, herd0: .355, herd1: .53, pine0: .545, camp: .625, pine1: .715, ranch0: .735, ranch1: .865 };
export const WATER = -2.05, POND = { x: 318, z: 330, r: 52 };
const C = [[410, 0, 150], [655, 335, 150], [520, 655, 135], [120, 600, 210], [-165, 765, 130], [-545, 620, 130], [-610, 215, 130], [-420, 0, 120]];
const Y = [[0, 0], [.1, 0], [.2, 5.2], [.243, 4.4], [.286, -2.2], [.299, -2.2], [.36, 1.6], [.47, 2.4], [.56, 11], [.64, 17], [.70, 14.5], [.79, 5], [.865, .6], [.9, 0], [1, 0]];
const key = (K, f) => { for (let i = 0; i < K.length - 1; i++) if (f <= K[i + 1][0]) { const t = clamp((f - K[i][0]) / (K[i + 1][0] - K[i][0])), k = t * t * (3 - 2 * t); return K[i][1] + (K[i + 1][1] - K[i][1]) * k; } return K.at(-1)[1]; };
export { key };
/** polygon with rounded corners -> evenly spaced, smoothed control points starting at the origin, heading +x */
export function route() {
  const raw = [], n = C.length, push = (x, z) => { const l = raw.at(-1); if (!l || Math.hypot(l[0] - x, l[1] - z) > 1e-3) raw.push([x, z]); };
  for (let i = 0; i < n; i++) {
    const a = C[(i + n - 1) % n], b = C[i], c = C[(i + 1) % n], r = b[2]; let ux = a[0] - b[0], uz = a[1] - b[1], vx = c[0] - b[0], vz = c[1] - b[1]; const lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz); ux /= lu; uz /= lu; vx /= lv; vz /= lv;
    const g = Math.acos(clamp(ux * vx + uz * vz, -1, 1)), t = r / Math.tan(g / 2), mx = ux + vx, mz = uz + vz, ml = Math.hypot(mx, mz), q = r / Math.sin(g / 2), cx = b[0] + mx / ml * q, cz = b[1] + mz / ml * q;
    const a0 = Math.atan2(b[1] + uz * t - cz, b[0] + ux * t - cx); let da = Math.atan2(b[1] + vz * t - cz, b[0] + vx * t - cx) - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    for (let k = 0; k <= 16; k++) push(cx + Math.cos(a0 + da * k / 16) * r, cz + Math.sin(a0 + da * k / 16) * r);
  }
  const P = []; let acc = 0; for (let i = 0; i < raw.length; i++) { const p = raw[i], q = raw[(i + 1) % raw.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); while (acc < l) { P.push([p[0] + (q[0] - p[0]) * acc / l, p[1] + (q[1] - p[1]) * acc / l]); acc += 8; } acc -= l; }
  const N = P.length; let s = P; for (let k = 0; k < 24; k++) s = s.map((p, i) => { const a = s[(i + N - 1) % N], b = s[(i + 1) % N]; return [(a[0] + b[0] + 2 * p[0]) / 4, (a[1] + b[1] + 2 * p[1]) / 4]; });
  let k = 0, bd = 1e9; s.forEach((p, i) => { const d = Math.hypot(p[0], p[1]); if (d < bd) { bd = d; k = i; } }); s = [...s.slice(k), ...s.slice(0, k)];
  const out = []; for (let i = 0; i < N - 2; i += 4) out.push([+s[i][0].toFixed(2), +key(Y, i / N).toFixed(2), +s[i][1].toFixed(2)]); return out;
}
const CREEK = [[1500, 250], [1180, 330], [980, 400], [790, 455], [600, 492], [500, 470], [420, 400], [POND.x + 20, POND.z + 20]];
/** the railway keeps to the left of the road: metres left of centre and rail height, by lap fraction */
const OFF = [[0, 74], [.075, 66], [.135, 27], [.262, 27], [.30, 41], [.34, 46], [.385, 110], [.43, 215]], RY = [[0, 1.1], [.11, 1.1], [.2, 6.7], [.26, 9.4], [.36, 9.4], [.43, 7]];
export class Land {
  constructor(track) {
    this.t = track; this.L = track.length; const n = this.n = 220; this.p = []; for (let i = 0; i < n; i++) { const q = track.at(i / n * this.L); this.p.push([q.x, q.z, q.y]); }
    this.cr = []; const cc = new THREE.CatmullRomCurve3(CREEK.map(([x, z]) => new THREE.Vector3(x, 0, z))); for (let i = 0; i <= 90; i++) { const q = cc.getPointAt(i / 90); this.cr.push([q.x, q.z]); }
    // rail table, even spacing along the line
    const a = [], v = new THREE.Vector3(); for (let i = 0; i <= 900; i++) { const f = lerp(Z.rail0, Z.rail1, i / 900); this.railF(f, v); a.push([v.x, v.y, v.z, f]); } this.rail = [a[0]]; this.rlen = 0; let acc = 0; const st = this.rst = 2; for (let i = 1; i < a.length; i++) { const p = a[i - 1], q = a[i], l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); let o = st - acc; while (o <= l) { const t = o / l; this.rail.push(p.map((x, j) => x + (q[j] - x) * t)); o += st; } acc = (acc + l) % st; } this.rlen = (this.rail.length - 1) * st;
    this.rg = new Map(); this.rail.forEach((r, i) => { const k = Math.floor(r[0] / 40) * 9973 + Math.floor(r[2] / 40); (this.rg.get(k) ?? this.rg.set(k, []).get(k)).push(i); });
  }
  railF(f, out) { const s = f * this.L, F = this.t.frame(s), o = key(OFF, f), l = Math.hypot(F.right.x, F.right.z); return out.set(F.pos.x - F.right.x / l * o, key(RY, f), F.pos.z - F.right.z / l * o); }
  /** point u metres along the railway */
  railAt(u, out) { const f = clamp(u / this.rst, 0, this.rail.length - 1.001), i = f | 0, t = f - i, a = this.rail[i], b = this.rail[i + 1]; return out.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t); }
  /** metres along the railway level with lap fraction f */
  railU(f) { let i = 0, j = this.rail.length - 1; while (j - i > 1) { const m = (i + j) >> 1; this.rail[m][3] <= f ? i = m : j = m; } return (i + clamp((f - this.rail[i][3]) / (this.rail[j][3] - this.rail[i][3] || 1))) * this.rst; }
  nearRail(x, z) { let b = 1e9, k = -1; const cx = Math.floor(x / 40), cz = Math.floor(z / 40); for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) { const L = this.rg.get((cx + a) * 9973 + cz + c); if (L) for (const i of L) { const r = this.rail[i], d = (r[0] - x) ** 2 + (r[2] - z) ** 2; if (d < b) { b = d; k = i; } } } return k < 0 ? null : { d: Math.sqrt(b), i: k, y: this.rail[k][1], f: this.rail[k][3] }; }
  near(x, z) {
    let w = 0, y = 0, b = 1e18, k = 0; for (let i = 0; i < this.n; i++) { const p = this.p[i], d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < b) { b = d; k = i; } const q = 1 / (d * d + 2e5); w += q; y += p[2] * q; }
    let bd = Math.sqrt(b), f = k / this.n; for (const o of [-1, 1]) { const a = this.p[k], c = this.p[(k + o + this.n) % this.n], ux = c[0] - a[0], uz = c[1] - a[1], l = ux * ux + uz * uz, t = clamp(((x - a[0]) * ux + (z - a[1]) * uz) / l), d = Math.hypot(a[0] + ux * t - x, a[1] + uz * t - z); if (d < bd) { bd = d; f = k / this.n + o * t / this.n; } }
    const a = this.p[k], c = this.p[(k + 1) % this.n]; return { y: y / w, d: bd, f: (f + 1) % 1, i: k, side: Math.sign((c[0] - a[0]) * (z - a[1]) - (c[1] - a[1]) * (x - a[0])) || 1 };
  }
  creek(x, z) { if (x < 230 || z < 150 || z > 720) return 1e9; let b = 1e18; const R = this.cr; for (let i = 0; i < R.length - 1; i++) { const a = R[i], c = R[i + 1], ux = c[0] - a[0], uz = c[1] - a[1], t = clamp(((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz)), d = (a[0] + ux * t - x) ** 2 + (a[1] + uz * t - z) ** 2; if (d < b) b = d; } return Math.min(Math.sqrt(b), Math.max(0, Math.hypot(x - POND.x, z - POND.z) - POND.r + 8)); }
  natural(x, z, q) {
    const out = q.side < 0, f = q.f; let h = q.y; const far = smoothstep(out ? 60 : 120, out ? 520 : 420, q.d);
    h += (noise2(x * .011, z * .011) * 1.5 + noise2(x * .031 + 5, z * .029) * .5) * smoothstep(14, 70, q.d);
    if (out) { h += far * (20 + 62 * (fbm(x * .0019 + 3.1, z * .0019 - 1.7, 4) + .18)); const p = smoothstep(.47, .56, f) * (1 - smoothstep(.71, .78, f)); if (p > 0) h += p * smoothstep(26, 210, q.d) * (30 + 44 * ridged(x * .0042 + 2, z * .0042, 3) + 6 * noise2(x * .03, z * .03)); const tn = f > .9 || f < .1 ? 1 : 0; if (tn) h += smoothstep(120, 380, q.d) * 14; }
    else { h += far * (fbm(x * .004, z * .004, 3) * 7 - 1.5); const p = smoothstep(.55, .6, f) * (1 - smoothstep(.69, .74, f)); h += p * smoothstep(20, 60, q.d) * (1 - smoothstep(90, 230, q.d)) * (6 + 9 * ridged(x * .009, z * .009, 2)); }
    return h;
  }
  height(x, z, q = this.near(x, z)) {
    let h = this.t.carve(x, z, this.natural(x, z, q), { shoulder: q.f < .11 || q.f > .885 ? 24 : 7, blend: q.f < .11 || q.f > .885 ? 60 : 34, drop: .1 });
    const r = this.nearRail(x, z), c = this.creek(x, z); let bank = 0; if (r && r.d < 34) { bank = 1 - smoothstep(3.6, 3.6 + 5 + Math.abs(h - r.y) * 1.5, r.d); bank *= smoothstep(9, 11.5, q.d); }
    if (c < 95) { const bed = WATER - 1.25 + 1.6 * smoothstep(4.5, 11, c) + 1.2 * smoothstep(11, 30, c), k = 1 - smoothstep(16, 95, c); let v = h + (Math.min(h, bed) - h) * k; if (q.d < 24) v = Math.min(h, v) * smoothstep(8, 24, q.d) + h * (1 - smoothstep(8, 24, q.d)); if (c < 11 && q.d > 8) v = Math.min(v, bed); h = v; if (r && r.f > Z.valley0 - .01) bank *= smoothstep(52, 78, c); }
    if (bank > 0) h += (r.y - .62 - h) * bank; return h;
  }
}
