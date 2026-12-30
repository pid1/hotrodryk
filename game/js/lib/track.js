import * as THREE from 'three';
import { smoothstep, clamp } from './noise.js';
const V = () => new THREE.Vector3();
/**
 * Closed-loop track. Everything in the race lives in track space:
 *  s = metres along the centre line (wraps), d = metres to the RIGHT of centre, h = metres above the surface.
 */
export class Track {
  constructor({ points, width = 17, bank = 1, step = 2 }) {
    this.width = width; this.curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), true, 'centripetal');
    this.curve.arcLengthDivisions = 4000; this.length = this.curve.getLength();
    const n = this.n = Math.round(this.length / step); this.step = this.length / n;
    this.P = []; this.T = []; this.R = []; this.U = []; this.K = new Float32Array(n); const Y = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < n; i++) { this.P.push(this.curve.getPointAt(i / n)); this.T.push(this.curve.getTangentAt(i / n).normalize()); }
    const k0 = new Float32Array(n);
    for (let i = 0; i < n; i++) { const a = this.T[(i - 2 + n) % n], b = this.T[(i + 2) % n]; k0[i] = Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z) / (4 * this.step); } // + = turning right
    for (let i = 0; i < n; i++) { let s = 0, w = 0; for (let j = -12; j <= 12; j++) { const q = 13 - Math.abs(j); s += k0[(i + j + n) % n] * q; w += q; } this.K[i] = s / w; }
    for (let i = 0; i < n; i++) {
      const r = V().crossVectors(this.T[i], Y).normalize(), roll = clamp(this.K[i] * 14 * bank, -.2, .2);
      r.applyAxisAngle(this.T[i], roll); this.R.push(r); this.U.push(V().crossVectors(r, this.T[i]).normalize());
    }
    this.cell = 40; this.grid = new Map();
    for (let i = 0; i < n; i++) { const k = this._k(this.P[i].x, this.P[i].z); (this.grid.get(k) ?? this.grid.set(k, []).get(k)).push(i); }
  }
  _k(x, z) { return Math.floor(x / this.cell) * 100003 + Math.floor(z / this.cell); }
  wrap(s) { return ((s % this.length) + this.length) % this.length; }
  /** signed shortest distance from a to b along the loop */
  delta(a, b) { let d = this.wrap(b - a); return d > this.length / 2 ? d - this.length : d; }
  curvature(s) { return this.K[Math.floor(this.wrap(s) / this.step) % this.n]; }
  /** out: {pos,tan,right,up} (created if missing), interpolated */
  frame(s, out = { pos: V(), tan: V(), right: V(), up: V() }) {
    const f = this.wrap(s) / this.step, i = Math.floor(f) % this.n, j = (i + 1) % this.n, t = f - Math.floor(f);
    out.pos.lerpVectors(this.P[i], this.P[j], t); out.tan.lerpVectors(this.T[i], this.T[j], t).normalize();
    out.right.lerpVectors(this.R[i], this.R[j], t).normalize(); out.up.lerpVectors(this.U[i], this.U[j], t).normalize(); return out;
  }
  /** world position of (s,d,h) */
  at(s, d = 0, h = 0, out = V()) { const f = this.frame(s, this._f ??= { pos: V(), tan: V(), right: V(), up: V() }); return out.copy(f.pos).addScaledVector(f.right, d).addScaledVector(f.up, h); }
  /** nearest road point to world x,z within `max` m, or null. -> {i,s,dist,y} dist = horizontal metres from centre line */
  nearest(x, z, max = 160) {
    const c = this.cell, cx = Math.floor(x / c), cz = Math.floor(z / c), R = Math.ceil(max / c); let bi = -1, bd = max * max;
    for (let r = 0; r <= R; r++) { if (bi >= 0 && (r - 1) * c > Math.sqrt(bd)) break;
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const L = this.grid.get((cx + a) * 100003 + cz + b); if (!L) continue;
        for (const i of L) { const p = this.P[i], q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < bd) { bd = q; bi = i; } } } }
    return bi < 0 ? null : { i: bi, s: bi * this.step, dist: Math.sqrt(bd), y: this.P[bi].y };
  }
  /** Blend a natural terrain height so ground sits just under the road and never pokes through it. */
  carve(x, z, natural, { shoulder = 6, blend = 45, drop = .35 } = {}) {
    const e = this.width / 2 + shoulder, q = this.nearest(x, z, e + blend); if (!q) return natural;
    // take the lowest road height near this point so sloped/banked road is never buried
    let y = q.y; for (let k = -4; k <= 4; k += 2) y = Math.min(y, this.P[(q.i + k + this.n) % this.n].y); y -= drop + Math.abs(this.R[q.i].y) * this.width * .5;
    const t = smoothstep(e, e + blend, q.dist); return y + (natural - y) * t;
  }
  /** Sweep a 2D profile [[d,h,(u)],...] along the track from s0 to s1 (full loop by default). uv: u across, v = metres/vScale */
  sweep(profile, { s0 = 0, s1 = this.length, step = 4, vScale = 1, closed = false } = {}) {
    const L = s1 - s0, m = Math.max(2, Math.round(L / step)), k = profile.length, pos = new Float32Array((m + 1) * k * 3), uv = new Float32Array((m + 1) * k * 2), idx = []; const p = V(); let acc = [0];
    for (let j = 1; j < k; j++) acc.push(acc[j - 1] + Math.hypot(profile[j][0] - profile[j - 1][0], profile[j][1] - profile[j - 1][1]));
    for (let i = 0; i <= m; i++) { const s = s0 + L * i / m; for (let j = 0; j < k; j++) { this.at(s, profile[j][0], profile[j][1], p); const o = i * k + j; pos.set([p.x, p.y, p.z], o * 3); uv.set([profile[j][2] ?? acc[j] / acc[k - 1], (s - s0) / vScale], o * 2); } }
    for (let i = 0; i < m; i++) for (let j = 0; j < k - 1; j++) { const a = i * k + j, b = a + 1, c = a + k, e = c + 1; idx.push(a, b, c, b, e, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  /** Same as sweep but cut into ~len m chunks so frustum culling works. Returns a Group. */
  sweepChunks(profile, material, { s0 = 0, s1 = this.length, len = 240, step = 4, vScale = 1, cast = false, receive = true } = {}) {
    const g = new THREE.Group(), n = Math.max(1, Math.round((s1 - s0) / len));
    for (let i = 0; i < n; i++) { const a = s0 + (s1 - s0) * i / n, b = s0 + (s1 - s0) * (i + 1) / n, geo = this.sweep(profile, { s0: a, s1: b, step, vScale }); const u = geo.attributes.uv; for (let q = 0; q < u.count; q++) u.setY(q, u.getY(q) + (a - s0) / vScale); const m = new THREE.Mesh(geo, material); m.castShadow = cast; m.receiveShadow = receive; g.add(m); }
    return g;
  }
}
