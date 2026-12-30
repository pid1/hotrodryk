import * as THREE from 'three';
import { Collector, V, lathe, loft, box, sweep, rrect, face, xf, lerp, clamp, circ, creased, outward } from './geo.js';
import { MAT } from './materials.js';
/** o: {R tyre radius, W width, rim radius, spokes(fn) , face, accent, caliper colour, low, knob} ; outer face = +x */
export function buildWheel(o) {
  const { R, W, rim: rr, low } = o, seg = low ? 16 : 40, h = W / 2, sh = o.shoulder ?? .035;
  // ---- tyre (own geometry with uv for the tread map)
  const half = [[h * .80, rr - .004, 0], [h * .90, rr + .008, .04], [h * .985, lerp(rr, R, .3), .28], [h * 1.0, lerp(rr, R, .52), .5], [h * .985, lerp(rr, R, .74), .75], [h * .93, R - sh * .42, .93], [h * .84, R - .008, 1.04]];
  const tread = low ? [[h * .45, R], [-h * .45, R]] : [[h * .56, R - .001], [h * .55, R - .010], [h * .47, R - .010], [h * .46, R], [h * .09, R], [h * .08, R - .010], [-h * .08, R - .010], [-h * .09, R], [-h * .46, R], [-h * .47, R - .010], [-h * .55, R - .010], [-h * .56, R - .001]];
  const prof = [...half.map(([x, r, v]) => [x, r, v * .3]), ...tread.map(([x, r]) => [x, r, .5 - x / h * .22]), ...[...half].reverse().map(([x, r, v]) => [-x, r, 1 - v * .3])], P = [], N = [], T = [], I = [], m = prof.length;
  const pn = prof.map((p, i) => { const a = prof[Math.max(0, i - 1)], b = prof[Math.min(m - 1, i + 1)], dx = b[0] - a[0], dr = b[1] - a[1], l = Math.hypot(dx, dr); return [dr / l * 1, -dx / l]; }).map(([x, r]) => [x, r]);
  for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); prof.forEach(([x, r, v], j) => { P.push(x, r * s, r * c); N.push(pn[j][0] , pn[j][1] * s, pn[j][1] * c); T.push(i / seg * 8, v); }); }
  for (let i = 0; i < seg; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + 1, c = a + m, d = c + 1; I.push(a, c, b, b, c, d); }
  const tyre = new THREE.BufferGeometry(); tyre.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); tyre.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); tyre.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); tyre.setIndex(I);
  { // guarantee outward winding
    const p = tyre.attributes.position, n = tyre.attributes.normal, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), Q = new THREE.Vector3(); let s = 0; for (let i = 0; i < I.length; i += 3) { A.fromBufferAttribute(p, I[i]); B.fromBufferAttribute(p, I[i + 1]); C.fromBufferAttribute(p, I[i + 2]); Q.fromBufferAttribute(n, I[i]); s += B.sub(A).cross(C.sub(A)).dot(Q); } if (s < 0) { for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]]; tyre.setIndex(I); } }
  // ---- rim, disc, hub
  const C = new Collector(); if (low) { const p = [], n = [], t = []; for (let i = 0; i < P.length; i += 3) { p.push(P.slice(i, i + 3)); n.push(N.slice(i, i + 3)); } const J = tyre.index.array; for (let i = 0; i < J.length; i += 3) t.push([J[i], J[i + 1], J[i + 2]]); C.add({ p, n, t }, g3(.032, .82)); }
  const xo = h * .86, F = o.face ?? MAT.darkAlloy, ac = o.accent ?? F, L = o.lip ?? F;
  C.add(face(lathe([[h * .80, rr - .002], [xo + .004, rr + .004], [xo + .008, rr - .003], [xo + .002, rr - .013], [xo - .02, rr - .02]], seg, { deg: 50 }), p => [1, -p[1] * .5, -p[2] * .5]), L);
  C.add(face(lathe([[xo - .02, rr - .02], [xo - .06, rr - .032], [-h * .8, rr - .03]], seg, { deg: 50 }), p => [0, -p[1], -p[2]]), { ...MAT.gun, c: [.07, .07, .075] }, { ao: p => clamp(.25 + (p[0] + h * .8) / W * .8) });
  const dr = rr * .8; C.add(face(lathe([[.012, dr], [.012, dr * .45]], low ? 12 : 36), [1, 0, 0]), o.disc ?? MAT.disc, { ao: .75 }); C.add(face(lathe([[.012, dr], [-.02, dr]], low ? 6 : 36), p => [0, p[1], p[2]]), MAT.steel, { ao: .5 });
  if (!low) C.add(face(lathe([[.06, .0], [.06, dr * .36], [.012, dr * .47]], 20), [1, 0, 0]), MAT.black, { ao: .6 });
  C.add(face(lathe([[-.05, 0], [-.05, rr - .02]], low ? 12 : 24), [1, 0, 0]), MAT.void); // backing plate hides the arch behind the wheel
  if (o.band) for (const [a, b] of o.band.r ?? [[.46, .62]]) { const at = k => { const q = clamp(k), x = h * (q < .3 ? lerp(.9, .985, q / .3) : q < .52 ? lerp(.985, 1, (q - .3) / .22) : lerp(1, .985, (q - .52) / .22)); return [x + .0012, lerp(rr, R, q)]; }; C.add(face(lathe([at(a), at((a + b) / 2), at(b)], seg, { deg: 60 }), [1, 0, 0]), o.band.mat, { ao: .9 }); } // painted tyre ring
  const spin = 9; // pattern id >8.5 = collapses when the blurred rim takes over
  const con = o.concave ?? .05, xf0 = r => xo - .012 - con * Math.pow(1 - clamp((r - .05) / (rr - .05)), 1.4);
  const sec = low ? 2 : 6;
  for (const s of o.spokes) for (let k = 0; k < s.n; k++) {
    const rings = []; for (let i = 0; i < sec; i++) { const t = i / (sec - 1), [r, a, w, dp = 0, th = .032] = s.f(t), an = a + (k / s.n) * Math.PI * 2, x = xf0(r) - dp, ch = Math.min(w * .28, .007), hw = w / 2, er = [Math.sin(an), Math.cos(an)], et = [Math.cos(an), -Math.sin(an)], pt = (u, xx) => [xx, er[0] * r + et[0] * u, er[1] * r + et[1] * u]; rings.push(low ? [pt(-hw, x), pt(hw, x), pt(hw * .8, x - th), pt(-hw * .8, x - th)] : [pt(-hw + ch, x), pt(hw - ch, x), pt(hw, x - ch), pt(hw * .82, x - th), pt(-hw * .82, x - th), pt(-hw, x - ch)]); }
    const m0 = loft(rings, { deg: 28, caps: !low }); let v = 0; m0.p.forEach((p, i) => { if (m0.n[i][0] > .9) v++; if (m0.n[i][0] < -.9) v--; }); const mm = v < 0 ? { p: m0.p, n: m0.n.map(n => n.map(q => -q)), t: m0.t.map(t => [t[0], t[2], t[1]]) } : m0;
    const mat = s.mat ?? F; C.add(mm, (p, n) => ({ ...(n[0] > .93 && ac !== F ? ac : mat), pat: spin }), { ao: p => clamp(.35 + (p[0] - xf0(rr) + .10) * 6, .3, 1) });
  }
  C.add(face(lathe([[xf0(.03) + .008, 0], [xf0(.03) + .008, .022], [xf0(.05) + .002, .031], [xf0(.05) - .03, .036]], low ? 5 : 18, { deg: 30 }), p => [1, p[1] * 9, p[2] * 9]), o.nut ?? MAT.piano);
  C.add(face(lathe([[xf0(.05) - .002, .03], [xf0(.06) - .001, .066], [xf0(.06) - .03, .072]], low ? 6 : 20, { deg: 30 }), p => [1, p[1] * 5, p[2] * 5]), F);
  if (!low) for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + .3; C.add(xf(lathe([[.006, 0], [.006, .006], [-.004, .007]], 6), ([x, y, z]) => [x + xf0(.05) + .002, y + Math.sin(a) * .049, z + Math.cos(a) * .049]), MAT.steel); }
  if (o.bolts && !low) for (let i = 0; i < o.bolts; i++) { const a = i / o.bolts * 6.283; C.add(xf(lathe([[.008, 0], [.008, .006], [-.004, .007]], 6), ([x, y, z]) => [x + xo + .004, y + Math.sin(a) * (rr - .009), z + Math.cos(a) * (rr - .009)]), MAT.steel); }
  if (o.extra) o.extra(C, { xo, rr, xf0, h, low });
  if (o.knobs) { const n = low ? 12 : 26; for (let i = 0; i < n; i++) for (const s of low ? [1] : [1, -1]) { const a = (i + (s > 0 ? 0 : .5)) / n * 6.2832, c = Math.cos(a), si = Math.sin(a); C.add(xf(knob(h * .62, .03, R * 6.28 / n * .56), ([x, y, z]) => { const X = x * (1) + s * h * .72, rad = R + .004 + y - Math.max(0, Math.abs(X) / h - .75) * .06, zz = z + s * x * .25; return [X, si * rad + c * zz, c * rad - si * zz]; }), g3(.036, .85)); } }
  // ---- caliper (does not spin)
  const Q = new Collector(), pts = [], ups = []; const na = low ? 4 : 9; for (let i = 0; i < na; i++) { const a = lerp(-.55, .55, i / (na - 1)) + .12, r = dr * .84; pts.push([.0, Math.sin(a) * r, -Math.cos(a) * r]); ups.push([0, Math.sin(a), -Math.cos(a)]); }
  Q.add(sweep(pts, ups, rrect(.085, dr * .42, .014), { deg: 30, scale: t => .8 + .2 * Math.sin(Math.PI * clamp(t * 1.0)) ** .4 }), { c: o.caliper ?? [.7, .02, .02], r: .35, cc: 1 }, { ao: .85 });
  return { tyre, rim: C.build(), caliper: Q.build(), xo };
}
const knob = (a, b, c) => { const s = [[-1, -1], [1, -1], [1, 1], [-1, 1]], r = (y, k) => s.map(([u, v]) => [u * a / 2 * k, y, v * c / 2 * k]), p = [...r(-b / 2, 1.08), ...r(b / 2, .88)], t = [[4, 6, 5], [4, 7, 6]]; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; t.push([i, i + 4, j + 4], [i, j + 4, j]); } return outward(creased(p, t, 20)); };
const g3 = (v, r) => ({ c: [v, v, v], r, m: 0 });
