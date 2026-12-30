// Boost fire. One draw call for every flame in the race: each instance is one exhaust pipe, drawn as a nozzle flash, a flame tongue and a stream of
// rolling fireballs. All of it is placed from the pipe every frame, so it cannot drift away from the car; only the tail lags through corners.
import * as THREE from 'three';
import { dataTex } from './lib/tex.js'; import { tileFbm } from './lib/noise.js';
const back = [0, .04, -1];
/** per car: the shape of the fire. dir(x) = pipe direction, len/size, tail = where the light trails start. Its colour comes from the paint. */
export const FLAME = {
  blazewing: { len: 3.1, size: .3 }, starlance: { len: 3.7, size: .4 }, chromejaw: { len: 2.6, size: .25, tail: [.72, .68] }, gravelfox: { len: 2.9, size: .27, tail: [.78, .8] }, sandstomper: { len: 2.6, size: .32, tail: [.68, 1.02] },
  rumblesaur: { len: 2.3, size: .34, tail: [.82, 1.5], dir: x => [Math.sign(x) * .16, .62, -.8] }, tusker: { len: 2.3, size: .34, tail: [.82, 1.5], dir: x => [Math.sign(x) * .16, .62, -.8] }, pincher: { len: 2.3, size: .34, tail: [.82, 1.5], dir: x => [Math.sign(x) * .16, .62, -.8] },
  cruiser: { len: 2.7, size: .26, tail: [.8, .78] }, firetruck: { len: 2.6, size: .36, tail: [1, 1.28], dir: x => [Math.sign(x) * .12, .86, -.5] }, ambulance: { len: 2.3, size: .3, tail: [.94, 1.18], dir: x => [Math.sign(x) * .8, .15, -.6] },
  quickfire: { len: 1.7, size: .24, tail: [.26, .74], dir: x => [Math.sign(x) * .42, .5, -.8] }
};
/** paint -> [flame, outer edge, light]. Tuned by eye so all twelve look different; any other colour gets a matching pair worked out from its hue. */
const FIRE = {
  '#ff5a00': [0xff5a08, 0xff2a04], '#d90f1e': [0xff1420, 0xc80028], '#ffc400': [0xffc010, 0xff9800], '#5fd00a': [0x6cff14, 0x22d808], '#0b6b3a': [0x08c860, 0x007a3c], '#00a7b5': [0x08f0e0, 0x00a4b8],
  '#1f8bff': [0x2a8cff, 0x1058ff], '#14278f': [0x2436ff, 0x1408c0], '#6d1fd1': [0x8a28ff, 0x5a08e8], '#ff4fa3': [0xff48a8, 0xff1890], '#f2f4f5': [0xd8e4f4, 0x9cc0f0], '#0b0c0f': [0xa48cf0, 0x06040c]
};
export function fireOf(hex) {
  const c = new THREE.Color(hex), k = FIRE['#' + c.getHexString()], C = (h, m) => new THREE.Color(h).multiplyScalar(m); if (k) return { c1: C(k[0], 2.1), c2: C(k[1], 1.7), glow: C(k[2] ?? k[0], 2.1) };
  const h = c.getHSL({}), a = new THREE.Color().setHSL(h.h, h.s < .15 ? .2 : 1, h.s < .15 ? .85 : .54), b = new THREE.Color().setHSL(h.h, h.s < .15 ? .5 : 1, h.s < .15 ? .75 : .44); return { c1: a.clone().multiplyScalar(2.1), c2: b.multiplyScalar(1.7), glow: a.multiplyScalar(2.1) };
}
const MAX = 72;
let noise;
export class Flames {
  constructor(low) {
    const P = low ? 7 : 13, S = low ? 6 : 10, pos = [], inf = [], ix = [], quad = () => { const b = pos.length / 3 - 4; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); };
    for (let i = 0; i <= S; i++) for (const x of [-1, 1]) { pos.push(x, i / S, 0); inf.push(1, 0); } for (let i = 0; i < S; i++) { const b = i * 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    for (let i = 0; i < P; i++) { for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { pos.push(x, y, 0); inf.push(0, i / P); } quad(); }
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { pos.push(x, y, 0); inf.push(2, 0); } quad();
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('inf', new THREE.Float32BufferAttribute(inf, 2)); g.setIndex(ix); g.instanceCount = 0;
    this.A = {}; for (const [k, n] of [['iPos', 4], ['iDir', 4], ['iBend', 4], ['iC1', 3], ['iC2', 3]]) { const a = this.A[k] = new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
    noise ??= dataTex(128, 128, (u, v) => [tileFbm(u, v, 5, 4, 3), tileFbm(u, v, 9, 3, 8), 0], {});
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t: { value: 0 }, nz: { value: noise }, gain: { value: 1 } },
      vertexShader: `attribute vec2 inf;attribute vec4 iPos,iDir,iBend;attribute vec3 iC1,iC2;varying vec2 q;varying vec4 v;varying vec3 c1,c2;varying float sd;uniform float t;
vec3 along(float k){return iPos.xyz+iDir.xyz*(iDir.w*k)+iBend.xyz*k*k;}
void main(){float a=iPos.w,seed=iBend.w,size=length(iDir.xyz);c1=iC1;c2=iC2;sd=seed;q=position.xy;float kind=inf.x,k=0.;vec3 w;vec4 m;
if(kind<.5){k=fract(inf.y+t*3.1+seed);w=along(k*.92);m=viewMatrix*vec4(w,1.);float s=size*(.42+1.25*sqrt(k))*(1.-.35*k)*(.6+.4*a);m.xy+=position.xy*s;}
else if(kind<1.5){k=position.y;w=along(k);m=viewMatrix*vec4(w,1.);vec3 ax=normalize(mat3(viewMatrix)*(iDir.xyz*iDir.w+2.*k*iBend.xyz)),sd2=cross(ax,normalize(m.xyz));float e=length(sd2);m.xyz+=sd2/max(e,.05)*position.x*size*1.15;v.w=smoothstep(.04,.3,e);}
else{w=iPos.xyz+normalize(iDir.xyz)*.05;m=viewMatrix*vec4(w,1.);m.xy+=position.xy*size*(1.5+.25*sin(t*83.+seed*9.));m.z+=.12;}
if(kind<.5||kind>1.5)v.w=1.;v.x=kind;v.y=k;v.z=a*smoothstep(1.3,3.6,-m.z);gl_Position=a<.01?vec4(2.,2.,2.,1.):projectionMatrix*m;}`,
      fragmentShader: `uniform sampler2D nz;uniform float t,gain;varying vec2 q;varying vec4 v;varying vec3 c1,c2;varying float sd;
void main(){float k=clamp(v.y,0.,1.),r=length(q);vec3 c;float d;
if(v.x<.5){float n=texture2D(nz,q*.21+vec2(sd*3.1+k*.35,sd-t*.5)).r;d=smoothstep(1.,.15,r+(n-.5)*1.7);d*=smoothstep(1.,.86,r)*smoothstep(0.,.1,k)*pow(1.-k,1.25);c=mix(c1,c2,smoothstep(.25,.8,k+(1.-d)*.25));c+=vec3(.75)*smoothstep(.45,1.,d*(1.-k));d*=.62;}
else if(v.x<1.5){float n=texture2D(nz,vec2(q.x*.2+sd,k*.55-t*1.7)).r,n2=texture2D(nz,vec2(q.x*.35-sd,k*1.1-t*2.6)).g,w=(.3+.7*smoothstep(0.,.22,k))*pow(max(0.,1.-k),.55);float e=abs(q.x+(n-.5)*k*1.1)/max(w,.02);d=smoothstep(1.,.05,e+(n2-.5)*(.4+k*2.2));float core=smoothstep(.55,0.,e)*pow(1.-k,2.6);c=mix(c1,c2,smoothstep(.3,.95,k+e*.25));c+=vec3(1.1,1.15,1.3)*core*(.8+.35*sin(k*34.-t*50.));d*=(1.-k*.75)*1.15*smoothstep(1.,.8,abs(q.x));}
else{float s=pow(max(0.,1.-r),2.2);float rays=pow(max(0.,1.-abs(q.y)*5.),2.)*max(0.,1.-abs(q.x));d=s*1.1+rays*.35;c=mix(c1,vec3(1.3),smoothstep(.45,.0,r));d*=.85;}
float A=clamp(d*v.z*v.w,0.,4.);gl_FragColor=vec4(c*A*gain,min(.8,A*(v.x>1.5?.2:.62)));}` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; this.n = 0;
  }
  /** queue one pipe for this frame; dir is a unit vector */
  add(p, dir, len, size, bend, seed, a, c1, c2) { const i = this.n; if (i >= MAX || a < .01) return; this.n++; const A = this.A; A.iPos.setXYZW(i, p.x, p.y, p.z, a); A.iDir.setXYZW(i, dir.x * size, dir.y * size, dir.z * size, len / size); A.iBend.setXYZW(i, bend.x, bend.y, bend.z, seed); A.iC1.setXYZ(i, c1.r, c1.g, c1.b); A.iC2.setXYZ(i, c2.r, c2.g, c2.b); }
  flush(t, gain) { this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; if (this.n) for (const k in this.A) this.A[k].needsUpdate = true; this.n = 0; this.mat.uniforms.t.value = t % 100; this.mat.uniforms.gain.value = gain; }
}
export const flameFor = (id, hex) => { const f = FLAME[id] ?? FLAME.chromejaw, d = f.dir ?? (() => back); return { ...f, ...fireOf(hex), dirOf: x => new THREE.Vector3(...d(x)).normalize() }; };
