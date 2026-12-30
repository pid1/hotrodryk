// Animated extras: halos, lamp beams, searchlights, holograms, the elevated train, river water.
import * as THREE from 'three'; import { mergeGeometries } from '../../../vendor/jsm/utils/BufferGeometryUtils.js';
import { fogUniforms } from '../../lib/atmosphere.js'; import { rng, tileFbm, clamp, smoothstep, damp } from '../../lib/noise.js'; import { normalTex } from '../../lib/tex.js'; import { wet } from './reflect.js'; import { square } from './signs.js';
const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const attr = (g, n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), s));
/** camera-facing soft glows, one draw. list rows [x,y,z,size,r,g,b,blink] */
export function halos(list, time, core = false) {
  const n = list.length, P = new Float32Array(n * 12), Q = new Float32Array(n * 12), C = new Float32Array(n * 16), I = []; list.forEach((h, i) => { for (let k = 0; k < 4; k++) { P.set(h.slice(0, 3), (i * 4 + k) * 3); Q.set([k === 1 || k === 2 ? 1 : -1, k > 1 ? 1 : -1, h[3]], (i * 4 + k) * 3); C.set(h.slice(4, 8), (i * 4 + k) * 4); } I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
  const g = new THREE.BufferGeometry(); attr(g, 'position', P, 3); attr(g, 'q', Q, 3); attr(g, 'c', C, 4); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...ADD, uniforms: { uTime: time }, vertexShader: `attribute vec3 q; attribute vec4 c; varying vec2 u; varying vec3 vC; uniform float uTime; void main(){ u=q.xy; vec4 m=modelViewMatrix*vec4(position,1.); float d=-m.z; float s=q.z*(1.+.0012*d); float bl=c.w>0.?smoothstep(.55,.75,fract(uTime*.7*c.w+position.x*.13))*smoothstep(1.,.85,fract(uTime*.7*c.w+position.x*.13)):1.; m.xy+=q.xy*s*.5; m.z+=min(${core ? ".35" : "1.2"},d*.1); vC=c.rgb*bl*exp(-d*.0011)*${core ? '1.' : 'smoothstep(4.,34.,d)'}; gl_Position=projectionMatrix*m; }`, fragmentShader: `varying vec2 u; varying vec3 vC; void main(){ float d=length(u); float g=${core ? 'smoothstep(.8,.62,length(u*vec2(1.12,1.)))*(.62+.6*(1.-d))*(.86+.14*cos(u.y*22.))' : 'pow(max(0.,1.-d),2.2)*.6+exp(-d*d*30.)*.5'}; gl_FragColor=vec4(vC*g,1.); }` })); m.frustumCulled = false; m.renderOrder = 7; m.name = 'halos'; return m;
}
/** volumetric cones under lamps + slow searchlights. cones [x,y,z,r,h,color] (apex at y, opening downward) */
export function beams(cones, search, time) {
  const P = [], A = [], C = [], S = [], I = []; const cone = (x, y, z, r0, r1, h, col, sw) => { const o = P.length / 3, n = 10; for (let k = 0; k <= n; k++) { const a = k / n * Math.PI * 2; for (const t of [0, 1]) { const r = t ? r1 : r0; P.push(Math.cos(a) * r, h * t, Math.sin(a) * r); A.push(x, y, z); C.push(...col, t); S.push(sw[0], sw[1], Math.atan2(r1 - r0, Math.abs(h))); } } for (let k = 0; k < n; k++) { const q = o + k * 2; I.push(q, q + 1, q + 3, q, q + 3, q + 2); } };
  for (const c of cones) cone(c[0], c[1], c[2], .25, c[3], -c[4], c[5], [0, 0]); for (const c of search) cone(c[0], c[1], c[2], 1.2, c[3], c[4], c[5], [c[6], c[7]]);
  const g = new THREE.BufferGeometry(); attr(g, 'position', P, 3); attr(g, 'o', A, 3); attr(g, 'c', C, 4); attr(g, 'sw', S, 3); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...ADD, side: THREE.DoubleSide, uniforms: { uTime: time }, vertexShader: `attribute vec3 o,sw; attribute vec4 c; varying vec4 vC; varying vec3 vN,vV; varying float vD; uniform float uTime; void main(){ vec3 p=position; vec3 n=normalize(vec3(p.x,0.,p.z)); if(sw.x>0.){ float a=sin(uTime*.23+sw.y)*.55, b=cos(uTime*.17+sw.y*2.)*.5; mat3 X=mat3(1.,0.,0.,0.,cos(a),sin(a),0.,-sin(a),cos(a)),Z=mat3(cos(b),sin(b),0.,-sin(b),cos(b),0.,0.,0.,1.); p=X*Z*p; n=X*Z*n; } vec3 w=o+p; vC=c; vN=n; vV=cameraPosition-w; vD=length(vV); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`, fragmentShader: `uniform float uTime; varying vec4 vC; varying vec3 vN,vV; varying float vD; void main(){ vec3 V=normalize(vV); float e=abs(dot(normalize(vN),normalize(vec3(V.x,0.,V.z)+1e-4)))*sqrt(max(0.,1.-V.y*V.y)); float f=pow(e,1.7)*pow(clamp(1.-vC.a,0.,1.),1.35)*smoothstep(4.,22.,vD)*exp(-vD*.0016)*(.8+.2*sin(vC.a*9.-uTime*.7+vV.x*.2)); gl_FragColor=vec4(vC.rgb*f,1.); }` })); m.frustumCulled = false; m.renderOrder = 6; m.name = 'beams'; return m;
}
/** slowly turning projected icons. list [x,y,z,size,iconIndex,phase] */
export function holograms(list, atlas, time) {
  const P = [], U = [], O = [], I = []; for (const [x, y, z, s, ic, ph] of list) { const uv = square(ic), o = P.length / 3; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(i * s / 2, j * s / 2, ph); U.push(i < 0 ? uv[0] : uv[2], j < 0 ? uv[1] : uv[3]); O.push(x, y, z); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const g = new THREE.BufferGeometry(); attr(g, 'position', P, 3); attr(g, 'uv', U, 2); attr(g, 'o', O, 3); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...ADD, side: THREE.DoubleSide, uniforms: { uTime: time, tA: { value: atlas } }, vertexShader: `attribute vec3 o; varying vec2 vU; varying float vY,vF; uniform float uTime; void main(){ float a=sin(uTime*.6+position.z)*.9; float ya=atan(cameraPosition.x-o.x,cameraPosition.z-o.z)+a; vec3 p=vec3(position.x*cos(ya),position.y+sin(uTime*1.1+position.z)*.5,-position.x*sin(ya)); vU=uv; vY=position.y; vec3 w=o+p; vF=exp(-distance(cameraPosition,w)*.0012); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`, fragmentShader: `varying vec2 vU; varying float vY,vF; uniform sampler2D tA; uniform float uTime; void main(){ vec4 t=texture2D(tA,vU); vec4 r=texture2D(tA,vU+vec2(.0012,0.)); float s=.72+.28*sin(vY*9.-uTime*7.); gl_FragColor=vec4((t.rgb*1.2+r.rgb*.5)*s*vF*(1.1+.12*sin(uTime*23.)),1.); }` })); m.frustumCulled = false; m.renderOrder = 6; return m;
}
export const paint = (g, col, em) => { const n = g.attributes.position.count, c = new Float32Array(n * 3), e = new Float32Array(n); for (let i = 0; i < n; i++) { c.set(col, i * 3); e[i] = em; } attr(g, 'color', c, 3); attr(g, 'aE', e, 1); return g; };
/** self-lit vertex-coloured material (no lights, so the mirror scene can share it): street glow from below, night sky from above, gilded rim */
export const glowMat = () => new THREE.ShaderMaterial({ fog: true, uniforms: { ...fogUniforms() }, vertexShader: `attribute vec3 color; attribute float aE; varying vec3 vC,vN,vW; varying float vE;
#include <fog_pars_vertex>
void main(){ vC=color; vE=aE; vec4 p=vec4(position,1.); vec3 n=normal;
#ifdef USE_INSTANCING
 p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
#endif
 p=modelMatrix*p; vW=p.xyz; vN=mat3(modelMatrix)*n; vec4 mvPosition=viewMatrix*p; gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`, fragmentShader: `varying vec3 vC,vN,vW; varying float vE;
#include <common>
#include <fog_pars_fragment>
void main(){ vec3 n=normalize(vN),v=normalize(cameraPosition-vW); float nv=abs(dot(n,v)); vec3 c=vC*(mix(vec3(.2,.09,.3),vec3(.03,.05,.13),n.y*.5+.5)+pow(1.-nv,3.)*vec3(.16,.17,.32)); c+=vC*vE*(.35+.4*nv)+vec3(1.,.7,.36)*vE*pow(nv,4.)*.06; gl_FragColor=vec4(c,1.);
#include <fog_fragment>
}` });
export class Monorail { // rides the beam at offset d, height h; races the player between s0 and s1
  constructor(track, { s0, s1, d, h, time }) {
    Object.assign(this, { track, s0, s1, d, h }); const L = 13.6, sec = (r, k) => { const o = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = .62; o.push([Math.sign(c) * Math.abs(c) ** e * 1.55 * r, 1.75 + Math.sign(s) * Math.abs(s) ** e * 1.65 * r + (k ?? 0)]); } return o; };
    const loft = (zs, rs, ks) => { const P = [], U = [], I = []; zs.forEach((z, i) => sec(rs[i], ks?.[i]).forEach(([x, y], j) => { P.push(x, y, z); U.push(j / 20, z); })); for (let i = 0; i < zs.length - 1; i++) for (let j = 0; j < 20; j++) { const a = i * 21 + j, b = a + 21; I.push(a, a + 1, b + 1, a, b + 1, b); } const g = new THREE.BufferGeometry(); attr(g, 'position', P, 3); attr(g, 'uv', U, 2); g.setIndex(I); g.computeVertexNormals(); return g; };
    const mat = new THREE.ShaderMaterial({ fog: true, uniforms: { ...fogUniforms(), uTime: time }, vertexShader: `varying vec3 vP,vN,vW;
#include <fog_pars_vertex>
void main(){ vP=position; vec4 p=modelMatrix*instanceMatrix*vec4(position,1.); vW=p.xyz; vN=mat3(modelMatrix)*mat3(instanceMatrix)*normal; vec4 mvPosition=viewMatrix*p; gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`, fragmentShader: `varying vec3 vP,vN,vW; uniform float uTime;
#include <common>
#include <fog_pars_fragment>
void main(){ vec3 n=normalize(vN),v=normalize(cameraPosition-vW),r=reflect(-v,n); float nv=max(dot(n,v),0.), F=.06+.94*pow(1.-nv,4.); float side=max(abs(vP.x),0.); vec3 body=mix(vec3(.6,.64,.72),vec3(.02,.05,.2),smoothstep(1.2,1.1,vP.y)); vec3 c=body*mix(vec3(.34,.2,.2),vec3(.05,.07,.18),n.y*.5+.5); vec3 ev=mix(vec3(.6,.3,.2),vec3(.03,.05,.16),smoothstep(-.25,.35,r.y))*(.6+.8*smoothstep(.2,.3,fract(vP.z*.21+r.z*.6))); c+=ev*F*.9;
 float wy=smoothstep(1.75,1.8,vP.y)*smoothstep(2.75,2.7,vP.y)*smoothstep(.9,1.0,abs(vP.x)+max(0.,vP.z-6.)*.4), wz=step(.14,abs(fract(vP.z*.42)-.5)), w=wy*max(wz,step(6.4,vP.z)); c=mix(c,ev*F,wy); float id=floor(vP.z*.42+.5), hd=fract(sin(id*91.7+floor(vW.x*.0))*437.5), px=(fract(vP.z*.42+.5)-.5)/.42; float pe=smoothstep(.26,.2,length(vec2(px-(hd-.5)*.9,(vP.y-2.18))))+step(abs(px-(hd-.5)*.9),.3)*step(vP.y,2.02); vec3 rm=mix(vec3(1.,.66,.3)*(.75+.5*smoothstep(2.4,2.65,vP.y)),mix(vec3(.3,.07,.04),vec3(.05,.2,.16),step(.5,hd)),clamp(pe,0.,1.)*step(.25,hd)); c+=rm*w*1.05;
 float st=smoothstep(.06,.02,abs(vP.y-1.35)); c+=vec3(.03,.5,1.)*st*2.4*(.55+.45*sin(vP.z*1.2-uTime*14.)); st=smoothstep(.09,.04,abs(vP.y-.42)); c+=vec3(.5,.1,1.)*st*1.6; c+=vec3(.9,.95,1.)*2.6*smoothstep(.34,.2,length(vec2(abs(vP.x)-.75,vP.y-1.05)))*step(6.6,vP.z); gl_FragColor=vec4(c,1.);
#include <fog_fragment>
}` });
    this.mid = new THREE.InstancedMesh(loft([-6.6, -6.3, 6.3, 6.6], [.9, 1, 1, .9]), mat, 3); this.nose = new THREE.InstancedMesh(loft([-6.6, -6.3, 3, 5, 6.6, 7.8, 8.6, 8.9], [.9, 1, 1, .97, .86, .66, .4, .05], [0, 0, 0, -.03, -.16, -.4, -.65, -.8]), mat, 2); for (const m of [this.mid, this.nose]) m.frustumCulled = false; this.group = new THREE.Group(); this.group.add(this.mid, this.nose); this.len = L; this.o = new THREE.Object3D(); this.q = null; this.F = undefined;
  }
  update(dt, t, p) {
    const span = this.s1 - this.s0; let c; if (p && p.s !== undefined) { const s = this.track.wrap(p.s), x = clamp((s - this.s0) / span, 0, 1); c = s < this.s0 - 10 || s > this.s1 + 160 ? this.s0 : s + 22 + 34 * Math.sin(x * 5.2 - .6) + 60 * x * x; } else c = this.s0 + (t * 50 % span); c = clamp(c, this.s0 + 38, this.s1 - 38); this.q = this.q === null || Math.abs(c - this.q) > 300 ? c : damp(this.q, c, 3, dt);
    const o = this.o; for (let i = 0; i < 5; i++) { const s = this.q + (2 - i) * (this.len + .3); this.F = this.track.frame(s, this.F); o.position.copy(this.F.pos).addScaledVector(this.F.right, this.d); o.position.y += this.h; o.rotation.set(0, Math.atan2(this.F.tan.x, this.F.tan.z) + (i === 4 ? Math.PI : 0), 0); o.updateMatrix(); (i === 0 || i === 4 ? this.nose : this.mid).setMatrixAt(i === 0 ? 0 : i === 4 ? 1 : i - 1, o.matrix); } this.mid.instanceMatrix.needsUpdate = this.nose.instanceMatrix.needsUpdate = true;
  }
}
export function water(mirror, strip, common, w, d, x, z, y) {
  const n = normalTex(256, (u, v) => tileFbm(u, v, 5, 5, 2), 5), g = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z), m = new THREE.MeshStandardMaterial({ color: 0x02040c, roughness: .08, metalness: 0, normalMap: n, normalScale: new THREE.Vector2(.5, .5) }); m.customProgramCacheKey = () => 'neon-water' + mirror.on; m.userData.n = n;
  m.onBeforeCompile = s => { wet(s, { ...common, mirror, strip, kind: 'water' }); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `{ vec2 q=vWp.xz; float ds=length(cameraPosition-vWp); vec3 a=texture2D(normalMap,q*.019+vec2(uTime*.012,uTime*.007)).xyz*2.-1., b=texture2D(normalMap,q*.061-vec2(uTime*.017,-uTime*.01)).xyz*2.-1.; vec2 k=(a.xy*.6+b.xy*.5*smoothstep(400.,30.,ds))*.15; normal=normalize((viewMatrix*vec4(k.x,1.,k.y,0.)).xyz); }`); };
  const o = new THREE.Mesh(g, m); o.name = 'water'; o.receiveShadow = false; return o;
}
