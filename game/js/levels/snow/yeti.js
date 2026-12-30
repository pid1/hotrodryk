// The yeti: big, round and woolly, blue face, one crooked tooth, striped scarf. Waves at everybody from the outside of the bend, next to its snowman.
// Fur is drawn in shells: the same body many times, each a little further out, with only the hair tips left over. A small cousin slides over the lake on its belly.
import * as THREE from 'three'; import { litMat, enc } from './lit.js'; import { Clay, ROT, mix } from './shape.js';
/** Clay that also remembers metres along and around the skin, for hair */
class Fur extends Clay {
  constructor() { super(); this.U = []; this.len = 1; }
  coat(rings, n, col, len) { const b = this.P.length / 3, K = rings.length; this.code = len * 3; this.loft(rings, n, col, { cap: false }); let y = 0; for (let i = 0; i < K; i++) { const r = rings[i], q = rings[i - 1]; if (q) y += Math.hypot(r[0] - q[0], r[1] - q[1], r[2] - q[2]) + Math.abs(r[3] - q[3]) * .6; const R = Math.max(.3, ...rings.map(a => a[3])); for (let k = 0; k <= n; k++) this.U.push(k / n * 6.283 * R, y); } return this; }
  geo() { const g = super.geo(); g.setAttribute('aU', new THREE.Float32BufferAttribute(this.U, 2)); return g; }
}
// iY = [shell 0..1, 0 waving | 1 on its belly, phase, turn of the head]. parts: 0 body, 1 head, 2 waving arm, 3 other arm, 4/5 legs
const MOVE = `float id=aB.w, sl=iY.y, w=uT+iY.z; vec3 p=transformed, n=objectNormal; bool L4=id>3.5, arm=id>1.5&&!L4; float S=sign(aB.x+.0001);
 if(arm){ float up=sl>.5?2.55:id<2.5?2.42+.34*sin(w*5.2):.30+.05*sin(w*1.4), e=1.-smoothstep(1.75,2.25,p.y); rz(p,n,vec3(aB.x+S*.22,2.05,0.),S*e*(sl>.5?.15:id<2.5?.30+.30*sin(w*5.2-.7):-.55)); rz(p,n,aB.xyz,S*up); if(id>2.5&&sl<.5) rx(p,n,aB.xyz,-.35); }
 if(L4){ if(sl>.5) rx(p,n,aB.xyz,.25+.22*sin(w*4.+S*1.5)); }
 if(id>.5&&id<1.5){ rz(p,n,aB.xyz,.10*sin(w*2.6)*(1.-sl)); ry(p,n,aB.xyz,iY.w+.12*sin(w*1.1)); if(sl>.5) rx(p,n,aB.xyz,-1.3); }
 if(sl<.5){ float b=sin(w*2.6); rz(p,n,vec3(0.),.035*b); p.y+=.05*abs(b)*step(id,3.5); } else { rx(p,n,vec3(0.,1.7,0.),1.50+.03*sin(w*7.)); p.y-=.78; }
 transformed=p; objectNormal=n;`;
const furMat = T => litMat({ key: 'fur', vattr: 'attribute vec4 aC,aB,iY; attribute vec2 aU;', vary: 'varying vec4 vC; varying vec3 vF;', vpars: ROT, vert: `${MOVE} vC=aC; vF=vec3(aU,iY.x); transformed+=n*iY.x*aC.a*.30; transformed.y-=iY.x*iY.x*aC.a*.17;`, pars: 'float hh(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }',
  frag: `float h=vF.z; vec4 b=texture2D(tSnow,vF.xy*.23), c=texture2D(tSnow,vF.xy*.71+.4); vec2 q=vF.xy*vec2(21.,17.)+(b.rg-.5)*vec2(2.6,1.2)*(1.+h); float r=hh(floor(q))*.7+.3*c.b+.15; vec2 f=fract(q)-.5; if(h>.01&&(h>r*(.72+.5*b.b)||length(f)>.70*(1.-h*.72))) discard;
 vec3 alb=vC.rgb*mix(vec3(.60,.64,.78),vec3(1.),smoothstep(0.,.7,h))*(.76+.40*b.b)*(.82+.30*r*smoothstep(.05,.3,h)); col=lit(alb,normalize(N+vec3(f.x,.25,f.y)*.5*h),vW,vLm.rgb*1.3,1.15+.35*h,.8)+alb*vec3(.10,.095,.13);` }, T);
const skinMat = T => litMat({ key: 'yskin', vattr: 'attribute vec4 aC,aB,iY;', vary: 'varying vec4 vC;', vpars: ROT, vert: `${MOVE} vC=aC;`, frag: `vec3 V=normalize(cameraPosition-vW); col=lit(vC.rgb,N,vW,vLm.rgb*1.3,1.2,.3)+vC.rgb*vec3(.08,.08,.11)+pow(max(dot(N,normalize(V+vec3(-.3,.8,.1))),0.),60.)*.35*vC.a;` }, T);
function model(low) {
  const f = new Fur(), n = low ? 12 : 20, W = [.93, .93, .95], B = [.80, .84, .95];
  f.part(0).coat([[0, .42, 0, .55, .50], [0, .62, 0, 1.02, .92], [0, 1.05, .04, 1.30, 1.18], [0, 1.6, .06, 1.32, 1.20], [0, 2.15, .03, 1.16, 1.02], [0, 2.65, 0, .98, .84], [0, 3.0, 0, .72, .66], [0, 3.2, 0, .45, .45]], n, W, .85);
  f.part(1, 0, 3.05, 0).coat([[0, 2.95, .05, .50, .48], [0, 3.15, .05, .80, .72], [0, 3.5, .03, .88, .78], [0, 3.88, 0, .80, .72], [0, 4.18, -.04, .52, .48], [0, 4.32, -.05, .05, .05]], n, W, .8); f.coat([[0, 4.18, 0, .20, .18], [0, 4.48, .05, .13, .12], [.08, 4.66, .16, .02, .02]], 8, W, .7); // tuft
  for (const s of [-1, 1]) { f.part(s > 0 ? 2 : 3, s * .92, 2.72, 0).coat([[s * .70, 2.86, 0, .30, .34], [s * 1.02, 2.62, 0, .42, .44], [s * 1.20, 2.1, .02, .38, .40], [s * 1.30, 1.55, .04, .36, .37], [s * 1.34, 1.15, .05, .33, .34], [s * 1.34, 1.02, .05, .20, .22]], low ? 8 : 13, W, .8); f.part(s > 0 ? 4 : 5, s * .52, .8, 0).coat([[s * .50, .95, 0, .46, .50], [s * .54, .5, .02, .50, .52], [s * .55, .18, .04, .47, .50], [s * .55, .12, .04, .3, .32]], low ? 8 : 12, B, .55); }
  const c = new Clay(), k = low ? 8 : 16, SK = u => mix([.13, .30, .56], [.30, .54, .82], .5 + .5 * u), DK = [.04, .07, .16]; c.dye(3);
  c.part(1, 0, 3.05, 0).ball(0, 3.52, .47, .62, SK, k, low ? 7 : 12, .92, .72); // face
  for (const s of [-1, 1]) { c.ball(s * .235, 3.70, .85, .165, [.95, .96, 1], k, 8, 1.12, .62); c.ball(s * .215, 3.70, .945, .085, [.03, .04, .09], 10, 6, 1.12, .45); c.ball(s * .215 + .03, 3.745, .975, .028, [1, 1, 1], 6, 4); c.limb([s * .11, 4.01, .85], [s * .38, 3.93, .78], .055, .035, [.86, .88, .95], 6, 2); c.ball(s * .42, 3.42, .80, .10, [.62, .34, .62], 8, 5, .7, .5); }
  c.ball(0, 3.53, .97, .095, [.06, .12, .34], 8, 5, .75); { const M = []; for (let i = 0; i <= 8; i++) { const t = -1 + i / 4; M.push([t * .30, 3.27 + t * t * .11, .905 - t * t * .10, .035 + .035 * (1 - t * t), .03 + .05 * (1 - t * t)]); } c.loft(M, 6, DK); } c.loft([[.12, 3.30, .945, .045, .03], [.135, 3.20, .96, .04, .025], [.14, 3.17, .955, .012, .01]], 6, [1, .97, .86]); c.box(-.10, 3.24, .94, .07, .07, .03, [1, .97, .86]);
  for (const s of [-1, 1]) { const R = []; for (let i = 0; i <= 6; i++) { const t = i / 6; R.push([s * (.55 + .34 * Math.sin(t * 1.9)), 4.02 + t * .52, -.02 + t * .06, .13 * (1 - t * .9), .13 * (1 - t * .9)]); } c.loft(R, 8, (u, a) => mix([.60, .50, .42], [.96, .90, .76], a)); }
  const ST = (u, a, q) => [.88, .10, .12]; c.part(0).loft([[0, 2.74, .02, 1.02, .96], [0, 2.86, .04, 1.20, 1.14], [0, 3.06, .05, 1.16, 1.10], [0, 3.18, .05, .96, .90]], low ? 14 : 28, (u, a, q) => { const g = Math.atan2(u, q) / 6.283 * 14; return ((g % 2) + 2) % 2 < 1 ? [.90, .12, .14] : [.95, .93, .88]; }, { cap: false }); for (let i = 0; i < 6; i++) c.box(-.38 - i * .015, 2.70 - i * .24, 1.2 + .13 * Math.sin((i + 1) * .55), .40, .245, .10, i & 1 ? [.95, .93, .88] : [.90, .12, .14]);
  for (const s of [-1, 1]) { c.part(s > 0 ? 2 : 3, s * .92, 2.72, 0).ball(s * 1.35, .88, .06, .27, SK, k, 7, 1.05, .8); for (let i = -1; i <= 1; i++) c.limb([s * 1.35 + i * .15, .76, .07], [s * 1.35 + i * .20, .50, .10], .095, .075, SK, 7, 2); c.limb([s * 1.15, .92, .12], [s * .98, .74, .20], .085, .07, SK, 7, 2); c.part(s > 0 ? 4 : 5, s * .52, .8, 0).loft([[s * .56, .16, -.32, .20, .13], [s * .57, .17, .0, .33, .17], [s * .60, .15, .42, .38, .15], [s * .61, .12, .66, .30, .10], [s * .61, .11, .74, .10, .05]], k, SK); for (let i = -1; i <= 1; i++) c.ball(s * .61 + i * .20, .13, .72, .115, SK, 7, 5); }
  return { fur: f.geo(), skin: c.geo() };
}
/** list: [{m:Matrix4, l:[r,g,b], who, phase, turn}] ; set(i, matrix) moves one */
export function yetis(root, T, list, { low, mid }) {
  const S = low ? 6 : mid ? 11 : 17, G = model(low), n = list.length, mk = (g, mat, c) => { const lm = new Uint8Array(n * c * 4), iy = new Float32Array(n * c * 4), m = new THREE.InstancedMesh(g, mat, n * c); list.forEach((q, i) => { for (let k = 0; k < c; k++) { const o = i * c + k; m.setMatrixAt(o, q.m); lm.set([enc(q.l[0]), enc(q.l[1]), enc(q.l[2]), 0], o * 4); iy.set([c > 1 ? k / (c - 1) : 0, q.who, q.phase ?? 0, q.turn ?? 0], o * 4); } }); g.setAttribute('aL', new THREE.InstancedBufferAttribute(lm, 4, true)); g.setAttribute('iY', new THREE.InstancedBufferAttribute(iy, 4)); m.frustumCulled = false; m.receiveShadow = true; root.add(m); return m; };
  const fur = mk(G.fur, furMat(T), S), skin = mk(G.skin, skinMat(T), 1); fur.name = 'yeti'; skin.name = 'yetiskin';
  return { fur, skin, set(i, m) { for (let k = 0; k < S; k++) fur.setMatrixAt(i * S + k, m); skin.setMatrixAt(i, m); fur.instanceMatrix.needsUpdate = skin.instanceMatrix.needsUpdate = true; }, show(v) { fur.visible = skin.visible = v; } };
}
