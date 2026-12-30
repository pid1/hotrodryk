// Marigold Night circuit: polygon with rounded corners, evenly sampled, smoothed, then lifted by a height profile keyed on lap fraction.
const V = [[-400, 0, 120], [585, 0, 125], [650, -330, 110], [480, -590, 120], [150, -520, 150], [-90, -720, 125], [-420, -640, 120], [-520, -270, 130]];
/** lap fraction -> road height (metres). The town is flat, the road climbs the ravine to the tunnel, then rolls down to the lake. */
const Y = [[0, 0], [.2, 0], [.3, 5], [.4, 15], [.47, 17], [.56, 10], [.66, 7], [.76, 3], [.84, 2], [.93, .5], [.96, 0], [1, 0]];
const ys = f => { for (let i = 0; i < Y.length - 1; i++) if (f <= Y[i + 1][0]) { const t = (f - Y[i][0]) / (Y[i + 1][0] - Y[i][0]), k = t * t * (3 - 2 * t); return Y[i][1] + (Y[i + 1][1] - Y[i][1]) * k; } return 0; };
export function route() {
  const raw = [], n = V.length, push = (x, z) => { const l = raw.at(-1); if (!l || Math.hypot(l[0] - x, l[1] - z) > 1e-3) raw.push([x, z]); };
  for (let i = 0; i < n; i++) {
    const a = V[(i + n - 1) % n], b = V[i], c = V[(i + 1) % n], r = b[2]; let ux = a[0] - b[0], uz = a[1] - b[1], vx = c[0] - b[0], vz = c[1] - b[1]; const lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz); ux /= lu; uz /= lu; vx /= lv; vz /= lv;
    const ang = Math.acos(ux * vx + uz * vz), t = r / Math.tan(ang / 2), mx = ux + vx, mz = uz + vz, ml = Math.hypot(mx, mz), q = r / Math.sin(ang / 2), cx = b[0] + mx / ml * q, cz = b[1] + mz / ml * q;
    let a0 = Math.atan2(b[1] + uz * t - cz, b[0] + ux * t - cx), da = Math.atan2(b[1] + vz * t - cz, b[0] + vx * t - cx) - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    for (let k = 0; k <= 16; k++) push(cx + Math.cos(a0 + da * k / 16) * r, cz + Math.sin(a0 + da * k / 16) * r);
  }
  const pts = []; let acc = 0; for (let i = 0; i < raw.length; i++) { const p = raw[i], q = raw[(i + 1) % raw.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); while (acc < l) { pts.push([p[0] + (q[0] - p[0]) * acc / l, p[1] + (q[1] - p[1]) * acc / l]); acc += 8; } acc -= l; }
  const N = pts.length; let s = pts; for (let it = 0; it < 26; it++) s = s.map((p, i) => { const a = s[(i + N - 1) % N], b = s[(i + 1) % N]; return [(a[0] + b[0] + 2 * p[0]) / 4, (a[1] + b[1] + 2 * p[1]) / 4]; });
  let k = 0, bd = 1e9; s.forEach((p, i) => { const d = Math.hypot(p[0], p[1]); if (d < bd) { bd = d; k = i; } }); s = [...s.slice(k), ...s.slice(0, k)];
  const out = []; for (let i = 0; i < N - 2; i += 4) out.push([+s[i][0].toFixed(2), +ys(i / N).toFixed(2), +s[i][1].toFixed(2)]); return out;
}
/** zones as lap fractions */
export const Z = { plaza: .1, street: .3, hill0: .285, tun0: .387, tun1: .431, aq0: .445, aq1: .575, field0: .582, field1: .74, lake0: .748, lake1: .862, garden1: .918, skull: .935 };
