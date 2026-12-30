// SANDSTOMPER - long-travel desert racer: raised coupe cab, pontoon wings, knobbly tyres, one clean skid plate, coil-overs on show.
import { curve, smax, bump, sstep, poly, V, lerp, box, spline, clamp, tube, lathe, face, xf, plate, rrect, flip } from './geo.js';
import { Skin } from './skin.js'; import { bodyF, orient } from './build.js'; import { MAT } from './materials.js';
const ZF = 1.46, ZR = -1.40, R = .53, YA = .59, A = .635, TX = .935, LUG = .022; // the tread blocks stand this far out of the tire
const orange = { c: [.9, .28, .0], r: .35, m: .2, cc: 1 }, amberLens = { c: [.85, .42, .02], r: .12, cc: 1, e: [1, .55, .06], ch: 3 }, frame = { c: [.045, .047, .052], r: .45, cc: .4 }, alu = { c: [.50, .51, .53], r: .42, m: .55 };
/** plan path [[x,z]..] + section [[out,y]..] -> closed beam that follows the body plan */
const hug = (c, path, sec, mat, n = 22, o = {}) => {
  const P = spline(path, c.low ? Math.min(n, o.nl ?? 8) : n), rows = P.map((p, i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), s = o.flip ? -1 : 1, mid = !i && !o.free, nx = mid ? 0 : -(b[1] - a[1]) / l * s, nz = mid ? s : (b[0] - a[0]) / l * s, S = typeof sec === 'function' ? sec(i / (P.length - 1)) : sec;
    return S.map(([u, y]) => [Math.max(0, p[0] + nx * u), y, p[1] + nz * u]);
  });
  c.parts.add(c.loftOut(rows, { deg: 32 }), mat, { mirror: true, ao: (p, m) => m[1] < -.5 ? .4 : .9 });
};
/** folded sheet: stations [[z, y, halfWidth]..], upturned edges, closed thickness */
const sheet = (c, st, mat, t = .014, lip = .035) => c.parts.add(c.loftOut(st.map(([z, y, w]) => [[-w - lip, y + lip, z], [-w, y, z], [w, y, z], [w + lip, y + lip, z], [w + lip - t, y + lip + t * .4, z], [w - t * .4, y + t, z], [-w + t * .4, y + t, z], [-w - lip + t, y + lip + t * .4, z]]), { deg: 25 }), mat, { ao: (p, n) => n[1] > .5 ? .25 : .8 });
/** cheap dark cabin lining for the low quality mesh (the shared one costs ~1.8k triangles) */
const lowLiner = (c, yMin) => { const d = c.d, m = new Skin({ F: c.F, outer: d.outer, inner: d.inner, nz: 13, ns: 2, nt: 5, passes: 0 }).region('paint', (p, n) => V.add(p, n, -.025)); m.t = m.t.filter(q => q.every(v => m.p[v][1] > yMin && d.body(...m.p[v]) > .004) && !q.some(v => c.voids.some(f => f(V.add(m.p[v], m.n[v], .025)) < .01))); c.parts.add(flip(m), MAT.black, { mirror: true, ao: .5 }); };
/** low quality cabin: slab seats, dash and a helmeted driver behind the tint */
const lowCabin = (c, { y, z, x, dash, w }) => { const q = (p, s, m) => c.parts.add(plate([[-s[0] / 2, -s[1] / 2], [s[0] / 2, -s[1] / 2], [s[0] / 2, s[1] / 2], [-s[0] / 2, s[1] / 2]], -s[2] / 2, s[2] / 2, (a, b, k) => [p[0] + a, p[1] + b, p[2] + k - b * .2]), m, { ao: .7 }); for (const s of [x, -x]) q([s, y + .32, z - .18], [.44, .72, .10], MAT.seat); q([0, dash[1] - .06, dash[0] - .16], [w * 2, .16, .34], MAT.black); q([0, y + .20, z - .42], [w * 2, .5, .02], MAT.void); q([-x, y + .30, z - .04], [.40, .42, .16], { c: [.45, .02, .02], r: .8 }); c.parts.add(face(xf(lathe([[-.15, 0], [-.09, .105], [.03, .13], [.12, .07], [.14, 0]], 7, { deg: 80 }), ([a, b, d]) => [-x + d, y + .66 + a * .95, z - .08 + b]), p => [p[0] + x, p[1] - y - .66, p[2] - z + .08]), { c: [.85, .85, .85], r: .3, cc: 1 }); };
export default {
  id: 'sandstomper', cls: 'dirt', name: 'Sandstomper', tagline: 'Stomps over anything', defaultColor: '#5fd00a', stats: { speed: 3, accel: 4, handling: 4 },
  dims: { length: 4.70, width: 2.30, height: 1.93, wheelbase: ZF - ZR, wheelRadius: R },
  axles: { f: { z: ZF, x: TX, R, y: R + LUG, W: .41 }, r: { z: ZR, x: TX, R, y: R + LUG, W: .44 } },
  wheel: { R: R - .014, W: .41, rim: .27, concave: .12, shoulder: .075, knobs: true, bolts: 16, face: { ...MAT.darkAlloy, c: [.055, .056, .062] }, accent: { ...MAT.alloy, c: [.46, .47, .49], r: .34 }, lip: orange, caliper: [.8, .5, .0], nut: orange,
    // six fat wedge spokes in a deep dish
    spokes: [{ n: 6, f: t => [lerp(.05, .26, t), 0, lerp(.052, .098, t ** 1.5), 0, .055] }] },
  exhausts: [[.455, .90, -2.12], [-.455, .90, -2.12]], headlights: [[.60, .93, 2.04], [-.60, .93, 2.04]],
  make() {
    const w = curve([[-2.3, .885], [-1.95, .965], [-1.40, 1.015], [-.72, .905], [0, .875], [.76, .905], [1.46, 1.015], [1.95, .965], [2.3, .885]]),
      hc = curve([[-2.3, 1.12], [-1.8, 1.18], [-1.0, 1.17], [0, 1.12], [.8, 1.145], [1.3, 1.135], [1.8, 1.09], [2.3, 1.01]]), hf = curve([[-2.3, 1.14], [-1.8, 1.235], [-1.40, 1.265], [-.85, 1.205], [0, 1.135], [.8, 1.18], [1.40, 1.235], [1.8, 1.20], [2.3, 1.08]]),
      xfc = curve([[-2.3, .72], [-1.4, .82], [0, .74], [1.4, .82], [2.3, .72]]), yc = curve([[-2.3, 1.0], [0, .96], [2.3, .92]]),
      Hc = curve([[-2.15, .95], [-1.94, 1.16], [-1.74, 1.50], [-1.60, 1.70], [-1.38, 1.775], [-.7, 1.80], [-.12, 1.785], [.16, 1.71], [.50, 1.46], [.82, 1.23], [1.1, 1.02]], .06), Wc = curve([[-1.95, .725], [-1.2, .765], [-.4, .775], [.3, .765], [.9, .70], [1.2, .64]]);
    const body = bodyF({
      w, hc, hf, xf: xfc, x0: () => .42, yc, fall: 9, up: curve([[-2.3, .28], [2.3, .28]]), lo: curve([[-2.3, .20], [-1.4, .06], [0, .16], [1.4, .06], [2.3, .20]]), ks: curve([[-2.3, .055], [-1.4, .08], [0, .055], [1.4, .08], [2.3, .055]]),
      side: (z, y) => -.045 * bump(y - .80, .12) * sstep(.98, .70, z) * sstep(-.98, -.70, z), top: (x, z) => .032 * (1 - sstep(.27, .34, x)) * sstep(.78, 1.05, z) * sstep(2.12, 1.75, z),
      yb: (z, x) => .455 + .24 * sstep(-1.55, -2.1, z) + .24 * sstep(1.55, 2.1, z), front: (x, y) => 2.15 - .17 * Math.pow(x / .9, 3.2) - .12 * Math.max(0, y - .86), rear: (x, y) => -2.12 + .12 * Math.pow(x / .9, 3.2) + .05 * Math.max(0, .9 - y), kf: .045, kr: .045,
    });
    const cabin = (x, y, z) => smax(smax(smax((y - Hc(z) + .06 * x * x) * .9, x - (Wc(z) - .19 * (y - 1.12)), .07), .85 - y, .05), -1.96 - z, .05);
    return {
      res: { nz: 70, ns: 12, nt: 20, maxDeg: 18 }, body, cabin, kc: z => .03, outer: [1.25, .32, 2.15, -2.5, 2.5], inner: [.55, .72, .96, -1.6, 1.55],
      decorate(c) {
        const { S, proj, hi, low, parts } = c, above = (p, e = .012) => e - body(p[0], p[1], p[2]), yb = z => .457 + .24 * sstep(-1.55, -2.1, z) + .24 * sstep(1.55, 2.1, z);
        for (const z of [ZF, ZR]) {
          c.arch(z, YA, A, { yb: .47, mat: MAT.clad }); const s = Math.sign(z), row = []; // slim flare; stops where the wing ends instead of trailing off
          for (let i = 0; i <= (low ? 7 : 44); i++) { const t = lerp(-.02, Math.PI + .02, i / (low ? 7 : 44)), C = Math.cos(t), Z = z + C * A, Y = Math.max(.53, YA + Math.sin(t) * A), at = r => proj('side', z + C * r, YA + Math.sin(t) * r), q = at(A + .002), o = at(A + .062) ?? q; if (!q || q.p[0] < .72 || (C * s > .9 && Y < .74)) continue; row.push((low ? [[-.064, -.02], [-.058, .020], [.012, .028], [.016, -.05]] : [[-.064, -.02], [-.064, .008], [-.052, .022], [.004, .030], [.016, .022], [.016, -.05]]).map(([u, v]) => { const k = clamp(-u / .062), n = V.norm(V.add(q.n, [.6, 0, 0])), b = V.mix(q.p, o.p[0] > .6 ? o.p : q.p, k); return V.add([b[0], YA + Math.sin(t) * (A - u), z + C * (A - u)], n, v); })); }
          parts.add(c.loftOut(row, { deg: 50 }), MAT.clad, { mirror: true, ao: .92 });
        }
        if (hi) for (const z0 of [ZF, ZR]) for (let i = 0; i < 9; i++) { const t = lerp(.12, .88, i / 8) * Math.PI, r = A + .034, q = proj('side', z0 + Math.cos(t) * r, YA + Math.sin(t) * r); if (q) parts.add(xf(face(lathe([[.005, 0], [.005, .008], [-.006, .010]], 6), [1, 0, 0]), orient(V.add(q.p, [1, 0, 0], .021), [1, 0, 0])), MAT.steel, { mirror: true }); }
        S.cut(p => p[1] - lerp(.60, .765, sstep(1.55, 1.70, Math.abs(p[2]))), 'under'); parts.add(S.region('under'), MAT.clad, { mirror: true, ao: .6 }); S.T = S.T.filter(t => t[3] !== 'under');
        // ---- glass
        const pil = poly([[1.05, 1.05], [.76, 1.22], [.38, 1.51], [.06, 1.72], [-.12, 1.71], [-.09, 1.05]], .02); c.blackout(p => Math.max(pil(p[2], p[1]), above(p, .008), .42 - p[0]));
        const ws = poly([[-.1, 1.0], [.45, .98], [.70, .87], [.70, .34], [.60, .10], [.3, .045], [-.1, .035]], .05); c.glaze(p => Math.max(ws(p[0], p[2]), above(p)));
        const sw = poly([[.68, 1.08], [.63, 1.18], [.32, 1.45], [.02, 1.66], [-.56, 1.675], [-.58, 1.08]], .04), sw2 = poly([[-.68, 1.672], [-1.38, 1.655], [-1.61, 1.42], [-1.52, 1.31], [-.68, 1.27]], .04); c.glaze(p => Math.max(sw(p[2], p[1]), above(p, .016), .42 - p[0])); c.glaze(p => Math.max(sw2(p[2], p[1]), above(p, .016), .42 - p[0]));
        const rw = poly([[-.1, 1.66], [.50, 1.65], [.56, 1.59], [.60, 1.30], [-.1, 1.30]], .05); c.glaze(p => Math.max(rw(p[0], p[1]), p[2] + 1.4), { frit: .025 });
        // ---- face: dark mask, big round goggle lamps, two amber rally spots
        const mk = poly([[-.1, 1.02], [.66, 1.01], [.785, .985], [.80, .84], [.70, .79], [-.1, .79]], .035); c.hole(p => Math.max(mk(p[0], p[1]), 1.3 - p[2]), 'mask', { depth: .07, dir: [0, 0, -1], floor: MAT.mesh, floorAo: .8, bead: frame, beadW: .012 });
        const ring = (x, y, z, r, n = low ? 9 : 28) => [...Array(n)].map((_, i) => { const a = i / n * 6.2832; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z]; });
        { const x = .625, y = .902, q = proj('front', x - .04, y), z = q.p[2] - .004, n = low ? 9 : 28; parts.add(xf(face(lathe([[-.10, .108], [.018, .108], [.026, .102], [.020, .094], [-.02, .088], [-.03, 0]], n, { deg: 35 }), (p) => [p[0] > -.025 ? .6 : 1, p[1], p[2]]), orient([x, y, z], [0, 0, 1])), MAT.piano, { mirror: true });
          c.led('', ring(x, y, z + .004, .083), { raw: true, up: [0, 0, 1], w: .013, h: .014, closed: true }); c.projector([x, y, z - .012], .044, [0, 0, 1]); if (hi) parts.add(box([x, y, z - .004], [.15, .012, .016], .004), MAT.black, { mirror: true }); }
        if (hi) for (const y of [.855, .905, .955]) c.led('front', [[0, y], [.24, y], [.485, y]], { inset: .024, dir: [0, 0, -1], w: .014, h: .03, mat: frame, n: 9 });
        // bumper beam + one-piece skid plate that runs back into the flat floor
        const fp = [[0, 2.15], [.30, 2.145], [.60, 2.10], [.80, 2.03], [.905, 1.955]].map(([x, z]) => [x, z]), beam = t => { const k = sstep(.6, 1, t); return [[-.10, .665 + .05 * k], [.045, .665 + .05 * k], [.075, .69 + .05 * k], [.075, .745 + .02 * k], [.05, .775], [-.10, .775]]; };
        hug(c, fp, beam, frame, 22, { nl: 6 });
        sheet(c, [[2.20, .672, .40], [2.14, .640, .42], [1.95, .565, .45], [1.74, .485, .47], [1.55, .435, .475], [1.2, .425, .475]], alu); if (hi) for (const x of [-.27, 0, .27]) for (const [z, y] of [[2.03, .594], [1.80, .505]]) parts.add(xf(lathe([[.004, 0], [.004, .012], [-.004, .014]], 8), orient([x, y - .003, z], [0, -.88, .47])), MAT.steel);
        for (const x of [.27]) { const z = 2.255, y = .845; parts.add(tube([[x, .765, 2.17], [x, .80, 2.21], [x, y, z - .03]], .014, 6), frame, { mirror: true }); parts.add(xf(face(lathe([[-.055, 0], [-.05, .045], [-.012, .070], [.012, .072], [.016, .066], [.008, .062]], low ? 9 : 24, { deg: 40 }), p => [p[0] < -.02 ? -1 : .2, p[1] * 9, p[2] * 9]), orient([x, y, z], [0, .02, 1])), frame, { mirror: true }); parts.add(xf(face(lathe([[.008, .063], [.016, .04], [.020, 0]], low ? 9 : 24, { deg: 70 }), [1, 0, 0]), orient([x, y, z], [0, .02, 1])), amberLens, { mirror: true }); }
        // ---- roof: low rails, full-width light bar tucked behind the screen header, strapped cargo
        const rf = z => Hc(z), rail = spline([[.545, rf(.02) - .02, .10], [.555, rf(-.1) + .045, -.06], [.56, rf(-.6) + .055, -.6], [.555, rf(-1.2) + .055, -1.18], [.54, rf(-1.38) - .02, -1.36]], low ? 6 : 20); parts.add(tube(rail, .017, low ? 5 : 8), frame, { mirror: true }); for (const z of low ? [] : [-.42, -.72, -1.02]) parts.add(tube([[-.56, rf(z) + .053, z], [.56, rf(z) + .053, z]], .013, low ? 5 : 8), frame);
        if (!c.police) { parts.add(box([0, 1.842, .035], [1.06, .078, .075], .02), MAT.black); parts.add(box([0, 1.80, .02], [.86, .06, .05], .01), MAT.black); if (low) parts.add(plate(rrect(.99, .052, .004), .07, .079, (a, b, k) => [a, 1.842 + b, k]), { ...MAT.led, e: [1, .93, .78] }); else for (let i = 0; i < 6; i++) { const x = (i - 2.5) * .168; parts.add(box([x, 1.842, .073], [.148, .052, .012], .006), { ...MAT.led, e: [1, .93, .78] }); } }
        if (!c.police) { parts.add(box([-.27, 1.945, -.72], [.40, .16, .34], .035), orange); parts.add(box([.22, 1.930, -.72], [.46, .13, .40], .035), { c: [.05, .05, .055], r: .7, pat: 6 }); if (hi) { for (const x of [-.27]) parts.add(box([x, 2.028, -.72], [.16, .018, .035], .008), MAT.black); for (const x of [.10, .34]) parts.add(box([x, 1.931, -.72], [.032, .138, .408], .008), { c: [.5, .16, .0], r: .7 }); } }
        // ---- side: moulded sill step between the arches
        const sill = [...Array(8)].map((_, i) => { const q = proj('side', lerp(ZF - A - .03, ZR + A + .03, i / 7), .56); return [q.p[0], q.p[2]]; }); hug(c, sill, [[-.12, .425], [.022, .425], [.045, .445], [.045, .485], [.022, .508], [.006, .60], [-.12, .60]], MAT.clad, 14, { free: true, nl: 3 });
        const sv = poly([[-.66, 1.10], [-.85, 1.12], [-.87, .93], [-.73, .91]], .025); if (hi) c.hole(p => Math.max(sv(p[2], p[1]), .5 - p[0]), 'scoop', { depth: .07, dir: [-.8, 0, -.6], floor: MAT.mesh });
        // ---- tail: spare wheel on a carrier, square-ish corner lamps, twin pipes inside the mask
        const rm = poly([[-.1, 1.06], [.62, 1.06], [.775, 1.03], [.79, .81], [-.1, .80]], .04); c.hole(p => Math.max(rm(p[0], p[1]), p[2] + 1.4), 'tail', { depth: .07, dir: [0, 0, 1], floor: MAT.mesh, floorAo: .8, bead: frame, beadW: .010 });
        { const x = .665, q = proj('rear', x, .93), z = q.p[2], sq = (a, b, k = .4) => [...Array(low ? 8 : 24)].map((_, i) => { const t = i / (low ? 8 : 24) * 6.2832, s = v => Math.sign(v) * Math.abs(v) ** k; return [x + s(Math.cos(t)) * a, .935 + s(Math.sin(t)) * b, z - .010]; }); parts.add(box([x, .935, z + .035], [.20, .215, .08], .02), MAT.piano, { mirror: true }); c.led('', sq(.074, .082), { raw: true, up: [0, 0, -1], w: .015, h: .012, closed: true, mat: MAT.tail }); parts.add(low ? plate(rrect(.09, .036, .004), z - .012, z - .004, (a, b, k) => [x + a, .955 + b, k]) : box([x, .955, z - .007], [.095, .038, .012], .005), MAT.tail, { mirror: true }); if (hi) parts.add(box([x, .903, z - .007], [.095, .026, .012], .005), MAT.amber, { mirror: true }); }
        c.pipe(.468, .90, -2.155, .050, .12, { dir: [0, .06, -1], mat: MAT.steel });
        const rp = [[0, -2.12], [.30, -2.115], [.60, -2.075], [.80, -2.01], [.905, -1.935]]; hug(c, rp, beam, frame, 20, { flip: true, nl: 6 }); if (hi) sheet(c, [[-1.2, .425, .475], [-1.55, .435, .475], [-1.74, .485, .47], [-1.95, .565, .45], [-2.14, .650, .42]], frame);
        if (hi) c.spare = { p: [0, 1.005, -2.255], s: .80 };
        else { const at = orient([0, 1.005, -2.255], [0, 0, -1]), put = (pr, k, d) => parts.add(xf(face(lathe(pr, 14, { deg: 45 }), d), at), k); put([[-.11, .22], [-.10, .345], [-.07, .368], [.07, .368], [.10, .345], [.11, .22]], MAT.rubber, p => [p[0], p[1], p[2]]); put([[.112, .225], [.112, .195]], orange, [1, 0, 0]); put([[.10, .195], [.055, .05], [.06, 0]], { ...MAT.darkAlloy, c: [.1, .1, .11] }, [1, 0, 0]); } parts.add(box([0, 1.005, -2.13], [.20, .20, .14], .03), frame); { const q = proj('rear', 0, 1.695); parts.add(box([0, 1.70, q.p[2]], [.34, .036, .05], .012), MAT.black); parts.add(box([0, 1.70, q.p[2] - .026], [.28, .018, .010], .004), MAT.tail); }
        // ---- running gear: boxed lower wishbone, slim upper arm, coil-over standing on the lower arm
        for (const z0 of [ZF, ZR]) {
          const arm = [[.36, z0 - .17], [.42, z0 - .18], [.76, z0 - .055], [.76, z0 + .055], [.42, z0 + .18], [.36, z0 + .17], [.40, z0 + .10], [.40, z0 - .10]]; parts.add(plate(arm, -.022, .022, (a, b, k) => [a, lerp(.485, .405, (a - .36) / .4) + k, b], low ? 0 : .006), frame, { mirror: true, ao: .85 });
          if (hi) for (const s of [-1, 1]) parts.add(tube([[.40, .685, z0 + s * .16], [.75, .60, z0 + s * .02]], .017, low ? 4 : 8), frame, { mirror: true, ao: .85 }); if (hi) parts.add(box([.765, .50, z0], [.06, .26, .11], .02), MAT.gun, { mirror: true, ao: .8 });
          const s = z0 > 0 ? -1 : 1, a = [.50, .93, z0 + s * .10], b = [.62, .455, z0 + s * .03], n = 66, at = t => V.mix(a, b, t); if (hi) parts.add(tube([at(.02), at(.55)], .030, low ? 5 : 10), alu, { mirror: true, ao: .9 }); if (hi) parts.add(tube([at(.5), b], .013, 6), MAT.chrome, { mirror: true, ao: .9 }); if (hi) for (const t of [.12, .92]) parts.add(tube([at(t - .012), at(t + .012)], .058, low ? 6 : 14), frame, { mirror: true, ao: .9 });
          if (low) parts.add(tube([at(.14), at(.9)], .050, 6), orange, { mirror: true }); else parts.add(tube([...Array(n)].map((_, i) => { const t = i / (n - 1), q = at(.14 + t * .76), g = t * 6.2832 * (8); return [q[0] + Math.cos(g) * .047, q[1], q[2] + Math.sin(g) * .047]; }), .0095, 5), orange, { mirror: true, ao: .95 });
          parts.add(tube([[.18, .50, z0], [.76, .50, z0]], .024, low ? 4 : 10), MAT.steel, { mirror: true, ao: .7 });
        }
        // chassis tub: closed box down the middle, flat floor out to the sills
        { const st = [[2.02, .66], [1.75, .52], [1.5, .455], [-1.5, .455], [-1.75, .52], [-2.02, .66]]; parts.add(c.loftOut(st.map(([z, y]) => [[-.40, y, z], [.40, y, z], [.44, y + .05, z], [.44, .78, z], [-.44, .78, z], [-.44, y + .05, z]]), { deg: 25 }), MAT.matte, { ao: .55 }); parts.add(box([0, .47, 0], [1.66, .05, ZF - ZR - 2 * A - .04], .01), MAT.matte, { ao: .35 }); }
        const nose = (z0, z1) => parts.add(face(c.loftOut([...Array(6)].map((_, i) => { const z = lerp(z0, z1, i / 5); return [[.42, yb(z), z], [(proj('side', z, yb(z) + .06)?.p[0] ?? .8) - .02, yb(z), z]]; }), { closed: false, caps: false }), [0, -1, 0]), MAT.matte, { mirror: true, ao: .4 }); nose(ZF + A - .05, 2.02); nose(ZR - A + .05, -2.0);
        // ---- shut lines, handles, bonnet scoop
        c.seam('side', [[.75, 1.16], [.78, .92], [.74, .62]]); c.seam('side', [[-.62, 1.18], [-.64, .9], [-.62, .62]]); c.seam('top', [[0, 1.93], [.46, 1.90], [.60, 1.72], [.64, 1.3], [.66, .98]]); if (hi) { const q = proj('side', -.46, 1.03); parts.add(box(V.add(q.p, [.012, 0, 0]), [.03, .035, .17], .012), MAT.clad, { mirror: true }); }
        const hv = poly([[-.1, 1.64], [.20, 1.64], [.22, 1.42], [-.1, 1.40]], .02); c.hole(p => Math.max(hv(p[0], p[2]), .9 - p[1]), 'scoopT', { depth: .03, dir: [0, -1, 0], floor: MAT.void }); for (let i = 0; i < (hi ? 4 : 2); i++) { const z = 1.445 + i * .055, q = proj('top', .19, z); c.blades(1, () => V.add([-.19, q.p[1], z], [0, -1, 0], .006), () => V.add([.19, q.p[1], z], [0, -1, 0], .006), { up: [0, .8, .6], w: .04, h: .006, mirror: false }); }
        c.mirrorPod({ at: [1.0, 1.31, .55], s: [.20, .16, .12], stalk: [[.78, 1.18, .61], [.88, 1.22, .61], [.94, 1.26, .61]], mat: MAT.clad });
        if (hi) for (const s of [1]) { parts.add(tube(spline([[.60, .80, -.74], [.585, 1.40, -.74], [.53, 1.69, -.74], [.30, 1.735, -.74], [0, 1.74, -.74]], 14), .020, 7), orange, { mirror: true, ao: .7 }); parts.add(tube([[.55, 1.62, -.74], [.62, 1.1, -1.5]], .018, 6), orange, { mirror: true, ao: .6 }); }
        S.cut(p => Math.max(p[0] - .285, .98 - p[2], p[2] - 2.02, .9 - p[1]), 'glare'); parts.add(S.region('glare'), { c: [.03, .031, .034], r: .6 }, { mirror: true, ao: (p, n) => S.ao(p, n) }); S.T = S.T.filter(t => t[3] !== 'glare'); // matt anti-glare bonnet panel
        c.finishGlass(); low ? lowLiner(c, 1.14) : c.cabinLiner(1.14); (low ? o => lowCabin(c, o) : c.interior)({ y: .74, z: -.38, x: .37, dash: [.58, 1.12], w: .62, scale: 1.0 });
      }
    };
  }
};
