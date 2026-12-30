// "Lumo", the lantern leviathan: original creature. A paper-lantern body lit from inside, neck frills, kite-sail fins, streamer tail.
// Geometry is modelled along a straight axis (z = metres behind the nose) and bent along a moving spine in the vertex shader.
import * as THREE from 'three'; import { fogUniforms } from '../../lib/atmosphere.js'; import { damp, clamp, smoothstep, rng } from '../../lib/noise.js';
const LEN = 150, RAD = 7.2, NS = 96;
const prof = u => { // body radius (fraction of RAD) along 0..1
  const h = u < .1 ? .92 * Math.pow(Math.sin(Math.min(1, u / .085) * Math.PI / 2), .55) : .92; const neck = 1 - .2 * Math.exp(-(((u - .135) / .025) ** 2)); const body = u < .1 ? h : (.86 + .16 * Math.sin(Math.min(1, (u - .1) / .5) * Math.PI)) * (1 - smoothstep(.42, .98, u) * .9); return Math.max(.02, body * neck); };
function geometry(q) {
  const P = [], N = [], K = [], I = []; const v = (x, y, z, nx, ny, nz, part, a, b) => { P.push(x, y, z); N.push(nx, ny, nz); K.push(part, a, b); return P.length / 3 - 1; };
  const hi = q === 'high', nz = hi ? 120 : q === 'low' ? 48 : 70, nr = hi ? 26 : q === 'low' ? 12 : 16; q = q !== 'low'; for (let i = 0; i <= nz; i++) { const u = Math.pow(i / nz, 1.25), r = prof(u) * RAD, r2 = prof(Math.min(1, u + .004)) * RAD, sl = (r2 - r) / (.004 * LEN); for (let k = 0; k <= nr; k++) { const a = k / nr * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), yy = s < 0 ? .86 : 1.06; v(c * r, s * r * yy, u * LEN, c, s, -clamp(sl, -3, 3), 0, u, k / nr); } }
  for (let i = 0; i < nz; i++) for (let k = 0; k < nr; k++) { const a = i * (nr + 1) + k, b = a + nr + 1; I.push(a, a + 1, b + 1, a, b + 1, b); }
  // sheet: grid; f(s,t) -> [x,y,z], s along the root, t root->tip
  const sheet = (ns, nt, f) => { const o = P.length / 3; for (let i = 0; i <= ns; i++) for (let j = 0; j <= nt; j++) { const s = i / ns, t = j / nt, p = f(s, t), a = f(Math.min(1, s + .01), t), b = f(s, Math.min(1, t + .01)), a0 = f(Math.max(0, s - .01), t), b0 = f(s, Math.max(0, t - .01)); const n = new THREE.Vector3(a[0] - a0[0], a[1] - a0[1], a[2] - a0[2]).cross(new THREE.Vector3(b[0] - b0[0], b[1] - b0[1], b[2] - b0[2])).normalize(); v(...p, n.x, n.y, n.z, 1, s, t); } for (let i = 0; i < ns; i++) for (let j = 0; j < nt; j++) { const a = o + i * (nt + 1) + j, b = a + nt + 1; I.push(a, b, b + 1, a, b + 1, a + 1); } };
  const rr = z => prof(clamp(z / LEN)) * RAD;
  sheet(70, 5, (s, t) => { const z = LEN * (.17 + .66 * s), h = (3 + 6.5 * Math.pow(Math.sin(Math.PI * Math.min(1, s * 1.02 + .03)), .7)) * (.72 + .28 * Math.abs(Math.sin(s * 9 * Math.PI))); return [0, rr(z) * 1.02 + h * t, z + t * h * .8]; }); // scalloped dorsal sail
  for (const m of [-1, 1]) {
    sheet(14, 8, (s, t) => { const z = LEN * (.19 + .085 * s), r = rr(z), L = 27 * (.55 + .45 * Math.sin(Math.PI * (s * .8 + .15))); return [m * (r * .9 + L * t * .92), -r * .25 + L * t * .34 + 3 * t * t, z + t * L * .62 + s * t * 7]; }); // big kite wings
    sheet(8, 5, (s, t) => { const z = LEN * (.52 + .05 * s), r = rr(z), L = 13 * (.6 + .4 * Math.sin(Math.PI * s)); return [m * (r * .9 + L * t * .85), -r * .4 - L * t * .25, z + t * L * .8]; });
    for (let f = 0; f < 4; f++) { const a = -.35 + f * .5; sheet(4, 8, (s, t) => { const z = LEN * .128, r = rr(z) * .9, L = 13.5 - Math.abs(f - 1.4) * 2, w = (s - .5) * (2.8 * Math.sin(Math.PI * (t * .75 + .2)) + .3), ca = Math.cos(a), sa = Math.sin(a); return [m * (ca * (r + L * t * .8) - sa * w), sa * (r + L * t * .8) + ca * w, z + L * t * t * .8]; }); } // neck frills
    // whiskers (ribbons)
    sheet(1, 26, (s, t) => { const r = 5 + 9 * t; return [m * r * (.8 + .2 * Math.sin(t * 3)), -1.6 - 4.5 * Math.sin(t * 2.2) + (s - .5) * (.75 - .5 * t), 3 + 38 * t]; });
  }
  for (const [ax, L, w] of [[1.1, 40, 9], [-1.1, 40, 9], [.42, 52, 7], [-.42, 52, 7], [0, 34, 6]]) sheet(6, 22, (s, t) => { const z = LEN * .95, e = Math.sin(Math.PI * Math.min(1, t * .72 + .12)); return [(s - .5) * w * e * .4, Math.sin(ax) * L * t * .75 + (s - .5) * w * e, z + Math.cos(ax * .6) * L * t]; }); // streamer tail
  for (const m of [-1, 1]) { const g = new THREE.SphereGeometry(1, 20, 14), p = g.attributes.position, o = P.length / 3; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); v(m * 4.2 + x * 2.3, 2.7 + y * 2.4, 6.2 + z * 2.3, x, y, z, 2, x * m, y); K[K.length - 1] = y; } for (const i of g.index.array) I.push(o + i); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); return g;
}
export class Creature {
  /** at(ds,d,h) -> world Vector3 */
  constructor(at, time, quality) {
    const hx = (h0, R, s0, s1, turns, n) => [...Array(n + 1).keys()].map(i => { const a = i / n * turns * Math.PI * 2; return [s0 + (s1 - s0) * i / n, -Math.sin(a) * R, h0 + Math.cos(a) * R]; });
    const pts = [[290, -46, 128], [225, -14, 84], [160, 8, 56], [95, 7, 40], [40, 0, 33], [-18, -3, 34], [-46, -2, 50], [-44, -1, 74], [-18, 0, 90], [16, 2, 100], [55, 2, 94], ...hx(53, 30, 95, 225, 1.5, 14), [262, 26, 26], [300, 40, 46], [345, 44, 84], [390, 60, 130], [430, 90, 180], [470, 130, 240]];
    const cv = new THREE.CatmullRomCurve3(pts.map(p => at(...p)), false, 'centripetal'); cv.arcLengthDivisions = 1200; this.L = cv.getLength(); const n = this.n = Math.ceil(this.L / 2); this.st = this.L / n; this.P = []; this.T = []; this.U = [];
    let up = new THREE.Vector3(0, 1, 0); for (let i = 0; i <= n; i++) { const p = cv.getPointAt(i / n), t = cv.getTangentAt(i / n); up.addScaledVector(t, -up.dot(t)).normalize(); const wu = new THREE.Vector3(0, 1, 0).addScaledVector(t, -t.y); up.lerp(wu, .02 * wu.length() * (up.dot(wu) > -.2 ? 1 : 0)).normalize(); this.P.push(p); this.T.push(t); this.U.push(up.clone()); }
    this.data = new Float32Array(NS * 3 * 4); this.tex = new THREE.DataTexture(this.data, NS, 3, THREE.RGBAFormat, THREE.FloatType); this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter;
    const U = this.u = { ...fogUniforms(), tS: { value: this.tex }, uTime: time, uFade: { value: 1 } }, vs = `attribute vec3 aK; varying vec3 vK,vN,vW,vL; uniform sampler2D tS; uniform float uTime;
#include <fog_pars_vertex>
vec4 S(float i,float r){return texelFetch(tS,ivec2(int(i),int(r)),0);}
void main(){ vec3 p=position; vec3 nn=normal; if(aK.x>.5&&aK.x<1.5){ float t=aK.z; p+=nn*sin(uTime*2.6-p.z*.09-t*2.4+sign(p.x)*.2)*t*t*(2.2+.05*max(0.,p.z-${(LEN * .9).toFixed(1)})*2.); }
 float f=clamp(p.z/${(LEN * 1.45).toFixed(1)}*${NS - 1}.,0.,${NS - 1.01}), i=floor(f), k=f-i; vec3 c=mix(S(i,0.).xyz,S(i+1.,0.).xyz,k), r=normalize(mix(S(i,1.).xyz,S(i+1.,1.).xyz,k)), u=normalize(mix(S(i,2.).xyz,S(i+1.,2.).xyz,k)), b=cross(r,u);
 vec3 w=c+r*p.x+u*p.y; if(w.y<20.) w.y=14.+6.*exp((w.y-20.)/6.); vN=normalize(r*nn.x+u*nn.y+b*nn.z); vW=w; vK=aK; vL=p; vec4 mvPosition=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`, fs = `varying vec3 vK,vN,vW,vL; uniform float uTime,uFade;
#include <common>
#include <fog_pars_fragment>
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){ vec3 V=normalize(cameraPosition-vW),N=normalize(vN); if(vK.x>.5&&vK.x<1.5&&dot(N,V)<0.) N=-N; float nv=clamp(dot(N,V),0.,1.),rim=pow(1.-nv,2.4); vec3 c; float a;
 vec3 gold=vec3(1.,.5,.12),jade=vec3(.03,.78,.42),coral=vec3(1.,.13,.06),wht=vec3(1.,.9,.72);
 float pulse=.5+.5*sin(vL.z*.11-uTime*3.2), scan=.9+.1*sin(vW.y*7.-uTime*9.);
 if(vK.x<.5){ float z=vL.z, up=sin(vK.z*6.2832), rb=abs(fract(z/3.4)-.5), fw=fwidth(z/3.4); float rib=1.-smoothstep(.0,.07+fw,.5-rb); rib*=smoothstep(12.,20.,z);
  float pt=smoothstep(.5,.62,n(vec2(z*.085,vK.z*5.+3.))+.12*up); vec3 skin=mix(jade,gold,smoothstep(.35,-.75,up)); skin=mix(skin,coral,pt*smoothstep(-.35,.2,up)); 
  float inner=pow(nv,1.4); c=skin*(.26+.72*inner*(.5+.6*pulse)); c+=wht*inner*inner*.07*(.4+pulse)*smoothstep(.3,-.6,up); c=mix(c,gold*1.5,rib*.75); 
  { vec2 sq=vec2(z*.62,vK.z*22.); float row=floor(sq.x); sq.y+=mod(row,2.)*.5; vec2 sf=vec2(fract(sq.x),fract(sq.y)-.5); float sd=length(vec2(sf.x*.95,sf.y*1.25)), sh=h(vec2(row,floor(sq.y))), sa=smoothstep(.35,.12,fwidth(sq.x)+fwidth(sq.y))*smoothstep(14.,22.,z)*(1.-rib); c*=1.+sa*(.55*smoothstep(.95,.55,sd)-.35); vec3 ir=mix(mix(jade,gold,.5+.5*sin(sh*6.+z*.16-uTime*1.7+nv*5.)),coral,.5+.5*sin(sh*9.+nv*7.+uTime)); c+=ir*(.18+.5*pow(1.-nv,1.5))*sa; c+=wht*pow(max(0.,sin(uTime*(2.+sh*4.)+sh*50.)),18.)*2.4*sa*smoothstep(.8,.2,sd); }
  float wave=exp(-pow(fract(z*.0085-uTime*.42)*7.-1.,2.)); c+=mix(gold,wht,.35)*wave*.8*smoothstep(12.,20.,z);
  float lon=abs(fract(vK.z*12.)-.5); c*=1.-.28*(1.-smoothstep(0.,.05,.5-lon))*smoothstep(12.,20.,z);
  float my=vL.y+2.3-.062*z*z; float mo=(1.-smoothstep(.2,.36,abs(my)))*step(z,8.); c=mix(c,vec3(.12,.01,.0),mo*.9);
  float ch=length(vec2(z-10.2,vL.y+.2))-1.; c=mix(c,coral*1.7,(1.-smoothstep(0.,1.2,ch))*.6*step(z,14.)); c+=mix(jade,wht,.12)*rim*1.25; a=.86; }
 else if(vK.x<1.5){ float t=vK.z; float ray=pow(abs(sin(vK.y*30.)),6.); c=mix(gold,coral,smoothstep(.0,.75,t)); c=mix(c,wht,smoothstep(.86,1.,t)*.8); c*=.55+.55*ray+.4*pulse+1.3*smoothstep(.9,1.,t); c+=jade*rim*.35; float pe=length(vec2((fract(vK.y*17.)-.5)*1.1,(t-.88)*7.)); c+=wht*smoothstep(.34,.1,pe)*(1.1+.9*sin(uTime*5.-vK.y*40.)); vec2 gq=vec2(vK.y*34.,t*9.); float gh=h(floor(gq)); c+=mix(gold,jade*1.5,step(.6,gh))*step(.8,gh)*smoothstep(.4,.05,length(fract(gq)-.5))*(1.+sin(uTime*6.+gh*70.))*1.1; a=mix(.78,.46,t); }
 else { vec2 e=vec2(-N.x,0.); float d=0.; float sd=sign(vL.x); vec3 l=(vL-vec3(4.2*sd,2.7,6.2))/2.35; d=length(l-normalize(vec3(.6*sd,-.02,-.8))); c=mix(vec3(.01,.02,.03),jade*2.2,smoothstep(.46,.5,d)); c=mix(c,wht*1.6,smoothstep(.72,.76,d)); c=mix(c,vec3(5.),1.-smoothstep(.13,.17,length(l-normalize(vec3(.42*sd,.34,-.84))))); a=1.; }
 c=max(mix(vec3(dot(c,vec3(.33))),c,1.4),0.); c*=scan*uFade*1.15; a*=uFade; vec3 fc=applyAerial(c),bk=applyAerial(vec3(0.)); gl_FragColor=vec4(mix(c,fc-bk,.8),a); }`;
    const geo = geometry(quality), base = { uniforms: U, vertexShader: vs, side: THREE.DoubleSide }; const pre = new THREE.Mesh(geo, new THREE.ShaderMaterial({ ...base, fragmentShader: 'varying vec3 vK; uniform float uFade; void main(){ if(vK.x>.5&&vK.x<1.5||uFade<.5) discard; gl_FragColor=vec4(0.); }', colorWrite: false })), col = new THREE.Mesh(geo, new THREE.ShaderMaterial({ ...base, fragmentShader: fs, fog: true, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    pre.renderOrder = 4; col.renderOrder = 5; pre.material.transparent = true; this.group = new THREE.Group(); this.group.add(pre, col); this.col = col; for (const m of [pre, col]) m.frustumCulled = false; this.D = null; this.head = new THREE.Vector3();
    // sparks shed along the body
    const N = quality === 'low' ? 220 : 700, r = rng(3), a = new Float32Array(N * 3), b = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) { a[i] = r(); b[i] = r(); } const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(a, 3)); g2.setAttribute('b', new THREE.BufferAttribute(b, 3));
    const pt = new THREE.Points(g2, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec3 b; uniform sampler2D tS; uniform float uTime; varying float vA; varying float vC; void main(){ float l=fract(uTime*(.18+.2*b.x)+b.y); vec3 c=texelFetch(tS,ivec2(int(position.x*${NS * .8 | 0}.),0),0).xyz; vec3 q=c+(position.yzx-.5)*vec3(16.,14.,16.)+(b-.5)*l*18.-vec3(0.,l*l*13.,0.); vA=(1.-l)*smoothstep(0.,.1,l); vC=b.z; vec4 m=viewMatrix*vec4(q,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp(620.*(.4+b.x*b.x*1.5)/-m.z,1.5,34.); }`, fragmentShader: `varying float vA,vC; uniform float uFade; void main(){ vec2 p=gl_PointCoord*2.-1.; float d=length(p); float g=exp(-d*d*6.)-.0025; gl_FragColor=vec4(mix(vec3(1.,.45,.1),vec3(.2,1.,.55),step(.6,vC))*(g+exp(-abs(p.x*p.y)*90.)*exp(-d*3.)*.6)*vA*uFade*3.,1.); }` })); pt.frustumCulled = false; pt.renderOrder = 6; this.group.add(pt); this.off = new THREE.Vector3();
  }
  /** p = player metres past the anchor (negative = approaching); undefined = idle pose */
  update(dt, t, p) {
    if (p === undefined) p = -300; const vis = p > -900 && p < 420; this.group.visible = vis; if (!vis) { this.D = null; return 0; }
    const x = clamp((p + 330) / 520, 0, 1.45), want = Math.min(this.L - 4, 232 + (Math.pow(x, 1.3) - .05 * Math.sin(Math.min(1, x) * Math.PI)) * (this.L - 232 - 190)); this.D = this.D === null ? want : damp(this.D, want, 5, dt); this.u.uFade.value = smoothstep(-900, -700, p) * (1 - smoothstep(330, 420, p));
    const { A, Tn, Up, R } = this.tmp ??= { A: new THREE.Vector3(), Tn: new THREE.Vector3(), Up: new THREE.Vector3(), R: new THREE.Vector3() }, idle = 1 - smoothstep(0, .12, x), d = this.data;
    for (let i = 0; i < NS; i++) { const z = i / (NS - 1) * LEN * 1.45, f = clamp((this.D - z) / this.st, 0, this.n - .001), j = f | 0, k = f - j; A.lerpVectors(this.P[j], this.P[j + 1], k); if (this.D - z < 0) A.addScaledVector(this.T[0], this.D - z); Tn.lerpVectors(this.T[j], this.T[j + 1], k).normalize(); Up.lerpVectors(this.U[j], this.U[j + 1], k); R.crossVectors(Tn, Up).normalize(); Up.crossVectors(R, Tn).normalize();
      const w = z / LEN, am = (.35 + 3.4 * w * w) * (.7 + .3 * idle), ph = z * .062 - t * 2.3; A.addScaledVector(R, Math.sin(ph) * am).addScaledVector(Up, Math.cos(ph * .7 + 1) * am * .5 + Math.sin(t * .9) * 1.6 * idle); if (i === 0) this.head.copy(A);
      let o = i * 4; d[o] = A.x; d[o + 1] = A.y; d[o + 2] = A.z; o += NS * 4; d[o] = R.x; d[o + 1] = R.y; d[o + 2] = R.z; o += NS * 4; d[o] = Up.x; d[o + 1] = Up.y; d[o + 2] = Up.z; }
    this.tex.needsUpdate = true; return this.u.uFade.value;
  }
}
