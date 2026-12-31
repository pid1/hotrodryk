// Santa Elena: one long limestone escarpment split by a single slot, and the stone towers that wear hats. One mesh, one draw. Real relief: cracks have their own points, beds step back, there is a green bench half way up and scree at the foot.
// The light is worked out here while loading (how much sun, sky and bounce reaches each point), so every quality shows the same stone.
import * as THREE from 'three'; import { fogUniforms } from '../../lib/atmosphere.js'; import { noise2, smoothstep, clamp, rng } from '../../lib/noise.js'; import { freeze } from './kit.js'; import { SUN, SKYUV } from './sky.js';
// rows from the ground up: [share of the height, step outwards (talus rows: share of the talus), how much of cracks and lumps, light]
const TAL = [[0, 1, .05, 1], [.04, .72, .2, 1], [.085, .44, .3, 1], [.125, .2, .45, .95], [.155, .06, .7, .8]];
const WALL = [[.162, 0, 1, .75], [.25, -.4, 1, 1], [.254, -2.2, 1, .6], [.33, -2.4, 1, 1], [.34, -1.0, 1, 1], [.345, -3.6, 1, .5], [.43, -3.8, 1, 1], [.445, -2.6, .9, 1], [.455, -6, .6, 1], [.50, -15, .4, 1], [.55, -25, .5, .9], [.558, -26, 1, .65], [.655, -26.4, 1, 1], [.66, -28.4, 1, .6], [.75, -28.6, 1, 1], [.76, -27.0, 1, 1], [.766, -29.6, 1, .5], [.86, -29.8, 1, 1], [.865, -32.2, 1, .65], [.95, -32.4, 1, 1], [.985, -34, 1, 1], [1, -40, .7, 1], [1.012, -80, .3, 1]];
const WLOW = [0, 1, 3, 5, 7, 10, 12, 14, 17, 19, 21, 22], TOWER = [[0, 1, .1, 1], [.10, .62, .3, 1], [.20, .30, .5, 1], [.28, .06, .8, .8], [.30, 0, 1, .7], [.46, -.6, 1, 1], [.47, -1.9, 1, .55], [.62, -2.0, 1, 1], [.635, -1.1, 1, 1], [.65, -2.8, 1, .5], [.80, -2.8, 1, 1], [.81, -4.0, 1, .6], [.95, -4.2, 1, 1], [1, -5.6, .5, 1], [1.01, -14, .1, 1]];
const h1 = n => { n = Math.sin(n * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); };
export class Cliffs {
  constructor(quality) { this.low = quality === 'low'; this.hi = quality === 'high'; this.p = []; this.a = []; this.s = []; this.n = []; this.i = []; }
  /** P = [x,z] corners; out = 1 when the open side is to the right of the walk. o: y(x,z) foot, top(u,x,z), step(u), tal(u), inset(u), room(u) 0 = open country, 1 = in the slot, light(u,y,Y) => [sun, sky, bounce] */
  strip(P, o) {
    const { low, hi } = this, fine = [], closed = !!o.closed, m = P.length; let len = 0;
    for (let i = 0; i < (closed ? m : m - 1); i++) { const a = P[i], b = P[(i + 1) % m], l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(l / 2)); for (let j = 0; j < k; j++) fine.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k, len + l * j / k]); len += l; } if (!closed) fine.push([...P.at(-1), len]);
    const F = fine.length, at = u => { let i = 0, j = F - 1; while (j - i > 1) { const q = i + j >> 1; fine[q][2] <= u ? i = q : j = q; } const a = fine[i], b = closed && u >= fine[F - 1][2] ? [fine[0][0], fine[0][1], len] : fine[j], t = clamp((u - a[2]) / Math.max(1e-6, b[2] - a[2])); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }, wrap = u => closed ? (u % len + len) % len : clamp(u, 0, len);
    const nor = u => { let x = 0, z = 0; for (const e of [3, 6, 9]) { const a = at(wrap(u - e)), b = at(wrap(u + e)); x += b[0] - a[0]; z += b[1] - a[1]; } const l = Math.hypot(x, z) || 1; return [-z / l * o.out, x / l * o.out]; };
    // where to put points: an even walk, plus three for every crack
    const U = [], sd = o.seed ?? 1; for (let u = 0; u < len; u += o.step(u)) U.push([u, 0]); if (!closed) U.push([len, 0]); const gap = o.gap ?? 17; for (let k = 0, u = gap * .6; u < len - 4; k++) { const w = (1.3 + 2.6 * h1(k + sd)) * (o.cw?.(u) ?? 1), d = (.35 + .65 * h1(k * 3.3 + sd)) ; for (let i = U.length - 1; i >= 0; i--) if (Math.abs(U[i][0] - u) < w * 1.35 && U[i][0] > 0 && U[i][0] < len) U.splice(i, 1); U.push([u - w, 0], [u, d], [u + w, 0]); u += gap * (.45 + 1.3 * h1(k * 7.7 + sd)) * (o.cw?.(u) ?? 1); }
    U.sort((a, b) => a[0] - b[0]); const rows = o.rows ?? [...TAL, ...(low ? WLOW.map(i => WALL[i]) : WALL)], nt = o.nt ?? TAL.length, C = U.length, R = rows.length, O = this.p.length / 3, tops = [];
    U.forEach(([u, ck], c) => { const [x, z] = at(u), N = nor(u), room = o.room?.(u) ?? 0, T = o.tal(u), y0 = o.y(x, z, u), Y1 = o.top(u, x, z), big = o.big ?? 1; tops.push(Y1);
      const lump = big * (11 * noise2(u * .011 + sd, sd * 1.7) + 5.5 * noise2(u * .037, sd + 4)), fan = .65 + .6 * noise2(u * .03, sd + 9);
      let arc = 0, pe = 0, py = 0; rows.forEach(([h, d, k, lt], r) => { const tl = r < nt, fine2 = noise2(u * .13, h * 7 + sd) * 1.9 * big + (hi ? noise2(u * .37, h * 19 + sd) * .7 : 0); let e = (tl ? d * T * (1 + fan * .5) : d * (o.inset?.(u) ?? 1)) + (lump + fine2) * k; if (room) e = e * (1 - room) + room * ((tl ? d * T : d * .10) - Math.abs(lump) * .32 * k - Math.abs(fine2) * .8 + 5 * smoothstep(.2, .5, h)); const cd = ck * k * (o.cd?.(u) ?? 9) * (h > .56 || h < .15 ? 1 : .8); e -= cd;
        const hh = h > .99 ? h - ck * .05 : h, y = y0 + hh * (Y1 - y0) + (tl ? 0 : noise2(u * .02, h * 3) * 1.6 * big); if (r) arc += Math.hypot(e - pe, y - py); pe = e; py = y; this.p.push(x + N[0] * e, y, z + N[1] * e); const [su, sk, bo] = o.light?.(u, y, Y1, r) ?? [1, 1, 0], cr = 1 - .72 * ck * Math.min(1, k * 1.3); this.a.push(u, y, arc, ck); this.s.push(su * (.25 + .75 * lt) * (1 - .8 * ck * k) * 255, sk * lt * cr * 255, bo * 255, room * 255); }); });
    const nn = new Float32Array(C * R * 3), A = this.p, cols = closed ? C : C - 1, I = []; for (let c = 0; c < cols; c++) for (let r = 0; r < R - 1; r++) { const a = O + c * R + r, b = O + ((c + 1) % C) * R + r; o.out < 0 ? I.push(a, a + 1, b + 1, a, b + 1, b) : I.push(a, b + 1, a + 1, a, b, b + 1); }
    for (let k = 0; k < I.length; k += 3) { const [a, b, c] = [I[k] * 3, I[k + 1] * 3, I[k + 2] * 3], ux = A[b] - A[a], uy = A[b + 1] - A[a + 1], uz = A[b + 2] - A[a + 2], vx = A[c] - A[a], vy = A[c + 1] - A[a + 1], vz = A[c + 2] - A[a + 2], q = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; for (const v of [a, b, c]) for (let e = 0; e < 3; e++) nn[v - O * 3 + e] += q[e]; }
    for (let k = 0; k < nn.length; k += 3) { const l = Math.hypot(nn[k], nn[k + 1], nn[k + 2]) || 1; this.n.push(nn[k] / l, nn[k + 1] / l, nn[k + 2] / l); } for (const v of I) this.i.push(v); return Math.max(...tops);
  }
  tower(x, z, y, r, H, seed) { const n = 12, P = Array.from({ length: n }, (_, i) => { const a = i / n * 6.28318, q = r * (1 + .13 * Math.sin(i * 2.7 + seed)); return [x + Math.cos(a) * q, z + Math.sin(a) * q]; }); this.strip(P, { closed: true, out: -1, seed: seed % 17, rows: this.low ? TOWER.filter((_, i) => ![1, 5, 8, 10].includes(i)) : TOWER, nt: this.low ? 3 : 4, y: () => y, top: () => y + H, step: () => this.low ? 9 : this.hi ? 2.6 : 4, tal: () => 13, gap: 9, cd: () => 2.4, cw: () => .55, big: .22 }); return y + H; }
  build(root, U, tile, sky, dusk) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(this.a, 4)); g.setAttribute('aS', new THREE.BufferAttribute(new Uint8Array(this.s.map(v => clamp(v, 0, 255))), 4, true)); g.setIndex(this.i); g.computeBoundingSphere(); const show = { value: 1 };
    const mt = new THREE.ShaderMaterial({ fog: true, side: THREE.DoubleSide, defines: this.low ? { LOW: 1 } : {}, uniforms: { ...fogUniforms(), tG: { value: tile }, tS: { value: sky }, uSun: { value: SUN }, uDusk: dusk, uShow: show }, vertexShader: `attribute vec4 aU,aS; varying vec4 vU,vS; varying vec3 vP,vN;
#include <fog_pars_vertex>
void main(){ vU=aU; vS=aS; vP=position; vN=normal; vec4 mvPosition=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`, fragmentShader: `varying vec4 vU,vS; varying vec3 vP,vN; uniform sampler2D tG,tS; uniform vec3 uSun; uniform float uDusk,uShow;
#include <common>
#include <fog_pars_fragment>
${SKYUV}
void main(){ vec3 N=normalize(vN), V=vP-cameraPosition; float D=length(V); float flat_=smoothstep(.35,.6,N.y); vec2 w=vU.xz;
 vec4 a=texture2D(tG,w*.011+.3), b=texture2D(tG,w*.043), c=texture2D(tG,w*.17); float near=1.-smoothstep(60.,260.,D);
 float wy=vP.y+(b.a-.5)*5.+(a.g-.5)*7.; vec4 bed=texture2D(tG,vec2(vU.x*.0021+.13,wy*.031)), bed2=texture2D(tG,vec2(vU.x*.004,wy*.105)); vec4 st=texture2D(tG,vec2(vU.x*.052+(b.g-.5)*.05,vP.y*.0045+.4));
 // cream limestone, grey-brown where it has weathered, a breath of rose
 vec3 col=mix(vec3(.52,.435,.335),vec3(.285,.235,.195),smoothstep(.36,.66,a.a*.55+st.g*.45)); col=mix(col,vec3(.56,.315,.225),smoothstep(.40,.66,bed.a*.6+a.g*.4)*.7); col=mix(col,vec3(.64,.555,.44),smoothstep(.55,.75,bed.g)*.45);
 float seam=smoothstep(.62,.40,bed2.g)*.5+smoothstep(.55,.35,bed.g)*.35; col*=1.-.42*seam*(1.-flat_); col*=1.-.38*smoothstep(.52,.72,st.a*.6+st.g*.4)*(1.-flat_); // beds, and the dark stripes that rain leaves
 col*=.80+.40*b.b*near+.20*(1.-near)+(c.g-.5)*.45*near; float hgt=bed2.g*1.6+b.g*1.4+c.g*.35*near;
 // scree and the green bench
 float slope=smoothstep(.22,.42,N.y); vec3 scree=mix(vec3(.44,.355,.265),vec3(.56,.47,.36),b.g)*(.62+.76*mix(.5,c.b,near)); scree=mix(scree,vec3(.155,.175,.065),smoothstep(.46,.60,b.a*.45+c.g*.35+a.g*.2)*.85); col=mix(col,scree,slope);
#ifndef LOW
 { vec3 dx=dFdx(vP),dy=dFdy(vP),r1=cross(dy,N),r2=cross(N,dx); float det=dot(dx,r1); vec3 gr=sign(det)*(dFdx(hgt)*r1+dFdy(hgt)*r2); N=normalize(abs(det)*N-gr*1.1*(1.-smoothstep(90.,420.,D))); }
#endif
 float s=max(mix(dot(normalize(vN),uSun),dot(N,uSun),.6),0.)*vS.x; vec3 up=mix(mix(vec3(.36,.29,.25),vec3(.50,.50,.66),N.y*.5+.5),vec3(.20,.20,.38),uDusk); vec3 cool=mix(vec3(.20,.225,.29),vec3(.46,.50,.64),vS.y);
 vec3 L=mix(vec3(1.,.66,.38),vec3(1.,.42,.30),uDusk)*s*(2.25-1.5*uDusk)+mix(up*vS.y,cool,vS.w)+vec3(1.30,.74,.40)*vS.z*(1.-.8*uDusk)+vec3(.20,.14,.12)*max(0.,-dot(N,uSun))*vS.y*(1.-vS.w);
 gl_FragColor=vec4(col*L,1.);
#include <fog_fragment>
 if(uShow<.999){ vec3 r=normalize(V); gl_FragColor.rgb=mix(textureLod(tS,skyUV(normalize(vec3(r.x,max(r.y,.004),r.z))),0.).rgb,gl_FragColor.rgb,uShow); }
}` }), o = freeze(new THREE.Mesh(g, mt)); o.name = 'cliffs'; o.castShadow = !this.low;
    // the shade stops soon after the way out (or the rodeo would be in the dark): only stone whose shadow lands before x = 596 casts one
    { const dm = o.customDepthMaterial = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); dm.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;').replace('void main() {', 'void main() {\n if(vQ.x+(vQ.y-9.)*3.05>596.+5.*sin(vQ.z*.21)+3.*sin(vQ.z*.53)) discard;'); }; } o.userData.show = show; root.add(o); return o;
  }
}
/** the whole of Santa Elena. spot(s,d) = [x,z] on the lap, g = ground height, c = [s0,s1] of the slot */
export function santaElena(K, spot, g, c, water) {
  const { low, hi } = K, [c0, c1] = c, H = 262, sl = d => { const p = []; for (let s = c0; s <= c1 + 1; s += 14) p.push(spot(s, d)); return p; }, n = c1 - c0, side = (d, front, back, out, seed) => {
    const mid = sl(d), P = [...front, ...mid, ...back], arc = [0]; for (let i = 1; i < P.length; i++) arc.push(arc[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const a = arc[front.length], b = arc[front.length + mid.length - 1], T = arc.at(-1), room = u => smoothstep(a - 6, a + 10, u) * (1 - smoothstep(b - 10, b + 6, u)), far = u => Math.max(0, a - u, u - b);
    K.strip(P, { out, seed, y: (x, z, u) => { const q = room(u); return (water - 6) * q + (1 - q) * (Math.min(g(x, z), 60) - 5); }, top: u => { const f = far(u), t = u < a ? f / a : f / (T - b); return 6 + H * (1 - .72 * smoothstep(.35, 1, t)) * (1 + .07 * noise2(u * .009 + seed, 2) + .035 * Math.sign(noise2(u * .024, seed)) + .03 * noise2(u * .06, 7)); }, step: u => (low ? 17 : hi ? 4.2 : 9) * (1 + far(u) / 130), tal: u => 2.2 + 40 * (1 - room(u)) * smoothstep(0, 46, far(u)), room, cd: u => room(u) > .5 ? 6 : 11, cw: u => (low ? 1.5 : 1) * (1 + far(u) / 210),
      light: (u, y, Y) => { const q = room(u), s = u - a, k = clamp(y / Y); if (q < .02) return [1, 1, 0]; const mouth = 1 - smoothstep(34, 74, s), rim = d > 0 ? smoothstep(Y - 66, Y - 26, y) : 0, su = d > 0 ? Math.max(mouth, rim) : 0, sk = .44 + .46 * smoothstep(.12, 1, k) + .35 * Math.max(mouth * .7, smoothstep(b - 60, b, u)), bo = d > 0 ? .04 + .30 * smoothstep(.10, .5, k) : .50 * smoothstep(.08, .42, k) + .25 * smoothstep(.5, .98, k) + .22 * mouth; return [su * q + (1 - q), sk * q + (1 - q), bo * q]; } }); };
  const L0 = spot(c0, -15.8), L1 = spot(c1, -15.8), R0 = spot(c0, 45), R1 = spot(c1, 45);
  side(-15.8, [[L0[0] + 95, L0[1] - 520], [L0[0] + 24, L0[1] - 260], [L0[0] - 4, L0[1] - 90]], [[L1[0] + 10, L1[1] - 110], [L1[0] + 90, L1[1] - 420]], 1, 3);
  side(45, [[R0[0] + 90, R0[1] + 500], [R0[0] + 20, R0[1] + 280], [R0[0] - 6, R0[1] + 90]], [[R1[0] - 14, R1[1] + 100], [R1[0] - 60, R1[1] + 330]], -1, 8);
}
