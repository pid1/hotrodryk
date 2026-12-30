// Geometry kit for Marigold Night. Everything static goes into spatial chunks that share ONE self-lit material: albedo atlas x light baked per vertex + emissive atlas.
// No real lights: lamps, candles, shop windows and uplights are listed in `Lights` and baked while loading, so a frame costs two texture reads per pixel.
import * as THREE from 'three'; import { fogUniforms } from '../../lib/atmosphere.js'; import { smoothstep } from '../../lib/noise.js';
export const freeze = m => { m.updateMatrix(); m.matrixAutoUpdate = false; return m; };
export const pick = (R, a) => a[R() * a.length | 0];
export const C = { gold: [1, .56, .16], candle: [1, .5, .13], orange: [1, .3, .03], pink: [1, .1, .42], turq: [.05, .8, .8], lime: [.45, .95, .1], violet: [.5, .16, 1], white: [1, .86, .66], red: [1, .08, .05], blue: [.12, .3, 1] };
/** baked light sources. add(x,y,z,colour,reach in metres,gain) */
export class Lights {
  constructor() { this.cell = 24; this.m = new Map(); this.sky = [.17, .15, .36]; this.gnd = [.20, .11, .11]; this.moon = [.17, .20, .38]; this.dir = [0, 1, 0]; this.n = 0; }
  add(x, y, z, c, r = 16, g = 1) { const S = this.cell, L = [x, y, z, c[0] * g, c[1] * g, c[2] * g, r]; this.n++; for (let i = Math.floor((x - r) / S); i <= Math.floor((x + r) / S); i++) for (let k = Math.floor((z - r) / S); k <= Math.floor((z + r) / S); k++) { const q = i * 65537 + k; (this.m.get(q) ?? this.m.set(q, []).get(q)).push(L); } }
  at(x, y, z, nx, ny, nz, o) {
    const u = ny * .5 + .5, md = Math.max(0, nx * this.dir[0] + ny * this.dir[1] + nz * this.dir[2]); for (let i = 0; i < 3; i++) o[i] = this.gnd[i] + (this.sky[i] - this.gnd[i]) * u + this.moon[i] * md;
    const L = this.m.get(Math.floor(x / this.cell) * 65537 + Math.floor(z / this.cell)); if (L) for (let q = 0; q < L.length; q++) { const l = L[q], dx = l[0] - x, dy = l[1] - y, dz = l[2] - z, d2 = dx * dx + dy * dy + dz * dz, r2 = l[6] * l[6]; if (d2 > r2) continue; const d = Math.sqrt(d2) + 1e-3, nl = (dx * nx + dy * ny + dz * nz) / d, f = 1 - d2 / r2, w = (nl > 0 ? .28 + .72 * nl : .28 * (1 + nl)) * f * f * 2.3 / (1 + d2 * 12 / r2); o[0] += l[3] * w; o[1] += l[4] * w; o[2] += l[5] * w; } const m = Math.max(o[0], o[1], o[2]); if (m > .8) { const k = (.8 + (m - .8) / (1 + (m - .8) * .85)) / m; o[0] *= k; o[1] *= k; o[2] *= k; } return o;
  }
}
const LS = 4; // light is stored as sqrt(l/LS) in 8 bits
export const enc = l => { const v = Math.sqrt(Math.max(0, l) / LS) * 255; return v > 255 ? 255 : v + .5 | 0; };
/** adds the baked light attribute aL to a geometry that has world-space position + normal */
export function bakeGeo(g, L, k = 1, alpha = null) { const p = g.attributes.position, n = g.attributes.normal, A = new Uint8Array(p.count * 4), o = [0, 0, 0]; for (let i = 0; i < p.count; i++) { L.at(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), o); for (let j = 0; j < 3; j++) A[i * 4 + j] = enc(o[j] * k); A[i * 4 + 3] = alpha ? alpha(i) * 255 : 255; } g.setAttribute('aL', new THREE.BufferAttribute(A, 4, true)); return g; }
export const LDEC = `vec3 ldec(vec3 a){ return a*a*${LS.toFixed(1)}; }`;
export const frame = (x, y, z, yaw) => ({ x, y, z, c: Math.cos(yaw), s: Math.sin(yaw), yaw });
class Chunk { constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; } }
export class Kit {
  constructor(lights, cells, S = 240) { this.L = lights; this.cells = cells; this.S = S; this.ch = new Map(); this.sparks = []; this.halos = []; this.k = 1; this.tag = ''; }
  use(M) { this.M = M; const k = this.tag + Math.floor(M.x / this.S) + ',' + Math.floor(M.z / this.S + .5); let c = this.ch.get(k); if (!c) this.ch.set(k, c = new Chunk()); this.C = c; return this; }
  w(x, y, z) { const M = this.M; return [M.x + x * M.c + z * M.s, M.y + y, M.z - x * M.s + z * M.c]; }
  v(x, y, z, nx, ny, nz, u, v, m) { const C = this.C, M = this.M, e = m.r; C.p.push(M.x + x * M.c + z * M.s, M.y + y, M.z - x * M.s + z * M.c); C.n.push(nx * M.c + nz * M.s, ny, -nx * M.s + nz * M.c); C.u.push(e[0] + (e[2] - e[0]) * u, e[1] + (e[3] - e[1]) * v); C.c.push(m.c[0], m.c[1], m.c[2], m.g); return C.p.length / 3 - 1; }
  /** material: atlas cell, tint, emissive gain */
  m(cell, c = [1, 1, 1], g = 1) { const r = this.cells[cell]; if (!r) throw new Error('no atlas cell ' + cell); return { r, c, g }; }
  glow(c, g = 2) { return { r: this.cells.glow, c, g }; }
  flat(c) { return { r: this.cells.flat, c, g: 0 }; }
  /** bl, br, tr, tl (counter-clockwise from outside) */
  quad(a, b, c, d, m, uv = [0, 0, 1, 1], N = null) {
    if (!N) { const e = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], f = [d[0] - b[0], d[1] - b[1], d[2] - b[2]]; N = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...N) || 1; N = N.map(x => x / l); }
    const o = this.v(...a, ...N, uv[0], uv[1], m); this.v(...b, ...N, uv[2], uv[1], m); this.v(...c, ...N, uv[2], uv[3], m); this.v(...d, ...N, uv[0], uv[3], m); this.C.i.push(o, o + 1, o + 2, o, o + 2, o + 3); return this;
  }
  /** wall facing +z, x,y = lower left corner seen from outside */
  wall(x, y, z, w, h, m, uv) { return this.quad([x, y, z], [x + w, y, z], [x + w, y + h, z], [x, y + h, z], m, uv, [0, 0, 1]); }
  /** x,z centre; y bottom. S = metres per atlas cell. faces: string of f b l r t u */
  box(x, y, z, w, h, d, m, { S = 3, faces = 'fblrt', top = null } = {}) {
    const X = w / 2, Z = d / 2, uw = Math.min(1, w / S), ud = Math.min(1, d / S), uh = Math.min(1, h / S), x0 = x - X, x1 = x + X, z0 = z - Z, z1 = z + Z, y1 = y + h;
    for (const f of faces) f === 'f' ? this.quad([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], m, [0, 0, uw, uh], [0, 0, 1]) : f === 'b' ? this.quad([x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], m, [0, 0, uw, uh], [0, 0, -1]) : f === 'r' ? this.quad([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], m, [0, 0, ud, uh], [1, 0, 0]) : f === 'l' ? this.quad([x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], m, [0, 0, ud, uh], [-1, 0, 0]) : f === 't' ? this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top ?? m, [0, 0, uw, ud], [0, 1, 0]) : this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], m, [0, 0, uw, ud], [0, -1, 0]); return this;
  }
  /** surface of revolution about (cx,cz): prof [[r,y],...] bottom to top; rep = texture repeats around; vRep: one cell per profile segment; f(angle) scales the radius */
  lathe(cx, cz, n, prof, m, { rep = 1, a0 = 0, sq = 1, arc = Math.PI * 2, vRep = false, f = null } = {}) {
    const K = prof.length, len = [0]; for (let j = 1; j < K; j++) len.push(len[j - 1] + Math.hypot(prof[j][0] - prof[j - 1][0], prof[j][1] - prof[j - 1][1])); const T = len[K - 1] || 1, per = Math.max(1, Math.round(n / rep)), I = this.C.i;
    const nv = (t, j, u, vv) => { const a = prof[Math.max(0, j - 1)], b = prof[Math.min(K - 1, j + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1, c = Math.cos(t), s = Math.sin(t), r = prof[j][0] * (f ? f(t) : 1); return this.v(cx + c * r, prof[j][1], cz + s * r * sq, c * dy / l, -dr / l, s * dy / l, u, vv, m); };
    for (let k = 0; k < n; k++) { const t0 = a0 - k / n * arc, t1 = a0 - (k + 1) / n * arc, u0 = (k % per) / per, u1 = u0 + 1 / per; let o = -1;
      for (let j = 0; j < K; j++) { if (vRep) { if (j === K - 1) continue; const q = nv(t0, j, u0, 0); nv(t1, j, u1, 0); nv(t1, j + 1, u1, 1); nv(t0, j + 1, u0, 1); I.push(q, q + 1, q + 2, q, q + 2, q + 3); continue; }
        const q = nv(t0, j, u0, len[j] / T); nv(t1, j, u1, len[j] / T); if (o < 0) o = q; if (j) { const e = o + (j - 1) * 2; I.push(e, e + 1, e + 3, e, e + 3, e + 2); } } } return this;
  }
  ball(x, y, z, r, m, n = 8, k = 5, sy = 1) { const p = []; for (let j = 0; j <= k; j++) { const a = -Math.PI / 2 + Math.PI * j / k; p.push([Math.max(.001, Math.cos(a) * r), y + Math.sin(a) * r * sy]); } return this.lathe(x, z, n, p, m); }
  bar(p, q, r, m, n = 4, r1 = r) {
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d) || 1, t = d.map(x => x / L), up = Math.abs(t[1]) > .95 ? [1, 0, 0] : [0, 1, 0]; let a = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]]; const la = Math.hypot(...a); a = a.map(x => x / la); const b = [t[1] * a[2] - t[2] * a[1], t[2] * a[0] - t[0] * a[2], t[0] * a[1] - t[1] * a[0]], o = this.C.p.length / 3;
    for (let k = 0; k < n; k++) { const g = (k + .5) / n * Math.PI * 2, c = Math.cos(g), s = Math.sin(g), N = [0, 1, 2].map(i => a[i] * c + b[i] * s); this.v(p[0] + N[0] * r, p[1] + N[1] * r, p[2] + N[2] * r, ...N, k / n, 0, m); this.v(q[0] + N[0] * r1, q[1] + N[1] * r1, q[2] + N[2] * r1, ...N, k / n, 1, m); } for (let k = 0; k < n; k++) { const x = o + k * 2, y = o + (k + 1) % n * 2; this.C.i.push(x, y, y + 1, x, y + 1, x + 1); } return this;
  }
  path(pts, r, m, n = 4) { for (let i = 0; i < pts.length - 1; i++) this.bar(pts[i], pts[i + 1], r, m, n); return this; }
  /** wall plate facing +z with a round-headed opening. x centre, w,h plate, a half span, sp spring height, d depth of the soffit */
  arch(x, y, z, w, h, a, sp, d, m, { n = 8, soff = m, back = false, el = 1, S = 4, rim = null } = {}) {
    const A = []; for (let i = 0; i <= n; i++) { const t = Math.PI - i / n * Math.PI; A.push([Math.cos(t) * a, sp + Math.sin(t) * a * el]); }
    const tile = h > 9, sheet = (p, q, r, t, zz, s) => { const nu = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1], 0) / S)), nv = Math.max(1, Math.round(Math.max(Math.hypot(t[0] - p[0], t[1] - p[1]), Math.hypot(r[0] - q[0], r[1] - q[1])) / S)), L = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], at = (i, j) => { const e = L(L(p, q, i / nu), L(t, r, i / nu), j / nv); return [x + e[0], y + e[1], zz]; }; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const c = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; s > 0 ? this.quad(...c, m, [0, 0, 1, 1], [0, 0, 1]) : this.quad(c[1], c[0], c[3], c[2], m, [0, 0, 1, 1], [0, 0, -1]); } }; const uv = ([px, py]) => [Math.min(1, (px + w / 2) / w), Math.min(1, py / h)], poly = tile ? (pts, zz, s) => { pts.length === 4 ? sheet(...pts, zz, s) : sheet(pts[0], pts[1], pts[1], pts[2], zz, s); } : (pts, zz, s) => { const o = this.C.p.length / 3; for (const p of pts) { const [u, v] = uv(p); this.v(x + p[0], y + p[1], zz, 0, 0, s, u, v, m); } for (let k = 1; k < pts.length - 1; k++) s > 0 ? this.C.i.push(o, o + k, o + k + 1) : this.C.i.push(o, o + k + 1, o + k); };
    for (const [zz, s] of back ? [[z, 1], [z - d, -1]] : [[z, 1]]) { const H = w / 2; if (H > a + .01) { poly([[-H, 0], [-a, 0], [-a, sp], [-H, sp]], zz, s); poly([[a, 0], [H, 0], [H, sp], [a, sp]], zz, s); }
      for (let i = 0; i < n; i++) { const p = A[i], q = A[i + 1], e = r => r <= 0 ? -H : r >= 1 ? H : (r * 2 - 1) * H; poly([p, q, [e((i + 1) / n), h], [e(i / n), h]], zz, s); } poly([[-H, sp], [-a, sp], [-H, h]], zz, s); poly([[a, sp], [H, sp], [H, h]], zz, s); }
    const J = [[-a, 0], ...A, [a, 0]]; for (let i = 0; i < J.length - 1; i++) { const p = J[i], q = J[i + 1]; this.quad([x + p[0], y + p[1], z - d], [x + p[0], y + p[1], z], [x + q[0], y + q[1], z], [x + q[0], y + q[1], z - d], soff, [0, i / J.length, Math.min(1, d / S), (i + 1) / J.length]); }
    if (rim) this.path(A.map(p => [x + p[0] * 1.03, y + sp + (p[1] - sp) * 1.03, z + .06]), rim.r, rim.m, 3); return this;
  }
  spark(x, y, z, c, s = 1, fl = 0) { this.sparks.push([...this.w(x, y, z), c[0], c[1], c[2], s, fl]); return this; }
  halo(x, y, z, size, c, g = 1) { this.halos.push([...this.w(x, y, z), size, c[0] * g, c[1] * g, c[2] * g, 0]); return this; }
  light(x, y, z, c, r, g) { this.L.add(...this.w(x, y, z), c, r, g); return this; }
  build(root, mat, name) {
    const out = [], o = [0, 0, 0]; for (const [key, c] of this.ch) { if (!c.i.length) continue; const n = c.p.length / 3, A = new Uint8Array(n * 4), B = new Uint8Array(n * 4), U = new Uint16Array(n * 2);
      for (let i = 0; i < n; i++) { this.L.at(c.p[i * 3], c.p[i * 3 + 1], c.p[i * 3 + 2], c.n[i * 3], c.n[i * 3 + 1], c.n[i * 3 + 2], o); for (let j = 0; j < 3; j++) { A[i * 4 + j] = Math.min(255, c.c[i * 4 + j] * 255 + .5); B[i * 4 + j] = enc(o[j] * this.k); } A[i * 4 + 3] = Math.min(255, c.c[i * 4 + 3] * 40 + .5); U[i * 2] = c.u[i * 2] * 65535; U[i * 2 + 1] = c.u[i * 2 + 1] * 65535; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(c.p), 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2, true)); g.setAttribute('aC', new THREE.BufferAttribute(A, 4, true)); g.setAttribute('aL', new THREE.BufferAttribute(B, 4, true)); g.setIndex(c.i); g.computeBoundingSphere(); const m = freeze(new THREE.Mesh(g, mat)); m.name = name; m.userData.key = key; root.add(m); out.push(m); }
    this.ch.clear(); return out;
  }
}
/** the shared town material */
export function townMaterial(A, hero, low) {
  return new THREE.ShaderMaterial({ fog: true, uniforms: { ...fogUniforms(), tA: { value: A.map }, tE: { value: A.glow }, uHero: hero }, vertexShader: `attribute vec4 aC,aL; varying vec2 vU; varying vec4 vC; varying vec3 vL; uniform vec4 uHero;
#include <fog_pars_vertex>
${LDEC}
void main(){ vU=uv; vC=vec4(aC.rgb,aC.a*6.375); vec4 w=modelMatrix*vec4(position,1.); vL=ldec(aL.rgb); vec3 h=uHero.xyz-w.xyz; vL+=vec3(.25,.8,1.)*uHero.w*420./(420.+dot(h,h)); vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`, fragmentShader: `varying vec2 vU; varying vec4 vC; varying vec3 vL; uniform sampler2D tA,tE;
#include <common>
#include <fog_pars_fragment>
void main(){ vec4 t=texture2D(tA,vU${low ? '' : ',-.6'}); vec3 e=texture2D(tE,vU${low ? '' : ',-.6'}).rgb; vec3 tn=mix(vec3(1.),vC.rgb,t.a); gl_FragColor=vec4(t.rgb*tn*vL+e*e*tn*vC.a*2.2,1.);
#include <fog_fragment>
}` });
}
export { smoothstep };
