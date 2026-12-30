// Aircraft and the eagle, built from cross-sections measured in metres: nose towards +z, up +y, origin at the middle. Unarmed, plain "USA" lettering only. Sizes and sources: docs/america_research.md.
import { m } from './kit.js'; import { SIGN2 } from './tex.js'; import { clamp, smoothstep } from '../../lib/noise.js';
const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t;
/** reads a table [[x, a, b, ...], ...] with smooth steps between rows */
export const table = (T, x) => { if (x <= T[0][0]) return T[0].slice(1); for (let i = 0; i < T.length - 1; i++) if (x <= T[i + 1][0]) { const t = (x - T[i][0]) / (T[i + 1][0] - T[i][0]); return T[i].slice(1).map((v, k) => lerp(v, T[i + 1][k + 1], t)); } return T.at(-1).slice(1); };
/* ------------------------------------------------ SR-71: 32.7 m long, 16.9 m span, fins leaning inward ------------------------------------------------ */
export function blackbird(b, low) {
  const bk = m('skin', '#1c1f28'), dk = m('flat', '#0b0c10'), ti = m('steel', '#6a625c'), wh = '#cfd3da', n = low ? 14 : 26, Z = t => 16.35 - t;
  // t, half width of the sharp chine, body radius, height of the body centre, thickness of the chine
  const B = [[0, .03, .03, 0, .01], [.6, .16, .13, .0, .03], [1.6, .42, .30, .02, .06], [3, .80, .50, .05, .09], [5, 1.20, .68, .12, .13], [7, 1.50, .78, .17, .16], [9.5, 1.72, .83, .15, .18], [12.5, 1.88, .83, .10, .20], [15.5, 2.05, .82, .05, .22], [18, 2.2, .82, .03, .24], [22, 2.1, .80, .02, .22], [26, 1.7, .70, .02, .16], [29, 1.1, .50, .03, .10], [31, .45, .28, .04, .05], [32.3, .10, .10, .05, .02]];
  const st = low ? B.map(r => r[0]).filter((_, i) => i !== 1 && i !== 10) : [0, .3, .6, 1.1, 1.6, 2.3, 3, 4, 5, 6, 7, 8.2, 9.5, 11, 12.5, 14, 15.5, 18, 20, 22, 24, 26, 27.5, 29, 30, 31, 32.3];
  const skin = (w, r, y, c) => { const o = []; for (let k = 0; k < n; k++) { const a = k / n * TAU, x = Math.cos(a) * w, q = Math.abs(x) / w, up = Math.sin(a) >= 0, ed = c * (1 - q * q), bd = r * r > x * x ? Math.sqrt(r * r - x * x) : 0; o.push([x, up ? y + Math.max(ed * 1.1, bd * 1.05 - r * .06) : y - Math.max(ed * .8, bd * .72 - r * .1), 0]); } return o; };
  b.grid(st.map(t => { const [w, r, y, c] = table(B, t); return skin(w, r, y, c).map(p => [p[0], p[1], Z(t)]); }), bk, { closed: true, out: 0, su: 3, sv: 5 });
  // delta wing: inner panel to the engine, then the outer panel with its rounded tip
  for (const s of [-1, 1]) {
    b.wing([[[s * 1.2, .02, Z(16.0)], [s * 1.2, .02, Z(28.6)], .52], [[s * 3.9, .0, Z(19.8)], [s * 3.9, 0, Z(28.5)], .40], [[s * 5.75, 0, Z(22.4)], [s * 5.75, 0, Z(28.3)], .32], [[s * 7.5, 0, Z(25.0)], [s * 7.5, 0, Z(28.35)], .18], [[s * 8.25, 0, Z(26.4)], [s * 8.25, 0, Z(28.4)], .11], [[s * 8.47, 0, Z(27.5)], [s * 8.47, 0, Z(28.3)], .05]], [0, 1, 0], bk, { n: low ? 3 : 6 });
    const x = s * 4.85, R = [[14.6, .02], [15.6, .26], [16.6, .50], [17.3, .60]], k = low ? 10 : 20, ring = (t, r, y = 0) => Array.from({ length: k }, (_, i) => { const a = i / k * TAU; return [x + Math.cos(a) * r, y + Math.sin(a) * r, Z(t)]; });
    b.grid(R.map(([t, r]) => ring(t, r)), m('skin', '#2a2d36'), { closed: true, out: 0 }); // the inlet spike
    b.grid([[17.3, .60], [17.0, .70], [16.72, .80], [16.70, .84], [17.6, .93], [19.5, 1.0], [23, 1.0], [26, .96], [28, .88], [28.9, .80]].map(([t, r]) => ring(t, r)), bk, { closed: true, out: -1, su: 2, sv: 3 });
    b.grid([[28.9, .80], [29.5, .73], [29.5, .66], [28.2, .60], [27.6, .5]].map(([t, r]) => ring(t, r)), (i) => i < 2 ? ti : m('steel', '#8a5a3a', i > 2 ? 2.5 : .3), { closed: true, out: -1 });
    { const a = -s * .262, up = [Math.sin(a), Math.cos(a), 0], P = (t, h) => [x + up[0] * h, .55 + up[1] * h, Z(t)]; b.wing([[P(23.0, 0), P(28.6, 0), .34], [P(24.0, .9), P(28.9, .9), .28], [P(26.0, 2.7), P(29.1, 2.7), .13], [P(26.7, 3.05), P(28.9, 3.05), .05]], [Math.cos(a), -Math.sin(a), 0], bk, { n: low ? 3 : 6 }); if (!low) b.quad(...(s > 0 ? [P(28.2, 1.1), P(26.4, 1.1), P(26.4, 1.75), P(28.2, 1.75)] : [P(26.4, 1.1), P(28.2, 1.1), P(28.2, 1.75), P(26.4, 1.75)]).map(p => [p[0] + s * .16, p[1], p[2]]), m('sign2', '#8a8f9a'), [.03, .06, .22, .19]); }
  }
  // cockpit: two crew windows either side of a sharp spine
  for (const [t0, t1] of [[4.7, 6.1], [6.7, 7.7]]) for (const s of [-1, 1]) { const at = (t, a) => { const [, r, y] = table(B, t); return [s * Math.sin(a) * r * 1.02, y + Math.cos(a) * r * 1.04 - r * .02, Z(t)]; }; const q = [at(t0 + .35, .30), at(t1, .22), at(t1, 1.0), at(t0, .95)]; s > 0 ? b.quad(q[3], q[2], q[1], q[0], m('glass', '#8a7440')) : b.quad(q[0], q[1], q[2], q[3], m('glass', '#8a7440')); }
  // the thin outline markings, dulled red walk lines
  if (!low) for (const s of [-1, 1]) for (const [x0, t0, x1, t1] of [[2.3, 20.5, 3.6, 21.6], [3.6, 21.6, 3.6, 27.2], [2.3, 27.4, 3.6, 27.2]]) b.quad([s * x0, .30, Z(t0)], [s * x0, .30, Z(t0 + .10)], [s * x1, .27, Z(t1 + .10)], [s * x1, .27, Z(t1)], m('flat', '#7a2a2c'), [0, 0, 1, 1], [0, 1, 0]);
  return { jets: [-1, 1].map(s => [s * 4.85, 0, Z(29.3), .62]) };
}
/* ------------------------------------------------ F-35: 15.6 m long, 10.7 m span, fins leaning outward ------------------------------------------------ */
export function lightning(b, low, hover = false) {
  const g = m('skin', '#8b939c'), g2 = m('skin', '#7a828c'), dk = m('flat', '#14161b'), ti = m('steel', '#7b6f66'), n = low ? 14 : 24, Z = t => 7.8 - t;
  // t, half width at the shoulder, height of the edge line, top, bottom, roundness
  const B = [[0, .02, .0, .02, .02], [.5, .22, .0, .15, .17], [1.3, .46, .0, .34, .36], [2.4, .74, .02, .56, .54], [3.4, .95, .06, .72, .66], [4.3, 1.28, .10, .84, .74], [5.0, 1.72, .14, .90, .80], [6.2, 1.98, .14, .98, .86], [8, 2.02, .12, 1.0, .88], [10, 1.95, .10, .92, .84], [11.6, 1.72, .08, .80, .76], [13, 1.28, .06, .70, .66], [14.0, .86, .04, .62, .60]];
  const st = low ? B.map(r => r[0]).filter((_, i) => i !== 1 && i !== 7) : [0, .25, .5, .9, 1.3, 1.85, 2.4, 2.9, 3.4, 3.85, 4.3, 4.65, 5, 5.6, 6.2, 7.1, 8, 9, 10, 10.8, 11.6, 12.3, 13, 13.5, 14];
  b.grid(st.map(t => { const [w, y, h, d] = table(B, t), o = []; for (let k = 0; k < n; k++) { const a = k / n * TAU, c = Math.cos(a), s = Math.sin(a), e = .92, x = Math.sign(c) * Math.abs(c) ** e * w; o.push([x, y + (s >= 0 ? h : d) * Math.sign(s) * Math.abs(s) ** (s > 0 ? 1.5 : 1.25), Z(t)]); } return o; }), g, { closed: true, out: 0, su: 3, sv: 3 });
  // canopy: gold-tinted bubble with a frame behind
  b.grid([[1.75, .02, .02], [2.15, .30, .22], [2.8, .42, .46], [3.5, .46, .60], [4.2, .42, .52], [4.9, .26, .30], [5.4, .04, .06]].map(([t, w, h]) => { const base = table(B, t)[2] + table(B, t)[1] - .10, o = []; for (let k = 0; k <= 10; k++) { const a = Math.PI * k / 10; o.push([Math.cos(a) * w * 1.05, base + Math.sin(a) * h, Z(t)]); } return o; }), m('glass', '#5a4426'), { out: -1 });
  for (const s of [-1, 1]) {
    // side intakes: a dark mouth behind the smooth bump
    b.grid([[4.25, 1.62, .06, .60], [4.7, 1.80, .06, .68], [5.4, 2.02, .08, .66], [6.8, 2.06, .12, .40]].map(([t, x, y, h]) => { const o = []; for (let k = 0; k <= 6; k++) { const a = -Math.PI / 2 + Math.PI * k / 6; o.push([s * (x - .42 + Math.cos(a) * .46), y + Math.sin(a) * h, Z(t + Math.sin(a) * .22)]); } return o; }), g, { out: -s });
    { const q = [[s * .95, -.50, Z(4.3)], [s * 1.52, -.42, Z(4.3)], [s * 1.54, .46, Z(4.5)], [s * .95, .62, Z(4.55)]]; s > 0 ? b.quad(q[0], q[1], q[2], q[3], dk) : b.quad(q[1], q[0], q[3], q[2], dk); }
    b.wing([[[s * 1.5, .16, Z(5.3)], [s * 1.5, .12, Z(11.2)], .40], [[s * 2.2, .15, Z(6.1)], [s * 2.2, .11, Z(11.05)], .34], [[s * 3.8, .13, Z(7.55)], [s * 3.8, .10, Z(10.55)], .20], [[s * 5.2, .10, Z(8.75)], [s * 5.2, .09, Z(10.2)], .09], [[s * 5.35, .10, Z(9.1)], [s * 5.35, .09, Z(10.1)], .04]], [0, 1, 0], g, { n: low ? 3 : 5 });
    b.wing([[[s * 1.15, .02, Z(11.6)], [s * 1.15, .02, Z(15.0)], .22], [[s * 2.0, .02, Z(12.3)], [s * 2.0, .02, Z(15.35)], .18], [[s * 3.4, .02, Z(13.9)], [s * 3.4, .02, Z(15.2)], .06], [[s * 3.5, .02, Z(14.3)], [s * 3.5, .02, Z(15.0)], .03]], [0, 1, 0], g2, { n: low ? 3 : 5 });
    { const a = s * .42, up = [Math.sin(a), Math.cos(a)], P = (t, h) => [s * 1.42 + up[0] * h, .55 + up[1] * h, Z(t)]; b.wing([[P(9.7, 0), P(13.2, 0), .22], [P(11.0, 1.3), P(13.5, 1.3), .15], [P(12.2, 2.65), P(13.75, 2.65), .06], [P(12.6, 2.75), P(13.6, 2.75), .03]], [Math.cos(a), -Math.sin(a), 0], g, { n: low ? 3 : 5 }); }
    b.can([s * 1.12, -.02, Z(12.2)], [s * 1.12, .0, Z(14.6)], .24, g2, low ? 6 : 10, { dome: .5 }); // tail booms
    if (!low) { const q = [[s * 3.0, .27, Z(9.6)], [s * 3.0, .27, Z(8.5)], [s * 4.1, .23, Z(8.7)], [s * 4.1, .23, Z(9.6)]]; b.quad(...(s > 0 ? [q[3], q[0], q[1], q[2]] : [q[0], q[3], q[2], q[1]]), m('sign2', '#5c646e'), SIGN2.usa, [0, 1, 0]); }
  }
  const k = low ? 10 : 18, noz = (c, dir, r0) => { const [dy, dz] = dir, up = [0, -dz, dy], R = (q, r) => Array.from({ length: k }, (_, i) => { const a = i / k * TAU, x = Math.cos(a) * r, u = Math.sin(a) * r; return [x, c[1] + dy * q + up[1] * u, c[2] + dz * q + up[2] * u]; }); b.grid([R(-.5, r0), R(0, r0 * .98), R(.7, r0 * .86), R(.95, r0 * .76)], m('steel', '#8d8680'), { closed: true, out: -1, su: 2 }); b.grid([R(.95, r0 * .76), R(.9, r0 * .68), R(.3, r0 * .55), R(.1, .02)], (i) => m('steel', '#9a6040', i > 1 ? 2.6 : .3), { closed: true, out: -1 }); };
  if (hover) { noz([0, -.35, Z(13.9)], [-1, -.12], .62); b.ball(0, -.02, Z(13.9), .66, ti, k, 6); // nozzle swung down
    { const P = [[-.62, .98, Z(4.9)], [.62, .98, Z(4.9)], [.62, 2.15, Z(5.75)], [-.62, 2.15, Z(5.75)]]; b.quad(P[0], P[1], P[2], P[3], g); b.quad(P[1], P[0], P[3], P[2], g2); b.lathe(0, Z(6.0), low ? 10 : 18, [[.62, .985], [.02, .99]], dk); } // lift-fan door behind the cockpit
    for (const s of [-1, 1]) for (const [z, l] of [[Z(4.2), 0], [Z(9.4), 1]]) { if (!l && s > 0) continue; const x = l ? s * 1.5 : 0; b.bar([x, -.6, z], [x * 1.12, -1.55, z], .08, m('flat', '#e6e8ea'), 5); b.can([x * 1.12 - .12, -1.65, z], [x * 1.12 + .12, -1.65, z], .30, m('flat', '#1c1d20'), low ? 7 : 12, { dome: .2 }); } }
  else noz([0, .02, Z(14.0)], [0, -1], .66);
  return { jets: hover ? [[0, -1.35, Z(13.8), .5]] : [[0, .02, Z(14.95), .5]] };
}
/* ------------------------------------------------ space shuttle stack: 56 m, standing on its boosters, y = 0 at the booster nozzles; orbiter on the +z side ------------------------------------------------ */
export function shuttle(b, low) {
  const wh = m('skin', '#f3f4f4'), bk = m('skin', '#23252b'), or = m('crust', '#d8752c'), st = m('steel', '#9a9ea6'), n = low ? 14 : 28, dk = m('flat', '#101216');
  b.lathe(0, 0, n, [[.3, 9.4], [2.6, 9.9], [4.0, 11.6], [4.2, 13.6], [4.2, 41.5], [4.05, 44.6], [3.5, 48.4], [2.55, 51.9], [1.35, 54.8], [.5, 56.0], [.16, 56.6], [.02, 57.2]], or, { ru: 5, rv: 7 }); b.lathe(0, 0, n, [[4.24, 38.6], [4.24, 41.2]], m('crust', '#b8602a'), { ru: 5 });
  for (const s of [-1, 1]) { const x = s * 6.05; b.lathe(x, 0, n - 4, [[1.92, .1], [1.5, 1.3], [1.05, 2.2]].reverse().map(p => p).sort((p, q) => p[1] - q[1]), st, { ru: 2 }); b.lathe(x, 0, n - 4, [[2.6, 2.0], [1.95, 4.2], [1.86, 4.6], [1.86, 39.6], [1.5, 42.2], [.8, 44.6], [.14, 45.7]], wh, { ru: 3, rv: 8 }); for (const y of [4.8, 14.5, 24.2, 33.8]) b.lathe(x, 0, n - 4, [[1.95, y], [1.95, y + .5]], m('flat', '#c9ccd2')); b.lathe(x, 0, n - 4, [[1.90, 36.4], [1.90, 37.4]], m('flat', '#20232a')); for (const y of [13, 37]) b.bar([x * .72, y, 0], [x * .62, y, 0], .5, st, 5); }
  // orbiter, built lying down then stood up: local y along the stack (nose up), belly towards the tank
  const Y0 = 9.0, zc = 7.2; // t from the nose, half width, top, belly
  const B = [[0, .05, .05, .05], [.5, .85, .62, .75], [1.6, 1.55, 1.25, 1.35], [3.4, 2.15, 2.1, 1.9], [5.2, 2.45, 3.0, 2.15], [7.0, 2.6, 3.2, 2.2], [12, 2.65, 3.2, 2.2], [22, 2.65, 3.2, 2.2], [28, 2.7, 3.25, 2.2], [31.5, 2.75, 3.3, 2.15]], N = low ? 16 : 28, yy = t => Y0 + 33.0 - t, sts = low ? B.map(r => r[0]) : [0, .2, .5, 1, 1.6, 2.4, 3.4, 4.3, 5.2, 6, 7, 9.5, 12, 17, 22, 25, 28, 31.5];
  b.grid(sts.map(t => { const [w, h, d] = table(B, t), o = []; for (let k = 0; k < N; k++) { const a = k / N * TAU, c = Math.cos(a), s = Math.sin(a), e = s > 0 ? .62 : .34; o.push([Math.sign(c) * Math.abs(c) ** e * w, yy(t), zc + (s > 0 ? h : d) * Math.sign(s) * Math.abs(s) ** (s > 0 ? .85 : .45)]); } return o; }), (i, k) => (k / N > .5 && k / N < 1) || i < (low ? 2 : 3) ? bk : wh, { closed: true, out: 0, su: 4, sv: 8, caps: true });
  // cockpit windows, payload-bay doors line, name
  for (const s of [-1, 0, 1]) { const x = s * .92, w = .40, t = 4.35 + Math.abs(s) * .12, zf = q => { const [, h] = table(B, q); return zc + h - Math.abs(s) * .42; }; b.quad([x - w, yy(t + .62), zf(t + .62) + .10], [x + w, yy(t + .62), zf(t + .62) + .10], [x + w * .86, yy(t - .42), zf(t - .42) + .10], [x - w * .86, yy(t - .42), zf(t - .42) + .10], dk); } b.box(0, yy(27.5), zc + 3.22, .12, 19.5, .06, m('flat', '#b9bec8'), { faces: 'f' });
  for (const s of [-1, 1]) {
    // double-delta wing with black leading edge and underside
    const W = [[2.2, 12.2, 30.6, .9], [3.2, 16.6, 31.0, .86], [4.6, 21.8, 31.3, .74], [7.6, 25.2, 31.2, .50], [11.2, 28.6, 31.0, .26], [11.9, 29.6, 30.9, .12]].map(([x, l, t, h]) => [[s * x, yy(l), zc - 1.55], [s * x, yy(t), zc - 1.55], h]); const nn = low ? 3 : 6; b.wing(W, [0, 0, 1], (i, j) => j <= nn && j > (low ? 0 : 1) ? wh : bk, { n: nn });
    b.quad(...(s > 0 ? [[5.2, 0], [9.4, 0], [9.4, 1], [5.2, 1]] : [[-9.4, 0], [-5.2, 0], [-5.2, 1], [-9.4, 1]]).map(([x, v]) => [x, yy(30) + v * 2.8, zc - 1.14 + (1 - Math.abs(x) / 12) * .3]), s > 0 ? m('sign2', '#fff') : m('flag', '#fff'), s > 0 ? SIGN2.usa : [0, 0, 1, 1]);
    b.can([s * 2.05, yy(33.0), zc + 2.7], [s * 1.75, yy(27.4), zc + 2.7], 1.35, wh, low ? 8 : 14, { dome: 1.1 }); b.lathe(s * 2.0, zc + 2.9, low ? 7 : 12, [[.95, yy(34.6)], [.45, yy(33.2)]].reverse().sort((p, q) => p[1] - q[1]), st);
  }
  { const P = (t, h) => [0, yy(t), zc + 3.1 + h]; b.wing([[P(25.4, 0), P(32.4, 0), .8], [P(28.8, 3.6), P(33.6, 3.6), .6], [P(32.0, 7.8), P(35.2, 7.8), .32]], [1, 0, 0], (i, j) => j === 0 ? bk : wh, { n: low ? 3 : 5 }); }
  const E = [[0, 1.75], [-1.45, -.55], [1.45, -.55]]; for (const [x, z] of E) b.lathe(x, zc + z + .6, low ? 9 : 16, [[1.2, yy(35.4)], [1.05, yy(34.6)], [.55, yy(32.6)], [.4, yy(31.6)]], st, { ru: 2 }); b.box(0, yy(33.6), zc - 1.9, 5.0, 2.2, .35, bk);
  return { srb: [[-6.05, .2, 0], [6.05, .2, 0]], main: E.map(([x, z]) => [x, yy(35.4), zc + z + .6]) };
}
/* ------------------------------------------------ bald eagle, wings spread along x (joint mode -99 beats them). Real one: 2.0-2.3 m span; scaled up when placed ------------------------------------------------ */
export function eagle(b, low) {
  const br = m('cloth', '#4a2f1c'), dk = m('cloth', '#2c1c12'), wh = m('cloth', '#fbf8f0'), ye = m('flat', '#f2a81a'), n = low ? 8 : 14;
  const body = [[.50, .015, .0, .0], [.44, .055, .035, .006], [.37, .072, .055, .012], [.29, .078, .055, .0], [.20, .105, .05, -.012], [.08, .135, .05, -.03], [-.06, .135, .04, -.03], [-.20, .10, .02, -.02], [-.30, .07, .0, -.005], [-.36, .05, -.0, .0]];
  b.grid(body.map(([z, r, y]) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return [Math.cos(a) * r, y * .5 + Math.sin(a) * r * .86, z]; })), (i) => i < 4 ? wh : i > 7 ? wh : br, { closed: true, out: 0, su: 2, sv: 3, caps: true });
  // hooked beak, brow and eye
  b.grid([[.455, .034, .036, .0], [.50, .027, .032, -.002], [.545, .017, .024, -.010], [.572, .008, .012, -.028], [.576, .002, .003, -.050]].map(([z, rx, ry, y]) => Array.from({ length: 7 }, (_, i) => { const a = i / 7 * TAU; return [Math.cos(a) * rx, .014 + y + Math.sin(a) * ry, z]; })), ye, { closed: true, out: 0, caps: true });
  for (const s of [-1, 1]) { b.ball(s * .045, .040, .437, .0145, ye, 7, 5); b.ball(s * .0535, .041, .443, .009, m('flat', '#0c0a08'), 6, 4); b.bar([s * .056, .058, .43], [s * .036, .050, .475], .009, wh, 4, .004); }
  // tail fan
  { const k = low ? 5 : 9, U = [], L = []; for (let i = 0; i <= k; i++) { const a = (i / k - .5) * 1.0; U.push([Math.sin(a) * .07, .006, -.30 - Math.cos(a) * .04]); L.push([Math.sin(a) * .36 , .0, -.33 - Math.cos(a) * .34 + (i % 2 ? .014 : 0)]); } b.grid([U, L], wh, { out: 1, su: 3 }); b.grid([U, L], wh, { out: -1, su: 3 }); }
  for (const s of [-1, 1]) for (const z of [-.16]) { b.bar([s * .06, -.09, z], [s * .065, -.12, z - .12], .022, ye, 5, .012); }
  // wings: joint first, then a thick arm that thins to slotted primaries
  b.joint({ at: [0, .055, 0], amp: 1.0, spin: -99 });
  const W = [[.05, .19, -.17, .05], [.18, .20, -.20, .05], [.36, .235, -.19, .042], [.54, .245, -.17, .034], [.70, .215, -.17, .025], [.84, .15, -.19, .017]];
  for (const s of [-1, 1]) for (const f of [1, -1]) { b.grid(W.map(([x, l, t, h]) => { const r = [], q = low ? 4 : 7; for (let i = 0; i <= q; i++) { const u = i / q; r.push([s * x, .055 + (f > 0 ? 1.1 : .2) * h * Math.sqrt(u) * (1 - u) * 2.2 + (f < 0 ? -.004 : 0), l + (t - l) * u]); } return r; }), (i, j) => j < 2 ? br : j > (low ? 2 : 4) ? dk : br, { out: s * f, su: 2, sv: 3 });
    for (let k = 0; k < 7; k++) { const t = k / 6, a = .10 + t * 1.12, L = .36 - .10 * Math.abs(t - .25) - t * .10, x0 = .81 - t * .05, z0 = .13 - t * .29, dx = Math.cos(a), dz = -Math.sin(a) + .10, w = .032, P = (l, e, y) => [s * (x0 + dx * l + dz * e * -1), .062 + y - k * .0016, z0 + dz * l + dx * e]; const q = [P(0, w * 1.1, 0), P(L * .7, w * .8, .012), P(L, .006, .03), P(L * .7, -w * .6, .012), P(0, -w * 1.1, 0)]; for (let i = 1; i < 4; i++) f * s > 0 ? b.tri(q[0], q[i], q[i + 1], dk) : b.tri(q[0], q[i + 1], q[i], dk); } }
  b.joint();
}
export const SPAN = 1.18;
