// Undersea City toolkit: one self-lit material for everything that isn't glass, water or a particle. Sun, sky, ripples of light (caustics), depth, fog,
// lamps (baked per vertex) and soft swaying all live in it, so a whole stretch of seabed with its corals and houses is a single draw call.
import * as THREE from 'three'; import { fogUniforms } from '../../lib/atmosphere.js'; import { tileFbm, tileNoise, rng } from '../../lib/noise.js'; import { dataTex } from '../../lib/tex.js';
export const freeze = m => { m.updateMatrix(); m.matrixAutoUpdate = false; return m; };
export const SUN = new THREE.Vector3(.34, .86, .38).normalize();
export const pick = (R, a) => a[R() * a.length | 0];
export const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const hsv = (h, s, v) => { const f = n => { const k = (n + h * 6) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5) ** 2.2, f(3) ** 2.2, f(1) ** 2.2]; };
/** shared uniforms. uCam: x 1 = camera under water, y = daylight left at the camera's depth */
export const U = { uTime: { value: 0 }, tN: { value: null }, uSun: { value: SUN }, uCam: { value: new THREE.Vector4(0, 1, 0, 0) }, uCar: { value: new THREE.Vector4(0, -999, 0, 0) } };
/** r soft fbm, g polyp cells, b sand ripples, a net of light */
export function noiseTex(low) {
  const S = low ? 256 : 512, TAU = Math.PI * 2, C = 11, R = rng(5), cp = Array.from({ length: C * C }, () => [R(), R()]);
  return dataTex(S, S, (u, v) => {
    const f = tileFbm(u, v, 5, low ? 4 : 5, 3); let d1 = 9; const x = u * C, y = v * C, xi = Math.floor(x), yi = Math.floor(y); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const q = cp[((yi + b + C) % C) * C + (xi + a + C) % C], dx = xi + a + q[0] - x, dy = yi + b + q[1] - y; d1 = Math.min(d1, dx * dx + dy * dy); }
    const rp = .5 + .5 * Math.sin(TAU * (v * 9 + (tileNoise(u, v, 4, 8) - .5) * 1.5 + (tileNoise(u, v, 9, 2) - .5) * .5));
    const px = u * TAU - 250, py = v * TAU - 250; let ix = px, iy = py, c = 1; for (let n = 0; n < 5; n++) { const t = 23 * (1 - 3.5 / (n + 1)), a = px + Math.cos(t - ix) + Math.sin(t + iy), b = py + Math.sin(t - iy) + Math.cos(t + ix); ix = a; iy = b; c += 1 / Math.hypot(px / (Math.sin(ix + t) / .005), py / (Math.cos(iy + t) / .005)); }
    c = 1.17 - Math.pow(c / 5, 1.4); return [f, Math.sqrt(d1), rp, Math.min(1, Math.pow(Math.abs(c), 6.5))];
  }, { aniso: low ? 4 : 8 });
}
/** daylight, water colour and light ripples: shared by our material, the road and the cars */
export const SEA = `uniform sampler2D tN; uniform float uTime; uniform vec3 uSun; uniform vec4 uCam;
float seaDay(float y){ return mix(.14,1.,smoothstep(-61.,-30.,y)); }
float caus(vec3 w){ vec2 q=(w.xz-uSun.xz/uSun.y*w.y)*.074; float a=texture2D(tN,q+uTime*vec2(.021,.013)).a, b=texture2D(tN,q.yx*.83+uTime*vec2(-.017,.019)+.37).a; return min(a,b)*2.6+a*b*1.2; }
vec3 seaTop(vec3 col,vec3 w){ if(uCam.x<.5&&w.y<0.){ float L=distance(w,cameraPosition)*w.y/(w.y-cameraPosition.y); col=mix(vec3(.015,.30,.36),col*exp(-L*vec3(.16,.03,.035)),exp(-L*.055)); } return col; }
vec3 seaFar(vec3 col,float d){ return col*mix(vec3(1.),exp(-d*vec3(.0065,.0009,.0004)),uCam.x); }
`;
/** lamps: baked while loading. add(x,y,z,colour,reach,gain) */
export class Lamps {
  constructor() { this.c = 24; this.m = new Map(); }
  add(x, y, z, c, r = 16, g = 1) { const S = this.c, L = [x, y, z, c[0] * g, c[1] * g, c[2] * g, r]; for (let i = Math.floor((x - r) / S); i <= Math.floor((x + r) / S); i++) for (let k = Math.floor((z - r) / S); k <= Math.floor((z + r) / S); k++) { const q = i * 65537 + k; (this.m.get(q) ?? this.m.set(q, []).get(q)).push(L); } }
  at(x, y, z, nx, ny, nz, o) { o[0] = o[1] = o[2] = 0; const L = this.m.get(Math.floor(x / this.c) * 65537 + Math.floor(z / this.c)); if (L) for (const l of L) { const dx = l[0] - x, dy = l[1] - y, dz = l[2] - z, d2 = dx * dx + dy * dy + dz * dz, r2 = l[6] * l[6]; if (d2 > r2) continue; const d = Math.sqrt(d2) + 1e-3, nl = (dx * nx + dy * ny + dz * nz) / d, f = 1 - d2 / r2, w = (nl > 0 ? .3 + .7 * nl : .3 * (1 + nl)) * f * f * 2.4 / (1 + d2 * 9 / r2); o[0] += l[3] * w; o[1] += l[4] * w; o[2] += l[5] * w; } const m = Math.max(o[0], o[1], o[2]); if (m > 1) { const k = (1 + (m - 1) / (1 + (m - 1) * .7)) / m; o[0] *= k; o[1] *= k; o[2] *= k; } return o; }
}
export const enc = l => Math.min(255, Math.sqrt(Math.max(0, l) / 3) * 255 + .5 | 0);
const NO = [0, 0, 0, 0], I4 = new THREE.Matrix4();
class Chunk { constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.w = []; this.x = []; this.i = []; } get size() { return this.p.length / 3; } }
/** geometry writer. Set c (colour or f(u,v,p)), g (glow 0-4), kd (0 smooth .. 1 rough), cell (atlas), sw (sway: f(x,y,z) -> [dx,dy,dz metres, phase]), sp (sway speed) */
export class Kit {
  constructor(cells, { len = 150, L = 1 } = {}) { this.cells = cells; this.len = len; this.L = L; this.ch = new Map(); this.E = I4.elements; this.reset(); this.tag = ''; }
  reset() { this.c = [1, 1, 1]; this.g = 0; this.kd = 0; this.cell = 'flat'; this.sw = null; this.sp = 1; this.sand = 0; return this; }
  set(o) { this.reset(); Object.assign(this, o); return this; }
  /** which stretch of road the following pieces belong to (for culling) */
  at(s, M) { const k = this.tag + Math.floor((((s % this.L) + this.L) % this.L) / this.len); this.C = this.ch.get(k) ?? this.ch.set(k, new Chunk()).get(k); this.C.s ??= s; if (M) this.m(M); return this; }
  m(M) { this.E = (M ?? I4).elements.slice(); const e = this.E; this.flip = e[0] * (e[5] * e[10] - e[9] * e[6]) - e[4] * (e[1] * e[10] - e[9] * e[2]) + e[8] * (e[1] * e[6] - e[5] * e[2]) < 0; return this; }
  w(x, y, z) { const e = this.E; return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; }
  v(x, y, z, nx, ny, nz, u, v, cu = u, cv = v) {
    const C = this.C, e = this.E, r = this.cells[this.cell]; if (!r) throw new Error('no atlas cell ' + this.cell); C.p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
    let a = e[0] * nx + e[4] * ny + e[8] * nz, b = e[1] * nx + e[5] * ny + e[9] * nz, c = e[2] * nx + e[6] * ny + e[10] * nz; const l = Math.hypot(a, b, c) || 1; C.n.push(a / l, b / l, c / l); C.u.push(r[0] + (r[2] - r[0]) * u, r[1] + (r[3] - r[1]) * v);
    const q = typeof this.c === 'function' ? this.c(cu, cv, [x, y, z], ny) : this.c, g = typeof this.g === 'function' ? this.g(cu, cv, [x, y, z]) : this.g; C.c.push(q[0], q[1], q[2], g); const s = this.sw ? this.sw(x, y, z) : NO; if (this.sw) C.w.push(e[0] * s[0] + e[4] * s[1] + e[8] * s[2], e[1] * s[0] + e[5] * s[1] + e[9] * s[2], e[2] * s[0] + e[6] * s[1] + e[10] * s[2], s[3]); else C.w.push(0, 0, 0, 0); C.x.push(this.kd, this.sp / 8, this.sand ?? 0, 0); return C.p.length / 3 - 1;
  }
  t(a, b, c) { this.flip ? this.C.i.push(a, c, b) : this.C.i.push(a, b, c); }
  /** corners counter-clockwise from outside: bottom left, bottom right, top right, top left */
  quad(a, b, c, d, uv = [0, 0, 1, 1]) { const e = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], f = [d[0] - b[0], d[1] - b[1], d[2] - b[2]], n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], o = this.v(...a, ...n, uv[0], uv[1], 0, 0); this.v(...b, ...n, uv[2], uv[1], 1, 0); this.v(...c, ...n, uv[2], uv[3], 1, 1); this.v(...d, ...n, uv[0], uv[3], 0, 1); this.t(o, o + 1, o + 2); this.t(o, o + 2, o + 3); return this; }
  /** x,z centre, y bottom; faces out of f b l r t u; S = metres per atlas cell (repeats) */
  box(x, y, z, w, h, d, faces = 'fblrt', S = 0) {
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = y + h, F = { f: [[x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], w, h], b: [[x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], w, h], r: [[x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], d, h], l: [[x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], d, h], t: [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], w, d], u: [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], w, d] };
    for (const k of faces) { const q = F[k]; S ? this.grid(q, Math.max(1, Math.round(q[4] / S)), Math.max(1, Math.round(q[5] / S))) : this.quad(q[0], q[1], q[2], q[3]); } return this;
  }
  /** one flat face cut into nx * ny atlas cells */
  grid(q, nx, ny, cells = null) { const [a, b, c, d] = q, L = (p, r, t) => [p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t, p[2] + (r[2] - p[2]) * t], P = (i, j) => L(L(a, b, i / nx), L(d, c, i / nx), j / ny); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { if (cells) this.cell = cells(i, j); this.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)); } return this; }
  /** any curved surface f(u,v) -> [x,y,z]; u runs round (closed = first and last column share normals), outside = du x dv. rep = atlas repeats */
  sheet(nu, nv, f, { closed = false, rep = [1, 1], both = false } = {}) {
    const P = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i / nu, j / nv)); const W = nu + 1, G = (i, j) => P[j * W + i], pass = sg => { const o0 = this.C.size;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = closed ? G((i + 1) % nu, j) : G(Math.min(nu, i + 1), j), b = closed ? G((i - 1 + nu) % nu, j) : G(Math.max(0, i - 1), j), c = G(i, Math.min(nv, j + 1)), d = G(i, Math.max(0, j - 1)); let ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2]; const vx = c[0] - d[0], vy = c[1] - d[1], vz = c[2] - d[2]; if (ux * ux + uy * uy + uz * uz < 1e-9) { const jj = j === 0 ? 1 : j - 1, e = closed ? G((i + 1) % nu, jj) : G(Math.min(nu, i + 1), jj), h = closed ? G((i - 1 + nu) % nu, jj) : G(Math.max(0, i - 1), jj); ux = e[0] - h[0]; uy = e[1] - h[1]; uz = e[2] - h[2]; }
        const p = G(i, j); this.v(p[0], p[1], p[2], sg * (uy * vz - uz * vy), sg * (uz * vx - ux * vz), sg * (ux * vy - uy * vx), (i / nu * rep[0]) % 1.0001, (j / nv * rep[1]) % 1.0001, i / nu, j / nv); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o0 + j * W + i, b = a + 1, c = a + W, d = c + 1; sg > 0 ? (this.t(a, b, d), this.t(a, d, c)) : (this.t(a, d, b), this.t(a, c, d)); } }; pass(1); if (both) pass(-1); return this;
  }
  /** surface of revolution round x,z. prof [[r,y],...] from bottom to top */
  lathe(x, z, n, prof, { arc = 1, a0 = 0, f = null, rep } = {}) { const K = prof.length - 1; return this.sheet(n, K, (u, v) => { const q = prof[Math.round(v * K)], a = -(a0 + u * arc) * 6.28318, r = q[0] * (f ? f(u, v) : 1); return [x + Math.cos(a) * r, q[1], z + Math.sin(a) * r]; }, { closed: arc === 1, rep }); }
  ball(x, y, z, r, n = 8, k = 5, sy = 1, sz = 1) { return this.sheet(n, k, (u, v) => { const a = -u * 6.28318, b = (v - .5) * 3.14159, c = Math.max(.001, Math.cos(b)) * r; return [x + Math.cos(a) * c, y + Math.sin(b) * r * sy, z + Math.sin(a) * c * sz]; }, { closed: true }); }
  /** round tube along points; r number or f(t) */
  tube(pts, r, n = 5, { cap = false } = {}) {
    const m = pts.length - 1, R = typeof r === 'function' ? r : () => r, T = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(m, i + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; return d.map(x => x / l); }); let N = Math.abs(T[0][1]) > .9 ? [1, 0, 0] : [0, 1, 0]; const F = T.map(t => { const k = N[0] * t[0] + N[1] * t[1] + N[2] * t[2]; let q = [N[0] - k * t[0], N[1] - k * t[1], N[2] - k * t[2]]; const l = Math.hypot(...q) || 1; N = q = q.map(x => x / l); return [q, [t[1] * q[2] - t[2] * q[1], t[2] * q[0] - t[0] * q[2], t[0] * q[1] - t[1] * q[0]]]; });
    return this.sheet(n, cap ? m + 1 : m, (u, v) => { let i = Math.round(v * (cap ? m + 1 : m)), rr; if (i > m) { i = m; rr = .001; } else rr = R(i / m); const [a, b] = F[i], c = Math.cos(u * 6.28318) * rr, s = Math.sin(u * 6.28318) * rr, p = pts[i]; return [p[0] + a[0] * c + b[0] * s, p[1] + a[1] * c + b[1] * s, p[2] + a[2] * c + b[2] * s]; }, { closed: true });
  }
  /** turns everything written so far into meshes. lamps + ground darkening are baked here; ground(x,z) -> height or null */
  build(root, mat, name, { lamps = null, ground = null, one = false } = {}) {
    const out = [], o = [0, 0, 0]; for (const [key, c] of this.ch) { if (!c.i.length) continue; const n = c.size, A = new Uint8Array(n * 4), B = new Uint8Array(n * 4), X = new Uint8Array(n * 4), W = new Int16Array(n * 4), N = new Int8Array(n * 4), Q = new Uint16Array(n * 2);
      for (let i = 0; i < n; i++) { const x = c.p[i * 3], y = c.p[i * 3 + 1], z = c.p[i * 3 + 2]; if (lamps) lamps.at(x, y, z, c.n[i * 3], c.n[i * 3 + 1], c.n[i * 3 + 2], o); for (let j = 0; j < 3; j++) { A[i * 4 + j] = Math.min(255, Math.sqrt(Math.max(0, c.c[i * 4 + j])) * 255 + .5); B[i * 4 + j] = enc(o[j]); N[i * 4 + j] = c.n[i * 3 + j] * 127; W[i * 4 + j] = Math.max(-1, Math.min(1, c.w[i * 4 + j] / 8)) * 32767; X[i * 4 + j] = Math.min(255, c.x[i * 4 + j] * 255 + .5); } W[i * 4 + 3] = (((c.w[i * 4 + 3] % 6.28318) + 6.28318) % 6.28318) / 6.28318 * 32767; A[i * 4 + 3] = Math.min(255, c.c[i * 4 + 3] / 4 * 255 + .5); let ao = 1; if (ground) { const g = ground(x, z); if (g !== null) ao = .42 + .58 * Math.min(1, Math.max(0, (y - g) / 2.6)); } B[i * 4 + 3] = ao * 255; Q[i * 2] = c.u[i * 2] * 65535; Q[i * 2 + 1] = c.u[i * 2 + 1] * 65535; }
      const g = new THREE.BufferGeometry(), S = (k, a, s, nm = true) => g.setAttribute(k, new THREE.BufferAttribute(a, s, nm)); S('position', new Float32Array(c.p), 3, false); S('normal', N, 4); S('uv', Q, 2); S('aC', A, 4); S('aL', B, 4); S('aW', W, 4); S('aX', X, 4); g.setIndex(c.i); g.computeBoundingBox(); g.computeBoundingSphere(); g.boundingSphere.radius += 2; const m = new THREE.Mesh(g, mat); m.name = name; m.userData.key = key; root?.add(m); out.push(m); if (!one) freeze(m); }
    this.ch.clear(); return out;
  }
}
/** the shared material. cut: leaves with see-through cells. head/body: extra vertex code for things that move by themselves (`p` = local position, `nn` = normal) */
export function seaMaterial(atlas, low, { keep = 0, cut = false, head = '', body = '', side = THREE.FrontSide, uniforms = {}, tint = '', fhead = '' } = {}) {
  return new THREE.ShaderMaterial({ fog: true, side: cut ? THREE.DoubleSide : side, uniforms: { ...fogUniforms(), ...U, tA: { value: atlas }, ...uniforms }, vertexShader: `attribute vec4 aC,aL,aW,aX; varying vec2 vU; varying vec4 vC,vL; varying vec3 vN,vW,vO; varying float vK; uniform float uTime; uniform vec4 uCar;
#include <fog_pars_vertex>
${head}
void main(){ vU=uv; vC=vec4(aC.rgb*aC.rgb,aC.a*4.); vL=vec4(aL.rgb*aL.rgb*3.,aL.a); vK=aX.x-aX.z; vec3 p=position, nn=normal; vO=p; float ii=0.;
#ifdef USE_INSTANCING
 ii=float(gl_InstanceID)*1.7;
#endif
 p+=aW.xyz*8.*sin(uTime*aX.y*8.+aW.w*6.28318+ii); ${body}
#ifdef USE_INSTANCING
 vec4 w=modelMatrix*instanceMatrix*vec4(p,1.); vN=mat3(modelMatrix)*mat3(instanceMatrix)*nn;
#else
 vec4 w=modelMatrix*vec4(p,1.); vN=mat3(modelMatrix)*nn;
#endif
 vW=w.xyz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`, fragmentShader: `varying vec2 vU; varying vec4 vC,vL; varying vec3 vN,vW,vO; varying float vK; uniform sampler2D tA; ${fhead}
${SEA}
#include <common>
#include <fog_pars_fragment>
void main(){ vec4 tx=texture2D(tA,vU${low ? '' : ',-.5'}); ${cut ? 'if(tx.a<.45) discard; tx.a=0.;' : ''} vec3 n=normalize(vN); ${cut || side === THREE.DoubleSide ? 'if(!gl_FrontFacing) n=-n;' : ''} vec3 V=normalize(cameraPosition-vW);
 vec3 al=vC.rgb*tx.rgb; ${cut ? '' : `if(vK>.02){ vec3 an=abs(n); vec2 q=an.y>.62?vO.xz:an.x>an.z?vO.zy:vO.xy; vec4 a=texture2D(tN,q*.085), b=texture2D(tN,q*.55); float h=a.r*.6+b.r*.55-b.g*.28; al*=mix(1.,clamp(.42+h*1.12,.25,1.5),vK);
 ${low ? '' : 'float fd=1.-smoothstep(25.,90.,distance(cameraPosition,vW)); if(fd>0.){ vec3 dx=dFdx(vW),dy=dFdy(vW); float hx=dFdx(h),hy=dFdy(h); vec3 r1=cross(dy,n),r2=cross(n,dx); float de=dot(dx,r1); n=normalize(abs(de)*n-sign(de)*(hx*r1+hy*r2)*vK*fd*.55); }'} }`}
 if(vK<-.02){ vec2 q=vO.xz; float r=texture2D(tN,q*.03).r, rp=texture2D(tN,q*vec2(.045,.05)+r*.12).b, g=texture2D(tN,q*.7).r; float fd=1.-smoothstep(30.,130.,distance(cameraPosition,vW)); al*=.72+.4*r+.22*g+(rp-.5)*.24*fd*-vK; n=normalize(n+vec3(0.,0.,(rp-.5)*.5*fd)); }
 ${tint}
 float D=seaDay(vW.y), wet=smoothstep(.25,-.35,vW.y), up=n.y*.5+.5, nl=dot(n,uSun);
 vec3 li; if(wet<1.) li=mix(vec3(.26,.24,.20),vec3(.34,.46,.64),up)*vL.a+vec3(1.75,1.5,1.12)*max(nl,0.)*smoothstep(.55,1.,vL.a); 
 if(wet>0.){ float ca=caus(vW); vec3 wl=mix(vec3(.13,.19,.18),vec3(.13,.36,.40),up*up)*D*vL.a+vec3(.80,.80,.62)*D*max(nl*.8+.2,0.)*mix(.45,1.,vL.a)*(.30+1.75*ca*mix(.35,1.,D)); li=mix(li,wl,wet); }
 float rim=pow(1.-max(dot(n,V),0.),3.); vec3 em=al*(vC.a*mix(1.,tx.a,step(.004,tx.a))+tx.a*1.5), col=al*(li+vL.rgb)+rim*wet*D*vec3(.05,.20,.24)*vL.a;
 float ds=distance(cameraPosition,vW); col=seaTop(seaFar(em,ds*.3)+seaFar(col,ds*${(1 - keep).toFixed(2)}),vW); gl_FragColor=vec4(col,1.);
#include <fog_fragment>
${keep ? `gl_FragColor.rgb=mix(gl_FragColor.rgb,col,${(keep * .8).toFixed(2)}*uCam.x);` : ''}
}` });
}
