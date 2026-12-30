// The aiming cue: a fat wobbly ring that hops onto the nearest target and squeezes it. No words, no numbers: open and drifting = still looking, tight and bouncing = got it.
//   const cue = new AimCue(kit, { seats: 1 });
//   every frame:  cue.point(seat, worldPos, { size: 1.6, locked: true, color })      worldPos null hides it. A new place while locked makes it jump there with a spring
//                 cue.update(dt)
//   pick(list, from, dir, { reach, spread, last }) -> index of the target closest to where the seat is pointing; `last` gets a little credit so it doesn't flicker between two
// One draw call for all seats. The ring turns to face whichever camera draws it and never gets too small to see, so both halves of a split screen show it properly.
// To show a seat's ring in one half only, give that half's camera a layer and pass { layer } here (one AimCue for each half).
import * as THREE from 'three';
import { PREMUL } from './kit.js';
const V = () => new THREE.Vector3(), COLOR = [[1, .55, .0], [.02, .55, 1]];
export function pick(list, from, dir, { reach = 60, spread = .9, last = -1 } = {}) { let best = -1, bs = 1e9; for (let i = 0; i < list.length; i++) { const p = list[i]; if (!p) continue; const x = p.x - from.x, y = p.y - from.y, z = p.z - from.z, D = Math.hypot(x, y, z); if (D > reach || D < .01) continue; const a = Math.acos(Math.min(1, Math.max(-1, (x * dir.x + y * dir.y + z * dir.z) / D))); if (a > spread) continue; const s = a * 1.6 + D / reach - (i === last ? .25 : 0); if (s < bs) { bs = s; best = i; } } return best; }
export class AimCue {
  constructor(kit, { seats = 1, layer = 0 } = {}) {
    this.kit = kit; const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.instanceCount = seats; const at = n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(seats * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }; this.iP = at('iP'); this.iS = at('iS'); this.iC = at('iC');
    this.S = Array.from({ length: seats }, (_, i) => ({ want: null, at: V(), goal: V(), size: 1.6, r: 3, rv: 0, lock: 0, locked: false, show: 0, pop: 0, spin: 0, c: COLOR[i % 2] }));
    this.mat = new THREE.ShaderMaterial({ ...PREMUL, depthTest: false, uniforms: { t: kit.U.t }, vertexShader: `attribute vec4 iP,iS,iC;varying vec2 q;varying vec4 s,c;varying float th;void main(){q=position.xy*1.5;s=iS;c=iC;vec4 m=viewMatrix*vec4(iP.xyz,1.);float R=max(iP.w,-m.z*.045);th=clamp(1.9/R,.45,1.);m.xy+=q*R;m.xyz*=.985;gl_Position=iS.y<.01?vec4(2.,2.,2.,1.):projectionMatrix*m;}`,
      // s = locked 0..1, shown 0..1, spin, pop
      fragmentShader: `uniform float t;varying vec2 q;varying vec4 s,c;varying float th;/* a big ring has a thinner band, so that what is inside stays in view */
void main(){float r=length(q),A=atan(q.y,q.x),w=1.+(.035+.03*s.w)*sin(A*3.+t*7.)+.02*sin(A*5.-t*9.);float px=fwidth(r)*1.2,B=A+s.z;float d=abs(r-w),dash=mix(smoothstep(.10,.2,abs(fract(B/6.28318*6.)-.5)*1.),1.,s.x);
float ring=smoothstep(.115*th+px,.115*th-px,d)*dash,edge=smoothstep(.175*th+px,.175*th-px,d)*mix(smoothstep(.02,.12,abs(fract(B/6.28318*6.)-.5)),1.,s.x);
float K=mod(A+s.z*.5+.7854,1.5708)-.7854;vec2 p=vec2(cos(K),sin(K))*r;float in_=.74-.10*sin(t*8.)*s.x+(1.-s.x)*.32;vec2 e=p-vec2(in_,0.);float tri=max(-e.x*1.,abs(e.y)*1.0+(e.x-.30)*.62);float a1=smoothstep(px,-px,tri-.0)*step(-.01,e.x),a2=smoothstep(px,-px,tri-.055)*step(-.075,e.x);if(s.x<.02&&false)a1=0.;
vec3 ink=vec3(.03,.03,.06),col=mix(c.rgb,vec3(1.),.2*s.w);float a=max(edge,a2),f=max(ring,a1);vec3 k=mix(ink,mix(col,vec3(1.,1.,1.),a1*.75)*1.15,f);float disc=smoothstep(1.,.2,r)*.10*s.x;a*=s.y;gl_FragColor=vec4(k*a+col*disc*s.y,a);if(a+disc<.004)discard;}` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.name = 'aimCue'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; this.mesh.visible = false; if (layer) this.mesh.layers.set(layer); kit.scene.add(this.mesh);
  }
  point(seat, at, { size = 1.6, locked = false, color = null } = {}) { const s = this.S[seat]; if (!at) { s.want = null; return; } if (locked && (!s.locked || s.goal.distanceToSquared(at) > 36)) { s.pop = 1; s.rv = -14; } if (!s.want) s.at.copy(at); s.want = s.goal; s.goal.copy(at); s.size = size; s.locked = locked; if (color) s.c = color; }
  update(dt) {
    let any = false; dt = Math.min(dt, .05); for (let i = 0; i < this.S.length; i++) { const s = this.S[i];
      s.show += ((s.want ? 1 : 0) - s.show) * (1 - Math.exp(-dt * 14)); if (s.show > .01) any = true; s.lock += ((s.locked ? 1 : 0) - s.lock) * (1 - Math.exp(-dt * 12)); s.pop *= Math.exp(-dt * 5); s.spin += dt * (1.6 - s.lock * .9); if (s.want) { const D = s.at.distanceTo(s.goal); s.at.lerp(s.goal, D < .8 ? 1 : 1 - Math.exp(-dt * 18)); }
      const R = s.size * (s.locked ? 1 : 1.35); s.rv += ((R - s.r) * 260 - s.rv * 15) * dt; s.r = Math.max(.2, s.r + s.rv * dt); this.iP.setXYZW(i, s.at.x, s.at.y, s.at.z, s.r); this.iS.setXYZW(i, s.lock, s.show, s.spin, s.pop); this.iC.setXYZW(i, s.c[0], s.c[1], s.c[2], 1);
    } this.mesh.visible = any; if (any) this.iP.needsUpdate = this.iS.needsUpdate = this.iC.needsUpdate = true;
  }
  dispose() { this.mesh.removeFromParent(); this.geo.dispose(); this.mat.dispose(); }
}
