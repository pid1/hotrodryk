// Land shape. Everything is described relative to the road: what lies to seaward (right) and inland (left) per stretch.
import { noise2, fbm, ridged, clamp, lerp, smoothstep } from '../../lib/noise.js';
export const POINTS = [
  [-190, 4, 332], [60, 4, 334], [300, 4.6, 322], [490, 10, 232], [560, 21, 70], [668, 32, -92], [628, 36, -290], [450, 31, -408],
  [210, 21, -432], [-60, 17, -420], [-300, 11, -396], [-492, 6.5, -330], [-600, 6, -190], [-706, 8, -40], [-700, 7.5, 150], [-590, 4.6, 286], [-420, 4, 330]];
// B beach, C cliff, L lagoon (bridge), V village harbour, R low rocks + gallery
export const SECTIONS = [[0, 'B'], [.165, 'B'], [.225, 'C'], [.43, 'C'], [.462, 'L'], [.568, 'L'], [.6, 'V'], [.715, 'V'], [.755, 'R'], [.835, 'R'], [.89, 'B'], [1.001, 'B']];
export const BRIDGE = [.456, .578], GALLERY = [.772, .8];
export const secW = (f, k) => { f = ((f % 1) + 1) % 1; for (let i = 0; i < SECTIONS.length - 1; i++) { const a = SECTIONS[i], b = SECTIONS[i + 1]; if (f >= a[0] && f < b[0]) { if (a[1] === b[1]) return a[1] === k ? 1 : 0; const t = smoothstep(a[0], b[0], f); return a[1] === k ? 1 - t : b[1] === k ? t : 0; } } return 0; };
// islands inside the depth map: x,z,radius,height
export const ISLES = [[-1080, 420, 95, 62], [1080, 250, 120, 80], [90, -1010, 120, 74], [560, -960, 85, 58], [60, 900, 70, 40]];
const TOWERS = [[330, -120, 92, 118], [185, -20, 74, 88], [425, 10, 62, 84], [70, 60, 66, 70], [-155, 20, 74, 86], [-330, -60, 84, 112], [-450, 70, 60, 74], [-255, 130, 54, 52], [110, -130, 54, 56], [-30, -40, 46, 44]];
export class Land {
  constructor(track) {
    this.t = track; const c = this.c = 8, x0 = this.x0 = -1600, z0 = this.z0 = -1450, nx = this.nx = 400, nz = this.nz = 363;
    const I = this.I = new Int32Array(nx * nz).fill(-1), D = new Float32Array(nx * nz).fill(1e12), P = track.P;
    for (let i = 0; i < track.n; i++) { const k = Math.round((P[i].z - z0) / c) * nx + Math.round((P[i].x - x0) / c), d = this.d2(i, x0 + (k % nx) * c, z0 + ((k / nx) | 0) * c); if (d < D[k]) { D[k] = d; I[k] = i; } }
    const tryN = (k, x, z, q) => { const i = I[q]; if (i < 0) return; const d = this.d2(i, x, z); if (d < D[k]) { D[k] = d; I[k] = i; } };
    for (let pass = 0; pass < 2; pass++) {
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, x = x0 + i * c, z = z0 + j * c; if (i) tryN(k, x, z, k - 1); if (j) { tryN(k, x, z, k - nx); if (i) tryN(k, x, z, k - nx - 1); if (i < nx - 1) tryN(k, x, z, k - nx + 1); } }
      for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) { const k = j * nx + i, x = x0 + i * c, z = z0 + j * c; if (i < nx - 1) tryN(k, x, z, k + 1); if (j < nz - 1) { tryN(k, x, z, k + nx); if (i) tryN(k, x, z, k + nx - 1); if (i < nx - 1) tryN(k, x, z, k + nx + 1); } }
    }
    this.W = {}; for (const k of 'BCLVR') { const w = this.W[k] = new Float32Array(track.n); for (let i = 0; i < track.n; i++) w[i] = secW(i / track.n, k); }
    this.stamps = []; // extra solid shapes standing in the sea: [x,z,r]
  }
  d2(i, x, z) { const p = this.t.P[i]; return (p.x - x) ** 2 + (p.z - z) ** 2; }
  /** nearest road info for any point: {i, dist, side(+1 seaward), s} */
  near(x, z, o = {}) {
    const a = clamp(Math.round((x - this.x0) / this.c), 0, this.nx - 1), b = clamp(Math.round((z - this.z0) / this.c), 0, this.nz - 1), n = this.t.n;
    let i = this.I[b * this.nx + a], d = this.d2(i, x, z);
    for (const st of [6, 2, 1]) for (; ;) { const u = (i + st) % n, v = (i - st + n) % n, du = this.d2(u, x, z), dv = this.d2(v, x, z); if (du < d) { d = du; i = u; } else if (dv < d) { d = dv; i = v; } else break; }
    const p = this.t.P[i], R = this.t.R[i], rl = Math.hypot(R.x, R.z), sd = ((x - p.x) * R.x + (z - p.z) * R.z) / rl;
    o.i = i; o.dist = Math.sqrt(d); o.side = sd >= 0 ? 1 : -1; o.s = i * this.t.step; o.slope = R.y / rl; o.y = p.y; o.f = i / n; return o;
  }
  hills(x, z) { // green interior with steep limestone towers
    const wx = x + 34 * noise2(z / 130, x / 170) + 9 * noise2(x / 38, z / 38 + 4), wz = z + 34 * noise2(x / 140 + 9, z / 120) + 9 * noise2(x / 41 + 7, z / 41);
    const g = Math.exp(-(((wx - 230) / 230) ** 2) - ((wz + 60) / 150) ** 2) * 70 + Math.exp(-(((wx + 320) / 210) ** 2) - ((wz - 20) / 130) ** 2) * 58 + Math.exp(-(((wx + 20) / 260) ** 2) - ((wz - 90) / 110) ** 2) * 34;
    let h = g * (.55 + .7 * ridged(x / 150, z / 150, 4)) + 6 + 5 * fbm(x / 60, z / 60, 4);
    for (const [cx, cz, R, H] of TOWERS) { const dx = wx - cx, dz = wz - cz, d = Math.hypot(dx, dz) / R; if (d < 1.5) { const k = smoothstep(1.12, .62, d), top = 1 - .32 * d * d; h += H * k * top * (.86 + .3 * noise2(x / 24 + cx, z / 24)) + k * (1 - k) * 4 * 9 * noise2(Math.atan2(dz, dx) * 5 + cx, 2) * smoothstep(.4, .9, d); } }
    return h + 1.8 * noise2(x / 13, z / 13);
  }
  /** ground height. o = optional scratch that also receives the zone info */
  h(x, z, o = this._o ??= {}) {
    this.near(x, z, o); const { i, dist: D, side } = o, W = this.W, wB = W.B[i], wC = W.C[i], wL = W.L[i], wV = W.V[i], wR = W.R[i], f = o.f;
    const plane = o.y + clamp(D * side, -12, 12) * o.slope, n1 = noise2(x / 37, z / 37), n2 = noise2(x / 11 + 5, z / 11), n3 = noise2(x / 4.7, z / 4.7); let y = 0;
    const shelf = (a, b, c, e) => -(a + smoothstep(0, c, b) * (e - a)); // sea floor from depth a to depth e over c metres
    if (side > 0) {
      const deep = shelf(3, D - 60, 330, 26) + n1 * .8;
      if (wB) { const wl = 47 + 9 * noise2(o.s / 120, 3.3) + 3 * n1; let b = D < wl ? lerp(plane - .5, 0, Math.pow(smoothstep(17, wl + 14, D) * 1.06, .9)) + (D > 20 ? n1 * .35 + n2 * .12 : 0) * smoothstep(wl, wl - 25, D) : 0; b = D < wl ? Math.max(b, (wl - D) * .045) : -(D - wl) * .05 - Math.max(0, D - wl - 45) * .05; y += wB * Math.max(b, -26); }
      if (wC) { const ed = 16.5 + 4.5 * noise2(o.s / 34, 7.7) + 2 * n2, t = clamp((D - ed) / (17 + 5 * n1)), steps = t + .055 * Math.sin(t * 19 + n1 * 3) * (t > 0 && t < 1 ? 1 : 0), top = plane + .5 * n2 - Math.max(0, D - 11.5) * .36; y += wC * (lerp(top, -3.5, clamp(steps) ** .85) + (t >= 1 ? deep + 4 - Math.min(0, 0) : 0) * smoothstep(ed + 17, ed + 60, D) + n3 * .8 * smoothstep(0, .2, t) * (1 - t)); }
      if (wL) y += wL * (-3.8 + 2.6 * n1 + 1.6 * noise2(x / 90, z / 70) + .5 * n2 - 20 * smoothstep(90, 420, D) - 1.6 * smoothstep(20, 60, D));
      if (wV) y += wV * lerp(plane - .1, -3.4 + .6 * n1 - 20 * smoothstep(110, 420, D), smoothstep(16.5, 21, D));
      if (wR) { const ed = 17 + 4 * noise2(o.s / 22, 1.7) + 2.5 * n2, t = clamp((D - ed) / 20); y += wR * (lerp(plane + .8 * n1, -2.5, t) + (2.6 * n2 + 1.2 * n3) * smoothstep(0, .3, t) * (1 - t * .6) + (deep + 2.5) * smoothstep(ed + 18, ed + 70, D)); }
    } else {
      const M = this.hills(x, z);
      if (wB) y += wB * lerp(plane + .4 * n1 + .25 * smoothstep(13, 20, D), M, smoothstep(38, 170, D));
      if (wC) { // blocky limestone face: buttresses, a mid ledge, broken top
        const bt = noise2(o.s / 15, 9.1), ed = 16.2 + 3.2 * noise2(o.s / 29, 4.4) + 3 * Math.abs(bt) + 1.1 * n3, H = 20 + 13 * noise2(o.s / 75, 2.2) + 5 * Math.sign(bt) * smoothstep(.05, .3, Math.abs(bt)), hl = H * (.42 + .14 * noise2(o.s / 40, 6.6)), a = clamp((D - ed) / 4.2), b = clamp((D - ed - 7 - 2 * n2) / 5), st = hl * Math.pow(a, .75) + (H - hl) * Math.pow(b, .8);
        const tal = 2.4 * smoothstep(12.5, 17, D) * (.5 + n1); y += wC * Math.max(plane + Math.max(st, 0) + tal * (1 - a) + n3 * .9 * smoothstep(0, .2, a) + n2 * 1.2 * a, lerp(plane + st, M, smoothstep(40, 170, D))); }
      if (wL) y += wL * lerp(-3 + 1.3 * n1 + .4 * n2, M, smoothstep(105, 215, D + 22 * n1));
      if (wV) y += wV * lerp(plane - .1 + smoothstep(30, 90, D) * 4, M, smoothstep(75, 200, D));
      if (wR) { const ed = 16.5 + 2.5 * n2, H = 19 + 6 * n1, t = clamp((D - ed) / 13); y += wR * lerp(plane + H * t + n3 * t, M, smoothstep(35, 150, D)); }
    }
    for (const q of ISLES) { const dx = x - q[0], dz = z - q[1], r = Math.hypot(dx, dz) / (q[2] * (1 + .25 * noise2(x / 55 + 3, z / 55))); if (r < 2.4) { const k = q[3] * (.55 + .7 * ridged(x / 80, z / 80, 4)); y = Math.max(y, lerp(k, -1.5, smoothstep(.15, 1, r) ** .55) - Math.max(0, r - 1) * 18); } }
    // carve the road corridor (not under the bridge)
    if (D < 26 && !(wV > .5 && side > 0 && D > 15)) { const inB = f > BRIDGE[0] + .003 && f < BRIDGE[1] - .003; if (!inB) y = lerp(plane - .24, y, smoothstep(12, 20, D)); }
    o.h = y; return y;
  }
  /** unit normal-ish slope 0 flat .. 1 vertical */
  slope(x, z, e = 1.5) { const a = this.h(x + e, z) - this.h(x - e, z), b = this.h(x, z + e) - this.h(x, z - e); const g = Math.hypot(a, b) / (2 * e); return g / Math.hypot(1, g); }
}
