// Parts shared by the rescue vehicles: framed flashers, roll-up shutters, tread plate, grab rails, simple cabins.
import { V, box as bevelBox, plate, lathe, xf, face, flip, tube, rrect, lerp, loft } from './geo.js';
import { orient, outw } from './build.js'; import { MAT } from './materials.js'; import { kit, LENS } from './police.js';
export const TREAD = { c: [.56, .57, .59], r: .34, m: 1 }, SHUT = { c: [.60, .61, .63], r: .36, m: .85 }, BLK = { c: [.014, .014, .016], r: .4, cc: .5 }, HOSE = { c: [.62, .47, .20], r: .85 }, YEL = { c: [.86, .78, .02], r: .4, cc: .5 }, RED = { c: [.62, .012, .02], r: .35, cc: .6 }, WHITE = { c: [.8, .8, .8], r: .35, cc: .6 };
/** off-road tyre: chunky alternating lugs wrapped over the shoulder, on a smooth carcass of radius R; they reach R + lug. For `wheel.extra` */
export const lugs = (R, W, lug, count = 13) => (C, { low }) => {
  const n = low ? 9 : count, us = low ? [0, 1] : [0, .5, .82, 1], base = R - .012, T = R + lug, pitch = Math.PI * 2 / n * T;
  for (const side of [1, -1]) for (let k = 0; k < n; k++) {
    const short = !low && k % 2, a0 = (k + (side > 0 ? 0 : .5)) / n * Math.PI * 2, rings = us.map(u => { const v = short ? lerp(.30, 1, u) : u, x = lerp(.02, W / 2 + .005, v), top = T - (v > .8 ? lug * .9 * ((v - .8) / .2) ** 1.6 : 0) + (low && u ? .012 : 0), a = a0 + v * .20, hw = pitch * lerp(.24, .32, v), P = (t, r) => { const q = a + t / T; return [x * side, Math.sin(q) * r, Math.cos(q) * r]; }; return [P(-hw, base), P(-hw * .78, top), P(hw * .78, top), P(hw, base)]; });
    C.add(outw(loft(rings, { deg: 25, caps: !low })), p => { const t = Math.max(0, Math.min(1, (Math.hypot(p[1], p[2]) - base) / lug)); return { c: [lerp(.012, .062, t), lerp(.012, .060, t), lerp(.012, .058, t)], r: .82 }; });
  }
};
export function rescueKit(c) {
  const { parts, hi, low } = c, k = kit(c), M = { mirror: true }, { box } = k;
  /** flat panel lying on the surface at (a,b) of a view; w along the car (or across it), h up, t thick */
  const onto = (view, a, b, w, h, t, mat, o = {}) => { const q = c.proj(view, a, b); if (!q) return; const n = view === 'side' ? [1, 0, 0] : view === 'front' ? [0, 0, 1] : view === 'rear' ? [0, 0, -1] : [0, 1, 0], f = orient(V.add(q.p, n, (o.lift ?? 0) - .03), n); parts.add(xf(low || o.flat ? plate([[-h / 2, -w / 2], [h / 2, -w / 2], [h / 2, w / 2], [-h / 2, w / 2]], 0, t + .03, (y, z, x) => [x, y, z]) : bevelBox([(t + .03) / 2, 0, 0], [t + .03, h, w], Math.min(.008, t * .6)), f), mat, { mirror: o.mirror ?? true, ao: o.ao ?? 1 }); };
  return { ...k, onto,
    /** window-size flasher in a chrome frame */
    lamp(view, a, b, w, h, L, o) { onto(view, a, b, w + .035, h + .035, .016, MAT.chrome, o); onto(view, a, b, w, h, .034, LENS[L] ?? L, o); },
    /** roll-up locker shutter with its frame, slats and lift bar */
    shutter(view, a, b, w, h, o) { onto(view, a, b, w + .05, h + .05, .010, MAT.chrome, o); onto(view, a, b, w, h, .014, SHUT, o); if (hi) { const n = Math.round(h / .085); for (let i = 1; i < n; i++) onto(view, a, b - h / 2 + h * i / n, w - .01, .010, .0165, { c: [.12, .12, .13], r: .5, m: .6 }, { ...o, flat: true }); onto(view, a, b - h / 2 + .045, w - .04, .03, .034, MAT.chrome, o); } },
    /** wide wheel-arch flare: a solid rim that grows out of the body around the arch and ends in one flat plane at x = X */
    flare(zw, yw, R, { X, h = .10, yb = .5, mat, col = parts }) {
      const n = low ? 8 : 30, a = Math.asin((yb - yw) / R), rows = []; for (let i = 0; i <= n; i++) { const t = lerp(a, Math.PI - a, i / n), s = Math.sin(t), k = Math.cos(t), q = c.proj('side', zw + k * (R + h), yw + s * (R + h)), q2 = c.proj('side', zw + k * R, yw + s * R); if (!q || !q2) continue; const at = (d, u) => { const b = lerp(q2.p[0], q.p[0], Math.max(0, d / h)); return [b + (X - b) * u, yw + s * (R + d), zw + k * (R + d)]; }; rows.push(low ? [at(h, -.3), at(h * .4, .85), at(-.01, 1), at(-.01, -.3)] : [at(h, -.3), at(h * .94, .14), at(h * .62, .62), at(h * .30, .92), at(.008, 1), at(-.012, .97), at(-.014, .86), at(-.008, -.3)]); }
      if (rows.length > 2) col.add(outw(loft(rows, { deg: 40 })), mat ?? { c: [1, 1, 1] }, { mirror: true, ao: (p, m) => m[1] < -.4 ? .5 : 1 });
    },
    grab(pts, r = .014) { parts.add(tube(pts, r, low ? 4 : 8), MAT.chrome, M); },
    /** dark inside of a cab, seen through the glass */
    inside(x, y0, y1, z0, z1) { parts.add(flip(plate([[z0, y0], [z1, y0], [z1 - .02, y1], [z0, y1]], -x, x, (z, y, w) => [w, y, z])), MAT.black, { ao: .5 }); },
    seats(o) { if (hi) return c.interior(o); const { y, z, x, dash, w } = o, q = (p, s, m) => parts.add(box(p, s), m, { ao: .7 }); for (const s of [x, -x]) q([s, y + .32, z - .2], [.44, .72, .1], MAT.seat); q([0, dash[1] - .06, dash[0] - .16], [w * 2, .16, .34], MAT.black); q([-x, y + .30, z - .04], [.4, .42, .16], RED); parts.add(face(xf(lathe([[-.15, 0], [-.09, .105], [.03, .13], [.12, .07], [.14, 0]], 7, { deg: 80 }), ([a, b, d]) => [-x + d, y + .66 + a, z - .08 + b]), p => [p[0] + x, p[1] - y - .66, p[2] - z + .08]), WHITE); },
    /** axle, hubs and leaf springs, tucked up between the wheels */
    axle(z, x, y, r = .05) { parts.add(tube([[-x, y, z], [x, y, z]], r, low ? 5 : 10), MAT.gun, { ao: .6 }); if (hi) { parts.add(xf(lathe([[-.14, 0], [-.10, .10], [.02, .14], [.10, .10], [.13, 0]], 14, { deg: 50 }), ([a, b, d]) => [d, y + b, z + a]), MAT.gun, { ao: .6 }); for (const s of [.09, .06]) parts.add(tube([[x * .55, y + s + .05, z - .42], [x * .55, y + s - .02, z], [x * .55, y + s + .05, z + .42]], .016, 5), MAT.steel, { mirror: true, ao: .5 }); } },
    ring(p, dir, prof, mat, n = 20, o = M) { parts.add(xf(face(lathe(prof, low ? 7 : n, { deg: 45 }), q => [q[0] >= Math.max(...prof.map(a => a[0])) - .02 ? .6 : .05, q[1] * 9, q[2] * 9]), orient(p, dir)), mat, o); },
  };
}
