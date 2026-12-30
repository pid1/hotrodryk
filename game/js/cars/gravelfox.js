// GRAVELFOX - compact four-door turbo rally saloon: boxy cabin, shelf-topped blister arches, two-deck wing, lamp pod, big mud flaps.
import { curve, bump, sstep, smax, poly, plate, V, lerp, box, clamp, tube, face, lathe, xf, rrect, circ, spline } from './geo.js';
import { bodyF, orient } from './build.js'; import { MAT } from './materials.js';
const ZF = 1.30, ZR = -1.26, R = .358, YA = .384, RA = .428;
const vinyl = (v, r = .34) => ({ c: v, r, m: 0, cc: .7 }), WHITE = vinyl([.82, .83, .84]), COAL = vinyl([.022, .023, .027]), RED = { c: [.62, .012, .015], r: .5 }, PAINT = { c: [1, 1, 1] };
const wheelWhite = { c: [.80, .81, .82], r: .32, m: .1, cc: .8 };
const FL = poly([[-.63, .05], [-.52, .68], [-.37, .875], [.36, .875], [.62, .60], [1.4, .56], [1.4, .05]], .03), FR = poly([[-1.3, .05], [-1.3, .56], [-.66, .60], [-.40, .875], [.36, .875], [.51, .68], [.61, .05]], .03);
const Hc = curve([[-1.62, .76], [-1.42, .965], [-1.03, 1.385], [-.88, 1.438], [-.3, 1.462], [.06, 1.45], [.20, 1.40], [.74, .955], [.95, .78]], .045);
const Wc = curve([[-1.6, .70], [-1.0, .765], [-.3, .79], [.3, .785], [.8, .745], [1.0, .70]]);
export default {
  id: 'gravelfox', cls: 'dirt', name: 'Gravelfox', tagline: 'Slides through anything', defaultColor: '#ffc400', stats: { speed: 3, accel: 4, handling: 5 },
  dims: { length: 4.52, width: 1.99, height: 1.62, wheelbase: ZF - ZR, wheelRadius: R },
  axles: { f: { z: ZF, x: .868, R, W: .255 }, r: { z: ZR, x: .868, R, W: .255 } },
  wheel: { R, W: .255, rim: .222, concave: .028, shoulder: .03, face: wheelWhite, accent: wheelWhite, lip: wheelWhite, nut: RED, caliper: [.75, .2, .0],
    spokes: [{ n: 11, f: t => [lerp(.05, .214, t), .10 * t, lerp(.021, .017, t) + .012 * Math.max(0, t - .8) * 5, 0, .026] }] },
  exhausts: [[-.50, .335, -2.27], [-.36, .335, -2.27]], headlights: [[.68, .67, 2.05], [-.68, .67, 2.05]],
  make() {
    const w = curve([[-2.3, .845], [-1.26, .872], [0, .872], [1.3, .865], [2.2, .83]]);
    const body = bodyF({
      w, hc: curve([[-2.3, 1.012], [-1.9, 1.02], [-1.3, .99], [-.4, .93], [.6, .93], [.95, .935], [1.35, .91], [1.8, .862], [2.1, .80], [2.3, .74]]),
      hf: curve([[-2.3, .985], [-1.8, 1.0], [-1.26, .99], [-.5, .945], [.4, .925], [.9, .94], [1.35, .935], [1.8, .88], [2.1, .80], [2.3, .73]]),
      xf: () => .70, x0: () => .40, yc: () => .60, fall: 3.2, up: () => .17, lo: () => .10, ks: curve([[-2.3, .05], [-1.2, .065], [0, .07], [1.3, .07], [2.2, .07]]),
      side: (z, y) => { const d = Math.min(FL(z - ZF, y), FR(z - ZR, y)); return (.995 - .872) * (1 - sstep(-.014, .052, d)) + .035 * bump(y - .27, .06) * sstep(.92, .7, z) * sstep(-.9, -.7, z) - .014 * bump(y - .42, .09) * sstep(.75, .5, z) * sstep(-.8, -.5, z); },
      top: (x, z) => .012 * sstep(-1.98, -2.12, z) * (1 - sstep(.70, .85, x)),
      yb: z => .215 + .085 * sstep(1.65, 2.2, z) + .10 * sstep(-1.68, -2.2, z),
      front: (x, y) => 2.135 + .065 * sstep(.585, .53, y) - .25 * Math.pow(x / .9, 3.2) - .08 * Math.max(0, y - .6) - .22 * Math.max(0, .34 - y),
      rear: (x, y) => -2.135 + .15 * Math.pow(x / .9, 4) + .045 * sstep(.975, .885, y) - .085 * sstep(.645, .60, y) + .10 * Math.max(0, .42 - y), kf: .055, kr: .035,
    });
    const cabin = (x, y, z) => { x = Math.abs(x); return smax(smax(smax((y - Hc(z) + .065 * x * x) * .9, x - (Wc(z) - .30 * (y - .93)), .07), .66 - y, .04), -1.6 - z, .05); };
    return {
      body, cabin, kc: .028, outer: [1.2, .08, 1.75, -2.6, 2.6], inner: [.5, .38, .62, -1.65, 1.6], res: { nz: 74, ns: 13, nt: 20, maxDeg: 21 }, resLow: { nz: 34, nt: 9, minLen: .06 },
      decorate(c) { decorate(c, body); }
    };
  }
};
function decorate(c, body) {
  const { S, hi, low, parts, paint } = c, above = (p, e = .012) => e - body(p[0], p[1], p[2]), ao = (p, n) => S.ao([Math.abs(p[0]), p[1], p[2]], [n[0] * Math.sign(p[0] || 1), n[1], n[2]]);
  const M = { mirror: true }, pr = (v, a, b) => S.proj(v, a, b);
  /** thin sticker panel: bilinear grid over 4 corners in a view, both signs of x allowed. side = +-1 picks the flank */
  const patch = (view, q, mat, { side = 1, lift = .0016, step = .07, col = parts } = {}) => {
    const L = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), s = low ? step * 3 : step, nu = Math.max(1, Math.ceil(Math.max(L(q[0], q[1]), L(q[3], q[2])) / s)), nv = Math.max(1, Math.ceil(Math.max(L(q[0], q[3]), L(q[1], q[2])) / s)), p = [], n = [], t = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, a = lerp(lerp(q[0][0], q[1][0], u), lerp(q[3][0], q[2][0], u), v), b = lerp(lerp(q[0][1], q[1][1], u), lerp(q[3][1], q[2][1], u), v), sg = view === 'side' ? side : a < 0 ? -1 : 1, h = pr(view, view === 'side' ? a : Math.abs(a), b); if (!h) return; const N = [h.n[0] * sg, h.n[1], h.n[2]]; p.push(V.add([h.p[0] * sg, h.p[1], h.p[2]], N, lift)); n.push(N); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; for (const f of [[a, a + 1, a + nu + 2], [a, a + nu + 2, a + nu + 1]]) { const g = V.cross(V.sub(p[f[1]], p[f[0]]), V.sub(p[f[2]], p[f[0]])); if (V.len(g) < 1e-9) continue; t.push(V.dot(g, n[f[0]]) < 0 ? [f[0], f[2], f[1]] : f); } }
    col.add({ p, n, t }, mat, { ao });
  };
  const SEVEN = [[[-.36, 1], [.38, 1], [.38, .74], [-.36, .74]], [[.04, .75], [.38, .75], [.06, 0], [-.26, 0]]], TRI = (a, b, d) => [a, b, d, d];
  // folded-paper fox, right half: [quad, material key]
  const FOX = [[TRI([.24, .40], [.86, 1], [.92, .12]), 'p'], [TRI([.52, .44], [.80, .76], [.82, .32]), 'k'], [[[0, .30], [.24, .40], [.92, .12], [.36, -.10]], 'p'], [TRI([0, .30], [.36, -.10], [0, -.62]), 'p'], [[[.92, .12], [.36, -.10], [0, -.62], [.10, -.86]], 'w'], [TRI([.26, .10], [.56, .16], [.32, -.02]), 'k'], [[[0, -.62], [.13, -.80], [.0, -.98], [.0, -.98]], 'n']];
  const fox = (view, at, s, o = {}) => FOX.forEach(([q, k], i) => { for (const m of [1, -1]) patch(view, q.map(([u, v]) => at(u * m * s, v * s)), k === 'w' ? WHITE : k === 'n' ? (o.nose ?? RED) : k === 'k' ? COAL : o.solid ?? PAINT, { ...o, lift: (o.lift ?? .003) + (k === 'k' ? .0012 : 0), step: .09, col: k === 'p' && !o.solid ? paint : parts }); });

  // ---------- openings ----------
  for (const z of [ZF, ZR]) c.arch(z, YA, RA, { yb: .24, xi: .52 });
  c.blackout(p => Math.max(poly([[-.10, 1.391], [-.38, 1.391], [-.38, .986], [-.10, .986]], .003)(p[2], p[1]), above(p, .01), .42 - p[0]));
  const ws = poly([[-.1, .835], [.42, .805], [.665, .70], [.675, .58], [.585, .175], [.32, .135], [-.1, .13]], .04); c.glaze(p => Math.max(ws(p[0], p[2]), above(p)));
  const g1 = poly([[.60, .985], [.175, 1.345], [.05, 1.385], [-.165, 1.392], [-.165, .985]], .03), g2 = poly([[-.315, 1.392], [-.76, 1.375], [-.88, 1.32], [-1.13, 1.04], [-1.12, .99], [-.315, .985]], .03);
  for (const g of [g1, g2]) c.glaze(p => Math.max(g(p[2], p[1]), above(p, .016), .40 - p[0]), { frit: .016 });
  const rw = poly([[-.1, -1.055], [.50, -1.07], [.625, -1.31], [.62, -1.375], [-.1, -1.395]], .05); c.glaze(p => Math.max(rw(p[0], p[2]), .02 - (p[1] - .98)), { frit: .024 });
  const D = [0, 0, -1], B = [0, 0, 1], F = (g, z) => p => Math.max(g(p[0], p[1]), z - p[2]), G = (g, z) => p => Math.max(g(p[0], p[1]), p[2] - z);
  /** small opening: real depth on high, a flat dark panel on low (the coarse shell cannot resolve the cut) */
  const open = (view, pts, rad, z, name, o, q) => { if (hi) return c.hole((view === 'front' ? F : G)(poly(pts, rad), z), name, o); for (const k of q) for (const m of [1, -1]) patch(view, k.map(([a, b]) => [clamp(a, 0, .80) * m, b]), { ...(o.floor.pat ? MAT.black : o.floor), cc: 0 }, { lift: view === 'front' ? .024 : .014, step: .04 }); };
  // face: narrow slot, wide mouth, corner ducts, fox-eye lamps
  open('front', [[-.1, .672], [.37, .668], [.415, .605], [-.1, .605]], .012, 1.7, 'slot', { depth: .06, dir: D, floor: MAT.mesh }, [[[0, .672], [.37, .668], [.415, .605], [0, .605]]]);
  c.hole(F(poly([[-.1, .505], [.44, .505], [.60, .37], [.565, .325], [-.1, .325]], .022), 1.7), 'mouth', { depth: .11, dir: D, floor: MAT.mesh, beadW: .010 });
  open('front', [[.665, .50], [.80, .515], [.83, .36], [.70, .335]], .018, 1.6, 'duct', { depth: .045, dir: D, floor: MAT.void }, [[[.665, .50], [.80, .515], [.83, .36], [.70, .335]]]);
  open('front', [[.455, .640], [.80, .745], [.875, .735], [.865, .640], [.79, .592], [.50, .592]], .014, 1.55, 'lamp', { depth: .07, dir: D, floor: MAT.piano, wall: MAT.black, lens: {}, floorAo: .9 }, [[[.455, .640], [.80, .745], [.79, .592], [.50, .592]], [[.80, .745], [.875, .735], [.865, .640], [.79, .592]]]);
  c.led('front', [[.50, .644], [.79, .727], [.85, .716]], { inset: hi ? .018 : -.028, dir: D, w: .015, h: .016, n: 18 });
  for (const [x, y, r] of [[.60, .628, .026], [.69, .645, .032], [.785, .662, .034]]) { const q = pr('front', x, y); if (q) c.projector(V.add(q.p, D, hi ? .036 : -.030), r, [.08, 0, 1]); }
  // bonnet louvres either side of the scoop, arch exits, rear-arch inlets
  const lv = poly([[.36, 1.42], [.58, 1.36], [.58, 1.06], [.40, 1.08]], .02); c.hole(p => Math.max(lv(p[0], p[2]), .6 - p[1]), 'louv', { depth: .045, dir: [0, -1, 0], floor: MAT.void });
  if (hi) for (let i = 0, n = 6; i < n; i++) { const z = lerp(1.11, 1.355, i / (n - 1)), a = pr('top', .385, z), b = pr('top', .575, z - .012); c.blades(1, () => V.add(a.p, [0, -1, 0], .008), () => V.add(b.p, [0, -1, 0], .008), { up: [0, .75, .66], w: .044, h: .006 }); }
  { // louvred exit bolted to the flat rear face of the front arch (too narrow for a skin cut)
    const e = y => ZF - .63 + .1746 * (y - .05) - .048; parts.add(plate([[.888, .37], [.962, .37], [.962, .62], [.95, .64], [.90, .64], [.888, .62]], -.003, .03, (x, y, k) => [x, y, e(y) + k], .003), MAT.slats, M);
  }
  // tail: ear lamps, dark centre panel, bumper inserts
  open('rear', [[.475, .675], [.55, .775], [.80, .945], [.845, .93], [.86, .675]], .014, -1.7, 'tail', { depth: .055, dir: B, floor: MAT.piano, wall: MAT.black, floorAo: .9, lens: { c: [.06, .002, .004], a: .25 } }, [[[.475, .675], [.55, .775], [.86, .775], [.86, .675]], [[.55, .775], [.80, .945], [.845, .93], [.86, .775]]]);
  const loop = (pts, ins, w, mat) => c.led('rear', hi ? pts : pts.map(([a, b]) => [Math.min(a, .785), b]), { inset: hi ? ins : -.018, dir: B, w, h: .02, mat, n: pts.length > 2 ? 26 : 5 });
  loop([[.525, .700], [.585, .770], [.80, .912], [.826, .905], [.835, .700], [.525, .700]], .014, .017, MAT.tail);
  loop([[.655, .765], [.785, .845]], .02, .03, MAT.tail); loop([[.655, .735], [.80, .735]], .024, .022, MAT.amber);
  c.hole(G(poly([[-.1, .49], [.50, .49], [.60, .40], [.58, .2], [-.1, .2]], .02), -1.7), 'valance', { depth: .05, dir: B, floor: MAT.mesh, wall: MAT.black, floorAo: .8 });
  open('rear', [[.665, .565], [.765, .562], [.765, .40], [.69, .40]], .026, -1.6, 'rduct', { depth: .06, dir: B, floor: MAT.void }, [[[.665, .565], [.765, .562], [.765, .40], [.69, .40]]]);
  const band = poly([[-.1, .885], [.52, .885], [.60, .835], [.50, .72], [.455, .665], [-.1, .665]], .012);

  // ---------- graphics (cut into the skin, so they never flicker) ----------
  const hiE = curve([[.86, .30], [.55, .42], [0, .565], [-.6, .70], [-1.1, .84], [-1.5, .91], [-1.8, .925], [-2.2, .93]], .1), side = p => p[0] < .6 ? 1 : -1, tip = z => p => p[2] - z + .22 * (p[1] - .7);
  S.cut(G(band, -1.8), 'coal'); if (!c.police) S.cut(p => Math.max(side(p), p[1] - hiE(p[2]), p[2] - .86, -1.985 - p[2]), 'coal');
  if (!c.police) S.cut(p => Math.max(side(p), p[1] - hiE(p[2]) - .058, p[2] - .80, -1.99 - p[2]), 'line'); if (!c.police) { S.cut(p => p[1] - hiE(p[2]) - .026, 'paint', ['line']); S.cut(p => p[1] - 9, 'white', ['line']); }
  const sq = (e, r) => { const g = poly([[.30 - e, .655 - e], [.30 + e, .655 - e], [.30 + e, .655 + e], [.30 - e, .655 + e]], r); return p => Math.max(side(p), g(p[2], p[1])); }; if (!c.police) { S.cut(sq(.212, .075), 'coal', ['paint', 'white', 'coal']); S.cut(sq(.194, .058), 'white', ['coal']); }
  parts.add(S.region('coal'), COAL, { mirror: true, ao }); parts.add(S.region('white'), WHITE, { mirror: true, ao });
  if (!c.police) for (const s of [1, -1]) { const zc = .30, yc = .655, a = u => zc - s * u; for (const q of SEVEN) patch('side', q.map(([u, v]) => [a(u * .31), yc - .15 + v * .30]), COAL, { side: s, lift: .0045 }); }
  if (!c.police) patch('top', [[-.27, -.235], [.27, -.235], [.27, -.745], [-.27, -.745]], WHITE, { lift: .002 }); if (!c.police) for (const q of SEVEN) patch('top', q.map(([u, v]) => [-u * .42, -.69 + v * .40]), COAL, { lift: .0035 });
  fox('rear', (u, v) => [-u, .775 + v], .098, { nose: COAL, solid: vinyl([.95, .27, .015]) });

  // ---------- bolt-ons ----------
  /** forward-facing air scoop riding on the skin */
  const scoop = (zf, zb, hw, h, { taper = .7, wall = .012, div = false } = {}) => {
    const nu = low ? 6 : 20, nt = low ? 3 : 9, prof = u => 1 - sstep(.70, 1.0, Math.abs(u)), ring = (z, k, H, dy = 0) => [...Array(nu + 1)].map((_, i) => { const u = i / nu * 2 - 1, x = u * hw * k, q = pr('top', Math.abs(x), z); return [x, q.p[1] - .006 + H * prof(u) + dy, z]; });
    const lean = .05, tilt = (r, k) => r.map(p => { const q = pr('top', Math.abs(p[0]), zf); return [p[0], p[1], p[2] + k * (p[1] - q.p[1]) / h * lean]; }), rows = [tilt(ring(zf, 1, h), 1)]; for (let i = 1; i <= nt; i++) { const t = i / nt; rows.push(ring(lerp(zf, zb, t), lerp(1, taper, t), h * (1 - sstep(.05, 1.0, t)) - (i === nt ? .012 : 0))); }
    const lo = (r, o) => face(c.loftOut(r, { closed: false, caps: false, deg: 50 }), o); paint.add(lo(rows, [0, 1, 0]), PAINT, { ao: (p, n) => .95 });
    const k = 1 - wall / hw * 1.5, in0 = tilt(ring(zf, k, h - wall), 1), in1 = ring(zf - .13, k, h - wall); paint.add(lo([rows[0], in0], [0, 0, 1]), PAINT); parts.add(lo([in0, in1], [0, -1, 0]), MAT.black, { ao: .5 }); parts.add(lo([in1, ring(zf - .13, k, 0)], [0, 0, 1]), MAT.mesh, { ao: .7 }); parts.add(lo([ring(zf, k, .0, .009), ring(zf - .13, k, 0, .009)], [0, 1, 0]), MAT.black, { ao: .5 });
    if (div) for (const x of [-hw * .3, hw * .3]) { const y = pr('top', Math.abs(x), zf).p[1]; parts.add(box([x, y + h * .46, zf - .04], [.010, h * .9, .10], .003), MAT.black); }
  };
  scoop(1.20, .845, .255, .092, { taper: .82, div: true }); scoop(.02, -.20, .15, .062, { taper: .8 });
  { // four-lamp night pod, one shell
    const yc = z => .985, sh = (w, h, z, dy) => rrect(w, h, h * .46).map(([a, b]) => [a, b + dy, z]), bend = p => [p[0], p[1] - .10 * p[0] * p[0], p[2] - .34 * p[0] * p[0]], dens = r => r.flatMap((p, i) => { const q = r[(i + 1) % r.length], n = low ? 3 : 10; return Math.abs(p[0] - q[0]) > .3 ? [...Array(n)].map((_, k) => V.mix(p, q, k / n)) : [p]; });
    const rg = [[.80, .15, 1.565, .925], [.88, .19, 1.66, .955], [.92, .205, 1.77, .972], [.92, .205, 1.795, .972], [.895, .182, 1.80, .972], [.885, .172, 1.785, .972]].map(([w, h, z, y]) => dens(sh(w, h, z, y)).map(bend));
    paint.add(c.loftOut(rg.slice(0, 5), { deg: 40 }), PAINT, { ao: (p, n) => n[1] < -.3 ? .4 : .95 }); parts.add(face(c.loftOut([rg[4], rg[5], rg[5].map(p => [p[0] * .02, .97 + (p[1] - .97) * .02, 1.785])], { caps: false, deg: 30 }), B), MAT.black, { ao: .7 });
    for (const x of [.112, .335]) { const o = bend([x, .972, 1.80]); c.projector(o, .080, V.norm([x * .45, -.03, 1]), { bezel: MAT.chrome, mat: { ...MAT.led, e: [.62, .58, .48] } }); if (hi) parts.add(box(V.add(o, [0, 0, .012]), [.012, .15, .008], .003), MAT.black, M); }
    if (hi) for (const x of [.16, .36]) parts.add(tube([[x, .90, 1.70 - .3 * x * x], [x, pr('top', x, 1.68).p[1] - .02, 1.68]], .016, 6), MAT.black, M);
  }
  // sump guard, lower lip, tow loops
  parts.add(c.loftOut([[2.10, .315, .40], [1.95, .245, .43], [1.72, .19, .44], [1.05, .185, .42]].map(([z, y, w]) => [[-w, y + .02, z], [-w * .9, y, z], [w * .9, y, z], [w, y + .02, z], [w, y + .03, z - .01], [-w, y + .03, z - .01]]), { deg: 25 }), MAT.alloy, { ao: .75 });
  if (hi) for (const x of [-.28, -.14, 0, .14, .28]) parts.add(box([x, .277, 2.018], [.05, .008, .09], .003, p => [p[0], p[1] + p[2] * .47, p[2]]), MAT.void);
  c.lip('front', .285, .305, { out: .032, x1: .80, zIn: 1.80, yAt: .36, mat: MAT.black });
  const hook = (x, y, z, r) => { const f = orient([x, y, z], [1, 0, 0]); parts.add(xf(face(lathe([[-.007, r], [.007, r], [.007, r * .58], [-.007, r * .58], [-.007, r]], low ? 8 : 18, { deg: 30 }), p => [p[0], 0, 0]), f), RED); }; hook(.47, .33, 2.13, .042); hook(.52, .36, -2.21, .042);
  // sills
  parts.add(plate([[.80, .90], [.955, .86], [.955, -.80], [.80, -.86], [.70, -.80], [.70, .86]], .205, .238, (a, b, y) => [a, y, b], .007), MAT.black, { mirror: true, ao: .7 });
  // mud flaps
  const flap = (z, x0, x1, top) => { const pl = plate([[x0, top], [x1 - .02, top], [x1, top - .06], [x1, .10], [x1 - .03, .075], [x0 + .03, .075], [x0, .10]], -.006, .006, (a, b, w) => [a, b, z + w - (top - b) * .14], .002); parts.add(pl, RED, { mirror: true, ao: (p, n) => n[2] > 0 ? .55 : .95 }); if (hi) parts.add(box([(x0 + x1) / 2, top - .035, z - .016], [x1 - x0 - .03, .022, .012], .004), MAT.gun, M); };
  flap(ZF - .47, .74, .975, .33); flap(ZR - .455, .74, .975, .36);
  // rear: twin pipe, number plate panel, diffuser fences
  for (const x of [-.50, -.36]) c.pipe(x, .335, -2.262, .056, .22, { mat: MAT.steel });
  parts.add(box([0, .565, -2.222], [.40, .135, .012], .005), COAL); parts.add(box([0, .565, -2.2285], [.375, .112, .006], .002), WHITE); if (!c.police) for (const q of SEVEN) parts.add(plate(q.map(([u, v]) => [-u * .125, .517 + v * .096]), -2.2335, -2.230, (a, b, z) => [a, b, z]), COAL);
  c.floor(z => .222 + .085 * sstep(1.65, 2.2, z) + .10 * sstep(-1.68, -2.2, z), 1.95, -2.05, z => Math.abs(z - ZF) < .52 || Math.abs(z - ZR) < .52 ? .54 : .80, MAT.matte);
  if (hi) for (const x of [.12, .27]) parts.add(plate([[-1.85, .24], [-2.13, .34], [-2.19, .33], [-2.17, .235], [-1.95, .20]], x - .006, x + .006, (a, b, w) => [w, b, a], .002), MAT.carbonLip, { mirror: true, ao: .6 });
  // axles and arms so the arches are not empty from low down
  if (hi) for (const z of [ZF, ZR]) { parts.add(tube([[.15, .33, z], [.80, .335, z]], .022, 6), MAT.steel, { mirror: true, ao: .5 }); for (const d of [-.16, .16]) parts.add(tube([[.42, .27, z + d], [.78, .25, z + d * .1]], .018, 6), MAT.gun, { mirror: true, ao: .6 }); }
  // two-deck wing
  const st = (y, z, ch, t, a, X) => (low ? [-1, -.5, 0, .5, 1] : [-1, -.75, -.5, -.25, 0, .25, .5, .75, 1]).map(u => ({ p: [u * X, y + .018 * (1 - u * u), z], c: ch, t, a }));
  c.foil(st(1.445, -1.90, .33, .062, .17, .80), PAINT, paint); c.foil(st(1.235, -1.99, .20, .045, .22, .80), MAT.carbon); parts.add(box([0, 1.518, -2.222], [1.6, .046, .010], .003, p => [p[0], p[1] + .018 * (1 - (p[0] / .8) ** 2), p[2]]), WHITE);
  const ep = [[-1.86, 1.475], [-1.92, 1.535], [-2.27, 1.565], [-2.285, 1.43], [-2.21, 1.215], [-2.10, 1.185], [-1.99, 1.195], [-1.93, 1.26]]; parts.add(plate(ep, .797, .813, (a, b, w) => [w, b, a], .003), COAL, M); paint.add(plate([[-1.885, 1.475], [-1.93, 1.525], [-2.25, 1.562], [-2.268, 1.41], [-1.93, 1.31]], .812, .8165, (a, b, w) => [w, b, a], .001), PAINT, M);
  parts.add(plate([[-1.80, 1.0], [-2.06, 1.0], [-2.07, 1.15], [-2.15, 1.245], [-2.14, 1.45], [-1.98, 1.45], [-1.96, 1.22], [-1.86, 1.10]], .425, .441, (a, b, w) => [w, b, a], .004), MAT.carbon, M); parts.add(box([.433, 1.02, -1.93], [.075, .014, .29], .005), MAT.black, M);

  // ---------- seams and trim ----------
  c.seam('side', [[.70, .925], [.735, .80], [.72, .55], [.70, .285]]); c.seam('side', [[-.24, .965], [-.25, .70], [-.24, .285]]); c.seam('side', [[-1.10, .985], [-.95, .925], [-.80, .80], [-.70, .66], [-.625, .48], [-.59, .29]]); c.seam('side', [[.70, .285], [0, .28], [-.59, .285]]);
  c.seam('top', [[0, 2.075], [.44, 2.055], [.655, 1.90], [.735, 1.62], [.745, 1.1], [.70, .80]], { smooth: false }); c.seam('top', [[.69, -1.46], [.70, -1.7], [.69, -2.05]]); if (hi) c.seam('front', [[.80, .575], [.79, .575], [.45, .572], [0, .572]]);
  if (hi) for (const z of [-.12, -.72]) { const q = pr('side', z, .885); parts.add(box(V.add(q.p, [.008, 0, 0]), [.024, .026, .15], .009), COAL, M); }
  if (hi) { for (const [x, z] of [[.50, 1.86], [.46, .95]]) { const q = pr('top', x, z); parts.add(xf(lathe([[.012, 0], [.012, .012], [-.004, .014]], 10), orient(q.p, q.n)), MAT.steel, M); } parts.add(tube([[.22, 1.44, -.78], [.22, 1.62, -.98]], .004, 5), MAT.black); }
  c.mirrorPod({ at: [.955, 1.045, .50], s: [.20, .13, .13], stalk: [[.74, .965, .56], [.84, .985, .56], [.90, 1.01, .56]] });

  // ---------- cockpit ----------
  c.finishGlass({ c: [.014, .017, .02], a: .42 }); c.cabinLiner(.97); c.interior({ y: .45, z: -.22, x: .33, dash: [.60, .905], w: .60 });
  { const y = 1.11, z = -.30, m = low ? 5 : 9, rows = []; for (let i = 0; i <= m; i++) { const a = -1.25 + i / m * 2.82, r = Math.cos(a); rows.push(circ(1, low ? 6 : 14).map(([u, v]) => [.33 + u * r * .125, y + Math.sin(a) * .135, z + v * r * .15])); } parts.add(c.loftOut(rows, { deg: 80 }), p => p[2] > z + .05 && Math.abs(p[1] - y - .01) < .045 ? { c: [.01, .01, .012], r: .08, cc: 1 } : Math.abs(p[0] - .33) < .03 ? { c: [.03, .03, .035], r: .3, cc: 1 } : { c: [.9, .45, .03], r: .3, cc: 1 });
    if (hi) parts.add(c.loftOut([[.55, .17], [.75, .2], [.90, .21], [.98, .12], [1.02, .06]].map(([yy, r]) => circ(r, low ? 5 : 10).map(([a, b]) => [.33 + a, yy, z + .02 + b * .55])), { deg: 60 }), { c: [.05, .06, .09], r: .8 }); if (hi) { parts.add(box([.33, .93, .10], [.20, .012, .26], .004, p => [p[0], p[1] - p[2] * .5, p[2]]), WHITE); for (const e of [-1, 1]) parts.add(tube([[.33 + e * .19, .89, z + .06], [.33 + e * .22, .80, z + .24], [.33 + e * .10, .92, .06]], .038, 7), { c: [.05, .06, .09], r: .8 }); } }
  const CG = { c: [.72, .73, .74], r: .45 }, T = (p, r = .019) => parts.add(tube(p, r, low ? 3 : 7), CG, { mirror: true, ao: .85 }), T0 = p => low || parts.add(tube(p, .019, low ? 4 : 7), CG, { ao: .85 });
  T([[.63, .55, -.46], [.625, .95, -.46], [.515, 1.345, -.46]]); T0([[-.52, 1.35, -.46], [0, 1.375, -.46], [.52, 1.35, -.46]]); T([[.515, 1.35, -.46], [.505, 1.345, .08], [.655, .95, .62]]); T0([[-.505, 1.345, .08], [0, 1.37, .09], [.505, 1.345, .08]]);
  T(low ? [[.50, 1.335, -.48], [.52, .93, -1.22]] : [[.50, 1.335, -.48], [.50, 1.20, -.84], [.52, .93, -1.22]]); T0([[-.5, 1.36, -.44], [.5, 1.355, .06]]); T0([[.5, 1.36, -.44], [-.5, 1.355, .06]]); if (hi) T([[.645, .93, .50], [.655, .62, -.44]]); if (hi) T0([[.5, 1.30, -.50], [-.52, .80, -.50]]);
}
