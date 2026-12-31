// Tens of thousands of fans. Each instance is a card three to five seats wide that turns to face the camera; the shader picks a different person, outfit and
// skin tone for every seat and moves each one alone: sitting, clapping, jumping, doing the wave, holding up cards for a stadium-wide picture.
import * as THREE from 'three'; import { fogUniforms } from '../../lib/atmosphere.js'; import { rng } from '../../lib/noise.js'; import { enc, freeze, LDEC } from './kit.js'; import { FANS, POSES, FAN_W, FAN_H } from './atlas.js'; import { BLOCKS, LOW, UP, PERIM, spot, stretch, inTunnelGap, blockHue } from './bowl.js';
export const CARDS = { w: 300, h: 24 };
/** x of the picture for a block on the round end: the upper tier there is one big picture */
const SEATS = `const vec3 SK[7]=vec3[7](vec3(.86,.58,.44),vec3(.70,.42,.28),vec3(.52,.29,.17),vec3(.33,.17,.09),vec3(.93,.68,.54),vec3(.17,.085,.05),vec3(.62,.38,.22));
const vec3 TM[6]=vec3[6](vec3(.85,.07,.03),vec3(.95,.42,.02),vec3(.03,.17,.72),vec3(.22,.05,.60),vec3(.85,.05,.20),vec3(.01,.34,.32));
const vec3 MX[10]=vec3[10](vec3(.82,.80,.76),vec3(.60,.62,.66),vec3(.06,.07,.10),vec3(.10,.16,.34),vec3(.85,.62,.06),vec3(.78,.76,.74),vec3(.08,.38,.12),vec3(.30,.30,.33),vec3(.80,.24,.36),vec3(.12,.42,.62));
const vec3 XT[5]=vec3[5](vec3(1.,.72,.03),vec3(.95,.08,.05),vec3(.05,.45,1.),vec3(.95,.95,.92),vec3(.35,.95,.10));
float h1(float n){ return fract(sin(n*127.1+3.7)*43758.547); }`;
export class Crowd {
  constructor(S, low, mid) { this.S = S; this.low = low; this.mid = mid; this.ch = new Map(); this.R = rng(404); this.o = [0, 0, 0]; this.seats = []; this.n = 0; this.people = 0; this.near = []; }
  /** a card of `n` people: centre x,y,z, facing angle, along = metres round the bowl (-1 outside) */
  card(key, x, y, z, ang, n, along, hue, lift = 1, card = -1, row = 0) { const c = this.ch.get(key) ?? this.ch.set(key, { P: [], Q: [], T: [] }).get(key); this.S.at(x, y + 1.2, z, Math.sin(ang) * .6, .7, Math.cos(ang) * .6, this.o); const l = (this.o[0] + this.o[1] + this.o[2]) / 3 * lift; c.P.push(x, y, z, ang); c.Q.push(this.R() * 91, n, along, hue); c.T.push(enc(this.o[0] * .55 + l * .45), enc(this.o[1] * .55 + l * .45), enc(this.o[2] * .55 + l * .45), 255); (c.K ??= []).push(card, row); this.n++; this.people += n; }
  stands() {
    const { low, mid } = this, N = low ? 5 : mid ? 4 : 3, R = this.R, arcLen = 349;
    for (const b of BLOCKS) { const hue = blockHue(b), key = low ? 'b' + (b.pi === 1 ? 1 : b.pi === 2 ? 2 : b.pi === 0 ? '0' + (b.a / b.p.len * 2 | 0) : 4) : 'b' + (b.pi === 1 ? '1' + (b.i % 26 > 12 ? 1 : 0) : b.pi === 3 || b.pi === 4 || b.pi === 5 ? '4' : b.pi + '' + ((b.a / b.p.len * 3) | 0));
      for (const [T, up] of [[LOW, 0], [UP, 1]]) for (let r = 0; r < T.n; r += low ? 1.45 : 1) { const o = T.o + T.t * (r + .55), y = T.y + T.h * (Math.floor(r) + .15), k = stretch(b.p, o), w = (b.b - b.a) * k - 1.5, np = Math.floor(w / FAN_W), nc = Math.max(1, Math.round(np / N)); for (let c = 0; c < nc; c++) {
        const f = (c + .5) / nc, a = b.a + (b.b - b.a) * ((f * w + .75) / (w + 1.5)), [x, z, nx, nz] = spot(b.p, a, o); if (!up && inTunnelGap(x, z, 15.6)) continue; const lx = f * w - w / 2; if (!up && b.i % 3 === 1 && r > 7.4 && r < 14.5 && Math.abs(lx) < 1.7 + N * FAN_W * .5) continue; if (b.pi === 4 && up && Math.abs(z) < 28) continue; // behind the big screen
        const cnt = Math.max(1, Math.round(np / nc)), along = b.p.u + a, isCard = up && b.pi === 1, col = isCard ? (1 - (a / arcLen)) * CARDS.w : -1; this.card(low ? key : key + up, x, y, z, Math.atan2(-nx, -nz), cnt, along, hue, (up ? .95 : .92) * (1 - .25 * r / T.n) * (.92 + R() * .12), col, r); if (R() < .05) this.seats.push([x - nx * .3, y + 1.75, z - nz * .3]); } } }
  }
  /** a loose group standing on open ground */
  group(x, y, z, ang, n, hue) { this.near.push([x, z]); this.card('g' + (this.low ? (z > 100 ? 1 : 0) : Math.floor((x + 1200) / 320)), x, y, z, ang, n, -1, hue, 1.12); }
  build(root, tex, cards, time, hero) {
    const { low } = this, mat = this.mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, fog: true, alphaToCoverage: true, uniforms: { ...fogUniforms(), tF: { value: tex }, tK: { value: cards }, uTime: time, uHero: hero, uWave: { value: 0 }, uCheer: { value: .3 }, uCard: { value: new THREE.Vector2(0, 0) } }, vertexShader: `attribute vec4 iP,iQ,iL; attribute vec2 iK; varying vec2 vU; varying vec4 vQ,vX; varying vec3 vL; uniform vec4 uHero; uniform float uTime,uWave;
#include <fog_pars_vertex>
${LDEC}
void main(){ vU=position.xy; vQ=iQ; vL=ldec(iL.rgb); vec2 to=cameraPosition.xz-iP.xz; float a=atan(to.x,to.y)-iP.w; a=mod(a+3.14159,6.28318)-3.14159; a=clamp(a,-1.12,1.12)*(iQ.z<0.?1.:.92)+iP.w; float W=iQ.y*${FAN_W.toFixed(2)};
 float d=distance(uHero.xyz,iP.xyz), near=uHero.w*exp(-d*d/2600.); float w=0.; if(iQ.z>=0.){ float q=mod(iQ.z-uWave+${(PERIM / 2).toFixed(1)},${PERIM.toFixed(1)})-${(PERIM / 2).toFixed(1)}; w=exp(-q*q/420.); }
 vX=vec4(near,w,iK.x,iK.y); vec3 p=iP.xyz+vec3(cos(a),0.,-sin(a))*(position.x-.5)*W+vec3(0.,position.y*${FAN_H.toFixed(1)},0.); 
 float sw=.5+.5*sin(iQ.z*.021+uTime*.33); vL*=mix(vec3(1.),mix(vec3(.86,.86,1.25),vec3(1.24,.98,.84),sw),iQ.z<0.?0.:.75); vL*=1.+.12*near;
 vec4 mvPosition=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mvPosition; ${low ? 'if(iQ.z<0.&&-mvPosition.z>260.) gl_Position=vec4(2.,2.,2.,1.);' : ''}
#include <fog_vertex>
}`, fragmentShader: `varying vec2 vU; varying vec4 vQ,vX; varying vec3 vL; uniform sampler2D tF,tK; uniform float uTime,uCheer; uniform vec2 uCard;
#include <common>
#include <fog_pars_fragment>
${SEATS}
void main(){ float X=vU.x*vQ.y,id=floor(X),fx=fract(X),s=vQ.x+id*7.31; float r=h1(s),r2=h1(s+1.3),r3=h1(s+2.9),r4=h1(s+4.1); vec2 dx=vec2(dFdx(X),dFdx(vU.y)),dy=vec2(dFdy(X),dFdy(vU.y)); bool out_=vQ.z<0.;
 if(!out_&&r4>.955) discard;
 float ex=clamp(uCheer*(.55+.9*r2)+vX.x*1.4,0.,1.3), up=step(.62,ex*(.55+.45*sin(uTime*(1.3+r3)+r*40.))+ .15)*step(.35,ex); up=max(up,step(.32+.2*r2,vX.y)); float bt=uTime*(6.2+r3*1.6)+r*6.28;
 float jump=abs(sin(bt*.5))*.17*clamp(ex*1.2-.2,0.,1.)+vX.y*.12; float pose=up>.5?2.:(sin(bt)>.0&&ex>.22?1.:0.);
 float y=vU.y*${FAN_H.toFixed(1)}; vec3 col; float al; bool card=false;
 if(vX.z>=0.&&uCard.y>.01){ vec2 cu=vec2((vX.z+(id-vQ.y*.5)*.9)/${CARDS.w.toFixed(1)},(vX.w+.5)/${CARDS.h.toFixed(1)}); float ph=clamp(uCard.x*1.6-cu.x*.6,0.,1.), fl=cos(ph*3.14159), sq=max(.06,abs(fl)); float cy=1.32+.02*sin(bt), hh=.60*sq; if(uCard.y>r2*.9&&abs(y-cy)<hh&&abs(fx-.5)<.485){ vec3 k=texture2D(tK,vec2(cu.x,(cu.y+(fl>0.?1.:0.))*.5)).rgb; col=k*(.82+.18*r)*(.55+.45*sq)*1.5; al=1.; card=true; } }
 if(!card){ float kid=1.,py=(y-jump)/(${FAN_H.toFixed(1)}*kid); vec2 cell=vec2(floor(r*${FANS}.),${POSES - 1}.-pose); bool fl=r3>.5; vec2 u=vec2(fl?1.-fx:fx,clamp(py,.002,.998)); vec2 k=1./vec2(${FANS}.,${POSES}.); vec4 t=textureGrad(tF,(cell+vec2(clamp(u.x,.02,.98),u.y))*k,dx*k*.8,dy*k*.8); if(py<0.) t.a=0.;
  al=clamp((t.a-.42)/max(fwidth(t.a),.08)+.5,0.,1.); if(al<.05) discard; float w=min(t.r,min(t.g,t.b)); vec3 q=t.rgb-w; vec3 sh=r2<.52?TM[int(vQ.w)]*(.55+.8*r4):MX[int(r4*10.)]; if(out_) sh=MX[int(r4*10.)]; float inv=1./max(t.a,.3);
  col=(sh*q.r+SK[int(r3*6.99)]*q.g+XT[int(r2*37.)%5]*q.b+vec3(w)*.92+vec3(.012))*inv; col*=mix(.30,1.,smoothstep(${low ? '.35,1.45' : '.45,1.5'},y-jump)); }
 gl_FragColor=vec4(col*vL*1.2,al);
#include <fog_fragment>
}` });
    const q = new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]); this.meshes = []; for (const [k, c] of this.ch) { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(q, 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(c.P), 4)); g.setAttribute('iQ', new THREE.InstancedBufferAttribute(new Float32Array(c.Q), 4)); g.setAttribute('iL', new THREE.InstancedBufferAttribute(new Uint8Array(c.T), 4, true)); g.setAttribute('iK', new THREE.InstancedBufferAttribute(new Float32Array(c.K), 2)); g.instanceCount = c.P.length / 4; const b = new THREE.Box3(), v = new THREE.Vector3(); for (let i = 0; i < c.P.length; i += 4) b.expandByPoint(v.set(c.P[i], c.P[i + 1] + 1, c.P[i + 2])); g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 3; const m = freeze(new THREE.Mesh(g, mat)); m.name = 'crowd'; m.userData.key = k; root.add(m); this.meshes.push(m); } this.ch.clear(); return this.meshes;
  }
}
/** tiny camera flashes, one draw */
export function flashes(seats, time, low) { const n = seats.length, P = new Float32Array(n * 3), A = new Float32Array(n); const R = rng(9); seats.forEach((s, i) => { P.set(s, i * 3); A[i] = R(); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('a', new THREE.BufferAttribute(A, 1)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: time }, vertexShader: `attribute float a; uniform float uTime; varying float vA; void main(){ vec4 v=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; float T=5.+a*7.,f=fract(uTime/T+a*17.)*T; vA=smoothstep(.0,.03,f)*smoothstep(.16,.05,f); gl_PointSize=clamp(330./-v.z,2.2,9.); if(vA<.01||-v.z<18.) gl_Position=vec4(2.,2.,2.,1.); }`, fragmentShader: `varying float vA; void main(){ vec2 p=gl_PointCoord*2.-1.; float d=dot(p,p); gl_FragColor=vec4(vec3(.9,.95,1.)*vA*(exp(-d*7.)*3.2+max(0.,1.-abs(p.x*p.y)*40.)*max(0.,1.-d)*.7),1.); }` })); m.frustumCulled = false; m.name = 'flashes'; return freeze(m); }
/** big waving flags and giant foam hands above the heads. rows [x,y,z,angle,kind,size,seed] */
export function flags(rows, time, low, S) {
  const nx = low ? 5 : 9, ny = low ? 1 : 2, b = new THREE.PlaneGeometry(1, 1, nx, ny).translate(.5, .5, 0), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', b.attributes.position); g.setIndex(b.index); g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(rows.flatMap(r => r.slice(0, 4))), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(rows.flatMap(r => [r[4], r[5], r[6], S.at(r[0], r[1], r[2], 0, .8, 0, [0, 0, 0])[1]])), 4)); g.instanceCount = rows.length;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, fog: true, alphaToCoverage: true, uniforms: { ...fogUniforms(), uTime: time }, vertexShader: `attribute vec4 iA,iB; uniform float uTime; varying vec2 vU; varying vec3 vB; varying float vS;
#include <fog_pars_vertex>
void main(){ vU=position.xy; vB=vec3(iB.x,iB.z,iB.w); float t=uTime*(1.6+iB.z)+iB.z*20.; vec3 p; vec2 r=vec2(cos(iA.w),-sin(iA.w)); vec2 f=vec2(sin(iA.w),cos(iA.w)); if(iB.x<.5){ float sw=sin(t)*.7, w=vU.x*iB.y*1.5; float rip=sin(vU.x*7.-uTime*8.+iB.z*9.)*.22*vU.x*iB.y; vec2 dir=normalize(r*cos(sw)+f*sin(sw)); p=iA.xyz+vec3(dir.x*w-dir.y*rip,1.9+vU.y*iB.y-vU.x*.25*iB.y+rip*.3,dir.y*w+dir.x*rip); if(vU.x<.02) p.y-=(1.-vU.y)*.0; vS=.8+.35*cos(vU.x*7.-uTime*8.+iB.z*9.); }
 else { float a=sin(t*1.7)*.42; vec2 q=vec2(vU.x-.5,vU.y)*iB.y; q=mat2(cos(a),sin(a),-sin(a),cos(a))*q; p=iA.xyz+vec3(r.x*q.x,1.8+q.y,r.y*q.x); vS=1.; }
 vec4 mvPosition=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`, fragmentShader: `varying vec2 vU; varying vec3 vB; varying float vS;
#include <common>
#include <fog_pars_fragment>
float bx(vec2 p,vec2 c,vec2 b,float r){ vec2 q=abs(p-c)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
void main(){ vec3 A=vec3[5](vec3(.95,.12,.04),vec3(.04,.25,.95),vec3(.55,.08,.9),vec3(.02,.55,.4),vec3(1.,.5,.02))[int(vB.y*4.99)],B=vec3[4](vec3(1.,.82,.1),vec3(.95),vec3(.06,.05,.1),vec3(1.,.35,.6))[int(fract(vB.y*7.3)*3.99)]; vec3 c; float al=1.;
 if(vB.x<.5){ float k=fract(vB.y*13.7)*4.; vec2 u=vU; float m=k<1.?step(.5,fract(u.y*2.5)):k<2.?step(abs(u.y-.5),u.x*.9-.25):k<3.?step(length((u-vec2(.5))*vec2(1.5,1.)),.3):step(.5,fract((u.x+u.y)*2.)); c=mix(A,B,m)*vS; }
 else { vec2 p=vU; float d=min(bx(p,vec2(.5,.3),vec2(.26,.26),.09),min(bx(p,vec2(.42,.74),vec2(.095,.25),.08),bx(p,vec2(.80,.42),vec2(.09,.16),.07))); al=smoothstep(.012,-.012,d); if(al<.05) discard; c=mix(A*.25,A,smoothstep(-.012,-.035,d)); c=mix(c,vec3(.95),smoothstep(.02,.0,abs(length((p-vec2(.48,.3)))-.13))*.9); }
 gl_FragColor=vec4(c*(vB.z*1.1+.12),al);
#include <fog_fragment>
}` })); m.frustumCulled = false; m.name = 'flags'; return freeze(m);
}
