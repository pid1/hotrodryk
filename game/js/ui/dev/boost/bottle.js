// Boost meter B, second round: one wide fire bottle, four ways to show a ready boost. Rules (BottleMeter), live fire (one shader, WAY picks the look). No DOM.
// Built after meters.js, which supplies the noise, the fire colours and the constants. Lengths are in "buttons": 1 = half the boost button's width.
const B_TILT = .12, CELL = [-.72, -.12, .48], PLACE = { 1: [0, .235, .80], 2: [0, .235, .80], 3: [.10, .235, .80], 4: [0, .10, .70] };
/** how full a chamber looks with 0-3 bottles in it: two bottles stop well short of the top, the third snaps it full */
const LOOK = [0, .30, .60, 1], lookOf = n => { const i = Math.min(2, Math.floor(n)); return LOOK[i] + (LOOK[i + 1] - LOOK[i]) * (n - i); };

/** What the bottle shows: 0-9 bottles, three to a chamber, bottom first. A boost burns the top ready chamber; until it is empty, new bottles go into the others. */
class BottleMeter {
  constructor() { this.reset(); }
  reset(q = 0) { this.q = q; this.left = 0; this.bi = -1; this.lv = [0, 1, 2].map(i => lookOf(this.count(i))); this.v = [0, 0, 0]; this.rd = [0, 1, 2].map(i => +(this.count(i) === PER)); this.fl = [0, 0, 0]; this.k = [0, 0, 0]; this.kick = 0; this.jet = 0; this.press = 0; this.party = 9; this.t = 0; this.sparks = []; this.queue = []; }
  /** bottles in chamber i. While chamber bi burns, it is filled last */
  count(i) { let n = this.q; const order = this.bi < 0 ? [0, 1, 2] : [0, 1, 2].filter(c => c !== this.bi).concat(this.bi); for (const c of order) { const h = Math.min(PER, n); if (c === i) return h; n -= h; } return 0; }
  get ready() { return Math.floor(this.q / PER); }
  get boosting() { return this.left > 0; }
  /** the chamber the next bottle lands in */
  get next() { for (const c of this.bi < 0 ? [0, 1, 2] : [0, 1, 2].filter(c => c !== this.bi).concat(this.bi)) if (this.count(c) < PER) return c; return 2; }
  add(n = 1, tip) {
    const was = [0, 1, 2].map(i => this.count(i)), got = Math.min(BOTTLES - this.q, n), trick = n >= PER, to = this.next; this.q += got; this.kick = Math.min(1.5, this.kick + (trick ? 1.1 : .5)); if (trick) this.party = 0;
    let lit = 0; for (let i = 0; i < 3; i++) { const c = this.count(i); if (c > was[i] || !got) this.k[i] = Math.min(1.4, this.k[i] + (got ? .9 : .4)); if (c === PER && was[i] < PER) { lit++; this.queue.push([this.t + .09, i]); } }
    this.burst(tip(to), trick ? 34 : 12); return got;
  }
  boost(tip) { if (this.q < PER || this.left > .75) return false; let b = 2; while (b > 0 && (this.count(b) < PER || b === this.bi)) b--; const held = this.count(b); this.q -= PER; this.bi = b; this.rd[b] = 0; this.fl[b] = 0; this.lv[b] = held < PER ? this.lv[b] : 0; this.v[b] = 0; this.left = 1; this.press = 1; this.kick = 1.1; this.queue = this.queue.filter(e => e[1] !== b); this.burst(tip(b), 22, true); return true; }
  burst(at, n, blue = false) { for (let i = 0; i < n; i++) { const a = Math.PI * (.05 + .9 * Math.random()), s = .8 + 3.2 * Math.random() ** 1.5; this.sparks.push({ x: at[0] + (Math.random() - .5) * .5, y: at[1] + (Math.random() - .5) * .12, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, life: .3 + .4 * Math.random(), size: .4 + Math.random(), blue }); } if (this.sparks.length > 120) this.sparks.splice(0, this.sparks.length - 120); }
  step(dt, tip) {
    this.t += dt; if (this.left > 0) { this.left = Math.max(0, this.left - dt / BOOST_T); if (!this.left) { const part = this.count(this.bi); this.bi = -1; void part; } }
    for (let i = 0; i < 3; i++) { const goal = lookOf(this.count(i)); for (let n = 0; n < 2; n++) { const h = dt / 2; this.v[i] += ((goal - this.lv[i]) * 330 - this.v[i] * 20) * h; this.lv[i] = clamp(this.lv[i] + this.v[i] * h); } if (goal < 1 || i === this.bi && this.left > 0) this.rd[i] = 0; else if (!this.rd[i] && !this.queue.some(e => e[1] === i)) this.queue.push([this.t, i]); }
    this.queue = this.queue.filter(([t, i]) => { if (this.t < t) return true; if (this.count(i) === PER && !(i === this.bi && this.left > 0)) { this.rd[i] = 1; this.fl[i] = 1; this.lv[i] = 1; this.v[i] = 0; this.k[i] = 1.3; this.kick = Math.min(1.5, this.kick + .6); this.burst(tip(i), 20); } return false; });
    for (let i = 0; i < 3; i++) { this.k[i] *= Math.exp(-dt * 3.6); this.fl[i] *= Math.exp(-dt * 3.2); } this.kick *= Math.exp(-dt * 5); this.party += dt; const J = this.left > 0 ? 1 : 0; this.jet += (J - this.jet) * Math.min(1, dt * (J ? 16 : 9)); this.press = Math.max(0, this.press - dt * 5.5);
    for (const s of this.sparks) { s.t += dt; s.vy -= 2.6 * dt; s.vx *= 1 - 1.6 * dt; s.x += s.vx * dt; s.y += s.vy * dt; } this.sparks = this.sparks.filter(s => s.t < s.life);
  }
}
/** the four ways. box: [middle x, middle y, half width, half height] of the live picture */
const WAYS = Object.fromEntries([[1, 'Hot Rings', [-.05, .62, 1.55, 1.95]], [2, 'Ignition', [-.05, .62, 1.55, 1.95]], [3, 'Green Lights', [-.05, .62, 1.55, 1.95]], [4, 'Fire Wings', [0, .52, 1.62, 1.95]]].map(([i, name, box]) => ['B' + i, { way: i, name, box, at: c => { const [x, y, s] = PLACE[i], v = CELL[c]; return [x - Math.sin(B_TILT) * v * s, y + Math.cos(B_TILT) * v * s]; } }]));

const BOTTLE_FS = `uniform vec3 LV,RD,FL; uniform vec4 BU; /* burning chamber, how much is left, how much of it new bottles fill */
float at3(vec3 v,int i){return i==0?v.x:i==1?v.y:v.z;}
vec3 bed(float h){return mix(mix(vec3(.10,.004,.01),vec3(.42,.035,.0),smoothstep(.0,.55,h)),vec3(.80,.16,.01),smoothstep(.55,1.1,h));} // embers: fire that is not ready yet
vec3 ice(float h){return mix(mix(vec3(.0,.02,.13),vec3(.0,.07,.36),smoothstep(.0,.6,h)),vec3(.02,.22,.62),smoothstep(.6,1.1,h));}         // still nitrous
void body(){o=vec4(0);float pulse=.5+.5*sin(T*4.2);
  // the plate: always the same round target
  float r=length(p),pr=1.-.05*PRESS;glow(mix(vec3(1.,.42,.05),vec3(.1,.5,1.),JET),exp(-pow(max(r-.95,0.)*6.,1.2))*step(.92,r)*max(READY*.18,JET*.55));over(pic(S0,p/pr,vec4(0,0,1.08,1.08)));
  vec2 b=(p-G.xy)/G.z;b/=1.+vec2(-.04,.04)*KICK*sin(T*30.)*.6;b=mix(b,b/vec2(1.03,.95)+vec2(0,-.05),PRESS);vec2 q=rot(-${B_TILT})*b;vec4 V=vec4(-.12,-.02,1.52,1.72);
  float x=q.x/.875,ell=sqrt(sat(1.-x*x)),yf=(q.y+.1135*ell)/.9916;int c=int(clamp(floor((yf+1.02)/.6),0.,2.));float y0=-.92+.6*float(c),v=(yf-y0)/.40;
  float L=at3(LV,c),rd=at3(RD,c),fl=at3(FL,c),k=at3(K,c);bool bl=int(BU.x)==c&&BU.y>0.;
  // light that spills out of a ready chamber: a flat halo, so that three of them stay three
#if WAY==1
  for(int i=0;i<3;i++){float yy=(q.y+.03)-(-.72+.6*float(i));vec2 d=max(abs(vec2(q.x,yy))-vec2(.84,.10),0.);float g=exp(-dot(d,d)*mix(26.,9.,at3(FL,i)));float bu=int(BU.x)==i?JET*(.4+.6*BU.y):0.;glow(vec3(1.,.55,.10),g*(at3(RD,i)*(.80+.25*pulse)+at3(FL,i)*1.2));glow(vec3(.05,.45,1.),g*bu);}
#else
  for(int i=0;i<3;i++){float yy=(q.y+.03)-(-.72+.6*float(i));vec2 d=max(abs(vec2(q.x,yy))-vec2(.84,.10),0.);float g=exp(-dot(d,d)*22.);float bu=int(BU.x)==i?JET*(.4+.6*BU.y):0.;glow(vec3(1.,.42,.06),g*(at3(RD,i)*.35+at3(FL,i)*1.1));glow(vec3(.05,.45,1.),g*bu*.8);}
#endif
#if WAY==4
  // each ready chamber unfolds a pair of burning feathers
  for(int i=0;i<3;i++){float f=float(i),w=at3(RD,i),kk=at3(FL,i),bu=int(BU.x)==i&&BU.y>0.?JET*(.30+.70*BU.y):0.;float on=max(w,bu);if(on<.01)continue;float sx=q.x<0.?-1.:1.;vec2 z=vec2(q.x*sx,q.y)-vec2(.78,-.84+.6*f);float a=1.20-.26*f;vec2 d=vec2(sin(a),cos(a));z=vec2(dot(z,vec2(d.y,-d.x)),dot(z,d));z.x+=.36*z.y*z.y;
    float ln=(.80+.10*f+.30*kk+.03*sin(T*6.+f*2.))*(bu>0.?.40+.60*BU.y:1.);float h=max(tongue(z,ln,.27+.05*kk,.17+f*.31+.09*sx),tongue(z+vec2(-.13,.02),ln*.66,.20,.57+f*.23+.09*sx));if(h>-.16)over(paint(h>0.?h*1.25+.12*sat(h*6.)+.10*kk:h,bu>0.?1.:0.));}
#endif
#if WAY==2
  // a lit chamber boils over: flames stand up behind its edges
  for(int i=0;i<3;i++){float bu=int(BU.x)==i&&BU.y>0.?JET:0.,w=max(at3(RD,i),bu),sx=q.x<0.?-1.:1.;if(w<.01)continue;vec2 z=vec2(q.x*sx-.84,q.y-(-.90+.6*float(i)));z.x+=.22*z.y*z.y-.12*z.y;float ln=(.62+.40*at3(FL,i)+.05*sin(T*7.+float(i)*2.+sx))*(bu>0.?.4+.6*BU.y:1.);float h=tongue(z,ln,.20,.23+float(i)*.29+.11*sx);if(h>-.16)over(paint(h>0.?h*1.15+.1*sat(h*6.):h,bu>0.?1.:0.));}
#endif
  if(abs(x)<1.&&v>-.06&&v<1.06){
    over(vec4(mix(vec3(.018,.022,.05),vec3(.06,.07,.12),pow(abs(x),4.)),.96));
    float slo=q.x*(.16+.12*sin(T*2.1+float(c))+(k+KICK*.4)*.55*sin(T*17.))*(1.-rd);float wob=(nz(vec2(q.x*.5+T*.15,T*.2+float(c)*.3)).r-.5)*.10;
    vec2 a=nz(vec2(q.x*.42,q.y*.36-T*.16))-.5;float c1=nz(vec2(q.x*.55+a.x*.7,q.y*.55-T*.34+a.y*.6)).r,c2=nz(vec2(q.x*1.3-a.y*.6,q.y*1.0-T*.62)).g;
    float e=v-L-(slo+wob)*step(L,.985);
    vec2 bu=vec2(q.x*4.5,q.y*4.5-T*1.1);vec2 id=floor(bu);float rr=nz(id*.137).r;vec2 fb=fract(bu)-.5-(rr-.5)*.5;float bub=smoothstep(.20,.14,length(fb))*step(.56,rr);
    if(L>.01&&rd<.99&&e<.10*ell){ // filling: calm and dark, with one bright line on top, so the level shows but nothing says "go"
      float n=.45+(c1-.5)*1.3+k*.55;
#if WAY==2
      vec3 col=ice(n)*1.3+vec3(.10,.35,.55)*bub*.55;vec3 lip=vec3(.25,.70,.95);
#else
      vec3 col=bed(n)+vec3(.5,.12,.02)*bub*.35;vec3 lip=vec3(1.,.40,.05);
#endif
      col*=.55+.45*ell;if(e>-.10*ell){float s=smoothstep(.10*ell,.0,abs(e));col=mix(col,lip*.55,.55*s);col+=lip*.45*smoothstep(.05,.0,abs(e+.09*ell));}
      col+=lip*k*(.45+.7*c2); // a landing bottle stirs it up for a moment
      over(vec4(col,1.));}
    if(rd>.01){ // ready: a roaring, bright fire that fills the chamber
      float n=nz(vec2((q.x+a.x*.3)*.75,q.y*.42-T*1.05)).r;float heat=.92+(n-.5)*1.6+(c2-.5)*.7-.20*v+fl*.5;heat*=.78+.22*ell;
      over(vec4(hot(max(heat,.42))*(1.02+.12*pulse),1.)*rd);
#if WAY==1
      o.rgb+=vec3(.30,.22,.07)*rd*(.6+.4*pulse)*ell;
#endif
    }
    if(bl){ // burning down: blue-white fire over a falling surface
      float lo=BU.z,h1=lo+BU.y*(1.-lo),e2=v-h1-slo*.6;float n=nz(vec2((q.x+a.x*.3)*.75,q.y*.42-T*1.5)).r;float heat=.80+(n-.5)*1.7+(c2-.5)*.7;
      if(v>lo-.02){float fh=.34;float hh=1.05-max(e2,0.)/fh*1.15+(n-.5)*2.2*step(0.,e2);if(e2<0.)over(vec4(cold(max(heat+.35*smoothstep(-.22,.0,e2),.32)),1.));else over(paint(hh,1.));}}
  }
  // metal, glass and paint, lit by what burns
  vec4 fr=pic(S1,b,V);vec3 li=pic(S2,b,V).rgb;li*=li;float fk=.86+.28*nz(vec2(T*.9,.3)).r;vec3 bz=vec3(int(BU.x)==0,int(BU.x)==1,int(BU.x)==2)*JET*step(.001,BU.y);
  float hoop=smoothstep(.060,.040,abs(abs(yf-(y0+.20))-.200))*smoothstep(.98,.95,abs(q.x))*smoothstep(.6,.9,fr.a)*step(-1.03,yf)*step(yf,.80);
#if WAY==1
  float lum=dot(fr.rgb,vec3(.3,.6,.1));fr.rgb=mix(fr.rgb,fr.rgb*vec3(.34,.35,.42),hoop*(1.-rd)); // cold rings are dark iron; a finished one is white-hot
  vec3 hotc=mix(vec3(1.,.50,.06),vec3(1.,.95,.72),smoothstep(.0,.75,lum+.42+.22*pulse+fl));fr.rgb=mix(fr.rgb,hotc*fr.a,hoop*rd*.96);if(bl)fr.rgb=mix(fr.rgb,mix(vec3(.02,.20,.9),vec3(.55,.9,1.),smoothstep(.2,.9,lum))*fr.a,hoop*(.35+.65*BU.y));
#endif
  fr.rgb+=(vec3(1.,.42,.08)*dot(li,LV*.10+RD*.75+FL*.9+K*.25)*1.5+vec3(.08,.45,1.)*dot(li,bz)*2.4)*fk*fr.a*(1.-hoop*.5);
  fr.rgb+=vec3(1.,.93,.75)*fl*fl*.85*step(abs(x),1.)*step(-.05,v)*step(v,1.05)*ell;fr.a=max(fr.a,fl*fl*.6*step(abs(x),1.)*step(-.05,v)*step(v,1.05)*ell);over(fr);
#if WAY==3
  over(pic(S3,b,V));for(int i=0;i<3;i++){vec2 m=q-vec2(-1.13,(-.72+.6*float(i))*.9916-.045);float d=length(m),w=at3(RD,i),f=at3(FL,i),bu=int(BU.x)==i&&BU.y>0.?JET:0.;
    float lens=smoothstep(.185,.170,d);vec3 on=mix(vec3(.05,.85,.12),vec3(.75,1.,.55),smoothstep(.17,.02,length(m-vec2(-.02,.03))));vec3 bc=mix(vec3(.0,.25,.95),vec3(.6,.95,1.),smoothstep(.15,.02,d));
    // while it burns down, the blue drains out of the lamp like a clock
    float ang=atan(m.x,m.y)/6.2832;ang=fract(ang+1.);float pie=smoothstep(BU.y+.01,BU.y-.01,ang);o.rgb=mix(o.rgb,on*(1.+.10*pulse),lens*w);o.rgb=mix(o.rgb,mix(vec3(.01,.03,.12),bc,pie),lens*bu);
    glow(vec3(.12,1.,.22),(exp(-pow(max(d-.17,0.)*mix(8.,4.5,f),1.3))*(.62+.18*pulse)*w+f*.5*exp(-d*d*6.))*smoothstep(.15,.19,d));glow(vec3(.05,.4,1.),exp(-max(d-.17,0.)*10.)*bu*.5*step(.17,d));}
#endif
  // nozzle: a pilot light when a boost is ready, a blue roar while it runs
  vec2 z=q-vec2(0.,1.40);float pl=READY*(1.-JET)*(.30+.04*sin(T*9.)+.25*KICK);if(pl>.03)over(paint(tongue(z,pl,.10,.7),0.));
  if(JET>.02){float ln=(.45+.75*BU.y)*JET;glow(vec3(.05,.4,1.),exp(-dot(z-vec2(0,.35),z-vec2(0,.35))*4.)*.6*JET);float h=tongue(z,ln,.27,.2);h+=.18*(.5+.5*sin(z.y*26.-T*50.))*smoothstep(.10,.0,abs(z.x))*step(0.,z.y)*sat(1.-z.y/ln);over(paint(h,1.));}
  glow(vec3(1.,.75,.25),exp(-pow((r-.9-PARTY*3.2)*5.,2.))*sat(1.-PARTY*1.7)*.8);
}
void main(){body();vec2 e=smoothstep(vec2(1.),vec2(.88),abs(E));o*=e.x*e.y;}`;

/** draws any of the four into one shared WebGL canvas. pics: name -> image */
class BottlePainter {
  constructor(pics, W = 1400, H = 1500) {
    const c = this.canvas = document.createElement('canvas'); c.width = W; c.height = H; const gl = this.gl = c.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); if (!gl) throw Error('This page needs WebGL 2');
    const tex = (src, flip) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, flip); if (src instanceof Uint8Array) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, src); else { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); for (const a of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, a, gl.CLAMP_TO_EDGE); } gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, flip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); return t; };
    this.tex = ['plate', 'stFront', 'stLight', 'lamps'].map(k => tex(pics[k], true)); this.noise = tex(noiseTile(), false); this.p = {}; for (const id in WAYS) this.p[id] = this._prog(LIB.replace('precision highp float;', `precision highp float;precision highp int;\n#define WAY ${WAYS[id].way}\n`) + BOTTLE_FS);
  }
  _prog(fs) { const gl = this.gl, p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); const u = {}; for (const k of ['X', 'N', 'S0', 'S1', 'S2', 'S3', 'T', 'KICK', 'PRESS', 'READY', 'JET', 'PARTY', 'K', 'G', 'LV', 'RD', 'FL', 'BU']) u[k] = gl.getUniformLocation(p, k); return { p, u }; }
  /** leaves the picture in the canvas' lower left corner, w x h pixels */
  draw(id, m, w, h, t) {
    const gl = this.gl, { p, u } = this.p[id]; gl.viewport(0, 0, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(p); gl.uniform4f(u.X, ...WAYS[id].box);
    [this.noise, ...this.tex].forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(i ? u['S' + (i - 1)] : u.N, i); });
    const part = m.bi < 0 ? 0 : Math.min(m.lv[m.bi], 1 - .5 * m.left); gl.uniform1f(u.T, t % 600); gl.uniform1f(u.KICK, m.kick); gl.uniform1f(u.PRESS, clamp(Math.max(m.press, m.held ? 1 : 0))); gl.uniform1f(u.READY, m.ready ? 1 : 0); gl.uniform1f(u.JET, m.jet); gl.uniform1f(u.PARTY, m.party); for (const [k, a] of [['K', m.k], ['LV', m.lv], ['RD', m.rd], ['FL', m.fl]]) gl.uniform3f(u[k], ...a); gl.uniform4f(u.BU, m.bi, m.left, part, 0); gl.uniform4f(u.G, ...PLACE[WAYS[id].way], 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
