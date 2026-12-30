// RUMBLESAUR - monster truck that is a dinosaur: pickup shell perched over giant tyres, the bonnet is the head (brow, eyes, jaw full of teeth),
// plates down the spine, scutes on the flanks, claws over the wheels and a tail out the back. Running gear: monster.js. Notes: docs/car_research/monster_truck.md
import { curve, smax, bump, sstep, poly, V, lerp, spline, clamp, loft, plate, creased } from './geo.js';
import { outw } from './build.js'; import { MAT } from './materials.js';
import { monsterKit, monsterWheel, monsterAxles, zoomExhausts, vault, archF, bone, ZF, ZR, RT, SILL } from './monster.js';
const amber = { c: [.95, .36, .01], r: .34, m: .1, cc: 1 }, DARK = { c: [.36, .36, .36] }, gum = { c: [.42, .05, .06], r: .5 }, tongue = { c: [.62, .12, .14], r: .45, cc: .5 };
const EYE = [.70, 2.20, 1.46], ZE = { x: .95, y: 2.46, z: -1.93 };
export default {
  id: 'rumblesaur', cls: 'monster', name: 'Rumblesaur', tagline: 'Giant wheels, giant fun', defaultColor: '#5fd00a', stats: { speed: 3, accel: 4, handling: 3 },
  dims: { length: 5.25, width: 2.76, height: 2.86, wheelbase: ZF - ZR, wheelRadius: RT },
  axles: monsterAxles, wheel: monsterWheel(amber),
  exhausts: zoomExhausts(ZE), headlights: [[EYE[0] + .1, EYE[1], EYE[2] + .1], [-EYE[0] - .1, EYE[1], EYE[2] + .1]],
  make() {
    const Wb = curve([[-2.2, .70], [-2.0, .76], [-1.2, .78], [-.5, .80], [.3, .82], [.9, .81], [1.4, .79], [1.85, .71], [2.2, .60], [2.5, .47]]);
    const Hb = curve([[-2.2, 2.10], [-.75, 2.12], [-.5, 2.26], [.6, 2.30], [.9, 2.32], [1.3, 2.34], [1.75, 2.24], [2.1, 2.15], [2.3, 2.12], [2.5, 2.02]]);
    const Hc = curve([[-.66, 2.3], [-.56, 2.60], [-.44, 2.78], [-.1, 2.84], [.3, 2.83], [.55, 2.76], [.85, 2.54], [1.1, 2.32], [1.3, 2.15]], .07), Wc = curve([[-.7, .73], [-.2, .75], [.4, .74], [.9, .69], [1.3, .62]]);
    const yb = z => Math.max(vault(z), SILL + .16 * sstep(2.0, 2.5, z)), ym = z => 1.80 + .24 * sstep(2.3, 1.3, z), gh = z => .012 + .085 * sstep(1.2, 1.8, z);
    const body = (x, y, z) => {
      x = Math.abs(x); const top = Hb(z) + .13 * bump(x - .58, .17) * bump(z - 1.36, .30) + .05 * bump(x - .17, .09) * bump(z - 2.28, .12) - .22 * x * x;
      const w = Wb(z) - .16 * Math.max(0, y - 2.12) - .22 * Math.max(0, 1.80 - y) ** 1.4 * sstep(1.3, 2.0, z) - .08 * Math.max(0, 1.8 - y) + .022 * bump(y - 2.10, .07) * sstep(1.0, .6, z);
      let f = smax((y - top) * .95, x - w, .11); f = smax(f, SILL + .16 * sstep(2.0, 2.5, z) - y, .06); f = smax(f, -archF(y, z), .05); f = smax(f, (z - (2.50 - .55 * x * x - .22 * Math.max(0, 1.78 - y) - .5 * Math.max(0, y - 2.1) ** 2)) * .9, .10); return smax(f, (-2.18 + .10 * Math.max(0, 1.8 - y) - z) * .95, .06);
    };
    const cabin = (x, y, z) => { x = Math.abs(x); return smax(smax(smax((y - Hc(z) + .07 * x * x) * .9, x - (Wc(z) - .26 * (y - 2.32)), .09), 2.1 - y, .05), -.66 - z, .05); };
    return {
      res: { nz: 60, ns: 9, nt: 16, maxDeg: 20, minLen: .02 }, body, cabin, kc: () => .045, outer: [1.25, 1.15, 3.15, -2.5, 2.8], inner: [.40, 2.0, 2.2, -1.75, 1.85],
      decorate(c) {
        const { S, F, proj, hi, low, parts, paint } = c, K = monsterKit(c, { frame: amber, accent: amber }), { T, lat, box, cone, M } = K, above = (p, e = .012) => e - body(p[0], p[1], p[2]);
        const topAt = (x, z) => { let lo = 1.9, hh = 3.1; for (let i = 0; i < 22; i++) { const m = (lo + hh) / 2; F(x, m, z) < 0 ? lo = m : hh = m; } return hh; };
        S.cut(p => p[1] - yb(p[2]) - .03, 'belly'); parts.add(S.region('belly'), MAT.matte, { mirror: true, ao: .5 }); K.belly(z => yb(z) + .004, -2.12, 2.40, z => Math.min(.55, Wb(z) - .1), low ? 12 : 40);

        // ---- glass
        const ws = poly([[-.1, 1.12], [.40, 1.09], [.63, .96], [.61, .64], [.54, .52], [.3, .485], [-.1, .48]], .04); c.glaze(p => Math.max(ws(p[0], p[2]), above(p)), { frit: .02 });
        const sw = poly([[.66, 2.39], [.42, 2.725], [-.34, 2.725], [-.46, 2.63], [-.48, 2.39]], .05); c.glaze(p => Math.max(sw(p[2], p[1]), above(p, .014), .40 - p[0]));
        const rw = poly([[-.1, 2.70], [.44, 2.69], [.56, 2.63], [.58, 2.44], [-.1, 2.44]], .04); c.glaze(p => Math.max(rw(p[0], p[1]), p[2] + .3), { frit: .025 });

        // ---- jaws: a smile cut right round the snout, tongue-red inside, teeth top and bottom
        c.hole(p => Math.max(Math.abs(p[1] - ym(p[2])) - gh(p[2]), 1.2 - p[2]), 'mouth', { depth: .10, floor: tongue, floorAo: .8, wall: gum, bead: false });
        const tooth = (q, up, r, l) => { if (!q) return; const n = V.norm([q.n[0], 0, q.n[2]]); cone(V.add(V.add(q.p, n, -.03), [0, up, 0], -.02), [n[0] * .12, up, n[2] * .12], r, l, bone, { flat: .7, pow: .55, n: 7 }); };
        for (let i = 0; i < (low ? 3 : 5); i++) { const z = lerp(1.56, 2.26, i / (low ? 2 : 4)), k = lerp(.7, 1, i / (low ? 2 : 4)); tooth(proj('side', z, ym(z) + gh(z) - .004), -1, .075 * k, .135 * k); if (hi) tooth(proj('side', z + .088, ym(z) - gh(z) + .004), 1, .06 * k, .09 * k); }
        for (const [x, k] of low ? [[.2, 1]] : [[.10, 1], [.30, 1.05]]) { tooth(proj('front', x, ym(2.5) + gh(2.5) - .004), -1, .078 * k, .14 * k); if (hi) tooth(proj('front', x + .10, ym(2.5) - gh(2.5) + .004), 1, .06, .09); }
        // nostrils
        const nos = poly([[.10, 2.22], [.20, 2.19], [.235, 2.29], [.15, 2.34]], .028); c.hole(p => Math.max(nos(p[0], p[2]), 2.0 - p[1]), 'nostril', { depth: .05, dir: [0, -.8, -.5], floor: MAT.void, wall: MAT.black, bead: false });
        // eyes under the brow: glowing iris, dark pupil, looking forward and out
        K.eye(V.add(EYE, [-.07, 0, -.05]), [.80, .05, .60], .16, [1, .62, .05], { squash: .8, from: -.3 });

        // ---- pickup bed with the engine standing in it
        const bed = poly([[-.1, -.80], [.63, -.80], [.63, -2.06], [-.1, -2.06]], .06); c.hole(p => Math.max(bed(p[0], p[2]), 1.98 - p[1]), 'bed', { depth: .34, dir: [0, -1, 0], floor: null, wall: MAT.clad, bead: MAT.clad, beadW: .016 }); parts.add(box([0, 1.76, -1.43], [1.26, .02, 1.28], .004), MAT.clad, { ao: .55 });
        K.chassis(); K.engine({ e: ZE, rail: 2.12 }); K.mounts(low ? [.5, -.5] : [.5, -.5]);
        // hoop behind the cab, braced to the tail
        { const z = -.74; T(spline([[-.66, 2.10, z], [-.65, 2.5, z], [-.57, 2.80, z], [-.44, 2.88, z], [0, 2.895, z], [.44, 2.88, z], [.57, 2.80, z], [.65, 2.5, z], [.66, 2.10, z]], low ? 9 : 24), .036, amber, { mirror: false }); T([[.60, 2.76, z], [.66, 2.12, -2.0]], .028, amber); if (hi) T([[-.64, 2.2, z], [.57, 2.80, z]], .022, amber, { mirror: false }); }

        // ---- spine plates: small on the snout, big over the roof, tone-on-tone
        const fin = (z, y, k, tilt = 0) => { const H = .30 * k, L = .17 * k; paint.add(plate(low ? [[L, 0], [-L * .2, H], [-L * 1.05, 0]] : [[L, 0], [L * .62, H * .55], [L * .02, H * .96], [-L * .22, H], [-L * .42, H * .93], [-L * .78, H * .5], [-L * 1.05, 0]], -.036, .036, (a, b, w) => [w * (1 - .6 * b / H), y + b * Math.cos(tilt) + a * Math.sin(tilt), z + a * Math.cos(tilt) - b * Math.sin(tilt)], low ? 0 : .012), DARK, { ao: .95 }); };
        for (const [z, k] of [[1.98, .34], [1.70, .46], [1.40, .58], [.42, .78], [.14, .95], [-.16, 1], [-.44, .86]]) if (!c.police || z > 1.7 || z < -.4) fin(z, topAt(0, z) - .02, k);
        // ---- tail: thick at the tailgate, curling up, with three more plates
        { const cl = spline([[0, 1.80, -2.0], [0, 1.79, -2.32], [0, 1.88, -2.60], [0, 2.08, -2.80], [0, 2.34, -2.88]], low ? 6 : 12), n = low ? 6 : 12, rings = cl.map((p, i) => { const t = i / (cl.length - 1), r = lerp(.31, .04, t ** .8), a = cl[Math.max(0, i - 1)], b = cl[Math.min(cl.length - 1, i + 1)], d = V.norm(V.sub(b, a)), u = [0, -d[2], d[1]]; return [...Array(n)].map((_, j) => { const g = j / n * 6.2832; return V.add(V.add(p, [1, 0, 0], Math.cos(g) * r * .9), u, Math.sin(g) * r); }); });
          paint.add(outw(loft(rings, { deg: 60 })), { c: [1, 1, 1] }, { ao: p => clamp(.55 + (p[1] - 1.6) * 1.2, .5, 1) }); for (const [t, k] of [[.22, .62], [.48, .5], [.72, .36]]) { const i = Math.round(t * (cl.length - 1)), p = cl[i], d = V.norm(V.sub(cl[i + 1], cl[i - 1])); fin(p[2], p[1] + lerp(.31, .04, t ** .8) * .9, k, Math.atan2(d[1], -d[2])); } }
        // ---- scutes: rows of raised diamond scales along the flanks and down the snout
        const scute = (q, a, b, h) => { if (!q || c.voids.some(f => f(q.p) < .05)) return; const n = q.n, t1 = V.norm(V.cross(n, [1, 0, 0].map((v, i) => Math.abs(n[0]) > .7 ? [0, 1, 0][i] : v))), t2 = V.cross(n, t1), P = [V.add(q.p, t1, a), V.add(q.p, t2, b), V.add(q.p, t1, -a), V.add(q.p, t2, -b), V.add(q.p, n, h)].map((p, i) => i < 4 ? V.add(p, n, -.004) : p); paint.add(outw(creased(P, [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]], 20)), DARK, { mirror: true, ao: .95 }); };
        if (hi) { for (let r = 0; r < 3; r++) for (let z = -2.0 + (r % 2) * .09; z < 1.12; z += .18) if (!c.police || z < -.72) scute(proj('side', z, (z < -.7 ? 1.98 : 2.14) - r * .125), .055, .08, .024); for (let r = 0; r < 2; r++) for (let z = 1.0 + r * .1; z < 2.1; z += .2) if (!c.police || z > 1.7) scute(proj('top', .26 + r * .2 - (z - 1) * .06, z), .06, .08, .022); }
        else for (let z = -1.9; z < 1.1; z += .5) if (!c.police || z < -.72) scute(proj('side', z, 1.95), .07, .11, .022);
        // ---- little arms tucked against the flanks, two claws each
        { const q = proj('side', c.police ? .92 : .78, 1.98); if (q) { const a = V.add(q.p, [-.03, 0, 0]), b = V.add(a, [.17, -.16, .13]), w = V.add(b, [.03, .04, .27]); T([a, b], .07, { c: [1, 1, 1] }, { col: paint, n: low ? 5 : 9 }); T([b, w], .055, { c: [1, 1, 1] }, { col: paint, n: low ? 5 : 9 }); lat(b, [1, 0, 0], [[-.07, 0], [-.06, .05], [0, .074], [.06, .05], [.07, 0]], { c: [1, 1, 1] }, { col: paint, n: 10, f: k => [k[0], k[1], k[2]] });
            for (const e of low ? [0] : [-1, 1]) cone(V.add(w, [e * .035, 0, -.02]), [e * .25, -.15, 1], .042, .17, bone, { bend: [0, -.07, 0], n: 6, pow: .6 }); } }
        // ---- tail lamps, handles, mirrors, panel gaps
        for (const y of [1.98, 1.84]) { const q = proj('rear', .52, y); if (!q) continue; if (hi) lat(V.add(q.p, [0, 0, .01]), [0, 0, -1], [[.0, .07], [.028, .066], [.03, .054], [.012, .05]], MAT.chrome); lat(V.add(q.p, [0, 0, .01]), [0, 0, -1], low ? [[.0, .06], [.026, 0]] : [[.012, .052], [.026, .03], [.030, 0]], MAT.tail, { f: [1, 0, 0] }); }
        c.seam('side', [[.70, 2.32], [.72, 2.0], [.60, 1.80]]); c.seam('side', [[-.62, 2.3], [-.62, 2.0], [-.50, 1.80]]);
        { const q = proj('side', -.44, 2.2); if (q) parts.add(box(V.add(q.p, [.012, 0, 0]), [.03, .035, .17], .012), MAT.chrome, M); }
        c.finishGlass({ c: [.012, .015, .018], a: .55 }); c.cabinLiner(2.34); K.cockpit({ y: 2.0, z: -.08, w: 1.16, len: 1.3 });
      }
    };
  }
};
