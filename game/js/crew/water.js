// The water cannon's jet: a fat rope of water in an arc, spray round it, a crown of splash where it lands, a rainbow in the mist, and wet road that dries again.
//   const w = new Water(kit, { style: 'water' | 'bubbles' });
//   every frame:  w.aimAt(turret, car.group, target, dt, room)  optional: turns car.turret so that the water lands on `target`; returns true when it can reach
//                 w.update(dt, { on, nozzle, vel, to, power })  nozzle: Object3D, +z = where the water goes (car.turret.nozzle). vel: the car's velocity (Vector3).
//                                                               to: optional Vector3; the last stretch bends gently onto it, so a good aim always connects
//                                                               room (both calls): stop this far short of `to` and low, so that a fire stays in full view: pass fires.radius(id)
//   for the rules: w.landing {pos, up, on}   on = water is arriving at pos right now       w.reaches(pos, r) -> 0..1, how squarely the jet passes through a ball
//                  w.flowing                 anything still in the air                     w.reach = the furthest it can go (m)
// The arc is worked out afresh from the nozzle every frame, as seen from the moving car, so it can't lag or tear at any speed. Two draw calls, plus the kit's sprites.
import * as THREE from 'three';
import { fogUniforms } from '../lib/atmosphere.js'; import { PREMUL, HAZE, noiseTex, DROP, PUFF, BUBBLE, freshen } from './kit.js';
const V = () => new THREE.Vector3(), N = 28, G = 21, SPEED = 47, clamp = (x, a, b) => x < a ? a : x > b ? b : x, Y = new THREE.Vector3(0, 1, 0);
/** what a jet is made of: [deep color, bright color, foam] */
const STYLE = { water: [[.012, .16, .62], [.07, .50, 1.05], [.62, .92, 1.12]], bubbles: [[.02, .5, .55], [.3, 1, .95], [.85, 1.05, 1.02]] };

export class Water {
  constructor(kit, { style = 'water' } = {}) {
    this.kit = kit; this.style = STYLE[style] ? style : 'water'; this.reach = SPEED * SPEED / G * .8; const low = kit.low, C = STYLE[this.style];
    this.landing = { pos: V(), up: V().set(0, 1, 0), on: false }; this.flowing = false; this.pts = Array.from({ length: N + 1 }, V); this.dirs = Array.from({ length: N + 1 }, () => V().set(0, 0, 1)); this.front = 0; this.tail = 1; this.T = 1; this.was = false; this.speed = SPEED;
    this._o = V(); this._d = V(); this._v = V(); this._l = V(); this._lv = V(); this._x = V(); this._q = new THREE.Quaternion(); this.drip = 0; this.mist = 0; this.gone = 0; this.fresh = true; this.power = 1; this.sol = { yaw: 0, pitch: .3, power: 1, ok: false };
    // one mesh: the rope (a real tube), foam riding along it, the crown of splash, glints and the rainbow. inf = [kind, place along the jet or round the ring, random]
    const pos = [], inf = [], ix = [], S = low ? 6 : 10, seed = i => (i * .618034) % 1, quad = (k, a, b) => { const o = pos.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { pos.push(x, y, 0); inf.push(k, a, b); } ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); };
    for (let i = 0; i < (low ? 1 : 2); i++) quad(4, i, 0); // rainbow first: everything else in front of it
    for (let i = 0; i <= N; i++) for (let j = 0; j <= S; j++) { const a = j / S * 6.28318; pos.push(Math.cos(a), Math.sin(a), 0); inf.push(0, i / N, j / S); }
    const b = low ? 4 : 8; for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) { const a = b + i * (S + 1) + j, c = a + S + 1; ix.push(a, a + 1, c, a + 1, c + 1, c); }
    for (let i = 0, n = low ? 16 : 44; i < n; i++) quad(1, i / n, seed(i)); for (let i = 0, n = low ? 8 : 18; i < n; i++) quad(2, i / n, seed(i)); for (let i = 0, n = low ? 6 : 16; i < n; i++) quad(3, i / n, seed(i));
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('inf', new THREE.Float32BufferAttribute(inf, 3)); g.setIndex(ix);
    const c3 = a => new THREE.Vector3(...a), U = this.U = { ...fogUniforms(), ...kit.U, nz: { value: noiseTex() }, P: { value: this.pts }, uRun: { value: new THREE.Vector4(0, 1, 1, 1) }, uLand: { value: new THREE.Vector4(0, 0, 0, 0) }, uUp: { value: V().set(0, 1, 0) }, uDeep: { value: c3(C[0]) }, uLit: { value: c3(C[1]) }, uFoam: { value: c3(C[2]) }, uCalm: { value: 0 }, uBub: { value: this.style === 'bubbles' ? 1 : 0 } };
    this.mat = new THREE.ShaderMaterial({ ...PREMUL, fog: true, uniforms: U,
      // uRun = front, tail (how much of the arc has water in it), seconds of flight, power
      vertexShader: `attribute vec3 inf;varying vec2 q;varying vec4 k;varying vec3 vFogView,nr;uniform float t;uniform vec3 P[${N + 1}],uUp;uniform vec4 uRun,uLand;uniform float uCalm;uniform sampler2D nz;
vec3 at(float u){float f=clamp(u,0.,1.)*${N}.;int i=int(min(f,${N - 1}.));return mix(P[i],P[i+1],f-float(i));}
float fat(float u){return mix(.17,mix(.85,.46,uCalm),pow(u,.75))*uRun.w;}
void main(){q=position.xy;float K=inf.x,u=inf.y,s=inf.z;k=vec4(K,u,s,1.);nr=vec3(0.,0.,1.);vec4 m;float run=t/uRun.z;
if(K<.5){vec3 c=at(u),d=normalize(at(u+.02)-at(u-.02)),x=normalize(cross(vec3(0.,1.,0.),d)),y=cross(d,x),n=x*position.x+y*position.y;
 float w=texture2D(nz,vec2(s*2.,u*2.6-run*1.3)).r-.5,r=fat(u)*(1.+w*(.5+1.3*u));r*=smoothstep(uRun.x+.01,uRun.x-.05,u)*smoothstep(uRun.y-.01,uRun.y+.05,u);c+=x*sin(u*17.-run*21.)*.10*u+y*cos(u*13.-run*17.)*.08*u;
 m=viewMatrix*vec4(c+n*r,1.);nr=normalize((viewMatrix*vec4(n,0.)).xyz);k.w=step(.002,r);}
else if(K<1.5){float v=fract(u+run*(.85+.3*s));k.y=v;vec3 c=at(v);float r=fat(v);c+=vec3(sin(s*91.),cos(s*57.)*.7,sin(s*37.))*r*(.35+1.1*v);m=viewMatrix*vec4(c,1.);float a=s*40.+t*3.*(s-.5);m.xy+=mat2(cos(a),-sin(a),sin(a),cos(a))*q*(r*(.9+.8*v)*(.7+.6*s));
 k.w=step(v,uRun.x)*step(uRun.y,v)*smoothstep(0.,.12,v)*smoothstep(.5,2.6,-m.z);}
else if(K<2.5){float a=u*6.28318+s*.5,f=fract(t*(1.5+s*.7)+s*7.);k.y=f;vec3 x=normalize(cross(uUp,vec3(.31,.1,.95))),y=cross(uUp,x),o=x*cos(a)+y*sin(a);float h=(2.3+2.6*s)*uRun.w*mix(1.,.34,uCalm),f2=f*(2.-f);vec3 c=uLand.xyz+o*(.4+2.7*f)*uRun.w+uUp*h*(1.6*f2-1.1*f*f)*.95;m=viewMatrix*vec4(c,1.);
 m.xy+=vec2(q.x,q.y*mix(1.25,.7,uCalm))*(.65+1.6*f)*uRun.w*mix(1.,.55,uCalm);k.w=uLand.w*mix(1.,.8,uCalm);}
else if(K<3.5){float v=fract(u*.7+s+run*.45);vec3 c=v<.6?at(.15+v*1.4):uLand.xyz+vec3(sin(s*80.)*2.4,1.+2.2*fract(s*17.),cos(s*63.)*2.4);k.y=fract(s*3.7+u);m=viewMatrix*vec4(c+vec3(sin(s*50.+t),cos(s*70.+t*1.3),0.)*.35,1.);float tw=pow(max(0.,sin(t*(5.+s*5.)+s*60.)),3.);m.xy+=q*(.22-.012*min(0.,m.z+6.))*tw;k.w=tw*(v<.6?uLand.w:uLand.w);}
else{m=viewMatrix*vec4(uLand.xyz+vec3(0.,.2,0.),1.);float d=length(m.xyz);float R=clamp(d*.19,3.2,8.5);m.xyz-=m.xyz/d*1.5;m.xy+=vec2(q.x*R,(q.y*.5+.5)*R);k.w=uLand.w*(1.-u*.5);}
vFogView=m.xyz;gl_Position=k.w<.003?vec4(2.,2.,2.,1.):projectionMatrix*m;}`,
      fragmentShader: `uniform sampler2D nz;uniform float t,uDay,uBub;uniform vec3 uSun,uAmb,uDeep,uLit,uFoam,uSunDir;uniform vec4 uRun;varying vec2 q;varying vec4 k;varying vec3 nr;${HAZE}
vec3 hue(float h){return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);}
void main(){vec3 L=uAmb*1.25+uSun*.62+mix(vec3(.34,.46,.58),vec3(.10),uDay),c;L*=mix(1.,.62,uDay);float a,r=length(q),run=t/uRun.z;
if(k.x<.5){vec3 v=normalize(-vFogView),n=normalize(nr);float f=abs(dot(n,v)),s=texture2D(nz,vec2(k.z*3.,k.y*3.4-run*3.)).r,s2=texture2D(nz,vec2(k.z*5.+.3,k.y*7.-run*5.5)).g;float foam=smoothstep(.62,.80,s*.6+s2*.5+k.y*.08);
 c=mix(uDeep,uLit,smoothstep(.1,.95,f*.75+n.y*.35+s*.3));c=mix(c,uFoam,foam*.85);c*=L;vec3 h=normalize(v+normalize((viewMatrix*vec4(uSunDir,0.)).xyz));c+=(uSun+.25)*pow(max(0.,dot(n,h)),40.)*1.1;c=mix(c,uDeep*L*.8,smoothstep(.55,.15,f)*.75);a=mix(.90,.98,foam)*smoothstep(0.,.02,k.y+.01);a*=smoothstep(0.,.25,f);
 if(uBub>.5){float b=smoothstep(.62,.7,s2);c=mix(c*.8,uFoam*L*1.2,b);a*=.55+.45*b;}}
else if(k.x<1.5){float n=texture2D(nz,q*.21+k.z*vec2(9.,5.)).r,d=smoothstep(1.,.2,r+(n-.5)*1.5);c=mix(uLit,uFoam,smoothstep(.35,.7,n+.15*q.y))*L*(.85+.25*q.y);a=d*k.w*(.25+.25*k.y);
 if(uBub>.5){float e=smoothstep(.75,.95,r)*step(r,1.);a=k.w*(e*.8+step(r,1.)*.12);c=uFoam*L;}}
else if(k.x<2.5){float f=k.y,n=texture2D(nz,vec2(q.x*.23+k.z*5.,q.y*.2-f*.35+k.z*3.)).r,n2=texture2D(nz,q*.5+k.z*9.).g,d=smoothstep(1.,.3,r+(n-.5)*1.4+(n2-.5)*.6*f);c=mix(uLit,uFoam,smoothstep(.25,.6,n+.2*q.y))*L*(.85+.3*q.y);a=d*k.w*.82*pow(1.-f,.8)*smoothstep(0.,.08,f);
 if(uBub>.5)a*=.6;}
else if(k.x<3.5){float s=pow(max(0.,1.-r),3.)+.8*max(0.,1.-abs(q.x*q.y)*50.)*pow(max(0.,1.-r),1.5);vec3 g=mix(vec3(.75,.95,1.1),hue(k.y)*1.1+.12,uDay*.8+.1);gl_FragColor=vec4(g*s*k.w*mix(.7,1.9,uDay),0.);return;}
else{vec2 p=vec2(q.x,q.y*.5+.5);float R=length(p),b=(R-.70)/.24;if(b<0.||b>1.||uDay<.01)discard;float n=texture2D(nz,p*.35+vec2(t*.05,0.)).r,e=smoothstep(0.,.22,b)*smoothstep(1.,.78,b)*smoothstep(0.,.22,p.y)*(.45+.75*n);float w=e*k.w*uDay;gl_FragColor=vec4(hue(.80*(1.-b))*w*1.05*(uSun*.35+.5),w*.30);return;}
gl_FragColor=vec4(haze(c)*a,a);}` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.name = 'crewWater'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; this.mesh.visible = false; kit.scene.add(this.mesh);
    // wet road: patches laid as the landing point sweeps along. Written once each; they dry by themselves
    const M = this.M = low ? 36 : 110, wg = this.wg = new THREE.InstancedBufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1], 3)); wg.setIndex([0, 2, 1, 1, 2, 3]); wg.instanceCount = M; this.W = {}; for (const n of ['iP', 'iX', 'iZ']) { const a = this.W[n] = new THREE.InstancedBufferAttribute(new Float32Array(M * 4), 4); a.setUsage(THREE.DynamicDrawUsage); wg.setAttribute(n, a); } for (let i = 0; i < M; i++) this.W.iP.setW(i, -99);
    this.wetM = new THREE.ShaderMaterial({ ...PREMUL, side: 2, fog: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { ...U, uBub: U.uBub },
      vertexShader: `attribute vec4 iP,iX,iZ;varying vec2 q;varying vec3 w,vFogView;varying vec2 k;uniform float t;void main(){float f=(t-iP.w)/iX.w;q=position.xz;k=vec2(f,iZ.w);if(f<0.||f>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}float s=min(1.,.55+f*5.);w=iP.xyz+(iX.xyz*q.x+iZ.xyz*q.y)*s;vec4 m=viewMatrix*vec4(w,1.);vFogView=m.xyz;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `uniform sampler2D nz;uniform float t,uDay,uBub;uniform vec3 uSun,uAmb,uSunDir,uLit;varying vec2 q,k;varying vec3 w;${HAZE}
void main(){float n=texture2D(nz,w.xz*.11).r,n2=texture2D(nz,w.xz*.33+t*.02).g,r=length(q),a=smoothstep(1.,.45,r+(n-.5)*.9)*smoothstep(1.,.35,k.x);if(a<.01)discard;
vec3 v=normalize(cameraPosition-w),nn=normalize(vec3((n-.5)*.22+(n2-.5)*.16,1.,(n2-.5)*.24)),R=reflect(-v,nn);float F=.05+.95*pow(1.-max(0.,dot(nn,v)),4.);vec3 sky=mix(uAmb*1.1,uAmb*1.9+uSun*.12+vec3(.05,.10,.16),smoothstep(0.,.5,R.y));
float s=pow(max(0.,dot(R,uSunDir)),180.);vec3 c=sky*F+uSun*s*2.2+uSun*.10*smoothstep(.55,.7,n2)*F;float fresh=smoothstep(.12,0.,k.x);c+=(uAmb+uSun*.4)*fresh*smoothstep(.42,.6,n2)*.8;
float cover=clamp(.42+F*.35+fresh*.25,0.,.9);gl_FragColor=vec4(haze(c)*a,a*cover);}` });
    this.wet = new THREE.Mesh(wg, this.wetM); this.wet.name = 'crewWet'; this.wet.frustumCulled = false; this.wet.renderOrder = 2; this.wet.visible = false; this.wetK = 0; this.wetTill = 0; this.lastWet = V().set(1e9, 0, 0); kit.scene.add(this.wet);
  }
  /** how to point a nozzle at `from` so that the water lands on `target`: {yaw, pitch, power, ok}, the same object every time. yaw is in the car's own space, + = left */
  solve(from, target, car) {
    const S = this.sol, d = this._x.subVectors(target, from), h = d.y, D = Math.max(.5, Math.hypot(d.x, d.z)), q = this._q.copy(car.quaternion).invert(); d.applyQuaternion(q); S.yaw = Math.atan2(d.x, d.z); let p = clamp(.13 + D * .0042, .13, .42); // a long shot gets a higher arc
    p = Math.max(p, Math.atan2(h, D) + .12); const den = D * Math.tan(p) - h, v = den > .01 ? Math.sqrt(G * D * D / (2 * Math.cos(p) ** 2 * den)) : 99; S.ok = v <= SPEED * 1.12; S.power = clamp(v / SPEED, .3, 1.12); const f = this._v.set(0, 0, 1).applyQuaternion(car.quaternion); S.pitch = p - Math.asin(clamp(f.y, -1, 1)) * Math.cos(S.yaw); return S;
  }
  /** dt: seconds since the last call. The cannon swings round quickly but never jumps; true once it points at a target it can reach */
  aimAt(turret, car, target, dt = 1 / 60, room = 0) {
    const from = turret.nozzle.getWorldPosition(this._l), S = this.solve(from, this._short(target, from, room), car), A = this.at ??= { yaw: 0, pitch: turret.rest }; let d = S.yaw - A.yaw; d -= Math.round(d / 6.28318) * 6.28318; const k = 1 - Math.exp(-dt * 16), m = dt * 7; A.yaw += clamp(d * k, -m, m); A.pitch += (S.pitch - A.pitch) * k; if (Math.abs(A.yaw) > 3.1416) A.yaw -= Math.sign(A.yaw) * 6.28318;
    turret.aim(A.yaw, A.pitch); this.power = S.power; car.updateMatrixWorld(true); return S.ok && Math.abs(d) < .3;
  }
  _short(to, from, room) { const g = this.goal ??= V(), x = from.x - to.x, z = from.z - to.z, l = Math.max(.01, Math.hypot(x, z)), k = Math.min(room * .8, l * .5) / l; return g.set(to.x + x * k, to.y - room * .5, to.z + z * k); }
  update(dt, { on = false, nozzle, vel, to = null, room = 0, power = this.power } = {}) {
    const { pts, dirs, U, kit, landing: L } = this, t = kit.t; dt = Math.min(dt, .05); if (vel) this._lv.copy(vel); const cv = this._lv;
    if (on && !this.was) { if (this.tail > .02) this.front = 0; this.tail = 0; } this.was = on; if (!on && this.front === 0) this.tail = 1;
    const fly = dt / Math.max(.25, this.T) * 1.7; if (this.tail < 1) { this.front = Math.min(1, this.front + fly); if (!on) this.tail = Math.min(1, this.tail + fly * 1.1); } else this.front = 0; this.flowing = this.front > 0 && this.tail < 1; this.mesh.visible = this.flowing; this.wet.visible = t < this.wetTill;
    if (!this.flowing || !nozzle) { L.on = false; this.fresh = true; U.uLand.value.w = 0; return; }
    const o = nozzle.getWorldPosition(this._o), d = this._d.set(0, 0, 1).transformDirection(nozzle.matrixWorld), k = this.fresh ? 1 : 1 - Math.exp(-dt * 260); this.speed += (SPEED * power - this.speed) * (this.fresh ? 1 : 1 - Math.exp(-dt * 14)); this.fresh = false;
    if (to) to = this._short(to, o, room); const calm = to && room > 0;
    dirs[0].copy(d); for (let i = N; i > 0; i--) { if (dirs[i].dot(d) < .9) dirs[i].copy(d); else dirs[i].lerp(dirs[i - 1], k).normalize(); } // a quick swing travels down the jet as a whip, a tenth of a second long
    // time of flight: walk along the arc to the road, then halve the last step
    const p = this._x, s = this.speed; let T = 2.6, hit = false;
    if (to) { const D = Math.hypot(to.x - o.x, to.z - o.z), h = Math.hypot(d.x, d.z) * s; T = clamp(D / Math.max(1, h), .12, 2.6); this._at(T, p); if (p.distanceTo(to) < 5 + D * .08) hit = 'to'; }
    if (!hit) { T = 2.6; for (let u = .1; u <= 2.6; u += .1) { this._at(u, p); if (p.y < kit.ground(p.x, p.z)) { let a = u - .1, b = u; for (let j = 0; j < 7; j++) { const m = (a + b) / 2; this._at(m, p); if (p.y < kit.ground(p.x, p.z)) b = m; else a = m; } T = b; hit = 'road'; break; } } }
    this.T = T; for (let i = 0; i <= N; i++) this._at(T * i / N, pts[i]); if (hit === 'to') { p.subVectors(to, pts[N]); for (let i = 1; i <= N; i++) { const e = i / N; pts[i].addScaledVector(p, e * e * e); } }
    const end = pts[N], was = L.on, now = this.front >= 1 && this.tail < 1 && !!hit; const v = this._v.subVectors(end, L.pos).divideScalar(Math.max(.004, dt)); if (!was || v.length() > 170) v.copy(cv); this.vl = v; L.pos.copy(end); L.on = now; U.uRun.value.set(this.front, this.tail, T, .75 + .3 * clamp(power, .5, 1.1)); U.uCalm.value += ((calm ? 1 : 0) - U.uCalm.value) * (1 - Math.exp(-dt * 12)); U.uLand.value.set(end.x, end.y, end.z, now ? 1 : 0); L.up.copy(Y); if (!now) return;
    // thrown up where it lands: drops and mist keep some of the speed of the landing point, so they hang around it instead of streaking at the camera
    const bub = this.style === 'bubbles', R = Math.random; this.drip += dt * (kit.low ? 34 : 120) * (calm ? .7 : 1); this.mist += dt * (kit.low ? 9 : 26) * (calm ? .3 : 1); const up = calm ? .55 : 1;
    for (; this.drip > 1; this.drip--) { const a = R() * 6.28, q = 2 + R() * 6, m = .62 + R() * .3, b = R() * dt; if (bub) kit.puff(BUBBLE, end.x - v.x * b, end.y + .2, end.z - v.z * b, v.x * m + Math.cos(a) * q * .5, v.y * m + 2 + R() * 4, v.z * m + Math.sin(a) * q * .5, .7 + R() * .7, .10 + R() * .2, .1, -3, .8, .7, 1.05, 1.1, .9, .3); else kit.puff(DROP, end.x - v.x * b, end.y + .15, end.z - v.z * b, v.x * m + Math.cos(a) * q, v.y * m + (5 + R() * 8) * up, v.z * m + Math.sin(a) * q, .5 + R() * .5, .08 + R() * .12, 0, 17, .25, .30, .72, 1.1, .95); }
    for (; this.mist > 1; this.mist--) { const a = R() * 6.28, q = 1 + R() * 2.5, m = .6 + R() * .25; kit.puff(PUFF, end.x, end.y + .5, end.z, v.x * m + Math.cos(a) * q, v.y * m + (1.2 + R() * 2) * up, v.z * m + Math.sin(a) * q, .6 + R() * .6, .6 * up, 3.4 * up, -.5 * up, .7, .62, .84, 1.05, .3); }
    if (hit === 'road' && !bub && this.lastWet.distanceToSquared(end) > (kit.low ? 12 : 3.2)) { // lay a patch, stretched along the way the water is moving
      const i = this.wetK; this.wetK = (i + 1) % this.M; const sp = this.lastWet.distanceTo(end), far = sp > 14; p.subVectors(end, this.lastWet).setY(0); if (far || p.lengthSq() < .01) p.copy(v).setY(0); if (p.lengthSq() < .01) p.set(0, 0, 1); p.normalize(); const len = far ? 1.6 : Math.max(1.6, sp * .75 + .8), w = 1.5 + R() * .5, y = kit.ground(end.x, end.z), x = end.x - (far ? 0 : p.x * sp / 2), z = end.z - (far ? 0 : p.z * sp / 2), life = kit.low ? 2 : 3.4;
      const y1 = kit.ground(x + p.x, z + p.z), y0 = kit.ground(x - p.x, z - p.z), y2 = kit.ground(x - p.z, z + p.x), y3 = kit.ground(x + p.z, z - p.x); this.W.iP.setXYZW(i, x, (y0 + y1) / 2 + .015, z, t); this.W.iX.setXYZW(i, -p.z * w, (y2 - y3) / 2 * w, p.x * w, life); this.W.iZ.setXYZW(i, p.x * len, (y1 - y0) / 2 * len, p.z * len, R());
      for (const n in this.W) freshen(this.W[n], i * 4, 4); this.wetTill = t + life; this.wet.visible = true; this.lastWet.copy(end);
    }
  }
  /** where the water that left the nozzle u seconds ago is now, as seen from the car */
  _at(u, out) { const f = Math.min(1, u / 2.6) * N, i = Math.min(N - 1, f | 0), e = f - i, a = this.dirs[i], b = this.dirs[i + 1], o = this._o, s = this.speed * u; return out.set(o.x + (a.x + (b.x - a.x) * e) * s, o.y + (a.y + (b.y - a.y) * e) * s - .5 * G * u * u, o.z + (a.z + (b.z - a.z) * e) * s); }
  /** 0..1: how squarely the jet (or its splash) passes through a ball. 0 when the water has not got that far yet */
  reaches(pos, r = 1.5) { if (!this.flowing) return 0; let best = 1e9; for (let i = 0; i < N; i++) { if ((i + 1) / N > this.front || i / N < this.tail) continue; const a = this.pts[i], b = this.pts[i + 1], x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, u = clamp(((pos.x - a.x) * x + (pos.y - a.y) * y + (pos.z - a.z) * z) / (x * x + y * y + z * z + 1e-6), 0, 1); best = Math.min(best, (a.x + x * u - pos.x) ** 2 + (a.y + y * u - pos.y) ** 2 + (a.z + z * u - pos.z) ** 2); } if (this.landing.on) best = Math.min(best, this.landing.pos.distanceToSquared(pos) * .6); return clamp((r + 1.2 - Math.sqrt(best)) / 1.2, 0, 1); }
  dispose() { for (const m of [this.mesh, this.wet]) m.removeFromParent(); this.geo.dispose(); this.wg.dispose(); this.mat.dispose(); this.wetM.dispose(); }
}
