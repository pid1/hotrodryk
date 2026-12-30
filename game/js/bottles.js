// Draws the boost meters (ui/bottle.js) on top of the finished picture, in the game's own canvas: no second WebGL context, no extra layer, and it stands still by
// itself when the game does. One small rectangle per player, and one draw call for everything that flies. The solid parts are pictures (bottle_art.js); the fire is live.
import * as THREE from 'three';
import { ART } from './bottle_art.js'; import { FLY, GONE } from './ui/bottle.js';
const MAX = 256, BOX = [-.05, .62, 1.55, 1.95], IDLE = [-.05, .30, 1.55, 1.63], HEAD = 'precision highp float;precision highp int;';
const VS = HEAD + `in vec3 position;uniform vec4 X,AT;uniform vec2 RES;out vec2 p,E;void main(){p=X.xy+position.xy*X.zw;E=(p-vec2(${BOX[0]},${BOX[1]}))/vec2(${BOX[2]},${BOX[3]});vec2 s=(AT.xy+vec2(p.x,-p.y)*AT.z)/RES;gl_Position=vec4(s.x*2.-1.,1.-s.y*2.,0.,1.);}`;
const FS = lite => HEAD + (lite ? '\n#define LITE\n' : '') + `in vec2 p,E;out vec4 o;uniform sampler2D N,S0,S1,S2;uniform float ROOM,T,KICK,PRESS,READY,JET,PARTY;uniform vec3 K,LV,RD,FL;uniform vec3 BV; /* how high the blue fire stands in each chamber */ uniform float LEFT;
#define sat(x) clamp(x,0.,1.)
vec2 nz(vec2 u){return texture(N,u).rg;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec3 hot(float h){vec3 c=mix(vec3(.60,.03,.0),vec3(1.,.20,.01),smoothstep(.0,.20,h));c=mix(c,vec3(1.,.47,.01),smoothstep(.18,.48,h));c=mix(c,vec3(1.,.78,.10),smoothstep(.45,.80,h));return mix(c,vec3(1.,.97,.66),smoothstep(.80,1.18,h));}
vec3 cold(float h){vec3 c=mix(vec3(.05,.03,.50),vec3(.03,.16,1.),smoothstep(.0,.22,h));c=mix(c,vec3(.0,.42,1.),smoothstep(.2,.52,h));c=mix(c,vec3(.12,.80,1.),smoothstep(.50,.85,h));return mix(c,vec3(.88,1.,1.),smoothstep(.88,1.22,h));}
vec3 bed(float h){return mix(mix(vec3(.17,.045,.0),vec3(.50,.17,.01),smoothstep(.0,.55,h)),vec3(.86,.38,.03),smoothstep(.55,1.1,h));} // amber, never red: a charge that is still filling
vec4 paint(float h,float b){float a=smoothstep(.0,.10,h);vec3 c=mix(hot(h),cold(h),b);float rim=smoothstep(-.16,.0,h)*(1.-a);return vec4(c*a+mix(vec3(.10,.01,.0),vec3(.0,.01,.12),b)*rim*.55,a+rim*.55);}
void over(vec4 s){o=s+o*(1.-s.a);}
void glow(vec3 c,float k){o.rgb+=c*k;o.a+=k*.35*(1.-o.a);}
vec4 pic(sampler2D s,vec2 q,vec4 v){vec2 u=(q-v.xy)/v.zw*.5+.5,e=smoothstep(vec2(.5),vec2(.485),abs(u-.5));return texture(s,u)*e.x*e.y;}
float tongue(vec2 q,float len,float w,float s){float v=q.y/len;if(v<-.25||v>1.2)return -1.;vec2 a=nz(vec2(s,q.y*.22-T*.62))-.5;q.x+=a.x*w*2.1*sat(v)+a.y*w*.8*sat(v);
  float n=nz(vec2(q.x*.42/max(w,.05)*.30+s*1.7,q.y*.34-T*1.15)).r,m=nz(vec2(q.x*1.1+s,q.y*.75-T*1.9)).g;float f=(n*.62+m*.38-.5)*2.;
  float pr=w*1.75*pow(sat(v+.10),.42)*pow(sat(1.12-v),.85);float h=1.12-abs(q.x)/max(pr,.001)-.30*v+f*(.30+.95*sat(v));return min(h,min((v+.12)*9.,(1.12-v)*6.));}
float at3(vec3 v,int i){return i==0?v.x:i==1?v.y:v.z;}
void main(){o=vec4(0);float pulse=.5+.5*sin(T*4.2);
  // the plate: always the same round target
  float r=length(p),pr=1.-.05*PRESS;glow(mix(vec3(1.,.42,.05),vec3(.1,.5,1.),JET),exp(-pow(max(r-.95,0.)*6.,1.2))*step(.92,r)*max(READY*.18,JET*.55));if(r<1.12)over(pic(S0,p/pr,vec4(0,0,1.08,1.08)));
  vec2 b=(p-vec2(0,.235))/.80;b/=1.+vec2(-.04,.04)*KICK*sin(T*30.)*.6;b=mix(b,b/vec2(1.03,.95)+vec2(0,-.05),PRESS);vec2 q=rot(-.12)*b;vec4 V=vec4(-.12,-.02,1.52,1.72);
  float x=q.x/.875,ell=sqrt(sat(1.-x*x)),yf=(q.y+.1135*ell)/.9916;int c=int(clamp(floor((yf+1.02)/.6),0.,2.));float y0=-.92+.6*float(c),v=(yf-y0)/.40;
  float L=at3(LV,c),rd=at3(RD,c),fl=at3(FL,c),k=at3(K,c);float h1=at3(BV,c);bool bl=h1>0.;
  // light that spills out of a ready chamber: a flat halo, so that three of them stay three
  for(int i=0;i<3;i++){float yy=(q.y+.03)-(-.72+.6*float(i));vec2 d=max(abs(vec2(q.x,yy))-vec2(.84,.10),0.);float g=exp(-dot(d,d)*mix(26.,9.,at3(FL,i))),bh=at3(BV,i),bu=bh>0.?JET*(.4+.6*bh):0.;glow(vec3(1.,.55,.10),g*(at3(RD,i)*(.80+.25*pulse)+at3(FL,i)*1.2));glow(vec3(.05,.45,1.),g*bu);}
  if(abs(x)<1.&&v>-.06&&v<1.06){
    over(vec4(mix(vec3(.018,.022,.05),vec3(.06,.07,.12),pow(abs(x),4.)),.96));
    if(L>.01||bl){float slo=q.x*(.16+.12*sin(T*2.1+float(c))+(k+KICK*.4)*.55*sin(T*17.))*(1.-rd),wob=(nz(vec2(q.x*.5+T*.15,T*.2+float(c)*.3)).r-.5)*.10;
    vec2 a=nz(vec2(q.x*.42,q.y*.36-T*.16))-.5;float c1=nz(vec2(q.x*.55+a.x*.7,q.y*.55-T*.34+a.y*.6)).r;
#ifdef LITE
    float c2=.5;
#else
    float c2=nz(vec2(q.x*1.3-a.y*.6,q.y*1.0-T*.62)).g;
#endif
    float e=v-L-(slo+wob)*step(L,.985);
    if(!bl&&L>.01&&rd<.99&&e<.10*ell){ // filling: calm and dark, with one bright line on top, so the level shows but nothing says "go"
      vec3 col=bed(.45+(c1-.5)*1.3+k*.55),lip=vec3(1.,.56,.10);
#ifndef LITE
      vec2 bu=vec2(q.x*4.5,q.y*4.5-T*1.1);float rr=nz(floor(bu)*.137).r;vec2 fb=fract(bu)-.5-(rr-.5)*.5;col+=vec3(.5,.12,.02)*smoothstep(.20,.14,length(fb))*step(.56,rr)*.35;
#endif
      col*=.55+.45*ell;if(e>-.10*ell){float s=smoothstep(.10*ell,.0,abs(e));col=mix(col,lip*.55,.55*s);col+=lip*.45*smoothstep(.05,.0,abs(e+.09*ell));}
      over(vec4(col+lip*k*(.45+.7*c2),1.));} // a landing bottle stirs it up for a moment
    if(rd>.01){ // ready: a roaring, bright fire that fills the chamber
      float n=nz(vec2((q.x+a.x*.3)*.75,q.y*.42-T*1.05)).r,heat=.92+(n-.5)*1.6+(c2-.5)*.7-.20*v+fl*.5;heat*=.78+.22*ell;
      over(vec4(hot(max(heat,.42))*(1.02+.12*pulse),1.)*rd);o.rgb+=vec3(.30,.22,.07)*rd*(.6+.4*pulse)*ell;}
    if(bl){ // burning down: blue-white fire over a falling surface
      float e2=v-h1-slo*.6,n=nz(vec2((q.x+a.x*.3)*.75,q.y*.42-T*1.5)).r,heat=.80+(n-.5)*1.7+(c2-.5)*.7;
      if(e2<0.)over(vec4(cold(max(heat+.35*smoothstep(-.22,.0,e2),.32)),1.));else over(paint(1.05-e2/.34*1.15+(n-.5)*2.2,1.)*smoothstep(.0,.10,h1));}}
  }
  // metal, glass and paint, lit by what burns. Cold rings are dark iron; a finished one is white-hot
  vec4 fr=pic(S1,b,V);vec3 li=pic(S2,b,V).rgb;li*=li;float fk=.86+.28*nz(vec2(T*.9,.3)).r;vec3 bz=step(.001,BV)*JET;
  float hoop=smoothstep(.060,.040,abs(abs(yf-(y0+.20))-.200))*smoothstep(.98,.95,abs(q.x))*smoothstep(.6,.9,fr.a)*step(-1.03,yf)*step(yf,.80),lum=dot(fr.rgb,vec3(.3,.6,.1));
  fr.rgb=mix(fr.rgb,fr.rgb*vec3(.34,.35,.42),hoop*(1.-rd));vec3 hc=mix(vec3(1.,.50,.06),vec3(1.,.95,.72),smoothstep(.0,.75,lum+.42+.22*pulse+fl));fr.rgb=mix(fr.rgb,hc*fr.a,hoop*rd*.96);
  if(bl)fr.rgb=mix(fr.rgb,mix(vec3(.02,.20,.9),vec3(.55,.9,1.),smoothstep(.2,.9,lum))*fr.a,hoop*(.35+.65*h1));
  fr.rgb+=(vec3(1.,.42,.08)*dot(li,LV*.10+RD*.75+FL*.9+K*.25)*1.5+vec3(.08,.45,1.)*dot(li,bz)*2.4)*fk*fr.a*(1.-hoop*.5);
  float fw=fl*fl*step(abs(x),1.)*step(-.05,v)*step(v,1.05)*ell;fr.rgb+=vec3(1.,.93,.75)*fw*.85;fr.a=max(fr.a,fw*.6);over(fr);
  // nozzle: a pilot light when a boost is ready, a blue roar while it runs
  vec2 z=q-vec2(0.,1.40);if(z.y>-.4){
  // it burns inside: the front lip of the nozzle hides its foot, and it only spreads once it is clear of the rim
  float zx=z.x/.262,lipY=.004-.050*sqrt(sat(1.-zx*zx)),inn=smoothstep(-.008,.008,z.y-lipY)*smoothstep(.012,-.012,abs(z.x)-.235-max(z.y,0.)*.75);float pl=READY*(1.-JET)*(.30+.04*sin(T*9.)+.25*KICK);if(pl>.03)over(paint(tongue(z,pl,.10,.7),0.)*inn);
  if(JET>.02){float ln=min((.45+.75*LEFT)*JET,ROOM);glow(vec3(.05,.4,1.),exp(-dot(z-vec2(0,.35),z-vec2(0,.35))*4.)*.6*JET);float h=tongue(z,ln,.27,.2);h+=.18*(.5+.5*sin(z.y*26.-T*50.))*smoothstep(.10,.0,abs(z.x))*step(0.,z.y)*sat(1.-z.y/ln);glow(vec3(.10,.55,1.),smoothstep(1.25,.75,length((z-vec2(0.,.004))/vec2(.262,.052)))*JET*.7);over(paint(h,1.)*inn);}}
  if(PARTY<.6)glow(vec3(1.,.75,.25),exp(-pow((r-.95-PARTY*.75)*7.,2.))*(1.-PARTY*1.66)*.8);
  vec2 e=smoothstep(vec2(1.),vec2(.88),abs(E));o*=e.x*e.y;}`;
// sparks, trails and flying bottles: middle, half size (page pixels) | turn, what (0 blue glow, 1 blue spark, 2 gold, 3 bottle), strength
const VS2 = HEAD + `in vec3 position;in vec4 a;in vec3 b;uniform vec2 RES;out vec2 u;flat out vec2 k;void main(){u=position.xy;k=b.yz;float c=cos(b.x),s=sin(b.x);vec2 d=u*a.zw;vec2 q=(a.xy+vec2(c*d.x+s*d.y,s*d.x-c*d.y))/RES;gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0.,1.);}`;
const FS2 = HEAD + `in vec2 u;flat in vec2 k;out vec4 o;uniform sampler2D S;vec4 g(float r,vec4 a,vec4 b,vec4 c,vec3 at,vec3 e){vec4 x=mix(a,b,smoothstep(0.,at.x,r));x=mix(x,c,smoothstep(at.x,at.y,r));return mix(x,vec4(e,0.),smoothstep(at.y,1.,r));}
void main(){float r=length(u);vec4 c;if(k.x>2.5){o=texture(S,vec2(u.x,-u.y)*.5+.5)*k.y;return;}if(r>1.)discard;if(k.x<.5)c=g(r,vec4(1),vec4(.59,.92,1.,.95),vec4(.08,.43,1.,.55),vec3(.22,.5,0.),vec3(0.,.08,.63));else if(k.x<1.5)c=g(r,vec4(1),vec4(.67,.94,1.,1.),vec4(.24,.67,1.,.6),vec3(.3,.6,0.),vec3(.16,.47,1.));else c=g(r,vec4(1.,1.,.94,1.),vec4(1.,.88,.35,.95),vec4(1.,.47,.04,.5),vec3(.25,.55,0.),vec3(.78,.08,0.));c.a*=k.y;o=vec4(c.rgb*c.a,c.a);}`;

/** 256 x 256 seamless clouds in two channels: the only "texture" fire needs */
function clouds() {
  const S = 256, out = new Uint8Array(S * S * 4).fill(255), H = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  for (let c = 0; c < 2; c++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let v = 0, a = .5, f = 4; for (let o = 0; o < 5; o++) { const X = x / S * f, Y = y / S * f, i = Math.floor(X), j = Math.floor(Y), u = X - i, w = Y - j, s = u * u * (3 - 2 * u), t = w * w * (3 - 2 * w), n = c * 17 + o, I = (i + 1) % f, J = (j + 1) % f; v += a * ((H(i, j, n) * (1 - s) + H(I, j, n) * s) * (1 - t) + (H(i, J, n) * (1 - s) + H(I, J, n) * s) * t); a *= .5; f *= 2; } out[(y * S + x) * 4 + c] = Math.max(0, Math.min(255, ((v / .97 - .5) * 1.7 + .5) * 255)); }
  const t = new THREE.DataTexture(out, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
export class Bottles {
  constructor(renderer, ui) {
    Object.assign(this, { renderer, ui, shown: true, ok: false, calm: matchMedia('(prefers-reduced-motion: reduce)'), n: 0, w: 0, h: 0, age: 0, spots: [new THREE.Vector4(), new THREE.Vector4()], cam: new THREE.Camera(), scene: new THREE.Scene(), res: { value: new THREE.Vector2() } }); this.scene.matrixWorldAutoUpdate = false;
    const pic = src => { const im = new Image(), t = new THREE.Texture(im); t.premultiplyAlpha = true; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 4; im.src = src; this.wait.push(im.decode().then(() => { t.needsUpdate = true; })); return { value: t }; }; this.wait = [];
    const S0 = pic(ART.plate), S1 = pic(ART.front), S2 = pic(ART.light), S = pic(ART.road), N = { value: clouds() }, quad = new THREE.PlaneGeometry(2, 2), base = { glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
    const add = (g, m, o) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = o; this.scene.add(x); return x; };
    this.meters = [0, 1].map(i => add(quad, new THREE.RawShaderMaterial({ ...base, vertexShader: VS, fragmentShader: FS(false), uniforms: { RES: this.res, N, S0, S1, S2, X: { value: new THREE.Vector4() }, AT: { value: this.spots[i] }, T: { value: 0 }, ROOM: { value: 9 }, KICK: { value: 0 }, PRESS: { value: 0 }, READY: { value: 0 }, JET: { value: 0 }, PARTY: { value: 9 }, K: { value: null }, LV: { value: null }, RD: { value: null }, FL: { value: null }, BV: { value: new THREE.Vector3() }, LEFT: { value: 0 } } }), 0));
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); for (const [k, n] of [['a', 4], ['b', 3]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n).setUsage(THREE.DynamicDrawUsage));
    this.air = add(g, new THREE.RawShaderMaterial({ ...base, vertexShader: VS2, fragmentShader: FS2, uniforms: { RES: this.res, S } }), 1); this.ready = Promise.all(this.wait).then(() => { this.ok = true; }).catch(() => { });
    this.A = g.attributes.a; this.B = g.attributes.b;
  }
  /** phones and laptops get a slightly simpler fire */
  set lite(v) { if (v === this._lite) return; this._lite = v; for (const m of this.meters) { m.material.fragmentShader = FS(v); m.material.needsUpdate = true; } }
  _put(x, y, l, w, turn, kind, k) { const i = this.n; if (i >= MAX) return; this.n++; const a = this.A.array, b = this.B.array; a[i * 4] = x; a[i * 4 + 1] = y; a[i * 4 + 2] = l; a[i * 4 + 3] = w; b[i * 3] = turn; b[i * 3 + 1] = kind; b[i * 3 + 2] = k; }
  /** where the buttons are now, in page pixels: middle and radius. Asked again after a change and once a second. ROOM: how tall the jet may be before it reaches the arrow above it */
  _find() { this.ui.moved = false; this.age = 0; this.w = innerWidth; this.h = innerHeight; for (let n = 0; n < 2; n++) { const b = this.ui.d.sides[n].boost, r = b.getBoundingClientRect(); this.spots[n].set(r.left + r.width / 2, r.top + r.height / 2, r.width / 2, 0); const a = this.ui.d.sr.getBoundingClientRect(), R = r.width / 2; this.meters[n].material.uniforms.ROOM.value = a.width && a.bottom <= r.top && a.right > r.left ? Math.max(.3, ((r.top + R - a.bottom) / R - 1.355) / .88) : 9; } }
  _fliers(m, s) {
    for (const p of m.sparks) if (p.t < p.life) { const a = 1 - p.t / p.life, z = s.z * (.05 + .10 * a * p.size) / 2, l = 1 + Math.hypot(p.vx, p.vy) * .55; this._put(s.x + p.x * s.z, s.y - p.y * s.z, z * l, z, Math.atan2(-p.vy, p.vx), p.blue ? 1 : 2, Math.min(1, a * 2)); }
    const step = this._lite ? 3 : 2, c = m.next, cy = [-.72, -.12, .48][c] * .8, tx = s.x - .12 * cy * s.z, ty = s.y - (cy + .235) * s.z, u = s.z / 121.5;
    for (const f of m.fly) if (f.t < GONE) for (let i = 0; i < f.n; i++) {
      const e0 = (f.t - i * .05) / FLY; if (e0 < 0 || e0 > 1) continue; const cx = f.x * .45 + tx * .55, my = Math.min(f.y, ty) - (150 + (i - 1) * (f.n > 1 ? 90 : 0)) * u; let x = 0, y = 0, k = 0;
      for (let j = 26; j >= 0; j -= step) { const e = e0 - j * .013; if (e < 0) continue; k = e * e * (1.7 - .7 * e); const a = (1 - k) * (1 - k), b = 2 * k * (1 - k), d = k * k, z = (112 - j * 3.6) * u * (1.05 - .3 * e) / 2; x = f.x * a + cx * b + tx * d; y = f.y * a + my * b + ty * d; this._put(x, y, z, z, 0, f.n > 1 && j > 3 ? 2 : 0, (1 - j / 27) * .5 * Math.sqrt(step)); }
      const h = 128 * u * (1.05 - .45 * k) / 2; this._put(x, y, h * .672, h, e0 * 5 + i, 3, 1); }
  }
  /** behind the loading screen: one tiny drawing of everything, so that nothing is compiled or uploaded during a race */
  async warmUp() { await this.ready; for (const s of this.spots) s.set(30, 30, 20, 0); this.res.value.set(innerWidth, innerHeight); this.n = 0; this._put(30, 30, 9, 9, 0, 3, 1); this.ui.bottles.forEach((m, i) => { m.calm = this.calm.matches; this._show(this.meters[i], m); }); this._render(); this.ui.moved = true; }
  _show(q, m) {
    const U = q.material.uniforms, X = m.jet > .01 || m.party < .6 || m.kick > .3 ? BOX : IDLE; q.visible = true; U.X.value.set(X[0], X[1], X[2], X[3]); U.T.value = m.time; U.KICK.value = m.kick; U.PRESS.value = m.press; U.READY.value = m.ready ? 1 : 0; U.JET.value = m.jet; U.PARTY.value = m.party; U.K.value = m.k; U.LV.value = m.lv; U.RD.value = m.rd; U.FL.value = m.fl;
    U.BV.value.set(m.blue(0), m.blue(1), m.blue(2)); U.LEFT.value = m.left;
  }
  _render() {
    this.geo.instanceCount = this.n; this.air.visible = this.n > 0; if (this.n) this.A.needsUpdate = this.B.needsUpdate = true;
    const R = this.renderer, ac = R.autoClear; R.autoClear = false; R.setRenderTarget(null); R.render(this.scene, this.cam); R.autoClear = ac;
  }
  /** once a frame, after the picture is finished. dt = 0: the same picture again */
  draw(dt, sides = 1) {
    const ui = this.ui, on = this.ok && this.shown && (ui.screen === 'hud' || ui.screen === 'pause'); if (!on) return; this.age += dt; if (ui.moved || this.age > 1 || this.w !== innerWidth || this.h !== innerHeight) this._find(); this.n = 0; this.res.value.set(this.w, this.h);
    for (let n = 0; n < 2; n++) {
      const q = this.meters[n], s = this.spots[n], m = ui.bottles[n]; if (!(q.visible = n < sides && s.z > 0)) continue; m.calm = this.calm.matches; if (dt > 0) m.step(dt, ui.d.sides[n].boost.classList.contains('down')); this._show(q, m); this._fliers(m, s);
    }
    this._render();
  }
}
