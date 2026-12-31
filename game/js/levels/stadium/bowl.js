// The arena: two tiers of stands all the way round, boxes, roof, floodlight towers, big screens and the two tunnels under the west stand.
// Proportions follow real bowls: lower tier about 26 degrees, upper about 37, gangway every 13 m, a door into the lower tier every third block.
import * as THREE from 'three'; import { fogUniforms } from '../../lib/atmosphere.js'; import { C, bakeGeo, freeze, LDEC, LAMPS, mat4, pick } from './kit.js'; import { EAST, WEST, TUN } from './route.js'; import { rng } from '../../lib/noise.js';
export const F = 111, RC = 26, BACK = 35.5, LOW = { o: .5, y: 2.4, t: .85, h: .42, n: 22 }, UP = { o: 15, y: 17, t: .82, h: .62, n: 24 }, TZ = 76;
const PC = [{ k: 'l', x: WEST + RC, z: F, dx: 1, dz: 0, nx: 0, nz: 1, len: EAST - WEST - RC }, { k: 'a', cx: EAST, cz: 0, r: F, f: t => [Math.sin(t), Math.cos(t)], len: Math.PI * F }, { k: 'l', x: EAST, z: -F, dx: -1, dz: 0, nx: 0, nz: -1, len: EAST - WEST - RC }, { k: 'a', cx: WEST + RC, cz: RC - F, r: RC, f: t => [-Math.sin(t), -Math.cos(t)], len: Math.PI / 2 * RC }, { k: 'l', x: WEST, z: RC - F, dx: 0, dz: 1, nx: -1, nz: 0, len: 2 * (F - RC) }, { k: 'a', cx: WEST + RC, cz: F - RC, r: RC, f: t => [-Math.cos(t), Math.sin(t)], len: Math.PI / 2 * RC }];
{ let u = 0; for (const p of PC) { p.u = u; u += p.len; } }
export const PERIM = PC.at(-1).u + PC.at(-1).len;
/** blocks of seats: {p: piece, a, b: metres along the piece at the front row, i, u} */
export const BLOCKS = PC.flatMap((p, pi) => { const n = Math.max(2, Math.round(p.len / 13.2)); return Array.from({ length: n }, (_, k) => ({ p, pi, a: p.len * k / n, b: p.len * (k + 1) / n, u: p.u + p.len * (k + .5) / n })); }).map((b, i) => ({ ...b, i }));
/** point at `a` metres along piece p, o metres back from the front wall -> [x, z, nx, nz] (n points away from the pitch) */
export const spot = (p, a, o) => { if (p.k === 'l') return [p.x + p.dx * a + p.nx * o, p.z + p.dz * a + p.nz * o, p.nx, p.nz]; const [x, z] = p.f(a / p.r); return [p.cx + x * (p.r + o), p.cz + z * (p.r + o), x, z]; };
export const stretch = (p, o) => p.k === 'l' ? 1 : (p.r + o) / p.r;
export const inTunnelGap = (x, z, m = 13.4) => x < WEST + 3 && Math.abs(Math.abs(z) - TZ) < m;
const HUES = [[.95, .26, .10], [.98, .62, .10], [.10, .42, .85], [.44, .16, .78], [.92, .16, .42], [.06, .55, .55]];
export const blockHue = b => [0, 0, 1, 1, 0, 1, 2, 2, 3, 2, 3, 3, 4, 4, 5, 4, 5, 5][Math.floor(b.i / 2) % 18];
export function led(tex, ribbon, time) {
  const P = [], U = [], A = [], I = []; const api = {
    /** quad bl,br,tr,tl; mode 0 = screen page wheel, 1 = running strip (u in strip lengths) */
    quad(a, b, c, d, mode, ph = 0, uv = [0, 0, 1, 1]) { const o = P.length / 3; P.push(...a, ...b, ...c, ...d); U.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]); for (let i = 0; i < 4; i++) A.push(mode, ph); I.push(o, o + 1, o + 2, o, o + 2, o + 3); },
    build(root, low) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aM', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I);
      const m = freeze(new THREE.Mesh(g, new THREE.ShaderMaterial({ fog: true, uniforms: { ...fogUniforms(), tS: { value: tex }, tR: { value: ribbon }, uTime: time, uHot: { value: 0 } }, vertexShader: `attribute vec2 aM; varying vec2 vU,vM; 
#include <fog_pars_vertex>
void main(){ vU=uv; vM=aM; vec4 mvPosition=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`, fragmentShader: `varying vec2 vU,vM; uniform sampler2D tS,tR; uniform float uTime,uHot;
#include <common>
#include <fog_pars_fragment>
vec3 pg(float i,vec2 u,vec2 dx,vec2 dy){ i=mod(i,8.); vec2 o=vec2(mod(i,2.),3.-floor(i*.5)); return textureGrad(tS,(o+clamp(u,.004,.996))*vec2(.5,.25),dx*vec2(.5,.25),dy*vec2(.5,.25)).rgb; }
void main(){ vec3 c; vec2 dx=dFdx(vU),dy=dFdy(vU); if(vM.x>.5){ c=textureGrad(tR,vec2(vU.x-uTime*.035,vU.y),dx,dy).rgb; float n=fwidth(vU.x)*512.; c*=mix(1.25,1.,smoothstep(.3,1.,n)); }
 else { float t=uTime*.36+vM.y, i=floor(t), f=smoothstep(.86,1.,fract(t)); if(uHot>.5){ i=4.; f=0.; } vec2 u=vU; float k=step(1.-f,mod(i,2.)<.5?u.x:u.y+.0001); float z=1.+.05*sin(uTime*3.); u=(u-.5)/z+.5; c=mix(pg(i,u,dx,dy),pg(i+1.,u,dx,dy),k); vec2 g=abs(fract(vU*vec2(160.,80.))-.5); float n=fwidth(vU.x)*160.; c*=mix(1.-.5*smoothstep(.3,.5,max(g.x,g.y)),.85,smoothstep(.25,.7,n)); }
 gl_FragColor=vec4(c*1.22+.012,1.);
#include <fog_fragment>
}` }))); m.name = 'led'; m.frustumCulled = false; root.add(m); return m; }
  }; return api;
}
/** the seating itself: seats, treads, gangways, painted by shader so it holds up close */
function tiers(root, S, low) {
  const P = [], N = [], A = [], I = [], Hh = [], add = (T, b, up) => { const n = Math.max(1, Math.round((b.b - b.a) * stretch(b.p, T.o + T.n * T.t) / (b.p.k === 'a' || b.pi === 4 ? 4.6 : 14))), h = blockHue(b); for (let k = 0; k < n; k++) { const a0 = b.a + (b.b - b.a) * k / n, a1 = b.a + (b.b - b.a) * (k + 1) / n, rows = low ? 1 : 3; for (let r = 0; r < rows; r++) { const o0 = T.o + T.t * T.n * r / rows, o1 = T.o + T.t * T.n * (r + 1) / rows, y0 = T.y + T.h * T.n * r / rows, y1 = T.y + T.h * T.n * (r + 1) / rows, q = [[a0, o0, y0], [a1, o0, y0], [a1, o1, y1], [a0, o1, y1]].map(([a, o, y]) => { const s = spot(b.p, a, o); return { p: [s[0], y, s[1]], n: s, w: (b.b - b.a) * stretch(b.p, o), l: (a - b.a) * stretch(b.p, o), r: (o - T.o) / T.t }; }); if (!up && q.every(v => inTunnelGap(v.p[0], v.p[2]))) continue; const o = P.length / 3; for (const v of q) { P.push(...v.p); N.push(-v.n[2] * .5, .86, -v.n[3] * .5); A.push(v.l, v.w, v.r, up ? 1 : 0); Hh.push(...HUES[h]); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); } } };
  for (const b of BLOCKS) { add(LOW, b, false); add(UP, b, true); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(A, 4)); g.setAttribute('aH', new THREE.Float32BufferAttribute(Hh, 3)); g.setIndex(I); bakeGeo(g, S);
  const m = freeze(new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, fog: true, uniforms: fogUniforms(), vertexShader: `attribute vec4 aS,aL; attribute vec3 aH; varying vec4 vS; varying vec3 vL,vH; varying vec2 vP;
#include <fog_pars_vertex>
${LDEC}
void main(){ vS=aS; vP=position.xz; vH=aH*aH; vL=ldec(aL.rgb); vec4 mvPosition=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`, fragmentShader: `varying vec4 vS; varying vec3 vL,vH; varying vec2 vP;
#include <common>
#include <fog_pars_fragment>
void main(){ if(vS.w<.5&&vP.x<${(WEST + 3).toFixed(1)}&&abs(abs(vP.y)-${TZ.toFixed(1)})<13.4) discard; /* the tunnels: a row is long, so its end reaches in (inTunnelGap) */ float e=min(vS.x,vS.y-vS.x),r=fract(vS.z),ed=smoothstep(.72,.6,e),far=smoothstep(.15,.6,fwidth(vS.z)); float seat=smoothstep(.5,.4,abs(fract(vS.x/.55)-.5))*smoothstep(.0,.1,r)*smoothstep(.62,.5,r); vec3 c=mix(vec3(.085,.08,.10),vH*.8,mix(seat,.4,far)); vec3 st=mix(vec3(.24,.23,.24),vec3(.75,.5,.06),smoothstep(.86,.92,r)*(1.-far)); c=mix(c,st,ed); c*=mix(.55+.45*r,.75,far);
 gl_FragColor=vec4(c*vL*(vS.w>.5?.95:.85),1.);
#include <fog_fragment>
}` }))); m.name = 'tiers'; root.add(m); return m;
}
/** plate facing +z with a round-headed hole (half width a, straight part sp, extra rise) */
export function archPlate(g, w, h, a, sp, rise, z, m, n = 14) { const A = [[-a, 0]]; for (let i = 0; i <= n; i++) { const t = Math.PI * (1 - i / n); A.push([Math.cos(t) * a, sp + Math.sin(t) * rise]); } A.push([a, 0]); const W = w / 2, out = ([x, y], k) => { if (k === 0) return [-W, 0]; if (k === A.length - 1) return [W, 0]; const t = (k - 1) / n; return t < .25 ? [-W, h * t * 4] : t > .75 ? [W, h * (1 - t) * 4] : [-W + (t - .25) * 2 * w, h]; }; for (let i = 0; i < A.length - 1; i++) { const p = A[i], q = A[i + 1], P = out(p, i), Q = out(q, i + 1); g.quad([p[0], p[1], z], [q[0], q[1], z], [Q[0], Q[1], z], [P[0], P[1], z], m, [0, 0, 1, 1], [0, 0, 1]); } return A; }
export function bowl(kit, screens, S, root, track, halo, low) {
  const R = rng(31), K = { g: (x, z) => { kit.tag = x < WEST - 60 || Math.hypot(Math.max(0, x - EAST), z) > 200 ? 'both' : 'in'; return kit.g(x, z); } }, Kx = (x, z) => { kit.tag = 'out'; return kit.g(x, z); }, seg = (b, f) => { const n = Math.max(1, Math.round((b.b - b.a) * stretch(b.p, 30) / (b.p.k === 'a' || b.pi === 4 ? (low ? 7 : 4.6) : 14))); for (let k = 0; k < n; k++) f(b.a + (b.b - b.a) * k / n, b.a + (b.b - b.a) * (k + 1) / n, k); };
  for (const b of BLOCKS) { const h = HUES[blockHue(b)], s0 = spot(b.p, (b.a + b.b) / 2, 0), g = K.g(s0[0], s0[1]).at(0, 0, 0), gx = Kx(s0[0], s0[1]).at(0, 0, 0);
    const face = (a0, a1, o0, y0, o1, y1, m, uv, inn = true, G = inn ? g : gx) => { const A = spot(b.p, a0, o0), B = spot(b.p, a1, o0), D = spot(b.p, a1, o1), E = spot(b.p, a0, o1), q = [[A[0], y0, A[1]], [B[0], y0, B[1]], [D[0], y1, D[1]], [E[0], y1, E[1]]]; const cx = (A[0] + B[0] + D[0]) / 3, cz = (A[1] + B[1] + D[1]) / 3; if (Math.min(y0, y1) < 15 && inTunnelGap(cx, cz, 14.5)) return null; inn ? G.quad(q[1], q[0], q[3], q[2], m, uv) : G.quad(...q, m, uv); return q; };
    seg(b, (a0, a1, k) => {
      const w = (a1 - a0), u = b.p.u + a0, uw = Math.min(1, w / 6); face(a0, a1, 0, 0, 0, 1.15, g.m('panel', [h[0] * .8, h[1] * .8, h[2] * .8]), [0, 0, uw, .3]);
      const strip = (o, y0, y1, L) => { const A = spot(b.p, a0, o), B = spot(b.p, a1, o); if (y0 < 15 && inTunnelGap((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, 14.5)) return; const s = stretch(b.p, o); screens.quad([B[0], y0, B[1]], [A[0], y0, A[1]], [A[0], y1, A[1]], [B[0], y1, B[1]], 1, 0, [-(u + w) / L, 0, -u / L, 1]); }; strip(-.05, 1.15, 2.25, 35.2);
      face(a0, a1, 0, 2.25, .5, 2.4, g.flat([.6, .6, .66])); // coping
      const yT = LOW.y + LOW.n * LOW.h, oT = LOW.o + LOW.n * LOW.t; face(a0, a1, oT, yT, oT, 15.8, g.m('win', [1, .95, .9], .55), [0, 0, Math.min(1, w / 9), 1]); face(a0, a1, oT, 15.8, UP.o, 15.8, g.m('conc', [.3, .28, .36]), [0, 0, 1, 1]);
      strip(UP.o - .02, 15.8, 17.5, 54.4); const yU = UP.y + UP.n * UP.h, oU = UP.o + UP.n * UP.t; face(a0, a1, oU, yU, oU, 40, g.m('conc', [.42, .36, .55]), [0, 0, uw, 1]);
      face(a0, a1, oU, 40, 5, 44.5, g.m('panel', [.50, .42, .72]), [0, 0, uw, 1], true); face(a0, a1, 4, 46.4, oU + 5, 41.4, g.flat([.16, .15, .24]), undefined, true, gx); // roof: underside (faces down) and top (faces up)
      face(a0, a1, 4, 44.4, 4, 46.4, g.m('panel', [.22, .2, .34])); face(a0, a1, 4.6, 43.4, 4.2, 44.6, g.m('lamp', [1, .97, .9], 1.7), [0, 0, 1, .25]);
      // outside: a swelling skin with glowing seams
      const pr = [[BACK + 1, 0], [BACK + 6, 10], [BACK + 9, 22], [BACK + 8, 34], [BACK + 3, 42]]; for (let i = 0; i < 4; i++) { const t = i / 3, c = [.62 + .3 * t, .22 + .12 * t, .62 - .3 * t]; face(a0, a1, pr[i][0], pr[i][1], pr[i + 1][0], pr[i + 1][1], g.m('panel', c, .10 + .05 * i), [0, 0, uw, 1], false); }
      face(a0, a1, BACK + 6.1, 9.6, BACK + 6.3, 10.6, g.glow([1, .55, .15], 1.3), undefined, false); face(a0, a1, BACK + 9.1, 21.6, BACK + 9.15, 22.5, g.glow([1, .25, .6], 1.2), undefined, false); });
    // gangway rail, roof girder, uplights
    const c = spot(b.p, b.a, 20), yaw = Math.atan2(-c[2], -c[3]); if (!low || b.i % 2) { const f = spot(b.p, b.a, 5), e = spot(b.p, b.a, BACK); g.bar([f[0], 43.6, f[1]], [e[0], 36.4, e[1]], .32, g.flat([.5, .46, .68]), 4); }
    const mid = spot(b.p, (b.a + b.b) / 2, 8); if (b.i % 2 === 0) { const q = spot(b.p, (b.a + b.b) / 2, 24); S.add(q[0], 36, q[1], pick(R, [C.violet, C.violet, C.pink, C.blue]), 22, .6); const p = spot(b.p, (b.a + b.b) / 2, 4); halo(p[0], 43.6, p[1], 15, C.cold, .16); }
    { const p = spot(b.p, (b.a + b.b) / 2, BACK + 13); S.add(p[0], 3, p[1], b.i % 2 ? C.amber : C.pink, 26, 1.1); }
    if (b.i % 3 === 1 && !inTunnelGap(mid[0], mid[1], 22)) { const o = LOW.o + 9 * LOW.t, q = spot(b.p, (b.a + b.b) / 2, o), y = LOW.y + 9 * LOW.h; g.at(q[0], y - .1, q[1], Math.atan2(-q[2], -q[3])); g.box(0, 0, -1.6, 3.2, 2.7, 3.2, g.m('conc', [.62, .6, .68]), { faces: 'lrt' }); g.wall(-1.6, 0, 0, 3.2, 2.7, g.flat([.62, .6, .68])); g.wall(-1.2, 0, .02, 2.4, 2.25, g.glow([1, .66, .3], .55)); g.at(0, 0, 0); }
  }
  const T = tiers(root, S, low);
  /* --- towers --- */
  LAMPS.forEach(([x, y, z], i) => { const tx = i > 3 ? -200 : i > 1 ? -60 : 160, yaw = Math.atan2(tx - x, -z), g = (kit.tag = 'both', kit.g(x, z)).at(x, 0, z, yaw); const n = low ? 3 : 6; for (let k = 0; k < n; k++) { const h = y / n, w = 6.5 - 3.4 * k / n; g.box(0, k * h, 0, w, h, w, g.m('truss', [.9, .9, 1]), { S: Math.max(w, h), faces: 'fblr' }); } const Hh = mat4(x, y, z, yaw).multiply(mat4(0, 0, 0, 0, 1, .32)); g.at(Hh); g.box(0, -6, 0, 20, 13, 1.6, g.flat([.2, .2, .28])); for (let a = 0; a < 4; a++) for (let b = 0; b < 2; b++) g.wall(-9.6 + a * 4.8, -5.4 + b * 6, .85, 4.8, 5.8, g.m('lamp', [1, .98, .94], 2.4)); const h = g.w(0, .5, 3); g.at(0, 0, 0); halo(h[0], h[1], h[2], 74, C.cold, .42); halo(h[0], h[1], h[2], 26, C.cold, .55); });
  /* --- big screens --- */
  const scr = (x, y, z, yaw, w, h, ph) => { const g = K.g(x, z).at(x, y, z, yaw); g.box(0, -1, -1.3, w + 3, h + 2.4, 2, g.flat([.12, .11, .18])); g.box(0, h + 1.4, -1, w + 3, 1.2, 1.4, g.glow([1, .5, .12], 1.2), { faces: 'flrt' }); screens.quad(g.w(-w / 2, 0, .02), g.w(w / 2, 0, .02), g.w(w / 2, h, .02), g.w(-w / 2, h, .02), 0, ph); const l = g.w(0, h / 2, 16); S.add(l[0], l[1], l[2], C.white, 40, .6); g.at(0, 0, 0); };
  scr(WEST - 9, 19, 0, Math.PI / 2, 50, 25, 0); scr(EAST + F + 8, 47, 0, -Math.PI / 2, 52, 26, 3);
  /* --- show tower in the middle of the dirt --- */
  { const g = K.g(20, 0).at(20, 0, 0); for (const [a, b] of [[-5, -5], [5, -5], [5, 5], [-5, 5]]) g.box(a, 0, b, 1.5, 30, 1.5, g.m('truss', [1, .8, .3]), { S: 6 }); g.box(0, 28, 0, 20, 1.6, 20, g.m('truss', [1, .8, .3]), { S: 8 }); for (let k = 0; k < 4; k++) { const y = k * Math.PI / 2; scr(20 + Math.sin(y) * 9, 14.5, Math.cos(y) * 9, y, 17, 8.5, k * 2 + 1); } g.at(20, 0, 0); g.lathe(0, 29.6, 0, low ? 10 : 18, [[7, 0], [7.4, 1], [4, 4.4], [2.4, 5.2]], g.m('tent', [1, 1, 1], .25)); g.ball(0, 37.4, 0, 3.2, g.glow([1, .55, .12], 1.2), 12, 8); halo(20, 37.4, 0, 30, C.amber, .4); S.add(20, 9, 0, C.gold, 34, 1.4); g.at(0, 0, 0); }
  return T;
}
/** both tunnels: warm hoops of light, painted walls, posters, and mouths at the bowl end */
export function tunnels(K, S, track, halo, zones, low) {
  const V = new THREE.Vector3(), prof = (n => { const a = [[-11, 0], [-11, 4], [-11, 7.6]]; for (let i = 1; i < n; i++) { const t = Math.PI * (1 - i / n); a.push([Math.cos(t) * 11, 7.6 + Math.sin(t) * 6]); } return a.concat([[11, 7.6], [11, 4], [11, 0]]); })(low ? 6 : 10), Hc = [C.amber, C.pink, C.violet, C.blue, C.cyan, C.lime, C.gold];
  for (const [s0, s1, out] of zones) { const n = Math.round((s1 - s0) / (low ? 8 : 5)), st = (s1 - s0) / n; for (let i = 0; i < n; i += 2) { const s = s0 + (i + .5) * st; track.at(s, 0, 9, V); S.add(V.x, V.y, V.z, Hc[(i / 2 + (out ? 0 : 3)) % 7], 19, 1.15); }
    for (let i = 0; i < n; i++) { const a = s0 + i * st, b = a + st; track.at(a, 0, 0, V); const g = (K.tag = 'both', K.g(V.x, V.z)).at(0, 0, 0), at = (s, p) => track.at(s, p[0], p[1], V).toArray(); for (let j = 0; j < prof.length - 1; j++) { const p = prof[j], q = prof[j + 1], wl = j < 2 || j > prof.length - 4, m = j === 0 || j === prof.length - 2 ? g.m('lane', [1, 1, 1]) : g.m('conc', wl ? [.95, .85, .9] : [.6, .52, .72]); const lo = j < prof.length / 2; g.quad(at(a, p), at(b, p), at(b, q), at(a, q), m, lo ? [0, 0, 1, 1] : [0, 1, 1, 0]); }
      if (i % 2 === 0) { const c = Hc[(i / 2 + (out ? 0 : 3)) % 7], w = .34; for (let j = 1; j < prof.length - 2; j++) { const k = .975, p = prof[j].map((v, e) => e ? v * k : v * k), q = prof[j + 1].map(v => v * k); g.quad(at(a + .4, p), at(a + .4 + w, p), at(a + .4 + w, q), at(a + .4, q), g.glow(c, 1.5)); } track.at(a + .5, 0, 12.4, V); halo(V.x, V.y, V.z, 17, c, .22); }
      else if (!low || i % 4 === 1) for (const sd of [-1, 1]) { const p = track.frame(a + st / 2); track.at(a + st / 2, sd * 10.85, .9, V); g.at(V.x, V.y, V.z, Math.atan2(-sd * p.right.x, -sd * p.right.z)); g.wall(-1.7, 0, 0, 3.4, 6.2, g.m(['p1', 'p2', 'p3'][(i + (sd > 0 ? 1 : 0)) % 3], [1, 1, 1], .2)); g.at(0, 0, 0); } }
    // outer barrel where it leaves the stand
    const xo = s => track.at(s, 0, 0, V).x; const N = low ? 10 : 18; for (let i = 0; i < n; i++) { const a = s0 + i * st, b = a + st; if (xo((a + b) / 2) > WEST - BACK - 6) continue; const g = (K.tag = 'out', K.g(xo(a), V.z)), P = (s, t) => track.at(s, Math.cos(t) * 13.6, Math.sin(t) * 16.6, V).toArray(); for (let j = 0; j < N; j++) { const t0 = Math.PI * j / N, t1 = Math.PI * (j + 1) / N; g.quad(P(b, t1), P(a, t1), P(a, t0), P(b, t0), i % 3 ? g.m('panel', [.32, .28, .5]) : g.glow([1, .4, .1], .7)); } }
  }
  // the way out: a monster's mouth. the way in: a ring with the name of the place
  for (const [s, yawAdd, kind] of [[zones[0][0], Math.PI, 0], [zones[0][1], 0, 1], [zones[1][0], Math.PI, 2], [zones[1][1], 0, 1]]) { const f = track.frame(s), g = (K.tag = f.pos.x > WEST - 10 ? 'in' : 'out', K.g(f.pos.x, f.pos.z)), yaw = Math.atan2(f.tan.x, f.tan.z) + yawAdd; g.at(f.pos.x, f.pos.y, f.pos.z, yaw); const inside = f.pos.x > WEST - 10, H = 17.2, W = inside ? 31 : 27.5, col = kind === 0 ? [.36, .74, .24] : kind === 2 ? [.34, .2, .62] : [.42, .36, .6]; const A = archPlate(g, W, H, 11, 7.6, 6, .1, g.flat(col));
    if (kind === 0) { // friendly green face, teeth round the arch, googly eyes on top
      const tooth = g.flat([1, .97, .88]); for (let i = 1; i < A.length - 2; i++) { const p = A[i], q = A[i + 1], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; if (my < 8.2) continue; const L = i % 2 ? 1.5 : 1; g.bar([mx, my + .5, .5], [mx * .96, my - L, 1.2], .95, tooth, low ? 5 : 8, .06); } for (const e of [-1, 1]) { g.ball(e * 7.4, 17.4, -.4, 4.6, g.flat([.5, .92, .3]), 16, 10); g.ball(e * 7.2, 17.6, 1.2, 3.6, g.flat([1, 1, .96]), 16, 10); g.ball(e * 6.4, 17.2, 3.7, 1.5, g.flat([.05, .04, .08]), 10, 8); g.horn([[e * 12.5, 15, 0], [e * 16.5, 18, .5], [e * 16, 23, 1.2]], 1.6, .1, g.flat([.98, .88, .62]), 8); } for (const e of [-1, 1]) g.ball(e * 1.6, 15.2, .3, .6, g.flat([.12, .3, .1]), 8, 5); const l = g.w(0, 14, 14); S.add(l[0], l[1], l[2], C.white, 30, .7); }
    if (kind === 2) { for (let i = 0; i < A.length - 1; i++) g.bar([A[i][0] * 1.06, A[i][1] * 1.04, .5], [A[i + 1][0] * 1.06, A[i + 1][1] * 1.04, .5], .55, g.glow(i % 2 ? [1, .35, .08] : [1, .8, .2], 1.5), 6); g.box(0, 17.4, 0, 34, 8.6, 1.4, g.flat([.14, .1, .26])); g.wall(-16.4, 17.7, .75, 32.8, 8, g.m('title', [1, 1, 1], 1.15)); const l = g.w(0, 16, 12); S.add(l[0], l[1], l[2], C.amber, 34, 1.4); halo(...g.w(0, 21, 2), 46, C.amber, .25); }
    g.at(0, 0, 0); }
}
