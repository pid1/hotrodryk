// Monster Stadium circuit. The lap starts in front of the main stand, goes round the horseshoe end, back past the far stand, out through the
// players' tunnel, round the fairground and the mud, and in again through a second tunnel. Bowl centre line is z = 0; the road legs sit at z = +-95.
export const LEG = 95, EAST = 210, WEST = -310, TUN = -446; // bowl: straight part x WEST..EAST, round end centred on (EAST,0). Tunnels run x TUN..WEST
const V = [[-40, 95, 0], [305, 95, 95], [305, -95, 95], [-175, -95, 260], [-275, -76, 260], [-640, -76, 125], [-735, -350, 115], [-1010, -372, 125], [-1115, -40, 150], [-1010, 262, 125], [-735, 250, 120], [-630, 76, 120], [-275, 76, 260], [-175, 95, 260]];
/** x,z -> road height: the bowl is flat, the fairground climbs a little, the mud is low, the dragon stands on the hill */
const Y = [[0, 0], [.42, 0], [.50, 5], [.555, 4], [.62, 1], [.67, 3], [.735, 13], [.79, 10], [.86, 2], [.885, 0], [1, 0]];
const ys = f => { for (let i = 0; i < Y.length - 1; i++) if (f <= Y[i + 1][0]) { const t = (f - Y[i][0]) / (Y[i + 1][0] - Y[i][0]), k = t * t * (3 - 2 * t); return Y[i][1] + (Y[i + 1][1] - Y[i][1]) * k; } return 0; };
export function route() {
  const raw = [], n = V.length, push = (x, z) => { const l = raw.at(-1); if (!l || Math.hypot(l[0] - x, l[1] - z) > 1e-3) raw.push([x, z]); };
  for (let i = 0; i < n; i++) {
    const a = V[(i + n - 1) % n], b = V[i], c = V[(i + 1) % n], r = b[2]; if (!r) { push(b[0], b[1]); continue; } let ux = a[0] - b[0], uz = a[1] - b[1], vx = c[0] - b[0], vz = c[1] - b[1]; const lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz); ux /= lu; uz /= lu; vx /= lv; vz /= lv;
    const ang = Math.acos(ux * vx + uz * vz), t = r / Math.tan(ang / 2), mx = ux + vx, mz = uz + vz, ml = Math.hypot(mx, mz), q = r / Math.sin(ang / 2), cx = b[0] + mx / ml * q, cz = b[1] + mz / ml * q;
    let a0 = Math.atan2(b[1] + uz * t - cz, b[0] + ux * t - cx), da = Math.atan2(b[1] + vz * t - cz, b[0] + vx * t - cx) - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    for (let k = 0; k <= 16; k++) push(cx + Math.cos(a0 + da * k / 16) * r, cz + Math.sin(a0 + da * k / 16) * r);
  }
  const pts = []; let acc = 0; for (let i = 0; i < raw.length; i++) { const p = raw[i], q = raw[(i + 1) % raw.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); while (acc < l) { pts.push([p[0] + (q[0] - p[0]) * acc / l, p[1] + (q[1] - p[1]) * acc / l]); acc += 8; } acc -= l; }
  const N = pts.length; let s = pts; for (let it = 0; it < 14; it++) s = s.map((p, i) => { const a = s[(i + N - 1) % N], b = s[(i + 1) % N]; return [(a[0] + b[0] + 2 * p[0]) / 4, (a[1] + b[1] + 2 * p[1]) / 4]; });
  let k = 0, bd = 1e9; s.forEach((p, i) => { const d = Math.hypot(p[0] + 40, p[1] - LEG); if (d < bd) { bd = d; k = i; } }); s = [...s.slice(k), ...s.slice(0, k)];
  const out = []; for (let i = 0; i < N - 2; i += 4) out.push([+s[i][0].toFixed(2), +ys(i / N).toFixed(2), +s[i][1].toFixed(2)]); return out;
}
/** stretches of the lap in metres from the start line (lap length about 3560) */
export const Z = { curve0: 250, curve1: 540, flip: 1000, tunA0: 1064, tunA1: 1202, fair0: 1300, fair1: 1960, mud0: 2070, mud1: 2375, dragon: 2606, blob: 2975, fire0: 3010, fire1: 3140, tunB0: 3152, tunB1: 3288 };
