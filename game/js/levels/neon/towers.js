// Buildings. Street fronts (neon shop street, floodlit stone waterfront, brick lanes), plain dark towers for the city around, and the lit supertalls across the river.
// Original shapes in the spirit of a big river city at night: no real building, name or logo.
import { E, P, Fz, SHOP, CYAN, PINK, VIOLET, GOLD, CREAM, WHITE, RED, BLUE, boxPoly, roundBox, ngon, pick } from './city.js';
const DARK = [[.05, .055, .075], [.075, .075, .09], [.045, .06, .085], [.09, .08, .085]], ROOF = P([.03, .032, .045], .85), STEEL = P([.09, .09, .12], .4, .5), BRASS = P([.42, .3, .16], .35, .8);
const HUES = [CYAN, PINK, VIOLET, CYAN, BLUE, PINK, GOLD];
/** plain dark glass tower; most have one light gesture at most. o:{hue|null, k: line thickness} */
export function dark(b, R, w, d, y0, H, o = {}) {
  const c = pick(R, DARK), st = pick(R, [0, 1, 3, 0]), sd = R(), g = o.gain ?? 1.1, hue = o.hue === undefined ? (R() < .42 ? pick(R, HUES) : null) : o.hue, k = o.k ?? .16, t = R(), m = Math.min(w, d);
  if (t < .3) { const rp = roundBox(w, d, m * .3, b.lo ? 1 : 3); b.prism(rp, y0, H, Fz(st, sd, c, g), { cap: ROOF }); if (hue) for (const y of [H - .6, H - 5]) b.prism(rp.map(p => p.map(v => v * 1.02)), y, y + k * 4, E(hue, 1.9)); }
  else if (t < .62) { const h1 = y0 + (H - y0) * (.62 + R() * .2), q = .7; b.prism(boxPoly(w, d), y0, h1, Fz(st, sd, c, g), { cap: ROOF }); b.prism(boxPoly(w * q, d * q), h1, H, Fz(st, sd, c, g), { cap: ROOF }); if (hue) { for (const x of [-1, 1]) b.bar([x * w * .5, h1 * .35 + y0 * .65, d / 2], [x * w * .5, h1, d / 2], k, E(hue, 2.2)); b.box(0, H - .5, 0, w * q + .6, k * 4, d * q + .6, E(hue, 1.9)); } }
  else if (t < .82) { const T = H - m * .55; b.prism(boxPoly(w, d), y0, T, Fz(st, sd, c, g)); b.prism(boxPoly(w, d), T, H, Fz(1, sd, c, .35), { top: boxPoly(w * .3, d * .3), cap: ROOF }); b.bar([0, H, 0], [0, H + m * .7, 0], k, hue ? E(hue, 2) : STEEL); if (hue) b.prism(boxPoly(w + .5, d + .5), T, T + k * 4, E(hue, 2)); }
  else { b.lathe(0, 0, b.lo ? 9 : 18, [[m * .5, y0], [m * .5, H]], Fz(st, sd, c, g)); b.lathe(0, 0, b.lo ? 9 : 18, [[m * .5, H], [m * .42, H + 2], [0, H + 2.4]], ROOF); if (hue) b.lathe(0, 0, b.lo ? 9 : 18, [[m * .52, H - 3], [m * .52, H - 3 + k * 5]], E(hue, 2)); }
  if (H > 90 && R() < .5) b.halo(0, H + 6, 0, o.far ? 14 : 6, RED, 1.1, .7 + R()); return hue;
}
/** neon shop street: shops, dark stone piers, stepped top, one glowing fin. Returns its neon colour; b.fin = the fin still to be drawn (see fin), or null */
export function deco(b, R, M, w, d, H, detail) {
  b.use(M); const F = b.fine ?? b, c = pick(R, DARK), hue = pick(R, HUES), z = d / 2, st = pick(R, [2, 0, 5, 3]), sd = R(), h1 = Math.min(H, 13 + R() * 9), pier = P(c.map(v => v * 1.5 + .012), .45, .1);
  b.prism(boxPoly(w, d), 0, 4.7, SHOP(R())); b.box(0, 4.7, .4, w + .4, .9, d + .9, P(c, .35, .4), { bottom: true }); b.box(0, 4.76, .42, w + .5, .13, d + 1, E(hue, 2.6), { cap: null });
  b.prism(boxPoly(w - .6, d - .6), 5.6, h1, Fz(st, sd, c, .8), { cap: ROOF }); if (H > h1 + 6) { b.prism(boxPoly(w * .74, d * .74, 0, -d * .08), h1, H, Fz(st, sd, c, .8), { cap: ROOF }); if (R() < .6) b.box(0, H - .4, -d * .08, w * .74 + .5, .5, d * .74 + .5, E(hue, 1.8)); }
  const n = Math.max(2, Math.round(w / 6)); for (let i = 0; i <= n; i++) { const x = -w / 2 + .5 + (w - 1) * i / n; F.box(x, 5.6, z + .05, .7, h1 - 5.2 + (i % 2 ? 0 : 1.4), .7, pier); F.box(x, 0, z + .15, .6, 4.7, .5, pier); if (detail && i && i < n && R() < .55) F.box(x + 1.7, 5.75 + (R() * 2 | 0) * 3.2, z + .2, 1.05, .72, .5, P([.2, .2, .22], .5)); }
  b.fin = R() < .6 ? { x: (R() - .5) * w * .5, z, h1, hue, pier } : null;
  if (H > h1 + 40 && R() < .5) b.halo(0, H + 5, 0, 5, RED, 1.2, .8 + R()); return hue;
}
/** the glowing fin of the last shop: from y0 up, so that it can start above a sign instead of running through it */
export function fin(b, y0 = 5.6) { const f = b.fin; b.fin = null; if (!f) return; const { x, z, h1, hue, pier } = f; b.box(x, y0, z + .5, .5, h1 + 3 - y0, 1.3, pier); for (const q of [-.45, .45]) b.bar([x + q, y0 + .4, z + 1.2], [x + q, h1 + 3.4, z + 1.2], .09, E(hue, 2.7)); }
/** floodlit stone palaces along the water: rusticated base, columns, cornice, then a dome, a clock tower, a green pyramid or a plain parapet */
export function stone(b, R, M, w, d, k, low) {
  b.use(M); const F = b.fine ?? b, z = d / 2, c = pick(R, [[.62, .55, .44], [.56, .5, .42], [.66, .56, .42]]), sd = R(), g = 1.02, H = 24 + R() * 11, S = Fz(6, sd, c, g), led = E(CREAM, 1.7), trim = { c: c.map(v => v * .8), a: [0, .55, 0, .42] };
  b.prism(boxPoly(w, d), 0, H, S, { cap: ROOF }); b.box(0, 5.6, 0, w + .9, .7, d + .9, trim, { bottom: true, cap: led }); b.box(0, H - 5, 0, w + 1.1, .7, d + 1.1, trim, { bottom: true, cap: led }); b.box(0, H, 0, w + 1.8, 1, d + 1.8, trim, { bottom: true, cap: led });
  const n = Math.round(w / 3.5); for (let i = 0; i <= n; i++) { const x = -w / 2 + .3 + (w - .6) * i / n; if (Math.abs(x) < w * .3) F.lathe(x, z + .75, 9, [[.75, 6.3], [.6, 7], [.52, H - 6.4], [.8, H - 5]], { c: c, a: [0, .5, 0, .5] }); else F.box(x, 6.3, z + .1, .8, H - 11.3, .5, trim); }
  if (k === 0) { b.lathe(0, 0, low ? 10 : 20, [[7.4, H + 1], [7.4, H + 5.5]], S); b.lathe(0, 0, low ? 10 : 20, [[8, H + 5.5], [8, H + 6.3]], led); b.lathe(0, 0, low ? 10 : 20, [[7.6, H + 6.3], [7, H + 9.6], [5, H + 12.6], [2.2, H + 14.4], [1.2, H + 14.8]], { c: [.1, .5, .42], a: [0, .4, .3, .5] }); b.lathe(0, 0, 8, [[1.1, H + 14.8], [1.1, H + 17], [.1, H + 19.5]], E(GOLD, 1.8)); }
  else if (k === 1) { const T = H + 21; b.prism(boxPoly(8.5, 8.5), H + 1, T, S, { cap: ROOF }); b.box(0, T, 0, 9.6, .8, 9.6, trim, { bottom: true, cap: led }); for (const [x, zz, yaw] of [[0, 4.4, 0], [4.4, 0, Math.PI / 2], [-4.4, 0, -Math.PI / 2]]) clock(b, x, T - 5.4, zz, yaw); b.prism(boxPoly(7, 7), T + .8, T + 9, Fz(6, sd, c, .8), { top: boxPoly(2.4, 2.4), cap: ROOF }); b.bar([0, T + 9, 0], [0, T + 17, 0], .16, E(GOLD, 1.8)); }
  else if (k === 2) { b.prism(boxPoly(w * .6, d * .7), H + 1, H + 9, S, { cap: ROOF }); b.box(0, H + 9, 0, w * .6 + 1, .7, d * .7 + 1, trim, { cap: led, bottom: true }); b.prism(boxPoly(w * .52, d * .62), H + 9.7, H + 24, { c: [.06, .42, .34], a: [0, .4, .3, .42] }, { top: boxPoly(1, 1), cap: ROOF }); b.lathe(0, 0, 6, [[.1, H + 23], [.7, H + 25], [.1, H + 28]], E(GOLD, 2)); }
  else { for (const x of [-w * .38, w * .38]) { b.lathe(x, z - 4, low ? 7 : 12, [[2.8, H + 1], [2.8, H + 5]], S); b.lathe(x, z - 4, low ? 7 : 12, [[3.2, H + 5], [2.6, H + 7.4], [.2, H + 9.6]], { c: [.45, .3, .2], a: [0, .5, 0, .4] }); } b.box(0, H + 1, z - 2, w * .3, 4.5, 3, trim, { cap: led }); }
  return CREAM;
}
function clock(b, x, y, z, yaw) { const c = Math.cos(yaw), s = Math.sin(yaw), q = (u, v, o = .1) => [x + c * u + s * o, y + v, z - s * u + c * o], D = E(CREAM, 1.5), K = P([.03, .02, .02], .6), n = 14, o0 = b.C.p.length / 3; b.v(...q(0, 0), s, 0, c, 0, 0, D); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; b.v(...q(Math.cos(a) * 2.7, Math.sin(a) * 2.7), s, 0, c, 0, 0, D); if (i) b.C.i.push(o0, o0 + i, o0 + i + 1); } b.bar(q(0, 0, .25), q(0, 2.1, .25), .14, K, 3); b.bar(q(0, 0, .25), q(1.3, -.5, .25), .18, K, 3); }
/** stone-gate lane houses: brick rows two floors high, tiled gables, black doors in pale stone frames, a few tiny shops */
export function lane(b, R, M, w, d, low) {
  b.use(M); const F = b.fine ?? b, z = d / 2, sd = R(), brick = Fz(4, sd, pick(R, [[.17, .15, .15], [.2, .14, .12], [.15, .15, .17]]), 1.25), H = 8.6 + R() * 1.6, st = { c: [.42, .36, .29], a: [0, .7, .7, 0] }, tile = P([.035, .037, .05], .6, .1), shops = R() < .55, hue = pick(R, HUES);
  if (shops) { b.prism(boxPoly(w, d), 0, 4.7, SHOP(R())); b.box(0, 4.7, .3, w + .3, .5, d + .8, P([.06, .05, .05], .6), { bottom: true }); } b.prism(boxPoly(w, d), shops ? 5.2 : 0, H, brick);
  const n = Math.max(2, Math.round(w / 8)), u = w / n; for (let i = 0; i < n; i++) { const x0 = -w / 2 + u * i, xc = x0 + u / 2, y1 = H + 3.6, o = b.C.p.length / 3, l = Math.hypot(3.6, d / 2), ny = d / 2 / l, nz = 3.6 / l; // street-side gable per house, slate slopes
    const T = H + 3.2, tri = (m, zz) => { const q = b.C.p.length / 3; b.v(x0 + .2, H, zz, 0, 0, 1, x0, H, m); b.v(x0 + u - .2, H, zz, 0, 0, 1, x0 + u, H, m); b.v(xc, T, zz, 0, 0, 1, xc, T, m); b.C.i.push(q, q + 1, q + 2); }; tri(brick, z); const h2 = u / 2, sl = Math.hypot(3.2, h2); for (const s of [-1, 1]) { const q = b.C.p.length / 3, N = [s * 3.2 / sl, h2 / sl, 0], e = xc + s * h2; b.v(e, H, z + .5, ...N, 0, 0, tile); b.v(xc, T + .12, z + .5, ...N, 1, 0, tile); b.v(xc, T + .12, -z, ...N, 1, 1, tile); b.v(e, H, -z, ...N, 0, 1, tile); b.C.i.push(...(s > 0 ? [q, q + 2, q + 1, q, q + 3, q + 2] : [q, q + 1, q + 2, q, q + 2, q + 3])); }
    F.box(x0, H - 1.4, z + .1, .45, 3.4, .6, st); if (!shops) { b.box(xc - 1.15, 0, z + .15, .5, 3.4, .5, st); b.box(xc + 1.15, 0, z + .15, .5, 3.4, .5, st); b.box(xc, 3.4, z + .15, 3.1, .55, .6, st); F.prism(boxPoly(2.7, .45, xc, z + .15), 3.95, 5, st, { top: boxPoly(.4, .45, xc, z + .15) }); b.box(xc, 0, z, 1.8, 3.1, .12, P([.008, .008, .01], .25, .4)); b.box(xc, 5.2, z + .22, .3, .5, .3, E(GOLD, 1.7)); b.halo(xc, 5.4, z + .4, 5, GOLD, .16); } }
  if (shops) b.box(0, 5.2, z + .5, w * .96, .1, .1, E(hue, 2.4)); return shops ? hue : GOLD;
}
/* ---------- the skyline across the water: big simple shapes, thick light lines (they are 600-1300 m away) ---------- */
const lines = (b, f, n, y0, y1, m, r) => { for (let i = 0; i < n; i++) b.bar(f(i / n, y0), f(i / n, y1), r, m, 3); };
/** slim mast carrying three glowing rings like a stack of hoops, with a bud on top */
export function hoops(b, x, z, H, n = 20) {
  b.use({ x, z, c: 1, s: 0, yaw: 0 }); for (let k = 0; k < 3; k++) { const a = k / 3 * 6.283 + .5, c = Math.cos(a), s = Math.sin(a); b.bar([c * 48, 0, s * 48], [c * 9, H * .33, s * 9], 4.2, { c: [.4, .34, .5], a: [0, .5, 0, .5] }, 5); b.bar([c * 52, 0, s * 52], [c * 13, H * .33, s * 13], 1, E(PINK, 2.4), 3); }
  b.lathe(0, 0, 9, [[9, 0], [9, H * .3], [6, H * .62], [3, H * .8]], { c: [.4, .2, .7], a: [0, .5, 0, .8] }); for (const [y, r, t, h] of [[H * .33, 27, 7, PINK], [H * .52, 20, 5.5, VIOLET], [H * .67, 13, 4.5, CYAN]]) { const pr = []; for (let i = 0; i <= 7; i++) { const a = i / 7 * Math.PI * 2; pr.push([r + Math.cos(a - Math.PI / 2) * t * .8, y + Math.sin(a - Math.PI / 2) * t]); } b.lathe(0, 0, n, pr, E(h, 1.25)); b.lathe(0, 0, n, [[r + t, y - .9], [r + t, y + .9]], E(WHITE, 2)); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; b.bar([Math.cos(a) * 6, y, Math.sin(a) * 6], [Math.cos(a) * r, y, Math.sin(a) * r], 1.1, E(h, 1), 3); } b.halo(0, y, 0, r * 7, h, .3); }
  b.lathe(0, 0, 9, [[2.4, H * .78], [6, H * .82], [5, H * .87], [1.4, H * .92], [.5, H]], E(PINK, 2)); b.halo(0, H, 0, 22, RED, 1.2, 1);
}
/** soft triangular tower turning as it climbs, with a ribbon of light up its open seam */
export function twist(b, x, z, H, r, lo) {
  b.use({ x, z, c: 1, s: 0, yaw: 0 }); const N = lo ? 11 : 22, n = lo ? 12 : 18, c = [.06, .08, .13], pl = t => [...Array(n).keys()].map(i => { const a = -i / n * 6.283, q = r * (1 - .42 * t) * (1 + .13 * Math.cos(3 * a)), A = a + t * 2.3; return [Math.cos(A) * q, Math.sin(A) * q]; }), rim = (t, o) => { const a = t * 2.3 + o, q = r * (1 - .42 * t) * 1.16; return [Math.cos(a) * q, H * t, Math.sin(a) * q]; };
  for (let i = 0; i < N; i++) b.prism(pl(i / N), H * i / N, H * (i + 1) / N, Fz(3, .37, c, 1.5), { top: pl((i + 1) / N), cap: i === N - 1 ? ROOF : null }); for (let i = 0; i < N; i++) { const a = i / N, e = (i + 1) / N; b.bar(rim(a, 0), rim(e, 0), 1.7, E(CYAN, 2.2), 3); b.bar(rim(a, 2.094), rim(e, 2.094), 1.3, E(BLUE, 2), 3); b.bar(rim(a, 4.189), rim(e, 4.189), 1.3, E(VIOLET, 2), 3); }
  for (const q of [.985, 1.02]) b.prism(pl(1).map(p => p.map(v => v * 1.03)), H * q, H * q + 3, E(WHITE, 1.7)); b.halo(0, H, 0, 110, CYAN, .3);
}
/** tall slab with a round moon gate cut through its head */
export function moonGate(b, x, z, H, yaw, lo) {
  b.use({ x, z, c: Math.cos(yaw), s: Math.sin(yaw), yaw }); const w = 56, d = 26, R = 19, yc = H - 30, m = Fz(0, .61, [.06, .07, .11], 1.4), n = lo ? 16 : 28; b.prism(boxPoly(w, d), 0, yc - R - 6, m, { top: boxPoly(w * .9, d * .8), cap: ROOF }); const hw = w * .45, y0 = yc - R - 6, y1 = H;
  for (const zz of [1, -1]) for (let i = 0; i < n; i++) { const a = i / n * 6.283, e = (i + 1) / n * 6.283, P2 = t => { const c = Math.cos(t), s = Math.sin(t), k = Math.min(hw / Math.max(Math.abs(c), 1e-4), (s > 0 ? y1 - yc : yc - y0) / Math.max(Math.abs(s), 1e-4)); return [c * k, yc + s * k]; }, A = P2(a), B = P2(e), o = b.C.p.length / 3; for (const [px, py] of [[Math.cos(a) * R, yc + Math.sin(a) * R], [Math.cos(e) * R, yc + Math.sin(e) * R], B, A]) b.v(px, py, zz * d * .4, 0, 0, zz, px, py, m); b.C.i.push(...(zz < 0 ? [o, o + 1, o + 2, o, o + 2, o + 3] : [o, o + 2, o + 1, o, o + 3, o + 2])); }
  for (const s of [-1, 1]) b.box(s * hw, y0, 0, 1, y1 - y0, d * .8, m); b.box(0, H, 0, w * .9, 1.6, d * .8, E(GOLD, 1.8)); for (const zz of [1, -1]) { const p = []; for (let i = 0; i <= n; i++) p.push([Math.cos(i / n * 6.283) * R, yc + Math.sin(i / n * 6.283) * R, zz * (d * .4 + .6)]); b.path(p, 1.5, E(GOLD, 2.3), 3); for (const s of [-1, 1]) b.bar([s * w * .5, 0, zz * d / 2], [s * hw, H, zz * d * .4], .9, E(GOLD, 1.5), 3); } b.halo(0, yc, 0, 90, GOLD, .34);
}
/** stepped tower whose every tier flares like a lantern roof, ending in a needle */
export function tiers(b, x, z, H, r, lo) {
  b.use({ x, z, c: .92, s: .39, yaw: .4 }); let y = 0, q = r; const K = 8; for (let k = 0; k < K; k++) { const h = (H * .82) * (.21 - k * .0205) * .93, p = ngon(8, q, Math.PI / 8), o = p.map(v => v.map(a => a * 1.1)); b.prism(p, y, y + h, Fz(1, .2 + k * .07, [.1, .085, .07], 1.5), {}); b.prism(p, y + h - 5, y + h, { c: GOLD, a: [0, .5, 0, .8] }, { top: o, cap: ROOF }); b.prism(o, y + h, y + h + 1.7, E(CREAM, 1.9)); y += h + 1.7; q *= .885; }
  b.lathe(0, 0, 8, [[q * .9, y], [q * .5, y + H * .07], [1.6, y + H * .11], [.5, H]], E(GOLD, 1.5)); b.halo(0, y, 0, 80, GOLD, .32); b.halo(0, H, 0, 16, RED, 1.2, 1.3);
}
/** two towers holding hands with bridges */
export function pair(b, x, z, H) { b.use({ x, z, c: .8, s: .6, yaw: .64 }); const rp = o => roundBox(28, 28, 8, 2).map(([a, e]) => [a + o, e]); for (const s of [-1, 1]) { const T = H + s * 14, o = s * 27; b.prism(rp(o), 0, T, Fz(s > 0 ? 0 : 3, .5 + s * .2, [.05, .06, .1], 1.3), { cap: ROOF, center: [o, 0] }); b.prism(rp(o), T, T + 2.4, E(VIOLET, 2.2)); b.bar([o, 0, 15], [o, T, 15], 1.1, E(VIOLET, 2), 3); } for (const y of [H * .45, H * .72]) b.box(0, y, 0, 30, 6, 9, E(CREAM, 1.3), { bottom: true }); b.halo(0, H, 0, 90, VIOLET, .28); }
/** slab that is one huge screen: picks a moving picture by seed */
export function screen(b, x, z, H, yaw, seed, hue) { b.use({ x, z, c: Math.cos(yaw), s: Math.sin(yaw), yaw }); b.prism(boxPoly(64, 24), 0, H, Fz(7, seed, [.1, .1, .1], 1.15), { cap: ROOF, u0: 0 }); b.box(0, H, 0, 65, 2.4, 25, E(hue, 1.8)); }
