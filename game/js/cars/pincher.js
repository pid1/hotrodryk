// PINCHER - monster truck that is a crab: wide flat shell with a bubble cab, two big claws held up high, eyes on stalks, three legs a side,
// spikes round the rim. Open rear deck with the engine. Running gear: monster.js. Notes: docs/car_research/monster_truck.md
import { curve, smax, bump, sstep, poly, V, lerp, spline, clamp, loft } from './geo.js';
import { outw } from './build.js'; import { MAT } from './materials.js';
import { monsterKit, monsterWheel, monsterAxles, zoomExhausts, vault, archF, bone, ZF, ZR, RT, SILL } from './monster.js';
const teal = { c: [.0, .42, .48], r: .32, m: .1, cc: 1 }, DARK = { c: [.40, .40, .40] }, ZE = { x: .97, y: 2.40, z: -1.93 }, EYE = [.36, 2.70, 1.66];
export default {
  id: 'pincher', cls: 'monster', name: 'Pincher', tagline: 'Snap, snap, zoom', defaultColor: '#d90f1e', stats: { speed: 4, accel: 3, handling: 3 },
  dims: { length: 5.1, width: 2.76, height: 2.78, wheelbase: ZF - ZR, wheelRadius: RT },
  axles: monsterAxles, wheel: monsterWheel(teal),
  exhausts: zoomExhausts(ZE), headlights: [[EYE[0], EYE[1], EYE[2] + .1], [-EYE[0], EYE[1], EYE[2] + .1]],
  make() {
    const Wb = curve([[-2.3, .50], [-2.1, .70], [-1.6, .84], [-.8, .89], [0, .90], [.8, .89], [1.5, .82], [2.0, .66], [2.3, .44], [2.45, .25]]);
    const Hc = curve([[-.62, 1.95], [-.48, 2.34], [-.2, 2.56], [.25, 2.63], [.7, 2.57], [1.0, 2.38], [1.22, 2.1], [1.34, 1.9]], .06);
    const yb = z => Math.max(vault(z), SILL + .05);
    const body = (x, y, z) => { x = Math.abs(x); const w = Wb(z), yc = 1.80, hy = y > yc ? .27 + .03 * sstep(1.2, .4, Math.abs(z + .3)) : .40, g = (Math.abs(x / w) ** 2.6 + Math.abs((y - yc) / hy) ** 2.6) ** (1 / 2.6) - 1; let f = g * .30; f = smax(f, -archF(y, z), .05); f = smax(f, (z - 2.40) * .9, .12); return smax(f, (-2.20 - z) * .95, .08); };
    const cabin = (x, y, z) => { x = Math.abs(x); return smax(smax((y - Hc(z) + .55 * x * x) * .9, x - (.64 - .30 * Math.max(0, y - 2.1) - .10 * Math.abs(z - .3)), .14), 1.9 - y, .05); };
    return {
      res: { nz: 54, ns: 9, nt: 15, maxDeg: 20, minLen: .02 }, body, cabin, kc: () => .05, outer: [1.3, 1.15, 3.05, -2.5, 2.7], inner: [.40, 1.84, 1.92, -1.7, 1.8],
      decorate(c) {
        const { S, F, proj, hi, low, parts, paint } = c, K = monsterKit(c, { frame: teal, accent: teal }), { T, lat, box, cone, M } = K, above = (p, e = .012) => e - body(p[0], p[1], p[2]), WHITE = { c: [1, 1, 1] };
        const tubeP = (pts, r0, r1, n = low ? 6 : 10, flat = 1) => { const cl = spline(pts, low ? 5 : 10), rings = cl.map((p, i) => { const t = i / (cl.length - 1), r = lerp(r0, r1, t), a = cl[Math.max(0, i - 1)], b = cl[Math.min(cl.length - 1, i + 1)], d = V.norm(V.sub(b, a)), u = V.norm(V.cross(d, [0, 0, 1])), w = V.cross(u, d); return [...Array(n)].map((_, j) => { const g = j / n * 6.2832; return V.add(V.add(p, w, Math.cos(g) * r), u, Math.sin(g) * r * flat); }); }); paint.add(outw(loft(rings, { deg: 60 })), WHITE, { mirror: true, ao: .95 }); };
        S.cut(p => p[1] - yb(p[2]) - .02, 'belly'); parts.add(S.region('belly'), MAT.matte, { mirror: true, ao: .5 }); K.belly(z => yb(z) - .03, -2.1, 2.3, z => Math.min(.6, Wb(z) - .12), low ? 12 : 40);
        // ---- bubble cab: one wrap of glass, a hoop behind it
        const gl = p => Math.max(2.12 - p[1], (S.normal(p)[1] - .80) * .3, -p[2] - .34, above(p, .014));
        c.glaze(gl, { frit: .025 }); if (hi) { c.seam('top', [[.0, .34], [.3, .33], [.5, .25], [.62, .1]], { mat: MAT.piano, w: .05, h: .004 }); }
        // ---- smile under the rim, eyes on stalks
        const sm = p => { const m = .12 * (p[0] / .5) ** 2; return Math.max(Math.abs(p[1] - (1.68 + m)) - .055 * (1 - (p[0] / .60) ** 2), 1.9 - p[2]); }; c.hole(sm, 'mouth', { depth: .05, dir: [0, 0, -1], floor: MAT.void, wall: MAT.black, bead: false });
        { tubeP([[.30, 2.02, 1.42], [.33, 2.30, 1.52], [EYE[0], EYE[1] - .12, EYE[2] - .02]], .06, .045); K.eye(EYE, [.25, .05, 1], .16, [.05, .75, 1]); }
        // ---- claws held up: arm, elbow, fat hand with a fixed finger and a thumb
        { const sh = [.76, 1.90, 1.72], el = [1.10, 2.02, 2.08], wr = [1.04, 2.34, 2.26]; tubeP([sh, V.mix(sh, el, .5).map((v, i) => v + [.03, .05, 0][i]), el], .10, .085); tubeP([el, V.mix(el, wr, .5), wr], .085, .10); lat(el, [1, 0, 0], [[-.10, 0], [-.085, .07], [0, .11], [.085, .07], [.10, 0]], WHITE, { col: paint, n: 12 });
          const d = V.norm([-.22, .78, .58]); cone(V.add(wr, d, -.12), d, .21, .78, WHITE, { col: paint, n: 12, ln: 7, pow: .42, flat: .62, bend: [-.02, -.02, .10] }); cone(V.add(wr, [0, -.02, .10]), V.norm([-.22, .36, .92]), .12, .50, WHITE, { col: paint, n: 10, ln: 6, pow: .5, flat: .7, bend: [0, .13, -.04] });
          if (hi) for (let i = 0; i < 4; i++) cone(V.add(V.add(wr, d, .12 + i * .12), [-.02, -.07, .09], 1 - i * .16), [0, -.5, 1], .035, .06, bone, { n: 5 }); }
        // ---- legs: three a side between the tyres, knee up, point down
        for (const [z, k] of low ? [[0, 1]] : [[-.44, .9], [0, 1], [.44, .9]]) { const q = proj('side', z, 1.84); if (!q) continue; const a = V.add(q.p, [-.04, 0, 0]); tubeP([a, [1.10, 2.00 + .06 * k, z * 1.3], [1.26, 1.86, z * 1.5], [1.30, 1.40, z * 1.62]], .10, .035, low ? 5 : 8); if (hi) lat([1.12, 2.0 + .06 * k, z * 1.3], [0, 0, 1], [[-.06, 0], [-.05, .06], [0, .085], [.05, .06], [.06, 0]], WHITE, { col: paint, n: 10 }); }
        // ---- spikes round the rim, bumps on the shell
        for (let i = 0; i < (low ? 5 : 9); i++) { const t = i / (low ? 4 : 8), x = lerp(.10, .84, t), q = proj('front', x, 1.84) ?? proj('side', lerp(2.3, 1.5, t), 1.84); if (q) cone(V.add(q.p, q.n, -.02), V.add(q.n, [0, .25, 0]), .05, .13, DARK, { col: paint, n: 6, pow: .6 }); }
        for (let i = 0; i < (low ? 3 : 5); i++) { const x = lerp(.12, .62, i / (low ? 2 : 4)), q = proj('rear', x, 1.86); if (q) cone(V.add(q.p, q.n, -.02), V.add(q.n, [0, .35, 0]), .055, .15, DARK, { col: paint, n: 6, pow: .6 }); }
        if (hi) for (const [x, z, r] of [[.30, 1.75, .07], [.62, 1.45, .06], [.50, 2.0, .05], [.76, .85, .06], [.78, .1, .07], [.74, -.55, .06], [.12, 2.05, .05], [.78, -1.2, .05], [.70, -1.9, .05]]) { const q = proj('top', x, z); if (q && !c.voids.some(f => f(q.p) < .04)) lat(V.add(q.p, q.n, -.01), q.n, [[0, r], [r * .25, r * .8], [r * .42, r * .4], [r * .46, 0]], DARK, { col: paint, n: 9, deg: 70 }); }

        // ---- open rear deck with the engine standing in it
        const bed = poly([[-.1, -.74], [.56, -.74], [.68, -1.0], [.68, -1.7], [.52, -2.04], [-.1, -2.04]], .08); c.hole(p => Math.max(bed(p[0], p[2]), 1.9 - p[1]), 'bed', { depth: .30, dir: [0, -1, 0], floor: null, wall: MAT.clad, bead: MAT.clad, beadW: .016 }); parts.add(box([0, 1.74, -1.40], [1.36, .02, 1.26], .004), MAT.clad, { ao: .55 });
        K.chassis(); K.engine({ e: ZE, rail: 2.06 }); K.mounts([.5, -.5]);
        { const z = -.66; T(spline([[-.60, 2.0, z], [-.58, 2.36, z], [-.46, 2.60, z], [0, 2.68, z], [.46, 2.60, z], [.58, 2.36, z], [.60, 2.0, z]], low ? 7 : 20), .034, teal, { mirror: false }); T([[.52, 2.52, z], [.60, 2.04, -1.9]], .026, teal); }
        for (const y of [1.80]) for (const x of [.50, .66]) { const q = proj('rear', x, y); if (!q) continue; if (hi) lat(V.add(q.p, [0, 0, .01]), [0, 0, -1], [[.0, .062], [.028, .058], [.03, .048], [.012, .044]], MAT.chrome); lat(V.add(q.p, [0, 0, .01]), [0, 0, -1], low ? [[.0, .052], [.026, 0]] : [[.012, .046], [.026, .026], [.030, 0]], MAT.tail, { f: [1, 0, 0] }); }
        c.finishGlass({ c: [.012, .015, .018], a: .5 }); c.cabinLiner(2.0); K.cockpit({ y: 1.74, z: .16, w: 1.0, len: 1.1 });
      }
    };
  }
};
