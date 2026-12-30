// Undersea City circuit: polygon with rounded corners, evenly sampled and smoothed, then given a height keyed on the lap fraction. Sea level is y = 0.
const V = [[-470, 0, 120], [560, 0, 130], [780, -300, 130], [600, -600, 130], [190, -520, 170], [-80, -800, 140], [-520, -760, 130], [-640, -330, 150]].map(([x, z, r]) => [x * .97, z * .965, r]);
/** lap fraction -> road height. Pier at +7, plunge, seabed, trench, city, climb and leap */
const Y = [[0, 7], [.05, 7], [.118, -25], [.2, -28], [.3, -31], [.42, -35], [.5, -38], [.575, -58], [.63, -58], [.69, -42], [.8, -40], [.868, -37], [.947, 7], [1, 7]];
/** what the seabed does under the road where the road is not lying on it */
const FL = [[0, -13], [.05, -14], [.105, -25.5], [.118, -90], [.868, -90], [.885, -36], [.947, -17], [1, -13]];
const run = (T, f) => { f = ((f % 1) + 1) % 1; for (let i = 0; i < T.length - 1; i++) if (f <= T[i + 1][0]) { const t = (f - T[i][0]) / (T[i + 1][0] - T[i][0]), k = t * t * (3 - 2 * t); return T[i][1] + (T[i + 1][1] - T[i][1]) * k; } return T[0][1]; };
export const roadY = f => run(Y, f);
/** true height of the seabed at the road's centre line */
export const floorY = f => { f = ((f % 1) + 1) % 1; const y = roadY(f); return f > .112 && f < .874 ? y - .4 : Math.min(y - .4, run(FL, f)); };
export function route() {
  const raw = [], n = V.length, push = (x, z) => { const l = raw.at(-1); if (!l || Math.hypot(l[0] - x, l[1] - z) > 1e-3) raw.push([x, z]); };
  for (let i = 0; i < n; i++) {
    const a = V[(i + n - 1) % n], b = V[i], c = V[(i + 1) % n], r = b[2]; let ux = a[0] - b[0], uz = a[1] - b[1], vx = c[0] - b[0], vz = c[1] - b[1]; const lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz); ux /= lu; uz /= lu; vx /= lv; vz /= lv;
    const ang = Math.acos(ux * vx + uz * vz), t = r / Math.tan(ang / 2), mx = ux + vx, mz = uz + vz, ml = Math.hypot(mx, mz), q = r / Math.sin(ang / 2), cx = b[0] + mx / ml * q, cz = b[1] + mz / ml * q;
    const a0 = Math.atan2(b[1] + uz * t - cz, b[0] + ux * t - cx); let da = Math.atan2(b[1] + vz * t - cz, b[0] + vx * t - cx) - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    for (let k = 0; k <= 16; k++) push(cx + Math.cos(a0 + da * k / 16) * r, cz + Math.sin(a0 + da * k / 16) * r);
  }
  const pts = []; let acc = 0; for (let i = 0; i < raw.length; i++) { const p = raw[i], q = raw[(i + 1) % raw.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); while (acc < l) { pts.push([p[0] + (q[0] - p[0]) * acc / l, p[1] + (q[1] - p[1]) * acc / l]); acc += 8; } acc -= l; }
  const N = pts.length; let s = pts; for (let it = 0; it < 26; it++) s = s.map((p, i) => { const a = s[(i + N - 1) % N], b = s[(i + 1) % N]; return [(a[0] + b[0] + 2 * p[0]) / 4, (a[1] + b[1] + 2 * p[1]) / 4]; });
  let k = 0, bd = 1e9; s.forEach((p, i) => { const d = Math.hypot(p[0], p[1]); if (d < bd) { bd = d; k = i; } }); s = [...s.slice(k), ...s.slice(0, k)];
  const out = []; for (let i = 0; i < N - 2; i += 4) out.push([+s[i][0].toFixed(2), +roadY(i / N).toFixed(2), +s[i][1].toFixed(2)]); return out;
}
/** zones as lap fractions */
export const Z = { plunge0: .05, water: .088, tubeA0: .168, tubeA1: .2, tubeB0: .222, tubeB1: .262, kelp0: .285, kelp1: .4, ship: .468, trench0: .525, trench1: .655, city0: .675, city1: .79, octo: .838, rise: .87, surf: .935 };
