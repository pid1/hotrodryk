// TUSKER - monster truck that is a woolly mammoth: tall flat-fronted van cab with a domed forehead, two long curved tusks, a curled trunk,
// big ears, a shaggy fringe and a little tail. Open rear deck with the engine. Running gear: monster.js. Notes: docs/car_research/monster_truck.md
import { curve, smax, bump, sstep, poly, V, lerp, spline, clamp, loft, plate } from './geo.js';
import { outw } from './build.js'; import { MAT } from './materials.js';
import { monsterKit, monsterWheel, monsterAxles, zoomExhausts, vault, archF, bone, ZF, ZR, RT, SILL } from './monster.js';
const red = { c: [.80, .05, .03], r: .32, m: .1, cc: 1 }, DARK = { c: [.38, .38, .38] }, ivory = { c: [.93, .88, .72], r: .28, cc: 1 }, ZE = { x: .95, y: 2.44, z: -1.93 }, EYE = [.50, 2.13];
export default {
  id: 'tusker', cls: 'monster', name: 'Tusker', tagline: 'Big tusks, big stomp', defaultColor: '#1f8bff', stats: { speed: 3, accel: 3, handling: 4 },
  dims: { length: 5.3, width: 2.76, height: 2.92, wheelbase: ZF - ZR, wheelRadius: RT },
  axles: monsterAxles, wheel: monsterWheel(red),
  exhausts: zoomExhausts(ZE), headlights: [[EYE[0], EYE[1], 2.34], [-EYE[0], EYE[1], 2.34]],
  make() {
    const Hb = curve([[-2.2, 2.08], [-.8, 2.10], [-.6, 2.2], [2.4, 2.2]]), Hc = curve([[-.72, 2.2], [-.62, 2.62], [-.48, 2.82], [-.2, 2.87], [1.3, 2.88], [1.75, 2.93], [2.0, 2.90], [2.18, 2.76], [2.30, 2.5], [2.36, 2.2]], .06);
    const yb = z => Math.max(vault(z), SILL);
    const body = (x, y, z) => { x = Math.abs(x); const w = .82 - .05 * sstep(-1.9, -2.2, z) - .06 * sstep(2.0, 2.35, z) - .10 * Math.max(0, 1.62 - y) + .02 * bump(y - 2.0, .08); let f = smax((y - Hb(z) + .10 * x * x) * .95, x - w, .10); f = smax(f, SILL - y, .06); f = smax(f, -archF(y, z), .05); f = smax(f, (z - (2.33 - .10 * x * x)) * .95, .09); return smax(f, (-2.18 - z) * .95, .06); };
    const cabin = (x, y, z) => { x = Math.abs(x); const w = .80 - .05 * sstep(1.9, 2.3, z) - .22 * Math.max(0, y - 2.25) + .03 * bump(z - 1.85, .4) * sstep(2.3, 2.7, y); return smax(smax(smax(smax((y - Hc(z) + .16 * x * x) * .93, x - w, .13), 2.1 - y, .05), -.72 - z, .06), (z - (2.34 - .12 * x * x - .13 * Math.max(0, y - 2.2))) * .95, .10); };
    return {
      res: { nz: 54, ns: 10, nt: 15, maxDeg: 20, minLen: .02 }, body, cabin, kc: () => .03, outer: [1.3, 1.15, 3.3, -2.5, 2.7], inner: [.40, 2.0, 2.2, -1.75, 1.85],
      decorate(c) {
        const { S, F, proj, hi, low, parts, paint } = c, K = monsterKit(c, { frame: red, accent: red }), { T, lat, box, cone, M } = K, above = (p, e = .012) => e - body(p[0], p[1], p[2]), WHITE = { c: [1, 1, 1] };
        S.cut(p => p[1] - yb(p[2]) - .03, 'belly'); parts.add(S.region('belly'), MAT.matte, { mirror: true, ao: .5 }); K.belly(z => yb(z) + .004, -2.12, 2.26, .55, low ? 12 : 40);
        // ---- glass: tall screen across the flat face, long side windows, small rear window
        const ws = poly([[-.1, 2.72], [.50, 2.71], [.63, 2.63], [.66, 2.36], [-.1, 2.36]], .05); c.glaze(p => Math.max(ws(p[0], p[1]), 1.9 - p[2], above(p)), { frit: .022 });
        const sw = poly([[1.95, 2.40], [1.90, 2.68], [1.75, 2.73], [-.30, 2.73], [-.50, 2.62], [-.52, 2.40]], .05); c.glaze(p => Math.max(sw(p[2], p[1]), above(p, .014), .40 - p[0])); if (hi) c.seam('side', [[.72, 2.74], [.72, 2.38]], { mat: MAT.piano, w: .05 });
        const rw = poly([[-.1, 2.70], [.44, 2.69], [.56, 2.63], [.58, 2.42], [-.1, 2.42]], .04); c.glaze(p => Math.max(rw(p[0], p[1]), p[2] + .3), { frit: .025 });
        // ---- face: round lamp eyes with heavy lids, mouth tucked under the trunk
        { const q = proj('front', EYE[0], EYE[1]); if (q) { const p = V.add(q.p, [0, 0, .005]); lat(p, [0, 0, 1], [[-.03, .125], [.02, .125], [.03, .112], [.012, .104]], MAT.chrome, { n: 20 }); c.projector(V.add(p, [0, 0, .012]), .095, [0, 0, 1], { bezel: MAT.piano }); paint.add(outw(loft([...Array(low ? 4 : 8)].map((_, i, a) => { const t = i / (a.length - 1) * Math.PI; return [[.0, .0], [.045, .03], [.06, .0], [.02, -.012]].map(([d, h]) => [p[0] - Math.cos(t) * .145, p[1] + .035 + Math.sin(t) * (.115 + h), p[2] - .02 + d * (0.4 + Math.sin(t))]); }), { deg: 60 })), WHITE, M); } }
        // ---- trunk: fat ringed hose out of the face, down past the bumper and curled up at the tip
        { const cl = spline([[0, 1.98, 2.18], [0, 1.96, 2.48], [0, 1.82, 2.70], [0, 1.60, 2.79], [0, 1.45, 2.90], [0, 1.50, 3.05], [0, 1.66, 3.06]], low ? 9 : 26), n = low ? 6 : 12, rings = cl.map((p, i) => { const t = i / (cl.length - 1), r = lerp(.215, .085, t ** .9) * (1 + (hi ? .045 * Math.cos(i * Math.PI) : 0)), a = cl[Math.max(0, i - 1)], b = cl[Math.min(cl.length - 1, i + 1)], d = V.norm(V.sub(b, a)), u = [0, -d[2], d[1]]; return [...Array(n)].map((_, j) => { const g = j / n * 6.2832; return V.add(V.add(p, [1, 0, 0], Math.cos(g) * r * 1.05), u, Math.sin(g) * r); }); });
          paint.add(outw(loft(rings, { deg: 70 })), WHITE, { ao: p => clamp(.6 + (p[1] - 1.4) * .9, .55, 1) }); const e = cl.at(-1), d = V.norm(V.sub(e, cl.at(-2))); lat(V.add(e, d, .002), d, [[0, .075], [-.02, .06], [-.02, 0]], MAT.void, { mirror: false, f: [1, 0, 0] }); }
        // ---- tusks: from the cheeks, sweeping out, forward and up
        for (const s of [1]) { const cl = spline([[.46, 1.80, 2.16], [.56, 1.66, 2.44], [.70, 1.66, 2.74], [.80, 1.86, 2.96], [.80, 2.14, 3.04]], low ? 6 : 14), n = low ? 6 : 12, rings = cl.map((p, i) => { const t = i / (cl.length - 1), r = lerp(.105, .012, t ** 1.3), a = cl[Math.max(0, i - 1)], b = cl[Math.min(cl.length - 1, i + 1)], d = V.norm(V.sub(b, a)), u = V.norm(V.cross(d, [1, 0, 0])), w = V.cross(u, d); return [...Array(n)].map((_, j) => { const g = j / n * 6.2832; return V.add(V.add(p, w, Math.cos(g) * r), u, Math.sin(g) * r); }); });
          parts.add(outw(loft(rings, { deg: 70 })), ivory, M); lat([.47, 1.79, 2.19], V.sub(cl[1], cl[0]), [[-.06, .13], [.05, .128], [.07, .11]], WHITE, { col: paint, n: 14 }); }
        // ---- ears: big scalloped flaps standing out from the cab sides
        { const pts = [[0, .0], [.10, .34], [.02, .62], [-.22, .80], [-.56, .78], [-.82, .56], [-.90, .22], [-.80, -.08], [-.60, -.02], [-.44, -.20], [-.22, -.12], [-.10, -.26]], rt = [.80, 2.04, 1.72]; paint.add(plate(low ? pts.filter((_, i) => i % 2 === 0) : spline(pts, 30, true), -.03, .03, (a, b, w) => { const o = .30 * (-a) + .10 * a * a; return [rt[0] + o + w * .9, rt[1] + b, rt[2] + a + w * .3]; }, low ? 0 : .012), p => p[0] > rt[0] + .03 + .30 * (rt[2] - p[2]) ? WHITE : WHITE, { mirror: true, ao: (p, n) => n[0] < 0 ? .6 : 1 }); }
        // ---- woolly fringe hanging from the sill, tuft on the forehead
        const fringe = (z0, z1, y) => { const n = Math.max(2, Math.round(Math.abs(z1 - z0) / (low ? .22 : .11))), o = []; for (let i = 0; i <= n; i++) { const z = lerp(z0, z1, i / n); o.push([z, 0]); if (i < n) o.push([z + (z1 - z0) / n * .5, -.10 - .035 * ((i * 7) % 3)]); } const q = proj('side', (z0 + z1) / 2, y + .06); if (q) paint.add(plate([...o, [z1, .07], [z0, .07]], q.p[0] - .012, q.p[0] + .014, (a, b, w) => [w, y + b, a]), DARK, { mirror: true, ao: .9 }); };
        fringe(-.42, .42, SILL + .03); fringe(-2.14, -1.96, SILL + .2); if (hi && !c.police) for (const [x, z, k] of [[0, 1.86, 1], [.13, 1.74, .8], [0, 1.62, .9], [.12, 1.96, .7]]) { let lo = 2.4, hh = 3.3; for (let i = 0; i < 20; i++) { const m = (lo + hh) / 2; F(x, m, z) < 0 ? lo = m : hh = m; } cone([x, hh - .03, z], [x * .8, 1, .25], .07 * k, .22 * k, DARK, { col: paint, bend: [0, -.02, .09 * k], mirror: x > 0, n: 6, pow: .6 }); }

        // ---- open rear deck with the engine standing in it
        const bed = poly([[-.1, -.86], [.65, -.86], [.65, -2.06], [-.1, -2.06]], .06); c.hole(p => Math.max(bed(p[0], p[2]), 1.96 - p[1]), 'bed', { depth: .32, dir: [0, -1, 0], floor: null, wall: MAT.clad, bead: MAT.clad, beadW: .016 }); parts.add(box([0, 1.76, -1.46], [1.30, .02, 1.22], .004), MAT.clad, { ao: .55 });
        K.chassis(); K.engine({ e: ZE, rail: 2.10 }); K.mounts([.5, -.5]);
        if (hi) { T([[.66, 2.12, -.80], [.66, 2.50, -.86], [.62, 2.12, -2.0]], .026, red); }
        // ---- rope tail with a tuft
        T(low ? [[0, 2.0, -2.16], [0, 1.72, -2.36]] : [[0, 2.0, -2.16], [0, 1.96, -2.26], [0, 1.82, -2.33], [0, 1.66, -2.35]], .032, WHITE, { col: paint, mirror: false, n: 6 }); cone([0, 1.70, -2.35], [0, -1, -.1], .075, .24, DARK, { col: paint, mirror: false, n: 6, pow: .5 });
        // ---- tail lamps, gaps, handle
        for (const y of [1.98, 1.84]) { const q = proj('rear', .56, y); if (!q) continue; if (hi) lat(V.add(q.p, [0, 0, .01]), [0, 0, -1], [[.0, .07], [.028, .066], [.03, .054], [.012, .05]], MAT.chrome); lat(V.add(q.p, [0, 0, .01]), [0, 0, -1], low ? [[.0, .06], [.026, 0]] : [[.012, .052], [.026, .03], [.030, 0]], MAT.tail, { f: [1, 0, 0] }); }
        c.seam('side', [[.66, 2.36], [.66, 2.0], [.52, 1.80]]); c.seam('side', [[1.66, 2.36], [1.66, 2.0], [1.66, 1.84]]);
        { const q = proj('side', .80, 2.24); if (q) parts.add(box(V.add(q.p, [.012, 0, 0]), [.03, .035, .17], .012), MAT.chrome, M); }
        c.finishGlass({ c: [.012, .015, .018], a: .55 }); c.cabinLiner(2.3); K.cockpit({ y: 2.0, z: .9, w: 1.2, len: 1.4 });
      }
    };
  }
};
