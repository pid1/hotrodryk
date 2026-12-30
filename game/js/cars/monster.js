// Shared running gear for the monster trucks: giant lugged tyres on dished beadlock wheels with planetary hubs, tube frame,
// solid axles on four links, paired long shocks, drive shafts, blown V8 on the frame behind the cab with long swept zoomies.
// Proportions and layout from photographs of real trucks: docs/car_research/monster_truck.md. Each truck adds its own body and theme.
import { V, lerp, clamp, sstep, spline, tube, lathe, loft, face, xf, plate, box as bevelBox } from './geo.js';
import { orient, outw } from './build.js'; import { MAT } from './materials.js';
export const ZF = 1.45, ZR = -1.45, RT = .80, LUG = .07, XW = .97, W = .82, SILL = 1.42, AR = .98; // RT = radius over the lugs; SILL = underside of every body
export const bone = { c: [.86, .80, .62], r: .4, cc: .8 }, steel = { ...MAT.steel, c: [.55, .55, .56], r: .28 }, axleM = { c: [.30, .31, .34], r: .5, m: 0 };
const TAU = Math.PI * 2;

/** chunky separate lugs in a chevron, long and short alternating, wrapped over the shoulder (part of the spinning rim mesh) */
function tread(C, low) {
  const n = low ? 8 : 14, us = low ? [0, 1] : [0, .5, .84, 1], base = RT - LUG - .012;
  for (const side of [1, -1]) for (let k = 0; k < n; k++) {
    const short = !low && k % 2, a0 = (k + (side > 0 ? 0 : .5)) / n * TAU, pitch = TAU / n * RT;
    const rings = us.map(u => {
      const v = short ? lerp(.36, 1, u) : u, x = lerp(.024, W / 2 + .006, v), top = low && u ? base + .014 : RT - (v > .8 ? .075 * ((v - .8) / .2) ** 1.6 : 0), a = a0 + v * .24, hw = pitch * lerp(.25, .33, v), P = (t, r) => { const q = a + t / RT; return [x * side, Math.sin(q) * r, Math.cos(q) * r]; };
      return [P(-hw, base), P(-hw * .78, top), P(hw * .78, top), P(hw, base)];
    });
    const m = loft(rings, { deg: 25, caps: !low }), c = V.mix(rings[0][0], rings.at(-1)[2], .5); let s = 0; m.t.forEach(([i, j, l]) => { s += V.dot(V.cross(V.sub(m.p[j], m.p[i]), V.sub(m.p[l], m.p[i])), V.sub(m.p[i], c)); });
    const g = s < 0 ? { p: m.p, n: m.n.map(q => q.map(z => -z)), t: m.t.map(([i, j, l]) => [i, l, j]) } : m;
    C.add(g, p => { const r = Math.hypot(p[1], p[2]), t = clamp((r - base) / LUG) ** 1.5; return { c: [lerp(.018, .11, t), lerp(.017, .105, t), lerp(.016, .096, t)], r: .8 }; });
  }
}
/** dusty outer sidewall with two raised rings, laid just over the smooth tyre */
function sidewall(C, { h, rr }) {
  const rt = RT - LUG, prof = [[h * .905, rr + .012], [h * .985, rr + .07], [h * .975, rr + .09], [h * 1.012, lerp(rr, rt, .60)], [h * 1.028, lerp(rr, rt, .72)], [h * 1.022, lerp(rr, rt, .79)], [h * .97, lerp(rr, rt, .84)]];
  C.add(face(lathe(prof, 32, { deg: 14 }), [1, 0, 0]), { c: [.088, .085, .080], r: .72 });
}
/** planetary hub: stepped drum with a bolt ring, standing proud of the dished wheel */
function hub(C, { xo }, low, cap) {
  const n = low ? 6 : 24, out = p => [.4, p[1] * 6, p[2] * 6];
  C.add(face(lathe([[xo - .26, .185], [xo - .075, .185], [xo - .062, .172], [xo - .062, .145]], n), out), MAT.gun);
  C.add(face(lathe(low ? [[xo - .062, .148], [xo + .02, .12], [xo + .02, 0]] : [[xo - .062, .148], [xo + .0, .138], [xo + .018, .118], [xo + .02, .06], [xo + .02, 0]], n), out), cap);
  if (!low) for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; C.add(xf(lathe([[.014, 0], [.014, .011], [-.004, .013]], 6), ([x, y, z]) => [x + xo - .06, y + Math.sin(a) * .162, z + Math.cos(a) * .162]), MAT.chrome); }
}
/** wheel definition: accent = beadlock ring, hub cap and wheel nuts */
export const monsterWheel = (accent, faceM = { ...MAT.alloy, c: [.66, .66, .68], r: .22 }) => ({
  R: RT - LUG, W, rim: .335, concave: .19, shoulder: .09, bolts: 24, face: faceM, accent: { ...MAT.alloy, c: [.76, .76, .77], r: .18 }, lip: accent, nut: accent, caliper: accent.c,
  spokes: [{ n: 8, f: t => [lerp(.15, .32, t), 0, lerp(.07, .16, t), 0, .045] }],
  extra: (C, o) => { const low = C.tris < 1800; tread(C, low); hub(C, o, low, accent); if (!low) sidewall(C, o); }
});
/** underside of every shell: flat sill with a round vault over each axle */
export const vault = z => Math.max(SILL, ...[ZF, ZR].map(a => RT + Math.sqrt(Math.max(0, AR * AR - (z - a) ** 2))));
/** signed distance for cutting those vaults out of a body (negative inside the vault) */
export const archF = (y, z) => Math.min(Math.hypot(z - ZF, y - RT), Math.hypot(z - ZR, y - RT)) - AR;
export const monsterAxles = { f: { z: ZF, x: XW, R: RT - LUG, y: RT, W }, r: { z: ZR, x: XW, R: RT - LUG, y: RT, W } };

/** zoomie tips: four a side, fanned, kicked up and back behind the engine. i = 0 front .. 3 rear */
export const zoomTip = (i, e = {}) => [(e.x ?? .93) + .012 * i, (e.y ?? 2.50) + .045 * i, (e.z ?? -1.93) - .185 * i];
export const zoomDir = [.16, .62, -.8];
export const zoomExhausts = e => [0, 1, 2, 3].flatMap(i => [1, -1].map(s => { const t = zoomTip(i, e); return [t[0] * s, t[1], t[2]]; }));

/** tools + running gear. frame = paint of the tubes, accent = wheel/valve-cover colour */
export function monsterKit(c, { frame, accent, spring = bone }) {
  const { parts, hi, low } = c, tn = low ? 4 : 8, M = { mirror: true };
  const box = (p, s, b, map) => low ? plate([[-s[0] / 2, -s[1] / 2], [s[0] / 2, -s[1] / 2], [s[0] / 2, s[1] / 2], [-s[0] / 2, s[1] / 2]], -s[2] / 2, s[2] / 2, (x, y, z) => V.add(map ? map([x, y, z]) : [x, y, z], p)) : bevelBox(p, s, b, map);
  const T = (pts, r, m, o = {}) => (o.col ?? parts).add(tube(pts, r, o.n ?? tn, o.o), m, { mirror: o.mirror ?? true, ao: o.ao ?? .9 });
  const lat = (p, dir, prof, m, o = {}) => (o.col ?? parts).add(xf(face(lathe(prof, low ? o.ln ?? 6 : o.n ?? 18, { deg: o.deg ?? 35 }), o.f ?? (q => [.3, q[1] * 9, q[2] * 9])), orient(p, dir)), m, { mirror: o.mirror ?? true, ao: o.ao ?? .9 });
  /** cone / claw / tooth: base centre p, pointing along dir, base radius r, length l; bend pulls the tip sideways */
  const cone = (p, dir, r, l, m, o = {}) => { const n = low ? o.ln ?? 4 : o.n ?? 8, d = V.norm(dir), b = o.bend ?? [0, 0, 0], ks = low ? [0, .55, 1] : [0, .3, .6, .85, 1], F = orient([0, 0, 0], d), rings = ks.map(k => { const q = V.add(V.add(p, d, l * k), b, k * k), rr = Math.max(.002, r * (1 - k) ** (o.pow ?? .8)), fl = o.flat ?? 1; return [...Array(n)].map((_, i) => { const a = i / n * TAU; return V.add(q, F([0, Math.cos(a) * rr, Math.sin(a) * rr * fl])); }); }); (o.col ?? parts).add(outw(loft(rings, { deg: 50 })), m, { mirror: o.mirror ?? true, ao: o.ao ?? .95 }); };

  const xr = z => lerp(.30, .46, sstep(1.25, .7, Math.abs(z))), lo = z => 1.0 + .26 * sstep(.8, 1.5, Math.abs(z)), up = () => 1.34;
  function chassis({ zEnd = 2.1 } = {}) {
    const k = low ? 7 : 13, rail = f => [...Array(k)].map((_, i) => { const z = lerp(zEnd, -zEnd, i / (k - 1)); return [xr(z), f(z), z]; });
    T(rail(lo), .036, frame); T(rail(up), .032, frame);
    const nodes = [zEnd, 1.62, 1.14, .68, .23, -.23, -.68, -1.14, -1.62, -zEnd], L = z => [xr(z), lo(z), z], U = z => [xr(z), up(z), z];
    nodes.forEach((z, i) => { if (!low || i === 0 || i === 4 || i === 5 || i === 9) T([L(z), U(z)], .026, frame); if (i < nodes.length - 1 && !(low && i % 2)) { const n = nodes[i + 1]; T(i % 2 ? [L(z), U(n)] : [U(z), L(n)], .022, frame); } });
    for (const z of low ? [zEnd, -zEnd] : [zEnd, 1.14, .68, 0, -.68, -1.14, -zEnd]) { T([[-xr(z), lo(z), z], [xr(z), lo(z), z]], .028, frame, { mirror: false }); T([[-xr(z), up(z), z], [xr(z), up(z), z]], .026, frame, { mirror: false }); }
    // skid plate, transfer case with the two output yokes
    parts.add(box([0, .97, 0], [.84, .025, 1.2], .01), MAT.alloy, { ao: .75 }); parts.add(box([0, 1.16, 0], [.36, .30, .62], .07), MAT.gun, { ao: .7 });
    for (const s of [1, -1]) lat([0, 1.13, s * .42], [0, 0, s], [[-.2, .16], [0, .14], [.03, .075], [.05, 0]], MAT.gun, { mirror: false });
    for (const s of [1, -1]) axle(s, zEnd);
  }
  function axle(s, zEnd) {
    const z0 = s * ZF, y0 = RT, at = (x, y, dz) => [x, y, z0 - s * dz]; // dz > 0 = toward the truck's middle
    // housing: tapered tube into the hubs, round diff with bolted cover, truss on top
    T([[0, y0, z0], [.32, y0, z0]], .092, axleM, { n: low ? 5 : 12 }); T([[.32, y0, z0], [.76, y0, z0]], .074, axleM, { n: low ? 5 : 12 });
    lat([.03, y0, z0], [0, 0, s], [[-.15, .07], [-.12, .17], [-.04, .205], [.06, .205], [.13, .17], [.17, .08], [.175, 0]], axleM, { mirror: false, n: 22 }); if (hi) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; lat([.03 + Math.cos(a) * .178, y0 + Math.sin(a) * .178, z0 + s * .105], [0, 0, s], [[.014, 0], [.014, .011], [-.02, .013]], MAT.steel, { mirror: false, n: 5 }); }
    T([[0, y0 + .27, z0], [.22, y0 + .25, z0], [.50, y0 + .07, z0]], .024, frame); if (hi) T([[.21, y0 + .07, z0], [.22, y0 + .25, z0]], .02, frame);
    // four links: long lower pair low and wide, upper pair from the top of the truss to the frame; front and rear sets nearly meet under the cab
    const link = (a, b, r) => { T([a, b], r, steel, { n: low ? 5 : 10 }); if (hi) for (const [p, q] of [[a, b], [b, a]]) { const d = V.norm(V.sub(q, p)); T([p, V.add(p, d, .11)], r * .62, MAT.black, { n: 7 }); lat(V.add(p, [-.036, 0, 0]), [1, 0, 0], [[0, 0], [0, r * 1.4], [.072, r * 1.4], [.072, 0]], MAT.chrome, { n: 8, f: q => [q[0] - .03, q[1], q[2]] }); } };
    link(at(.40, y0 - .12, .10), [.30, 1.0, s * .30], .034); link(at(.12, y0 + .28, .02), [.34, 1.30, s * .52], .028);
    parts.add(box(at(.40, y0 - .08, .07), [.10, .13, .13], .015), frame, { mirror: true, ao: .8 }); if (hi) parts.add(box([.30, 1.0, s * .30], [.09, .10, .12], .015), frame, { mirror: true, ao: .8 });
    // two long shocks a side, side by side, leaning in toward the middle of the truck; hung from an outrigger on the top rail
    const zt = s * (ZF - .30), xt = .47, yt = 1.70; T(low ? [[xr(zt), up(zt), zt + s * .30], [xt, yt + .015, zt + s * .16], [xt, yt + .015, zt - s * .16], [xr(zt), up(zt), zt - s * .30]] : [[xr(zt), up(zt), zt + s * .32], [xt - .03, yt - .10, zt + s * .25], [xt, yt + .015, zt + s * .16], [xt, yt + .015, zt - s * .16], [xt - .03, yt - .10, zt - s * .25], [xr(zt), up(zt), zt - s * .32]], .03, frame); if (hi) T([[xt, yt + .015, zt], [.0, yt + .015, zt]], .026, frame);
    for (const e of low ? [0] : [-.5, .5]) shock(at(xt, yt, .30 + e * .19), at(.50, y0 + .07, .02 + e * .17)); parts.add(box(at(.50, y0 + .045, .02), [.08, .09, .34], .015), frame, { mirror: true, ao: .8 });
    // drive shaft with joints, steering ram and tie rod outboard of the diff
    T([at(0, y0 + .03, .18), [0, 1.13, s * .48]], .04, steel, { mirror: false, n: low ? 4 : 8 }); if (hi) for (const p of [at(0, y0 + .035, .21), [0, 1.12, s * .51]]) parts.add(box(p, [.11, .11, .08], .02), MAT.gun);
    T([at(0, y0 - .02, -.24), at(.46, y0 - .02, -.24)], .018, MAT.chrome); T([at(0, y0 - .02, -.24), at(.19, y0 - .02, -.24)], .038, MAT.black); if (hi) T([at(.44, y0 - .02, -.24), at(.48, y0 - .01, -.06)], .024, MAT.gun);
    // tube bumper bolted to the frame ends
    const zb = s * (zEnd + .30), zs = s * (zEnd + .08), B = spline([[-.72, 1.33, zs], [-.62, 1.25, s * (zEnd + .25)], [-.3, 1.22, zb], [0, 1.215, zb + s * .015], [.3, 1.22, zb], [.62, 1.25, s * (zEnd + .25)], [.72, 1.33, zs]], low ? 7 : 20); T(B, .046, MAT.chrome, { mirror: false, n: low ? 4 : 10 });
    T([[xr(zEnd), lo(zEnd), s * zEnd], [.31, 1.22, zb]], .03, frame); T([[xr(zEnd), up(zEnd), s * zEnd], [.31, 1.22, zb]], .026, frame); if (hi) T([[xr(zEnd), up(zEnd), s * zEnd], [.70, 1.32, zs]], .024, frame);
  }
  function shock(a, b) {
    const q = t => V.mix(a, b, t), n = 33; T([a, q(.54)], .046, { ...MAT.alloy, c: [.75, .76, .78] }, { n: hi ? 12 : 5 }); T([q(.52), b], .019, MAT.chrome, { n: hi ? 8 : 4 }); if (!hi) return;
    const d = V.norm(V.sub(b, a)), X = V.norm(V.cross(d, [0, 0, 1])), Y = V.cross(d, X); T([...Array(n)].map((_, i) => { const t = i / (n - 1), p = q(.14 + t * .74), g = t * TAU * 7; return V.add(V.add(p, X, Math.cos(g) * .066), Y, Math.sin(g) * .066); }), .012, spring, { n: 3 });
    for (const t of [.13, .89]) T([q(t - .012), q(t + .012)], .078, MAT.gun, { n: 12 }); for (const p of [a, b]) lat(V.add(p, [-.034, 0, 0]), [1, 0, 0], [[0, 0], [0, .04], [.068, .04], [.068, 0]], MAT.gun, { n: 10, f: k => [k[0] - .03, k[1], k[2]] });
  }
  /** blown V8 bolted to the top rails behind the cab: block, sump and bellhousing below the deck, heads, blower, belt, scoop, and four long zoomies a side.
   *  z = middle of the block, e = zoomTip options, hat = paint the scoop (true) or accent */
  function engine({ z = -1.28, e = {}, hat = true, rail = 2.22, Y = 1.80 } = {}) {
    const L = .78, z0 = z + L / 2;
    parts.add(box([0, Y, z], [.40, .34, L], .03), MAT.gun, { ao: .7 }); parts.add(box([0, Y - .22, z], [.26, .12, L * .86], .03), MAT.alloy, { ao: .55 });
    for (const dz of low ? [0] : [-.26, .26]) { T([[.21, Y - .10, z + dz], [xr(z + dz), up(), z + dz + .10]], .026, frame); T([[.21, Y - .10, z + dz], [xr(z + dz), up(), z + dz - .10]], .026, frame); if (hi) parts.add(box([.215, Y - .09, z + dz], [.05, .12, .14], .012), MAT.gun, M); } // cradle down to the top rails
    lat([0, Y - .04, z0], [0, 0, 1], [[0, .21], [.10, .20], [.24, .13], [.52, .11], [.56, .09], [.56, 0]], MAT.alloy, { mirror: false, n: 16 }); T([[0, Y - .06, z0 + .52], [0, 1.26, z0 + .86]], .06, MAT.gun, { mirror: false, n: low ? 4 : 8 }); // bellhousing, gearbox, drop to the transfer case
    const lean = (cx, cy) => p => { const a = -.62, x = p[0], y = p[1]; return [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a), p[2]]; };
    parts.add(box([0, 0, z], [.22, .14, L - .04], .02, lean(.255, Y + .15)), MAT.alloy, { mirror: true, ao: .85 }); parts.add(box([0, 0, z], [.165, .07, L - .08], .026, lean(.315, Y + .235)), accent, M);
    if (hi) for (let i = 0; i < 4; i++) T([[.36, Y + .25, z0 - .12 - i * .18], [.30, Y + .33, z0 - .13 - i * .18], [.14, Y + .30, z0 - .16 - i * .15]], .0095, { c: [.75, .03, .02], r: .5 }, { n: 5 });
    // manifold, ribbed blower case, belt drive at the front
    const by = Y + .40; parts.add(box([0, Y + .26, z], [.26, .09, L - .18], .015), MAT.alloy, { ao: .8 }); parts.add(box([0, by, z], [.37, .19, L - .20], .08), MAT.chrome);
    if (hi) for (let i = 0; i < 6; i++) parts.add(box([0, by, z + .225 - i * .09], [.385, .204, .018], .085), MAT.chrome);
    for (const [y, r] of [[by, .085], [Y, .105]]) lat([0, y, z0 - .03], [0, 0, 1], [[-.03, r], [.10, r], [.10, r * .5], [.085, 0]], MAT.steel, { mirror: false });
    { const p = [...Array(low ? 8 : 20)].map((_, i, a) => { const t = i / a.length * TAU, u = Math.sin(t) > 0; return [Math.cos(t) * (u ? .094 : .114), (u ? by : Y) + Math.sin(t) * (u ? .094 : .114), z0 + .035]; }); parts.add(tube(p, .015, 4, { closed: true }), MAT.rubber); }
    // injector hat: tall forward-facing scoop with three butterflies
    const hy = by + .19, st = [[-.42, .22, .04, 0], [-.32, .34, .11, .012], [-.14, .42, .17, .03], [.10, .50, .21, .045], [.20, .52, .215, .05]].filter((_, i) => hi || i % 2 === 0), sh = ([dz, w, h, cy]) => { const n = low ? 6 : 16; return [...Array(n)].map((_, i) => { const t = i / n * TAU + .26, q = v => Math.sign(v) * Math.abs(v) ** .55; return [q(Math.cos(t)) * w / 2, hy + cy + q(Math.sin(t)) * h / 2, z + dz]; }); };
    (hat ? c.paint : parts).add(c.loftOut(st.map(sh), { deg: 40 }), hat ? { c: [1, 1, 1] } : accent); parts.add(box([0, by + .10, z - .02], [.24, .06, .40], .012), MAT.alloy, { ao: .8 });
    for (const x of low ? [0] : [-.14, 0, .14]) { lat([x, hy + .05, z + .175], [0, 0, 1], [[-.02, .062], [.022, .062], [.018, .052], [-.03, .048], [-.03, 0]], MAT.chrome, { mirror: false, f: q => [1, q[1], q[2]] }); lat([x, hy + .05, z + .185], [0, 0, 1], [[0, .05], [0, 0]], MAT.void, { mirror: false, f: [1, 0, 0] }); }
    // zoomies: out of the head, over the deck side, long sweep back along the truck, kicked up at the tip
    for (let i = 0; i < 4; i++) {
      const zp = z0 - .10 - i * .19, t = zoomTip(i, e), d = V.norm(zoomDir), k = V.add(t, d, -.30), p = spline([[.34, Y + .11, zp], [.50, Y + .17, zp], [.74, rail + .085, zp - .04], [.88, lerp(rail + .11, k[1], .4), lerp(zp, k[2], .5)], k, V.add(t, d, -.04)], low ? 6 : 14), r = .052;
      parts.add(tube([...p, t], r, low ? 5 : 11, { caps: false }), q => { const u = clamp((q[2] - t[2]) / .5); return { c: [lerp(.62, .86, u), lerp(.50, .86, u), lerp(.56, .86, u)], r: lerp(.16, .07, u), m: 1 }; }, M);
      if (hi) lat(t, d, [[-.05, r], [-.045, r + .008], [.03, r + .008], [.034, r + .002], [.028, r - .004]], MAT.chrome, { n: 11 }); if (hi) lat(t, d, [[.028, r - .004], [-.04, r - .007]], { ...MAT.gun, c: [.06, .05, .05] }, { n: 11, f: q => [0, -q[1], -q[2]], ao: .5 }); lat(t, d, [[low ? .0 : -.04, r - .006], [low ? .0 : -.04, 0]], MAT.hot, { n: 11, ln: 5, f: [1, 0, 0], ao: .4 }); if (hi) lat([.365, Y + .112, zp], [1, .05, 0], [[-.02, .074], [.012, .074], [.012, .052]], MAT.steel);
    }
    if (hi) for (const s of [1, -1]) T([[.90, lerp(rail + .1, zoomTip(1, e)[1], .5), lerp(z0, zoomTip(1, e)[2], .62)], [.66, rail - .02, lerp(z0, zoomTip(1, e)[2], .68)]], .016, frame); // stay holding the pipes to the deck
  }
  /** centre-seat cockpit: floor, bucket, driver, dash and wheel. y = floor, z = hip point */
  function cockpit({ y = 1.72, z = -.10, w = 1.2, len = 1.3 } = {}) {
    const red = { c: [.55, .03, .02], r: .75 }, ring = (yy, dz, rx, rz, n) => [...Array(n)].map((_, i) => { const a = i / n * TAU; return [Math.cos(a) * rx, y + yy, z + dz + Math.sin(a) * rz]; }), n = low ? 5 : 12;
    parts.add(box([0, y, z + .22], [w, .04, len], .01), MAT.matte, { ao: .5 }); parts.add(box([0, y + .31, z + .78], [w - .02, .20, .30], .06, p => [p[0], p[1] - p[2] * .15, p[2]]), MAT.black, { ao: .7 });
    parts.add(c.loftOut([[.08, .02, .25, .20], [.33, -.10, .27, .12], [.54, -.17, .24, .09], [.62, -.19, .12, .07]].map(([a, d, b, e]) => ring(a, d, b, e, n))), MAT.seat, { ao: .8 });
    parts.add(c.loftOut([[.14, .04, .17, .13], [.32, .0, .20, .12], [.44, -.02, .19, .10], [.50, -.03, .07, .06]].map(([a, d, b, e]) => ring(a, d, b, e, n))), red);
    const m = low ? 4 : 8, H = .605; parts.add(c.loftOut([...Array(m + 1)].map((_, i) => { const a = lerp(-1.2, 1.55, i / m); return ring(H + Math.sin(a) * .128, -.02, Math.cos(a) * .118, Math.cos(a) * .140, low ? 6 : 14); }), { deg: 80 }), p => p[2] > z + .03 && Math.abs(p[1] - y - H - .005) < .045 ? { c: [.01, .01, .012], r: .08, cc: 1 } : Math.abs(p[0]) < .035 ? accent : { c: [.85, .85, .83], r: .3, cc: 1 });
    if (hi) { const a = [...Array(16)].map((_, i) => { const t = i / 16 * TAU; return [Math.cos(t) * .16, y + .41 + Math.sin(t) * .14, z + .57 + Math.sin(t) * .06]; }); parts.add(tube(a, .015, 5, { closed: true }), MAT.black); parts.add(box([0, y + .41, z + .58], [.28, .05, .03], .01), MAT.gun); T([[.18, y + .44, z], [.25, y + .32, z + .22], [.14, y + .43, z + .55]], .042, red, { n: 6 }); }
  }
  /** eyeball at p looking along dir: white ball, glowing iris (lit with the headlamps), dark pupil */
  const eye = (p, dir, r, iris, o = {}) => { const d = V.norm(dir), cap = (a0, k, n) => [...Array(n + 1)].map((_, i) => { const a = a0 * (1 - i / n); return [Math.cos(a) * r * k, Math.sin(a) * r * k]; }), sq = o.squash ?? 1;
    lat(p, d, (low ? [[-.8, .6], [0, 1], [.6, .8], [1, 0]] : [[-1, 0], [-.92, .38], [-.71, .71], [-.38, .92], [0, 1], [.38, .92], [.71, .71], [.92, .38], [1, 0]]).filter(q => q[0] >= (o.from ?? -1)).map(([a, b]) => [a * r * sq, b * r]), { c: [.95, .95, .90], r: .15, cc: 1 }, { n: 20, ln: 8, deg: 80, mirror: o.mirror });
    lat(V.add(p, d, r * (sq - 1)), d, cap(.80, 1.025, low ? 2 : 5), { c: iris, r: .2, e: iris, ch: 1, cc: 1 }, { n: 16, ln: 7, deg: 80, f: [1, 0, 0], mirror: o.mirror }); lat(V.add(p, d, r * (sq - 1)), d, cap(.40, 1.045, low ? 1 : 3), MAT.piano, { n: 12, ln: 6, deg: 80, f: [1, 0, 0], mirror: o.mirror }); };
  /** body mounts: short posts from the top rail to the underside of the shell */
  const mounts = (zs, y1 = SILL + .02) => { for (const z of zs) { T([[xr(z), up(z), z], [xr(z) + .06, y1, z]], .03, frame); if (hi) parts.add(box([xr(z) + .06, y1 - .01, z], [.16, .03, .14], .008), MAT.gun, M); } };
  /** dark floor closing the underside of the shell between zs, following y(z) */
  const belly = (y, z0, z1, hw, n = low ? 4 : 12) => { const rows = [...Array(n + 1)].map((_, i) => { const z = lerp(z0, z1, i / n), h = typeof hw === 'function' ? hw(z) : hw; return [[0, y(z), z], [h, y(z), z]]; }); parts.add(face(loft(rows, { closed: false, caps: false }), [0, -1, 0]), MAT.matte, { mirror: true, ao: .45 }); };
  return { T, lat, box, cone, eye, chassis, engine, cockpit, mounts, belly, xr, up, lo, M };
}
