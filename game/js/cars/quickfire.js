// QUICKFIRE - blown hot rod: chopped boat-tail coupe, open engine, zoomies, skinny fronts, giant slicks, wheelie bars, parachute.
import { curve, smax, smin, sstep, poly, V, lerp, clamp, box, plate, spline, loft, sweep, tube, lathe, xf, face, circ, rrect } from './geo.js';
import { orient, outw } from './build.js'; import { Skin } from './skin.js'; import { MAT } from './materials.js';
const ZF = 1.84, ZR = -1.22, RF = .335, RR = .475, WF = .15, WR = .52, XF = .80, XR = .925, TAU = Math.PI * 2;
const M = {
  polish: { c: [.74, .75, .78], r: .17, m: 1 }, chrome: MAT.chrome, cast: { c: [.40, .41, .43], r: .42, m: 1 }, block: { c: [.045, .047, .052], r: .45, m: .3, cc: .4 }, frame: { c: [.022, .023, .026], r: .35, cc: .8 },
  red: { c: [.62, .012, .012], r: .28, m: .3, cc: 1 }, gold: { c: [.85, .52, .13], r: .25, m: 1 }, wire: { c: [.95, .30, .01], r: .45 }, belt: { c: [.02, .02, .022], r: .75 }, cream: { c: [.92, .84, .62], r: .3, cc: 1 }, canvas: { c: [.80, .74, .60], r: .85 }, strap: { c: [.70, .05, .03], r: .8 },
  slick: { c: [.030, .030, .032], r: .86 }, scrub: { c: [.052, .051, .052], r: .95 }, hotTip: { c: [.32, .24, .34], r: .24, m: 1 },
};
const DARK = [.20, .20, .22], WHITE = [1, 1, 1];
/** rounded-rectangle ring with even corners (superellipse) */
const oval = (w, h, e, n) => [...Array(n)].map((_, i) => { const a = i / n * TAU + .0001, c = Math.cos(a), s = Math.sin(a), k = 2 / e; return [Math.sign(c) * Math.abs(c) ** k * w / 2, Math.sign(s) * Math.abs(s) ** k * h / 2]; });
/** flame field: smooth union of tapered licks. lick = [[a,b,halfWidth]...] in a 2D view */
const licks = (L, k = .035) => { const S = L.map(l => spline(l, 14)); return (a, b) => { let f = 1; for (const s of S) { let m = 1; for (let i = 0; i < s.length - 1; i++) { const p = s[i], q = s[i + 1], ex = q[0] - p[0], ey = q[1] - p[1], t = clamp(((a - p[0]) * ex + (b - p[1]) * ey) / (ex * ex + ey * ey)); m = Math.min(m, Math.hypot(a - p[0] - ex * t, b - p[1] - ey * t) - lerp(p[2], q[2], t)); } f = smin(f, m, k); } return f; }; };

/** conforming local subdivision of a skin near f=0 so thin shapes cut cleanly */
function refineNear(S, f, len, passes) {
  for (; passes--;) {
    const { D, P, T } = S, v = P.map(f), key = (a, b) => a < b ? a * 1e6 + b : b * 1e6 + a, mid = new Map(), out = [];
    for (const q of T) if (q[3] === 'paint') for (let i = 0; i < 3; i++) { const a = q[i], b = q[(i + 1) % 3], e = key(a, b), l = V.len(V.sub(P[a], P[b])); if (mid.has(e) || l < len) continue; const near = Math.min(Math.abs(v[a]), Math.abs(v[b])); if (v[a] * v[b] > 0 && (near > l * .6 || [.25, .5, .75].every(t => f(V.mix(P[a], P[b], t)) * v[a] > 0))) continue; const d = V.mix(D[a], D[b], .5); if (D[a][0] < 1e-7 && D[b][0] < 1e-7) d[0] = 0; D.push(d); P.push(S.cast(d)); S.lock.push(0); mid.set(e, P.length - 1); }
    for (const [a, b, c, m] of T) {
      let t = [[a, b, c]]; for (const [i, j] of [[a, b], [b, c], [c, a]]) { const x = mid.get(key(i, j)); if (x === undefined) continue; t = t.flatMap(q => { for (let k = 0; k < 3; k++) if (q[k] === i && q[(k + 1) % 3] === j) return [[i, x, q[(k + 2) % 3]], [x, j, q[(k + 2) % 3]]]; return [q]; }); }
      for (const q of t) out.push([...q, m]);
    } S.T = out;
  }
}

/** relabel stray specks of a region that are too small to read */
function dropIslands(S, name, min) {
  const up = new Map(), root = a => { while (up.get(a) !== a) a = up.get(a); return a; }, T = S.T.filter(t => t[3] === name), area = new Map(); for (const t of T) for (const v of t.slice(0, 3)) up.has(v) || up.set(v, v);
  for (const [a, b, c] of T) { up.set(root(a), root(b)); up.set(root(c), root(b)); } for (const [a, b, c] of T) { const k = root(a); area.set(k, (area.get(k) ?? 0) + V.len(V.cross(V.sub(S.P[b], S.P[a]), V.sub(S.P[c], S.P[a]))) / 2); } for (const t of T) if (area.get(root(t[0])) < min) t[3] = 'paint';
}
/** low quality flames: each lick is a slim ribbon laid on the surface */
function ribbons(S, view, L, a1, out) {
  for (const l of L) { const s = spline(l, 7).filter(q => q[0] < 9), rows = []; for (const [i, p] of s.entries()) { const q = s[Math.min(6, i + 1)], o = s[Math.max(0, i - 1)]; let dx = q[0] - o[0], dy = q[1] - o[1]; const d = Math.hypot(dx, dy); dx /= d; dy /= d; const r = [-1, 0, 1].map(k => { let a = p[0] - dy * k * p[2], b = p[1] + dx * k * p[2]; if (view === 'side') a = Math.min(a, a1); else { a = Math.max(0, a); b = Math.min(b, a1); } const h = S.proj(view, a, b); return h && V.add(h.p, h.n, .007); }); if (r.every(Boolean)) rows.push(r); }
    if (rows.length > 1) out.add(face(loft(rows, { closed: false, caps: false, deg: 60 }), view === 'side' ? [1, 0, 0] : [0, 1, 0]), { c: DARK }, { mirror: true }); }
}

export default {
  id: 'quickfire', cls: 'street', name: 'Quickfire', tagline: 'Loud, shiny and wild', defaultColor: '#d90f1e', stats: { speed: 5, accel: 5, handling: 2 },
  dims: { length: 4.62, width: 2.37, height: 1.40, wheelbase: ZF - ZR, wheelRadius: RF },
  axles: { f: { z: ZF, x: XF, R: RF, W: WF }, r: { z: ZR, x: XR, R: RR, W: WR } },
  wheel: { R: RR, W: WR, rim: .272, concave: .15, shoulder: .03, face: M.polish, accent: M.polish, lip: MAT.chrome, caliper: [.6, .01, .01], nut: M.red,
    spokes: [{ n: 5, f: t => [lerp(.05, .262, t), 0, lerp(.075, .115, t * t), 0, .035] }],
    extra(C, { h, rr }) { // smooth slick over the grooved tread, with a pie-crust shoulder
      const lo = C.n < 1200, sg = lo ? 16 : 44, e = .004; if (!lo) C.add(face(lathe([[-h * .86, RR - .012], [-h * .80, RR + e], [-h * .5, RR + e + .001], [h * .5, RR + e + .001], [h * .80, RR + e], [h * .86, RR - .012]], sg, { deg: 60 }), p => [0, p[1], p[2]]), p => Math.abs(p[0]) < h * .6 ? M.scrub : M.slick);
      if (!lo) for (const s of [1, -1]) { const N = 96, rings = [...Array(N)].map((_, i) => { const a = i / N * TAU, k = i % 3 === 0 ? 0 : .007, c = Math.cos(a), q = Math.sin(a); return [[h * .80, RR + .003], [h * .89 + k, RR - .008 + k * .5], [h * .97, RR - .058]].map(([x, u]) => [s * x, q * u, c * u]); }); C.add(face(loft(rings, { closed: false, loop: true, caps: false, deg: 25 }), p => [p[0] * .3, p[1], p[2]]), M.slick); }
      const r0 = lerp(rr, RR, .30), r1 = lerp(rr, RR, .37), X = h * .992 + .002; C.add(face(lathe(lo ? [[X, r0], [X, r1]] : [[X - .002, r0], [X + .002, r0 + .003], [X + .002, r1 - .003], [X - .002, r1]], lo ? 16 : 44, { deg: 60 }), [1, 0, 0]), { ...M.cream, cc: 0, r: .6 });
    } },
  exhausts: [0, 1, 2, 3].flatMap(i => [1, -1].map(s => { const t = tip(i); return [t[0] * s, t[1], t[2] - .02]; })), headlights: [[.43, .70, 1.80], [-.43, .70, 1.80]],
  make() {
    // ---- chopped boat-tail cab
    const W = curve([[-1.95, .30], [-1.75, .40], [-1.4, .505], [-.95, .585], [-.45, .605], [.05, .555], [.45, .46], [.7, .42]]), H = curve([[-2.0, .56], [-1.8, .70], [-1.5, .815], [-1.1, .895], [-.7, .93], [0, .925], [.3, .90], [.7, .875]]);
    const YB = z => .235 + .10 * sstep(-.5, -1.9, z), Hc = curve([[-1.5, .74], [-1.25, .93], [-1.0, 1.10], [-.75, 1.215], [-.45, 1.27], [-.15, 1.265], [.02, 1.235], [.16, 1.10], [.34, .86], [.5, .66]], .06), Wc = curve([[-1.5, .34], [-1.1, .46], [-.5, .525], [0, .495], [.4, .41]]);
    const body = (x, y, z) => { x = Math.abs(x); const w = W(z) - .16 * Math.max(0, y - .60) ** 1.0 - .22 * Math.max(0, .42 - y) + .012 * Math.exp(-(((y - .70) / .035) ** 2)); let f = smax((y - H(z) + .42 * x * x) * .93, x - w, .13); f = smax(f, YB(z) - y, .07); f = smax(f, z - .50 + .10 * x, .05); return smax(f, (-1.90 + .22 * (y - .6) ** 2 + .35 * x * x - z) * .95, .10); };
    const cabin = (x, y, z) => { x = Math.abs(x); return smax(smax(smax((y - Hc(z) + .22 * x * x) * .9, x - (Wc(z) - .34 * (y - .92)), .10), .6 - y, .04), -1.62 - z, .05); };
    return {
      body, cabin, kc: .05, outer: [.85, .1, 1.5, -2.15, .72], inner: [.34, .40, .74, -1.45, .26], res: { nz: 46, ns: 7, nt: 14, maxDeg: 20 },
      decorate(c) { const k = kit(c); cab(c, k, body); nose(c, k); chassis(c, k); engine(c, k); headers(c, k); tail(c, k); }/*T*/
    };
  }
};
/** zoomie tip i (0 = rear cylinder .. 3 = front) */
function tip(i) { return [.735 + .018 * i, 1.03 + .052 * i, -.06 + .155 * i]; }

function kit(c) {
  const { parts, paint, low } = c, n = (a, b) => low ? b : a;
  const cyl = (p, dir, prof, mat, seg = 20, o = {}) => (o.col ?? parts).add(xf(face(lathe(prof, n(seg, Math.max(5, seg / 3 | 0)), { deg: o.deg ?? 40 }), o.in ? q => [.2, -q[1], -q[2]] : q => [q[0] * .001 + (o.fx ?? .3), q[1] * 6, q[2] * 6]), orient(p, dir)), mat, { mirror: o.mirror ?? false, ao: o.ao ?? 1 });
  const rod = (a, b, r, mat, o = {}) => { const d = V.sub(b, a), l = V.len(d), sg = n(o.seg ?? 10, 4); parts.add(outw(loft([[0, r], [l, o.r1 ?? r]].map(([x, q]) => circ(q, sg).map(([u, v]) => orient(a, d)([x, u, v]))), { deg: 50 })), mat, { mirror: o.mirror ?? true, ao: o.ao ?? .9 }); };
  const pipe = (pts, r, mat, o = {}) => parts.add(tube(o.raw ? pts : spline(pts, n(o.n ?? 14, o.ln ?? 5)), r, n(o.seg ?? 10, 4), o.o), mat, { mirror: o.mirror ?? true, ao: o.ao ?? .9 });
  const bx = (p, s, b, mat, o = {}) => (o.col ?? parts).add(box(p, s, b, o.map), mat, { mirror: o.mirror ?? false, ao: o.ao ?? .9 });
  const bolt = (p, dir, r = .008, o = {}) => { if (!low) parts.add(xf(lathe([[.006, 0], [.006, r], [-.004, r * 1.1]], 6), orient(p, dir)), M.polish, { mirror: o.mirror ?? true }); };
  /** pale pinstripe along the boundary of a skin region */
  const stripe = (S, name, w = .0045) => { for (const L of S.loops(name)) { let P = L.idx.map(i => S.P[i]); const d = .03, q = [P[0]]; P.forEach((p, i) => { if (V.len(V.sub(p, q.at(-1))) > d || (i === P.length - 1 && !L.closed)) q.push(p); }); if (q.length < 4) continue; const N = q.map(p => S.normal(p)), m = sweep(q.map((p, i) => V.add(p, N[i], .0012)), N, [[-w, 0], [0, .0012], [w, 0]], { closed: L.closed, caps: false, profClosed: false, deg: 80 }); m.p.length && parts.add(face(m, p => { let b = 9, j = 0; q.forEach((s, i) => { const l = V.len(V.sub(s, p)); if (l < b) { b = l; j = i; } }); return N[j]; }), M.cream, { mirror: true }); } };
  return { n, cyl, rod, pipe, bx, bolt, stripe };
}

function cab(c, k, body) {
  const { S, parts, paint, low } = c; if (low) { Object.assign(S, { D: [], P: [], lock: [], T: [], nz: 26, ns: 4, nt: 8 }); S.grid(); S.refine(32, .05); } const above = (p, e = .012) => e - body(...p);
  const ws = poly([[-.1, .10], [.30, .085], [.335, .13], [.335, .30], [-.1, .335]], .025); c.glaze(p => Math.max(ws(p[0], p[2]), above(p, .014), .93 - p[1]));
  const sw = poly([[.10, .955], [.02, 1.165], [-.40, 1.20], [-.66, 1.165], [-.74, .955]], .04); c.glaze(p => Math.max(sw(p[2], p[1]), above(p, .014), .33 - p[0]));
  const rw = poly([[-.1, .985], [.23, .985], [.27, 1.03], [.22, 1.12], [-.1, 1.13]], .03); c.glaze(p => Math.max(rw(p[0], p[1]), p[2] + .7, above(p, .01)));
  // flames: from the cowl along the doors, and down the deck (the view the player sees)
  const Ls = [[[.62, .60, .15], [.30, .64, .12], [-.05, .74, .045], [-.42, .80, .022], [-.80, .775, .006]], [[.6, .55, .16], [.2, .56, .09], [-.25, .60, .040], [-.70, .665, .022], [-1.12, .66, .006]], [[.6, .45, .13], [.25, .43, .07], [-.15, .44, .034], [-.50, .49, .018], [-.85, .50, .006]]], fs = c.police ? () => 1 : licks(Ls); // the police version has lettering on the doors instead
  const Ld = [[[-.0, -.95, .13], [.0, -1.2, .062], [.0, -1.48, .034], [0, -1.72, .006]], [[.16, -.95, .10], [.17, -1.15, .05], [.135, -1.36, .030], [.17, -1.60, .006]], [[.34, -.92, .10], [.33, -1.08, .05], [.29, -1.25, .028], [.315, -1.45, .006]]], fd = licks(Ld);
  const ff = p => Math.min(Math.max(fs(p[2], p[1]), .1 - p[0]), Math.max(fd(p[0], p[2]), .70 - p[1])); if (low) { if (!c.police) ribbons(S, 'side', Ls, .44, paint); ribbons(S, 'top', Ld, -1.13, paint); } else { refineNear(S, ff, .038, 4); S.cut(ff, 'flame', ['paint'], .16); dropIslands(S, 'flame', .0012);
  paint.add(S.region('flame'), { c: DARK }, { mirror: true, ao: (p, n) => S.ao(p, n) }); k.stripe(S, 'flame'); }
  if (!low) c.seam('side', [[.16, .88], [.19, .6], [.17, .31]]); if (!low) c.seam('side', [[-.80, .90], [-.84, .62], [-.80, .33]]); if (!low) c.seam('side', [[.17, .31], [-.3, .305], [-.80, .33]]);
  if (!low) c.seam('top', [[0, -1.13], [.24, -1.15], [.33, -1.3], [.26, -1.66], [0, -1.74]]);
  if (!low) { const q = S.proj('side', -.68, .80); parts.add(box(V.add(q.p, [.018, 0, 0]), [.014, .018, .11], .006), M.chrome, { mirror: true }); k.rod(V.add(q.p, [-.01, 0, .035]), V.add(q.p, [.02, 0, .035]), .008, M.chrome); }
  c.finishGlass({ c: [.015, .018, .02], a: .66 }); c.cabinLiner(.88); c.interior({ y: .40, z: -.42, x: .25, dash: [.24, .90], w: .385, scale: .92 });
}

function nose(c, k) {
  const { parts, paint, low } = c, W = curve([[1.2, .335], [1.6, .30], [1.9, .255], [2.1, .225]]), H = curve([[1.2, .845], [1.6, .815], [1.9, .775], [2.15, .72]]);
  const F = (x, y, z) => { x = Math.abs(x); let f = smax((y - H(z) + .55 * x * x) * .95, x - W(z) + .16 * Math.max(0, .5 - y) + .05 * Math.max(0, y - .6), .10); f = smax(f, .27 - y, .05); f = smax(f, 1.27 - z, .015); return smax(f, (z - (2.115 - .30 * x - .16 * Math.abs(y - .50) - .05 * (y - .5))) * .93, .05); };
  const S = new Skin({ F, outer: [.5, .15, 1.0, 1.1, 2.3], inner: [.12, .42, .64, 1.40, 1.92], ...(low ? { nz: 9, ns: 4, nt: 5, passes: 0 } : { nz: 15, ns: 6, nt: 9, passes: 1, maxDeg: 18 }) });
  const g = poly([[-.1, .705], [.12, .70], [.165, .65], [.150, .54], [.095, .41], [.045, .335], [-.1, .325]], .02); S.cut(p => Math.max(g(p[0], p[1]), 1.85 - p[2]), 'grille'); const mv = (p, d) => [p[0], p[1], p[2] - d];
  for (const L of S.loops('grille')) { const P = L.idx.map(i => S.P[i]), ct = P.reduce((s, p) => V.add(s, p, 1 / P.length), [0, 0, 0]); parts.add(face(loft(P.map(p => [p, mv(p, .07)]), { closed: false, caps: false, loop: L.closed }), p => V.sub(ct, p)), MAT.black, { mirror: true, ao: .5 }); let q = [P[0]]; P.forEach(p => V.len(V.sub(p, q.at(-1))) > (low ? .06 : .02) && q.push(p)); const N = q.map(p => S.normal(p)); parts.add(sweep(q, N, low ? circ(.009, 4) : circ(.009, 8), { closed: L.closed, deg: 70 }), M.chrome, { mirror: true }); }
  parts.add(S.region('grille', p => mv(p, .07)), MAT.void, { mirror: true, ao: .4 });
  for (let i = 0; i < k.n(9, 5); i++) { const y = lerp(.365, .672, i / k.n(8, 4)); let xm = 0; while (g(xm, y) < -.004 && xm < .3) xm += .004; const q = [0, .33, .66, 1].map(t => mv(S.proj('front', xm * t, y).p, .012)); parts.add(sweep(q, [0, 1, 0], rrect(.022, .013, .004)), M.chrome, { mirror: true, ao: .85 }); }
  const Lf = [[[2.15, .60, .17], [1.86, .62, .10], [1.62, .70, .032], [1.36, .735, .006]], [[2.15, .50, .15], [1.80, .53, .07], [1.55, .585, .030], [1.29, .60, .006]], [[2.15, .38, .12], [1.86, .40, .055], [1.62, .43, .026], [1.40, .465, .006]]], Lt = [[[0, 2.2, .14], [0, 1.95, .06], [0, 1.7, .028], [0, 1.42, .006]], [[.16, 2.1, .08], [.155, 1.85, .04], [.12, 1.68, .022], [.145, 1.48, .006]]], fl = licks(Lf, .03), ft = licks(Lt, .03);
  const ff = p => Math.min(Math.max(fl(p[2], p[1]), p[2] > 1.9 ? -1 : .03 - p[0]), Math.max(ft(p[0], p[2]), .66 - p[1])); if (low) { ribbons(S, 'side', Lf, 1.97, paint); ribbons(S, 'top', Lt, 1.97, paint); } else { refineNear(S, ff, .038, 4); S.cut(ff, 'flame', ['paint'], .16); dropIslands(S, 'flame', .001);  paint.add(S.region('flame'), { c: DARK }, { mirror: true, ao: (p, n) => S.ao(p, n) }); k.stripe(S, 'flame', .004); }
  paint.add(S.region('paint'), { c: WHITE }, { mirror: true, ao: (p, n) => S.ao(p, n) * lerp(1, .6, clamp(-n[1])) });
  // radiator + fan at the back of the nose
  k.bx([0, .56, 1.262], [.50, .44, .03], .008, M.block, { ao: .6 }); k.bx([0, .56, 1.245], [.44, .38, .012], .003, MAT.mesh, { ao: .5 });
  // chrome filler cap, bullet lamps on a bar
  k.cyl([0, .805, 1.42], [0, 1, .03], [[0, .038], [.02, .038], [.028, .03], [.034, 0]], M.chrome, 18);
  k.pipe([[.20, .54, 1.80], [.30, .56, 1.80], [.42, .60, 1.79], [.43, .64, 1.79]], .012, M.chrome, { n: 10, ln: 3 });
  k.cyl([.43, .70, 1.80], [0, 0, 1], [[-.15, 0], [-.145, .018], [-.11, .045], [-.06, .066], [0, .078], [.018, .080], [.026, .074], [.018, .068]], M.chrome, 24, { mirror: true, deg: 60 }); k.cyl([.43, .70, 1.80], [0, 0, 1], [[.016, .070], [.026, .05], [.033, .025], [.035, 0]], MAT.led, 20, { mirror: true, deg: 80, fx: 5 });
}

function chassis(c, k) {
  const { parts, paint, low } = c;
  // painted cradle panels either side of the engine tie the nose to the cab
  { const rows = []; for (let i = 0; i <= k.n(12, 4); i++) { const t = i / k.n(12, 4), z = lerp(.36, 1.32, t), x = lerp(.44, .315, t), y0 = lerp(.29, .285, t), y1 = lerp(.50, .53, t) - .05 * Math.sin(Math.PI * t); rows.push([[x - .05, y0], [x - .012, y0 + .004], [x, y0 + .03], [x + .008, (y0 + y1) / 2], [x, y1 - .02], [x - .012, y1], [x - .03, y1], [x - .045, y1 - .02]].map(([a, b]) => [a, b, z])); } paint.add(outw(loft(rows, { deg: 45 })), { c: WHITE }, { mirror: true, ao: p => .9 }); }
  k.bx([0, .245, .88], [.62, .02, .92], .006, M.frame, { ao: .4 });
  k.rod([.24, .285, 1.0], [.20, .34, 2.0], .026, M.frame); k.rod([.30, .27, -.2], [.24, .285, 1.0], .028, M.frame, { ao: .5 }); k.rod([.36, .36, -.8], [.30, .27, -.2], .028, M.frame, { ao: .5 });
  // dropped front axle, leaf spring, hairpins, steering
  k.pipe([[.0, .285, ZF], [.40, .285, ZF], [.60, .30, ZF], [.70, .335, ZF], [XF - .05, .335, ZF]], .024, M.chrome, { n: 14 }); k.rod([XF - .13, .335, ZF], [XF - .02, .335, ZF], .040, M.polish, { seg: 14 }); k.cyl([XF - .07, .335, ZF], [1, 0, 0], [[-.01, 0], [-.01, .095], [.006, .10], [.012, .09]], M.polish, 24, { mirror: true });
  for (let i = 0; i < k.n(4, 1); i++) k.pipe([[0, .395 - i * .013, ZF + .01], [.22, .385 - i * .013, ZF + .01], [.46 - i * .07, .345 - i * .010, ZF + .01]], .0065, M.frame, { seg: 6, n: 8 }); k.rod([.47, .35, ZF + .01], [.52, .29, ZF], .010, M.chrome);
  k.pipe([[.56, .315, ZF - .01], [.52, .325, 1.6], [.335, .345, 1.12]], .011, M.chrome, { n: 8 }); k.pipe([[.56, .265, ZF - .01], [.52, .285, 1.6], [.335, .325, 1.12]], .011, M.chrome, { n: 8 }); k.rod([-.66, .245, ZF - .13], [.66, .245, ZF - .13], .009, M.chrome, { mirror: false }); k.rod([.66, .245, ZF - .13], [.68, .31, ZF], .012, M.polish); k.rod([.27, .52, ZF - .06], [.50, .31, ZF - .02], .016, M.red); k.rod([.31, .485, ZF - .055], [.46, .345, ZF - .025], .021, M.chrome);
  // rear axle, chrome cover, ladder bars, coil-overs
  k.rod([-.70, RR, ZR], [.70, RR, ZR], .042, M.frame, { mirror: false, seg: 12 }); k.cyl([0, RR - .05, ZR - .02], [0, 0, -1], [[-.12, .10], [0, .15], [.05, .145], [.10, .10], [.12, .05], [.125, 0]], M.chrome, 26, { fx: 1 });
  k.rod([.57, RR - .07, ZR + .02], [.40, .285, -.30], .017, M.polish); k.rod([.57, RR + .07, ZR + .02], [.40, .285, -.30], .014, M.polish);
}

function engine(c, k) {
  const { parts, paint, low } = c, { n, bx, cyl, rod, pipe, bolt } = k, z0 = .50, z1 = 1.08, zc = (z0 + z1) / 2, L = z1 - z0;
  // block and sump
  bx([0, .43, zc], [.36, .26, L], .03, M.block, { ao: .7, map: p => [p[0] * (1 - .25 * clamp(-p[1] * 6)), p[1], p[2]] }); bx([0, .30, zc], [.24, .09, L * .9], .03, M.cast, { ao: .5 });
  // cylinder heads and finned valve covers, banked out
  const B = .80, ca = Math.cos(B), sa = Math.sin(B), bank = (o, u, v, z) => [o[0] + u * ca + v * sa, o[1] - u * sa + v * ca, z], hd = [.215, .60];
  const slab = (cu, cv, su, sv, sz, z, b, mat, ao = .9) => parts.add(xf(box([0, 0, 0], [su, sv, sz], b), ([a, e, w]) => bank(hd, cu + a, cv + e, z + w)), mat, { mirror: true, ao });
  slab(0, -.05, .19, .10, L, zc, .012, M.cast, .75); slab(-.005, .035, .155, .075, L - .02, zc, .028, M.chrome); for (let i = 0; i < n(5, 0); i++) slab(-.050 + i * .023, .075, .006, .014, L - .10, zc, .003, M.polish, .85);
  for (let i = 0; i < n(4, 0); i++) for (const u of [-.073, .068]) bolt(bank(hd, u, .012, z0 + .06 + i * .155), [sa, ca, 0], .009);
  // intake manifold, supercharger case with ribs and end plates
  bx([0, .735, zc], [.26, .10, L - .06], .02, M.cast, { ao: .7, map: p => [p[0] * (1 - p[1] * 1.5), p[1], p[2]] });
  const by = .90, bh = .235, bw = .35, bz0 = .47, bz1 = 1.03, caseR = (z, s = 1) => oval(bw * s, bh * s, 3.4, n(28, 10)).map(([a, b]) => [a, by + b, z]);
  parts.add(outw(loft([caseR(bz0), caseR(bz1)], { deg: 40 })), M.polish, { ao: p => .75 + .25 * clamp((p[1] - .8) * 5) });
  for (let i = 0; i < n(9, 4); i++) { const z = lerp(bz0 + .05, bz1 - .05, i / n(8, 3)); parts.add(outw(loft([caseR(z - .008, 1.0), caseR(z - .006, 1.06), caseR(z + .006, 1.06), caseR(z + .008, 1.0)], { caps: false, deg: 30 })), M.polish, { ao: .95 }); }
  for (const z of [bz0, bz1]) { parts.add(outw(loft([caseR(z - .012, 1.09), caseR(z + .012, 1.09)], { deg: 30 })), M.cast, { ao: .9 }); if (!low) for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + .3; bolt([Math.cos(a) * bw * .46, by + Math.sin(a) * bh * .46, z + (z > .7 ? .013 : -.013)], [0, 0, z > .7 ? 1 : -1], .008, { mirror: false }); } }
  cyl([0, by, bz1 + .01], [0, 0, 1], [[0, .10], [.05, .085], [.07, .05]], M.polish, 22);
  // drive: crank pulley, idler, top pulley, cogged belt
  const zb = 1.155, P = [[0, .435, .098], [0, by + .005, .088], [.125, .665, .038]]; for (const [x, y, r] of P) { cyl([x, y, zb], [0, 0, 1], [[-.048, r * .3], [-.048, r + .014], [-.042, r + .014], [-.040, r], [.040, r], [.042, r + .014], [.048, r + .014], [.048, r * .82], [.030, r * .74], [.030, r * .3], [.05, r * .26], [.055, 0]], r < .05 ? M.polish : M.gold, 20, { fx: 1 }); if (!low && r > .05) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; bolt([x + Math.cos(a) * r * .5, y + Math.sin(a) * r * .5, zb + .032], [0, 0, 1], .008, { mirror: false }); } }
  { const [p1, p2, id] = P, r1 = p1[2] + .006, r2 = p2[2] + .006, q = []; for (let i = 0; i <= n(12, 4); i++) { const a = Math.PI + i / n(12, 4) * Math.PI; q.push([Math.cos(a) * r1, p1[1] + Math.sin(a) * r1]); } q.push([id[0] - id[2] - .012, id[1] - .02], [id[0] - id[2] - .012, id[1] + .02]); for (let i = 0; i <= n(12, 4); i++) { const a = i / n(12, 4) * Math.PI; q.push([Math.cos(a) * r2, p2[1] + Math.sin(a) * r2]); }
    const R = q.map(([x, y]) => [x, y, zb]), m = R.length, up = R.map((p, i) => { const a = R[(i + m - 1) % m], b = R[(i + 1) % m]; return V.norm([b[1] - a[1], a[0] - b[0], 0]); }); parts.add(sweep(R, up, rrect(.074, .012, .003), { closed: true, deg: 50 }), M.belt, { ao: .95 });
  }
  // injector hat: big forward-facing scoop with three red butterflies
  const hy = 1.01, st = [[.46, .26, .12, .065], [.52, .34, .20, .105], [.68, .40, .27, .142], [.88, .445, .31, .168], [1.02, .47, .33, .180], [1.085, .475, .335, .184]], sh = (z, w, h, cy, s = 0) => oval(w - s, h - s, 3.6, n(32, 12)).map(([a, b]) => [a, hy + cy + b + .03, z + (b > 0 ? b * -.0 : 0)]);
  bx([0, 1.045, .77], [.27, .075, .50], .012, M.cast, { ao: .75, map: p => [p[0], p[1] + (p[1] > 0 ? .12 * p[2] : 0), p[2]] });
  paint.add(outw(loft(st.map(s => sh(...s)), { deg: 50 })), { c: WHITE }, { ao: .95 });
  { const [z, w, h, cy] = st.at(-1), A = sh(z - .002, w + .012, h + .012, cy), B2 = sh(z + .016, w + .012, h + .012, cy), D = sh(z + .018, w - .02, h - .02, cy), E2 = sh(z + .003, w - .035, h - .035, cy), mid = hy + cy + .03; parts.add(outw(loft([A, B2, D, E2], { deg: 50 })), M.chrome); parts.add(face(loft([E2, E2.map(p => [0, mid, p[2]])].map(r => r.map(p => [p[0], p[1], p[2] + .0025])), { caps: false }), [0, 0, 1]), MAT.void, { ao: .6 });
    for (const x of [-.138, 0, .138]) { cyl([x, mid, z + .006], [0, 0, 1], [[0, .067], [.014, .067], [.016, .060], [.004, .056]], M.chrome, 22); cyl([x, mid, z + .012], [0, .42, .9], [[0, .055], [.004, .055], [.005, 0]], M.red, 20, { fx: 3 }); } rod([-.215, mid, z + .020], [.215, mid, z + .020], .005, M.gold, { mirror: false }); }
  // fuel lines, plug leads, magneto
  if (!low) { for (let i = 0; i < 4; i++) { const z = .58 + i * .135; pipe([[.13, hy + .055, z + .05], [.20, hy + .02, z + .05], [.21, .90, z + .03], [.15, .78, z]], .0055, i % 2 ? M.red : M.polish, { seg: 5, n: 9 }); cyl([.13, hy + .055, z + .05], [1, .2, 0], [[0, .011], [.02, .011], [.022, .006]], M.gold, 8, { mirror: true }); }
    for (let i = 0; i < 4; i++) { const z = .56 + i * .14; pipe([[.03, .85, .44], [.12, .80, .45 + i * .01], [.20, .74, .50 + i * .05], [.27, .72, z - .03], [.335, .635, z]], .0062, M.wire, { seg: 5, n: 10 }); rod([.335, .635, z], [.30, .60, z], .010, MAT.black, { seg: 7 }); } }
  cyl([0, .74, .44], [0, 1, 0], [[0, .045], [.09, .045], [.095, .055], [.13, .055], [.14, .04], [.145, 0]], M.red, 16);
}

function headers(c, k) {
  const { parts, low } = c, { n, bx } = k; bx([.345, .50, .79], [.022, .06, .56], .006, M.cast, { mirror: true, ao: .7 });
  for (let i = 0; i < 4; i++) {
    const z = .57 + i * .147, t = tip(i), r = .036, d = V.norm([.10, .62, -.78]), pts = spline([[.34, .50, z], [.43, .485, z], [.56 + .012 * i, .53, z - .03], [.66 + .015 * i, .68, z - .16], V.add(t, d, -.16), t], n(15, 6)); const seg = n(12, 5);
    parts.add(tube(pts, r, seg, { caps: false }), p => { const u = clamp((V.len(V.sub(p, [.34, .5, z])) - .55) / .3); return { c: [lerp(.86, .62, u), lerp(.86, .50, u), lerp(.86, .52, u)], r: lerp(.07, .16, u), m: 1 }; }, { mirror: true, ao: p => clamp(.55 + (p[1] - .45) * 1.2, .5, 1) });
    const T = V.norm(V.sub(pts.at(-1), pts.at(-2))), f = orient(t, T), put = (pr, m, dr, ao) => parts.add(xf(face(lathe(pr, seg, { deg: 50 }), dr), f), m, { mirror: true, ao }); put([[-.004, r], [.004, r + .003], [.006, r - .002], [.002, r - .005]], M.chrome, q => [.6, q[1], q[2]], 1); put([[.002, r - .005], [-.07, r - .007]], { ...MAT.gun, c: [.06, .05, .05] }, q => [0, -q[1], -q[2]], .5); put([[-.07, r - .007], [-.07, 0]], MAT.hot, [1, 0, 0], .4);
    if (!low) parts.add(xf(face(lathe([[-.006, r + .016], [.006, r + .016], [.006, r]], 12), q => [.3, q[1], q[2]]), orient([.362, .498, z], [1, 0, 0])), M.polish, { mirror: true });
  }
}

function tail(c, k) {
  const { parts, low, S } = c, { cyl, rod, pipe, bx, n } = k;
  // big round lamps
  const lamp = (x, y, r) => { const q = S.proj('rear', x, y); if (!q) return; const p = [x, y, -1.935], d = [0, .02, -1]; cyl(p, d, [[-.20, r * .5], [-.12, r * .85], [-.04, r + .006], [.034, r + .012], [.044, r + .006], [.040, r - .004]], M.chrome, 26, { mirror: true, deg: 60 }); cyl(p, d, [[.036, r - .003], [.044, r * .8], [.048, r * .62]], MAT.tail, 24, { mirror: true, deg: 80, fx: 4 }); cyl(p, d, [[.048, r * .62], [.054, r * .56], [.052, r * .42]], M.chrome, 20, { mirror: true, fx: 2 }); cyl(p, d, [[.050, r * .42], [.060, r * .25], [.063, 0]], MAT.tail, 18, { mirror: true, deg: 80, fx: 5 }); };
  lamp(.255, .60, .078);
  // parachute pack
  parts.add(outw(loft([[-1.86, .8], [-1.90, .96], [-1.96, 1], [-2.05, 1], [-2.10, .93], [-2.125, .72]].map(([z, s]) => oval(.25 * s, .25 * s, 4, n(28, 10)).map(([a, b]) => [a, .66 + b, z])), { deg: 60 })), M.canvas, { ao: p => clamp(.6 + (p[1] - .5) * 2) }); for (const x of [.065]) bx([x, .66, -2.0], [.026, .262, .262], .012, M.strap, { mirror: true }); bx([0, .66, -2.128], [.10, .05, .012], .005, M.strap); rod([.0, .79, -2.0], [0, .83, -2.0], .012, M.chrome, { mirror: false });
  // wheelie bars
  rod([.21, RR - .12, ZR - .02], [.17, .125, -2.36], .018, M.chrome); rod([.21, RR + .02, ZR - .02], [.17, .145, -2.34], .015, M.chrome); rod([-.17, .135, -2.34], [.17, .135, -2.34], .014, M.chrome, { mirror: false }); rod([.19, .27, -1.80], [.186, .345, -1.80], .010, M.chrome); rod([-.186, .30, -1.80], [.186, .30, -1.80], .010, M.chrome, { mirror: false });
  cyl([.20, .125, -2.36], [1, 0, 0], [[-.028, .03], [-.026, .062], [-.018, .070], [.018, .070], [.026, .062], [.028, .03]], M.slick, 20, { mirror: true, fx: .01 }); cyl([.222, .125, -2.36], [1, 0, 0], [[0, .042], [.008, .036], [.010, 0]], M.red, 14, { mirror: true, fx: 2 });
}
