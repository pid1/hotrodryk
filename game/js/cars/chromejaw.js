// THUNDERJAW (shown as Chromejaw) - pro-street muscle coupe: endless bonnet with a blower and scoop standing through it, nose-down rake,
// giant rear tyres under wide hips, short deck, and a big chrome grin. Notes: docs/car_research/muscle_offroad.md
import { curve, smax, bump, sstep, poly, V, lerp, box, spline, clamp, lathe, face, xf, plate, flip } from './geo.js';
import { Skin } from './skin.js'; import { bodyF } from './build.js'; import { MAT } from './materials.js';
const ZF = 1.50, ZR = -1.36, RF = .345, RR = .455, AF = .392, AR = .505, WF = .255, WR = .50;
const satin = { c: [.035, .036, .04], r: .42, cc: .35 }, tooth = { c: [.84, .85, .87], r: .08, m: 1 }, polish = { c: [.74, .75, .78], r: .17, m: 1 }, bezel = { ...MAT.gun, c: [.16, .16, .17] };
/** plan path [[x,z]..] + outward section [[out,y]..] -> closed blade that hugs the body (no overhanging plank) */
const hug = (c, path, sec, mat, n = 26, o = {}) => {
  const P = spline(path, c.low ? Math.min(n, o.nl ?? 8) : n), rows = P.map((p, i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), s = o.flip ? -1 : 1, mid = !i && !o.free, nx = mid ? 0 : -(b[1] - a[1]) / l * s, nz = mid ? s : (b[0] - a[0]) / l * s;
    return sec.map(([u, y]) => [Math.max(0, p[0] + nx * u), y, p[1] + nz * u]);
  });
  c.parts.add(c.loftOut(rows, { deg: 32 }), mat, { mirror: true, ao: (p, m) => m[1] < -.5 ? .35 : .85 });
};
/** half plan outline of the body at height y: from the centreline round the corner to z = zEnd */
const plan = (c, view, y, xc, zEnd) => { const out = []; for (let i = 0; i <= 8; i++) { const q = c.proj(view, xc * i / 8, y); if (q) out.push([q.p[0], q.p[2]]); } const z0 = out.at(-1)[1]; for (let i = 1; i <= 5; i++) { const q = c.proj('side', lerp(z0, zEnd, i / 5), y); if (q) out.push([q.p[0], q.p[2]]); } return out; };
/** flat underbody panel between x0 and x1(z) */
const pan = (c, y, z0, z1, x0, x1, mat, n = 6) => c.parts.add(face(c.loftOut([...Array((c.low ? n >> 1 : n) + 1)].map((_, i) => { const z = lerp(z0, z1, i / (c.low ? n >> 1 : n)); return [[x0, y(z), z], [x1(z), y(z), z]]; }), { closed: false, caps: false }), [0, -1, 0]), mat, { mirror: true, ao: .3 });
/** cheap dark cabin lining for the low quality mesh (the shared one costs ~1.8k triangles) */
const lowLiner = (c, yMin) => { const d = c.d, m = new Skin({ F: c.F, outer: d.outer, inner: d.inner, nz: 13, ns: 2, nt: 5, passes: 0 }).region('paint', (p, n) => V.add(p, n, -.025)); m.t = m.t.filter(q => q.every(v => m.p[v][1] > yMin && d.body(...m.p[v]) > .004) && !q.some(v => c.voids.some(f => f(V.add(m.p[v], m.n[v], .025)) < .01))); c.parts.add(flip(m), MAT.black, { mirror: true, ao: .5 }); };
/** low quality cabin: slab seats, dash and a helmeted driver behind the tint */
const lowCabin = (c, { y, z, x, dash, w }) => { const q = (p, s, m) => c.parts.add(plate([[-s[0] / 2, -s[1] / 2], [s[0] / 2, -s[1] / 2], [s[0] / 2, s[1] / 2], [-s[0] / 2, s[1] / 2]], -s[2] / 2, s[2] / 2, (a, b, k) => [p[0] + a, p[1] + b, p[2] + k - b * .2]), m, { ao: .7 }); for (const s of [x, -x]) q([s, y + .32, z - .18], [.44, .72, .10], MAT.seat); q([0, dash[1] - .06, dash[0] - .16], [w * 2, .16, .34], MAT.black); q([0, y + .20, z - .42], [w * 2, .5, .02], MAT.void); q([-x, y + .30, z - .04], [.40, .42, .16], { c: [.45, .02, .02], r: .8 }); c.parts.add(face(xf(lathe([[-.15, 0], [-.09, .105], [.03, .13], [.12, .07], [.14, 0]], 7, { deg: 80 }), ([a, b, d]) => [-x + d, y + .66 + a * .95, z - .08 + b]), p => [p[0] + x, p[1] - y - .66, p[2] - z + .08]), { c: [.85, .85, .85], r: .3, cc: 1 }); };
export default {
  id: 'chromejaw', cls: 'street', name: 'Chromejaw', tagline: 'Big roar, big grin', defaultColor: '#1f8bff', stats: { speed: 4, accel: 5, handling: 3 },
  dims: { length: 4.74, width: 2.06, height: 1.285, wheelbase: ZF - ZR, wheelRadius: RF },
  axles: { f: { z: ZF, x: .872, R: RF, W: WF }, r: { z: ZR, x: .815, R: RR, W: WR } },
  wheel: {
    R: RR, W: WR, rim: .30, concave: .16, shoulder: .05, face: { ...MAT.gun, c: [.10, .10, .108], r: .34 }, accent: { ...MAT.alloy, c: [.72, .72, .74], r: .22 }, lip: { ...MAT.alloy, c: [.74, .74, .76], r: .16 }, nut: { ...MAT.chrome, r: .16 }, caliper: [.75, .01, .02],
    // five fat machined spokes that flare into the rim
    spokes: [{ n: 5, f: t => [lerp(.058, .293, t), 0, .074 + .07 * t * t, 0, .055] }],
    // red pinstripe on the sidewall
    extra(C, { h, rr }) { const r = u => lerp(rr, RR, u); C.add(face(lathe([[h * 1.001 + .0012, r(.40)], [h * 1.003 + .0016, r(.455)], [h * 1.001 + .0012, r(.51)]], this.low ? 14 : 40), [1, 0, 0]), { c: [.62, .02, .02], r: .6 }); },
  },
  exhausts: [[.62, .30, -2.37], [.44, .30, -2.37], [-.44, .30, -2.37], [-.62, .30, -2.37]], headlights: [[.75, .64, 2.2], [-.75, .64, 2.2]],
  make() {
    const w = curve([[-2.5, .93], [-2.1, 1.0], [-1.36, 1.075], [-.80, .985], [-.1, .915], [.7, .935], [1.5, .995], [2.0, .975], [2.45, .925]]),
      hc = curve([[-2.5, .965], [-2.2, .995], [-1.8, .99], [-1.2, .94], [0, .86], [.7, .895], [1.1, .905], [1.6, .875], [2.05, .825], [2.4, .765]]),
      hf = curve([[-2.5, .965], [-2.2, 1.005], [-1.8, 1.055], [-1.38, 1.085], [-.95, 1.02], [-.4, .885], [.2, .848], [.9, .878], [1.5, .912], [1.95, .872], [2.4, .772]]),
      xfc = curve([[-2.5, .76], [-1.36, .82], [0, .81], [1.5, .80], [2.4, .74]]), yc = curve([[-2.5, .76], [-1.36, .775], [-.3, .71], [.5, .695], [1.5, .72], [2.4, .64]]),
      Hc = curve([[-2.25, .80], [-1.95, .945], [-1.6, 1.065], [-1.15, 1.195], [-.7, 1.272], [-.32, 1.283], [.02, 1.215], [.38, 1.055], [.72, .88], [1.0, .74]]), Wc = curve([[-2.3, .50], [-1.8, .62], [-1.2, .72], [-.65, .765], [0, .765], [.4, .74], [.85, .68], [1.15, .6]]);
    const body = bodyF({
      w, hc, hf, xf: xfc, x0: () => .44, yc, fall: 7, up: curve([[-2.5, .30], [-1.36, .42], [0, .34], [1.4, .36], [2.4, .22]]), lo: curve([[-2.5, .14], [-1.3, .05], [-.7, .09], [.7, .09], [1.4, .05], [2.4, .06]]), ks: curve([[-2.4, .07], [-1.3, .12], [0, .075], [1.4, .09], [2.4, .07]]),
      // door scallop with a crisper upper edge, tucked sill
      side: (z, y) => { const e = sstep(1.02, .72, z) * sstep(-.98, -.55, z), yy = lerp(.52, .59, clamp((.9 - z) / 1.7)); return -.022 * e * bump(y - yy, .22) + .012 * bump(y - .20, .06) * e; },
      top: (x, z) => { const u = x / (.33 - .05 * (z - 1.2)); return .036 * sstep(2.28, 1.75, z) * sstep(.55, .9, z) * (1 - sstep(.84, 1.10, u)) - .018 * bump(x - .55, .11) * sstep(2.15, 1.75, z) * sstep(.6, 1, z) + .022 * sstep(-2.10, -2.35, z) * (1 - sstep(.80, .97, x)); },
      yb: (z, x) => .140 + .085 * sstep(-1.8, -2.35, z),
      front: (x, y) => 2.31 - .30 * Math.pow(x / .95, 2.9) + .065 * sstep(.40, .70, y) + .035 * sstep(.36, .20, y),
      rear: (x, y) => -2.375 + .15 * Math.pow(x / .95, 3.6) + .040 * sstep(.92, .66, y) - .026 * sstep(.64, .50, y) + .03 * sstep(.42, .20, y), kf: .055, kr: .028,
    });
    const cabin = (x, y, z) => smax(smax(smax((y - Hc(z) + .10 * x * x) * .93, x - (Wc(z) - .52 * (y - .90)), .10), .62 - y, .04), -2.10 - z, .06);
    return {
      body, cabin, kc: z => .035 + .11 * sstep(-.80, -1.35, z) * sstep(-2.3, -1.9, z), res: { nz: 78, ns: 12, nt: 22, maxDeg: 16 }, outer: [1.2, .04, 1.65, -2.7, 2.7], inner: [.6, .26, .62, -1.75, 1.75],
      decorate(c) {
        const { S, proj, hi, low, parts } = c, above = (p, e = .012) => e - body(p[0], p[1], p[2]);
        c.arch(ZF, RF, AF, { yb: .135 }); c.arch(ZR, RR, AR, { yb: .135 });
        const pil = poly([[1.02, .8], [.65, .90], [.21, 1.12], [-.05, 1.19], [-.19, 1.19], [-.17, .8]], .02); c.blackout(p => Math.max(pil(p[2], p[1]), above(p, .008), .42 - p[0]));
        const ws = poly([[-.1, .90], [.4, .88], [.66, .72], [.66, .28], [.53, .02], [.25, -.07], [-.1, -.09]], .05); c.glaze(p => Math.max(ws(p[0], p[2]), above(p)));
        const sw = poly([[.45, .84], [.19, 1.06], [-.07, 1.16], [-.42, 1.205], [-.76, 1.18], [-1.02, 1.085], [-1.20, .985], [-1.02, .84]], .03); c.glaze(p => Math.max(sw(p[2], p[1]), above(p, .016), .40 - p[0]));
        const rw = poly([[-.1, -1.04], [.45, -1.08], [.55, -1.38], [.53, -1.78], [-.1, -1.84]], .06); c.glaze(p => Math.max(rw(p[0], p[2]), .5 - (p[1] - .62) * 2), { frit: .03 });
        // ---- the grin: smile-shaped mouth, bright rail, rounded pegs that mesh together
        const up = x => .545 + .055 * Math.pow(Math.abs(x) / .66, 2), lo = x => .232 + .20 * Math.pow(Math.abs(x) / .70, 3.2), mouth = [];
        for (let i = 0; i <= 14; i++) mouth.push([-.1 + .735 * i / 14, lo(-.1 + .735 * i / 14)]); mouth.push([.695, .50], [.675, .585], [.64, .60]); for (let i = 14; i >= 0; i--) mouth.push([-.1 + .70 * i / 14, up(-.1 + .70 * i / 14)]);
        const gr = poly(mouth, .012); c.hole(p => Math.max(gr(p[0], p[1]), 1.6 - p[2]), 'grille', { depth: .15, dir: [0, 0, -1], floor: MAT.mesh, floorAo: .55, bead: { ...MAT.alloy, c: [.5, .5, .52], r: .2 }, beadW: .012 });
        const peg = (x, y0, d, len, w) => {
          const q = proj('front', x, y0 + d * .03); if (!q) return; const z = q.p[2] - .042, m = low ? 5 : 16, st = low ? [0, .90] : [0, .3, .55, .74, .87, .95, 1], sl = clamp(-q.n[0] / q.n[2], -.6, 0), s = t => Math.sign(t) * Math.abs(t) ** .42;
          parts.add(c.loftOut(st.map(v => { const k = Math.max(.10, Math.pow(Math.max(0, 1 - v ** 6), .40) * (1 - .30 * v)); return [...Array(m)].map((_, i) => { const a = i / m * 6.2832, u = s(Math.cos(a)) * w * k; return [x + u, y0 + d * len * v, z + s(Math.sin(a)) * .021 * k + u * sl]; }); }), { deg: 60 }), tooth, { mirror: x > .01, ao: p => clamp(.45 + Math.abs(p[1] - y0) / len * .9) });
        };
        for (const [x, l] of [[.065, .142], [.195, .143], [.325, .142], [.452, .132], [.568, .105]]) peg(x, up(x) - .012, -1, l, .061 - .013 * (x / .57) ** 3);
        for (const [x, l] of [[0, .112], [.13, .112], [.26, .113], [.388, .112], [.510, .098]]) peg(x, lo(x) + .012, 1, l, .055 - .011 * (x / .5) ** 3);
        const rail = (f, x1, o) => c.led('front', [...Array(9)].map((_, i) => { const x = x1 * i / 8; return [x, f(x) + o]; }), { inset: .046, dir: [0, 0, -1], w: .05, h: .026, mat: bezel, n: 20 }); rail(up, .625, -.012); rail(lo, .60, .012);
        // cheek ducts under the lamps
        const ci = poly([[.735, .215], [.875, .215], [.885, .40], [.775, .40]], .022); c.hole(p => Math.max(ci(p[0], p[1]), 1.6 - p[2]), 'cheek', { depth: .10, dir: [0, 0, -1], floor: MAT.mesh, bead: MAT.piano });
        if (hi) c.led('front', [[.862, .235], [.868, .382], [.79, .382]], { inset: .018, dir: [0, 0, -1], w: .010, h: .018, n: 16 });
        // ---- lamps: twin round eyes in a brow-shaded pocket
        const hl = poly([[.565, .650], [.62, .715], [.86, .722], [.892, .69], [.885, .590], [.84, .555], [.735, .555]], .022); c.hole(p => Math.max(hl(p[0], p[1]), 1.72 - p[2]), 'lamp', { depth: .085, dir: [0, 0, -1], floor: MAT.piano, wall: MAT.black, lens: {}, floorAo: .8 });
        for (const [x, y, r] of [[.808, .640, .056], [.686, .645, .046]]) { const q = proj('front', x, y), n = low ? 8 : 26, z = q.p[2] - .038, sl = -q.n[0] / q.n[2] * .55; c.led('', [...Array(n)].map((_, i) => { const a = i / n * 6.2832; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z + Math.cos(a) * r * sl]; }), { raw: true, up: [0, 0, 1], w: .012, h: .014, closed: true }); c.projector([x, y, z - .004], r * .60, V.norm([.15, 0, 1])); }
        // front wing outlet behind the wheel: three blades in the scallop
        const fv = poly([[1.01, .70], [.90, .70], [.83, .42], [.95, .40]], .018); if (hi) c.hole(p => Math.max(fv(p[2], p[1]), .5 - p[0]), 'ventS', { depth: .07, dir: [-.8, 0, .6], floor: MAT.void });
        if (hi) for (let i = 0; i < 3; i++) { const y = .475 + i * .075, zc = lerp(.905, .955, i / 2), a = proj('side', zc - .05, y), b = proj('side', zc + .05, y + .01); if (a && b) c.blades(1, () => V.add(a.p, a.n, -.012), () => V.add(b.p, b.n, -.012), { up: [0, 1, 0], w: .035, h: .008, mat: bezel }); }
        // ---- blower standing through the bonnet: cut-out, ribbed case, belt drive, tall scoop with three butterflies
        { const z0 = 1.02, z1 = 1.52, bw = .30, top = z => (proj('top', 0, z)?.p[1] ?? .9), y0 = top(1.27) - .03, n = (a, b) => low ? b : a, TAU = 6.2832;
          const oval = (w, h, e, m) => [...Array(m)].map((_, i) => { const a = i / m * TAU + .0001, co = Math.cos(a), si = Math.sin(a), k = 2 / e; return [Math.sign(co) * Math.abs(co) ** k * w / 2, Math.sign(si) * Math.abs(si) ** k * h / 2]; });
          const cut = poly([[-.1, z0 - .05], [bw / 2 + .05, z0 - .05], [bw / 2 + .05, z1 + .07], [-.1, z1 + .07]], .04); if (hi) c.hole(p => Math.max(cut(p[0], p[2]), .6 - p[1]), 'blow', { depth: .05, dir: [0, -1, 0], floor: MAT.void, wall: MAT.black, bead: hi ? MAT.chrome : false, beadW: .008 });
          const by = y0 + .10, bh = .20, ring = (z, k = 1) => oval(bw * k, bh * k, 3.4, n(24, 8)).map(([a, b]) => [a, by + b, z]); parts.add(c.loftOut([ring(z0), ring(z1)], { deg: 40 }), polish, { ao: p => .7 + .3 * clamp((p[1] - y0) * 8) });
          for (let i = 0; i < n(7, 0); i++) { const z = lerp(z0 + .05, z1 - .05, i / 6); parts.add(c.loftOut([ring(z - .008), ring(z - .006, 1.07), ring(z + .006, 1.07), ring(z + .008)], { caps: false, deg: 30 }), polish, { ao: .95 }); }
          if (hi) { parts.add(xf(face(lathe([[0, .085], [.05, .085], [.05, .04], [.06, 0]], 16), [1, 0, 0]), ([a, b, d]) => [d, by + b, z1 + a]), { c: [.85, .52, .13], r: .25, m: 1 }); parts.add(box([0, by - .04, z1 + .028], [.06, .16, .012], .004), { c: [.02, .02, .022], r: .75 }); }
          const hy = by + bh / 2 + .01, st = [[z0 - .06, .20, .05, .0], [z0 + .06, .30, .12, .03], [z0 + .26, .36, .17, .055], [z1 - .02, .39, .19, .065], [z1 + .04, .395, .195, .068]].filter((_, i) => hi || i % 2 === 0), sh = ([z, w, h, cy]) => oval(w, h, 3.6, n(28, 8)).map(([a, b]) => [a, hy + cy + b, z]);
          c.paint.add(c.loftOut(st.map(sh), { deg: 50 }), { c: [1, 1, 1] }, { ao: .95 }); parts.add(box([0, hy - .005, (z0 + z1) / 2], [.22, .05, z1 - z0 - .1], .01), polish, { ao: .7 });
          const [ze, we, he, ce] = st.at(-1), my = hy + ce; parts.add(face(c.loftOut([sh([ze + .002, we - .03, he - .03, ce]), sh([ze + .002, .001, .001, ce])], { caps: false }), [0, 0, 1]), MAT.void, { ao: .6 });
          if (hi) { parts.add(c.loftOut([sh([ze - .004, we + .012, he + .012, ce]), sh([ze + .014, we + .012, he + .012, ce]), sh([ze + .016, we - .024, he - .024, ce]), sh([ze + .002, we - .034, he - .034, ce])], { deg: 50 }), MAT.chrome); for (const x of [-.115, 0, .115]) parts.add(xf(face(lathe([[0, .05], [.004, .05], [.005, 0]], 16), [1, 0, 0]), ([a, b, d]) => [x + d, my + b * .9 + a * .4, ze + .008 + a * .9 - b * .4]), { c: [.62, .012, .012], r: .28, m: .3, cc: 1 }); } }
        // bonnet heat extractors, outboard of the power dome
        const bv = poly([[.42, 1.66], [.60, 1.54], [.60, 1.22], [.45, 1.30]], .02); c.hole(p => Math.max(bv(p[0], p[2]), .6 - p[1]), 'vent', { depth: .05, dir: [0, -1, .2], floor: MAT.void });
        for (let i = 0; i < (hi ? 5 : 2); i++) { const z = 1.345 + i * .058, a = proj('top', .452, z), b = proj('top', .592, z - .035); c.blades(1, () => V.add(a.p, [0, -1, 0], .012), () => V.add(b.p, [0, -1, 0], .012), { up: [0, .8, .6], w: .045, h: .006 }); }
        // coarse shell only: score guide lines so thin openings and stripes always find vertices to cut through
        if (low) for (const f of [p => p[2] > -1.9 ? 1 : p[1] - .74, p => Math.abs(p[2]) < 1.9 ? 1 : p[0] - .155]) { S.cut(f, 'tmp'); for (const t of S.T) if (t[3] === 'tmp') t[3] = 'paint'; }
        // ---- tail: full-width lens band with honeycomb lamps, dark valance with flush pipes
        const va = poly([[-.1, .345], [.30, .345], [.375, .385], [.755, .385], [.815, .33], [.84, .05], [-.1, .05]], .03); c.hole(p => Math.max(va(p[0], p[1]), p[2] + 1.75), 'valance', { depth: .055, dir: [0, 0, 1], floor: MAT.matte, wall: MAT.black, bead: MAT.black, floorAo: .8 });
        const rp = poly([[-.1, .665], [.40, .665], [.50, .635], [.86, .635], [.895, .74], [.86, .835], [-.1, .835]], .02); c.hole(p => Math.max(rp(p[0], p[1]), p[2] + 1.75), 'tail', { depth: .06, dir: [0, 0, 1], floor: MAT.piano, floorAo: .9, lens: { c: [.05, .002, .004], a: .3 }, bead: bezel, beadW: .007 });
        const hex = (x, y, r, w, ins, mat) => { const P = [], q = proj('rear', x, y); for (let i = 0; i < 6; i++) for (let k = 0; k < (hi ? 3 : 1); k++) { const t = k / 3, a = i / 6 * 6.2832, d = a + 6.2832 / 6; P.push([x + lerp(Math.cos(a), Math.cos(d), t) * r, y + lerp(Math.sin(a), Math.sin(d), t) * r, 0]); } P.forEach(p => { p[2] = (proj('rear', p[0], p[1]) ?? q).p[2] + ins; }); c.led('', P, { raw: true, up: [0, 0, -1], w, h: .02, closed: true, mat }); };
        for (const [x, r] of [[.765, .076], [.625, .076], [.485, .064]]) { hex(x, .737, r, .017, .018, MAT.tail); if (hi) hex(x, .737, r * .45, .013, .036, x > .5 ? MAT.tail : MAT.amber); }
        c.led('rear', [[.0, .737], [.40, .737]], { inset: .024, dir: [0, 0, 1], w: .012, h: .018, mat: MAT.tail, n: 12 });
        for (const x of [.62, .44]) { const q = proj('rear', x, .30); c.pipe(x, .30, q.p[2] - .03, .082, .18, { mat: MAT.chrome, dir: [0, 0, -1] }); }
        if (hi) for (const x of [.11, .24]) parts.add(plate([[-2.02, .185], [-2.27, .335], [-2.325, .33], [-2.335, .235]], x - .007, x + .007, (a, b, w) => [w, b, a], .002), MAT.black, { mirror: true, ao: .55 });
        { const q = proj('rear', 0, .29); if (hi) parts.add(box([0, .285, q.p[2] + .03], [.10, .045, .05], .012), MAT.piano); parts.add(box([0, .285, q.p[2] + .003], [.076, .024, .01], .004), MAT.tail); }
        // ---- lower edge: one slim blade that hugs the bumper and sill, plus a flat floor
        hug(c, plan(c, 'front', .185, .84, ZF + AF + .012), [[-.09, .100], [.012, .100], [.022, .107], [.021, .118], [.007, .134], [.004, .180], [-.02, .188], [-.09, .188]], satin, 34, { nl: 7 });
        hug(c, [...Array(8)].map((_, i) => { const q = proj('side', lerp(ZF - AF - .012, ZR + AR + .012, i / 7), .185); return [q.p[0], q.p[2]]; }), [[-.09, .100], [.004, .100], [.013, .107], [.012, .120], [.004, .138], [.003, .178], [-.02, .186], [-.09, .186]], satin, 18, { free: true, nl: 4 });
        const yf = z => .137 + .085 * sstep(-1.8, -2.35, z), wide = z => (proj('side', z, .20)?.p[0] ?? .9) - .03, F1 = ZF + AF, R1 = ZR - AR;
        pan(c, yf, 2.20, -2.30, 0, () => .52, MAT.matte, 14); pan(c, yf, 2.18, F1, .50, z => Math.min(.80, wide(z)), MAT.matte, 4); pan(c, yf, ZF - AF, ZR + AR, .50, wide, MAT.matte, 5); pan(c, yf, R1, -2.26, .50, z => Math.min(.86, wide(z)), MAT.matte, 6);
        // ---- shut lines
        c.seam('side', [[.60, .86], [.665, .72], [.65, .40], [.60, .20]]); c.seam('side', [[-.66, .91], [-.76, .74], [-.72, .45], [-.66, .20]]); c.seam('side', [[.60, .20], [0, .198], [-.66, .20]]);
        c.seam('top', [[0, 2.285], [.35, 2.275], [.62, 2.20], [.715, 2.0], [.725, 1.5], [.73, 1.0], [.70, .86]]); c.seam('top', [[.60, -1.74], [.68, -1.95], [.72, -2.18], [.70, -2.30]]); c.seam('side', [[-1.87, .92], [-1.91, .7], [-1.86, .42]]); c.seam('side', [[1.96, .82], [2.0, .70], [1.94, .50]]);
        if (hi) { const q = proj('side', -.54, .775); parts.add(box(V.add(q.p, [.003, 0, 0]), [.012, .02, .15], .005), MAT.chrome, { mirror: true }); }
        c.mirrorPod({ at: [.965, .985, .42], s: [.20, .115, .13], stalk: [[.76, .895, .48], [.85, .93, .48], [.90, .95, .48]] });
        // twin stripes over bonnet, roof and deck
        if (!c.police) S.cut(p => Math.max(Math.abs(p[0] - .155) - .092, p[2] > 1.9 ? .5 - p[1] : p[2] < -2.2 ? .8 - p[1] : .7 - p[1]), 'stripe'); if (!c.police) parts.add(S.region('stripe'), satin, { mirror: true, ao: (p, n) => S.ao(p, n) }); S.T = S.T.filter(t => t[3] !== 'stripe');
        c.finishGlass(); low ? lowLiner(c, .88) : c.cabinLiner(.88); (low ? o => lowCabin(c, o) : c.interior)({ y: .38, z: -.47, x: .37, dash: [.45, .84], w: .62, scale: .96 });
      }
    };
  }
};
