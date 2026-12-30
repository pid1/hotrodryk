// Assembles a car design into merged geometries: paint, parts (uber material), glass.
import { Collector, V, clamp, lerp, sstep, smin, smax, loft, sweep, box, plate, rrect, circ, lathe, xf, face, spline, creased, poly, flip, tube } from './geo.js';
import { Skin } from './skin.js'; import { MAT } from './materials.js';
/** extra(c): equipment added after the design's own parts; police: designs leave out what the police version replaces */
export function assemble(def, low, { extra, police = false } = {}) {
  const d = def.make(), paint = new Collector(), parts = new Collector(), turret = new Collector(), glass = new Collector(), hi = !low, F = (x, y, z) => smin(d.body(x, y, z), d.cabin(x, y, z), typeof d.kc === 'function' ? d.kc(z) : d.kc ?? .04);
  const S = new Skin({ F, outer: d.outer, inner: d.inner, ...(low ? { nz: 38, ns: 6, nt: 10, passes: 1, maxDeg: 27, minLen: .035, ...d.resLow } : { nz: 84, ns: 13, nt: 23, maxDeg: 15, ...d.res }) }), voids = [], ao = (p, n) => S.ao(p, n);
  const lit = (p, n) => S.ao(p, n) * lerp(1, .55, clamp((-n[1] - .1)) * clamp(1 - p[1]));
  const c = {
    S, F, paint, parts, glass, hi, low, d, def, MAT, voids, V, police,
    /** a part that can aim: returns add(mesh, mat, opts) with coordinates relative to the pivot `at`, +z along the barrel. Own mesh on high; on low it is merged into the car in its resting pose */
    mount(at, pitch, nozzle) { c.mounted = { at, pitch, nozzle }; const s = Math.sin(pitch), k = Math.cos(pitch), f = ([x, y, z]) => [at[0] + x, at[1] + y * k + z * s, at[2] + z * k - y * s]; return (m, mat, o) => low ? parts.add(xf(m, f), mat, o) : turret.add(m, mat, o); },
    loftOut: (rows, o) => outw(loft(rows, { deg: 40, ...o })),
    proj: (v, a, b) => S.proj(v, a, b),
    /** clean surface points along a polyline given in a view */
    trace(view, pts, n, smoothIt = true) { const q = smoothIt ? spline(pts, n) : resample(pts, n); return q.map(([a, b]) => S.proj(view, a, b)).filter(Boolean); },
    /** panel gap: thin dark ribbon riding on the surface */
    seam(view, pts, o = {}) {
      const n = low ? Math.min(o.n ?? 10, 10) : o.n ?? 36, tr = c.trace(view, pts, n, o.smooth ?? true), w = (o.w ?? .0075) / 2, runs = [[]]; for (const q of tr) { if (voids.some(f => f(q.p) < .004) || (o.where && !o.where(q.p))) { if (runs.at(-1).length) runs.push([]); } else runs.at(-1).push(q); }
      for (const r of runs) if (r.length > 1) { const rings = r.map((q, i) => { const T = V.norm(V.sub(r[Math.min(r.length - 1, i + 1)].p, r[Math.max(0, i - 1)].p)), s = V.norm(V.cross(T, q.n)), up = o.h ?? .0022; return [V.add(V.add(q.p, s, -w), q.n, up), V.add(V.add(q.p, s, w), q.n, up)]; }); const m = loft(rings, { closed: false, caps: false, deg: 60 }); m.n = m.n.map(() => null); const all = r.flatMap(q => [q, q]); m.p.forEach((p, i) => { let b = 1e9; for (const q of r) { const l = V.len(V.sub(p, q.p)); if (l < b) { b = l; m.n[i] = q.n; } } }); for (const t of m.t) { const g = V.cross(V.sub(m.p[t[1]], m.p[t[0]]), V.sub(m.p[t[2]], m.p[t[0]])); if (V.dot(g, m.n[t[0]]) < 0) [t[1], t[2]] = [t[2], t[1]]; } parts.add(m, o.mat ?? MAT.seal, { mirror: o.mirror ?? true, ao: o.ao ?? .5 }); }
    },
    /** cut an opening and give it depth */
    hole(f, name, o = {}) {
      const depth = low && !o.lens ? Math.min(o.depth ?? .06, .06) : o.depth ?? .06, dir = o.dir ?? null; S.cut(f, name, o.from); voids.push(f); const dn = dir && V.norm(dir), move = (p, n, k) => { if (!dir) return V.add(p, n, -depth * k); const f = clamp(-V.dot(n, dn) * 1.5 - .1); return V.add(V.add(p, dir, depth * k * f), n, -depth * k * (1 - f) * .7); };
      for (const L of S.loops(name)) { const id = L.idx, rows = id.map(i => { const p = S.P[i], n = S.normal(p); return [p, move(p, n, .12), move(p, n, 1)]; }), ctr = id.reduce((s, i) => V.add(s, S.P[i], 1 / id.length), [0, 0, 0]); if (!L.closed) ctr[0] = 0; const m = face(loft(rows, { closed: false, caps: false, loop: L.closed, deg: 50 }), p => V.sub(ctr, p)); parts.add(m, o.wall ?? MAT.piano, { mirror: true, ao: p => { let b = 9; for (let i = 0; i < id.length; i += 2) b = Math.min(b, V.len(V.sub(p, S.P[id[i]]))); return clamp(.75 - .6 * b / depth, .14, 1); } });
        if (o.bead !== false && hi) c.bead(L, o.bead ?? MAT.piano, o.beadW ?? .006); }
      if (o.floor !== null) parts.add(S.region(name, (p, n) => move(p, n, 1)), o.floor ?? MAT.void, { mirror: true, ao: o.floorAo ?? .45 });
      if (o.lens) glass.add(S.region(name), { c: o.lens.c ?? [.01, .01, .012], a: o.lens.a ?? .1 }, { mirror: true });
      if (!o.keep) S.T = S.T.filter(t => t[3] !== name); return c;
    },
    /** rounded trim bead along a boundary loop */
    bead(L, mat, w = .006, lift = .4) { let P = L.idx.map(i => S.P[i]); { const q = [P[0]]; for (let i = 1; i < P.length; i++) { const k = i === P.length - 1 && !L.closed, l = V.len(V.sub(P[i], q.at(-1))), a = i < P.length - 1 ? V.dot(V.norm(V.sub(P[i], q.at(-1))), V.norm(V.sub(P[i + 1], P[i]))) : 1; if (k || l > .085 || (l > .012 && a < .975)) q.push(P[i]); } P = q; } const N = P.map(p => S.normal(p)); const m = sweep(P, N, [[-w, -w * .3], [-w * .55, w * lift], [w * .55, w * lift], [w, -w * .3]], { closed: L.closed, caps: false, profClosed: false, deg: 75 }); parts.add(face(m, p => { let b = 9, k = 0; P.forEach((q, i) => { const l = V.len(V.sub(q, p)); if (l < b) { b = l; k = i; } }); return N[k]; }), mat, { mirror: true, ao: .8 }); },
    /** flush glazing: black ceramic border + tinted glass set into the shell */
    glaze(f, o = {}) {
      const fr = o.frit ?? .022; S.cut(f, 'frit', o.from ?? ['paint', 'frit']); S.cut(p => f(p) + fr, 'glass', ['frit']); voids.push(f);
      return c;
    },
    /** gloss-black canopy / pillar panels around the glass */
    blackout(f) { S.cut(f, 'frit'); voids.push(f); },
    finishGlass(tint = { c: [.012, .015, .018], a: .72 }) { parts.add(S.region('frit'), { ...MAT.piano, r: .12 }, { mirror: true, ao }); glass.add(S.region('glass', (p, n) => V.add(p, n, -.002)), tint, { mirror: true, ao: (p, n) => Math.max(.5, S.ao(p, n)) }); if (hi) for (const L of S.loops('frit')) c.bead(L, MAT.seal, .005, .15); },
    /** wheel arch: circular cut, rolled lip, liner and inner wall. xi = inner wall, tub(z) = height under which the lip is carbon, ri = radius factor of the liner there (<1 keeps it under a low bonnet) */
    arch(zw, yw, R, o = {}) {
      const xi = o.xi ?? .5, ri = o.ri ?? 1, f = p => { if (p[0] < xi - .03) return 1; const r = Math.hypot(p[2] - zw, p[1] - yw) - R; return r < .05 && p[1] > yw + .1 ? Math.max(r, (.2 - S.normal(p)[0]) * .1) : r; }; /* only the outer side: never the inner slope of a fender */ S.cut(f, 'arch', ['paint']); voids.push(f); S.T = S.T.filter(t => t[3] !== 'arch');
      const n = low ? 10 : 40, yb = o.yb ?? .1, a = Math.asin(clamp((yb - yw) / R, -1, 1)), pts = []; for (let i = 0; i <= n; i++) { const t = lerp(a, Math.PI - a, i / n), z = zw + Math.cos(t) * R, y = yw + Math.sin(t) * R, q = S.proj('side', z, y); if (q) pts.push({ p: q.p, n: q.n, r: [0, -Math.sin(t), -Math.cos(t)] }); }
      const lipP = o.lip ?? [[-.001, 0], [.003, .004], [.009, .005], [.014, .001], [.015, -.012]], mk = (pr, m, col, A, P = pts) => { if (P.length < 2) return; const g = face(loft(P.map(q => pr.map(([u, v]) => V.add(V.add(q.p, q.r, u), [1, 0, 0], v))), { closed: false, caps: false, deg: 45 }), p => [.6, -(p[1] - yw), -(p[2] - zw)]); col.add(g, m, { mirror: true, ao: A }); };
      if (o.tub) { /* the lip turns carbon where it crosses the tub line */ let i0 = pts.findIndex(q => q.p[1] > o.tub(q.p[2])), i1 = pts.length - 1; while (i1 > 0 && pts[i1].p[1] <= o.tub(pts[i1].p[2])) i1--; i0 = Math.max(0, i0); mk(lipP, { c: [1, 1, 1] }, paint, .82, pts.slice(i0, i1 + 1)); mk(lipP, MAT.carbonLip, parts, .8, pts.slice(0, i0 + 1)); mk(lipP, MAT.carbonLip, parts, .8, pts.slice(i1)); } else mk(lipP, o.mat ?? { c: [1, 1, 1] }, o.mat ? parts : paint, .82); const e = lipP.at(-1); mk([e, [e[0], e[1] - .05]], MAT.black, parts, .5);
      const g = face(loft(pts.map(q => { const z0 = V.add(V.add(q.p, q.r, e[0]), [1, 0, 0], e[1] - .05); return [z0, [xi, yw + (z0[1] - yw) * ri, zw + (z0[2] - zw) * ri], [xi, yw - .1, zw]]; }), { closed: false, caps: false, deg: 30 }), p => [.8, -(p[1] - yw), -(p[2] - zw)]); parts.add(g, MAT.void, { mirror: true, ao: .4 });
      if (o.clad) { const w = o.clad; mk([[-w, .002], [-w, w * .16 + .004], [-w * .8, w * .3], [-.0, w * .36], [.012, w * .3], [.016, 0]], MAT.clad, parts, .9); }
    },
    /** lit light-guide following the surface */
    led(view, pts, o = {}) { const n = low ? Math.max(3, Math.ceil((o.n ?? 26) / 3)) : o.n ?? 26, q = o.raw ? null : c.trace(view, pts, n, o.smooth ?? false); const P = o.raw ? pts : q.map(k => V.add(k.p, o.dir ?? k.n, o.dir ? o.inset ?? .03 : -(o.inset ?? .03))), N = o.raw ? o.up : q.map(k => k.n); if (P.length < 2) return; if (low && o.raw && P.length > 9) { const k = Math.ceil(P.length / 9); pts = P.filter((_, i) => i % k === 0 || (!o.closed && i === P.length - 1)); } parts.add(sweep(low && o.raw ? pts : P, N, low ? rrect(o.w ?? .014, o.h ?? .014, .001).filter((_, i) => i % 2 === 0) : rrect(o.w ?? .014, o.h ?? .014, .004), { deg: 40, scale: o.scale, closed: o.closed, caps: !o.closed }), o.mat ?? MAT.drl, { mirror: o.mirror ?? true }); },
    /** projector lamp: bezel ring, emissive lens dome */
    projector(p, r, dir = [0, 0, 1], o = {}) {
      const f = orient(p, dir); const put = (m, k, A) => parts.add(xf(m, f), k, { mirror: o.mirror ?? true, ao: A }); if (hi) put(face(lathe([[-.02, r * 1.25], [.006, r * 1.25], [.004, r * 1.05], [-.012, r]], low ? 6 : 18), q => [1, q[1], q[2]]), o.bezel ?? MAT.chrome, .8); put(face(lathe([[-.012, r], [.002, r * .8], [.008, r * .45], [.01, 0]], low ? 6 : 18, { deg: 80 }), [1, 0, 0]), o.mat ?? MAT.led);
    },
    /** exhaust pipe pointing back (-z) with hot glowing throat */
    pipe(x, y, z, r, len, o = {}) { const k = o.lip ?? .89, f = orient([x, y, z], o.dir ?? [0, .04, -1]), put = (pr, k, dr, A) => parts.add(xf(face(lathe(pr, low ? 8 : 24, { deg: 40 }), dr), f), k, { mirror: x > 0, ao: A }); put([[-len, r], [-.012, r], [0, r * .985], [.003, r * .94], [0, r * k]], o.mat ?? MAT.ti, q => [.2, q[1], q[2]]); put([[0, r * k], [-Math.min(.05, len * .4), r * (k - .05)]], { ...MAT.gun, c: [.05, .045, .045] }, q => [0, -q[1], -q[2]], .45); put([[-Math.min(.05, len * .4), r * (k - .05)], [-Math.min(.05, len * .4), 0]], MAT.hot, [1, 0, 0], .3); },
    /** aerofoil along explicit stations [{p:[x,y,z] leading edge, c chord, t thickness, a pitch}] */
    foil(st, mat, col = parts, o = {}) { const n = low ? 3 : 9, up = [], dn = []; for (let i = 0; i <= n; i++) { const u = .5 - .5 * Math.cos(Math.PI * i / n), th = .6 * (1.4845 * Math.sqrt(u) - .63 * u - 1.758 * u * u + 1.4215 * u ** 3 - .5075 * u ** 4) * 1.6; up.push([u, th]); dn.push([u, -th * .55]); } const pr = [...up, ...dn.slice(1, -1).reverse()]; const m = loft(st.map(s => pr.map(([u, v]) => { const a = s.a ?? 0, b = s.b ?? 0, uu = u * s.c, vv = v * s.t * 1.0; const y = vv * Math.cos(a) + uu * Math.sin(a), z = -(uu * Math.cos(a) - vv * Math.sin(a)); return [s.p[0] - y * Math.sin(b), s.p[1] + y * Math.cos(b), s.p[2] + z]; })), { deg: 40 }); col.add(outw(m), mat, { mirror: o.mirror ?? false, ao: o.ao ?? 1 }); },
    /** flat floor sheet; leave hw out to get c.under() instead */
    floor(y, z0, z1, hw, mat = MAT.matte) { if (!hw) return c.under({ z0, z1, mat }); const rows = []; for (let i = 0; i <= 16; i++) { const z = lerp(z0, z1, i / 16); rows.push([[0, y(z), z], [hw(z), y(z), z]]); } parts.add(face(loft(rows, { closed: false, caps: false }), [0, -1, 0]), mat, { mirror: true, ao: .3 }); },
    /** front lip / splitter. The blade grows out of the bumper: a fillet starts ON the body surface, runs out to a rounded edge and the flat underside
     *  goes back to zIn, so there is never daylight above it. y0..y1 thickness, out = reach (tapers off at the corners), yAt = height where the plan shape is read */
    lip(view, y0, y1, { out = .05, x1 = .9, zIn, yAt = .17, mat = MAT.carbonLip, end, taper = .75 } = {}) {
      const n = low ? 7 : 24, e = [], R = [], th = y1 - y0; for (let i = 0; i <= n; i++) {
        const t = i / n, x = x1 * Math.sin(t * Math.PI / 2), q = S.proj(view, x, yAt); if (!q) continue; const nn = V.norm([i ? q.n[0] : 0, 0, q.n[2]]), o = out * (1 - taper * sstep(.7, 1, t));
        let a = q; for (let y = y1 + .015; y < yAt; y += .01) { const k = S.proj(view, x, y); if (k && Math.abs(k.n[1]) < .55 && V.len(V.sub(k.p, q.p)) < .16) { a = k; break; } }
        const A = V.add(a.p, nn, -.014), E = V.add(q.p, nn, o), yA = a.p[1] + .006, P = (k, y, d = 0) => [Math.max(0, lerp(A[0], E[0], k) + nn[0] * d), y, lerp(A[2], E[2], k) + nn[2] * d]; if (!i) A[0] = E[0] = 0;
        R.push(low ? [P(0, yA), P(.7, y1), P(1, y1 - th * .4), P(.93, y0), P(0, y0, -.03)] : [P(0, yA), P(.3, y1 + (yA - y1) * .34), P(.62, y1 + (yA - y1) * .07), P(.93, y1), P(.985, y1 - th * .18), P(1, y1 - th * .45), P(.985, y0 + th * .2), P(.92, y0), P(0, y0, -.03)]); const m = P(.4, y0); e.push([m[0], m[2]]); }
      if (e.length < 2) return; e[0][0] = -.0005; parts.add(outw(loft(R, { deg: 42 })), mat, { mirror: true, ao: .8 }); const s = view === 'front' ? 1 : -1, zi = zIn ?? e.at(-1)[1] - s * .1;
      parts.add(plate([...e, ...(end ?? []), [Math.max(.05, e.at(-1)[0] - .2), zi], [-.0005, zi]], y0 + .0015, y0 + Math.min(.012, th * .6), (a, b, w) => [a, w, b]), mat, { mirror: true, ao: .5 });
    },
    /** height of the body's own underside at (x,z), or null */
    belly(x, z) { for (let y = -.02; y < .9; y += .015) if (F(x, y, z) < 0) { let a = y - .015, b = y; for (let k = 0; k < 12; k++) { const m = (a + b) / 2; F(x, m, z) < 0 ? b = m : a = m; } return b; } return null; },
    /** underbody that follows the body's own underside, so it always meets the shell and never hangs out. Wheel wells are left free (half width xi). xs = fractions of the half width */
    under({ z0, z1, xi = .5, R = .43, mat = MAT.carbon, xs = [0, .25, .5, .75, 1], nz = 30, lift = .003, ao = .35 }) {
      const X = low ? [0, .6, 1] : xs, N = low ? 12 : nz, zs = [...Array(N + 1)].map((_, i) => lerp(z0, z1, i / N)); for (const a of [def.axles.f, def.axles.r]) for (const k of [-R - .002, -R + .002, R - .002, R + .002]) if ((a.z + k - z0) * (a.z + k - z1) < 0) zs.push(a.z + k); zs.sort((a, b) => (b - a) * Math.sign(z0 - z1)); const rows = []; let ph = 0;
      for (const z of zs) { const wh = Math.abs(z - def.axles.f.z) < R || Math.abs(z - def.axles.r.z) < R; let h = wh ? xi : 1.3; for (; h > .1; h -= .02) { const y = c.belly(h, z); if (y !== null && S.normal([h, y, z])[1] < -.75) break; } if (!wh) { if (h < ph * .6) continue; ph = h; } /* past the end of the underside */ const r = X.map(k => { const y = c.belly(h * k, z); return y === null ? null : [h * k, y + lift, z]; }); if (r.every(Boolean)) rows.push(r); }
      if (rows.length > 1) parts.add(face(loft(rows, { closed: false, caps: false, deg: 40 }), [0, -1, 0]), mat, { mirror: true, ao });
    },
    /** make part of the painted shell another material, perfectly flush (carbon sills, two-tone roof ...). f(p)<0 = inside */
    panel(f, mat, o = {}) { const nm = o.name ?? 'panel' + (c.np = (c.np ?? 0) + 1); S.cut(f, nm, o.from); parts.add(S.region(nm, o.lift ? (p, n) => V.add(p, n, o.lift) : undefined), mat, { mirror: true, ao: o.ao ?? lit }); if (o.gap !== false && hi) for (const L of S.loops(nm)) { let r = []; const end = () => { if (r.length > 2) c.bead({ idx: r, closed: false }, MAT.seal, o.gapW ?? .004, .3); r = []; }; for (const i of L.idx) Math.abs(f(S.P[i])) < 5e-3 ? r.push(i) : end(); end(); } S.T.forEach(t => { if (t[3] === nm) t[3] = nm + '*'; }); return c; },
    /** closed profile carried along a line on the surface; prof(t, p) -> [[u outwards, v up] ...], start and end it at negative u so it is rooted in the body */
    rail(view, pts, prof, mat = MAT.carbonLip, o = {}) { const q = c.trace(view, pts, low ? o.nl ?? 5 : o.n ?? 16, o.smooth ?? true); if (q.length < 2) return; parts.add(outw(loft(q.map((k, i) => { const nn = V.norm([k.n[0], 0, k.n[2]]); return prof(i / (q.length - 1), k.p).map(([u, v]) => { const p = V.add(k.p, nn, u); return [p[0], p[1] + v, p[2]]; }); }), { deg: o.deg ?? 40 })), mat, { mirror: o.mirror ?? true, ao: o.ao ?? .8 }); },
    /** seats, dash, wheel, driver. y = seat base height, z = hip point */
    interior({ y, z, x = .36, driver = true, dash = [.95, .62], w = .62, belt = .74, scale = 1 }) {
      const s = scale, seat = sx => { const L = (pts, wd, th) => loft(pts.map(([yy, zz, k]) => rrect(wd * k, th, .03).map(([a, b]) => [sx + a, yy, zz + b])), { deg: 50 }); parts.add(outw(L([[y, z - .02, .9], [y + .2, z - .1, 1], [y + .42 * s, z - .2, .96], [y + .55 * s, z - .24, .7], [y + .58 * s, z - .245, .42], [y + .72 * s, z - .27, .4], [y + .75 * s, z - .27, .3]], .46, .13)), MAT.seat, { ao: .8 }); parts.add(box([sx, y - .02, z + .2], [.46, .14, .5], .04), MAT.seat, { ao: .6 }); if (hi) for (const e of [-1, 1]) parts.add(box([sx + e * .2, y + .28, z - .1], [.06, .4, .16], .025), { c: [.3, .02, .02], r: .6 }, { ao: .7 }); };
      seat(x); seat(-x); parts.add(box([0, dash[1] - .06, dash[0] - .16], [w * 2, .16, .36], .05, p => [p[0], p[1] - p[2] * .1, p[2]]), MAT.black, { ao: .6 }); parts.add(box([0, y - .02, z + .1], [.2, .2, .9], .03), MAT.black, { ao: .5 }); parts.add(box([0, y - .1, z + .1], [w * 2, .03, 1.7], .01), MAT.void); parts.add(box([0, y + .2, z - .42], [w * 2, .55, .05], .02), MAT.void);
      if (hi) { const R = .165, cz = dash[0] - .36, cy = dash[1] - .02, wh = [...Array(20)].map((_, i) => { const a = i / 20 * 6.2832; return [-x + Math.cos(a) * R, cy + Math.sin(a) * R * .92, cz + Math.sin(a) * R * .3]; }); parts.add(sweep(wh, [0, .3, -.95], circ(.014, 6), { closed: true, deg: 70 }), MAT.black); parts.add(box([-x, cy, cz + .02], [.3, .05, .03], .01), MAT.gun); parts.add(box([-.0, dash[1] + .02, dash[0] - .33], [.2, .07, .012], .004), { c: [.01, .02, .03], r: .2, e: [.02, .1, .16], ch: 3 }); }
      if (driver) { const hy = y + .66 * s, hz = z - .08, h = []; const m = low ? 5 : 9; for (let i = 0; i <= m; i++) { const a = -1.25 + (i / m) * (1.57 + 1.25), r = Math.cos(a); h.push(circ(1, low ? 6 : 14).map(([u, v]) => [-x + u * r * .125, hy + Math.sin(a) * .135, hz + v * r * .15])); } parts.add(outw(loft(h, { deg: 80 })), (p) => p[2] > hz + .05 && Math.abs(p[1] - hy - .01) < .045 ? { c: [.01, .01, .012], r: .08, cc: 1 } : Math.abs(p[0] + x) < .03 ? { c: [.9, .12, .03], r: .3, cc: 1 } : { c: [.85, .85, .85], r: .3, cc: 1 }); parts.add(outw(loft([[y + .1, .17], [y + .3, .2], [y + .45, .21], [y + .53, .12], [y + .57, .06]].map(([yy, r]) => circ(r, low ? 5 : 10).map(([a, b]) => [-x + a, yy, z - .06 + b * .55])), { deg: 60 })), { c: [.45, .02, .02], r: .8 }); if (hi) for (const e of [-1, 1]) parts.add(tube([[-x + e * .19, y + .44, z - .02], [-x + e * .24, y + .3, z + .2], [-x + e * .13, dash[1] - .01, dash[0] - .4]], .04, 7), { c: [.45, .02, .02], r: .8 }); }
    },
    /** reversed dark liner so the shell is not see-through from outside */
    cabinLiner(yMin, o = {}) { const L = new Skin({ F, outer: d.outer, inner: d.inner, nz: low ? 24 : 40, ns: 3, nt: low ? 7 : 11, passes: 0, ...o }); if (o.clean) for (const f of voids) L.cut(p => p[1] < yMin - .1 ? 1 : f(p) - .012, 'open'); /* trimmed exactly along the window edges */ const m = L.region('paint', (p, n) => V.add(p, n, -.02)), t = m.t.filter(q => q.every(v => m.p[v][1] > yMin && d.body(...m.p[v]) > .004) && (o.clean || !q.some(v => voids.some(f => f(V.add(m.p[v], m.n[v], .02)) < .01)))); parts.add(compact(flip({ ...m, t })), MAT.black, { mirror: true, ao: .5 }); },
    mirrorPod({ at, s = [.2, .11, .12], stalk, mat }) {
      const [x, y, z] = at, rings = []; for (let i = 0; i <= (low ? 3 : 6); i++) { const t = i / (low ? 3 : 6), k = Math.sqrt(Math.max(.02, 1 - Math.pow(1 - t, 2.4))); rings.push(rrect(s[0] * k, s[1] * k, .045 * k).map(([a, b]) => [x + a + (1 - t) * -.02, y + b + (1 - t) * .004, z + s[2] * (1 - t)])); } const m = outw(loft(rings, { deg: 50 })); (mat ? parts : paint).add(m, mat ?? { c: [1, 1, 1] }, { mirror: true, ao: (p, n) => n[2] < -.8 ? .05 : .95 });
      parts.add(box([x, y, z - .003], [s[0] * .9, s[1] * .84, .006], .002), { c: [.55, .6, .65], r: .03, m: 1 }, { mirror: true, ao: .8 }); parts.add(sweep(stalk, [0, .2, 1], rrect(.05, .016, .006)), MAT.piano, { mirror: true });
    },
    /** cooling slats etc: n thin blades between two edge curves (functions t->[x,y,z]) */
    blades(n, a, b, o = {}) { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : .5, p = a(t), q = b(t), m = o.mid ? o.mid(t) : null; parts.add(sweep(m ? spline([p, m, q], low ? 4 : 10) : [p, q], o.up ?? [0, 1, .5], rrect(o.w ?? .07, o.h ?? .008, .003), { deg: 35 }), o.mat ?? MAT.piano, { mirror: o.mirror ?? true, ao: o.ao ?? .8 }); } },
  };
  d.decorate(c); extra?.(c); paint.add(S.region('paint'), { c: [1, 1, 1] }, { mirror: true, ao: lit });
  const up = def.lift ?? 0; if (up) for (const k of [paint, parts, glass]) for (let i = 1; i < k.P.length; i += 3) k.P[i] += up; // lift: designs are drawn at road height, then raised on their big wheels
  return { paint, parts, glass, spare: c.spare, turret: c.mounted && { ...c.mounted, at: [c.mounted.at[0], c.mounted.at[1] + up, c.mounted.at[2]], mesh: turret } };
}
export const outw = m => { const c0 = m.p.reduce((s, q) => V.add(s, q, 1 / m.p.length), [0, 0, 0]); let v = 0; for (const [a, b, c] of m.t) v += V.dot(V.sub(m.p[a], c0), V.cross(V.sub(m.p[b], c0), V.sub(m.p[c], c0))); return v < 0 ? flip(m) : m; };
export function orient(p, dir) { const X = V.norm(dir), Z = V.norm(V.cross(X, Math.abs(X[1]) > .9 ? [0, 0, 1] : [0, 1, 0])), Y = V.cross(Z, X); return ([a, b, c]) => [p[0] + X[0] * a + Y[0] * b + Z[0] * c, p[1] + X[1] * a + Y[1] * b + Z[1] * c, p[2] + X[2] * a + Y[2] * b + Z[2] * c]; }
export function resample(p, n) { const L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const o = []; let j = 0; for (let i = 0; i < n; i++) { const t = L.at(-1) * i / (n - 1); while (j < p.length - 2 && L[j + 1] < t) j++; const k = clamp((t - L[j]) / (L[j + 1] - L[j] || 1)); o.push([lerp(p[j][0], p[j + 1][0], k), lerp(p[j][1], p[j + 1][1], k)]); } return o; }
/** Generic implicit body from design curves. All curves are functions of z. */
export function bodyF(o) {
  return (x, y, z) => {
    x = Math.abs(x); const hc = o.hc(z), hf = o.hf(z), xc = o.xf(z), B = hf - hc; let H = hc + B * sstep(o.x0?.(z) ?? .18, xc, x); if (x > xc) { const t = x - xc; H -= (o.fall ?? 5) * t * t * t; }
    const w = o.w(z), yc = o.yc(z), dy = y - yc; let W = w - (dy > 0 ? o.up(z) : o.lo(z)) * (Math.sqrt(dy * dy + .0004) - .02); if (o.side) W += o.side(z, y);
    if (o.top) H += o.top(x, z);
    const zf = o.front(x, y), zr = o.rear(x, y), ks = o.ks(z);
    let f = smax((y - H) * .96, x - W, ks); f = smax(f, o.yb(z, x) - y, .03); f = smax(f, (z - zf) * .9, o.kf ?? .09); return smax(f, (zr - z) * .95, o.kr ?? .05);
  };
}

const compact = m => { const k = new Map(), p = [], n = [], t = m.t.map(q => q.map(v => { if (!k.has(v)) { k.set(v, p.length); p.push(m.p[v]); n.push(m.n[v]); } return k.get(v); })); return { p, n, t }; };
