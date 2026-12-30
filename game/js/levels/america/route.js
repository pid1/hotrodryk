// The lap: a polygon with rounded corners, evenly sampled and smoothed, lifted by a height profile keyed on lap fraction. All coordinates in metres; s = 0 is the start line on the Mall.
import { clamp } from '../../lib/noise.js';
const V = [[-590, 0, 145], [560, 0, 160], [640, -525, 160], [215, -575, 190], [-20, -430, 165], [-300, -575, 165], [-790, -575, 150], [-740, -300, 250]];
const Y = [[0, 0], [.135, 0], [.20, 3], [.27, 13], [.31, 13], [.40, 11], [.47, 15], [.56, 12], [.625, 20], [.67, 20], [.74, 6], [.83, 5], [.88, 9], [.955, 9], [.985, 0], [1, 0]];
export const key = (K, f) => { for (let i = 0; i < K.length - 1; i++) if (f <= K[i + 1][0]) { const t = clamp((f - K[i][0]) / (K[i + 1][0] - K[i][0])), k = t * t * (3 - 2 * t); return K[i][1] + (K[i + 1][1] - K[i][1]) * k; } return K.at(-1)[1]; };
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
  let k = 0, bd = 1e9; s.forEach((p, i) => { const d = Math.hypot(p[0], p[1]); if (d < bd) { bd = d; k = i; } }); s = [...s.slice(k), ...s.slice(0, k)];
  const out = []; for (let i = 0; i < N - 2; i += 4) out.push([+s[i][0].toFixed(2), +key(Y, i / N).toFixed(2), +s[i][1].toFixed(2)]); return out;
}
