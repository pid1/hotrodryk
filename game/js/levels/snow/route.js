// The lap: once around one big mountain. Village and start on its sunny south side, forest on the east, ski slope on the north, up the
// switchbacks to the ridge, down the west face beside the avalanche, through the glacier, over the frozen lake and off the ski jump home.
import { clamp, fbm, ridged, smoothstep, lerp } from '../../lib/noise.js';
export const PTS = [
  [0, 3, -400], [165, 2, -401], [330, 3, -388], [455, 7, -322], [505, 12, -205], [472, 17, -85], [490, 22, 45], [462, 28, 170], [355, 34, 246], [205, 40, 262],
  [50, 46, 262], [-80, 51.5, 283], [-148, 58, 362], [-134, 64.5, 450], [-52, 70, 503], [60, 75, 500], [160, 80, 503], [228, 85, 540], [254, 90, 608], [224, 95.5, 672], [150, 99.5, 706], [-25, 102, 706], [-185, 100, 690],
  [-318, 92, 622], [-385, 81, 500], [-398, 68, 360], [-396, 55, 220], [-404, 43, 85], [-448, 30, -40], [-520, 17.5, -140], [-556, 8.8, -245], [-520, 8.6, -345], [-435, 9.6, -396], [-325, 16, -404], [-235, 9, -401], [-120, 4, -400]];
/** stretches as fractions of the lap */
export const Z = { village1: .085, forest0: .09, forest1: .245, slope0: .255, slope1: .345, yeti: .468, ridge0: .535, ridge1: .625, av0: .632, av1: .782, cave0: .797, cave1: .846, lake0: .853, lake1: .9, jump: .9175, village0: .945 };
export const HUB = [40, -30], LAKE = { x: -572, z: -322, rx: 122, rz: 138 };
// how the land lies beside the road: [lap fraction, right 40 m, right 100 m, left 40 m, left 100 m], metres above the road. Right is always the big mountain's side.
const SIDE = [[0, 1.5, 7, 1.2, 5], [.09, 3, 14, 1.5, 8], [.17, 5, 24, 0, 1], [.25, 8, 34, -4, -10], [.33, 9, 36, -5, -14], [.38, 7, 20, 2, 9], [.44, 10, 20, -8, -20], [.5, 6, 12, 5, 18], [.55, -9, -20, -24, -70], [.62, -6, -10, -22, -64], [.67, 11, 38, -16, -46], [.75, 13, 46, -13, -36], [.8, 11, 30, 5, 2], [.845, 7, 12, 3, 2], [.87, 0, 9, 0, 0], [.9, 1, 8, 0, 0], [.93, 1, 6, 0, 3], [1, 1.5, 7, 1.2, 5]];
const side = (f, c) => { let i = 0; while (i < SIDE.length - 2 && f > SIDE[i + 1][0]) i++; const a = SIDE[i], b = SIDE[i + 1]; return lerp(a[c], b[c], smoothstep(a[0], b[0], f)); };
/** little stages of snow beside the road: [lap fraction, height, radius], left side */
export const MOUND = [[.484, .75, 13], [.602, .9, 12], [.0, 0, 1]];
export const inLake = (x, z) => Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz); // < 1 = on the ice
/** The shape of the land. height(x,z) also leaves the nearest road point in .q ({s,d,dist}, or null far away). */
export class Land {
  constructor(track) {
    this.track = track; this.L = track.length; this.q = null; const A = [], L = this.L, e = track.width / 2;
    for (let i = 0; i < 64; i++) { const s = i / 64 * L, f = i / 64, p = track.at(s); A.push([p.x, p.y, p.z]); for (const [d, c] of [[110, 2], [-110, 4]]) { const w = track.at(s, d), n = track.nearest(w.x, w.z, 160); if (n && n.dist > 80) A.push([w.x, p.y + side(f, c) * 1.1, w.z]); } }
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; A.push([-40 + Math.cos(a) * 1050, -46 + 22 * Math.sin(a * 3), 130 + Math.sin(a) * 1050]); }
    const N = this.N = 64, C = this.C = 40; this.x0 = -40 - N * C / 2; this.z0 = 130 - N * C / 2; this.F = new Float32Array((N + 1) * (N + 1));
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = this.x0 + i * C, z = this.z0 + j * C; let w = 0, h = 0; for (const p of A) { const d2 = (p[0] - x) ** 2 + (p[2] - z) ** 2 + 400, k = 1 / (d2 * Math.sqrt(d2)); w += k; h += k * p[1]; } this.F[j * (N + 1) + i] = h / w; }
    this.lakeY = 1e9; for (let s = Z.lake0 * L; s < (Z.lake1 - .006) * L; s += 4) { const p = track.at(s); if (inLake(p.x, p.z) < 1) this.lakeY = Math.min(this.lakeY, p.y); } this.lakeY -= .1;
  }
  far(x, z) { const N = this.N, u = clamp((x - this.x0) / this.C, 0, N - .001), v = clamp((z - this.z0) / this.C, 0, N - .001), i = u | 0, j = v | 0, a = smoothstep(0, 1, u - i), b = smoothstep(0, 1, v - j), F = this.F, o = j * (N + 1) + i; return lerp(lerp(F[o], F[o + 1], a), lerp(F[o + N + 1], F[o + N + 2], a), b); }
  /** wild land, away from the road */
  wild(x, z) {
    let h = this.far(x, z); const dx = x - HUB[0], dz = z - HUB[1], r = Math.hypot(dx, dz), R = 350; h += fbm(x * .006, z * .006, 4) * 16;
    if (r < R) { const k = 1 - r / R, a = Math.atan2(dz, dx), rib = ridged(Math.cos(a) * 1.7 + r * .0022 + 5, Math.sin(a) * 1.7 - r * .0016, 4); h += Math.pow(k, 1.45) * (195 + 75 * (rib - .5)) + smoothstep(0, .35, k) * (ridged(x * .011, z * .011, 4) - .5) * 26 * (1 - .5 * k); }
    return h;
  }
  height(x, z) {
    const T = this.track, n = T.nearest(x, z, 125); if (!n) { this.q = null; let w = this.wild(x, z); const k = inLake(x, z); if (k < 1.5) w = lerp(this.lakeY - 2.5, w, smoothstep(.98, 1.5, k)); return w; }
    const P = T.P[n.i], R = T.R[n.i], t = T.T[n.i], dx = x - P.x, dz = z - P.z, d = dx * R.x + dz * R.z, s = n.s + (dx * t.x + dz * t.z), D = n.dist, f = T.wrap(s) / this.L, c = d > 0 ? 1 : 3; this.q = { s, d, dist: D };
    const h1 = side(f, c), h2 = side(f, c + 1), y = P.y + t.y * (s - n.s), e = Math.max(0, D - 13), pr = e < 27 ? h1 * (e / 27) ** 1.6 : D < 100 ? lerp(h1, h2, (D - 40) / 60) + Math.sin((D - 40) / 60 * Math.PI) * 0 : h2;
    const rough = smoothstep(12, 45, D), drift = fbm(x * .03, z * .03, 3) * 2.6 * rough + (Math.abs(fbm(x * .012 + 9, z * .012, 2)) - .25) * 5 * rough; let near = y + pr + drift; const w = smoothstep(112, 48, D); if (w < 1) near = lerp(this.wild(x, z), near, w);
    const base = y - .42 - Math.abs(R.y) * 8.5, k = inLake(x, z); near = lerp(base, near, smoothstep(12.5, 30, D)); if (d < 0 && D < 34) { const tr = smoothstep(.092, .098, f) * smoothstep(.222, .216, f) * smoothstep(12, 14.5, D) * smoothstep(27, 20, D); if (tr > 0) near = lerp(near, Math.max(near, y + 1.35), tr); /* the sled trail runs a little higher, so you see the dogs over the bank */ for (const [mf, mh, mr] of MOUND) { const e = Math.hypot(s - mf * this.L, d + 16.5) / mr; if (e < 1) near = lerp(near, Math.max(near, y + mh), smoothstep(1, .55, e) * smoothstep(11.5, 13.5, D)); } } if (k < 1.4) near = lerp(Math.min(base, this.lakeY) - 2.2, near, smoothstep(.97, 1.3, k)); return near;
  }
}
