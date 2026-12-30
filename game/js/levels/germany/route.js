// The lie of the land: route, zones, rivers and terrain heights. No rendering here.
import * as THREE from 'three'; import { fbm, noise2, ridged, smoothstep, clamp } from '../../lib/noise.js';
/** zones as lap fractions */
export const Z = { town0: .918, town1: .058, oma: .0665, pretzel: .083, river: .1365, castle: .2265, bier0: .275, bier1: .375, grill0: .408, grill1: .464, foam: .5105, wood0: .545, wood1: .640, auto0: .652, auto1: .722, dog0: .730, dog1: .775, alp0: .79, alp1: .905 };
// corners of the route [x, z, radius]; rounded and smoothed below
const K0 = .87, C = [[560, 0, 170], [690, 470, 170], [1090, 560, 165], [1130, 1000, 170], [760, 1130, 150], [420, 900, 160], [40, 1080, 150], [-330, 960, 170], [-470, 330, 170], [-830, 230, 130], [-760, -110, 130], [-420, 0, 170]].map(c => c.map(v => v * K0));
const Y = [[0, 0], [.085, 0], [.115, 2.2], [.155, 2.2], [.2265, 16], [.28, 8], [.40, 6], [.49, 7], [.535, 7], [.59, 13], [.65, 7], [.72, 5], [.775, 6], [.85, 25], [.885, 24], [.94, 1], [.96, 0], [1, 0]];
export const key = (K, f) => { for (let i = 0; i < K.length - 1; i++) if (f <= K[i + 1][0]) { const t = clamp((f - K[i][0]) / (K[i + 1][0] - K[i][0])), k = t * t * (3 - 2 * t); return K[i][1] + (K[i + 1][1] - K[i][1]) * k; } return K.at(-1)[1]; };
/** rounded polygon -> evenly spaced control points starting at the origin, heading +x */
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
/** both rivers: centre line [x, z], half width, water level. The road crosses each once */
export const LAKE = { x: 335, z: 232, r: 112 }, RIV = [{ hw: 21, y: -.7, kind: 0 }, { hw: 17, y: 4.7, kind: 1 }], CASTLE = { x: 612, z: 592, y: 58 }, POUR = {};
export class Land {
  constructor(track) {
    this.t = track; const L = this.L = track.length, n = this.n = 256; this.p = []; for (let i = 0; i < n; i++) { const q = track.at(i / n * L); this.p.push([q.x, q.z, q.y]); }
    // how much each point of the lap belongs to a landscape; blended over distance, so hills never break where two stretches meet
    const W = (a, b, e) => f => smoothstep(a - e, a, f) * (1 - smoothstep(b, b + e, f)); this.masks = [W(Z.alp0 - .01, .925, .03), f => smoothstep(.95, .99, f) + 1 - smoothstep(.04, .08, f), W(.125, .20, .025), W(Z.wood0, Z.wood1, .015), W(Z.auto0, Z.auto1, .012)].map(m => Float32Array.from({ length: n }, (_, i) => m(i / n)));
    const line = (P, m) => { const c = new THREE.CatmullRomCurve3(P.map(([x, z]) => new THREE.Vector3(x, 0, z))), o = []; for (let i = 0; i <= m; i++) { const q = c.getPointAt(i / m); o.push([q.x, q.z]); } return o; };
    const X = (f, d) => { const F = track.frame(f * L), l = Math.hypot(F.right.x, F.right.z); return [F.pos.x + F.right.x / l * d, F.pos.z + F.right.z / l * d]; };
    RIV[0].p = line([[LAKE.x + 40, LAKE.z - 5], X(Z.river, 85), X(Z.river, 40), X(Z.river, 0), X(Z.river, -40), X(Z.river, -90), [830, 60], [1050, 95], [1300, 10], [1720, 40]], 80);
    const e = X(Z.foam, 92); POUR.x = e[0]; POUR.z = e[1]; RIV[1].p = line([e, X(Z.foam, 45), X(Z.foam, 0), X(Z.foam, -45), X(Z.foam, -110), X(Z.foam, -180)], 40);
  }
  near(x, z) {
    const Q = this.masks, m = [0, 0, 0, 0, 0]; let w = 0, y = 0, b = 1e18, k = 0; for (let i = 0; i < this.n; i++) { const p = this.p[i], d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < b) { b = d; k = i; } const q = 1 / (d * d + 2e5); w += q; y += p[2] * q; for (let j = 0; j < 5; j++) m[j] += Q[j][i] * q; } for (let j = 0; j < 5; j++) m[j] /= w;
    let bd = Math.sqrt(b), f = k / this.n; for (const o of [-1, 1]) { const a = this.p[k], c = this.p[(k + o + this.n) % this.n], ux = c[0] - a[0], uz = c[1] - a[1], l = ux * ux + uz * uz, t = clamp(((x - a[0]) * ux + (z - a[1]) * uz) / l), d = Math.hypot(a[0] + ux * t - x, a[1] + uz * t - z); if (d < bd) { bd = d; f = k / this.n + o * t / this.n; } }
    const a = this.p[k], c = this.p[(k + 1) % this.n]; return { m, y: y / w, d: bd, f: (f + 1) % 1, i: k, side: Math.sign((c[0] - a[0]) * (z - a[1]) - (c[1] - a[1]) * (x - a[0])) || 1 };
  }
  /** metres from the water's edge of river k (negative = in the water) */
  shore(k, x, z) { const R = RIV[k], P = R.p; let b = 1e18; for (let i = 0; i < P.length - 1; i++) { const a = P[i], c = P[i + 1], ux = c[0] - a[0], uz = c[1] - a[1], t = clamp(((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz)), d = (a[0] + ux * t - x) ** 2 + (a[1] + uz * t - z) ** 2; if (d < b) b = d; } b = Math.sqrt(b) - R.hw; return k ? b : Math.min(b, Math.hypot(x - LAKE.x, (z - LAKE.z) * 1.15) - LAKE.r); }
  natural(x, z, q) {
    const out = q.side < 0; let h = q.y + (noise2(x * .009, z * .009) * 2.2 + noise2(x * .027 + 5, z * .025) * .7) * smoothstep(14, 80, q.d); const [ma, mt, mv, wd, au] = q.m;
    if (out) { h += smoothstep(70, 480, q.d) * (26 + 44 * (fbm(x * .0022 + 3.1, z * .0022 - 1.7, 4) + .15)); h += ma * (smoothstep(16, 330, q.d) * (95 + 90 * ridged(x * .0034 + 2, z * .0034, 3)) + 3 * noise2(x * .03, z * .03) * smoothstep(20, 60, q.d)); h += mt * smoothstep(120, 420, q.d) * 22; h += mv * smoothstep(26, 170, q.d) * 34; }
    else { h += smoothstep(90, 330, q.d) * (fbm(x * .0035, z * .0035, 3) * 13); }
    h += wd * smoothstep(15, 90, q.d) * (4 + 9 * ridged(x * .008, z * .008, 2)); if (au) h += (q.y - h) * au * (1 - smoothstep(60, 200, q.d)) * .9;
    const c = Math.hypot(x - CASTLE.x, z - CASTLE.z); if (c < 190) { const k = 1 - smoothstep(34, 185, c), y = CASTLE.y + 5 * noise2(x * .03, z * .03) * smoothstep(34, 60, c); h += (y - h) * k * smoothstep(12, 60, q.d); }
    const s = Math.hypot(x - POUR.x, z - POUR.z); if (s < 70 && !out) h += (1 - smoothstep(24, 70, s)) * 3; return h;
  }
  height(x, z, q = this.near(x, z)) {
    const town = q.f < Z.town1 + .012 || q.f > Z.town0 - .006, grill = q.f > Z.grill0 - .004 && q.f < Z.grill1 + .004, flat = town || grill || (q.f > Z.bier0 && q.f < Z.bier1); let h = this.t.carve(x, z, this.natural(x, z, q), { shoulder: flat ? 30 : 6, blend: flat ? 60 : 36, drop: .1 });
    for (let k = 0; k < 2; k++) { if (k ? x > 700 || x < -20 || z < 560 : x < 180 || z > 420) continue; const R = RIV[k], c = this.shore(k, x, z); if (c > 60) continue; const n = q.d < 26 ? 3 + 40 * smoothstep(10, 26, q.d) : 43, bed = R.y - 1.6 + 2.4 * smoothstep(-3, 5, c); const v = c < 0 ? R.y - 1.7 : bed + (Math.max(h, R.y + .5) - bed) * smoothstep(0, n, c); h = c < 1.5 ? Math.min(h, v) : v; }
    return h;
  }
}
