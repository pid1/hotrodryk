// STARLANCE - long-tail endurance prototype: a slim cockpit pod between two pontoons, open air channels, wide visible floor,
// upright lamp towers, spine fin and a tall wing carried by the tail.
import { curve, smax, bump, sstep, poly, plate, V, lerp, box } from './geo.js';
import { bodyF } from './build.js'; import { MAT } from './materials.js';
const ZF = 1.52, ZR = -1.42, RF = .35, RR = .36, CY = [.0, .45, .8];
export default {
  id: 'starlance', cls: 'hyper', name: 'Starlance', tagline: 'A rocket for the race track', defaultColor: '#f2f4f5', stats: { speed: 5, accel: 3, handling: 5 },
  dims: { length: 5.0, width: 2.0, height: 1.17, wheelbase: ZF - ZR, wheelRadius: RF },
  axles: { f: { z: ZF, x: .83, R: RF, W: .29 }, r: { z: ZR, x: .815, R: RR, W: .34 } },
  wheel: { R: .35, W: .29, rim: .258, concave: .025, face: { ...MAT.darkAlloy, c: [.05, .05, .055], cc: 1 }, accent: { ...MAT.darkAlloy, c: [.17, .17, .18] }, lip: { c: CY, r: .3, m: .5, cc: 1 }, nut: { c: [0, .4, .8], r: .3, m: .7 }, caliper: [.0, .35, .7], disc: { ...MAT.disc, c: [.17, .165, .16], r: .45 }, band: { mat: { c: [.62, .64, .66], r: .7 }, r: [[.60, .70]] },
    spokes: [{ n: 10, f: t => [lerp(.055, .251, t), .24 * t, lerp(.034, .052, t), .004 * Math.sin(t * 3.1), .03] }] },
  exhausts: [[.0, .463, -2.45]], headlights: [[.74, .56, 2.15], [-.74, .56, 2.15]],
  make() {
    const w = curve([[-2.6, .91], [-2.1, .95], [-1.42, .985], [-.8, .965], [-.3, .945], [.3, .93], [.8, .94], [1.52, .98], [2.05, .955], [2.5, .87]]),
      hc = curve([[-2.6, .58], [-2.2, .62], [-1.6, .64], [-.9, .60], [-.2, .53], [.5, .47], [1.1, .43], [1.6, .405], [2.0, .36], [2.5, .275]]),
      hf = curve([[-2.6, .735], [-2.2, .775], [-1.8, .805], [-1.4, .82], [-1.0, .795], [-.5, .70], [.1, .625], [.7, .655], [1.15, .765], [1.52, .795], [1.85, .745], [2.2, .575], [2.5, .37]]),
      xfc = curve([[-2.6, .76], [-1.4, .77], [0, .76], [1.5, .74], [2.5, .72]]), yc = curve([[-2.6, .62], [-1.4, .64], [-.3, .57], [.5, .54], [1.5, .58], [2.5, .32]]), x0 = curve([[-2.6, .42], [-1.4, .40], [-.4, .50], [.6, .50], [1.5, .37], [2.5, .40]]),
      Hc = curve([[-2.4, .60], [-1.9, .73], [-1.4, .865], [-.9, 1.0], [-.4, 1.09], [0, 1.12], [.35, 1.085], [.7, .955], [1.05, .775], [1.4, .625], [1.8, .505], [2.2, .40], [2.5, .32]]), Wc = curve([[-2.3, .12], [-1.6, .27], [-1.0, .43], [-.4, .555], [.1, .585], [.6, .54], [1.0, .44], [1.4, .335], [1.9, .27], [2.4, .23]]);
    // waist: tight behind the front wheel, then the side pod swells out
    const pod = (z, y) => -.20 * sstep(1.27, .78, z) * sstep(-.48, .30, z) * sstep(.09, .27, y);
    const body = bodyF({
      w, hc, hf, xf: xfc, x0, yc, fall: 8, up: curve([[-2.6, .22], [-1.4, .26], [0, .34], [1.5, .30], [2.5, .5]]), lo: curve([[-2.6, .05], [-1.4, .03], [-.5, .10], [.7, .10], [1.5, .03], [2.5, .08]]), ks: curve([[-2.5, .05], [-1.4, .08], [0, .06], [1.5, .10], [2.5, .08]]),
      side: pod, yb: (z, x) => .100 + .22 * sstep(-1.62, -2.55, z) + .035 * sstep(2.0, 2.45, z), front: (x, y) => 2.47 - .34 * Math.pow(x / .95, 3) - .08 * sstep(.24, .13, y) - .18 * Math.max(0, y - .36), rear: (x, y) => -2.50 + .06 * Math.pow(x / .95, 4) + .12 * sstep(.60, .28, y), kf: .04, kr: .022,
    });
    const cabin = (x, y, z) => smax(smax(smax(smax((y - Hc(z) + .16 * x * x) * .93, x - (Wc(z) - .36 * (Math.max(y, .58) - .72)), .16), .30 - y, .04), -2.35 - z, .06), (z - 2.40) * .8, .12);
    return {
      body, cabin, kc: z => .05 + .08 * sstep(-.6, -1.3, z) * sstep(-2.45, -2.1, z) + .05 * sstep(1.0, 1.6, z), outer: [1.2, .03, 1.5, -2.8, 2.8], inner: [.50, .175, .40, -1.8, 1.75],
      decorate(c) {
        const { proj, hi, parts, paint } = c, above = (p, e = .012) => cabin(p[0], p[1], p[2]) - body(p[0], p[1], p[2]) + e, zy = (a, b, w) => [w, b, a];
        const tub = curve([[2.5, .15], [2.0, .17], [1.5, .20], [.9, .185], [0, .185], [-.7, .22], [-1.0, .29], [-1.8, .34], [-2.6, .40]]);
        c.arch(ZF, RF, .390, { yb: .10, tub, xi: .63, ri: .86 }); c.arch(ZR, RR, .400, { yb: .10, tub, xi: .60, ri: .9 });
        // ---- wrap-round visor on the pod
        const vis = curve([[.60, -.50], [.8, -.55], [.95, -.35], [1.08, .02], [1.2, .2]], .05), cow = curve([[-.2, 1.19], [0, 1.20], [.2, 1.19], [.35, 1.11], [.6, .88]], .05); c.blackout(p => Math.max(vis(p[1]) - p[2], p[2] - cow(p[0]) - .03, above(p, .01)));
        const ws = poly([[-.1, 1.19], [.22, 1.13], [.50, .86], [.505, .60], [.43, .22], [.2, .13], [-.1, .11]], .05); c.glaze(p => Math.max(ws(p[0], p[2]), above(p, .02)));
        const sw = poly([[.56, .70], [.40, .86], [.18, .985], [-.10, .985], [-.32, .92], [-.42, .74], [-.36, .68]], .04); c.glaze(p => Math.max(sw(p[2], p[1]), above(p, .02), .30 - p[0]));
        // ---- face: full-width keel intake under the nose, lamp towers in the pontoons
        const fc = poly([[-.1, .165], [.50, .165], [.575, .215], [.545, .27], [-.1, .27]], .012); c.hole(p => Math.max(fc(p[0], p[1]), 1.6 - p[2]), 'noseC', { depth: .13, dir: [0, 0, -1], floor: MAT.mesh });
        const hl = poly([[.635, .30], [.80, .295], [.88, .36], [.885, .575], [.83, .655], [.735, .635], [.635, .47]], .025); c.hole(p => Math.max(hl(p[0], p[1]), 1.72 - p[2]), 'lamp', { depth: .09, dir: [0, 0, -1], floor: MAT.piano, wall: MAT.black, lens: {}, floorAo: .9 });
        c.led('front', [[.655, .32], [.79, .32], [.858, .372], [.862, .57], [.822, .632]], { inset: .02, dir: [0, 0, -1], w: .012, h: .02, n: 26 }); for (const [x, y] of [[.715, .40], [.755, .475], [.79, .55]]) { const q = proj('front', x, y); if (q) c.projector(V.add(q.p, [0, 0, -1], .05), .029, [0, 0, 1]); }
        // ---- pontoon-top louvres let the wheel wells breathe
        for (const [zc, n] of [[ZF, hi ? 5 : 3], [ZR, hi ? 5 : 3]]) { const lv = poly([[.67, zc + .15], [.83, zc + .13], [.83, zc - .15], [.67, zc - .17]], .02); c.hole(p => Math.max(lv(p[0], p[2]), .6 - p[1]), 'louv' + zc, { depth: .022, dir: [0, -1, 0], floor: MAT.void, floorAo: .4 }); for (let i = 0; i < n; i++) { const z = lerp(zc - .125, zc + .105, i / (n - 1)), a = proj('top', .675, z), b = proj('top', .825, z); c.blades(1, () => V.add(a.p, [0, -1, 0], .006), () => V.add(b.p, [0, -1, 0], .006), { up: [0, .85, .5], w: .042, h: .005 }); } }
        // ---- side pod mouth, facing the airflow
        const si = poly([[.10, .545], [-.26, .56], [-.23, .375], [.12, .365]], .04); c.hole(p => Math.max(si(p[2], p[1]), .45 - p[0]), 'pod', { depth: .13, dir: [-.6, 0, -.8], floor: MAT.mesh });
        // ---- tail
        // the slot drops into a deep pocket in the middle; the exhaust sits inside it with clear space all round, its rim level with the bodywork
        const rp = poly([[-.1, .372], [.075, .372], [.118, .405], [.150, .485], [.64, .485], [.86, .475], [.875, .665], [.81, .695], [.64, .615], [.50, .555], [-.1, .55]], .022); c.hole(p => Math.max(rp(p[0], p[1]), p[2] + 1.85), 'tail', { depth: .10, dir: [0, 0, 1], floor: MAT.mesh });
        for (const x of [.848, .795]) c.led('rear', [[x, .50], [x, .67]], { inset: .012, dir: [0, 0, 1], w: .021, h: .03, mat: MAT.tail, n: 8 }); c.led('rear', [[.745, .505], [.745, .61]], { inset: .03, dir: [0, 0, 1], w: .013, h: .02, mat: MAT.amber, n: 6 });
        c.pipe(.0, .463, -2.45, .072, .15, { mat: MAT.chrome, dir: [0, 0, -1], lip: .80 });
        // ---- spine fin
        parts.add(plate([[-.55, 1.03], [-1.0, 1.075], [-1.7, 1.10], [-2.24, 1.115], [-2.36, 1.09], [-2.33, .56], [-1.6, .70], [-1.0, .92]], -.010, .010, zy, .004), { ...MAT.piano, c: [.02, .02, .022] }); if (hi) for (const s of [1, -1]) parts.add(plate([[-1.35, 1.045], [-2.22, 1.075], [-2.24, 1.045], [-1.42, 1.015]], s * .0102, s * .0115, zy), { c: [.0, .5, .9], r: .3, cc: 1, e: [0, .35, .8], ch: 3 });
        // ---- wing: main plane + flap between endplates that stand on the pontoons, twin necks from above
        const X = .915, st = (z, y, ch, t, a) => [...Array(hi ? 9 : 3)].map((_, i, A) => { const u = i / (A.length - 1) * 2 - 1; return { p: [u * X, y - .015 * u * u, z], c: ch, t, a }; }); c.foil(st(-2.17, 1.065, .28, .062, .10), { c: [1, 1, 1] }, paint); c.foil(st(-2.425, 1.115, .10, .028, .42), MAT.carbonLip);
        parts.add(plate([[-2.08, 1.13], [-2.50, 1.17], [-2.535, 1.15], [-2.50, .90], [-2.455, .68], [-2.20, .70], [-2.22, .86], [-2.12, .98]], X - .004, X + .010, zy, .004), MAT.piano, { mirror: true }); c.led('', [[X + .003, .79, -2.482], [X + .003, .92, -2.507], [X + .003, 1.14, -2.538]], { raw: true, up: [0, 0, 1], w: .013, h: .012, mat: MAT.tail, n: 3 });
        parts.add(plate([[-1.98, .60], [-2.06, .95], [-2.09, 1.135], [-2.20, 1.155], [-2.27, 1.145], [-2.27, 1.115], [-2.17, 1.115], [-2.16, .95], [-2.18, .58]], .29, .306, zy, .003), MAT.piano, { mirror: true });
        // ---- carbon tub: flush band, splitter, wide floor board, dive planes, diffuser
        c.panel(p => p[1] - tub(p[2]), MAT.carbon);
        c.lip('front', .068, .088, { out: .05, x1: .915, zIn: 1.95, yAt: .18, taper: .5 });
        c.rail('side', [[1.06, .15], [.6, .15], [0, .15], [-.5, .15], [-1.0, .15]], (t, p) => { const o = lerp(.006, Math.max(.008, lerp(.955, .985, sstep(0, .2, t)) - p[0]), sstep(1, .86, t)); return [[-.03, .035], [Math.min(.02, o * .5), -.012], [o * .7, -.046], [o - .004, -.047], [o, -.055], [o - .004, -.066], [-.10, -.066]]; }, MAT.carbonLip, { n: 26, nl: 4 });
        c.under({ z0: 2.2, z1: -2.46, xs: [0, .4, .75, 1], xi: .56 });
        for (const x of hi ? [.0, .22, .46] : [.3]) { const top = []; for (let i = 0; i <= 6; i++) { const z = lerp(-1.66, -2.33, i / 6); top.push([z, (c.belly(x, z) ?? .3) + .008]); } parts.add(plate([...top, [-2.36, .235], [-2.32, .20], [-1.76, .102]], x - .006, x + .006, zy, .002), { ...MAT.black, c: [.05, .05, .053], r: .4 }, { mirror: x > 0, ao: .8 }); }
        parts.add(box([0, .338, -2.385], [.12, .036, .06], 0), MAT.piano); parts.add(box([0, .338, -2.416], [.095, .018, .01], 0), MAT.tail);
        // ---- race number on the nose and twin stripes
        const disc = (view, a, b, r, k, lift) => { const n = hi ? 28 : 10, R = hi ? 4 : 2, p = [], nn = [], t = [], at = (u, v) => { const s = proj(view, u, v); p.push(V.add(s.p, s.n, lift)); nn.push(s.n); }; at(a, b); for (let j = 1; j <= R; j++) for (let i = 0; i < n; i++) { const h = i / n * 6.2832; at(a + Math.cos(h) * r * j / R, b + Math.sin(h) * r * j / R); } for (let j = 0; j < R; j++) for (let i = 0; i < n; i++) { const k0 = (i + 1) % n, A = 1 + (j - 1) * n, B = 1 + j * n; if (!j) t.push([0, B + i, B + k0]); else t.push([A + i, B + i, B + k0], [A + i, B + k0, A + k0]); } for (const q of t) if (V.dot(V.cross(V.sub(p[q[1]], p[q[0]]), V.sub(p[q[2]], p[q[0]])), nn[q[0]]) < 0) q.reverse(); parts.add({ p, n: nn, t }, k); };
        if (!c.police) disc('top', 0, 1.62, .165, { c: [.012, .012, .014], r: .25, cc: 1 }, .004); if (!c.police) disc('top', 0, 1.62, .147, { c: [.8, .8, .8], r: .3, cc: 1 }, .006); if (!c.police) c.seam('top', [[-.06, 1.555], [.066, 1.555], [-.02, 1.71]], { w: .03, h: .009, mat: { ...MAT.piano, r: .4 }, ao: 1, smooth: false, mirror: false, n: 25 });
        // ---- shut lines
        c.seam('side', [[.60, .60], [.58, .42], [.50, .20]]); c.seam('side', [[-.34, .68], [-.38, .45], [-.32, .20]]); c.seam('top', [[0, 2.22], [.40, 2.18]]); c.seam('top', [[.93, -.88], [.62, -.88], [.47, -.86]]); c.seam('side', [[-1.96, .80], [-1.98, .6], [-1.92, .36]]);
        c.mirrorPod({ at: [.80, .845, .84], s: [.17, .075, .15], stalk: [[.77, .69, 1.0], [.785, .76, .95], [.80, .82, .93]] });
        c.finishGlass(); c.cabinLiner(.66); c.interior({ y: .22, z: -.10, x: .23, dash: [.78, .70], w: .40, scale: .95 });
      }
    };
  }
};
