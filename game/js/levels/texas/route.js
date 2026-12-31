// The lap: a polygon with rounded corners, evenly sampled and smoothed, lifted by a height profile. Metres; s = 0 is the start line, heading west into the sunset.
import { clamp } from '../../lib/noise.js';
const V = [[-560, 120, 160], [-630, -440, 150], [-250, -600, 200], [130, -455, 190], [470, -600, 200], [800, -545, 150], [760, -160, 400], [785, 165, 150], [330, 135, 260]];
/** height of the road in metres, by place on the lap (metres) */
const Y = [[0, 0], [430, 0], [640, 5], [1010, 7], [1300, 4], [1700, 6], [1990, 11], [2150, 9], [2470, 9], [2640, 8], [2790, 2], [3200, 2], [3340, 0], [9999, 0]];
const key = (K, s) => { for (let i = 0; i < K.length - 1; i++) if (s <= K[i + 1][0]) { const t = clamp((s - K[i][0]) / (K[i + 1][0] - K[i][0])), k = t * t * (3 - 2 * t); return K[i][1] + (K[i + 1][1] - K[i][1]) * k; } return K.at(-1)[1]; };
export function route() {
  const raw = [], n = V.length, push = (x, z) => { const l = raw.at(-1); if (!l || Math.hypot(l[0] - x, l[1] - z) > 1e-3) raw.push([x, z]); };
  for (let i = 0; i < n; i++) {
    const a = V[(i + n - 1) % n], b = V[i], c = V[(i + 1) % n], r = b[2]; let ux = a[0] - b[0], uz = a[1] - b[1], vx = c[0] - b[0], vz = c[1] - b[1]; const lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz); ux /= lu; uz /= lu; vx /= lv; vz /= lv;
    const g = Math.acos(clamp(ux * vx + uz * vz, -1, 1)), t = r / Math.tan(g / 2), mx = ux + vx, mz = uz + vz, ml = Math.hypot(mx, mz), q = r / Math.sin(g / 2), cx = b[0] + mx / ml * q, cz = b[1] + mz / ml * q;
    const a0 = Math.atan2(b[1] + uz * t - cz, b[0] + ux * t - cx); let da = Math.atan2(b[1] + vz * t - cz, b[0] + vx * t - cx) - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    for (let k = 0; k <= 16; k++) push(cx + Math.cos(a0 + da * k / 16) * r, cz + Math.sin(a0 + da * k / 16) * r);
  }
  const P = []; let acc = 0; for (let i = 0; i < raw.length; i++) { const p = raw[i], q = raw[(i + 1) % raw.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); while (acc < l) { P.push([p[0] + (q[0] - p[0]) * acc / l, p[1] + (q[1] - p[1]) * acc / l]); acc += 8; } acc -= l; }
  const N = P.length; let s = P; for (let k = 0; k < 24; k++) s = s.map((p, i) => { const a = s[(i + N - 1) % N], b = s[(i + 1) % N]; return [(a[0] + b[0] + 2 * p[0]) / 4, (a[1] + b[1] + 2 * p[1]) / 4]; });
  let k = 0, bd = 1e9; s.forEach((p, i) => { const d = Math.hypot(p[0] - 130, p[1] - 128); if (d < bd) { bd = d; k = i; } }); s = [...s.slice(k), ...s.slice(0, k)];
  const out = []; for (let i = 0; i < N - 2; i += 4) out.push([+s[i][0].toFixed(2), +key(Y, i * 8).toFixed(2), +s[i][1].toFixed(2)]); return out;
}
