// Police equipment for every car: light bars, push bars, caps, small flashers and the livery layout.
// Everything is rooted in the body surface (sampled from the finished shell), so nothing floats, and it all goes into the shared parts mesh: no extra draw calls.
// References and measured proportions: docs/car_research/references.md, "Rescue vehicles and police equipment".
import { V, lerp, clamp, loft, box as bevelBox, plate, lathe, xf, face, tube } from './geo.js';
import { orient, outw } from './build.js'; import { MAT } from './materials.js';
export const LENS = { R: MAT.sirenR, B: MAT.sirenB, W: MAT.sirenW, A: MAT.sirenA };
const BLACK = { c: [.012, .012, .014], r: .32, cc: .7 }, RUB = { c: [.03, .03, .032], r: .8 }, GOLD = { c: [1, .62, .06], r: .3, m: .35 }, NAVY = { c: [.012, .022, .075], r: .62 };
/** tools bound to one car while it is being built */
export function kit(c) {
  const { parts, hi, low, F } = c, M = { mirror: true };
  const box = (p, s, b = .008, map) => low ? plate([[-s[0] / 2, -s[1] / 2], [s[0] / 2, -s[1] / 2], [s[0] / 2, s[1] / 2], [-s[0] / 2, s[1] / 2]], -s[2] / 2, s[2] / 2, (x, y, z) => V.add(map ? map([x, y, z]) : [x, y, z], p)) : bevelBox(p, s, b, map);
  /** height of the body at (x,z), looking down from yMax */
  const top = (x, z, yMax = 3.4) => { let y = yMax; for (; y > .1; y -= .02) if (F(Math.abs(x), y, z) < 0) break; let a = y, b = y + .02; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; F(Math.abs(x), m, z) < 0 ? a = m : b = m; } return a; };
  /** one closed bar segment between x0 and x1: section rises from the base line, ends slightly tapered. base(x,z) = height it sits on */
  const seg = (x0, x1, z, d, h, mat, base, o = {}) => {
    const n = low ? 1 : o.n ?? 4, e = o.end, S = low ? [[.5, 0], [.40, .8], [-.40, .8], [-.5, 0]] : [[.5, 0], [.5, .34], [.38, .80], [.24, 1], [-.24, 1], [-.38, .80], [-.5, .34], [-.5, 0]], st = low || !e ? [...Array(n + 1)].map((_, i) => i / n) : [...[...Array(n + 1)].map((_, i) => .78 * i / n), .90, 1];
    parts.add(outw(loft(st.map(t => { const x = lerp(x0, x1, t), k = e ? low ? 1 - .25 * t : 1 - .42 * clamp((t - .78) / .22) ** 2 : 1, sw = (o.sweep ?? 0) * x * x; return S.map(([u, v]) => { const zz = z - sw + u * d * (.35 + .65 * k); return [x, base(x, zz) + (v ? v * h * k : o.sink ?? -.012), zz]; }); }), { deg: 38 })), mat, { ao: o.ao ?? 1 });
  };
  /** light bar. Without `chunky` it is moulded to the roof; with it, a straight bar that far above the roof on two feet. a = colour at the car's left, b = right */
  const bar = ({ z, w = 1, d = .17, h = .062, a = 'R', b = 'B', chunky = 0, sweep = .06, mid = MAT.chrome, yMax }) => {
    const H = w / 2, f = chunky ? Math.max(top(0, z, yMax), top(H * .7, z, yMax)) + chunky : 0, base = chunky ? () => f : (x, zz) => top(x, zz, yMax), sw = chunky ? 0 : sweep, pl = h * .26, up = (x, zz) => base(x, zz) + pl;
    if (chunky) { const x = H * .62, t = top(x, z, yMax); parts.add(box([x, (t - .03 + f + .01) / 2, z], [.07, f + .04 - t, d * .72], .01), BLACK, M); }
    seg(-H * 1.01, H * 1.01, z, d * 1.10, pl * 1.35, BLACK, base, { n: 10, sweep: sw, sink: chunky ? 0 : -.014 });
    const g = low && !chunky ? .004 : H * .22; for (const s of [1, -1]) { seg(s * (g + .012), s * H * .99, z, d, h - pl, LENS[s > 0 ? a : b], up, { n: 4, end: 1, sweep: sw }); if (hi) for (const t of [.36, .66]) { const x = s * lerp(g, H, t); seg(x - .005, x + .005, z, d * 1.03, h - pl + .003, BLACK, up, { n: 1, sweep: sw }); } }
    if (g > .01) seg(-g, g, z, d * .94, (h - pl) * .92, mid, up, { n: 2, sweep: sw }); return f + h;
  };
  /** round beacon: chrome foot and a coloured dome */
  const dome = (p, r, h, L, o = {}) => { const f = orient(p, o.up ?? [0, 1, 0]), put = (pr, m, dir) => parts.add(xf(face(lathe(pr, low ? 6 : 16, { deg: 50 }), dir), f), m, { mirror: o.mirror ?? false }), out = q => [.3, q[1] * 9, q[2] * 9]; put([[-.03, r * 1.12], [h * .16, r * 1.12], [h * .20, r]], MAT.chrome, out); put(low ? [[h * .18, r * .98], [h * .75, r * .85], [h, 0]] : [[h * .18, r * .98], [h * .62, r * .96], [h * .84, r * .80], [h * .96, r * .46], [h, 0]], L, out); };
  /** small flasher set into the surface: q = {p,n} from proj */
  const flash = (q, w, h, L, o = {}) => { if (!q) return; const f = orient(q.p, q.n), b = (s, m, u) => parts.add(xf(box([u, 0, 0], s, .006), f), m, { mirror: o.mirror ?? true }); if (hi) b([.028, h + .016, w + .016], BLACK, .001); b([.03, h, w], L, .005); };
  /** push bar: two uprights that grow out of the nose, joined by rails, rubber faces. Returns how far forward it reaches */
  const push = ({ x = .30, y0 = .24, y1 = .62, out = .07, rails = [.34, .56], wide = .44, r = .02, th = .035, mat = BLACK }) => {
    const ys = [...Array(low ? 3 : 7)].map((_, i, a) => lerp(y0, y1, i / (a.length - 1))), zs = ys.map(y => c.proj('front', x, y)?.p[2] ?? null); for (let i = 0; i < zs.length; i++) zs[i] ??= zs[i - 1] ?? zs.find(v => v !== null); if (zs[0] == null) return null;
    let zf = Math.max(...zs) + out; for (const y of rails) for (const q of [0, wide * .9]) zf = Math.max(zf, (c.proj('front', q, y)?.p[2] ?? 0) + r + .06);
    const P = [...ys.map((y, i) => [zs[i] - .035, y]), [zf - .02, y1], [zf, y1 - .035], [zf, y0 + .05], [zf - .035, y0]]; parts.add(plate(P, x - th / 2, x + th / 2, (a, b, w) => [w, b, a], low ? 0 : .005), mat, M); parts.add(box([x, (y0 + y1) / 2 + .01, zf + .004], [th + .018, (y1 - y0) * .66, .024], .008), RUB, M);
    for (const y of rails) parts.add(tube(low ? [[-wide, y, zf - .05], [wide, y, zf - .05]] : [[-wide, y, zf - .075], [-wide * .93, y, zf - .045], [-wide * .8, y, zf - .035], [0, y, zf - .03], [wide * .8, y, zf - .035], [wide * .93, y, zf - .045], [wide, y, zf - .075]], r, low ? 4 : 8), mat); return zf;
  };
  /** peaked cap: p = centre of the base, r = head radius, up / fwd = which way it sits */
  const cap = (p, r, { up = [0, 1, 0], fwd = [0, 0, 1], cloth = NAVY, mirror = false } = {}) => {
    const U = V.norm(up), X = V.norm(V.cross(U, fwd)), Z = V.cross(X, U), at = (a, b, d) => V.add(V.add(V.add(p, X, a), U, b), Z, d), n = low ? 7 : 20, O = { mirror, ao: .95 }, out = q => [.3, q[1] * 9, q[2] * 9], ring = (pr, m) => parts.add(outw(xf(face(lathe(pr, n, { deg: 28 }), out), ([h, a, b]) => at(a, h + (h > .5 * r ? .16 * b : 0), b))), m, O);
    ring([[-.05 * r, 0], [-.05 * r, r * .98], [.36 * r, r], [.36 * r, 0]], { c: [.012, .012, .016], r: .75 }); ring(low ? [[.34 * r, r], [.78 * r, r * 1.30], [.98 * r, 0]] : [[.34 * r, 0], [.34 * r, r], [.50 * r, r * 1.12], [.74 * r, r * 1.33], [.82 * r, r * 1.33], [.90 * r, r * 1.22], [.98 * r, 0]], cloth);
    const m = low ? 3 : 9; parts.add(outw(loft([...Array(m + 1)].map((_, i) => { const a = lerp(-1.05, 1.05, i / m), s = Math.sin(a), k = Math.cos(a), e = r * .5 * Math.sqrt(Math.max(.002, (k - .49) / .51)); return [at(s * r * .97, r * .12, k * r * .97), at(s * r * 1.01, -r * .02 - e * .22, k * r + e), at(s * r * 1.01, -r * .07 - e * .22, k * r + e), at(s * r * .93, r * .02, k * r * .93)]; }), { deg: 50 })), MAT.piano, O);
    if (hi) parts.add(plate([[0, .30], [.22, .22], [.20, -.06], [0, -.26], [-.20, -.06], [-.22, .22]].map(([a, b]) => [a * r, b * r]), 0, r * .10, (a, b, w) => at(a, r * .50 + b, r * 1.02 + w + b * .28), r * .03), GOLD, O);
  };
  /** chrome siren horn facing forward */
  const horn = (p, r, o = M) => { const f = orient(p, [0, .05, 1]), put = (pr, m, dir) => parts.add(xf(face(lathe(pr, low ? 6 : 16, { deg: 45 }), dir), f), m, o); put([[-r * 1.7, 0], [-r * 1.5, r * .55], [-r * .5, r * .95], [0, r], [.012, r * .95]], MAT.chrome, q => [-.2, q[1] * 9, q[2] * 9]); put([[.004, r * .93], [-.02, r * .3], [.02, 0]], MAT.redLens, [1, 0, 0]); };
  return { box, top, seg, bar, dome, flash, push, cap, horn, M };
}
const band = (a, b, rake = .25, y0 = 0, y1 = 3.2) => [[a + rake * .5, y0], [a - rake * .5, y1], [b + rake * .35, y1], [b - rake * .35, y0]];
/** per car: livery layout (metres) and equipment */
export const POLICE = {
  blazewing: { liv: { topY: .93, box: [-2.5, 2.5, 0, 1.4], hw: 1.05, panels: [[[.66, 0], [.52, .62], [.10, 1.4], [-.92, 1.4], [-.60, .62], [-.50, 0]]], lines: [{ p: [[.78, 0], [.64, .62], [.22, 1.4]], w: .035 }], side: [{ t: 'POLICE', z: .03, y: .50, h: .155 }], top: [{ b: 'star', z: 1.50, r: .13, front: 1 }, { t: 'POLICE', z: -2.10, h: .145 }] },
    add(c, k) { k.bar({ z: -.16, w: .96, d: .15, h: .058, sweep: .10 }); if (c.low) return; k.flash(c.proj('front', .20, .36), .13, .024, LENS.R); k.flash(c.proj('rear', .30, .50), .16, .024, LENS.B); } },
  starlance: { liv: { box: [-2.7, 2.7, 0, 1.45], hw: 1.05, panels: [[[.81, 0], [.67, .6], [.34, 1.45], [-.75, 1.45], [-.46, .6], [-.40, 0]]], lines: [{ p: [[.93, 0], [.79, .6], [.46, 1.45]], w: .035 }], side: [{ t: 'POLICE', z: .37, y: .43, h: .105 }], top: [{ b: 'star', z: 1.55, r: .15, front: 1 }] },
    add(c, k) { k.bar({ z: .02, w: .80, d: .15, h: .058, sweep: .12 }); if (c.hi) k.flash(c.proj('front', .30, .30), .13, .024, LENS.R); } },
  chromejaw: { liv: { box: [-2.6, 2.6, 0, 1.6], hw: 1.1, panels: [band(.70, -.62, .16)], lines: [{ p: [[.88, 0], [.72, 1.6]], w: .04 }, { p: [[-.76, 0], [-.70, 1.6]], w: .04 }], side: [{ t: 'POLICE', z: .02, y: .60, h: .19 }], top: [{ t: 'POLICE', z: -1.98, h: .20 }, { b: 'star', z: 1.85, r: .15, front: 1 }], rear: [{ t: 'POLICE', y: .60, h: .13 }] },
    add(c, k) { k.bar({ z: -.36, w: 1.06, d: .20, h: .095, chunky: .02 }); } },
  gravelfox: { liv: { box: [-2.4, 2.4, 0, 1.6], hw: 1.05, panels: [], checks: [{ z0: -2.2, z1: 2.2, y: .74, s: .085, rows: 2 }], side: [{ t: 'POLICE', z: -.06, y: .47, h: .17 }], top: [{ b: 'star', z: 1.40, r: .12, front: 1 }, { t: 'POLICE', z: -.75, h: .17 }] },
    add(c, k) { k.bar({ z: -.02, w: 1.04, d: .19, h: .085, chunky: .02 }); k.push({ x: .27, y0: .26, y1: .66, rails: [.36, .60], wide: .40 }); } },
  sandstomper: { liv: { box: [-2.5, 2.5, .3, 2.1], hw: 1.1, panels: [band(.76, -.62, .1, .3, 2.1)], lines: [{ p: [[.86, .3], [.83, 2.1]], w: .04 }, { p: [[-.72, .3], [-.72, 2.1]], w: .04 }], side: [{ t: 'POLICE', z: .05, y: .87, h: .20 }], top: [{ t: 'POLICE', z: -.93, h: .19 }] },
    add(c, k) { k.bar({ z: -.42, w: 1.16, d: .24, h: .12, chunky: .05 }); } },
  rumblesaur: { liv: { box: [-3, 3, 1.3, 3.1], hw: 1.2, panels: [band(.70, -.58, .06, 1.3, 3.1)], lines: [{ p: [[.80, 1.3], [.78, 3.1]], w: .05 }], side: [{ t: 'POLICE', z: .05, y: 1.94, h: .22 }], top: [] },
    add(c, k) { k.bar({ z: .02, w: 1.24, d: .26, h: .14, chunky: .04 }); k.cap([0, k.top(0, 1.36) + .02, 1.36], .27, { up: [0, 1, .10] }); } },
  tusker: { liv: { box: [-3.2, 3.2, 1.2, 3.1], hw: 1.3, panels: [band(.80, -.60, .06, 1.2, 3.1)], lines: [{ p: [[-.70, 1.2], [-.70, 3.1]], w: .05 }], side: [{ t: 'POLICE', z: .02, y: 1.93, h: .19 }], rear: [{ t: 'POLICE', y: 1.93, h: .15 }] },
    add(c, k) { k.bar({ z: .55, w: 1.24, d: .26, h: .14, chunky: .04 }); k.cap([0, k.top(0, 1.78) + .01, 1.80], .30, { up: [0, 1, .16] }); } },
  pincher: { liv: { box: [-2.8, 2.8, 1.2, 3.1], hw: 1.3, panels: [[[1.62, 1.2], [1.62, 3.1], [.98, 3.1], [.98, 1.2]]], side: [{ b: 'star', z: 1.30, y: 1.86, r: .15 }, { t: 'POLICE', z: -1.35, y: 1.84, h: .15 }], top: [{ t: 'POLICE', z: 1.36, h: .24, front: 1 }] },
    add(c, k) { k.bar({ z: .30, w: .84, d: .24, h: .13, chunky: .04 }); k.cap([.34, 2.84, 1.62], .135, { up: [.10, 1, -.05], fwd: [.2, 0, 1], mirror: true }); } },
  quickfire: { liv: { box: [-2.3, 2.5, 0, 1.6], hw: .8, panels: [[[.22, 0], [.22, 1.6], [-.76, 1.6], [-.76, 0]]], side: [{ t: 'POLICE', z: -.35, y: .64, h: .135 }], top: [] },
    add(c, k) { k.bar({ z: -.30, w: .74, d: .18, h: .10, chunky: .018 }); } },
};
export const policeAdd = id => c => POLICE[id]?.add(c, kit(c));
