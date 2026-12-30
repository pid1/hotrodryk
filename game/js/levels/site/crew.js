// The crew: everyone on site in two draw calls (near and far), posed on the graphics chip. Colours and jobs come from small per-person numbers.
import * as THREE from 'three'; import { Kit, hex } from './kit.js'; import { piece, SKIN, HAIR, HAT, VEST, JEAN } from './person.js';
export const JOB = { wave: 0, cheer: 1, dig: 2, weld: 3, sit: 4, guide: 5, scratch: 6, stand: 7, walk: 8 };
const SHIRT = [0xe8edf0, 0x2f6fb5, 0xd6402c, 0xf2b632, 0x394b5c], tag = i => [(i * 25 + 13) / 255, 0, 0];
function figure(q) { const k = new Kit(q), o = { skin: tag(0), hair: tag(1), hat: tag(2), vest: tag(3), shirt: tag(4), jean: tag(5), long: false, beard: false }, bone = []; for (let i = 0; i < 5; i++) { const a = k.b.p.length / 3; piece(k, i, o); for (let j = a; j < k.b.p.length / 3; j++) bone.push(i); }
  const g = k.geo(), c = g.attributes.aC.array, n = bone.length, id = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const r = c[i * 4], pal = c[i * 4 + 1] === 0 && c[i * 4 + 2] === 0 && r < 142 && Math.min((r - 13 + 25) % 25, 25 - (r - 13 + 25) % 25) <= 1 ? Math.round((r - 13) / 25) : 9; id.set([bone[i], pal, 0, 0], i * 4); } g.setAttribute('aB', new THREE.BufferAttribute(id, 4)); return g; }
export class Crew {
  constructor(track, quality) { this.t = track; this.q = quality; this.p = []; this.n = 0; this.last = undefined; }
  /** x,y,z in the world; yaw = which way they face; s = metres along the lap */
  add(x, y, z, yaw, job, s) { const i = this.n++, h = a => { const v = Math.sin(i * 12.9898 + a * 78.233) * 43758.5453; return v - Math.floor(v); }; this.p.push({ s: this.t.wrap(s), a: [x, y, z, yaw], c: [h(1) * 7 | 0, h(2) * 7 | 0, h(3) * 6 | 0, h(4) * 4 | 0], d: [h(5) * 5 | 0, h(6) * 5 | 0, job, h(7)] }); }
  build(root, time) {
    const low = this.q === 'low', N = this.p.length, pal = a => a.map(h => new THREE.Vector3(...hex(h)));
    const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); m.onBeforeCompile = s => { Object.assign(s.uniforms, { uTime: time, pS: { value: pal(SKIN) }, pH: { value: pal(HAIR) }, pT: { value: pal(HAT) }, pV: { value: pal(VEST) }, pR: { value: pal(SHIRT) }, pJ: { value: pal(JEAN) } });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aC,aM,aB,iA,iC,iD; uniform float uTime; uniform vec3 pS[7],pH[7],pT[6],pV[4],pR[5],pJ[5]; varying vec3 wC,wM;
mat3 RX(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);} mat3 RZ(float a){float c=cos(a),s=sin(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);} mat3 RY(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}`)
        .replace('#include <beginnormal_vertex>', `float bn=floor(aB.x+.5),pi=floor(aB.y+.5),jb=floor(iD.z+.5),T=uTime*(1.+iD.w*.25)+iD.w*40.; vec3 pv=vec3(0.); mat3 Q=mat3(1.); float up=0.,lean=0.; float sd=bn==1.||bn==3.?1.:-1.; float arm=step(.5,bn)*step(bn,2.5),leg=step(2.5,bn); pv=arm>.5?vec3(.235*sd,1.42,0.):leg>.5?vec3(.105*sd,.86,0.):vec3(0.);
 if(jb==0.){ if(bn==2.)Q=RZ(-2.55+.35*sin(T*7.)); if(bn==1.)Q=RZ(.12); }
 else if(jb==1.){ up=abs(sin(T*4.6))*.16; if(arm>.5)Q=RZ(sd*(2.6+.25*sin(T*9.2))); }
 else if(jb==2.){ float w=sin(T*2.4); lean=.42+.22*w; if(arm>.5)Q=RX(-.75-.35*w)*RZ(-sd*.18); }
 else if(jb==3.){ lean=.5; if(arm>.5)Q=RX(-1.05+.05*sin(T*13.))*RZ(-sd*.25); }
 else if(jb==4.){ if(leg>.5)Q=RX(-1.45+.12*sin(T*2.+sd)); up=-.8; if(bn==2.)Q=RZ(-2.5+.4*sin(T*6.)); }
 else if(jb==5.){ if(arm>.5)Q=RZ(sd*(1.35+.75*sin(T*3.2+(sd>0.?0.:1.2)))); }
 else if(jb==6.){ if(bn==2.)Q=RZ(-.55)*RX(-2.55+.12*sin(T*9.)); if(bn==1.)Q=RZ(.75)*RX(.3); }
 else if(jb==8.){ float w=sin(T*5.)*.55; if(arm>.5)Q=RX(-w*sd*.8); if(leg>.5)Q=RX(w*sd); up=abs(cos(T*5.))*.03; }
 else { if(arm>.5)Q=RX(-.12+.06*sin(T*1.5))*RZ(sd*.08); }
 mat3 Le=RX(lean*(1.-leg)); mat3 Y=RY(iA.w); vec3 objectNormal=Y*(Le*(Q*normal));`)
        .replace('#include <begin_vertex>', `float sc=.93+.13*fract(iD.w*7.3); vec3 tp=Q*(position-pv)+pv; tp=Le*(tp-vec3(0.,.9,0.))+vec3(0.,.9,0.); vec3 transformed=Y*(tp*sc+vec3(0.,up,0.))+iA.xyz; wC=pi==0.?pS[int(iC.x)]:pi==1.?pH[int(iC.y)]:pi==2.?pT[int(iC.z)]:pi==3.?pV[int(iC.w)]:pi==4.?pR[int(iD.y)]:pi==5.?pJ[int(iD.x)]:aC.rgb; wM=vec3(aM.y,aM.w,aC.a);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wC,wM;').replace('#include <map_fragment>', 'diffuseColor.rgb=wC;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=wM.x;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=wC*wM.y;'); }; m.customProgramCacheKey = () => 'site-crew';
    const mk = g => { const G = new THREE.InstancedBufferGeometry(); for (const n of ['position', 'normal', 'aC', 'aM', 'aB']) G.setAttribute(n, g.attributes[n]); G.setIndex(g.index); for (const n of ['iA', 'iC', 'iD']) G.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage)); G.instanceCount = 0; const M = new THREE.Mesh(G, m); M.frustumCulled = false; M.receiveShadow = !low; M.name = 'crew'; root.add(M); return M; };
    this.lo = mk(figure(0)); this.hi = low ? null : mk(figure(1)); this.set(null); }
  fill(M, list) { const g = M.geometry; list.forEach((p, i) => { g.attributes.iA.array.set(p.a, i * 4); g.attributes.iC.array.set(p.c, i * 4); g.attributes.iD.array.set(p.d, i * 4); }); for (const n of ['iA', 'iC', 'iD']) { const a = g.attributes[n]; a.clearUpdateRanges(); a.addUpdateRange(0, list.length * 4); a.needsUpdate = true; } g.instanceCount = list.length; M.visible = list.length > 0; }
  /** pick who is worth drawing from here (null = everyone, for warming up) */
  set(s) { const L = this.last; if (s === null ? L === null : L != null && Math.abs(this.t.delta(L, s)) < 7) return; this.last = s; const T = this.t, near = [], far = [], R = this.q === 'low' ? 125 : this.q === 'medium' ? 130 : 420, NR = this.q === 'medium' ? 7 : 62; for (const p of this.p) { const d = s === null ? 0 : T.delta(s, p.s); if (d < -14 || d > R) continue; (this.hi && d < NR ? near : far).push(p); } this.fill(this.lo, far); if (this.hi) this.fill(this.hi, near); }
}
