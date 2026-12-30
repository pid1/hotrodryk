// BLAZEWING - short, muscular mid-engine road hypercar: one flowing painted volume over a dark carbon tub, a sharp shoulder line,
// deep door scoops and a light-blade that grows out of the haunches and arches over the tail.
import { curve, smax, bump, sstep, poly, plate, V, lerp, box, clamp, tube } from './geo.js';
import { bodyF } from './build.js'; import { MAT } from './materials.js';
const ZF = 1.37, ZR = -1.35, RF = .345, RR = .362;
export default {
  id: 'blazewing', cls: 'hyper', name: 'Blazewing', tagline: 'Low, sharp and super fast', defaultColor: '#ff5a00', stats: { speed: 5, accel: 4, handling: 4 },
  dims: { length: 4.58, width: 2.02, height: 1.10, wheelbase: ZF - ZR, wheelRadius: RF },
  axles: { f: { z: ZF, x: .845, R: RF, W: .265 }, r: { z: ZR, x: .83, R: RR, W: .335 } },
  wheel: { R: .345, W: .265, rim: .270, concave: .06, face: { ...MAT.darkAlloy, c: [.07, .07, .078] }, accent: { ...MAT.alloy, c: [.5, .5, .52] }, caliper: [.95, .34, .0], disc: { ...MAT.disc, c: [.2, .195, .19], r: .42 }, nut: { c: [.8, .2, 0], r: .3, m: .6 },
    spokes: [{ n: 5, f: t => [lerp(.05, .261, t), -.05 - .21 * t * t, lerp(.052, .022, t), 0, .034] }, { n: 5, f: t => [lerp(.05, .261, t), .05 + .21 * t * t, lerp(.052, .022, t), 0, .034] }, { n: 5, f: t => [lerp(.06, .261, t), .628, lerp(.012, .018, t), .006, .024] }] },
  exhausts: [[.085, .655, -2.30], [-.085, .655, -2.30]], headlights: [[.7, .56, 1.95], [-.7, .56, 1.95]],
  make() {
    const w = curve([[-2.4, .90], [-1.95, .955], [-1.35, 1.01], [-.8, .985], [-.15, .935], [.55, .925], [1.37, .985], [1.85, .955], [2.35, .84]]),
      hc = curve([[-2.4, .845], [-2.0, .865], [-1.3, .86], [-.8, .82], [0, .72], [.7, .705], [1.1, .655], [1.5, .565], [1.9, .465], [2.35, .355]]),
      hf = curve([[-2.4, .875], [-1.95, .915], [-1.4, .935], [-.95, .90], [-.45, .80], [.2, .735], [.8, .755], [1.25, .80], [1.55, .765], [1.9, .625], [2.35, .405]]),
      xfc = curve([[-2.4, .76], [-1.35, .81], [0, .84], [1.37, .79], [2.35, .66]]), yc = curve([[-2.4, .745], [-1.35, .73], [-.4, .655], [.4, .60], [1.37, .575], [2.35, .39]]),
      Hc = curve([[-2.35, .72], [-1.9, .84], [-1.5, .915], [-1.0, 1.0], [-.5, 1.07], [-.12, 1.095], [.22, 1.072], [.6, .955], [.95, .80], [1.25, .64], [1.5, .5]]), Wc = curve([[-2.3, .26], [-1.6, .44], [-1.0, .60], [-.5, .70], [0, .73], [.45, .70], [.9, .60], [1.3, .42]]);
    const chan = z => sstep(.95, -.2, z) * sstep(-1.0, -.80, z), chc = curve([[-1, .50], [-.4, .475], [.3, .43], [.9, .40]]), chh = curve([[-1, .15], [-.4, .135], [.3, .10], [.9, .08]]);
    const body = bodyF({
      w, hc, hf, xf: xfc, x0: curve([[-2.4, .30], [-1.3, .26], [0, .24], [1.3, .28], [2.3, .20]]), yc, fall: 7, up: curve([[-2.4, .42], [-1.35, .60], [0, .46], [1.37, .60], [2.35, .8]]), lo: curve([[-2.4, .20], [-1.35, .05], [-.6, .16], [.6, .20], [1.37, .05], [2.35, .12]]), ks: curve([[-2.4, .06], [-1.3, .08], [0, .07], [1.37, .085], [2.35, .07]]),
      side: (z, y) => { const c = (y - chc(z)) / chh(z); return -.115 * sstep(.95, -.7, z) * chan(z) * Math.exp(-1.1 * c * c) + .022 * bump(y - .19, .06) * sstep(1.0, .7, z) * sstep(-.95, -.6, z); },
      yb: (z, x) => .118 + .25 * sstep(-1.55, -2.45, z) * sstep(.75, .66, x) + .05 * sstep(-1.8, -2.4, z) + .022 * sstep(1.8, 2.3, z),
      front: (x, y) => 2.285 - .43 * Math.pow(x / .95, 2.5) - .42 * Math.max(0, y - .33) ** 1.15 - .075 * sstep(.31, .19, y), rear: (x, y) => -2.29 + .15 * Math.pow(x / .95, 3) + .10 * sstep(.60, .30, y) - .05 * sstep(.72, .87, y), kf: .035, kr: .025,
    });
    const cabin = (x, y, z) => { const H = Hc(z) - .13 * x * x; return smax(smax(smax((y - H) * .93, x - (Wc(z) - .52 * (y - .74)), .14), .52 - y, .04), -2.02 - z, .04); };
    return {
      body, cabin, kc: z => .045 + .09 * sstep(-.9, -1.4, z) * sstep(-2.1, -1.8, z), outer: [1.2, .04, 1.45, -2.6, 2.6], inner: [.6, .24, .5, -1.75, 1.6],
      decorate(c) {
        const { proj, hi, parts, paint } = c, above = (p, e = .012) => cabin(p[0], p[1], p[2]) - body(p[0], p[1], p[2]) + e, zy = (a, b, w) => [w, b, a];
        const tub = curve([[2.35, .155], [1.9, .165], [1.37, .19], [.8, .20], [-.2, .215], [-.7, .25], [-1.0, .33], [-1.7, .34], [-2.4, .40]]);
        c.arch(ZF, RF, .384, { yb: .115, tub, xi: .60, ri: .88 }); c.arch(ZR, RR, .401, { yb: .115, tub });
        // ---- canopy: visor-like windscreen + side glass, clearer panel over the engine
        const bk = curve([[.70, -.98], [.86, -.80], [1.0, -.50], [1.2, -.30]], .05); c.blackout(p => Math.max(bk(p[1]) - p[2], above(p, .006)));
        const ws = poly([[-.1, 1.4], [.62, 1.4], [.62, .62], [.475, .10], [.2, .015], [-.1, .0]], .05); c.glaze(p => Math.max(ws(p[0], p[2]), above(p)));
        const sw = poly([[.70, .70], [.30, .925], [.02, 1.0], [-.32, 1.005], [-.62, .955], [-.82, .86], [-.76, .74]], .035); c.glaze(p => Math.max(sw(p[2], p[1]), above(p, .016), .40 - p[0]));
        const rw = poly([[-.1, -.64], [.35, -.70], [.335, -1.2], [.24, -1.74], [-.1, -1.76]], .04); c.glaze(p => Math.max(rw(p[0], p[2]), .9 - Math.min(9, p[1] * 1.15)), { frit: .03 });
        // ---- door scoop feeding the radiator
        const si = poly([[-.55, .60], [-.86, .645], [-.90, .40], [-.68, .385]], .04); c.hole(p => Math.max(si(p[2], p[1]), .5 - p[0]), 'intakeS', { depth: .17, dir: [-.55, 0, -.75], floor: MAT.mesh });
        // ---- face: low mouth, corner ducts each side of a painted blade
        const fc = poly([[-.1, .175], [.36, .175], [.455, .285], [.40, .322], [-.1, .322]], .014); c.hole(p => Math.max(fc(p[0], p[1]), 1.4 - p[2]), 'noseC', { depth: .11, dir: [0, 0, -1], floor: MAT.mesh });
        const fs = poly([[.475, .175], [.84, .18], [.885, .40], [.845, .425], [.575, .325]], .018); c.hole(p => Math.max(fs(p[0], p[1]), 1.4 - p[2]), 'noseS', { depth: .13, dir: [0, 0, -1], floor: MAT.mesh });
        c.led('front', [[.838, .205], [.862, .40]], { inset: .02, dir: [0, 0, -1], w: .011, h: .02, n: 10 }); for (const k of hi ? [0, 1, 2] : []) { const y = .222 + k * .05, a = proj('front', .53 + k * .045, y), b = proj('front', .825, y + .012); c.blades(1, () => V.add(a.p, [0, 0, -1], .045), () => V.add(b.p, [0, 0, -1], .045), { up: [0, 1, .25], w: .05, h: .008, mat: MAT.carbon }); }
        // ---- headlamp: slim swept pod holding three slanted light blades
        const hl = poly([[.515, 1.965], [.665, 1.985], [.865, 1.76], [.895, 1.56], [.845, 1.555], [.73, 1.775]], .016); c.hole(p => Math.max(hl(p[0], p[2]), .40 - p[1]), 'lamp', { depth: .055, dir: [0, -.8, -.6], floor: MAT.piano, wall: MAT.black, lens: {}, floorAo: .9 });
        c.led('top', [[.545, 1.963], [.66, 1.966], [.848, 1.752], [.876, 1.60]], { inset: .016, w: .010, h: .012, n: 26 });
        for (const [x0, z0, x1, z1] of [[.625, 1.935, .665, 1.90], [.70, 1.86, .74, 1.82], [.765, 1.78, .80, 1.735]]) c.led('top', [[x0, z0], [x1, z1]], { inset: .03, w: .034, h: .012, n: 3, mat: MAT.led });
        // bonnet ducts, along the V of the nose
        const hv = poly([[.12, 1.655], [.38, 1.775], [.405, 1.685], [.15, 1.545]], .02); c.hole(p => Math.max(hv(p[0], p[2]), .42 - p[1]), 'vent', { depth: .05, dir: [0, -.7, .5], floor: MAT.slats });
        // ---- tail: dark recess, nested light blades, high twin exhaust
        const rp = poly([[-.1, .54], [.60, .54], [.68, .575], [.845, .59], [.82, .775], [.52, .79], [-.1, .775]], .02); c.hole(p => Math.max(rp(p[0], p[1]), p[2] + 1.6), 'tail', { depth: .085, dir: [0, 0, 1], floor: MAT.mesh, floorAo: .8 });
        c.led('rear', [[.828, .605], [.805, .762], [.56, .775]], { inset: .010, dir: [0, 0, 1], w: .017, h: .03, mat: MAT.tail, n: 18 }); c.led('rear', [[.775, .612], [.757, .725], [.53, .737]], { inset: .03, dir: [0, 0, 1], w: .010, h: .03, mat: MAT.tail, n: 18 }); c.led('rear', [[.722, .617], [.712, .69], [.50, .70]], { inset: .05, dir: [0, 0, 1], w: .007, h: .03, mat: MAT.tail, n: 18 }); c.led('rear', [[.52, .572], [.64, .585]], { inset: .04, dir: [0, 0, 1], w: .016, h: .02, mat: MAT.amber, n: 4 });
        const sl = poly([[.735, .40], [.80, .40], [.845, .535], [.735, .515]], .014); c.hole(p => Math.max(sl(p[0], p[1]), p[2] + 1.6), 'slot', { depth: .07, dir: [0, 0, 1], floor: MAT.slats });
        parts.add(plate([[-.23, .60], [-.185, .565], [.185, .565], [.23, .60], [.20, .745], [-.20, .745]], -2.285, -2.17, (a, b, w) => [a, b, w], .012), MAT.piano); c.pipe(.085, .655, -2.33, .068, .15);
        // ---- light blade: leaves the haunch, arches over the deck, comes down on the other side
        { const st = [], N = hi ? 37 : 11; for (let i = 0; i < N; i++) { const u = i / (N - 1) * 2 - 1, s = Math.sign(u), a = Math.abs(u), k = sstep(.58, 1.0, a), x = lerp(a, .83, k), top = 1.005 - .010 * a * a; st.push({ p: [s * Math.min(x, .83), lerp(top, .845, k * k), -1.985 - .03 * a + .05 * k], c: .255 - .03 * a + .03 * k, t: .05, a: .10 * (1 - k), b: -s * 1.2 * sstep(.52, .96, a) }); } c.foil(st, { c: [1, 1, 1] }, paint);
          const te = st.filter(s => Math.abs(s.p[0]) < .80).map(s => [s.p[0], s.p[1] + Math.sin(s.a) * s.c + .002, s.p[2] - s.c * .985]); c.led('', te, { raw: true, up: [0, 1, 0], w: .014, h: .013, mat: MAT.tail, mirror: false }); }
        // ---- the carbon tub: one flush band all round, splitter, sill blade, floor and diffuser grow out of it
        c.panel(p => p[1] - tub(p[2]), MAT.carbon);
        c.lip('front', .088, .108, { out: .03, x1: .90, zIn: 1.80, yAt: .19 });
        c.rail('side', [[.94, .165], [.3, .165], [-.4, .165], [-.93, .165]], t => { const k = sstep(0, .12, t) * sstep(1, .9, t), o = .004 + .024 * k; return [[-.02, .03], [o * .4, .012], [o, -.030], [o, -.05], [o - .006, -.058], [-.05, -.058]]; });
        c.under({ z0: 2.0, z1: -2.25, xs: [0, .38, .72, .79, .87, 1], xi: .56, nz: 34 });
        for (const x of hi ? [.17, .40] : [.30]) { const top = [], z0 = -1.62, z1 = -2.14; for (let i = 0; i <= 6; i++) { const z = lerp(z0, z1, i / 6); top.push([z, (c.belly(x, z) ?? .3) + .008]); } parts.add(plate([...top, [-2.165, .19], [-2.13, .15], [-1.7, .118]], x - .006, x + .006, zy, .002), { ...MAT.black, c: [.05, .05, .053], r: .4 }, { mirror: true, ao: .8 }); }
        parts.add(box([0, .47, -2.245], [.10, .045, .03], .010), MAT.piano); parts.add(box([0, .47, -2.262], [.075, .024, .01], .004), MAT.tail);
        // ---- shut lines
        c.seam('side', [[.60, .72], [.66, .56], [.62, .32], [.55, .21]]); c.seam('side', [[-.62, .84], [-.50, .70], [-.44, .50], [-.50, .30], [-.56, .235]]);
        c.seam('top', [[0, 2.02], [.32, 1.98], [.47, 1.80], [.53, 1.45], [.60, 1.15], [.66, .92]]); c.seam('top', [[.42, -.72], [.52, -1.1], [.54, -1.6], [.44, -1.93], [0, -1.96]]);
        c.seam('side', [[1.80, .57], [1.82, .42], [1.76, .2]]); c.seam('side', [[-1.80, .86], [-1.84, .62], [-1.78, .36]]);
        if (hi) { const q = proj('side', -.36, .69); parts.add(box(V.add(q.p, [.002, 0, 0]), [.012, .016, .12], .005), MAT.piano, { mirror: true }); }
        c.mirrorPod({ at: [.945, .885, .60], s: [.18, .085, .14], stalk: [[.72, .77, .66], [.81, .82, .66], [.89, .865, .65]] });
        // ---- engine under the glass
        parts.add(box([0, .70, -1.15], [.62, .10, 1.1], .02), MAT.black, { ao: .5 }); parts.add(box([0, .775, -1.12], [.16, .07, .62], .02), { ...MAT.carbon }, { ao: .8 }); if (hi) { for (const s of [1, -1]) { parts.add(tube([[s * .155, .775, -.84], [s * .165, .785, -1.1], [s * .145, .775, -1.42]], .045, 8), { c: [.75, .2, .02], r: .35, cc: 1 }, { ao: .85 }); for (let i = 0; i < 4; i++) parts.add(tube([[s * .15, .79, -.90 - i * .14], [s * .09, .835, -.90 - i * .14], [s * .04, .80, -.90 - i * .14]], .018, 6), MAT.alloy, { ao: .8 }); } parts.add(tube([[-.3, .83, -.80], [.3, .83, -1.46]], .012, 6), MAT.gun); parts.add(tube([[.3, .83, -.80], [-.3, .83, -1.46]], .012, 6), MAT.gun); }
        c.finishGlass((p) => p[2] < -.6 && p[0] < .4 && p[1] > .7 ? { c: [.012, .015, .018], a: .32 } : { c: [.012, .015, .018], a: .72 }); c.cabinLiner(.74); c.interior({ y: .30, z: -.18, x: .33, dash: [.66, .72], w: .46, scale: .86 });
        for (let i = 0; i < (hi ? 3 : 0); i++) { const z = -1.40 - i * .13, w0 = .285 - i * .022, q = proj('top', 0, z), r = proj('top', w0, z); c.blades(1, () => V.add(r.p, [0, 1, 0], .010), () => V.add([-r.p[0], r.p[1], r.p[2]], [0, 1, 0], .010), { mid: () => V.add(q.p, [0, 1, 0], .012), up: [0, .94, .25], w: .07, h: .007, mirror: false, mat: MAT.carbon }); }
      }
    };
  }
};
