// Single-resolve HDR pipeline: scene (MSAA, R11G11B10F) -> contact AO + sun shafts (from depth) -> mip-chain bloom -> one final pass
// (speed blur, grade, sharpen/upscale) straight to the canvas. Internal resolution can change without touching the canvas.
import * as THREE from 'three';
import { FullScreenQuad } from '../../vendor/jsm/postprocessing/Pass.js';
const VS = `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const mat = (uniforms, fragmentShader, o = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, ...o });
const HDR = { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat }, U = v => ({ value: v }), V2 = () => new THREE.Vector2();
export class Post {
  /** opts: msaa 0|2|4, bloomDiv 2|4, ao, shafts, sharpen, fine (Ultra: more samples) */
  constructor(renderer, scene, camera, { msaa = 4, bloomDiv = 2, ao = true, shafts = true, sharpen = .35, fine = false } = {}) {
    const NA = fine ? 16 : 8, NS = fine ? 28 : 12, NB = fine ? 16 : 8; // samples: contact shade, sun shafts, speed blur
    renderer.toneMapping = THREE.NoToneMapping; Object.assign(this, { renderer, rp: { scene, camera }, o: { msaa, bloomDiv, ao, shafts }, enabled: { bloom: true, ao: true, shafts: true }, sun: null, w: 0, h: 0 }); this.fs = new FullScreenQuad(); this.levels = fine ? 6 : 5;
    this.pre = mat({ t: U(null), px: U(V2()), th: U(1) }, `varying vec2 v;uniform sampler2D t;uniform vec2 px;uniform float th;
vec3 s(vec2 o){vec3 c=texture2D(t,v+o*px).rgb;c=vec3(c.r>=0.?min(c.r,60.):0.,c.g>=0.?min(c.g,60.):0.,c.b>=0.?min(c.b,60.):0.);return c;}
void main(){vec3 a=s(vec2(-1.,-1.)),b=s(vec2(1.,-1.)),c=s(vec2(-1.,1.)),d=s(vec2(1.,1.));vec4 w=1./(1.+vec4(max(a.r,max(a.g,a.b)),max(b.r,max(b.g,b.b)),max(c.r,max(c.g,c.b)),max(d.r,max(d.g,d.b))));
vec3 k=(a*w.x+b*w.y+c*w.z+d*w.w)/dot(w,vec4(1.));float l=max(k.r,max(k.g,k.b));gl_FragColor=vec4(k*smoothstep(th-.15,th+.35,l),1.);}`); // Karis average: no sparkling fireflies
    this.down = mat({ t: U(null), px: U(V2()) }, `varying vec2 v;uniform sampler2D t;uniform vec2 px;void main(){vec3 c=texture2D(t,v).rgb*4.;c+=texture2D(t,v+px*vec2(-1.,-1.)).rgb+texture2D(t,v+px*vec2(1.,-1.)).rgb+texture2D(t,v+px*vec2(-1.,1.)).rgb+texture2D(t,v+px).rgb;gl_FragColor=vec4(c/8.,1.);}`);
    this.up = mat({ t: U(null), px: U(V2()), k: U(1) }, `varying vec2 v;uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec3 c=texture2D(t,v+px*vec2(-2.,0.)).rgb+texture2D(t,v+px*vec2(2.,0.)).rgb+texture2D(t,v+px*vec2(0.,2.)).rgb+texture2D(t,v+px*vec2(0.,-2.)).rgb;c+=2.*(texture2D(t,v+px*vec2(-1.,1.)).rgb+texture2D(t,v+px).rgb+texture2D(t,v+px*vec2(1.,-1.)).rgb+texture2D(t,v-px).rgb);gl_FragColor=vec4(c/12.*k,1.);}`, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    const Z = `uniform sampler2D d;uniform vec2 nf;float lz(vec2 u){float z=texture2D(d,u).x;return nf.x*nf.y/(nf.y-z*(nf.y-nf.x));}`;
    // r = contact AO, g = sun-shaft light (sky seen through gaps, streaked away from the sun)
    this.aoM = mat({ d: U(null), nf: U(V2()), pr: U(V2()), px: U(V2()), sun: U(new THREE.Vector4()), useAO: U(1), T: U(0) }, `varying vec2 v;${Z}uniform vec2 pr,px;uniform vec4 sun;uniform float useAO,T;
vec3 P(vec2 u){u=(floor(u/px+.25)+.5)*px;float z=lz(u);return vec3((u*2.-1.)*pr*z,z);}
void main(){float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec3 p=P(v);float ao=1.;
 if(useAO>.5&&p.z<90.){vec3 r=P(v+vec2(px.x,0.)),l=P(v-vec2(px.x,0.)),t=P(v+vec2(0.,px.y)),b=P(v-vec2(0.,px.y));vec3 dx=abs(r.z-p.z)<abs(l.z-p.z)?r-p:p-l,dy=abs(t.z-p.z)<abs(b.z-p.z)?t-p:p-b;vec3 N=normalize(cross(dy,dx));if(N.z>0.)N=-N;
  float R=.85,o=0.;vec2 rr=R/(p.z*pr);rr=min(rr,vec2(.12));for(int i=0;i<${NA};i++){float a=(float(i)+n)*2.39996,q=(float(i)+.5)/${NA}.;vec3 s=P(v+vec2(cos(a),sin(a))*rr*q)-p;float dd=dot(s,s);o+=max(0.,dot(s,N)-.02-.004*p.z)/(dd+.04)*step(dd,R*R*2.5);}
  ao=clamp(1.-o*${1.6 / NA},0.,1.);ao=mix(ao,1.,smoothstep(45.,90.,p.z));}
 float g=0.;if(sun.w>0.){vec2 st=(sun.xy-v)*${(.9 / NS).toFixed(5)};vec2 u=v+st*n;for(int i=0;i<${NS};i++){float z=texture2D(d,u).x;g+=step(.99995,z)*(1.-float(i)/${(NS * 7 / 6).toFixed(3)});u+=st;}g/=${(NS * 7 / 12).toFixed(3)};vec2 q=(v-sun.xy)*vec2(sun.z,1.);g*=exp(-dot(q,q)*3.2)*sun.w;}
 gl_FragColor=vec4(ao,g,clamp(p.z/200.,0.,1.),1.);}`);
    this.aoB = mat({ t: U(null), px: U(V2()) }, `varying vec2 v;uniform sampler2D t;uniform vec2 px;void main(){vec4 c=texture2D(t,v);float w=1.,a=c.r,g=c.g;for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){vec4 s=texture2D(t,v+(vec2(float(x),float(y))-.5)*px);float k=exp(-abs(s.b-c.b)*260.);a+=s.r*k;w+=k;g+=s.g;}gl_FragColor=vec4(a/w,g/17.,0.,1.);}`);
    this.final = mat({ t: U(null), bl: U(null), ax: U(null), px: U(V2()), uE: U(1), uG: U(new THREE.Vector4(1.06, 1.08, 0, .32)), uTint: U(new THREE.Color(1, 1, 1)), uLift: U(new THREE.Color(0, 0, 0)), uB: U(new THREE.Vector4(0, .5, .52, 0)), uT: U(0), uFlash: U(new THREE.Vector4(1, 1, 1, 0)), uK: U(new THREE.Vector4(.35, sharpen, 1, 1)), uSun: U(new THREE.Color(1, .8, .5)) },
      `varying vec2 v;uniform sampler2D t,bl,ax;uniform vec2 px;uniform float uE,uT;uniform vec4 uG,uB,uFlash,uK;uniform vec3 uTint,uLift,uSun;
vec3 fit(vec3 x){x=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*x,0.,1.);}
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 S(vec2 u){vec3 c=texture2D(t,u).rgb;return vec3(c.r>=0.?min(c.r,60.):0.,c.g>=0.?min(c.g,60.):0.,c.b>=0.?min(c.b,60.):0.);}
void main(){vec2 q=v-uB.yz;vec3 col=S(v);float m=smoothstep(.16,.75,length(q*vec2(1.25,1.)))*uB.x;
 if(m>.01){vec2 st=-q*m*.36;float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uT*7.);col*=.5;for(int i=1;i<=${NB};i++)col+=S(v+st*(float(i)-j)/${NB}.);col/=${NB}.5;}
 else if(uK.y>0.){vec3 a=S(v+vec2(px.x,0.)),b=S(v-vec2(px.x,0.)),c=S(v+vec2(0.,px.y)),d=S(v-vec2(0.,px.y));vec3 lo=min(col,min(min(a,b),min(c,d))),hi=max(col,max(max(a,b),max(c,d)));col=clamp(col+(col*4.-a-b-c-d)*uK.y*.5,lo,hi);}
 vec2 x=texture2D(ax,v).rg;float lum=dot(col,vec3(.3,.6,.1));col*=mix(1.,x.r,uK.z*(1.-smoothstep(1.2,3.,lum)));col+=uSun*x.g*uK.w;col+=texture2D(bl,v).rgb*uK.x;
 col=fit(col*uE*uTint*1.15)+uLift*.06;float l=dot(col,vec3(.2126,.7152,.0722));col=mix(vec3(l),col,uG.y);col=clamp((col-.5)*uG.x+.5+uG.z,0.,1.);
 vec2 g=v-.5;col*=1.-uG.w*smoothstep(.25,.95,dot(g,g)*2.2);col=mix(col,uFlash.rgb,uFlash.a*smoothstep(.0,.35,max(col.r,max(col.g,col.b))));
 col=mix(col*12.92,1.055*pow(max(col,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,col));col+=(h(v*917.+uT)-.5)/160.;gl_FragColor=vec4(col,1.);}`);
    this.white = new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1); this.white.needsUpdate = true; this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true;
  }
  setGrade(g = {}) { const u = this.final.uniforms; u.uE.value = g.exposure ?? 1; u.uG.value.set(g.contrast ?? 1.06, g.saturation ?? 1.08, g.brightness ?? 0, g.vignette ?? .32); u.uTint.value.set(g.tint ?? 0xffffff); u.uLift.value.set(g.lift ?? 0); const b = { strength: .35, threshold: 1, ...g.bloom }; u.uK.value.x = b.strength; this.pre.uniforms.th.value = b.threshold; u.uK.value.z = g.ao ?? 1; u.uK.value.w = g.shafts ?? .5; u.uSun.value.set(g.shaftColor ?? 0xffd9a0); }
  set speedBlur(x) { this.final.uniforms.uB.value.x = x; }
  flash(color, a) { const c = new THREE.Color(color); this.final.uniforms.uFlash.value.set(c.r, c.g, c.b, a); }
  /** internal (3D) resolution; canvas size is set separately on the renderer */
  setSize(w, h) {
    if (w === this.w && h === this.h) return; this.w = w; this.h = h; this._free(); const depth = this.o.ao || this.o.shafts; this.sceneRT = new THREE.WebGLRenderTarget(w, h, { ...HDR, samples: this.o.msaa, generateMipmaps: false }); if (depth) { this.sceneRT.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); }
    this.mips = []; let a = w, b = h; const dv = this.o.bloomDiv; a = Math.ceil(w / dv); b = Math.ceil(h / dv); for (let i = 0; i < this.levels && Math.min(a, b) > 6; i++) { this.mips.push(new THREE.WebGLRenderTarget(a, b, { ...HDR, depthBuffer: false })); a = Math.ceil(a / 2); b = Math.ceil(b / 2); }
    if (depth) this.ax = [0, 1].map(() => new THREE.WebGLRenderTarget(Math.ceil(w / 2), Math.ceil(h / 2), { depthBuffer: false }));
  }
  _free() { this.sceneRT?.depthTexture?.dispose(); this.sceneRT?.dispose(); this.mips?.forEach(m => m.dispose()); this.ax?.forEach(m => m.dispose()); this.ax = null; }
  dispose() { this._free(); for (const m of [this.pre, this.down, this.up, this.aoM, this.aoB, this.final]) m.dispose(); }
  _q(m, rt) { this.renderer.setRenderTarget(rt); this.fs.material = m; this.fs.render(this.renderer); }
  /** view {x,w,h}: draw only into that part of the canvas (one of two views). setSize() then holds the size of one view, and the same buffers serve both */
  render(dt = .016, view = null) {
    const R = this.renderer, { scene, camera } = this.rp, F = this.final.uniforms, ac = R.autoClear; F.uT.value = (F.uT.value + dt) % 7; R.setRenderTarget(this.sceneRT); R.autoClear = true; R.render(scene, camera); const src = this.sceneRT.texture; R.autoClear = false; const sh = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false;
    const wantA = this.ax && scene.fog && (this.enabled.ao || this.enabled.shafts); if (wantA) {
      const u = this.aoM.uniforms, e = camera.projectionMatrix.elements; u.d.value = this.sceneRT.depthTexture; u.nf.value.set(camera.near, camera.far); u.pr.value.set(1 / e[0], 1 / e[5]); u.px.value.set(1 / this.w, 1 / this.h); u.useAO.value = this.o.ao && this.enabled.ao ? 1 : 0; u.sun.value.w = 0;
      if (this.sun && this.o.shafts && this.enabled.shafts) { const s = this._s ??= new THREE.Vector3(); s.copy(this.sun).normalize().multiplyScalar(1000).add(camera.position).project(camera); const c = camera.getWorldDirection(this._d ??= new THREE.Vector3()).dot(this._n ??= new THREE.Vector3().copy(this.sun).normalize()); this._n.copy(this.sun).normalize(); if (c > .1) u.sun.value.set(s.x * .5 + .5, s.y * .5 + .5, camera.aspect, Math.min(1, (c - .1) * 2.5)); }
      this._q(this.aoM, this.ax[0]); this.aoB.uniforms.t.value = this.ax[0].texture; this.aoB.uniforms.px.value.set(1 / this.ax[0].width, 1 / this.ax[0].height); this._q(this.aoB, this.ax[1]);
    }
    if (this.enabled.bloom) { const M = this.mips, K = [.52, .56, .6, .64, .68]; let u = this.pre.uniforms; u.t.value = src; u.px.value.set(1 / this.w, 1 / this.h).multiplyScalar(this.o.bloomDiv / 2); this._q(this.pre, M[0]); for (let i = 1; i < M.length; i++) { u = this.down.uniforms; u.t.value = M[i - 1].texture; u.px.value.set(1 / M[i - 1].width, 1 / M[i - 1].height); this._q(this.down, M[i]); }
      for (let i = M.length - 1; i > 0; i--) { u = this.up.uniforms; u.t.value = M[i].texture; u.px.value.set(.5 / M[i].width, .5 / M[i].height); u.k.value = i === M.length - 1 ? 1.1 : 1.05; this._q(this.up, M[i - 1]); } }
    F.t.value = src; F.bl.value = this.enabled.bloom ? this.mips[0].texture : this.black; F.ax.value = wantA ? this.ax[1].texture : this.white; F.px.value.set(1 / this.w, 1 / this.h); if (view) R.setViewport(view.x, 0, view.w, view.h); this._q(this.final, null); if (view) R.setViewport(0, 0, R.domElement.width, R.domElement.height); R.autoClear = ac; R.shadowMap.autoUpdate = sh;
  }
}
