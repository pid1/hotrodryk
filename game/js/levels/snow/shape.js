// People and animals for Snowy Peak: smooth lofted bodies whose arms, legs, heads and tails are turned in the vertex shader. One draw call per kind.
import * as THREE from 'three'; import { litMat, enc } from './lit.js';
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
export const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
/** collects geometry; every vertex knows its part (pivot + id), its colour and which clothes colour it takes */
export class Clay {
  constructor() { this.P = []; this.N = []; this.C = []; this.B = []; this.I = []; this.pv = [0, 0, 0, 0]; this.code = 0; }
  part(id, x = 0, y = 0, z = 0) { this.pv = [x, y, z, id]; return this; }
  dye(code) { this.code = code; return this; } // 0 own colour, 1 coat, 2 trousers, 3 hat and scarf (picked per person)
  v(p, n, c) { this.P.push(...p); this.N.push(...unit(n)); this.C.push(c[0], c[1], c[2], this.code / 3); this.B.push(...this.pv); return this.P.length / 3 - 1; }
  /** rings: [x,y,z,rx,ry]; rx across, ry in the plane of travel; col = colour or f(up -1..1, along 0..1, side) */
  loft(rings, n, col, { cap = true } = {}) {
    const K = rings.length, base = this.P.length / 3, f = typeof col === 'function' ? col : () => col, at = i => rings[Math.max(0, Math.min(K - 1, i))], T = rings.map((_, i) => unit(sub(at(i + 1), at(i - 1))));
    for (let i = 0; i < K; i++) { const [x, y, z, rx, ry] = rings[i], t = T[i], r = unit(cross(t, Math.abs(t[1]) > .8 ? [0, 0, -Math.sign(t[1])] : [0, 1, 0])), u = cross(r, t), a = at(i - 1), b = at(i + 1), sl = (b[3] + b[4] - a[3] - a[4]) / 2 / (Math.hypot(...sub(b, a)) || 1);
      for (let k = 0; k <= n; k++) { const g = k / n * 6.28318, c = Math.cos(g), s = Math.sin(g), nn = unit([0, 1, 2].map(j => r[j] * c * (ry || .01) + u[j] * s * (rx || .01))); this.v([0, 1, 2].map(j => [x, y, z][j] + r[j] * c * rx + u[j] * s * ry), nn.map((q, j) => q - t[j] * sl), f(s, i / (K - 1), c)); } }
    for (let i = 0; i < K - 1; i++) for (let k = 0; k < n; k++) { const a = base + i * (n + 1) + k, b = a + n + 1; this.I.push(a, a + 1, b, a + 1, b + 1, b); }
    if (cap) for (const [i, d] of [[0, -1], [K - 1, 1]]) { if (rings[i][3] < .012) continue; const q = this.v(rings[i].slice(0, 3), T[i].map(x => x * d), f(0, i / (K - 1), 0)), o = base + i * (n + 1); for (let k = 0; k < n; k++) d > 0 ? this.I.push(o + k, o + k + 1, q) : this.I.push(o + k + 1, o + k, q); } return this;
  }
  ball(x, y, z, r, col, n = 8, m = 5, sy = 1, sz = 1) { const R = []; for (let i = 0; i <= m; i++) { const a = -Math.PI / 2 + Math.PI * i / m, c = Math.max(.001, Math.cos(a) * r); R.push([x, y + Math.sin(a) * r * sy, z, c, c * sz]); } return this.loft(R, n, col, { cap: false }); }
  limb(p, q, r0, r1, col, n = 6, m = 2) { const R = []; for (let i = 0; i <= m; i++) { const t = i / m, r = r0 + (r1 - r0) * t; R.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t, r, r]); } return this.loft(R, n, col); }
  /** x,z centre, y bottom */
  box(x, y, z, w, h, d, col, bend = 0) {
    const X = w / 2, Z = d / 2, q = (a, n) => { const o = a.map(p => this.v([x + p[0] * X, y + p[1] * h + bend * Math.max(0, p[2] - .5), z + p[2] * Z], n, col)); this.I.push(o[0], o[1], o[2], o[0], o[2], o[3]); };
    q([[-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1]], [0, 0, 1]); q([[1, 0, -1], [-1, 0, -1], [-1, 1, -1], [1, 1, -1]], [0, 0, -1]); q([[1, 0, 1], [1, 0, -1], [1, 1, -1], [1, 1, 1]], [1, 0, 0]); q([[-1, 0, -1], [-1, 0, 1], [-1, 1, 1], [-1, 1, -1]], [-1, 0, 0]); q([[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [0, 1, 0]); q([[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1]], [0, -1, 0]); return this;
  }
  geo() { const g = new THREE.BufferGeometry(), C = new Uint8Array(this.C.length); this.C.forEach((x, i) => { C[i] = Math.max(0, Math.min(255, x * 255 + .5)); }); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('aC', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('aB', new THREE.Float32BufferAttribute(this.B, 4)); g.setIndex(this.I); return g; }
}
export const ROT = `
void rx(inout vec3 p,inout vec3 n,vec3 o,float a){ float c=cos(a),s=sin(a); p-=o; p.yz=vec2(c*p.y-s*p.z,s*p.y+c*p.z); p+=o; n.yz=vec2(c*n.y-s*n.z,s*n.y+c*n.z); }
void ry(inout vec3 p,inout vec3 n,vec3 o,float a){ float c=cos(a),s=sin(a); p-=o; p.xz=vec2(c*p.x+s*p.z,-s*p.x+c*p.z); p+=o; n.xz=vec2(c*n.x+s*n.z,-s*n.x+c*n.z); }
void rz(inout vec3 p,inout vec3 n,vec3 o,float a){ float c=cos(a),s=sin(a); p-=o; p.xy=vec2(c*p.x-s*p.y,s*p.x+c*p.y); p+=o; n.xy=vec2(c*n.x-s*n.y,s*n.x+c*n.y); }
bool is(float id,float k){ return abs(id-k)<.5; }`;
/** iA = [what they do, phase, colour seed, extra]. 0 cheer, 1 skate, 2 ski, 3 snowboard, 4 ski jump, 5 ride a sled, 6 stand and look, 7 sit
 *  parts: 0 torso, 1 head, 2/3 arms, 4/5 legs, 6/7 skis, 8 board, 10/11 poles */
export const peopleMat = T => litMat({
  key: 'people', vattr: 'attribute vec4 aC,aB,iA;', vary: 'varying vec4 vC;', vpars: `${ROT}
vec3 pal(float s,float k){ float i=floor(mod(s*7.3+k*3.7,8.)); return i<1.?vec3(.85,.10,.10):i<2.?vec3(.05,.30,.80):i<3.?vec3(.95,.62,.06):i<4.?vec3(.05,.52,.42):i<5.?vec3(.90,.22,.48):i<6.?vec3(.38,.16,.62):i<7.?vec3(.92,.36,.05):vec3(.22,.62,.85); }`,
  vert: `float id=aB.w, k=iA.x, f=iA.y, sd=iA.z, w=uT*(1.+.15*sin(sd*9.)), S=sign(aB.x+.0001), big=0.; vec3 p=transformed, n=objectNormal, H=vec3(0.,.84,0.);
 bool arm=is(id,2.)||is(id,3.), leg=is(id,4.)||is(id,5.), ski=is(id,6.)||is(id,7.), pole=id>9.5;
 vC=aC; float cd=aC.a*3.; if(cd>.5) vC.rgb=cd<1.5?pal(sd,0.):cd<2.5?pal(sd,1.)*.45+.03:pal(sd,2.); vC.rgb*=cd>.5?dot(aC.rgb,vec3(.333)):1.;
 if((ski&&!(k>1.5&&k<2.5||k>3.5&&k<4.5))||(is(id,8.)&&!(k>2.5&&k<3.5))||(pole&&!(k>1.5&&k<2.5))) p=vec3(0.);
 float bend=0., lean=0., Lx=0., Lz=0., Ax=0., Az=.12, El=-.25, up=0., hd=sin(w*.7+f*6.)*.5, st=0.; // knees, hips forward, leg swing, leg spread, arm forward, arm out, elbow
 if(k<.5){ float a=smoothstep(-.3,.6,sin(w*.9+f*6.3)+.55); float both=step(.45,fract(sd*5.7)); Az=mix(.15,2.45+.35*sin(w*8.+f*9.),a*(S>0.?1.:both)); El=-.35; up=abs(sin(w*5.+f*8.))*.13*a; bend=.12; hd*=.4; }
 else if(k<1.5){ float g=sin(w*3.+f*6.); st=g; lean=.28; bend=.32; Lx=g*S*.45; Lz=max(0.,g*S)*.28; Ax=g*S*-.7; Az=.35; El=-.6; hd=0.; }
 else if(k<2.5){ bend=.72; lean=.62; Ax=-.75; Az=.28; El=-.75; hd=0.; Lz=.03; }
 else if(k<3.5){ bend=.55; lean=.20; Lz=.30; Az=1.15+.2*sin(w*3.+f*5.); El=-.15; hd=1.2; }
 else if(k<4.5){ bend=.05; lean=.42; Ax=.35; Az=.16; El=0.; hd=0.; Lz=.05; }
 else if(k<5.5){ bend=.25; lean=.18; Ax=-1.05; Az=.05; El=-.35; hd*=.3; }
 else if(k>6.5){ Lx=-1.45; bend=.0; lean=-.25; Ax=-.4; El=-.6; }
 vec3 A=vec3(aB.x,1.37,0.);
 if(leg){ vec3 K=vec3(aB.x,.45,.02), F=vec3(aB.x,.1,0.); float sh=k>6.5?-1.3:-bend; rx(p,n,F,(1.-smoothstep(.06,.16,p.y))*(-bend+(k>.5&&k<1.5?0.:0.))); rx(p,n,K,(1.-smoothstep(.36,.54,p.y))*(k>6.5?1.35:2.*bend)); rx(p,n,H+vec3(aB.x,0.,0.),-bend+Lx); rz(p,n,H+vec3(aB.x,0.,0.),S*Lz); }
 if(arm||pole){ if(pole){ rx(p,n,vec3(aB.x+S*.06,.98,0.),1.25-El*.0); } float e=pole?1.:1.-smoothstep(1.10,1.24,p.y); rx(p,n,vec3(aB.x+S*.03,1.17,0.),e*El*1.6); rx(p,n,A,Ax); rz(p,n,A,S*Az); }
 if(is(id,1.)){ ry(p,n,vec3(0.),hd); rx(p,n,vec3(0.,1.5,0.),-lean*.75); }
 if(!leg&&!ski&&!is(id,8.)) rx(p,n,H,lean);
 if(!ski&&!is(id,8.)){ p.y+=up-.78*(1.-cos(bend)); if(k>6.5) p.y-=.42; }
 if(k>2.5&&k<3.5&&!is(id,8.)) ry(p,n,vec3(0.),1.35);
 if(k>3.5&&k<4.5){ if(ski){ rz(p,n,vec3(aB.x,.05,0.),-S*.30); ry(p,n,vec3(aB.x,0.,-.7),S*.22); rx(p,n,vec3(0.,.05,0.),-.15); } else rx(p,n,vec3(0.,.05,0.),.88); }
 if(k>.5&&k<1.5){ rz(p,n,vec3(0.),-st*.10); p.x+=st*.25; }
 transformed=p; objectNormal=n;`,
  frag: 'col=lit(vC.rgb,N,vW,vLm.rgb,1.35,.2)+vC.rgb*vec3(.05,.05,.075);'
}, T);
const SKIN = [.78, .50, .36], DARK = [.05, .05, .07], W1 = [1, 1, 1];
export function person(low) {
  const c = new Clay(), n = low ? 6 : 10, ln = low ? 4 : 7;
  c.part(0).dye(1).loft([[0, .74, 0, .20, .145], [0, .95, 0, .185, .135], [0, 1.22, .01, .215, .145], [0, 1.38, 0, .19, .125], [0, 1.48, 0, .075, .07]], n, (u, a) => a < .05 ? [.7, .7, .7] : W1);
  c.dye(3).loft([[0, 1.40, 0, .125, .115], [0, 1.455, .01, .135, .125], [0, 1.52, 0, .105, .10]], n, [.95, .95, .95]); if (!low) c.box(.07, 1.12, .125, .10, .30, .035, [.9, .9, .9]);
  c.part(1, 0, 1.5, 0).dye(0).ball(0, 1.62, .005, .122, SKIN, low ? 6 : 10, low ? 4 : 7, 1.12, 1.03); if (!low) { c.ball(0, 1.605, .128, .022, [.80, .44, .32], 5, 3); for (const s of [-1, 1]) c.ball(s * .045, 1.64, .112, .015, DARK, 5, 3); c.box(0, 1.56, .112, .07, .012, .012, [.5, .16, .14]); }
  c.dye(3).loft([[0, 1.655, -.005, .134, .138], [0, 1.74, -.01, .122, .126], [0, 1.80, -.015, .07, .075], [0, 1.82, -.015, .01, .01]], n, W1, { cap: false }); c.dye(0).loft([[0, 1.65, -.003, .142, .146], [0, 1.695, -.005, .142, .146]], n, [.92, .92, .95], { cap: false }); c.ball(0, 1.855, -.015, .052, [.95, .95, .97], 6, 4);
  for (const s of [-1, 1]) {
    c.part(s > 0 ? 2 : 3, s * .2, 1.37, 0).dye(1).loft([[s * .185, 1.41, 0, .07, .07], [s * .215, 1.30, 0, .072, .075], [s * .235, 1.16, 0, .064, .066], [s * .255, 1.0, 0, .055, .056]], ln, W1); c.dye(3).ball(s * .26, .945, .005, .064, [.9, .9, .9], ln, 4, 1.2);
    c.part(s > 0 ? 4 : 5, s * .1, .84, 0).dye(2).loft([[s * .095, .88, 0, .105, .125], [s * .1, .66, 0, .095, .108], [s * .105, .45, .01, .08, .088], [s * .105, .30, 0, .078, .085], [s * .105, .15, 0, .07, .074]], ln, W1); c.dye(0).box(s * .105, 0, .045, .125, .17, .30, [.10, .09, .12]);
    if (!low || s > 0) c.part(s > 0 ? 6 : 7, s * .105, .05, 0).dye(3).box(s * .105, -.02, .12, .10, .028, 1.86, W1, .10); else c.part(7, s * .105, .05, 0).dye(3).box(s * .105, -.02, .12, .10, .028, 1.86, W1, .10);
    c.part(s > 0 ? 10 : 11, s * .2, 1.37, 0).dye(0).limb([s * .26, 1.02, 0], [s * .26, -.12, 0], .013, .010, [.75, .78, .85], 3, 1);
  }
  c.part(8).dye(3).box(0, -.02, 0, .29, .03, 1.56, W1, .08); return c.geo();
}
/** iA = [gait 0 idle | 1 run | 2 walk | 3 head follows the camera, phase, look -1..1, shade]. parts: 1 head, 2-3 front legs, 4-5 back legs (bend at the knee below pivot.y*split), 6 tail */
export const beastMat = T => litMat({
  key: 'beast', vattr: 'attribute vec4 aC,aB,iA;', vary: 'varying vec4 vC;', vpars: ROT, vert: `float id=aB.w, g=iA.x, f=iA.y*6.283, w=uT; vec3 p=transformed, n=objectNormal; vC=vec4(aC.rgb*(1.+iA.w),1.); float S=sign(aB.x+.0001), run=step(.5,g)*step(g,1.5), wk=step(1.5,g)*step(g,2.5), r=w*mix(5.,17.,run)+f;
 bool fr=is(id,2.)||is(id,3.), bk=is(id,4.)||is(id,5.);
 if(fr||bk){ float ph=run>.5?(fr?0.:2.5)+S*.35:(fr?0.:3.14)*1.+S*1.57+(fr?0.:.6), a=sin(r+ph), kn=aC.a*aB.y, h=smoothstep(kn+.09*aB.y,kn-.09*aB.y,p.y); float am=run*.75+wk*.30; rx(p,n,vec3(aB.x,kn,aB.z),h*(fr?1.:-.55)*max(0.,cos(r+ph))*am*1.4); rx(p,n,vec3(aB.x,aB.y,aB.z),-a*am); }
 if(is(id,1.)&&g>2.5){ vec3 e=transpose(mat3(instanceMatrix))*(cameraPosition-instanceMatrix[3].xyz); ry(p,n,aB.xyz,clamp(atan(e.x,e.z),-1.9,1.9)); rz(p,n,aB.xyz,.10*sin(w*2.+f)); } // follows you
 else if(is(id,1.)){ ry(p,n,aB.xyz,iA.z*(.55+.45*sin(w*.5+f))+(1.-run)*.18*sin(w*.8+f*2.)); rx(p,n,aB.xyz,(1.-run)*.10*sin(w*.6+f)+run*.12*sin(r+1.)); }
 if(is(id,6.)){ ry(p,n,aB.xyz,.35*sin(w*(run>.5?9.:3.)+f)); }
 p.y+=run*(.5+.5*sin(r+.8))*.10*aB.w*0.+run*abs(sin(r*.5+.4))*.07; rx(p,n,vec3(0.,.5,0.),run*.06*sin(r)*0.); transformed=p; objectNormal=n;`,
  frag: 'col=lit(vC.rgb,N,vW,vLm.rgb,1.2,.25)+vC.rgb*vec3(.03,.03,.05);'
}, T);
/** a four-legged animal. o: {h shoulder height, L body length, g girth, coat(up,along), legs:{r,col,sock,hoof}, neck:[forward,up,r], head:{r,l,down,col,nose}, ears, tail, extra} */
export function beast(o, low) {
  const c = new Clay(), n = low ? 7 : 11, { h, L, g } = o, z1 = L / 2, coat = o.coat, by = h - g * .82, tuck = o.tuck ?? .72, ln = low ? 4 : 6;
  c.part(0).loft([[0, by + g * .22, -z1 - g * .32, g * .22, g * .26], [0, by + g * .12, -z1 - g * .1, g * .66, g * .74], [0, by + g * .06, -z1 + g * .6, g * .84, g * .94], [0, by + g * .06, -.05 * L, g * .80 * (.5 + tuck / 2), g * tuck], [0, by, z1 - g * .8, g * .88, g * 1.04], [0, by + g * .10, z1, g * .70, g * .90], [0, by + g * .30, z1 + g * .42, g * .32, g * .48]], n, coat);
  if (o.vest) c.loft([[0, by + g * .08, -z1 + g * .9, g * .93, g * 1.02], [0, by + g * .08, 0, g * .97, g * 1.03], [0, by + g * .06, z1 - g * .5, g * 1.0, g * 1.14]], n, (u, a) => o.vest);
  const [nf, nu, nr] = o.neck, hz = z1 + nf, hy = h + nu, H = o.head; c.part(1, 0, h - g * .2, z1 - g * .1);
  c.loft([[0, h - g * .62, z1 - g * .45, nr * .9, nr * 1.2], [0, h + nu * .35, z1 + nf * .5, nr, nr * 1.25], [0, hy, hz, nr * .78, nr * .85]], n, o.neckCol ?? coat);
  const dn = H.down ?? .35, F = t => [0, hy + H.r * .15 - H.l * dn * t, hz + H.l * t]; const hd = [[-.16, .30], [-.02, .86], [.2, 1], [.42, .74], [.62, .50], [.86, .42], [1, .26]].map(([t, k]) => [...F(t), H.r * k, H.r * k * .95]); c.loft(hd, n, H.col ?? coat); { const p = F(1.0); c.ball(p[0], p[1] + H.r * .10, p[2] + H.r * .05, H.r * .20, H.nose ?? DARK, 6, 4); }
  if (!low) for (const s of [-1, 1]) { const p = F(.30); c.ball(s * H.r * .74, p[1] + H.r * .36, p[2] + H.r * .10, H.r * .155, H.eye ?? DARK, 6, 4); }
  const E = o.ears; if (E) for (const s of [-1, 1]) { const p = F(.02), a = [s * H.r * .55, p[1] + H.r * .6, p[2]], b = [a[0] + s * E.out, a[1] + E.h, a[2] - E.h * .1]; c.loft([[...a, E.w, E.w * .5], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[2] + E.w * .1, E.w * .8, E.w * .32], [...b, .004, .004]], 5, E.col ?? coat, { cap: false }); }
  const lg = o.legs, kn = lg.knee ?? .5; for (const [id, x, z, back] of [[2, 1, 1, 0], [3, -1, 1, 0], [4, 1, -1, 1], [5, -1, -1, 1]]) { const X = x * g * .52, Z = z > 0 ? z1 - g * .45 : -z1 + g * .15, r = lg.r, top = h - g * .9, off = back ? -r * 1.6 : 0, col = (u, a) => a > (1 - (lg.sock ?? 0)) ? lg.sockCol : a < .22 ? coat(-.2, .5) : lg.col;
    c.part(id, X, top, Z); const sv = c.code; c.code = kn * 3; const R = [[X * .92, top + g * .35, Z, r * 1.7, r * (back ? 3.3 : 2.5)], [X, top - (top) * .2, Z + (back ? r * .5 : 0), r * 1.45, r * (back ? 2.3 : 1.8)], [X, top * kn, Z + off, r * .95, r * 1.12], [X, top * kn * .5, Z + off * .7, r * .72, r * .78], [X, .05 * h, Z + off * .3, r * .74, r * .8]]; c.loft(R, ln, col); c.loft([[X, .07 * h, Z + off * .3, r * .9, r * 1.0], [X, .02, Z + off * .3 + r * .7, r * 1.15, r * 1.7], [X, 0, Z + off * .3 + r * .7, r * 1.1, r * 1.6]], ln, lg.hoof ?? lg.sockCol ?? lg.col); c.code = sv; }
  c.part(6, 0, h - g * .3, -z1 - g * .1); if (o.tail) c.loft(o.tail(h, z1, g), low ? 5 : 8, o.tailCol ?? coat); c.part(1, 0, h - g * .2, z1 - g * .1); o.extra?.(c, { h, z1, g, hy, hz, F, low, H }); return c.geo();
}
const WH = [.92, .93, .97], sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** snowman, 1.9 m; the head is part 1, so it can turn to watch you go by. seed changes hat and scarf */
export function snowman(low, hat = [.10, .10, .14], scarf = [.85, .12, .14]) {
  const c = new Clay(), n = low ? 7 : 14, m = low ? 5 : 9, SN = u => mix([.72, .80, .92], [.90, .94, .98], .5 + .5 * u), CO = [.05, .05, .06]; c.part(0).ball(0, .42, 0, .55, SN, n, m, .92).ball(0, 1.08, 0, .40, SN, n, m, .94); for (const y of [.95, 1.12, 1.28]) c.ball(0, y, .385 - Math.abs(y - 1.1) * .25, .035, CO, 5, 3);
  for (const s of [-1, 1]) { const w = [.28, .18, .12]; c.limb([s * .34, 1.15, 0], [s * .82, 1.5, .06], .028, .018, w, 4, 1); c.limb([s * .72, 1.42, .05], [s * .92, 1.46, .1], .016, .008, w, 3, 1); c.limb([s * .74, 1.44, .05], [s * .80, 1.66, .02], .016, .008, w, 3, 1); }
  c.loft([[0, 1.36, 0, .26, .26], [0, 1.42, 0, .29, .29], [0, 1.48, 0, .24, .24]], n, scarf); c.box(.14, 1.02, .30, .13, .40, .05, scarf);
  c.part(1, 0, 1.45, 0).ball(0, 1.66, 0, .29, SN, n, m, .96); c.loft([[0, 1.66, .26, .055, .055], [0, 1.64, .42, .035, .035], [0, 1.63, .58, .004, .004]], low ? 5 : 8, [.95, .38, .05]); for (const s of [-1, 1]) c.ball(s * .10, 1.75, .245, .036, CO, 6, 4); for (let i = -2; i <= 2; i++) c.ball(i * .055, 1.555 + i * i * .009, .258 - Math.abs(i) * .012, .020, CO, 5, 3);
  c.loft([[0, 1.87, 0, .33, .33], [0, 1.90, 0, .33, .33], [0, 1.905, 0, .21, .21], [0, 2.18, 0, .23, .23], [0, 2.20, 0, .20, .20]], n, (u, a) => a > .45 && a < .62 ? scarf : hat); return c.geo();
}
export const SPECIES = {
  husky: { vest: [.86, .12, .08], h: .62, L: .60, g: .185, tuck: .80, coat: u => mix(WH, [.17, .19, .26], sm(-.25, .25, u)), neck: [.12, .13, .125], neckCol: u => mix(WH, [.17, .19, .26], sm(-.1, .4, u)), head: { r: .115, l: .27, down: .28, col: (u, a) => a > .62 || u < .05 ? WH : mix(WH, [.14, .16, .22], sm(.1, .5, u)), eye: [.25, .62, .95] }, ears: { h: .12, w: .05, out: .015, col: [.14, .15, .2] }, legs: { r: .036, col: WH, knee: .52 },
    tail: (h, z, g) => [[0, h - .06, -z - .05, .05, .05], [0, h + .06, -z - .15, .07, .07], [0, h + .19, -z - .12, .085, .085], [0, h + .24, -z + .01, .075, .075], [0, h + .19, -z + .09, .02, .02]], tailCol: u => mix([.2, .22, .29], WH, sm(.2, -.5, u)), extra(c, { h, z1, g }) { c.part(0); c.loft([[0, h - g * .8, z1 - g * .95, g * .97, g * 1.13], [0, h - g * .8, z1 - g * .7, g * .97, g * 1.13]], 10, [.88, .10, .10], { cap: false }); c.loft([[0, h - g * .74, -z1 + g * .9, g * .93, g * 1.03], [0, h - g * .74, -z1 + g * 1.1, g * .93, g * 1.03]], 10, [.88, .10, .10], { cap: false }); } },
  reindeer: { h: 1.15, L: 1.15, g: .30, tuck: .86, coat: (u, a) => mix([.62, .56, .52], [.27, .19, .15], sm(-.7, .0, u)), neck: [.34, .22, .155], neckCol: (u, a) => mix([.33, .24, .19], [.80, .76, .72], sm(.0, .45, a)), head: { r: .13, l: .44, down: .55, col: (u, a) => mix([.30, .21, .17], [.55, .48, .44], sm(.6, 1, a)), nose: [.10, .07, .07] }, ears: { h: .10, w: .05, out: .13, col: [.42, .33, .28] }, legs: { r: .048, col: [.25, .18, .15], knee: .5, hoof: [.06, .05, .05], sock: .2, sockCol: [.72, .68, .64] }, tail: (h, z, g) => [[0, h - .12, -z - .06, .06, .05], [0, h - .2, -z - .14, .06, .05], [0, h - .30, -z - .14, .015, .015]], tailCol: WH,
    extra(c, { hy, hz, low }) { const A = [.60, .47, .34], n = low ? 3 : 5; for (const s of [-1, 1]) { const p = (x, y, z) => [s * x, hy + y, hz + z], P = [p(.06, .12, .0), p(.17, .30, -.13), p(.31, .52, -.20), p(.38, .78, -.12), p(.33, 1.02, .06)]; for (let i = 0; i < 4; i++) c.limb(P[i], P[i + 1], .030 - i * .004, .026 - i * .004, A, n, 1); const br = (i, x, y, z) => c.limb(P[i], p(x, y, z), .021, .008, A, n, 1); br(1, .12, .36, .20); br(1, .24, .30, .16); br(2, .44, .62, -.38); br(3, .52, .92, -.18); br(3, .46, 1.02, .02); br(4, .24, 1.14, .16); br(4, .38, 1.20, .02); } } },
  fox: { h: .42, L: .50, g: .125, tuck: .74, coat: u => mix(WH, [.80, .27, .06], sm(-.75, -.35, u)), neck: [.08, .09, .085], neckCol: u => mix(WH, [.80, .27, .06], sm(-.2, .1, u)), head: { r: .090, l: .24, down: .30, col: (u, a) => mix(WH, [.84, .30, .07], sm(-.25, .1, u - sm(.5, 1, a) * .1)) }, ears: { h: .13, w: .048, out: .02, col: (u, a) => a > .6 ? DARK : [.80, .27, .06] }, legs: { r: .024, col: [.80, .27, .06], sock: .62, sockCol: [.07, .05, .06], knee: .5 }, tail: (h, z) => [[0, h - .07, -z - .03, .03, .03], [0, h - .11, -z - .15, .065, .065], [0, h - .15, -z - .30, .085, .085], [0, h - .14, -z - .44, .065, .065], [0, h - .11, -z - .55, .008, .008]], tailCol: (u, a) => a > .68 ? WH : [.80, .27, .06] },
  ibex: { h: .95, L: .92, g: .26, tuck: .9, coat: u => mix([.70, .62, .54], [.36, .26, .20], sm(-.8, -.4, u)), neck: [.20, .30, .135], head: { r: .115, l: .32, down: .60, col: [.40, .29, .22] }, ears: { h: .06, w: .035, out: .11 }, legs: { r: .046, col: [.22, .16, .14], hoof: DARK, knee: .5 }, tail: (h, z) => [[0, h - .1, -z - .05, .04, .03], [0, h - .15, -z - .13, .03, .03], [0, h - .23, -z - .14, .01, .01]],
    extra(c, { hy, hz, low }) { const n = low ? 4 : 6, m = low ? 6 : 22; for (const s of [-1, 1]) { const R = []; for (let i = 0; i <= m; i++) { const t = i / m, a = t * 2.35, rr = .046 * (1 - t * .72) * (low ? 1 : i % 2 ? 1.16 : .94); R.push([s * (.05 + t * .17), hy + .08 + Math.sin(a) * .42 + t * .06, hz + .03 - (1 - Math.cos(a)) * .40, rr, rr * 1.15]); } c.loft(R, n, (u, a) => mix([.30, .25, .21], [.16, .13, .12], a)); } c.limb([0, hy - .13, hz + .20], [0, hy - .29, hz + .15], .035, .006, [.24, .17, .14], 4, 1); } }
};
/** snowy owl on a post: 0.6 m, round yellow eyes; the head is part 1 so it can look round */
export function owl(low) {
  const c = new Clay(), n = low ? 7 : 12, sp = (u, a, s) => (Math.sin(s * 23 + a * 40) * Math.sin(a * 31 + u * 9) > .55 ? [.34, .33, .38] : WH); c.part(0).loft([[0, .02, 0, .07, .07], [0, .10, 0, .135, .13], [0, .24, .01, .165, .155], [0, .38, 0, .145, .135], [0, .46, 0, .09, .09]], n, sp);
  for (const s of [-1, 1]) { c.loft([[s * .13, .40, -.02, .03, .07], [s * .165, .26, -.03, .035, .10], [s * .12, .08, -.08, .02, .05], [s * .08, .0, -.12, .008, .01]], 6, sp); c.box(s * .055, 0, .06, .05, .03, .08, [.75, .72, .66]); }
  c.part(1, 0, .46, 0).ball(0, .53, .005, .125, WH, n, low ? 5 : 8, .92, .95); for (const s of [-1, 1]) { c.ball(s * .048, .55, .098, .033, [1, .72, .05], 8, 4, 1, .5); c.ball(s * .048, .55, .115, .018, [.02, .02, .03], 6, 3, 1, .5); } c.loft([[0, .525, .115, .016, .016], [0, .495, .135, .002, .002]], 5, DARK); return c.geo();
}
/** instanced crowd: attributes are filled by hand each frame (moving) or once */
export function crowd(geo, mat, n, name) { const g = geo.clone(); const A = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), Lm = new THREE.InstancedBufferAttribute(new Uint8Array(n * 4), 4, true); g.setAttribute('iA', A); g.setAttribute('aL', Lm); const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; m.name = name; m.receiveShadow = true; m.userData.set = (i, mt, a, l) => { m.setMatrixAt(i, mt); if (a) A.set(a, i * 4), A.needsUpdate = true; if (l) Lm.set([enc(l[0]), enc(l[1]), enc(l[2]), 255], i * 4), Lm.needsUpdate = true; m.instanceMatrix.needsUpdate = true; }; return m; }
