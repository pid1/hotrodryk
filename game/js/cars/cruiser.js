// STAR PATROL - police saloon: long bonnet, muscular haunches, four doors, push bar, big light bar, steel wheels. Cranked up at the back: swollen haunches over fat tyres, big pipes, and a scoop on the bonnet.
import { curve, bump, sstep, smax, poly, V, lerp, tube, face } from './geo.js';
import { bodyF } from './build.js'; import { MAT } from './materials.js'; import { LENS } from './police.js'; import { rescueKit, BLK } from './rescue.js';
const ZF = 1.46, ZR = -1.40, R = .455, YA = .465, RA = .515, RF = .42, YF = .43, RAF = .475;
const Hc = curve([[-1.85, .82], [-1.62, 1.02], [-1.12, 1.34], [-.88, 1.41], [-.25, 1.44], [.12, 1.42], [.30, 1.36], [.88, .985], [1.1, .80]], .05), Wc = curve([[-1.8, .70], [-1.0, .775], [-.3, .80], [.3, .795], [.9, .74], [1.1, .70]]);
export default {
  id: 'cruiser', cls: 'rescue', name: 'Star Patrol', tagline: 'Always first on the scene', defaultColor: '#0b0c0f', siren: true, voice: 'police', stats: { speed: 4, accel: 4, handling: 4 },
  dims: { length: 5.02, width: 2.22, height: 1.63, wheelbase: ZF - ZR, wheelRadius: R },
  axles: { f: { z: ZF, x: .868, R: RF, W: .29 }, r: { z: ZR, x: .895, R, W: .42 } },
  wheel: { R, W: .34, rim: .315, concave: .045, shoulder: .035, face: { c: [.02, .02, .022], r: .4, m: .3, cc: .6 }, accent: { c: [.05, .05, .055], r: .3, m: .4, cc: .8 }, lip: MAT.chrome, nut: MAT.chrome, caliper: [.6, .01, .02], spokes: [{ n: 8, f: t => [lerp(.06, .306, t), 0, lerp(.055, .14, t), 0, .034] }] },
  exhausts: [[.56, .315, -2.40], [-.56, .315, -2.40]], headlights: [[.70, .70, 2.30], [-.70, .70, 2.30]],
  livery: { box: [-2.6, 2.6, 0, 1.7], hw: 1.17, panels: [[[.79, .315], [.76, .9], [.30, 1.7], [-1.0, 1.7], [-.99, .95], [-.93, .315]]], lines: [{ p: [[2.45, .845], [.86, .905]], w: .03 }, { p: [[-1.02, .93], [-2.45, .95]], w: .03 }], side: [{ t: 'POLICE', z: -.02, y: .60, h: .215 }, { b: 'star', z: 1.02, y: .66, r: .085 }], top: [{ b: 'star', z: 1.93, r: .14, front: 1 }, { t: 'POLICE', z: -2.06, h: .19 }] },
  make() {
    const body = bodyF({
      w: curve([[-2.4, .86], [-1.40, .93], [-.4, .89], [.5, .89], [1.46, .925], [2.3, .87]]), hc: curve([[-2.5, .985], [-2.2, 1.03], [-1.7, 1.035], [-.6, .97], [.7, .97], [1.1, .965], [1.6, .93], [2.1, .86], [2.4, .79]]), hf: curve([[-2.5, .96], [-2.0, 1.01], [-1.40, 1.085], [-.6, .965], [.5, .945], [1.0, .955], [1.46, .965], [2.0, .885], [2.4, .78]]),
      xf: () => .74, x0: () => .34, yc: () => .62, fall: 3.6, up: curve([[-2.4, .20], [0, .16], [2.4, .18]]), lo: () => .10, ks: () => .075, kf: .07, kr: .05,
      side: (z, y) => .185 * bump(z - ZR - .02, .50) * bump(y - .70, .30) + .05 * bump(z - ZF, .44) * bump(y - .62, .28) - .018 * bump(y - .46, .10) * sstep(.95, .6, z) * sstep(-.9, -.6, z) + .012 * bump(y - .84, .035) * sstep(2.2, 1.7, z) * sstep(-2.3, -1.8, z), top: (x, z) => .028 * sstep(.24, .34, x) * sstep(.62, .52, x) * sstep(.95, 1.2, z) * sstep(2.25, 1.9, z) + .025 * sstep(-2.2, -2.36, z),
      yb: z => .215 + .06 * sstep(1.8, 2.3, z) + .09 * sstep(-1.85, -2.35, z), front: (x, y) => 2.36 - .22 * Math.pow(x / .92, 3.4) - .10 * Math.max(0, y - .62) - .20 * Math.max(0, .36 - y), rear: (x, y) => -2.38 + .15 * Math.pow(x / .92, 4) + .10 * Math.max(0, .84 - y) + .06 * Math.max(0, .40 - y),
    });
    const cabin = (x, y, z) => { x = Math.abs(x); return smax(smax(smax((y - Hc(z) + .06 * x * x) * .9, x - (Wc(z) - .36 * (y - .96)), .08), .66 - y, .04), -1.8 - z, .05); };
    return { body, cabin, kc: .035, outer: [1.2, .08, 1.75, -2.75, 2.75], inner: [.5, .38, .62, -1.75, 1.7], res: { nz: 72, ns: 13, nt: 20, maxDeg: 18 }, decorate(c) { decorate(c, body); } };
  },
};
function decorate(c, body) {
  const { hi, low, parts } = c, k = rescueKit(c), { box, onto, M } = k, above = (p, e = .012) => e - body(p[0], p[1], p[2]), F = f => p => Math.max(f(p[0], p[1]), 1.6 - p[2]), G = f => p => Math.max(f(p[0], p[1]), p[2] + 1.7), D = [0, 0, -1], B = [0, 0, 1];
  c.arch(ZF, YF, RAF, { yb: .24, xi: .52 }); c.arch(ZR, YA, RA, { yb: .24, xi: .52 });
  c.blackout(p => Math.max(poly([[-.27, 1.366], [-.36, 1.366], [-.36, 1.0], [-.27, 1.0]], .003)(p[2], p[1]), above(p, .01), .42 - p[0]));
  c.glaze(p => Math.max(poly([[-.1, .98], [.48, .95], [.69, .84], [.70, .72], [.60, .26], [.34, .205], [-.1, .20]], .04)(p[0], p[2]), above(p)));
  for (const g of [[[.72, 1.005], [.26, 1.315], [.10, 1.355], [-.275, 1.365], [-.275, 1.0]], [[-.355, 1.365], [-.80, 1.345], [-.98, 1.29], [-1.36, 1.045], [-1.34, 1.005], [-.355, 1.0]]]) c.glaze(p => Math.max(poly(g, .03)(p[2], p[1]), above(p, .016), .40 - p[0]), { frit: .016 });
  c.glaze(p => Math.max(poly([[-.1, -1.02], [.50, -1.04], [.63, -1.40], [.61, -1.52], [-.1, -1.55]], .05)(p[0], p[2]), above(p, .016), .9 - p[1]), { frit: .024 });
  // face: wide grille, keen lamps with a light strip above, lower intake
  c.hole(F(poly([[-.1, .735], [.47, .725], [.50, .70], [.44, .53], [-.1, .53]], .02)), 'grille', { depth: .07, dir: D, floor: MAT.mesh, bead: MAT.gun, beadW: .012 }); c.hole(F(poly([[-.1, .43], [.60, .43], [.68, .37], [.62, .315], [-.1, .315]], .02)), 'intake', { depth: .06, dir: D, floor: MAT.void });
  c.hole(F(poly([[.535, .735], [.90, .775], [.90, .685], [.80, .615], [.52, .60]], .016)), 'lamp', { depth: .06, dir: D, floor: MAT.piano, wall: MAT.black, lens: {}, floorAo: .9 }); c.led('front', [[.545, .725], [.70, .735], [.86, .752]], { inset: hi ? .016 : -.028, dir: D, w: .016, h: .016, n: 14 }); for (const [x, y, r] of [[.62, .662, .036], [.74, .672, .034]]) { const q = c.proj('front', x, y); if (q) c.projector(V.add(q.p, D, hi ? .034 : -.03), r, [.08, 0, 1]); }
  c.lip('front', .265, .295, { out: .03, x1: .82, zIn: 1.95, yAt: .36, mat: MAT.black });
  const zp = k.push({ x: .30, y0: .30, y1: .80, rails: [.38, .74], wide: .50, r: .024, th: .042, out: .06, mat: { c: [.34, .35, .37], r: .28, m: 1 } }); for (const x of [.13]) parts.add(box([x, .74, zp + .004], [.15, .05, .03], .008), LENS.R, M); k.flash(c.proj('front', .40, .56), .14, .035, LENS.B);
  // tail: slim lamps joined by a strip, twin pipes, number-free plate, bumper diffuser
  c.hole(G(poly([[-.1, .865], [.86, .885], [.865, .74], [.52, .72], [.46, .775], [-.1, .775]], .016)), 'tail', { depth: .045, dir: B, floor: MAT.piano, lens: {}, floorAo: .9 }); c.led('rear', [[.50, .755], [.56, .855], [.82, .862], [.82, .765], [.56, .752]], { inset: hi ? .012 : -.02, dir: B, w: .018, h: .018, mat: MAT.tail, n: 18 }); c.led('rear', [[0, .82], [.25, .82], [.50, .82]], { inset: hi ? .012 : -.02, dir: B, w: .018, h: .016, mat: MAT.tail, n: 8 }); if (hi) { const q = c.proj('rear', .69, .81); parts.add(box(V.add(q.p, [0, 0, .015]), [.16, .035, .02], .005), MAT.amber, M); }
  onto('rear', 0, .60, .42, .13, .010, BLK, { mirror: false }); if (hi) onto('rear', 0, .60, .385, .10, .014, { c: [.8, .8, .8], r: .4 }, { mirror: false }); c.hole(G(poly([[-.1, .46], [.74, .46], [.80, .40], [.76, .20], [-.1, .20]], .02)), 'valance', { depth: .05, dir: B, floor: MAT.void, wall: MAT.black }); c.pipe(.56, .315, -2.375, .092, .24, { mat: MAT.chrome }); k.flash(c.proj('rear', .40, .52), .16, .032, LENS.B);
  // light bar, spot lamps on the screen pillars, sills
  k.bar({ z: -.10, w: 1.42, d: .29, h: .15, chunky: .03 });
  scoop(c); { const q = c.proj('side', .70, .985); if (q) { const p = V.add(q.p, [.075, .115, .02]); parts.add(tube([V.add(q.p, [-.02, 0, 0]), V.add(q.p, [.045, .03, 0]), V.add(p, [0, -.01, -.03])], .014, low ? 4 : 7), MAT.chrome, M); k.ring(p, [0, 0, 1], [[-.085, 0], [-.07, .04], [-.02, .062], [.01, .064], [.014, .055]], MAT.chrome, 18); k.ring(p, [0, 0, 1], [[.010, .056], [.018, .03], [.02, 0]], MAT.led, 16); } }
  c.rail('side', [[ZF - RAF - .03, .30], [0, .295], [ZR + RA + .03, .30]], () => [[-.05, -.055], [.022, -.055], [.03, -.035], [.022, .015], [-.05, .03]], MAT.black, { smooth: false });
  c.seam('side', [[.80, .965], [.82, .80], [.80, .30]]); c.seam('side', [[-.315, 1.0], [-.32, .70], [-.315, .30]]); c.seam('side', [[-1.36, 1.02], [-1.10, .93], [-.98, .80], [-.92, .60], [-.905, .32]]); c.seam('top', [[0, 2.24], [.46, 2.20], [.66, 2.05], [.72, 1.6], [.70, .95]]); c.seam('top', [[.66, -1.66], [.68, -1.95], [.66, -2.30]]); if (hi) for (const z of [-.18, -.80]) { const q = c.proj('side', z, .895); parts.add(box(V.add(q.p, [.008, 0, 0]), [.026, .028, .16], .009), BLK, M); }
  c.mirrorPod({ at: [.985, 1.06, .56], s: [.21, .14, .13], stalk: [[.76, .97, .62], [.86, .99, .62], [.92, 1.02, .62]] });
  c.under({ z0: -2.30, z1: 2.25, xi: .52, R: RA, mat: MAT.matte }); if (hi) for (const [z, y] of [[ZF, YF], [ZR, YA]]) parts.add(tube([[-.76, y, z], [.76, y, z]], .026, 7), MAT.gun, { ao: .5 });
  c.finishGlass({ c: [.014, .017, .02], a: .45 }); c.cabinLiner(1.0, low ? {} : { nz: 64, ns: 5, nt: 16, clean: true }); k.seats({ y: .46, z: -.16, x: .36, dash: [.72, .93], w: .64 });
}
/** shaker scoop: grows out of the bonnet, wide dark mouth to the front with two dividers */
function scoop(c) {
  const { low, hi, paint, parts } = c, zf = 1.70, zb = .96, hw = .34, h = .15, y = (x, z) => c.proj('top', Math.abs(x), z)?.p[1] ?? .93, nx = low ? 6 : 16, nz = low ? 3 : 10, prof = u => 1 - Math.max(0, (Math.abs(u) - .55) / .45) ** 2.6;
  const ring = (z, k, H) => { const o = []; for (let i = 0; i <= nx; i++) { const u = i / nx * 2 - 1, x = u * hw * k; o.push([x, y(x, z) - .012 + H * prof(u), z + (H * prof(u)) * .12]); } for (const u of [1, 0, -1]) o.push([u * hw * k, y(u * hw * k, z) - .03, z]); return o; };
  const rows = []; for (let i = 0; i <= nz; i++) { const t = i / nz; rows.push(ring(lerp(zf, zb, t), lerp(1, .80, t), h * (1 - sstep(.1, 1.05, t)) + .004)); } paint.add(c.loftOut(rows, { deg: 40 }), { c: [1, 1, 1] });
  const m = [[-.305, .032], [.305, .032], [.29, .082], [.225, .118], [-.225, .118], [-.29, .082]].map(([x, v]) => [x, y(x, zf) - .012 + v, zf + v * .12]), e = m.map(p => [p[0], p[1], p[2] + .006]), mid = [0, 1, 2].map(k => e.reduce((s, p) => s + p[k], 0) / e.length); e.forEach((p, i) => { const q = e[(i + 1) % e.length]; parts.add(face({ p: [p, q, mid], n: [[0, 0, 1], [0, 0, 1], [0, 0, 1]], t: [[0, 1, 2]] }, [0, 0, 1]), MAT.mesh); }); if (hi) parts.add(tube([...e, e[0]], .009, 6), MAT.chrome);
}
