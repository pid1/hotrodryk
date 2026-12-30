// Prehistoric Moab layout: route, lava / water channels, scarps and the height field. Pure maths, no meshes.
import { noise2, fbm, ridged, smoothstep, clamp, lerp } from '../../lib/noise.js';
export const baseY = z => { const t = clamp((-150 - z) / 650); return 32 * t * t * (3 - 2 * t); };
const XZ = [[0, 0], [170, 0], [340, 0], [470, -18], [575, -85], [620, -195], [634, -310], [694, -416], [772, -515], [788, -640], [772, -760], [712, -862], [610, -915], [480, -925], [340, -925], [200, -925], [70, -895], [-35, -815], [-85, -690], [-115, -560], [-145, -430], [-190, -300], [-290, -215], [-345, -120], [-300, -30], [-190, 0], [-90, 0]];
export const POINTS = XZ.map(([x, z]) => [x, +baseY(z).toFixed(1), z]);
/** Full-width ramps throw EVERY car over the lava: the channel starts `a` and ends `b` metres after the lip. The shortest flight in the game (a car slowed to 34 m/s) is 36 m. */
export const LAVA = [{ at: .070, a: 4, b: 23 }, { at: .490, a: 4, b: 26 }], RAMP_LEN = 16;
/** places on the lap, as fractions */
export const Z = { balanced: .197, rex: .2515, towers: .3, delicate: .385, oasis0: .575, oasis1: .715, bramble: .705, slab: .745, slot0: .765, slot1: .835, double: .803, landscape: .868, fisher: .9 };
export const VENT = { A: { x: 1130, z: -70, y: -6, R: 390, h: 265, seed: 4 }, B: { x: -1010, z: -1010, y: 8, R: 430, h: 320, seed: 9 }, C: { x: 505, z: -1150, y: 58, R: 74, h: 44, seed: 13 } };
/** height of a cone above its foot at x,z (0 outside) */
export function cone(v, x, z) { const dx = x - v.x, dz = z - v.z, a = Math.atan2(dz, dx), r = Math.hypot(dx, dz) / v.R / (1 + .1 * noise2(Math.cos(a) * 1.4 + v.seed, Math.sin(a) * 1.4)); if (r > 1) return 0; const g = ridged(Math.cos(a) * 3 + v.seed, Math.sin(a) * 3 - v.seed, 3), rim = .12, k = Math.pow((1 - r) / (1 - rim), 1.55), rag = 1 + .10 * noise2(Math.cos(a) * 2.2, Math.sin(a) * 2.2 + v.seed); return v.h * (r > rim ? Math.min(k, 1) * (1 - (g - .5) * .62 * Math.min(1, r * 3) * (1 - r)) * lerp(rag, 1, smoothstep(rim, .5, r)) : rag - .16 * (1 - smoothstep(rim * .55, rim, r))); }
export const RIVER_N = 5; // metres between samples

export const strataWarp = (x, z) => fbm(x * .006 + 3, z * .006 - 5, 2) * 3 + (x * .012 - z * .006);
const hash = n => { const x = Math.sin(n * 91.17) * 43758.5453; return x - Math.floor(x); };
const J = [0, 0]; function joints(u, w, seed) { const x = u / w, i = Math.floor(x); let a = 9, b = 9, id = 0; for (let k = -1; k <= 1; k++) { const p = Math.abs(i + k + .15 + .7 * hash(i + k + seed * 17.3) - x); if (p < a) { b = a; a = p; id = i + k; } else if (p < b) b = p; } J[0] = hash(id * 3.7 + seed * 5.1); J[1] = (b - a) * .5 * w; return J; }
/** Outward relief (m) of a rock face. u = metres along it, y = height. form 0 Entrada (smooth, rounded, split by vertical joints) 1 Cutler/Moenkopi (fluted curtains, thin ledges) 2 basalt (columns) 3 Navajo (smooth cross-bedded) */
export function relief(u, y, seed = 0, amp = 1, form = 0, res = 1.5) {
  if (form === 2) { const uu = u + noise2(u * .05, y * .02 + seed) * 2, w = Math.max(2.6, res * 1.9), x = uu / w, i = Math.floor(x), f = x - i - .5, tier = Math.floor((y + 9 * noise2(i * .3, seed)) / 9); return amp * ((1 - 4 * f * f) * .9 + (hash(i + seed) - .5) * 1.7 + (hash(i * 3.1 + tier * 7.7) - .5) * 1.5 + noise2(u * .03, seed) * 3); }
  if (form === 1) { const uu = u + noise2(y * .09, u * .04 + seed) * 2.2, r = ridged(uu * .085 + seed, y * .008, 2), b = Math.floor((y + noise2(u * .02, seed) * 3) / 2.6); return amp * ((r - .55) * 7.5 + (hash(b + seed) - .5) * 1.5 + noise2(u * .33, y * .16) * .7 + noise2(u * .025, y * .03 + seed) * 3); }
  const cross = noise2(y * .1, u * .04 + seed) * 1.4, j = joints(u + cross, form === 3 ? 24 : 15, seed), jr = j[0], jd = j[1], wd = Math.max(1.2, res * 1.25), bi = Math.floor((y + noise2(u * .018, seed) * 2.5) / 6.3), bt = (y + noise2(u * .018, seed) * 2.5) / 6.3 - bi, bw = Math.max(.07, res * .06);
  let d = (jr - .5) * 2.3 - 2.2 * Math.exp(-(jd * jd) / (wd * wd)) - (.45 + .55 * hash(bi + seed * 3)) * Math.exp(-Math.pow(Math.min(bt, 1 - bt) / bw, 2)) + (hash(bi * 5.3 + seed) - .5) * 1.1;
  d += noise2(u * .028 + seed, y * .03) * 2.8 + noise2(u * .1, y * .08 + seed) * .9; const al = noise2(u * .045 + seed * 5, bi * 3.7 + seed); if (al > .42) d -= (al - .42) * 8 * Math.sin(Math.PI * Math.min(1, bt * 1.05)); // alcoves and tafoni under a bed roof
  return d * amp * (form === 3 ? .55 : 1);
}

/** cliffs with ground behind them: walking along the points, the plateau is on the left (side = 1) */
const SCARPS = [
  { form: 2, back: 270, pts: [[215, -1016, 0], [255, -1000, 10], [320, -984, 25], [400, -976, 33], [462, -986, 35], [520, -978, 34], [600, -985, 30], [690, -1012, 16], [760, -1035, 0]] }, // basalt rim, lavafall at x = 462
  { form: 0, back: 150, pts: [[-420, -570, 0], [-330, -600, 26], [-262, -670, 42], [-222, -780, 50], [-165, -885, 56], [-85, -975, 46], [10, -1035, 50], [110, -1068, 34], [175, -1090, 0]] }]; // varnished wall across the river
const cat = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
const smooth = (pts, st) => { const out = []; for (let i = 0; i < pts.length - 1; i++) { const p = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]], n = Math.max(1, Math.round(Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]) / st)); for (let k = 0; k < n; k++) out.push(p[1].map((_, q) => cat(p[0][q], p[1][q], p[2][q], p[3][q], k / n))); } out.push(pts.at(-1).slice()); return out; };
class Line { // sampled polyline with a cheap nearest query. each point: [x, z, a, b]
  constructor(pts, pad) { this.P = pts; this.pad = pad; this.b = [1e9, 1e9, -1e9, -1e9]; let v = 0; pts.forEach((p, i) => { this.b[0] = Math.min(this.b[0], p[0]); this.b[1] = Math.min(this.b[1], p[1]); this.b[2] = Math.max(this.b[2], p[0]); this.b[3] = Math.max(this.b[3], p[1]); if (i) v += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); p.v = v; }); this.o = {}; }
  near(x, z) { const b = this.b, k = this.pad; if (x < b[0] - k || z < b[1] - k || x > b[2] + k || z > b[3] + k) return null; const P = this.P; let bi = 0, bd = 1e18; for (let i = 0; i < P.length; i += 4) { const d = (P[i][0] - x) ** 2 + (P[i][1] - z) ** 2; if (d < bd) { bd = d; bi = i; } } const c = bi; for (let i = Math.max(0, c - 4); i <= Math.min(P.length - 1, c + 4); i++) { const d = (P[i][0] - x) ** 2 + (P[i][1] - z) ** 2; if (d < bd) { bd = d; bi = i; } }
    let best = 1e18; const o = this.o; for (let i = bi - 1; i <= bi; i++) { if (i < 0 || i >= P.length - 1) continue; const A = P[i], B = P[i + 1], ex = B[0] - A[0], ez = B[1] - A[1], l = ex * ex + ez * ez, t = clamp(((x - A[0]) * ex + (z - A[1]) * ez) / l), dx = x - A[0] - ex * t, dz = z - A[1] - ez * t, d = dx * dx + dz * dz; if (d < best) { best = d; o.d = Math.sqrt(d); o.side = ex * dz - ez * dx < 0 ? 1 : -1; o.a = lerp(A[2], B[2], t); o.b = lerp(A[3] ?? 0, B[3] ?? 0, t); o.end = (i === 0 && t === 0) || (i === P.length - 2 && t === 1); } } return o; }
}
export class Fields {
  constructor(track) {
    this.track = track; const L = track.length; this.L = L;
    this.x0 = -760; this.z0 = -1420; this.c = 8; this.nx = 250; this.nz = 230; this.idx = new Int16Array(this.nx * this.nz).fill(-1); const D = new Float32Array(this.nx * this.nz).fill(1e9), R = 32;
    for (let i = 0; i < track.n; i += 3) { const p = track.P[i], cx = Math.round((p.x - this.x0) / 8), cz = Math.round((p.z - this.z0) / 8);
      for (let b = Math.max(0, cz - R); b <= Math.min(this.nz - 1, cz + R); b++) for (let a = Math.max(0, cx - R); a <= Math.min(this.nx - 1, cx + R); a++) { const q = (this.x0 + a * 8 - p.x) ** 2 + (this.z0 + b * 8 - p.z) ** 2, k = b * this.nx + a; if (q < D[k] && q < 65536) { D[k] = q; this.idx[k] = i; } } }
    this._o = {};
    this.cross = LAVA.map(j => { const lip = j.at * L + RAMP_LEN, s0 = lip + j.a, s1 = lip + j.b, sc = (s0 + s1) / 2, p = track.at(sc); return { ramp: j.at * L, lip, s0, s1, sc, y: p.y - 1.15, w: (s1 - s0) / 2 }; });
    const X = (k, d, w = this.cross[k].w) => { const p = track.at(this.cross[k].sc, d); return [p.x, p.z, this.cross[k].y + Math.max(0, Math.abs(d) - 10) * Math.sign(d) * .01, w]; };
    // rivers: [x, z, surface height, half width]; lakes are just very wide ends
    const lava = [
      [[905, -28, 9, 7], [830, 30, 6.5, 9], [720, 78, 4.2, 9], [590, 92, 2.6, 9.5], [470, 84, 1.2, 10], [360, 66, .1, 11], [305, 52, -.5, 11], X(0, 27), X(0, 13), X(0, 0), X(0, -13), X(0, -27), [250, -52, -2, 13], [218, -90, -2.4, 24], [182, -128, -2.6, 40], [140, -160, -2.8, 26]],
      [[476, -1112, 66.6, 5], [470, -1060, 66, 6], [463, -1012, 65.4, 6.5], [462, -988, 65, 6.5]],
      [[463, -974, 32.1, 11], [463, -962, 31.7, 14], X(1, 24, 12.5), X(1, 12), X(1, 0), X(1, -12), X(1, -26), [452, -872, 30, 14], [436, -826, 29.4, 28], [420, -776, 29, 46], [424, -716, 28.7, 26]]];
    this.lava = lava.map(p => new Line(smooth(p, RIVER_N), 56)); this.lava[1].top = true;
    this.water = new Line(smooth([[190, -1052, 27.6, 10], [110, -1015, 27.3, 15], [30, -958, 27, 20], [-45, -884, 26.6, 23], [-104, -796, 26, 23], [-146, -696, 25, 20], [-196, -606, 24, 16], [-290, -545, 22, 16], [-420, -505, 19, 16], [-640, -470, 14, 16]], 8), 60);
    this.scarps = SCARPS.map(s => { const l = new Line(smooth(s.pts, 6), s.back + 60); l.form = s.form; l.back = s.back; return l; });
  }
  /** nearest road: {i,s,dist,side,y} or null beyond ~250 m */
  near(x, z, o = this._o) {
    const a = Math.round((x - this.x0) / 8), b = Math.round((z - this.z0) / 8); if (a < 0 || b < 0 || a >= this.nx || b >= this.nz) return null; let i = this.idx[b * this.nx + a]; if (i < 0) return null;
    const t = this.track, n = t.n; let bd = 1e12, bi = i; for (let k = -6; k <= 6; k++) { const j = (i + k + n) % n, p = t.P[j], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; bi = j; } }
    const p = t.P[bi], T = t.T[bi], dx = x - p.x, dz = z - p.z, along = dx * T.x + dz * T.z; o.i = bi; o.s = (bi * t.step + along); o.dist = Math.sqrt(bd); o.lat = -dx * T.z + dz * T.x; o.side = o.lat >= 0 ? 1 : -1; o.y = p.y + along * T.y; return o;
  }
  /** metres outside the nearest lava / water edge (1e3 = far away) */
  lavaEdge(x, z) { let m = 1e3; for (const l of this.lava) { const q = l.near(x, z); if (q) m = Math.min(m, q.d - q.b); } return m; }
  waterEdge(x, z) { const q = this.water.near(x, z); return q ? q.d - q.b : 1e3; }
  /** full ground height */
  height(x, z) {
    const n = this.near(x, z), dist = n ? n.dist : 260, y0 = baseY(z), open = smoothstep(14, 130, dist);
    let h = y0 - .5 + open * (fbm(x * .006, z * .006, 4) * 7 + 2.2) + fbm(x * .03, z * .03, 3) * 1.1 * smoothstep(9, 26, dist);
    const bn = smoothstep(38, 80, dist); if (bn > 0) { const t = noise2(x * .0075 + 11, z * .0075) + .16 * noise2(x * .04, z * .04) + .05 * noise2(x * .11, z * .11); h += bn * (3.4 * smoothstep(.14, .17, t) + 4 * smoothstep(.33, .355, t)); } // slickrock benches
    let up = 0; for (const l of this.scarps) { const q = l.near(x, z); if (q && q.side > 0 && !q.end && q.a > 1) { const k = smoothstep(2.5, 10, q.d) * (1 - smoothstep(l.back * .5, l.back, q.d)); up = Math.max(up, smoothstep(0, 3, q.d)); h = lerp(h, y0 + q.a - 1 + noise2(x * .03, z * .03) * 1.6, k); } }
    // channels: the ground settles to the bank, then drops away under the surface
    for (const l of [this.water, ...this.lava]) { if (l.top) continue; const q = l.near(x, z), wt = l === this.water; if (q) { const k = 1 - smoothstep(q.b + 7, q.b + (wt ? 40 : 46), q.d) - up; if (k > 0) h = lerp(h, q.a + (wt ? .5 : 1.05), k); } }
    if (n) { const t = smoothstep(12.5, 54, dist); if (t < 1) { const bank = this.track.R[n.i].y * clamp(n.lat, -14, 14); h = lerp(n.y - .32 + bank - .25 * smoothstep(8, 10, dist) + (dist > 11 ? noise2(x * .21, z * .21) * .16 : 0), h, t); } }
    for (const l of [this.water, ...this.lava]) { const q = l.near(x, z), wt = l === this.water; if (q && q.d < q.b + 6) h = Math.min(h, lerp(q.a - (wt ? 2.4 : 3.2), h, smoothstep(q.b - 1, q.b + (wt ? 4 : 6), q.d))); }
    return h;
  }
  /** what the ground is made of: 0..1 black ash and basalt, 0..-1 green river bank */
  soil(x, z) { const nz = noise2(x * .035, z * .035) * 10; let a = 1 - smoothstep(8, 34, this.lavaEdge(x, z) + nz); for (const k of ['A', 'B', 'C']) { const v = VENT[k]; a = Math.max(a, 1 - smoothstep(v.R * .96, v.R * 1.2, Math.hypot(x - v.x, z - v.z) + nz * 2)); } const q = this.scarps[0].near(x, z); if (q) a = Math.max(a, 1 - smoothstep(6, 34, (q.side > 0 ? 0 : q.d) + nz + (q.end ? 40 : 0))); return a > .02 ? a : -(1 - smoothstep(6, 48, this.waterEdge(x, z) + nz)); }
}
