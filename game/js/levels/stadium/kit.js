// Geometry kit for Monster Stadium. All scenery is drawn with one atlas and light baked per vertex (floodlights, lamps, screens); moving things share the
// same builder and a small lit shader. No real lights, so a frame costs one texture read per pixel for most of the picture.
import * as THREE from 'three'; import { fogUniforms } from '../../lib/atmosphere.js'; import { smoothstep, clamp } from '../../lib/noise.js'; import { EAST, WEST } from './route.js';
export const freeze = m => { m.updateMatrix(); m.matrixAutoUpdate = false; return m; };
export const pick = (R, a) => a[R() * a.length | 0];
export const C = { gold: [1, .62, .2], amber: [1, .42, .06], red: [1, .09, .05], pink: [1, .12, .5], violet: [.5, .2, 1], blue: [.12, .38, 1], cyan: [.08, .8, 1], lime: [.45, 1, .12], white: [1, .95, .86], cold: [.8, .92, 1] };
export const GREEN = [.05, .5, .12];
/** how far inside the bowl a point is: 1 on the dirt, 0 behind the stands */
export const inBowl = (x, z) => { const e = x > EAST ? Math.hypot(x - EAST, z) : Math.abs(z); return (1 - smoothstep(128, 150, e)) * smoothstep(WEST - 24, WEST - 2, x); };
/** baked light: night ambient, floodlight wash inside the bowl, and any number of local lamps */
export class Lights {
  constructor() { this.cell = 30; this.m = new Map(); this.sky = [.21, .19, .33]; this.gnd = [.15, .10, .13]; }
  add(x, y, z, c, r = 18, g = 1) { const S = this.cell, L = [x, y, z, c[0] * g, c[1] * g, c[2] * g, r]; for (let i = Math.floor((x - r) / S); i <= Math.floor((x + r) / S); i++) for (let k = Math.floor((z - r) / S); k <= Math.floor((z + r) / S); k++) { const q = i * 65537 + k; (this.m.get(q) ?? this.m.set(q, []).get(q)).push(L); } }
  at(x, y, z, nx, ny, nz, o) {
    const u = ny * .5 + .5; for (let i = 0; i < 3; i++) o[i] = this.gnd[i] + (this.sky[i] - this.gnd[i]) * u;
    const b = y < 36 ? inBowl(x, z) : 0; if (b > 0) { // four corner towers and the roof edge: strong from above, a bit from every side
      const t = b * (.30 + .52 * Math.max(0, ny) + .20 * Math.max(0, nx * .55 + nz * .5 + .3) + .16 * Math.max(0, -nx * .5 - nz * .6 + .2)); o[0] += t * 1.02; o[1] += t * .97; o[2] += t * .92; }
    const L = this.m.get(Math.floor(x / this.cell) * 65537 + Math.floor(z / this.cell)); if (L) for (const l of L) { const dx = l[0] - x, dy = l[1] - y, dz = l[2] - z, d2 = dx * dx + dy * dy + dz * dz, r2 = l[6] * l[6]; if (d2 > r2) continue; const d = Math.sqrt(d2) + 1e-3, nl = (dx * nx + dy * ny + dz * nz) / d, f = 1 - d2 / r2, w = (nl > 0 ? .25 + .75 * nl : .25 * (1 + nl)) * f * f * 2.3 / (1 + d2 * 12 / r2); o[0] += l[3] * w; o[1] += l[4] * w; o[2] += l[5] * w; }
    const m = Math.max(o[0], o[1], o[2]); if (m > 1) { const k = (1 + (m - 1) / (1 + (m - 1) * .8)) / m; o[0] *= k; o[1] *= k; o[2] *= k; } return o;
  }
}
const LS = 4; export const enc = l => { const v = Math.sqrt(Math.max(0, l) / LS) * 255; return v > 255 ? 255 : v + .5 | 0; };
export const LDEC = `vec3 ldec(vec3 a){ return a*a*${LS.toFixed(1)}; }`;
export function bakeGeo(g, L, k = 1) { const p = g.attributes.position, n = g.attributes.normal, A = new Uint8Array(p.count * 4), o = [0, 0, 0]; for (let i = 0; i < p.count; i++) { L.at(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), o); for (let j = 0; j < 3; j++) A[i * 4 + j] = enc(o[j] * k); A[i * 4 + 3] = 255; } g.setAttribute('aL', new THREE.BufferAttribute(A, 4, true)); return g; }
const _m = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _t = new THREE.Vector3();
export const mat4 = (x = 0, y = 0, z = 0, yaw = 0, k = 1, pitch = 0, roll = 0) => new THREE.Matrix4().compose(_t.set(x, y, z), _q.setFromEuler(_e.set(pitch, yaw, roll, 'YXZ')), typeof k === 'number' ? _s.set(k, k, k) : _s.set(...k));
/** one buffer of geometry. Material = {r: atlas rectangle, c: tint, g: glow, s: shine}. x = extra vec4 for the moving-part shaders */
export class Geo {
  constructor(cells) { this.cells = cells; this.p = []; this.n = []; this.u = []; this.c = []; this.x = []; this.i = []; this.M = new THREE.Matrix4(); this.X = [0, 0, 0, 0]; }
  at(x, y, z, yaw, k, pitch, roll) { this.M = x?.isMatrix4 ? x : mat4(x, y, z, yaw, k, pitch, roll); return this; }
  tag(a = 0, b = 0, c = 0, d = 0) { this.X = [a, b, c, d]; return this; }
  m(cell, c = [1, 1, 1], g = 0, s = 0) { const r = this.cells[cell]; if (!r) throw new Error('no atlas cell ' + cell); return { r, c, g, s }; }
  flat(c, s = 0) { return { r: this.cells.flat, c, g: 0, s }; }
  glow(c, g = 1.6) { return { r: this.cells.flat, c, g, s: 0 }; }
  w(x, y, z) { const e = this.M.elements; return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; }
  v(x, y, z, nx, ny, nz, u, v, m) { const e = this.M.elements, r = m.r, c = m.f ? m.f(x, y, z, nx, ny, nz) : m.c; this.p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); let a = e[0] * nx + e[4] * ny + e[8] * nz, b = e[1] * nx + e[5] * ny + e[9] * nz, d = e[2] * nx + e[6] * ny + e[10] * nz; const l = Math.hypot(a, b, d) || 1; this.n.push(a / l, b / l, d / l); this.u.push(r[0] + (r[2] - r[0]) * u, r[1] + (r[3] - r[1]) * v); this.c.push(c[0], c[1], c[2], c[3] ?? m.g); this.x.push(this.X[0], this.X[1], this.X[2], m.s ?? 0); return this.p.length / 3 - 1; }
  /** bl, br, tr, tl seen from outside */
  quad(a, b, c, d, m, uv = [0, 0, 1, 1], N = null) { if (!N) { const e = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], f = [d[0] - b[0], d[1] - b[1], d[2] - b[2]]; N = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...N) || 1; N = N.map(x => x / l); } const o = this.v(...a, ...N, uv[0], uv[1], m); this.v(...b, ...N, uv[2], uv[1], m); this.v(...c, ...N, uv[2], uv[3], m); this.v(...d, ...N, uv[0], uv[3], m); this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); return this; }
  /** plate facing +z */
  wall(x, y, z, w, h, m, uv) { return this.quad([x, y, z], [x + w, y, z], [x + w, y + h, z], [x, y + h, z], m, uv, [0, 0, 1]); }
  /** x,z centre, y bottom; S = metres per atlas cell; faces from f b l r t u */
  box(x, y, z, w, h, d, m, { S = 4, faces = 'fblrt', top = null } = {}) { const X = w / 2, Z = d / 2, uw = Math.min(1, w / S), ud = Math.min(1, d / S), uh = Math.min(1, h / S), x0 = x - X, x1 = x + X, z0 = z - Z, z1 = z + Z, y1 = y + h; for (const f of faces) f === 'f' ? this.quad([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], m, [0, 0, uw, uh], [0, 0, 1]) : f === 'b' ? this.quad([x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], m, [0, 0, uw, uh], [0, 0, -1]) : f === 'r' ? this.quad([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], m, [0, 0, ud, uh], [1, 0, 0]) : f === 'l' ? this.quad([x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], m, [0, 0, ud, uh], [-1, 0, 0]) : f === 't' ? this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top ?? m, [0, 0, uw, ud], [0, 1, 0]) : this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], m, [0, 0, uw, ud], [0, -1, 0]); return this; }
  /** generic smooth grid: f(i/nu, j/nv) -> [x,y,z]; normals from the surface itself; flip turns it inside out */
  grid(nu, nv, f, m, { flip = false, rep = [1, 1] } = {}) {
    const P = [], N = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i / nu, j / nv)); const e = 1e-3, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, a = sub(f(u + e, v), f(u - e, v)), b = sub(f(u, v + e), f(u, v - e)); let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const l = Math.hypot(...n); if (l < 1e-12) { const q = sub(f(u, Math.min(.98, Math.max(.02, v))), f(u + .5, Math.min(.98, Math.max(.02, v)))); n = v > .5 ? sub(f(u, v), f(u, v - .05)) : sub(f(u, v), f(u, v + .05)); const l2 = Math.hypot(...n) || 1; n = n.map(x => x / l2 * (flip ? -1 : 1)); } else n = n.map(x => x / l); N.push(flip ? n.map(x => -x) : n); }
    const o = this.p.length / 3, M = [m].flat(); for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) this.v(...P[k], ...N[k], M[0].r === this.cells.flat ? .5 : (i / nu * rep[0]) % 1.0001, M[0].r === this.cells.flat ? .5 : (j / nv * rep[1]) % 1.0001, M[0]);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; flip ? this.i.push(a, c, b, b, c, d) : this.i.push(a, b, c, b, d, c); } return this;
  }
  ball(x, y, z, r, m, n = 10, k = 6, s = [1, 1, 1]) { return this.grid(n, k, (u, v) => { const a = u * 6.28319, b = (v - .5) * 3.14159, c = Math.cos(b); return [x + Math.cos(a) * c * r * s[0], y + Math.sin(b) * r * s[1], z - Math.sin(a) * c * r * s[2]]; }, m); }
  /** surface of revolution round the y axis (axis 'x' or 'z' lay it down). prof [[r,y],...] bottom to top */
  lathe(x, y, z, n, prof, m, axis = 'y') { const K = prof.length - 1; return this.grid(n, K, (u, v) => { const t = clamp(v) * K, i = Math.min(K - 1, Math.floor(t)), q = t - i, r = prof[i][0] + (prof[i + 1][0] - prof[i][0]) * q, h = prof[i][1] + (prof[i + 1][1] - prof[i][1]) * q, a = u * 6.28319, c = Math.cos(a) * r, s = -Math.sin(a) * r; return axis === 'y' ? [x + c, y + h, z + s] : axis === 'x' ? [x + h, y + c, z + s] : [x + s, y + c, z + h]; }, m); }
  bar(p, q, r, m, n = 4, r1 = r) { const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d) || 1, t = d.map(x => x / L), up = Math.abs(t[1]) > .95 ? [1, 0, 0] : [0, 1, 0]; let a = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]]; const la = Math.hypot(...a); a = a.map(x => x / la); const b = [t[1] * a[2] - t[2] * a[1], t[2] * a[0] - t[0] * a[2], t[0] * a[1] - t[1] * a[0]], o = this.p.length / 3; for (let k = 0; k < n; k++) { const g = (k + .5) / n * 6.28319, c = Math.cos(g), s = Math.sin(g), N = [0, 1, 2].map(i => a[i] * c + b[i] * s); this.v(p[0] + N[0] * r, p[1] + N[1] * r, p[2] + N[2] * r, ...N, .5, .5, m); this.v(q[0] + N[0] * r1, q[1] + N[1] * r1, q[2] + N[2] * r1, ...N, .5, .5, m); } for (let k = 0; k < n; k++) { const x = o + k * 2, y = o + (k + 1) % n * 2; this.i.push(x, y, y + 1, x, y + 1, x + 1); } return this; }
  path(pts, r, m, n = 5) { for (let i = 0; i < pts.length - 1; i++) this.bar(pts[i], pts[i + 1], typeof r === 'number' ? r : r[i], m, n, typeof r === 'number' ? r : r[i + 1]); return this; }
  /** horn, tail or tooth: tapering tube through points */
  horn(pts, r0, r1, m, n = 6) { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), k = pts.length * 2, P = [], R = []; for (let i = 0; i <= k; i++) { P.push(c.getPoint(i / k).toArray()); R.push(r0 + (r1 - r0) * i / k); } return this.path(P, R, m, n); }
  /** flat shape in the z,y plane with a thickness along x: fins, spikes, wings */
  fin(pts, x, t, m) { const X = t / 2; for (const s of [1, -1]) { const o = this.p.length / 3; for (const [z, y] of pts) this.v(x + s * X, y, z, s, 0, 0, .5, .5, m); for (let i = 1; i < pts.length - 1; i++) s > 0 ? this.i.push(o, o + i + 1, o + i) : this.i.push(o, o + i, o + i + 1); } for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; this.quad([x + X, a[1], a[0]], [x + X, b[1], b[0]], [x - X, b[1], b[0]], [x - X, a[1], a[0]], m); } return this; }
  /** car-like shell along z. secs [z, halfWidth, yBottom, yTop, squareness(2 round..8 boxy)] back to front, ends closed */
  loft(secs, n, m, caps = true) {
    const ring = q => { const K = secs.length - 1, t = clamp(q) * K, i = Math.min(K - 1, Math.floor(t)), f = t - i; return secs[i].map((v, k) => v + (secs[i + 1][k] - v) * f); }, pt = (u, s) => { const a = u * 6.28319 + .3927, e = 2 / (s[4] ?? 4), c = Math.cos(a), d = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** e * s[1], (s[2] + s[3]) / 2 + Math.sign(d) * Math.abs(d) ** e * (s[3] - s[2]) / 2, s[0]]; };
    this.grid(n, secs.length - 1, (u, v) => pt(u, ring(v)), m); if (caps) for (const [s, d] of [[secs[0], -1], [secs.at(-1), 1]]) { const o = this.v(0, (s[2] + s[3]) / 2, s[0], 0, 0, d, .5, .5, m); for (let i = 0; i <= n; i++) this.v(...pt(i / n, s), 0, 0, d, .5, .5, m); for (let i = 0; i < n; i++) d > 0 ? this.i.push(o, o + 1 + i, o + 2 + i) : this.i.push(o, o + 2 + i, o + 1 + i); } return this;
  }
  /** static: bake light. moving: keep x (extra data) instead */
  geometry(L = null) { const n = this.p.length / 3, A = new Uint8Array(n * 4), U = new Uint16Array(n * 2), g = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) A[i * 4 + j] = clamp(this.c[i * 4 + j]) * 255; A[i * 4 + 3] = Math.min(255, this.c[i * 4 + 3] * 40); U[i * 2] = clamp(this.u[i * 2]) * 65535; U[i * 2 + 1] = clamp(this.u[i * 2 + 1]) * 65535; }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2, true)); g.setAttribute('aC', new THREE.BufferAttribute(A, 4, true)); g.setIndex(this.i); if (L) { bakeGeo(g, L); g.deleteAttribute('normal'); } else g.setAttribute('aX', new THREE.BufferAttribute(new Float32Array(this.x), 4)); g.computeBoundingSphere(); return g; }
}
/** static scenery, cut into squares of S metres. Use kit.g(x,z) to get the buffer for a place */
export class Kit {
  constructor(L, cells, S) { Object.assign(this, { L, cells, S }); this.ch = new Map(); this.tag = ''; }
  g(x, z) { const k = this.tag + Math.floor((x + 1200) / this.S) + ',' + Math.floor((z + 600) / this.S); let c = this.ch.get(k); if (!c) this.ch.set(k, c = new Geo(this.cells)); return c; }
  build(root, mat) { const out = []; for (const [k, c] of this.ch) { if (!c.i.length) continue; const m = freeze(new THREE.Mesh(c.geometry(this.L), mat)); m.name = 'kit'; m.userData.key = k; root.add(m); out.push(m); } this.ch.clear(); return out; }
}
export function kitMaterial(map, low) {
  return new THREE.ShaderMaterial({ fog: true, uniforms: { ...fogUniforms(), tA: { value: map } }, vertexShader: `attribute vec4 aC,aL; varying vec2 vU; varying vec4 vC; varying vec3 vL;
#include <fog_pars_vertex>
${LDEC}
void main(){ vU=uv; vC=vec4(aC.rgb*aC.rgb,aC.a*6.375); vL=ldec(aL.rgb); vec4 mvPosition=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`, fragmentShader: `varying vec2 vU; varying vec4 vC; varying vec3 vL; uniform sampler2D tA;
#include <common>
#include <fog_pars_fragment>
void main(){ vec4 t=texture2D(tA,vU${low ? '' : ',-.5'}); gl_FragColor=vec4(t.rgb*vC.rgb*(vL*(1.-min(1.,vC.a+t.a*0.))+vC.a),1.);
#include <fog_fragment>
}` });
}
/** lit shader for moving things. opts.vert: GLSL run in object space with vec3 p,n and vec4 aX available */
export const LAMPS = [[330, 74, 210], [330, 74, -210], [-60, 80, 226], [-60, 80, -226], [-420, 74, 190], [-420, 74, -190]];
export function propMaterial(map, { uniforms = {}, pars = '', vert = '', frag = '', inst = false, attrs = '', low = false } = {}) {
  return new THREE.ShaderMaterial({ fog: true, uniforms: { ...fogUniforms(), tA: { value: map }, uL: { value: new THREE.Vector3(1, 1, 1) }, uTime: { value: 0 }, ...uniforms }, vertexShader: `attribute vec4 aC,aX; varying vec2 vU; varying vec4 vC; varying vec3 vN,vW,vE; varying float vS; uniform vec3 uL; uniform float uTime; ${attrs} ${pars}
#include <fog_pars_vertex>
void main(){ vU=uv; vC=vec4(aC.rgb*aC.rgb,aC.a*6.375); vS=aX.w; vec3 p=position,n=normal; vE=uL; mat4 M=modelMatrix;
 ${inst ? 'mat4 I=instanceMatrix;' : 'mat4 I=mat4(1.);'} ${vert}
 vec4 w=M*I*vec4(p,1.); vW=w.xyz; vN=normalize(mat3(M)*mat3(I)*n); vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`, fragmentShader: `varying vec2 vU; varying vec4 vC; varying vec3 vN,vW,vE; varying float vS; uniform sampler2D tA; uniform float uTime; ${pars}
#include <common>
#include <fog_pars_fragment>
void main(){ vec4 t=texture2D(tA,vU); vec3 al=t.rgb*vC.rgb,N=normalize(vN),V=normalize(cameraPosition-vW); float gl=vC.a,sh=vS; ${frag}
 float d1=max(0.,dot(N,vec3(.42,.80,.43))),d2=max(0.,dot(N,vec3(-.55,.62,-.56))); vec3 amb=mix(vec3(.12,.085,.10),vec3(.20,.21,.36),N.y*.5+.5);
 vec3 c=al*(amb+vE*(d1*vec3(.72,.70,.66)+d2*vec3(.40,.46,.56)+.10)); 
 if(sh>.01){ vec3 R=reflect(-V,N); float fr=.05+.95*pow(1.-max(0.,dot(N,V)),5.); float q=pow(max(0.,dot(R,vec3(.42,.80,.43))),90.)*3.+pow(max(0.,dot(R,vec3(-.55,.62,-.56))),60.)*1.6; float hz=smoothstep(-.05,.25,R.y); c+=sh*vE*(q*vec3(1.,.96,.9)+fr*mix(vec3(.10,.07,.06),vec3(.55,.55,.75),hz)*(.6+.4*step(.5,fract(R.x*4.+R.z*3.)))); }
 gl_FragColor=vec4(c*(1.-min(1.,gl))+t.rgb*vC.rgb*gl,1.);
#include <fog_fragment>
}` });
}
