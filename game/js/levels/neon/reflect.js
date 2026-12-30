// Planar reflection for the plane y=0, drawn from its own tiny scene (simplified city, glow sprites, signs, car stand-ins; no lights, no shadows, no foliage),
// and the wet-surface shading that consumes it. Without a mirror (low and medium) the road ray-traces a baked picture of the street fronts instead.
import * as THREE from 'three';
const V = () => new THREE.Vector3(), CELL = .14, geoCache = new Map();
/** ~2k-triangle stand-in for a car: every mesh with colour data merged by vertex clustering */
function carProxy(group) {
  const key = group.children[0].geometry.id; if (geoCache.has(key)) return geoCache.get(key); const ids = new Map(), P = [], C = [], En = [], cnt = [], I = [], seen = new Set(), v = V(), M = new THREE.Matrix4(), gain = [0, 1.4, 1.6, 1.4, 0, 0, 0, 0];
  for (const m of group.children) { const g = m.geometry, a = g?.attributes; if (!a?.aCol || m.material.transparent) continue; const pos = a.position, paint = m.material.name === 'carPaint', n = m.isInstancedMesh ? m.count : 1, ix = g.index; for (let k = 0; k < n; k++) { if (m.isInstancedMesh) m.getMatrixAt(k, M); const map = new Int32Array(pos.count).fill(-1), T = [0, 0, 0], N = ix ? ix.count : pos.count;
    for (let i = 0; i < N; i += 3) { for (let j = 0; j < 3; j++) { const q = ix ? ix.getX(i + j) : i + j; if (map[q] < 0) { v.fromBufferAttribute(pos, q); if (m.isInstancedMesh) v.applyMatrix4(M); const h = Math.round(v.x / CELL) + 64 + (Math.round(v.y / CELL) + 64) * 128 + (Math.round(v.z / CELL) + 64) * 16384 + (paint ? 2097152 : 0); let o = ids.get(h); if (o === undefined) { ids.set(h, o = cnt.length); cnt.push(0); P.push(0, 0, 0); C.push(0, 0, 0, paint ? 1 : 0); En.push(0, 0, 0); } cnt[o]++; P[o * 3] += v.x; P[o * 3 + 1] += v.y; P[o * 3 + 2] += v.z; const e = gain[Math.round(a.aEm.getW(q) % 10)] ?? 0; for (let c = 0; c < 3; c++) { C[o * 4 + c] += a.aCol.getComponent(q, c); En[o * 3 + c] = Math.max(En[o * 3 + c], a.aEm.getComponent(q, c) * e); } map[q] = o; } T[j] = map[q]; }
      if (T[0] === T[1] || T[1] === T[2] || T[0] === T[2]) continue; const s = [...T].sort((x, y) => x - y), h = s[0] + s[1] * 8192 + s[2] * 67108864; if (seen.has(h)) continue; seen.add(h); I.push(...T); } } }
  cnt.forEach((n, o) => { for (let c = 0; c < 3; c++) { P[o * 3 + c] /= n; C[o * 4 + c] /= n; } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('aE', new THREE.Float32BufferAttribute(En, 3)); g.setIndex(I); g.computeBoundingSphere(); geoCache.set(key, g); return g;
}
export const isCar = o => o.isGroup && o.children[0]?.material?.name === 'carPaint';
/** light falling on the cars right now, shared with their reflections */
export const CARL = { value: new THREE.Vector3(1, 1, 1) };
const carMat = paint => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uP: { value: paint }, uL: CARL }, vertexShader: `attribute vec4 aC; attribute vec3 aE; varying vec3 vC,vE,vW; uniform vec3 uP; void main(){ vC=aC.rgb*mix(vec3(1.),uP,aC.w); vE=aE; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: `varying vec3 vC,vE,vW; uniform vec3 uL; void main(){ vec3 n=normalize(cross(dFdx(vW),dFdy(vW))); gl_FragColor=vec4(vC*uL*(.16+.5*abs(n.y)+.2*abs(n.x))*smoothstep(-.1,.5,vW.y)+vE,1.); }` });
export class Mirror {
  constructor(renderer, scene, quality, ultra) { this.max = ultra ? 1920 : 1024;
    this.on = this.hi = quality === 'high'; this.div = 2; this.dirty = true; this.busy = false; this.main = scene; this.renderer = renderer; this.far = 1300;
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false; this.proxies = new Map(); this.gate = [];
    this.u = { tRefl: { value: null }, uReflM: { value: new THREE.Matrix4() }, uReflSz: { value: new THREE.Vector2(1, 1) } };
    this._prev = scene.onBeforeRender; this.warmed = false;
    scene.onBeforeRender = (r, s, cam) => { if (this.busy || !cam.isPerspectiveCamera) return; if (!this.warmed) this.warm(cam); if (this.on) this.render(cam); };
    if (!this.on) return;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, samples: 0 });
    this.rt.texture.name = 'neonMirror'; this.u.tRefl.value = this.rt.texture; this.cam = new THREE.PerspectiveCamera(); this.cam.matrixAutoUpdate = false; this._last = new THREE.Matrix4(); this._sz = new THREE.Vector2();
    this._t = { p: V(), f: V(), up: V(), pl: new THREE.Plane(), c: new THREE.Vector4(), q: new THREE.Vector4(), bias: new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1) };
  }
  /** static thing (matrix baked once) or a live object drawn with its own world matrix */
  add(...o) { for (const x of o) { x.updateMatrixWorld(true); this.scene.add(x); } return this; }
  /** also show `src` (a mesh living in the main scene): shares geometry and matrix */
  echo(src, mat = src.material, geo = src.geometry) { const m = src.isInstancedMesh ? Object.assign(new THREE.InstancedMesh(geo, mat, src.count), { instanceMatrix: src.instanceMatrix, instanceColor: src.instanceColor }) : new THREE.Mesh(geo, mat); m.frustumCulled = src.frustumCulled; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.matrixWorld = src.matrixWorld; m.renderOrder = src.renderOrder; this.scene.add(m); return m; }
  /** draw everything once into a thumbnail so no shader compile or buffer upload lands in the middle of a race */
  warm(cam) {
    this.warmed = true; const R = this.renderer, t = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType }), rt = R.getRenderTarget(), sa = R.shadowMap.autoUpdate, ac = R.autoClear, back = []; for (const sc of [this.main, this.scene]) sc.traverse(o => { back.push([o, o.frustumCulled, o.visible]); o.frustumCulled = false; if (!o.isLight) o.visible = true; });
    this.busy = true; R.autoClear = false; try { this.scene.fog = this.main.fog; R.setRenderTarget(t); R.clear(); R.render(this.main, cam); if (this.on) R.render(this.scene, cam); } finally { back.forEach(([o, f, v]) => { o.frustumCulled = f; o.visible = v; }); R.setRenderTarget(rt); R.autoClear = ac; R.shadowMap.autoUpdate = sa; this.busy = false; t.dispose(); }
  }
  cars(p) {
    // boost flames and light trails draw in the mirror too: they live in the effects group, which is replaced at every restart
    const f = this.main.children.find(o => o.isGroup && o.children.some(c => c.geometry?.attributes.iBend)); if (f !== this.fxG) { this.fxM?.forEach(m => m.removeFromParent()); this.fxG = f; this.fxM = f ? f.children.filter(c => c.isMesh && !c.isInstancedMesh && (c.geometry.attributes.iBend || c.material.uniforms?.a)).map(c => { const m = this.echo(c); m.userData.src = c; m.userData.shared = true; return m; }) : []; } this.fxM?.forEach(m => m.visible = m.userData.src.visible);
    for (const g of this.main.children) if (isCar(g) && !this.proxies.has(g)) { const m = new THREE.Mesh(carProxy(g), carMat(g.children[0].material.color)); m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.matrixWorld = g.matrixWorld; this.scene.add(m); this.proxies.set(g, m); }
    for (const [g, m] of this.proxies) { if (!g.parent) { m.removeFromParent(); m.material.dispose(); this.proxies.delete(g); continue; } const e = g.matrixWorld.elements, dx = e[12] - p.x, dz = e[14] - p.z; m.visible = g.visible && dx * dx + dz * dz < 8100; }
  }
  render(cam) {
    if (!this.dirty && this._last.equals(cam.matrixWorld)) return; const e = cam.matrixWorld.elements; if (e[13] < .05) return;
    const t2 = Math.tan(cam.fov * Math.PI / 360); if (-e[9] - e[5] * t2 > .02 && -e[9] - Math.abs(e[1]) * t2 * cam.aspect > .02) return; // no ground on screen
    this.dirty = false; this._last.copy(cam.matrixWorld); const R = this.renderer, v = this.cam, { p, f, up, pl, c, q, bias } = this._t;
    cam.userData.px ? this._sz.fromArray(cam.userData.px) : R.getDrawingBufferSize(this._sz); /* one of two views: its own size */ const w = Math.max(64, Math.min(this.hi ? this.max : 512, this._sz.x / this.div | 0)), h = Math.max(36, Math.round(w * this._sz.y / this._sz.x)); if (this.rt.width !== w || this.rt.height !== h) { this.rt.setSize(w, h); this.u.uReflSz.value.set(w, h); }
    // aim from the lens' place NOW: Object3D.lookAt would aim from last frame's place (this camera never updates itself), miss by up to 45 degrees while drifting, and leave part of the road without a reflection
    p.set(e[12], e[13], e[14]); this.cars(p); f.set(-e[8], e[9], -e[10]); up.set(e[4], -e[5], e[6]); p.y *= -1; v.matrixWorld.lookAt(p, f.add(p), up).setPosition(p); v.matrixWorldInverse.copy(v.matrixWorld).invert(); v.fov = cam.fov; v.aspect = cam.aspect; v.near = .5; v.far = this.far; v.updateProjectionMatrix();
    this.u.uReflM.value.copy(bias).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    // oblique near plane so nothing below the road leaks in
    pl.normal.set(0, 1, 0); pl.constant = -.02; pl.applyMatrix4(v.matrixWorldInverse); c.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const P = v.projectionMatrix.elements;
    q.set((Math.sign(c.x) + P[8]) / P[0], (Math.sign(c.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); c.multiplyScalar(2 / c.dot(q)); P[2] = c.x; P[6] = c.y; P[10] = c.z + 1; P[14] = c.w; v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
    const rt = R.getRenderTarget(), face = R.getActiveCubeFace(), lvl = R.getActiveMipmapLevel(), sa = R.shadowMap.autoUpdate, ac = R.autoClear, tm = R.toneMapping;
    this.scene.fog = this.main.fog; this.busy = true; R.shadowMap.autoUpdate = false; R.autoClear = false; R.toneMapping = THREE.NoToneMapping; try { R.setRenderTarget(this.rt); R.clear(); R.render(this.scene, v); } finally { R.shadowMap.autoUpdate = sa; R.autoClear = ac; R.toneMapping = tm; R.setRenderTarget(rt, face, lvl); this.busy = false; }
  }
  dispose() { this.main.onBeforeRender = this._prev; this.rt?.dispose(); const seen = new Set(); this.scene.traverse(o => { if (o.userData.shared) return; o.geometry?.dispose(); if (o.material && !seen.has(o.material)) { seen.add(o.material); o.material.dispose(); } }); geoCache.forEach(g => g.dispose()); geoCache.clear(); }
}
/** Low and medium have no mirror: one photo of the skyline, taken once from the riverside, plus the few cars whose tail lights and flames smear on the road */
export class Pano {
  constructor(renderer, w) { this.r = renderer; this.rt = new THREE.WebGLRenderTarget(w, w / 4, { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.done = false; this.u = { tPano: { value: this.rt.texture }, uPano: { value: new THREE.Matrix4() }, uCarP: { value: [0, 1, 2].map(() => new THREE.Vector4(0, -999, 0, 0)) }, uCarC: { value: [0, 1, 2].map(() => new THREE.Vector3()) } }; }
  shoot(scene, root, keep, mirror) {
    this.done = true; const c = new THREE.PerspectiveCamera(42, 4, 1, 6000), R = this.r, back = [], hide = o => { back.push([o, o.visible]); o.visible = false; }, rt = R.getRenderTarget(), ac = R.autoClear, a = 35 * Math.PI / 180, f = V().set(-Math.cos(a), .27, -Math.sin(a)); c.position.set(20, 6, -775); c.lookAt(f.clone().add(c.position)); c.updateMatrixWorld();
    for (const o of scene.children) if (o !== root) hide(o); for (const o of root.children) if (!keep.includes(o)) hide(o); mirror.busy = true; try { R.setRenderTarget(this.rt); R.autoClear = true; R.render(scene, c); } finally { back.forEach(([o, v]) => o.visible = v); R.autoClear = ac; R.setRenderTarget(rt); mirror.busy = false; }
    const v = c.matrixWorldInverse.clone().setPosition(0, 0, 0); this.u.uPano.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(v);
  }
  /** the three nearest cars ahead of or beside the lens */
  cars(scene, cam) { const FG = scene.children.find(o => o.isGroup && o.children.some(c => c.geometry?.attributes.iBend))?.children.find(c => c.geometry?.attributes.iBend), A = FG?.geometry.attributes, FN = FG?.visible ? FG.geometry.instanceCount : 0; const L = this.L ??= []; L.length = 0; for (const g of scene.children) if (isCar(g) && g.visible) { const e = g.matrixWorld.elements, d = Math.hypot(e[12] - cam.x, e[14] - cam.z); if (d < 120) L.push([d, e, g]); } L.sort((a, b) => a[0] - b[0]); for (let i = 0; i < 3; i++) { const P = this.u.uCarP.value[i], C = this.u.uCarC.value[i]; if (!L[i]) { P.y = -999; C.setScalar(0); continue; } const e = L[i][1]; P.set(e[12] - e[8] * 2.2, e[13] + .62, e[14] - e[10] * 2.2, 0); C.set(.75, .012, .02); for (let k = 0; k < Math.min(FN, 40); k++) if (Math.hypot(A.iPos.getX(k) - P.x, A.iPos.getZ(k) - P.z) < 1.6) { const a = A.iPos.getW(k) * .8; C.x += A.iC2.getX(k) * a; C.y += A.iC2.getY(k) * a; C.z += A.iC2.getZ(k) * a; } } }
  dispose() { this.rt.dispose(); }
}
const NOSUN = THREE.ShaderChunk.lights_fragment_begin.replace('( NUM_DIR_LIGHTS > 0 ) &&', '( 0 > 1 ) &&').replace('( NUM_HEMI_LIGHTS > 0 )', '( 0 > 1 )');
export const ROWS = 7, RING = 40; // colour strip rows; metres between the tunnel's light rings (under 3 flashes a second even at full boost)
/** GLSL: how much light a ring x metres away throws on something. Practically nothing half way between two rings: that is the darkness. */
export const BAND = `float band(float ms){ float x=(fract(ms/${RING}.)-.5)*${RING}.,q=1./(1.+x*x*.05); return q*sqrt(q); } float ringS(float ms){ return (floor(ms/${RING}.)+.5)*${RING}.; }`;
/** Turns a MeshStandardMaterial into wet ground: all light on it is worked out here (lamp pools, coloured spill, tunnel rings, the lit road deck overhead), none of three's lights but the flame.
 *  strip = colours along the lap, rows: 0 left spill, 1 right spill, 2 lamp, 3 barrier line, 4 tunnel ring, 5 elevated road, 6 (wetness, open to the river, 0).
 *  o = {mirror, pano, strip, front, noise, L, W, lampStep, kind:'road'|'walk'|'ground'|'water', time} */
export function wet(s, o) {
  const K = o.kind, on = o.mirror.on, strip = K === 'road' || K === 'walk', W = o.W.toFixed(2), LS = o.lampStep.toFixed(4), L = o.L.toFixed(3), water = K === 'water', lo = !on && !o.rings, FT = lo ? 2 : 3, NC = lo ? 2 : 3;
  Object.assign(s.uniforms, o.mirror.u, { tStrip: { value: o.strip }, tN: { value: o.noise }, tFront: { value: o.front }, tTan: { value: o.tan }, uTime: o.time }, on ? {} : o.pano.u);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec2 vRuv;').replace('#include <project_vertex>', '#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz; vRuv=uv;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWp; varying vec2 vRuv; uniform sampler2D tStrip,tN; uniform float uTime; float gPud=0.;
vec3 strp(float f,float r){return texture2D(tStrip,vec2(f,(r+.5)/${ROWS}.)).rgb*2.;} ${BAND}
vec3 skyR(float y){ return mix(vec3(.08,.035,.12),vec3(.016,.016,.055),smoothstep(0.,.4,y)); }
${on ? `uniform sampler2D tRefl; uniform mat4 uReflM; uniform vec2 uReflSz;
// light on wet ground smears towards the viewer: many taps down the screen, few across
vec3 planar(vec3 wp,vec2 wob,float st,float lod){ vec4 q=uReflM*vec4(wp,1.); vec2 uv=q.xy/q.w+wob; vec3 c=vec3(0.); float w=0., jt=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5; for(int i=-4;i<=4;i++){ float a=(float(i)+jt)*.25,g=exp(-a*a*2.); c+=textureLod(tRefl,clamp(uv+vec2(0.,a*st),.002,.998),lod).rgb*g; w+=g; } return min(c/w,vec3(9.)); }` : `uniform sampler2D tFront,tTan,tPano; uniform mat4 uPano; uniform vec4 uCarP[3]; uniform vec3 uCarC[3];
vec3 pano(vec3 R){ vec4 q=uPano*vec4(R,1.); vec2 u=q.xy/max(q.w,.001); float k=step(0.,q.w)*smoothstep(0.,.03,u.x)*smoothstep(1.,.97,u.x)*step(0.,u.y)*smoothstep(1.,.9,u.y); return mix(skyR(R.y),texture2D(tPano,u).rgb,k); }`}`)
    .replace('#include <lights_fragment_begin>', NOSUN).replace('#include <lights_fragment_maps>', '')
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
 vec4 nA=texture2D(tN,vWp.xz*.0173), nB=texture2D(tN,vWp.xz*.041); float wetK=${strip ? `texture2D(tStrip,vec2(vRuv.y*24./${L},6.5/${ROWS}.)).r` : '.6'};
 ${K === 'road' ? `{ float edge=smoothstep(3.,8.4,abs(vRuv.x-.5)*${W}), t0=mix(.69,.5,wetK); gPud=smoothstep(t0,t0+.09,nA.r*.7+nA.a*.3+edge*.05); roughnessFactor=mix(roughnessFactor,.04,gPud);
   float ss=vRuv.y*24.; if(ss<2.4||ss>${(o.L - 2.4).toFixed(2)}){ vec2 q=floor(vec2(vRuv.x*${W},ss+2.4)/1.2); diffuseColor.rgb=mix(vec3(.02),vec3(.8),mod(q.x+q.y,2.)); }
   diffuseColor.rgb*=mix(.95,.6,gPud)*(.8+.4*nB.g); }` : ''}
 ${K === 'walk' || K === 'ground' ? `{ gPud=smoothstep(.5,.6,nA.r*.5+nB.a*.5+wetK*.08-.05); roughnessFactor=mix(roughnessFactor*.62,.05,gPud); diffuseColor.rgb*=mix(.7,.4,gPud); }` : ''}
 ${water ? 'gPud=1.; roughnessFactor=.06;' : ''}`)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
 { vec3 wn=inverseTransformDirection(normal,viewMatrix); vec3 V=normalize(cameraPosition-vWp); float dist=length(cameraPosition-vWp), nv=clamp(V.y,0.,1.); vec2 dn=(viewMatrix*vec4(wn-vec3(0.,1.,0.),0.)).xy;
  ${water ? '' : `{ vec4 rp=${lo ? 'vec4(.5)+.35*vec4(sin(vWp.x*3.1+vWp.z*1.7+uTime*2.),sin(vWp.z*2.7-vWp.x*1.3-uTime*1.6),0.,0.)' : 'texture2D(tN,vWp.xz*.33+vec2(uTime*.05,-uTime*.035))'}; dn=dn*mix(1.,.25,gPud)+(nB.bg-.5)*vec2(.07,.06)*smoothstep(90.,8.,dist)+(rp.rg-.5)*vec2(.05,.09)*gPud*smoothstep(55.,5.,dist); }`}
  ${o.rings && strip ? `if(dist<34.&&gPud>.2){ vec2 acc=vec2(0.); for(int i=0;i<2;i++){ vec2 q=vWp.xz*(.8+.55*float(i))+float(i)*7.3, id=floor(q); vec2 h=fract(sin(vec2(dot(id,vec2(127.1,311.7)),dot(id,vec2(269.5,183.3))))*43758.5); float t=fract(uTime*.6+h.x); vec2 e=fract(q)-.3-.4*h; float l=length(e), x=l-t*.42; acc+=e/max(l,.03)*sin(x*62.)*exp(-x*x*420.)*(1.-t)*step(.3,h.y); } dn+=(viewMatrix*vec4(acc.x,0.,acc.y,0.)).xy*.06*gPud*smoothstep(34.,14.,dist); }` : ''}
  float F=${water ? '.04+.96*pow(1.-nv,3.6)' : 'mix(.07,.085,gPud)+mix(.62,.93,gPud)*pow(1.-nv,3.8)'};
  reflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(.25))*.3;
  ${on ? `reflectedLight.indirectSpecular=planar(vWp,dn*vec2(.9,1.6)*${water ? '(.2+.5/(1.+dist*.01))' : 'mix(.16,.055,gPud)'},${water ? '.05+.03*smoothstep(30.,400.,dist)' : 'mix(.2,.04,gPud)'},${water ? '.8' : 'mix(3.1,1.2,gPud)'})*F*${water ? '1.9' : 'mix(1.9,1.3,gPud)'};` : ''}
  ${strip ? `float ms=vRuv.y*24., f=ms/${L}, dd=(vRuv.x-.5)*${W};
  vec3 E=vec3(.06,.06,.15)+strp(f,0.)*exp(-abs(dd+17.)*.1)+strp(f,1.)*exp(-abs(dd-17.)*.1);
  float a=(fract(f*${L}/${LS})-.5)*${LS}; // lamps sit at half steps
  vec3 lc=strp(f,2.); float p1=0.; ${on ? 'for(int k=-1;k<=1;k++)' : 'const int k=0;'}{ float x=a-float(k)*${LS}; float r1=64./(64.+x*x+(dd-8.2)*(dd-8.2)), r2=64./(64.+x*x+(dd+8.2)*(dd+8.2)); p1+=r1*r1*sqrt(r1)+r2*r2*sqrt(r2); }
  E+=lc*p1*1.35; float bd=band(ms); vec3 tl=strp(ringS(ms)/${L},4.)*step(.004,strp(f,4.).b+strp(f,4.).r), vd=strp(f,5.); E+=tl*bd*2.6; E+=vd*(.35+.65*smoothstep(12.,3.,abs(abs(dd)-11.)))*.6; E+=strp(f,3.)*exp(-abs(9.9-abs(dd))*1.1)*.7;
  reflectedLight.directDiffuse+=diffuseColor.rgb*E*2.1;
  ${on ? '' : `{ // bounce the view ray off the wet road into what stands around it: a baked picture of the street fronts, the skyline photo, lamps, barrier line, deck, rings and tail lights
   vec2 t0=texture2D(tTan,vec2(f,.5)).rg; vec3 tg=normalize(vec3(t0.x,0.,t0.y)), rt=vec3(-tg.z,0.,tg.x), R=vec3(-V.x,V.y,-V.z); R=normalize(R+rt*dn.x*mix(.5,.35,gPud)+vec3(0.,dn.y*mix(.4,.35,gPud),0.)); R.y=max(R.y,.001);
   float rx=dot(R,rt), sd=rx<0.?-1.:1., ax=max(abs(rx),.012), al=dot(R,tg), t=min((20.-sd*dd)/ax,260.), h=R.y*t, sm=mix(.5,.12,gPud); vec3 c=mix(skyR(R.y),pano(R),strp(f,6.).g*.5)*mix(.8,1.,gPud);
   { float fs=f+al*t/${L}, r0=rx<0.?0.:.5; vec4 b=vec4(0.); for(int i=0;i<${FT};i++){ float hh=h*(1.+(float(i)-${lo ? '.5' : '1.'})*sm); b+=texture2D(tFront,vec2(fs,r0+clamp(hh/44.,.02,.97)*.5))*vec4(vec3(smoothstep(60.,34.,hh)),1.); } b/=${FT}.; c=mix(c,b.rgb*b.rgb*3.4,b.a*mix(.75,1.,smoothstep(260.,120.,t))); }
   float t2=(10.1-sd*dd)/ax; if(t2>0.&&t2<220.){ float h2=R.y*t2, u=(fract((ms+al*t2)/${LS})-.5)*${LS}; c+=lc*exp(-u*u*1.1)*exp(-(h2-8.3)*(h2-8.3)*mix(.03,.2,gPud))*2.6; float t3=(9.86-sd*dd)/ax, h3=R.y*t3; c+=strp(f+al*t3/${L},3.)*exp(-(h3-.55)*(h3-.55)*mix(9.,60.,gPud))*1.3; }
   if(vd.b>.02){ float tk=15.5/R.y, dk=dd+rx*tk; vec3 v2=strp(f+al*tk/${L},5.); float e=min(abs(abs(dk)-20.),abs(abs(dk)-3.)); c+=v2*step(abs(dk),21.)*step(2.,abs(dk))*(.16+1.6*exp(-e*e*mix(.5,3.,gPud)))*smoothstep(420.,200.,tk); }
   if(tl.r+tl.g+tl.b>.02){ float qa=rx*rx+R.y*R.y+1e-5, qb=dd*rx-1.5*R.y, qc=dd*dd-129.; float tt=min((-qb+sqrt(max(qb*qb-qa*qc,0.)))/qa,300.), ls=ms+al*tt, rg=(fract(ls/${RING}.)-.5)*${RING}.; vec3 t4=strp(ringS(ls)/${L},4.); c=t4*(.35*band(ls)+3.2*exp(-rg*rg*mix(.12,.9,gPud)))*step(.004,strp(ls/${L},4.).b+strp(ls/${L},4.).r); }
   vec2 rh=R.xz/max(length(R.xz),1e-4); for(int i=0;i<${NC};i++){ vec3 lv=uCarP[i].xyz-vWp; float ta=dot(lv.xz,rh), ac=abs(dot(lv.xz,vec2(-rh.y,rh.x)))-.62, hy=R.y/max(length(R.xz),1e-4)*ta-lv.y; c+=uCarC[i]*smoothstep(.3,3.5,ta)*exp(-ac*ac*mix(5.,16.,gPud))*exp(-hy*hy*mix(1.6,14.,gPud))*1.5; }
   reflectedLight.indirectSpecular=c*F*mix(1.7,1.35,gPud); }`}` : ''}
  ${K === 'ground' ? `reflectedLight.directDiffuse+=diffuseColor.rgb*(vec3(.4,.07,.26)*nA.r+vec3(.05,.14,.42)*nA.a)*.55;${on ? '' : ' reflectedLight.indirectSpecular=skyR(V.y)*F*1.5;'}` : ''}
  ${water && !on ? `{ vec3 R=vec3(-V.x,V.y,-V.z), c=vec3(0.); R.xz+=wn.xz*.55; for(int i=0;i<${FT};i++){ vec3 q=R; q.y=max(.004,R.y+wn.x*.3+(float(i)-.7)*.055); c+=pano(normalize(q)); } reflectedLight.indirectSpecular=c*(1./${FT}.)*F*1.5; }` : ''}
 }`);
}
