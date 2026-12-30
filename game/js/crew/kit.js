// What the crew pieces (water, fires, grabber, aiming cue) share: the light of the track, the height of the road, and one pool of puffs, drops, bubbles and confetti.
// Make one kit per race and hand it to each piece:
//   const kit = new CrewKit(scene, world, { quality, night });   water = new Water(kit); fires = new Fires(kit); grab = new Grabber(kit, car); cue = new AimCue(kit)
//   every frame: update the pieces, then kit.update(dt)          at the end: dispose the pieces, then kit.dispose()
// Nothing here reads a camera: every shader turns to face whichever camera is drawing, so split screen works without extra calls.
import * as THREE from 'three';
import { fogUniforms } from '../lib/atmosphere.js'; import { dataTex } from '../lib/tex.js'; import { tileFbm } from '../lib/noise.js';
const V = () => new THREE.Vector3();
let noiseT;
/** two layers of tiling noise (r coarse, g fine), shared by every crew shader and kept between races */
export const noiseTex = () => noiseT ??= dataTex(128, 128, (u, v) => [tileFbm(u, v, 5, 4, 3), tileFbm(u, v, 9, 3, 8), 0], {});
/** premultiplied blending: a shader decides for each pixel whether it covers (smoke, confetti) or adds light (fire, glints) */
export const PREMUL = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
/** GLSL: haze over a color that has not been multiplied by its alpha yet */
export const HAZE = '\n#include <fog_pars_fragment>\nvec3 haze(vec3 c){\n#ifdef USE_FOG\nreturn applyAerial(c);\n#else\nreturn c;\n#endif\n}\n';

/** height of the road under a world position. Follows the nearest road point from where it last looked, so it costs almost nothing; past the edge it stays level with the shoulder */
export function roadHeight(track) {
  let i = -1; const n = track.n, P = track.P, R = track.R, D = (k, x, z) => (P[k].x - x) ** 2 + (P[k].z - z) ** 2;
  return (x, z) => {
    if (i < 0 || D(i, x, z) > 90000) i = track.nearest(x, z, 400)?.i ?? 0;
    let d = D(i, x, z); for (let g = 0; g < 200; g++) { const a = (i + 1) % n, b = (i + n - 1) % n, p = D(a, x, z), q = D(b, x, z); if (p < d) { i = a; d = p; } else if (q < d) { i = b; d = q; } else break; }
    const r = R[i], p = P[i], t = track.T[i], h = Math.hypot(r.x, r.z) || 1, side = Math.max(-track.width / 2 - 1, Math.min(track.width / 2 + 1, ((x - p.x) * r.x + (z - p.z) * r.z) / (h * h))), along = (x - p.x) * t.x + (z - p.z) * t.z;
    return p.y + r.y * side + t.y * along + .03;
  };
}

/* kinds of sprite */
export const DROP = 0, PUFF = 1, CONFETTI = 2, STAR = 3, BUBBLE = 4;
const FLOATS = [['iP', 4], ['iV', 4], ['iA', 4], ['iC', 4], ['iK', 4]];
/** Sprites that move by themselves on the graphics chip: written once when they appear, never touched again. One draw call for everything in the air. */
class Sprites {
  constructor(n, U) {
    this.n = n; this.k = 0; this.from = this.count = 0; this.until = 0; const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.instanceCount = n;
    this.A = FLOATS.map(([k, s]) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }); this.A[0].array.fill(-99);
    this.mat = new THREE.ShaderMaterial({ ...PREMUL, fog: true, uniforms: { ...fogUniforms(), ...U, nz: { value: noiseTex() } },
      vertexShader: `attribute vec4 iP,iV,iA,iC,iK;varying vec2 q;varying vec4 c;varying vec3 vk,vFogView;uniform float t;uniform vec3 uFlow;
void main(){float a=t-iP.w,f=a/iV.w;q=position.xy;vk=vec3(iK.xy,f);c=iC;if(a<0.||f>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
float k=max(iA.w,.001),e=(1.-exp(-k*a))/k;vec3 w=iP.xyz+iV.xyz*e;w.y-=.5*iA.z*a*a/(1.+k*a*.5);if(iK.x>1.5)w+=vec3(sin(a*3.+iK.y*40.),0.,cos(a*2.6+iK.y*30.))*iK.z;
vec4 m=viewMatrix*vec4(w,1.);float s=(iA.x+iA.y*a);vec2 p=q;
if(iK.x<.5){vec3 v=(viewMatrix*vec4(iV.xyz*exp(-k*a)-vec3(0.,iA.z*a,0.)-uFlow,0.)).xyz;float L=length(v.xy);vec2 d=L>.01?v.xy/L:vec2(0.,1.);p=(d*q.y*(1.+min(3.5,L*.11))+vec2(-d.y,d.x)*q.x);}
else if(iK.x<1.5){float r=iK.y*6.28+a*(iK.y-.5)*1.6;p=mat2(cos(r),-sin(r),sin(r),cos(r))*q;}
else if(iK.x<2.5){float r=iK.y*6.28+a*(3.+iK.y*5.);p=q*vec2(1.,.25+.75*abs(cos(a*(7.+iK.y*6.)+iK.y*9.)));p=mat2(cos(r),-sin(r),sin(r),cos(r))*p;c.rgb*=.72+.5*abs(sin(a*(7.+iK.y*6.)+iK.y*9.));}
m.xy+=p*s;vFogView=m.xyz;gl_Position=projectionMatrix*m;if(iK.x>.5&&iK.x<1.5){vec4 z=projectionMatrix*vec4(m.xyz*(1.-min(.5,s*.6/max(.1,length(m.xyz)))),1.);gl_Position.z=z.z/z.w*gl_Position.w;c.a*=smoothstep(s*.6,s*2.2+1.,-m.z);}
}`,
      fragmentShader: `uniform sampler2D nz;uniform vec3 uSun,uAmb;varying vec2 q;varying vec4 c;varying vec3 vk;${HAZE}
void main(){float r=length(q),f=vk.z,a;vec3 k=c.rgb;
if(vk.x<.5){if(r>1.)discard;float in_=smoothstep(1.,.75,r);vec3 L=uAmb*1.2+uSun*.8;k=k*L*(.55+.65*smoothstep(-.6,.9,q.y))+(L*.5+.25)*smoothstep(.45,.1,length(q-vec2(-.25,.4)));a=in_*c.a*(1.-f*f);}
else if(vk.x<1.5){float n=texture2D(nz,q*.17+vk.y*vec2(7.,3.)).r;float d=smoothstep(1.,.25,r+(n-.5)*1.1);a=d*c.a*smoothstep(0.,.08,f)*pow(1.-f,1.3);k*=uAmb*1.35+uSun*(.42+.5*smoothstep(-.8,.8,q.y+(n-.5)*1.4));}
else if(vk.x<2.5){a=c.a*smoothstep(1.,.85,f);k=k*k*max(vec3(.7),min(uAmb+uSun*.6,vec3(1.1))*.8+.2);}
else if(vk.x<3.5){float s=pow(max(0.,1.-r),2.5)+.7*max(0.,1.-abs(q.x*q.y)*38.)*max(0.,1.-r);float w=s*c.a*(1.-f)*(.55+.45*sin(f*31.+vk.y*50.));gl_FragColor=vec4(k*w,0.);return;}
else{float e=smoothstep(1.,.93,r);if(r>1.)discard;float rim=smoothstep(.62,.95,r);vec3 L=uAmb+uSun*.5+.2;a=c.a*e*(.16+.75*rim)*smoothstep(1.,.9,f);k=k*L*(.8+.5*rim);float h=smoothstep(.24,.12,length(q-vec2(-.36,.42)));a=max(a,h*c.a);k=mix(k,L*1.7,h);}
gl_FragColor=vec4(haze(k)*a,a);}` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.name = 'crewSprites'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 11; this.mesh.visible = false;
  }
  /** kind, place, velocity, life in seconds, size and growth (m, m/s), gravity, drag, color, alpha, sway (m, bubbles and confetti) */
  add(t, kind, x, y, z, vx, vy, vz, life, size, grow, gravity, drag, r, g, b, alpha, sway = 0) {
    const i = this.k; this.k = (i + 1) % this.n; const [P, VV, A, C, K] = this.A; P.setXYZW(i, x, y, z, t); VV.setXYZW(i, vx, vy, vz, life); A.setXYZW(i, size, grow, gravity, drag); C.setXYZW(i, r, g, b, alpha); K.setXYZW(i, kind, Math.random(), sway, 0);
    if (!this.count++) this.from = i; if (t + life > this.until) this.until = t + life;
  }
  flush(t) {
    this.mesh.visible = t < this.until; if (!this.count) return; const all = this.count >= this.n, a = this.from, e = Math.min(this.n, a + this.count), rest = all ? 0 : a + this.count - e; // send only what is new
    for (const q of this.A) { if (all) freshen(q, 0, q.array.length); else { freshen(q, a * q.itemSize, (e - a) * q.itemSize); if (rest > 0) freshen(q, 0, rest * q.itemSize); } } this.count = 0;
  }
  dispose() { this.mesh.removeFromParent(); this.geo.dispose(); this.mat.dispose(); }
}
/** note a changed stretch of an attribute. The renderer clears the list when it has sent it, so several updates before one draw lose nothing; a long wait sends the lot */
export function freshen(a, from, n) { if (a.updateRanges.length > 24) { a.clearUpdateRanges(); from = 0; n = a.array.length; } a.addUpdateRange(from, n); a.needsUpdate = true; }
export class CrewKit {
  /** world: from buildWorld (its info supplies the sun, its track the road). quality 'low'|'medium'|'high'. night: the track is dark */
  constructor(scene, world, { quality = 'high', night = world?.level?.night ?? false } = {}) {
    this.scene = scene; this.world = world; this.low = quality === 'low'; this.night = !!night; this.t = 0; const I = world?.info ?? {}, sun = new THREE.Color(I.sunColor ?? 0xfff0dd).multiplyScalar(Math.min(6, I.sunIntensity ?? 4) / Math.PI), H = I.hemi ?? [0x9fb6e0, 0x8a7a68, 1], amb = new THREE.Color(H[0]).multiplyScalar(.7).add(new THREE.Color(H[1]).multiplyScalar(.3)).multiplyScalar(H[2] / Math.PI);
    amb.r += .05; amb.g += .07; amb.b += .11; if (this.night) { sun.multiplyScalar(.55); const k = .3 / Math.max(.3, amb.r, amb.g, amb.b); amb.multiplyScalar(k); amb.r = Math.max(amb.r, .12); amb.g = Math.max(amb.g, .16); amb.b = Math.max(amb.b, .24); }
    /** uniforms every crew shader shares by reference */
    this.U = { t: { value: 0 }, uSun: { value: sun }, uAmb: { value: amb }, uSunDir: { value: (I.sunDir ?? new THREE.Vector3(.4, 1, .3)).clone().normalize() }, uDay: { value: this.night ? 0 : 1 }, uFlow: { value: V() } };
    this.ground = world?.track ? roadHeight(world.track) : () => 0; this.sprites = new Sprites(this.low ? 260 : 900, this.U); scene.add(this.sprites.mesh);
  }
  /** one sprite; see Sprites.add. Low quality keeps the size and halves the number: ask kit.some(n) how many to make */
  puff(...a) { this.sprites.add(this.t, ...a); }
  some(n) { return this.low ? Math.ceil(n * .45) : n; }
  /** flow: how fast the camera travels (m/s, a Vector3). Drops are drawn as streaks relative to it, so they look right from a moving car */
  update(dt, flow) { if (flow) this.U.uFlow.value.copy(flow); this.U.t.value = this.t; this.sprites.flush(this.t); this.t += dt; if (this.t > 4000 && !this.sprites.mesh.visible) this.t = this.sprites.until = 0; }
  dispose() { this.sprites.dispose(); }
}
