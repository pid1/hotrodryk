// Flat harbour-city circuit: polygon with rounded corners, sampled then smoothed so curvature eases in and out.
const V = [[-310, 0, 95], [730, 0, 130], [800, -330, 120], [655, -520, 115], [660, -760, 115], [-250, -760, 135], [-430, -565, 100], [-285, -380, 90], [-440, -190, 95]];
export function route() {
  const raw = [], n = V.length, push = (x, z) => { const l = raw.at(-1); if (!l || Math.hypot(l[0] - x, l[1] - z) > 1e-3) raw.push([x, z]); };
  for (let i = 0; i < n; i++) {
    const a = V[(i + n - 1) % n], b = V[i], c = V[(i + 1) % n], r = b[2];
    let ux = a[0] - b[0], uz = a[1] - b[1], vx = c[0] - b[0], vz = c[1] - b[1]; const lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz); ux /= lu; uz /= lu; vx /= lv; vz /= lv;
    const ang = Math.acos(ux * vx + uz * vz), t = r / Math.tan(ang / 2), mx = ux + vx, mz = uz + vz, ml = Math.hypot(mx, mz), q = r / Math.sin(ang / 2), cx = b[0] + mx / ml * q, cz = b[1] + mz / ml * q;
    const p0 = [b[0] + ux * t, b[1] + uz * t], p1 = [b[0] + vx * t, b[1] + vz * t]; let a0 = Math.atan2(p0[1] - cz, p0[0] - cx), a1 = Math.atan2(p1[1] - cz, p1[0] - cx), da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    for (let k = 0; k <= 16; k++) push(cx + Math.cos(a0 + da * k / 16) * r, cz + Math.sin(a0 + da * k / 16) * r);
  }
  // even 8 m samples
  const pts = []; let acc = 0; const m = raw.length; for (let i = 0; i < m; i++) { const p = raw[i], q = raw[(i + 1) % m], l = Math.hypot(q[0] - p[0], q[1] - p[1]); while (acc < l) { pts.push([p[0] + (q[0] - p[0]) * acc / l, p[1] + (q[1] - p[1]) * acc / l]); acc += 8; } acc -= l; }
  const N = pts.length; let s = pts; for (let it = 0; it < 26; it++) s = s.map((p, i) => { const a = s[(i + N - 1) % N], b = s[(i + 1) % N]; return [(a[0] + b[0] + 2 * p[0]) / 4, (a[1] + b[1] + 2 * p[1]) / 4]; });
  let k = 0, bd = 1e9; s.forEach((p, i) => { const d = Math.hypot(p[0], p[1]); if (d < bd) { bd = d; k = i; } }); s = [...s.slice(k), ...s.slice(0, k)];
  const out = []; for (let i = 0; i < N - 2; i += 4) out.push([+s[i][0].toFixed(2), 0, +s[i][1].toFixed(2)]); return out;
}
