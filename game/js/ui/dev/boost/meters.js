// The four boost meters: rules (Meter), live fire (one small shader each) and what flies in. No DOM. Lengths are in "buttons": 1 = half the boost button's width.
export const BOTTLES = 9, PER = 3, BOOST_T = 2.7, FLY = .45;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** What the meter shows. Everything is counted in bottles, 0-9; three make a boost. Feed it add(n) and boost(); step(dt) every frame. */
export class Meter {
  constructor() { this.reset(); }
  reset() { this.q = 0; this.o = 0; this.v = 0; this.left = 0; this.k = [0, 0, 0]; this.kick = 0; this.jet = 0; this.press = 0; this.party = 9; this.t = 0; this.sparks = []; this.wake = 0; this.queue = []; this.hot = 0; }
  get ready() { return Math.floor(this.q / PER); }
  get boosting() { return this.left > 0; }
  add(n = 1, tip) { // several can land within half a second: each gets its own jump, and the jumps stack up to a limit
    const was = this.q; this.q = Math.min(BOTTLES, this.q + n); const got = this.q - was, trick = n >= PER;
    if (!got) { for (let i = 0; i < 3; i++) this.k[i] = Math.min(1.3, this.k[i] + (trick ? .9 : .4)); this.kick = Math.min(1.2, this.kick + .4); this.burst(tip, trick ? 26 : 8); if (trick) this.party = 0; return 0; } // already full: the fire still says thank you
    const c = Math.min(2, Math.ceil(this.q / PER - 1e-6) - 1), lit = Math.floor(this.q / PER) > Math.floor(was / PER); this.k[c] = Math.min(1.7, this.k[c] + (lit ? 1.25 : .8)); this.v += .7 * got; this.kick = Math.min(1.5, this.kick + (trick ? 1.2 : lit ? .8 : .45)); this.hot = 1;
    if (trick) { this.party = 0; for (let i = 0; i <= c; i++) this.queue.push([this.t + i * .07, i, 1.7]); } this.burst(tip, trick ? 44 : lit ? 24 : 12); return got; }
  boost(tip) { if (this.q < PER || this.left > .75) return false; this.q -= PER; this.o = Math.max(0, this.o - 1); this.v = 0; this.left = 1; this.press = 1; this.kick = 1.2; this.burst(tip, 26, true); return true; }
  burst(at, n, blue = false) { if (!at) return; for (let i = 0; i < n; i++) { const a = Math.PI * (.08 + .84 * Math.random()), s = .8 + 3.4 * Math.random() ** 1.5; this.sparks.push({ x: at[0] + (Math.random() - .5) * .2, y: at[1] + (Math.random() - .5) * .12, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 1.1, t: 0, life: .3 + .5 * Math.random(), size: .4 + Math.random(), blue }); } if (this.sparks.length > 140) this.sparks.splice(0, this.sparks.length - 140); }
  step(dt, tip) {
    this.t += dt; const goal = this.q / PER; for (let n = 0; n < 2; n++) { const h = dt / 2; this.v += ((goal - this.o) * 330 - this.v * 19) * h; this.o += this.v * h; } this.o = clamp(this.o, 0, 3);
    if (this.left > 0) { this.left = Math.max(0, this.left - dt / BOOST_T); if (Math.random() < dt * 22 && tip) this.sparks.push({ x: tip[0], y: tip[1] + .3, vx: (Math.random() - .5) * 1.4, vy: .8 + Math.random() * 1.7, t: 0, life: .3 + Math.random() * .3, size: .1 + .5 * Math.random(), blue: true }); }
    this.queue = this.queue.filter(([t, i, a]) => this.t < t || (this.k[i] = Math.max(this.k[i], a), false)); for (let i = 0; i < 3; i++) this.k[i] *= Math.exp(-dt * 3.4); this.kick *= Math.exp(-dt * 5); this.hot *= Math.exp(-dt * 4); this.party += dt;
    const J = this.left > 0 ? 1 : 0; this.jet += (J - this.jet) * Math.min(1, dt * (J ? 16 : 9)); this.press = Math.max(0, this.press - dt * 5.5); this.wake += ((this.q || this.left > 0 ? 1 : 0) - this.wake) * Math.min(1, dt * 9);
    for (const s of this.sparks) { s.t += dt; s.vy -= 2.6 * dt; s.vx *= 1 - 1.6 * dt; s.x += s.vx * dt; s.y += s.vy * dt; } this.sparks = this.sparks.filter(s => s.t < s.life);
  }
}

const TILT = .16, TURN = { wide: .42, up: 0 }, B_S = .86, rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
const BAR = { wide: [-2.14, -.04, .89], up: [0, 1.31, 1.10] }, BOT = { wide: [0, .14, .86], up: [0, .20, .86] };
/** box: what the picture covers [middle x, middle y, half width, half height]; tip(level 0-3): where a bottle lands and the fire's edge is */
export const DESIGNS = {
  A: { name: 'Blaze Bar', box: { wide: [-1.30, .40, 2.50, 1.60], up: [0, 1.06, 1.75, 2.36] }, tip: (l, L) => { const [x, y, s] = BAR[L], c = Math.min(2, Math.floor(l)), u = l - c; return [x + s * (c * .8 - .8 - .365 + .73 * u), y + s * .12]; } },
  B: { name: 'Fire Bottle', box: { wide: [-.12, .72, 1.5, 2.3], up: [-.12, .78, 1.5, 2.3] }, tip: (l, L) => { const [x, y, s] = BOT[L], p = rot(0, -.88 + .55 * l, TILT); return [x + p[0] * s, y + p[1] * s]; } },
  C: { name: 'Triple Pipes', box: { wide: [-.62, .68, 2.2, 1.95], up: [0, .74, 2.2, 1.9] }, tip: (l, L) => { const i = Math.min(2, Math.floor(l)), a = [.80, 0, -.80][i] + TURN[L]; return [-Math.sin(a) * 1.42, Math.cos(a) * 1.42]; } },
  D: { name: 'Little Dragon', box: { wide: [-.62, .42, 2.1, 1.72], up: [-.30, .42, 2.1, 1.72] }, tip: l => { const a = [2.12, 1.50, .90][Math.min(2, Math.floor(l))]; return [.04 + Math.cos(a) * .85, .20 + Math.sin(a) * .85]; } },
};

const LIB = `#version 300 es
precision highp float; in vec2 p,E; out vec4 o; uniform sampler2D N,S0,S1,S2,S3,S4,S5; uniform float T,O,B,KICK,PRESS,READY,JET,WAKE,PARTY,PX; uniform vec3 K; uniform vec4 G; /* layout numbers */
#define sat(x) clamp(x,0.,1.)
vec2 nz(vec2 u){return texture(N,u).rg;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
// fire colours by heat. Orange: burnt red > orange > yellow > white. Blue: indigo > cobalt > cyan > white. Opaque in the middle, so it reads on a bright beach too
vec3 hot(float h){vec3 c=mix(vec3(.60,.03,.0),vec3(1.,.20,.01),smoothstep(.0,.20,h));c=mix(c,vec3(1.,.47,.01),smoothstep(.18,.48,h));c=mix(c,vec3(1.,.78,.10),smoothstep(.45,.80,h));return mix(c,vec3(1.,.97,.66),smoothstep(.80,1.18,h));}
vec3 cold(float h){vec3 c=mix(vec3(.05,.03,.50),vec3(.03,.16,1.),smoothstep(.0,.22,h));c=mix(c,vec3(.0,.42,1.),smoothstep(.2,.52,h));c=mix(c,vec3(.12,.80,1.),smoothstep(.50,.85,h));return mix(c,vec3(.88,1.,1.),smoothstep(.88,1.22,h));}
vec4 paint(float h,float b){float a=smoothstep(.0,.10,h);vec3 c=mix(hot(h),cold(h),b);float rim=smoothstep(-.16,.0,h)*(1.-a);return vec4(c*a+mix(vec3(.10,.01,.0),vec3(.0,.01,.12),b)*rim*.55,a+rim*.55);}
void over(vec4 s){o=s+o*(1.-s.a);}
void glow(vec3 c,float k){o.rgb+=c*k;o.a+=k*.35*(1.-o.a);}
vec4 pic(sampler2D s,vec2 q,vec4 v){vec2 u=(q-v.xy)/v.zw*.5+.5,e=smoothstep(vec2(.5),vec2(.485),abs(u-.5));return texture(s,u)*e.x*e.y;}
// one tongue of fire: q.y along it, base at 0
float tongue(vec2 q,float len,float w,float s){float v=q.y/len;if(v<-.25||v>1.6)return -1.;vec2 a=nz(vec2(s,q.y*.22-T*.62))-.5;q.x+=a.x*w*2.1*sat(v)+a.y*w*.8*sat(v);
  float n=nz(vec2(q.x*.42/max(w,.05)*.30+s*1.7,q.y*.34-T*1.15)).r,m=nz(vec2(q.x*1.1+s,q.y*.75-T*1.9)).g;float f=(n*.62+m*.38-.5)*2.;
  float pr=w*1.75*pow(sat(v+.10),.42)*pow(sat(1.12-v),.85);float h=1.12-abs(q.x)/max(pr,.001)-.30*v+f*(.30+.95*sat(v));return min(h,min((v+.12)*9.,(1.12-v)*6.));}
vec3 lightOf(vec3 L,vec3 a,float b,float who){return L*L;}
`;
const BODY = {
  A: `
float cellK(int i){return i==0?K.x:i==1?K.y:K.z;}
void body(){o=vec4(0);vec2 b=(p-G.xy)/G.z;float sq=1.+KICK*.05;b/=vec2(2.-sq,sq);vec2 q=vec2(b.x-b.y*.18,b.y);
  // x -> level: each window is one boost, each third of a window one bottle
  float c=clamp(floor(q.x/.8+.5),-1.,1.),lx=(q.x-c*.8+.365)/.73,u=c+1.+sat(lx),top=min(O+B,3.);
  vec3 lv=vec3(sat(O),sat(O-1.),sat(O-2.)),bv=vec3(sat(top),sat(top-1.),sat(top-2.))-lv;vec4 V=vec4(0,0,1.52,.56);
  float near=exp(-pow(max(abs(q.y-.30)-.10,0.)*2.6,2.));vec3 nx=exp(-pow((vec3(-.8,0,.8)-q.x)*2.1,vec3(2.)));glow(vec3(1.,.34,.04),dot(nx,smoothstep(.9,1.,lv)*.5+lv*.12+K*.45)*near*.75);glow(vec3(.05,.35,1.),dot(nx,bv)*near*.95);
  over(pic(S0,b,V));
  // inside the glass
  if(abs(q.y+.005)<.30&&abs(q.x)<1.17){vec2 w=nz(vec2(q.x*.55,q.y*.6-T*.5))-.5;float e=u+w.x*.12+.10*(q.y+.05);float lit=smoothstep(.03,-.03,e-O)*step(.01,O),blu=smoothstep(.03,-.03,e-top)*step(.004,B)*(1.-lit);
    float v=(q.y+.28)/.56;vec2 g=q+vec2(w.x*.35*v,0);float n=nz(vec2(g.x*.62,g.y*.42-T*.85)).r,m=nz(vec2(g.x*1.5+.4,g.y*.95-T*1.6)).g;float h=.80-.42*v+((n*.62+m*.38)-.5)*2.1*(.45+.55*v);h=max(h,.10);
    float tipx=exp(-pow((e-(B>0.?top:O))*8.,2.))*step(.01,top);h+=tipx*(B>0.?.42:.20)+cellK(int(c)+1)*.30*lit;vec3 col=mix(hot(h),cold(h),blu/max(lit+blu,.001));over(vec4(col,1.)*(lit+blu));
    float ember=smoothstep(.05,.0,abs(q.y+.235))*smoothstep(.48,.75,nz(vec2(q.x*2.4,-T*.4)).r)*(1.-lit)*(1.-blu);over(vec4(vec3(.95,.20,.02),1.)*ember*.75);
    glow(vec3(1.,.35,.05),lit*0.+(1.-lit)*(1.-blu)*exp(-max(e-O,0.)*7.)*step(.01,O)*.35);}
  vec4 fr=pic(S1,b,V);vec3 L=pic(S2,b,V).rgb;L*=L;float fl=.86+.28*nz(vec2(T*.9,.3)).r;fr.rgb*=.82+.18*sat(top);fr.rgb+=(vec3(1.,.42,.08)*dot(L,lv*.45+smoothstep(.93,1.,lv)*.35+K*.9)*1.5+vec3(.08,.45,1.)*dot(L,bv)*2.3)*fl*fr.a;over(fr);
  // on top: every bottle lights one small flame; three of them join into one tall fire
  if(q.y>.12&&q.y<2.2){float H=-1.,HB=-1.;for(int i=0;i<3;i++){float x=q.x-(float(i)-1.)*.8;if(abs(x)>.62)continue;float f=lv[i],bl=bv[i],k=cellK(i)*(G.w<.9?.6:1.),full=smoothstep(.95,1.,f);
      for(int j=0;j<3;j++){float s=float(j)-1.,on=smoothstep(float(j)*.333+.12,float(j)*.333+.30,f),sd=float(i)*.37+float(j)*.23+.11;vec2 z=vec2(x-s*mix(.24,.195,full),q.y-.31);
        float ln=mix(.28+.05*sin(T*7.+sd*40.),j==1?.86:.50,full)*G.w*on+k*mix(.46,j==1?.42:.28,full)*on;if(ln>.06)H=max(H,tongue(z,ln,mix(.095,j==1?.205:.145,full)+.02*k,sd));
        if(bl>.01){float bo=smoothstep(float(j)*.333,float(j)*.333+.22,f+bl)*smoothstep(-.10,.10,float(j)*.333+.25-f);float lb=G.w*(j==1?1.02:.66)*(.55+.45*bl)*bo+.05*sin(T*37.+sd*30.);if(bo>.05)HB=max(HB,tongue(z,lb,(j==1?.20:.15)*(.6+.4*bo),sd+.4));}}}
    if(H>-.16)over(paint(H,0.));if(HB>-.16)over(paint(HB,1.));}
  // the button
  float r=length(p),hal=exp(-pow(max(r-.93,0.)*5.,1.2));vec4 V2=vec4(0,0,1.08,1.08);glow(mix(vec3(1.,.45,.05),vec3(.1,.55,1.),JET),hal*(READY*(.30+.16*sin(T*5.5))+JET*.55+KICK*.25)*step(.9,r));
  over(pic(S3,p,V2));vec2 dd=p/(1.-.10*PRESS);dd.y+=.03*PRESS;vec4 dm=pic(S4,dd,V2);float lum=dot(dm.rgb,vec3(.3,.6,.1)),aw=max(READY,JET);dm.rgb=mix(vec3(lum)*vec3(.50,.52,.62),dm.rgb*(1.+.22*KICK+.10*sin(T*5.5)*READY),.18+.82*aw);dm.rgb*=1.-.25*PRESS;
  dm.rgb+=smoothstep(.045,.0,abs(r-.675))*mix(vec3(1.,.42,.02)*READY*(.45+.35*sin(T*5.5)),vec3(.1,.6,1.)*1.2,JET)*dm.a;over(dm);
  glow(vec3(1.,.75,.25),exp(-pow((r-.9-PARTY*3.2)*5.,2.))*sat(1.-PARTY*1.7)*.8);
}`,
  B: `
void body(){o=vec4(0);vec2 b=(p-G.xy)/G.z;b/=1.+vec2(-.05,.05)*KICK*sin(T*30.)*.6;b=mix(b,b/vec2(1.04,.95)+vec2(0,-.05),PRESS);vec2 q=rot(-${TILT})*b;vec4 V=vec4(0,.1,1.22,1.72);
  float top=min(O+B,3.);vec3 lv=vec3(sat(O),sat(O-1.),sat(O-2.)),bv=vec3(sat(top),sat(top-1.),sat(top-2.))-lv;
  float body=sat(1.-length(max(abs(q-vec2(0,-.05))-vec2(.55,.9),0.))*2.4);glow(vec3(1.,.36,.05),body*body*(.10*O+.35*KICK)*.8);glow(vec3(.05,.4,1.),body*body*JET*.55);
  over(pic(S0,b,V));
  // liquid fire. The surface stays level while the bottle leans, and sloshes when a bottle lands
  float x=q.x/.655,ell=sqrt(sat(1.-x*x)),slo=-tan(${TILT})*0.+(.10*sin(T*2.1)+KICK*.42*sin(T*17.))*.45;float ys=-.905+.553*top+q.x*(.16+slo)+(nz(vec2(q.x*.5+T*.15,T*.2)).r-.5)*.10*sat(top*4.);
  float yo=-.905+.553*O+q.x*.16+(nz(vec2(q.x*.8+T*.2,T*.33)).g-.5)*.22;
  float in_=step(abs(x),1.)*step(-.905-.10*ell-.05,q.y)*step(q.y,.80);
  if(top>.004&&in_>.5){float lo=ys-.115*ell,hi=ys+.115*ell;
    // fire standing on the surface, inside the glass
    float fh=.13+.20*KICK+.03*JET;vec2 g=vec2(q.x,q.y-ys);vec2 w=nz(vec2(g.x*.6,g.y*.5-T*.6))-.5;float n=nz(vec2((g.x+w.x*.3)*.75,g.y*.35-T*1.15)).r;float h=1.05-g.y/fh*1.1+(n-.5)*2.3-pow(abs(x),6.);h=min(h,(g.y+.13)*8.);if(q.y>ys-.05)over(paint(h*step(q.y,.76),JET));
    if(q.y<lo+.01){vec2 a=nz(vec2(q.x*.42,q.y*.36-T*.16))-.5;float c1=nz(vec2(q.x*.55+a.x*.7,q.y*.5-T*.30+a.y*.6)).r,c2=nz(vec2(q.x*1.3-a.y*.6,q.y*1.0-T*.52)).g;float heat=.46+(c1-.5)*1.5+(c2-.5)*.7;heat*=.55+.55*ell;heat+=.38*smoothstep(.16,.0,lo-q.y);
      float bl=smoothstep(-.05,.05,q.y-yo)*step(.004,B);vec3 c=mix(hot(max(heat,.06)),cold(max(heat,.06)),bl);vec2 bu=vec2(q.x*4.5,q.y*4.5-T*2.2);vec2 id=floor(bu);float rr=nz(id*.137).r;vec2 fb=fract(bu)-.5-(rr-.5)*.5;float bub=smoothstep(.20,.15,length(fb))*step(.56,rr);c+=bub*.28;over(vec4(c,1.));
      float seam=exp(-pow((q.y-yo)*16.,2.))*step(.004,B)*step(.03,O);glow(vec3(1.),seam*.35);}
    else if(q.y<hi){float e=(q.y-ys)/max(.115*ell,.001);vec3 c=mix(vec3(1.,.86,.36),vec3(.45,.93,1.),step(.004,B));c*=.86+.25*nz(vec2(q.x*.9+T*.12,q.y*2.6)).r+.12*smoothstep(-.4,-1.,e);over(vec4(min(c,vec3(1)),1.)*sat(.92-.75*sat(h)));}}
  vec4 fr=pic(S1,b,V);vec3 L=pic(S2,b,V).rgb;L*=L;float fl=.86+.28*nz(vec2(T*.9,.3)).r;float hush=max(sat(O*3.),JET);fr.rgb*=.86+.14*hush;fr.rgb+=(vec3(1.,.42,.08)*dot(L,lv*.55+K*.8)*1.5+vec3(.08,.45,1.)*(dot(L,bv)*1.6+dot(L,vec3(0,.1,.6))*JET))*fl*fr.a;over(fr);
  // nozzle: a pilot light when a boost is ready, a blue roar while it runs
  vec2 z=q-vec2(0.,1.46);float pl=READY*(1.-JET)*(.40+.05*sin(T*9.)+.35*KICK);if(pl>.03)over(paint(tongue(z,pl,.10,.7),0.));
  if(JET>.02){float ln=(.50+.85*B)*JET;glow(vec3(.05,.4,1.),exp(-dot(z-vec2(0,.35),z-vec2(0,.35))*4.)*.6*JET);float h=tongue(z,ln,.25,.2);float sh=.5+.5*sin(z.y*26.-T*50.);h+=.18*sh*smoothstep(.10,.0,abs(z.x))*step(0.,z.y)*sat(1.-z.y/ln);over(paint(h,1.));}
  float r=length(p-G.xy);glow(vec3(1.,.75,.25),exp(-pow((r-.9-PARTY*3.2)*5.,2.))*sat(1.-PARTY*1.7)*.8);
}`,
  C: `
void body(){o=vec4(0);float r=length(p);vec4 V=vec4(0,.2,2.,1.75);float jig=(KICK*.03+JET*.012)*sin(T*70.);vec2 b=p*(1.-KICK*.03)+vec2(jig,-jig);
  vec3 lv=vec3(sat(O),sat(O-1.),sat(O-2.));float c=floor(O+.02),bi=min(c,2.);vec3 is=vec3(0,1,2),bv=B>0.?vec3(1.-min(abs(is-bi),1.)):vec3(0);vec3 full=smoothstep(.93,1.,lv);
  vec3 gl=vec3(0);vec2 dir[3];for(int i=0;i<3;i++){float a=(i==0?.80:i==1?0.:-.80)+G.x;dir[i]=vec2(-sin(a),cos(a));}
  for(int i=0;i<3;i++){vec2 m=p-dir[i]*1.62;float d=exp(-dot(m,m)*4.5);glow(vec3(1.,.36,.05),d*(.5*full[i]+.35*K[i]));glow(vec3(.05,.4,1.),d*bv[i]*.95);}
  vec4 fr=pic(S0,b,V);vec3 L=pic(S1,b,V).rgb;L*=L;float fl=.86+.28*nz(vec2(T*.9,.3)).r;
  // the metal itself heats up from the button outwards: this is the part charge
  float lum=dot(fr.rgb,vec3(.3,.6,.1));for(int i=0;i<3;i++){float al=dot(b,dir[i]),ac=dot(b,vec2(dir[i].y,-dir[i].x));if(abs(ac)<.34&&al>.5){float s=(al-.74)/.66,f=lv[i];float n=(nz(vec2(ac*.8+float(i)*.3,al*.6-T*.25)).r-.5)*.12;float e=f-s*.98+.04+n*step(f,.97);float ht=smoothstep(-.10,.05,e)*step(.01,f);float tip=exp(-e*e*70.)*step(.01,f)*step(f,.97);vec3 hc=mix(vec3(1.,.10,.0),vec3(1.,.55,.05),sat(e*2.+K[i]*.5));hc=mix(hc,vec3(1.,.9,.45),tip*.8+sat(K[i]*.35));vec3 hm=fr.rgb*vec3(1.25,.42,.16)+hc*fr.a*(.16+.30*(full[i]>.5?sat(s):1.-.5*sat(s))+tip*.45+K[i]*.12)+pow(lum,3.)*vec3(.6,.5,.35)*fr.a;fr.rgb=mix(fr.rgb,hm,ht*.94);
     float bh=bv[i]*smoothstep(-.12,.08,B*1.05-(1.-s)*.0-s*.98+.05);fr.rgb=mix(fr.rgb,fr.rgb*vec3(.20,.62,1.3)+vec3(.0,.22,.65)*fr.a*.6+pow(lum,3.)*fr.a*.4,bh*.9*(1.-ht));}}
  fr.rgb+=(vec3(1.,.42,.08)*dot(L,full*.8+K*.9)*1.5+vec3(.08,.45,1.)*dot(L,bv)*2.4)*fl*fr.a;over(fr);
  for(int j=0;j<3;j++){int i=j==1?2:j==2?1:0;vec2 z=p-dir[i]*(1.43);z=vec2(dot(z,vec2(dir[i].y,-dir[i].x)),dot(z,dir[i]));z.x+=.0;
    float f=lv[i];float ln=full[i]*.80+K[i]*.40+(f>.02&&full[i]<.5?.16+.10*f:0.);if(ln>.05&&bv[i]<.5)over(paint(tongue(z,ln,.11+.105*full[i]+.03*K[i],float(i)*.31+.1),0.));
    if(bv[i]>.5&&JET>.02){float lb=(.50+.85*B)*JET;float h=tongue(z,lb,.25,float(i)*.31+.5);h+=.18*(.5+.5*sin(z.y*26.-T*50.))*smoothstep(.10,.0,abs(z.x))*step(0.,z.y)*sat(1.-z.y/lb);over(paint(h,1.));}}
  float hal=exp(-pow(max(r-.80,0.)*5.,1.2));glow(mix(vec3(1.,.35,.05),vec3(.1,.55,1.),JET),hal*(READY*(.25+.14*sin(T*5.5))+JET*.45)*step(.78,r));
  vec4 V2=vec4(0,0,1.08,1.08);over(pic(S2,p,V2));vec2 dd=p/(1.-.10*PRESS);vec4 dm=pic(S3,dd,V2);float l2=dot(dm.rgb,vec3(.3,.6,.1)),aw=max(READY,JET);dm.rgb=mix(vec3(l2)*vec3(.62,.55,.60),dm.rgb*(1.+.25*KICK+.09*sin(T*5.5)*READY),.22+.78*aw);dm.rgb*=1.-.25*PRESS;over(dm);
  glow(vec3(1.,.75,.25),exp(-pow((r-.9-PARTY*3.2)*5.,2.))*sat(1.-PARTY*1.7)*.8);
}`,
  D: `
void body(){o=vec4(0);vec4 V=vec4(.05,.12,1.36,1.36);float ang=(G.w<.9?.30:.14)*JET+.10*sat(KICK)*sin(T*16.)+.03*sin(T*1.7)*WAKE;vec2 pv=vec2(0,-.55);vec2 b=rot(ang)*p-pv;b/=vec2(1.-.05*sin(KICK*3.),1.+.07*sin(KICK*3.)+.012*sin(T*2.4));b*=1.+.07*PRESS;b+=pv;
  vec3 lv=vec3(sat(O),sat(O-1.),sat(O-2.));float bi=min(floor(O+.02),2.);vec3 bv=B>0.?vec3(1.-min(abs(vec3(0,1,2)-bi),1.)):vec3(0);vec3 full=smoothstep(.93,1.,lv);float r=length(p);
  float hal=exp(-pow(max(r-.95,0.)*4.,1.2));glow(mix(vec3(1.,.42,.05),vec3(.1,.55,1.),JET),hal*(READY*(.30+.14*sin(T*5.5))+JET*.55)*step(.9,r));
  vec2 dir[3];float an[3]=float[3](2.12,1.50,.90);for(int i=0;i<3;i++){dir[i]=vec2(cos(an[i]),sin(an[i]));vec2 m=b-vec2(.04,.20)-dir[i]*1.05;float d=exp(-dot(m,m)*6.);glow(vec3(1.,.36,.05),d*(.55*full[i]+.4*K[i]));glow(vec3(.05,.4,1.),d*bv[i]*B*.8);}
  float roar=smoothstep(.35,.65,JET),slp=1.-smoothstep(.35,.65,WAKE);vec4 a=pic(S1,b,V),s=pic(S0,b,V),q=pic(S2,b,V);vec4 fr=mix(mix(a,s,slp),q,roar);float lum=dot(fr.rgb,vec3(.3,.6,.1));fr.rgb=mix(fr.rgb,vec3(lum)*vec3(.62,.70,.86)*.85,slp*.55);
  vec3 L=mix(pic(S3,b,V).rgb,pic(S4,b,V).rgb,roar);L*=L;float fl=.86+.28*nz(vec2(T*.9,.3)).r;vec3 w=full*.8+lv*.25+K*.9;w.x*=1.-roar;fr.rgb+=(vec3(1.,.42,.08)*dot(L,w)*.75+vec3(.08,.45,1.)*(L.r*roar*1.5+dot(L.gb,bv.yz)*1.5))*fl*fr.a;over(fr);
  for(int j=0;j<3;j++){int i=j==0?0:j==1?2:1;vec2 z=b-vec2(.04,.20)-dir[i]*.74;z=vec2(dot(z,vec2(dir[i].y,-dir[i].x)),dot(z,dir[i]));float f=lv[i],pt=f>.02&&full[i]<.5?1.:0.;float ln=full[i]*.66+K[i]*.34+pt*(.17+.20*f);
    if(f>.02){float em=exp(-dot(z*vec2(1.,2.2),z*vec2(1.,2.2))*60.);glow(vec3(1.,.4,.05),em*.8);}if(ln>.05&&bv[i]<.5)over(paint(tongue(z,ln,.075+.075*full[i]+.03*K[i]+pt*.04*f,float(i)*.31+.1),0.));
    if(bv[i]>.5)over(paint(tongue(z,.14+.62*B,.06+.10*B,float(i)*.31+.5),1.));}
  if(JET>.02){vec2 m=vec2(-.70,-.16);float A=2.80;vec2 d=vec2(cos(A),sin(A)),z=b-m;z=vec2(dot(z,vec2(d.y,-d.x)),dot(z,d));float ln=(.70+1.05*B)*JET;glow(vec3(.05,.4,1.),exp(-dot(z-vec2(0,.5),z-vec2(0,.5))*2.6)*.6*JET);float h=tongue(z,ln,.13+.22*sat(z.y/ln+.25),.2);h+=.2*(.5+.5*sin(z.y*22.-T*50.))*smoothstep(.12,.0,abs(z.x))*step(0.,z.y)*sat(1.-z.y/ln);over(paint(h,1.));}
  glow(vec3(1.,.75,.25),exp(-pow((r-.95-PARTY*3.2)*5.,2.))*sat(1.-PARTY*1.7)*.8);
}`,
};
const PICS = { A: () => ['barBack', 'barFront', 'barLight', 'ringA', 'domeA'], B: () => ['botBack', 'botFront', 'botLight'], C: L => L === 'up' ? ['pipesUp', 'pipesUpL', 'ringC', 'domeC'] : ['pipesWide', 'pipesWideL', 'ringC', 'domeC'], D: () => ['drgSleep', 'drgAwake', 'drgRoar', 'drgAwakeL', 'drgRoarL'] };
const VS = `#version 300 es
uniform vec4 X; out vec2 p,E; void main(){vec2 v=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(v,0,1);p=X.xy+v*X.zw;E=v;}`;

/** draws any design at any size into one shared WebGL canvas. pics: name -> image */
export class Painter {
  constructor(pics, W = 1400, H = 1400) {
    const c = this.canvas = document.createElement('canvas'); c.width = W; c.height = H; const gl = this.gl = c.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!gl) throw Error('This page needs WebGL 2');
    this.tex = {}; for (const [k, im] of Object.entries(pics)) { const t = this.tex[k] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b); }
    const n = this.noise = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, n); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noiseTile()); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    this.p = {}; for (const id of Object.keys(DESIGNS)) this.p[id] = this._prog(LIB + BODY[id] + 'void main(){body();vec2 e=smoothstep(vec2(1.),vec2(.88),abs(E));o*=e.x*e.y;}');
  }
  _prog(fs) { const gl = this.gl, p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); const u = {}; for (const k of ['X', 'N', 'S0', 'S1', 'S2', 'S3', 'S4', 'S5', 'T', 'O', 'B', 'KICK', 'PRESS', 'READY', 'JET', 'WAKE', 'PARTY', 'K', 'G']) u[k] = gl.getUniformLocation(p, k); return { p, u }; }
  /** leaves the picture in the canvas' lower left corner, w x h pixels */
  draw(id, m, layout, w, h, t) {
    const gl = this.gl, { p, u } = this.p[id], box = DESIGNS[id].box[layout]; gl.viewport(0, 0, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(p); gl.uniform4f(u.X, ...box);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.noise); gl.uniform1i(u.N, 0); PICS[id](layout).forEach((k, i) => { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, this.tex[k]); gl.uniform1i(u['S' + i], i + 1); });
    gl.uniform1f(u.T, t % 600); gl.uniform1f(u.O, m.o < .02 ? 0 : m.o); gl.uniform1f(u.B, m.left); gl.uniform1f(u.KICK, m.kick); gl.uniform1f(u.PRESS, clamp(Math.max(m.press, m.held ? 1 : 0))); gl.uniform1f(u.READY, m.ready ? 1 : 0); gl.uniform1f(u.JET, m.jet); gl.uniform1f(u.WAKE, m.wake); gl.uniform1f(u.PARTY, m.party); gl.uniform3f(u.K, ...m.k); const g = id === 'A' ? BAR[layout] : id === 'B' ? BOT[layout] : [TURN[layout], 0, 1]; gl.uniform4f(u.G, g[0], g[1], g[2], layout === 'up' ? .84 : 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
/** 256 x 256 seamless clouds in two channels: the only "texture" fire needs */
function noiseTile() {
  const S = 256, out = new Uint8Array(S * S * 4), H = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  for (let c = 0; c < 2; c++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let v = 0, a = .5, f = 4; for (let o = 0; o < 5; o++) { const X = x / S * f, Y = y / S * f, i = Math.floor(X), j = Math.floor(Y), u = X - i, w = Y - j, s = u * u * (3 - 2 * u), t = w * w * (3 - 2 * w), g = (a, b) => H((i + a) % f, (j + b) % f, c * 17 + o); v += a * ((g(0, 0) * (1 - s) + g(1, 0) * s) * (1 - t) + (g(0, 1) * (1 - s) + g(1, 1) * s) * t); a *= .5; f *= 2; } out[(y * S + x) * 4 + c] = Math.max(0, Math.min(255, ((v / .97 - .5) * 1.7 + .5) * 255)); }
  for (let i = 3; i < out.length; i += 4) out[i] = 255; return out;
}
