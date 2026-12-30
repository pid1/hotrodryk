// Cheerful cartoon fires beside the road: big rounded flames on something silly, a fluffy column of smoke to spot from far away, and when one is out, a puff of steam,
// confetti, and three smiling flowers that pop up and stay.
//   const f = new Fires(kit, { props: TRACK_FIRES[id].props.slice(0, 3), max: 16 });      builds every mesh now, so nothing hitches in the race
//   const spot = roadside(world, s, side, 'hay', 1.2);  const id = f.add({ kind: 'hay', size: 1.2, ...spot });      loading time only: it looks for the ground
//   every frame:  if (f.douse(id, dt * .8 * water.reaches(f.aim(id), f.radius(id)))) ...just went out...;   f.update(dt, carPosition)
//   f.strength(id) 0..1    f.set(id, 0..1)    f.aim(id) -> Vector3 to point the water at    f.nearest(pos, tan, reach) -> id or -1    f.left = still burning    f.clear()
// Draw calls: one for each kind of prop in use, and one for every flame, glow, smoke column and flower together. Steam and confetti go through the kit's sprites.
import * as THREE from 'three';
import { fogUniforms } from '../lib/atmosphere.js'; import { smoothstep } from '../lib/noise.js'; import { PREMUL, HAZE, noiseTex, PUFF, CONFETTI, STAR, BUBBLE } from './kit.js'; import { PROPS, TRACK_FIRES, propGeometry } from './props.js';
export { PROPS, TRACK_FIRES };
const V = () => new THREE.Vector3(), TYPE = { fire: 0, glow: 1, zap: 2 }, FAR = 340, PARTY = [[1, .2, .25], [1, .78, .1], [.2, .75, 1], [.45, .9, .25], [1, .45, .8], [.65, .35, 1]];

/** the triangles within r metres, copied out once, so that the rays after it don't each search the whole world -> [ordinary ones, ones drawn from behind only] */
function nearby(root, at, r, skip) {
  const out = [[], []], inv = new THREE.Matrix4(), M = new THREE.Matrix4(), I = new THREE.Matrix4(), c = V(), v = V(), B = new THREE.Sphere(); root.updateMatrixWorld(true);
  const take = (g, M, L) => { inv.copy(M).invert(); c.copy(at).applyMatrix4(inv); const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, R = r * inv.getMaxScaleOnAxis(), x0 = c.x - R, x1 = c.x + R, y0 = c.y - R, y1 = c.y + R, z0 = c.z - R, z1 = c.z + R, s = Math.max(0, g.drawRange.start), e = Math.min(n, s + g.drawRange.count);
    for (let i = s; i + 2 < e; i += 3) { const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, d = ix ? ix.getX(i + 2) : i + 2, ax = p.getX(a), bx = p.getX(b), dx = p.getX(d); if ((ax < x0 && bx < x0 && dx < x0) || (ax > x1 && bx > x1 && dx > x1)) continue; const az = p.getZ(a), bz = p.getZ(b), dz = p.getZ(d); if ((az < z0 && bz < z0 && dz < z0) || (az > z1 && bz > z1 && dz > z1)) continue; const ay = p.getY(a), by = p.getY(b), dy = p.getY(d); if ((ay < y0 && by < y0 && dy < y0) || (ay > y1 && by > y1 && dy > y1)) continue; v.set(ax, ay, az).applyMatrix4(M); L.push(v.x, v.y, v.z); v.set(bx, by, bz).applyMatrix4(M); L.push(v.x, v.y, v.z); v.set(dx, dy, dz).applyMatrix4(M); L.push(v.x, v.y, v.z); } };
  root.traverseVisible(m => { if (!m.isMesh || !m.geometry?.attributes.position || skip(m)) return; const g = m.geometry, L = out[m.material?.side === THREE.BackSide ? 1 : 0]; g.boundingSphere ?? g.computeBoundingSphere(); const near = X => B.copy(g.boundingSphere).applyMatrix4(X).center.distanceTo(at) < B.radius + r; if (!m.isInstancedMesh) { if (near(m.matrixWorld)) take(g, m.matrixWorld, L); } else for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, I); M.multiplyMatrices(m.matrixWorld, I); if (near(M)) take(g, M, L); } });
  return out.map(L => new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(L, 3)), DOUBLE)); // never drawn, so nothing to dispose
}
const DOUBLE = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
/** room for a prop on the shoulder: tries further and further out, then the other side. Casts rays, so call it while loading. -> {pos, yaw, side, d} or null */
export function roadside(world, s, side = 1, kind = 'hay', size = 1, { yaw = null, float = TRACK_FIRES[world.level?.id]?.float } = {}) {
  const T = world.track, r = PROPS[kind].r * size, turn = (f, sd) => yaw ?? Math.atan2(-f.tan.x - f.right.x * sd * .75, -f.tan.z - f.right.z * sd * .75); if (float) { const d = side * (T.width / 2 + r + float), f = T.frame(s); return { pos: T.at(s, d, .1), yaw: turn(f, side), side, d }; } // nothing to stand on: it hovers
  const R = new THREE.Raycaster(), D = V().set(0, -1, 0), f = T.frame(s), o = V(), skip = m => m.isPoints || m.isSprite || (m.material?.transparent && !m.material.depthWrite), [floor, walls] = nearby(world.root, f.pos, 26, skip);
  const down = (x, z, y) => { R.set(o.set(x, y + 9, z), D); R.far = 16; const h = R.intersectObject(floor, false); return h.length ? h[0].point.y - y : -99; };
  // it must be seen from the road, not stand behind a tunnel wall or a house: look from the middle of the road, beside it and a little before
  const seen = p => { for (const back of [0, 14]) { T.at(s - back, 0, 2.6, o); R.set(o, V().set(p.x, p.y + 2.6, p.z).sub(o)); R.far = R.ray.direction.length() - .2; R.ray.direction.normalize(); if ((R.intersectObject(floor, false).length || R.intersectObject(walls, false).length)) return false; } return true; };
  for (const sd of [side, -side]) for (const out of [.5, 1.6, 3, 4.6, 6.5]) { const d = sd * (T.width / 2 + r * .85 + out), p = T.at(s, d, 0); let lo = 9, hi = -9; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const h = down(p.x + f.right.x * a * r * .8 + f.tan.x * b * r * .8, p.z + f.right.z * a * r * .8 + f.tan.z * b * r * .8, p.y); lo = Math.min(lo, h); hi = Math.max(hi, h); } if (lo > -1.5 && hi < .9 && hi - lo < .75 && seen(p)) return { pos: p.setY(p.y + (hi * .7 + lo * .3)), yaw: turn(f, sd), side: sd, d }; }
  return null;
}
export class Fires {
  constructor(kit, { props = ['hay'], max = 16, fire = null } = {}) {
    this.kit = kit; this.max = max; this.list = []; this.left = 0; this.fireType = fire; const low = kit.low; this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.S = V(); this.P = V(); this.Y = V().set(0, 1, 0); this.flow = V(); this._a = V();
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, side: THREE.DoubleSide }); const night = kit.night ? .16 : .03; // the fire lights its own prop; at night a little of the paint shows by itself
    this.mat.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iHot;varying vec4 vHot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHot=vec4(iHot.x*smoothstep(iHot.y-1.3,iHot.y+.5,position.y)*(.75+.25*sin(iHot.z*9.+iHot.w)),iHot.x,0.,0.);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vHot;').replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=vColor.rgb*(${night.toFixed(2)}+vHot.x*vec3(1.1,.46,.14));`); }; this.mat.customProgramCacheKey = () => 'crewProp' + night;
    this.kinds = {}; for (const k of new Set(props)) { const src = propGeometry(k, low), g = new THREE.BufferGeometry(); for (const n in src.attributes) g.setAttribute(n, src.attributes[n]); const hot = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); hot.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iHot', hot); g.boundingSphere = new THREE.Sphere(V(), 4); const m = new THREE.InstancedMesh(g, this.mat, max); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.name = 'crew_' + k; m.frustumCulled = false; m.castShadow = false; /* its shade is part of the flame mesh: one call fewer */ m.receiveShadow = true; m.count = 0; m.visible = false; kit.scene.add(m); this.kinds[k] = { m, hot, n: 0, tris: src.attributes.position.count / 3 }; }
    // flames. inf = [kind, which one, random]: 0 glow on the ground, 1 smoke, 2 halo, 3 flames from back to front, 4 sparks, 5 flowers
    const pos = [], inf = [], ix = [], quad = (k, i, r) => { const o = pos.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { pos.push(x, y, 0); inf.push(k, i, r); } ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }, rnd = i => (i * .618034 + .13) % 1, many = (k, n) => { for (let i = 0; i < n; i++) quad(k, i / n, rnd(i)); };
    quad(0, 0, 0); many(1, low ? 7 : 14); quad(2, 0, 0); many(3, low ? 3 : 5); many(4, low ? 4 : 10); many(5, 3); const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('inf', new THREE.Float32BufferAttribute(inf, 3)); g.setIndex(ix); g.instanceCount = 0; this.tris = ix.length / 3;
    this.A = {}; for (const n of ['iPos', 'iFlame', 'iState', 'iMore']) { const a = this.A[n] = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); }
    this.fm = new THREE.ShaderMaterial({ ...PREMUL, side: 2, fog: true, uniforms: { ...fogUniforms(), ...kit.U, nz: { value: noiseTex() } },
      // iPos = place, size   iFlame = base height, width, height, random   iState = strength, when it went out, being watered, type   iMore = yaw, room, flare-up, how far behind the prop's middle the flames stand
      vertexShader: `attribute vec3 inf;attribute vec4 iPos,iFlame,iState,iMore;varying vec2 q;varying vec4 k,z;varying vec3 vFogView;uniform float t,uDay;
void main(){float K=inf.x,i=inf.y,r=fract(inf.z+iFlame.w),s=iState.x,S=iPos.w,W=iFlame.y*S,on=smoothstep(0.,.12,s),big=.42+.58*s;q=position.xy;k=vec4(K,i,r,on);z=vec4(iState.w,iState.z,s,0.);vec3 b=iPos.xyz,top=b+vec3(0.,iFlame.x*S,0.);float D=length((viewMatrix*vec4(top,1.)).xyz),near=smoothstep(30.,150.,D);float H=iFlame.z*S*big*(1.+iMore.z*.35)*(1.+near*.5);W*=.55+.45*s;W*=1.+near*.45;vec4 m;
if(K<.5){float R=(iMore.y*2.+3.2)*S*(.5+.5*s);m=viewMatrix*vec4(b+vec3(q.x*R,.10,q.y*R),1.);vec4 e=projectionMatrix*vec4(m.xyz*(1.-min(.02,.5/D)),1.);k.w=on;k.z=R/(iMore.y*1.25*S);vFogView=m.xyz;gl_Position=e;return;}
if(K<1.5){float f=fract(i+t*.115+iFlame.w);k.y=f;vec3 c=top+vec3(0.,H*.55+f*(10.+6.*S)*(.6+.4*s),0.);c.xz+=vec2(sin(f*5.+r*20.+t*.3),cos(f*4.+r*31.))*(.25+f*1.5)+vec2(1.6,.7)*f*f*2.;m=viewMatrix*vec4(c,1.);float a=r*6.28+t*.4*(r-.5);float bub=iState.w>.5&&iState.w<1.5?1.:0.;m.xy+=bub*vec2(sin(r*90.),cos(r*70.))*(.5+1.2*f)*S;m.xy+=mat2(cos(a),-sin(a),sin(a),cos(a))*q*mix((.8+2.7*pow(f,.75))*S*(.65+.35*s)*(1.+near*.5),(.16+.55*r)*S,bub);k.w=on*smoothstep(0.,.10,f)*mix(1.-f,smoothstep(1.,.85,f),bub);}
else if(K<2.5){m=viewMatrix*vec4(top+vec3(0.,H*.38,0.),1.);m.xy+=q*(H*.95+D*.03);k.w=on*(.8+.2*s);}
else if(K<3.5){vec3 v=viewMatrix[0].xyz;v=vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x);vec3 f=normalize(vec3(-v.z,0.,v.x));v=normalize(vec3(v.x,0.,v.z));float front=i,side=(i<.01?0.:(fract(r*7.3)-.5)*1.25*(mod(floor(i*10.+.5),4.)<1.9?1.:-1.)),sc=i<.01?1.:.50+.34*fract(r*5.);
 float wob=1.+.07*sin(t*(7.+r*4.)+r*30.);float h=H*sc*wob,w=W*(i<.01?1.45:.85)*(2.-wob);w*=1.+.25*z.y;h*=1.-.22*z.y;q.y=q.y*.5+.5;vec3 c=top+v*(side*W+q.x*w)+f*((front-.25)*W*1.1-iMore.w)*sign(dot(f,cameraPosition-top))+vec3(0.,q.y*h-.16*S,0.);m=viewMatrix*vec4(c,1.);k.y=i;}
else if(K<4.5){float f=fract(i*3.1+t*(.5+r*.5)+r);k.y=f;vec3 c=top+vec3(sin(r*70.+f*4.)*W*(.5+f*.8),H*(.35+f*1.05),cos(r*50.+f*5.)*W*(.5+f*.8));m=viewMatrix*vec4(c,1.);m.xy+=q*(.09+.05*r+D*.0012)*S;k.w=on*(1.-f)*smoothstep(0.,.1,f);}
else{float a=t-iState.y-.35-i*.4;if(iState.y<0.||a<0.){gl_Position=vec4(2.,2.,2.,1.);return;}float g=1.-exp(-a*5.)*cos(a*13.);float y=iMore.x+(i-.333)*2.1,sw=sin(t*2.2+i*9.)*.07;vec3 c=b+vec3(sin(y),0.,cos(y))*(iMore.y*.94)*S;float h=(1.75+.75*fract(i*2.7))*S*(1.+near*.6);q.y=q.y*.5+.5;m=viewMatrix*vec4(c+vec3(0.,q.y*h*g,0.),1.);m.x+=(q.x*h*.36*mix(1.,g,.5)+sw*q.y*h);m.xyz*=1.-min(.05,.5/D);k.w=1.;}
vFogView=m.xyz;gl_Position=k.w<.004?vec4(2.,2.,2.,1.):projectionMatrix*m;}`,
      fragmentShader: `uniform sampler2D nz;uniform float t,uDay;uniform vec3 uSun,uAmb;varying vec2 q;varying vec4 k,z;${HAZE}
#define PICK(a,b,c) (z.x<.5?a:z.x<1.5?b:c)
void main(){vec3 c;float a,r=length(q);vec3 warm=PICK(vec3(1.,.36,.06),vec3(.2,.75,1.),vec3(.25,.6,1.)),L=uAmb*1.3+uSun*.5;
if(k.x<.5){float g=pow(max(0.,1.-r),1.8)*(.85+.15*sin(t*11.));float sh=smoothstep(1.,.3,length(q)*k.z)*mix(.35,.55,uDay);gl_FragColor=vec4(warm*g*k.w*mix(1.25,.45,uDay),sh);return;}
if(k.x<1.5){if(z.x>.5&&z.x<1.5){float e=smoothstep(.8,.94,r)*step(r,1.),h=smoothstep(.2,.1,length(q-vec2(-.35,.4)));if(r>1.)discard;a=k.w*(e*.8+h*.9+.10);c=vec3(.6,1.2,1.3)*(L+.25);}
 else{float n=texture2D(nz,q*.2+k.z*vec2(7.,3.)).r,d=smoothstep(1.,.35,r+(n-.5)*.9);float lit=smoothstep(-.7,.7,q.y+(n-.5));c=mix(vec3(.62,.60,.66),vec3(1.,.99,.98),lit)*(L*.92+.05)+warm*pow(1.-k.y,7.)*(1.-lit*.6)*1.1;if(z.x>1.5)c*=vec3(.75,.9,1.2);a=d*min(1.,k.w*1.7)*mix(.55,.72,uDay);}
 gl_FragColor=vec4(haze(c)*a,a);return;}
if(k.x<2.5){float g=pow(max(0.,1.-r),2.6);gl_FragColor=vec4(warm*g*k.w*mix(.6,.2,uDay),0.);return;}
if(k.x<3.5){float y=q.y,sd=k.z*7.,n=texture2D(nz,vec2(q.x*.16+sd,y*.26-t*.62+sd)).r,n2=texture2D(nz,vec2(q.x*.30-sd,y*.5-t*1.05)).g;float x=q.x+sin(y*4.6-t*6.5+sd*3.)*.17*y+(n-.5)*.75*y;
 float w=.98*pow(max(0.,1.-y),.62)*smoothstep(-.14,.26,y)+.001;float d=1.-abs(x)/w+(n-.5)*1.5*(.25+y)+(n2-.5)*.55*y;d*=smoothstep(1.,.88,y);float e=d-y*.18;
 if(d<.015)discard;vec3 c0=PICK(vec3(1.35,.055,.01),vec3(.42,.08,1.5),vec3(.05,.16,1.9)),c1=PICK(vec3(1.75,.33,.012),vec3(.06,.5,1.35),vec3(.03,.5,1.9)),c2=PICK(vec3(1.85,.86,.04),vec3(.08,1.35,1.1),vec3(.12,1.3,1.9)),c3=PICK(vec3(2.1,1.6,.42),vec3(.7,1.9,1.4),vec3(1.7,1.8,.7));
 c=mix(c0,c1,smoothstep(.28,.38,e));c=mix(c,c2,smoothstep(.64,.74,e));c=mix(c,c3,smoothstep(.95,1.05,e)*smoothstep(.55,.2,y));c=mix(c,vec3(1.5),z.y*.18);a=smoothstep(.015,.11,d)*k.w*.96;c*=mix(.82,1.08,uDay);gl_FragColor=vec4(haze(c)*a,a);return;}
if(k.x<4.5){float d=smoothstep(1.,.3,r);gl_FragColor=vec4(PICK(vec3(3.,1.5,.3),vec3(.6,2.4,2.2),vec3(1.,2.2,3.))*d*k.w,d*k.w*.4);return;}
// a flower with a smile: stem, two leaves, round petals, a warm middle
{vec2 p=vec2(q.x*.72,q.y*2.);vec3 pet=k.y<.1?vec3(1.,.28,.55):k.y<.5?vec3(1.,.72,.06):vec3(.42,.5,1.);L=L*.95+vec3(.22)+(1.-uDay)*.2;a=0.;c=vec3(0.);float st=smoothstep(.055,.035,abs(p.x-.05*sin(p.y*3.)))*step(p.y,1.4);c=mix(c,vec3(.10,.52,.12),st);a=max(a,st);
 for(int j=0;j<2;j++){float g=j==0?1.:-1.;vec2 e=p-vec2(g*.24,.48+.12*float(j));e=mat2(.82,-g*.57,g*.57,.82)*e;float l=smoothstep(1.,.86,length(e/vec2(.25,.10)));c=mix(c,vec3(.16,.68,.16),l);a=max(a,l);}
 vec2 h=p-vec2(0.,1.38);float R=length(h),A=atan(h.y,h.x)+sin(t*1.5+k.z*9.)*.12,m=.40+.13*abs(cos(A*3.5)),f=smoothstep(m,m-.03,R);c=mix(c,pet*(.72+.5*smoothstep(.15,.5,R)),f);a=max(a,f);float o=smoothstep(.255,.235,R);c=mix(c,vec3(1.,.80,.18)*(.95+.25*h.y),o);
 float ey=smoothstep(1.,.75,length((vec2(abs(h.x),h.y)-vec2(.085,.055))/vec2(.030,.048)));float sm=smoothstep(.022,.010,abs(length(h-vec2(0.,.02))-.125))*step(h.y,-.02);c=mix(c,vec3(.10,.04,.03),max(ey,sm)*o);float ch=smoothstep(.05,.02,length(vec2(abs(h.x),h.y)-vec2(.155,-.03)));c=mix(c,vec3(1.,.42,.3),ch*.6*o);
 if(a<.02)discard;gl_FragColor=vec4(haze(c*L)*a,a);}}` });
    this.flames = new THREE.Mesh(g, this.fm); this.flames.name = 'crewFlames'; this.flames.frustumCulled = false; this.flames.renderOrder = 8; this.flames.visible = false; kit.scene.add(this.flames);
  }
  add({ kind, pos, yaw = 0, size = 1, strength = 1 }) { if (!this.kinds[kind]) throw Error('Fires was not built with ' + kind); if (this.list.length >= this.max) return -1; const p = PROPS[kind], f = { kind, p, pos: pos.clone(), yaw, size, s: strength, shown: strength, hit: 0, out: -1, flare: 0, spring: 0, sv: 0, steam: 0, seed: (this.list.length * .377) % 1, type: TYPE[this.fireType ?? p.fire] ?? 0, aim: V().copy(pos), fx: Math.cos(yaw) * p.x * size, fz: -Math.sin(yaw) * p.x * size }; f.aim.x += f.fx; f.aim.z += f.fz; f.aim.y += (p.at + p.h * .16) * size; this.list.push(f); this.left++; return this.list.length - 1; }
  clear() { this.list.length = 0; this.left = 0; }
  strength(i) { return this.list[i].s; }
  aim(i) { return this.list[i].aim; }
  radius(i) { const f = this.list[i]; return (f.p.w * .9 + .5) * f.size; }
  /** relight or shrink one directly. At 0 it goes out with the full celebration */
  set(i, x) { const f = this.list[i]; if (f.s > 0 && x <= 0) return this._out(f); if (f.s <= 0 && x > 0) { f.out = -1; this.left++; f.flare = 1; } f.s = Math.min(1, x); return false; }
  /** take `amount` of its strength away. Call it with 0 too: it does nothing. Returns true once, when the fire goes out */
  douse(i, amount) { const f = this.list[i]; if (!(amount > 0) || f.s <= 0) return false; f.hit = 1; f.s -= amount; return f.s <= .03 ? this._out(f) : false; }
  _out(f) {
    f.s = 0; f.out = this.kit.t; this.left--; f.sv = -5; const K = this.kit, a = f.aim, R = Math.random, z = f.size; for (let i = K.some(18); i--;) { const q = R() * 6.28, v = 1 + R() * 3.5; K.puff(PUFF, a.x, a.y - .3, a.z, Math.cos(q) * v, 2 + R() * 5, Math.sin(q) * v, .5 + R() * .7, .7 * z, 1.7, -.4, 1.4, 1, 1.03, 1.1, .5); }
    for (let i = K.some(74); i--;) { const q = R() * 6.28, v = 1.5 + R() * 5.5, c = PARTY[i % 6]; K.puff(CONFETTI, a.x, a.y, a.z, Math.cos(q) * v, 6 + R() * 8, Math.sin(q) * v, 1.6 + R() * 1.6, (.10 + R() * .08) * (.8 + .3 * z), 0, 7, 1.1, c[0], c[1], c[2], 1, .25); } for (let i = K.some(16); i--;) { const q = R() * 6.28, v = 2 + R() * 4; K.puff(STAR, a.x, a.y + .3, a.z, Math.cos(q) * v, 2 + R() * 6, Math.sin(q) * v, .7 + R() * .7, .5 + R() * .5, 0, 2, 1.5, 1.8, 1.5, .7, 1); }
    this.onOut?.(this.list.indexOf(f)); return true;
  }
  /** the best one to aim at: ahead of `pos` along `tan` (or just beside it), still burning, within reach (m) */
  nearest(pos, tan, reach = 80) { let best = -1, bd = 1e9; const d = this._a; for (let i = 0; i < this.list.length; i++) { const f = this.list[i]; if (f.s <= 0) continue; d.subVectors(f.pos, pos); const D = d.length(), a = d.dot(tan); if (D > reach || a < -14) continue; const q = D + (a < 0 ? 30 : 0); if (q < bd) { bd = q; best = i; } } return best; }
  /** at: the car or the camera. Fires more than 340 m from it are not drawn */
  update(dt, at) {
    const { A, M, Q, S, P, kit } = this, t = kit.t; let n = 0; for (const k in this.kinds) this.kinds[k].n = 0;
    for (let i = 0; i < this.list.length; i++) {
      const f = this.list[i], p = f.p, k = 1 - Math.exp(-dt * (f.s > 0 ? 9 : 16)); f.shown += (f.s - f.shown) * k; f.flare *= Math.exp(-dt * 3); f.hit = Math.max(0, f.hit - dt * 5); f.sv += (-f.spring * 170 - f.sv * 7) * dt; f.spring += f.sv * dt; if (at && f.pos.distanceToSquared(at) > FAR * FAR) continue;
      if (f.hit > .2 && f.s > 0) { f.steam += dt * (kit.low ? 11 : 26); for (; f.steam > 1; f.steam--) { const a = Math.random() * 6.28, w = p.w * f.size; kit.puff(f.type === 1 ? BUBBLE : PUFF, f.aim.x + Math.cos(a) * w * .7, f.aim.y - .2, f.aim.z + Math.sin(a) * w * .7, Math.cos(a) * 1.4, 2.5 + Math.random() * 3, Math.sin(a) * 1.4, .6 + Math.random() * .7, f.type === 1 ? .25 : .6, f.type === 1 ? .1 : 2.6, -.6, .8, .95, .98, 1.04, .5, .3); } }
      const K = this.kinds[p === undefined ? '' : f.kind], j = K.n++, sq = f.spring + (f.s > 0 ? Math.sin(t * 9 + i) * .008 * f.shown : 0); P.copy(f.pos); Q.setFromAxisAngle(this.Y, f.yaw); S.set(f.size * (1 - sq * .5), f.size * (1 + sq), f.size * (1 - sq * .5)); K.m.setMatrixAt(j, M.compose(P, Q, S)); K.hot.setXYZW(j, f.shown, p.at, t, f.seed * 50);
      A.iPos.setXYZW(n, f.pos.x + f.fx, f.pos.y, f.pos.z + f.fz, f.size); A.iFlame.setXYZW(n, p.at, p.w, p.h, f.seed); A.iState.setXYZW(n, f.shown, f.out, smoothstep(0, .6, f.hit), f.type); A.iMore.setXYZW(n, f.yaw, p.r, f.flare, p.behind * f.size); n++;
    }
    for (const k in this.kinds) { const K = this.kinds[k]; K.m.count = K.n; K.m.visible = K.n > 0; if (K.n) K.m.instanceMatrix.needsUpdate = K.hot.needsUpdate = true; } this.geo.instanceCount = n; this.flames.visible = n > 0; if (n) for (const k in A) A[k].needsUpdate = true;
  }
  dispose() { for (const k in this.kinds) { const { m } = this.kinds[k]; m.removeFromParent(); m.geometry.dispose(); m.dispose(); } this.mat.dispose(); this.flames.removeFromParent(); this.geo.dispose(); this.fm.dispose(); this.clear(); }
}
