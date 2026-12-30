// BIG SPLASH - fire engine cranked up: monster-size lugged tyres under chrome flares, twin stacks behind the cab, water cannon on the roof, bell and horns on a bench of a bumper;
// the rest is a true fire engine: flat-faced crew cab, pump panel with gauges and hoses, locker shutters, ladder along the roof, huge chrome bumper, rear step.
import { V, lerp, smax, curve, poly, plate, tube, sweep, spline, circ, lathe, xf, face } from './geo.js';
import { orient } from './build.js'; import { MAT } from './materials.js'; import { LENS } from './police.js'; import { rescueKit, lugs, TREAD, BLK, HOSE, YEL, RED, WHITE } from './rescue.js';
const ZF = 1.55, ZR = -1.25, LUG = .065, R = .66 - LUG, UP = .26, YA = .66 - UP, RA = .745, ZB = -2.72, ZN = 2.56;
export default {
  id: 'firetruck', cls: 'rescue', name: 'Big Splash', tagline: 'Ladders up, hoses out', defaultColor: '#d90f1e', siren: true, voice: 'fire', lights: [[1, .03, .05], [1, .42, .04]], stats: { speed: 3, accel: 3, handling: 3 },
  lift: UP, dims: { length: 6.02, width: 2.54, height: 3.19, wheelbase: ZF - ZR, wheelRadius: R + LUG },
  axles: { f: { z: ZF, x: .995, R, y: R + LUG, W: .50 }, r: { z: ZR, x: .995, R, y: R + LUG, W: .50 } },
  wheel: { R, W: .50, rim: .345, concave: .12, shoulder: .07, bolts: 16, extra: lugs(R, .50, LUG), face: { ...MAT.alloy, c: [.72, .72, .74], r: .2 }, accent: { ...MAT.alloy, c: [.78, .78, .8], r: .16 }, lip: MAT.chrome, nut: { c: [.62, .012, .02], r: .3, cc: 1 }, caliper: [.3, .3, .32],
    spokes: [{ n: 8, f: t => [lerp(.07, .333, t), 0, lerp(.065, .155, t), 0, .045] }] },
  exhausts: [[1.20, 3.15, .97], [-1.20, 3.15, .97]], headlights: [[.80, 1.27, 2.60], [-.80, 1.27, 2.60]],
  livery: { goldPale: [.62, .008, .016], box: [-2.8, 2.8, .4, 2.6], hw: 1.13, panels: [[[1.06, 1.40], [1.06, 2.6], [2.8, 2.6], [2.8, 1.40]], [[.44, 1.80], [.44, 1.90], [-2.8, 1.90], [-2.8, 1.80]]],
    side: [{ t: 'FIRE', z: -.42, y: 2.13, h: .235, gold: 1 }, { t: 'RESCUE', z: -1.56, y: 2.13, h: .235, gold: 1 }, { b: 'star', z: 2.08, y: 1.29, r: .098 }], top: [], rear: [{ t: 'FIRE', y: 2.13, h: .22, gold: 1 }] },
  make() {
    const H = curve([[-2.8, 2.38], [.40, 2.38], [.52, 2.30], [1.0, 2.26], [1.1, 2.30], [2.8, 2.26]], .05), W = curve([[-2.8, 1.10], [.42, 1.10], [.52, 1.075], [2.0, 1.075], [2.8, 1.06]], .05);
    const body = (x, y, z) => { x = Math.abs(x); let f = smax((y - H(z) + .045 * x * x), x - W(z) + .03 * Math.max(0, y - 1.5), .09); f = smax(f, z - (ZN - .12 * (x / 1.05) ** 4 - .16 * Math.max(0, y - 1.42)), .11); f = smax(f, ZB - z, .05); return smax(f, .50 - y, .03); };
    return { body, cabin: () => 9, kc: .01, outer: [1.4, .35, 2.75, -3.1, 2.95], inner: [.45, .85, 1.7, -1.5, 1.5], res: { nz: 64, ns: 13, nt: 14, maxDeg: 16 }, decorate(c) { decorate(c); } };
  },
};
function decorate(c) {
  const { S, parts, hi, low } = c, k = rescueKit(c), { box, onto, M } = k, front = f => p => Math.max(f(p[0], p[1]), 2.2 - p[2]), side = f => p => Math.max(f(p[2], p[1]), .8 - p[0]);
  c.arch(ZF, YA, RA, { yb: .49, xi: .55, mat: BLK }); c.arch(ZR, YA, RA, { yb: .49, xi: .55, mat: BLK }); for (const z of [ZF, ZR]) k.flare(z, YA, RA, { X: 1.235, h: .085, yb: .50, mat: MAT.chrome });
  // cab glass: tall two-piece screen, door window, crew window
  c.glaze(front(poly([[-.1, 1.46], [.88, 1.46], [.93, 1.54], [.90, 2.10], [-.1, 2.12]], .04)), { frit: .03 });
  c.glaze(side(poly([[2.30, 1.48], [1.80, 1.48], [1.80, 2.06], [2.20, 2.06]], .04))); c.glaze(side(poly([[1.62, 1.55], [1.18, 1.55], [1.18, 2.06], [1.62, 2.06]], .04)));
  { const a = c.proj('front', 0, 1.47).p, b = c.proj('front', 0, 2.11).p; parts.add(tube([V.add(a, [0, 0, .002]), V.add(b, [0, 0, .002])], .022, low ? 4 : 8), BLK); }
  if (hi) for (const x of [.10, .60]) { const a = c.proj('front', x, 1.49).p, b = c.proj('front', x + .20, 1.86).p; parts.add(tube([V.add(a, [0, 0, .014]), V.add(b, [0, 0, .012])], .009, 5), BLK, M); }
  // face: chrome grille with bars, stacked round lamps in chrome plates, flashers over them
  c.hole(front(poly([[-.1, .88], [.53, .88], [.555, .94], [.555, 1.35], [.51, 1.41], [-.1, 1.41]], .02)), 'grille', { depth: .07, dir: [0, 0, -1], floor: MAT.mesh, bead: MAT.chrome, beadW: .032 });
  for (let i = 0; i < (low ? 3 : 6); i++) { const y = lerp(.95, 1.35, i / (low ? 2 : 5)), z = c.proj('front', 0, 1.09).p[2]; parts.add(box([0, y, z - .012], [1.09, .036, .045], .01), MAT.chrome); }
  onto('front', .765, 1.09, .37, .46, .02, MAT.chrome); { const z = c.proj('front', .765, 1.09).p[2] + .024; for (const x of [.682, .848]) c.projector([x, .985, z], .062, [0, 0, 1]); }
  onto('front', .765, 1.20, .30, .11, .035, LENS.R);
  // the bumper: a chrome box as deep as a bench, tread plate on top, hose tray and a siren horn
  { const zf = 3.08, o = [[0, zf], [.62, zf - .01], [.93, zf - .07], [1.08, zf - .22], [1.10, ZN - .18], [0, ZN - .18]].map(([x, z]) => [Math.max(x, 0), z]), full = [...o.slice(0, 5), ...o.slice(1, 5).reverse().map(([x, z]) => [-x, z])]; parts.add(plate(full, .40, .86, (x, z, y) => [x, y, z], low ? 0 : .03), MAT.chrome, { ao: (p, n) => n[1] < -.5 ? .4 : 1 }); parts.add(plate(full.map(([x, z]) => [x * .955, lerp(z, 2.62, .10)]), .845, .875, (x, z, y) => [x, y, z], low ? 0 : .006), TREAD);
    if (hi) parts.add(box([0, .63, zf + .002], [1.18, .16, .012], .005), BLK); for (const x of [.80]) parts.add(box([x, .63, zf - .045], [.20, .13, .06], .01, ([a, b, d]) => [a, b, d - a * .22]), LENS.A, M);
    k.horn([.38, .965, 2.94], .088); /* brass bell in a chrome yoke */ { const B = { c: [.95, .58, .12], r: .16, m: 1 }, yb = .92; k.ring([0, yb, 2.86], [0, 1, 0], low ? [[0, .15], [.10, .10], [.21, .085], [.25, 0]] : [[.012, .135], [0, .155], [.02, .150], [.06, .112], [.13, .094], [.19, .084], [.225, .055], [.235, 0]], B, 26, {}); parts.add(box([0, yb + .255, 2.86], [.05, .05, .05], .01), MAT.chrome); parts.add(tube([[.19, .86, 2.86], [.19, yb + .20, 2.86], [.12, yb + .262, 2.86], [0, yb + .268, 2.86]], .018, low ? 4 : 8), MAT.chrome, M); if (hi) k.ring([0, yb, 2.86], [0, 1, 0], [[-.022, 0], [-.022, .03], [.02, .03]], MAT.gun, 12, {}); } }
  // doors, handles, grab rails, steps
  for (const p of [[[2.34, 1.44], [2.36, 1.2], [2.33, .72]], [[1.71, 2.12], [1.71, 1.6], [1.71, 1.14]], [[1.10, 2.14], [1.10, 1.4], [1.10, .54]]]) c.seam('side', p, { smooth: false }); if (hi) for (const z of [1.83, 1.21]) onto('side', z, 1.40, .13, .035, .03, MAT.chrome);
  k.grab([[1.06, 1.36, 2.405], [1.115, 1.40, 2.405], [1.10, 1.95, 2.37], [1.05, 1.99, 2.36]]); k.grab([[1.06, 1.36, 1.665], [1.125, 1.40, 1.665], [1.115, 1.95, 1.665], [1.05, 1.99, 1.665]]);
  // pump panel: black board full of gauges, valves and hoses
  c.hole(side(poly([[.87, .93], [.43, .93], [.43, 2.02], [.87, 2.02]], .02)), 'pump', { depth: .085, dir: [-1, 0, 0], floor: BLK, wall: TREAD, bead: MAT.chrome, beadW: .012, floorAo: .9 });
  const px = 1.075 - .085; if (hi) { for (const [z, y, r] of [[.76, 1.85, .085], [.55, 1.85, .085], [.79, 1.66, .042], [.68, 1.66, .042], [.57, 1.66, .042], [.485, 1.66, .030], [.79, 1.55, .042], [.68, 1.55, .042], [.57, 1.55, .042]]) { k.ring([px, y, z], [1, 0, 0], [[-.01, r], [.022, r], [.024, r * .84]], MAT.chrome, 18); k.ring([px, y, z], [1, 0, 0], [[.018, r * .85], [.018, 0]], WHITE, 18); parts.add(box([px + .020, y + r * .22, z - r * .12], [.004, r * .6, r * .13], .001), RED, M); } }
  parts.add(box([px + .02, 1.455, .65], [.05, .025, .42], .006), TREAD, M);
  for (const [z, y, r] of low ? [[.65, 1.30, .10]] : [[.75, 1.32, .085], [.53, 1.32, .055]]) { k.ring([px, y, z], [1, 0, 0], [[-.01, r * 1.25], [.03, r * 1.25], [.035, r], [.085, r], [.095, r * .8], [.095, 0]], MAT.chrome, 18); }
  for (const [z, d] of low ? [[.65, 0]] : [[.75, 0], [.54, .012]]) { const h = [[px - .01, 1.155, z], [px + .06, 1.15, z], [px + .10 + d, 1.10, z - .01], [px + .10, 1.02, z - .02], [px + .03, .96, z - .03]]; parts.add(sweep(low ? h : spline(h, 14), [0, 0, 1], circ(.040, low ? 5 : 12), { deg: 60 }), HOSE, M); k.ring([px, 1.155, z], [1, 0, 0], [[-.01, .055], [.05, .055], [.055, .042]], MAT.chrome, 14); }
  parts.add(box([1.06, .55, .54], [.16, .05, .30], .012), TREAD, M);
  // lockers
  k.shutter('side', -.045, 1.25, .76, .96); k.shutter('side', -1.22, 1.51, 1.20, .44); k.shutter('side', -2.35, 1.25, .56, .96);
  // lamps along the top edge
  for (const z of [.22, -2.48]) k.lamp('side', z, 2.155, .20, .13, z > 0 ? 'R' : 'A'); if (hi) for (const z of [-2.62]) onto('side', z, .62, .07, .04, .014, MAT.amber);
  // tail: chevrons, big shutter, stacked lamps, step to stand on, rails
  { const q = c.proj('rear', .6, 1.2).p[2] - .006, n = 6, y0 = .66, y1 = 1.78; for (let i = 0; i < n + 3; i++) { const h = (y1 - y0) / n, a = y0 + (i - 2) * h, pts = clipBand([[.50, a + .26], [.985, a - .02], [.985, a - .02 + h], [.50, a + .26 + h]], y0, y1); if (pts.length > 2) parts.add(plate(pts, q - .004, q + .03, (x, y, z) => [x, y, z]), i % 2 ? YEL : RED, M); }
    k.shutter('rear', 0, 1.22, .86, 1.04, { mirror: false }); k.lamp('rear', .86, 2.08, .22, .14, 'R'); for (const [y, m] of [[1.42, MAT.tail], [1.24, MAT.amber], [1.06, MAT.tail]]) { onto('rear', .885, y, .17, .165, .026, MAT.chrome); onto('rear', .885, y, .135, .13, .040, m); }
    parts.add(plate([[-1.08, ZB + .10], [1.08, ZB + .10], [1.08, ZB - .15], [1.02, ZB - .20], [-1.02, ZB - .20], [-1.08, ZB - .15]], .52, .60, (x, z, y) => [x, y, z], low ? 0 : .012), TREAD, { ao: (p, n) => n[1] < -.5 ? .4 : 1 }); if (hi) for (const x of [.35, .85]) parts.add(box([x, .56, ZB - .202], [.24, .045, .012], .004), RED, M);
    k.grab([[1.04, .98, ZB + .02], [1.045, 1.0, ZB - .06], [1.045, 1.95, ZB - .06], [1.04, 1.97, ZB + .02]], .017); }
  // roof: light bar on the cab, ladder in cradles over the body
  k.bar({ z: 2.02, w: 1.70, d: .30, h: .165, chunky: .035, a: 'R', b: 'A' });
  { const X = .27, y = 2.555, z0 = -2.70, z1 = .30, lad = { ...MAT.alloy, c: [.70, .71, .73], r: .3 }, top = 2.37, n = low ? 6 : 12; for (const z of [-2.25, -1.1, .05]) { parts.add(box([.31, (top + y) / 2 - .02, z], [.06, y - top + .04, .08], .012), BLK, M); parts.add(box([0, y - .035, z], [.68, .035, .08], .01), BLK); parts.add(box([X + .055, y - .01, z], [.035, .13, .07], .008), BLK, M); }
    parts.add(box([X, y + .045, (z0 + z1) / 2], [.062, .15, z1 - z0], .012), lad, M); parts.add(box([X, y + .225, (z0 + z1) / 2 - .15], [.055, .065, z1 - z0 - .5], .01), lad, M); if (hi) for (let i = 0; i < 9; i++) parts.add(box([X, y + .155, lerp(z0 + .2, z1 - .5, i / 8)], [.03, .10, .04], .004), lad, M);
    for (let i = 0; i < n; i++) parts.add(tube([[-X, y + .04, lerp(z0 + .12, z1 - .12, i / (n - 1))], [X, y + .04, lerp(z0 + .12, z1 - .12, i / (n - 1))]], .026, low ? 4 : 7), lad); for (const z of [z1, z0]) parts.add(box([X, y + .045, z], [.075, .165, .06], .012), RED, M);
    for (const x of [.70]) { parts.add(tube(low ? [[x, 2.42, -2.3], [x, 2.42, .2]] : [[x, 2.40, -2.35], [x, 2.43, -2.28], [x, 2.43, .18], [x, 2.40, .25]], .055, low ? 5 : 12), HOSE, M); if (hi) for (const z of [-1.9, -1.05, -.2]) parts.add(box([x, 2.42, z], [.13, .125, .05], .01), BLK, M); } }
  // twin stacks: out of the body behind the cab, straight up past the roof, tips turned back
  { const p = [[.98, 1.17, 1.06], [1.11, 1.18, 1.06], [1.165, 1.27, 1.06], [1.17, 1.5, 1.06], [1.17, 2.62, 1.06], [1.175, 2.76, 1.045], [1.19, 2.845, 1.0]], r = .078, P = low ? [p[0], p[2], p[4], p[6]] : [p[0], ...spline(p.slice(1), 16)]; parts.add(sweep(P, [0, 0, 1], circ(r, low ? 6 : 16), { deg: 60 }), MAT.chrome, M); c.pipe(1.20, 2.89, .97, r * 1.12, .10, { mat: MAT.chrome, dir: [.12, .86, -.5] });
    const sleeve = { c: [.20, .20, .21], r: .34, m: 1 }; k.ring([1.17, 1.48, 1.06], [0, 1, 0], [[0, r], [.01, r + .022], [.80, r + .022], [.81, r]], sleeve, 18); if (hi) for (let i = 0; i < 8; i++) for (const s of [-.35, .75]) parts.add(box([1.17 + Math.cos(s) * (r + .021), 1.56 + i * .092, 1.06 + Math.sin(s) * (r + .021)], [.012, .055, .02], .004, ([a, b, d]) => [a * Math.cos(s) - d * Math.sin(s), b, a * Math.sin(s) + d * Math.cos(s)]), { c: [.008, .008, .009], r: .7 }, M); for (const y of [1.42, 2.22]) parts.add(box([1.10, y, 1.06], [.16, .045, .11], .01), MAT.chrome, M); }
  // water cannon: ball mount in a collar on the cab roof
  { const at = [0, 2.585, 1.32], y0 = k.top(0, 1.32) - .02, add = c.mount(at, .16, [0, 0, 1.0]), n = low ? 7 : 26, f = orient([0, 0, 0], [0, 0, 1]), put = (pr, mat, dir = p => [p[0] * .4, p[1] * 6, p[2] * 6]) => add(xf(face(lathe(pr, n, { deg: 40 }), dir), f), mat), Rb = .18, h = at[1] - y0;
    k.ring([0, y0, at[2]], [0, 1, 0], low ? [[0, .27], [.06, .25], [h - .03, .19]] : [[0, .28], [.05, .28], [.075, .25], [.09, .20], [h - .10, .19], [h - .08, .225], [h - .035, .225], [h - .02, .195], [h - .05, .16]], RED, 28, {});
    put([...Array(low ? 5 : 11)].map((_, i, a) => { const t = Math.PI * i / (a.length - 1); return [-Math.cos(t) * Rb, Math.sin(t) * Rb]; }), MAT.chrome, p => p);
    put(low ? [[.12, .13], [.30, .10], [.66, .095]] : [[.12, .135], [.20, .135], [.22, .118], [.28, .102], [.64, .092]], MAT.chrome); put(low ? [[.62, .12], [.97, .15], [1.0, .14]] : [[.60, .092], [.605, .125], [.70, .125], [.72, .112], [.90, .142], [.985, .150], [1.0, .142], [.995, .118]], RED); put([[1.0, low ? .14 : .119], [.84, .07], [.84, 0]], { c: [.01, .01, .012], r: .5 }, [1, 0, 0]);
    if (hi) { for (const z of [.33, .43, .53]) put([[z - .018, .096], [z - .014, .112], [z + .014, .112], [z + .018, .096]], { c: [.95, .58, .12], r: .18, m: 1 }); for (const a of [0, 1, 2, 3, 4, 5, 6, 7]) add(box([Math.cos(a * .785) * .127, Math.sin(a * .785) * .127, .652], [.022, .022, .075], .006), WHITE); }
  }
  c.mirrorPod({ at: [1.24, 1.72, 2.42], s: [.17, .34, .12], stalk: [[1.02, 1.92, 2.34], [1.12, 1.93, 2.40], [1.22, 1.86, 2.44]], mat: MAT.chrome });
  // underneath: closed floor, axles
  c.under({ z0: -2.68, z1: 2.5, xi: .55, R: RA, mat: MAT.matte }); k.axle(ZF, .80, YA, .06); k.axle(ZR, .80, YA, .07);
  c.finishGlass({ c: [.014, .017, .02], a: .5 }); k.inside(.98, 1.0, 2.16, 1.14, 2.36); k.seats({ y: 1.10, z: 1.50, x: .46, dash: [2.36, 1.46], w: .88 });
}
/** clip a polygon to y0..y1 */
function clipBand(p, y0, y1) { for (const [s, l] of [[1, y0], [-1, -y1]]) { const o = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length], u = a[1] * s - l, v = b[1] * s - l; if (u >= 0) o.push(a); if (u * v < 0) { const t = u / (u - v); o.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]); } }); p = o; } return p; }
