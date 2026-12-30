// Splatted ground: sand / grass / jungle floor / limestone with baked detail textures. The shader first works out WHAT is under the
// pixel, then samples only those layers and only the rock faces that point at you, so most pixels cost 6-10 texture reads.
import * as THREE from 'three';
import { AMB } from './batch.js';
export function bakeGround(B, q) {
  const S = q === 'low' ? 512 : 1024, T = {};
  // limestone: uneven beds split by staggered joints, every block with its own tone and relief, then chipped, pitted and streaked
  T.rock = B.tex(S, S, `
float bedY(float i){return (i+.55*(hash21(vec2(mod(i,8.),3.7))-.5))/8.;}
#define OF(q) (.34*(hash21(vec2(mod(q,k),id+seed))-.5))
vec4 blocks(vec2 u,float n,float seed){ // -> crack distance (m-ish), block id, height in bed, bed id
 float y=u.y*8.,i=floor(y); if(u.y<bedY(i))i-=1.; else if(u.y>=bedY(i+1.))i+=1.; float a=bedY(i),b=bedY(i+1.),id=mod(i,8.),k=floor(2.+2.99*hash21(vec2(id,9.1+seed))); float x=u.x*k+hash21(vec2(id,1.3+seed))*7.,j=floor(x),f=x-j;
 float w0=OF(j),w1=1.+OF(j+1.); if(f<w0){j-=1.;w1=w0;w0=OF(j)-1.;}else if(f>w1){j+=1.;w0=w1;w1=2.+OF(j+1.);} float m=mod(j,k);
 float dx=min(f-w0,w1-f)/k*9.,dy=min(u.y-a,b-u.y)*9.; return vec4(min(dx*1.3,dy),hash21(vec2(m*3.1+seed,id*7.7)),(u.y-a)/(b-a),dy); }
vec4 px(vec2 u){ vec2 wp=vec2(fbmP(u,6.,5),fbmP(u+.37,6.,5))-.5; vec2 w=u+wp*vec2(.030,.034); w.y+=.006*sin(u.x*6.2831853*2.); vec4 b=blocks(fract(w),8.,0.);
 float f=fbmP(u+.13,5.,7),g=fbmP(u+.5,40.,4),lam=vn(vec2(2.5,w.y*70.+vn(u*5.,5.)*2.),70.)*.6+vn(vec2(4.5,w.y*150.),150.)*.4;
 float gone=smoothstep(.40,.62,fbmP(u+.71,4.,4)); float wd=mix(.07,.26,fbmP(u+.9,9.,3)); float crack=(1.-smoothstep(0.,wd,b.x+(g-.5)*.10))*mix(1.,.18,gone);
 float round_=smoothstep(0.,.55,b.x+(g-.5)*.1); float pit=smoothstep(.60,.78,fbmP(w+.7,26.,3))*smoothstep(.42,.6,f);
 float h=.18+b.y*.26*(1.-gone*.5)+round_*.16+f*.26+g*.14+lam*.10-crack*.24-pit*.13;
 vec3 a=mix(vec3(.50,.43,.33),vec3(.90,.84,.72),smoothstep(.22,.78,h)); a*=.86+.26*b.y; a=mix(a,vec3(.80,.60,.38),smoothstep(.50,.78,fbmP(u+.27,3.,5))*.42); a=mix(a,vec3(.62,.62,.60),smoothstep(.52,.75,fbmP(u+.63,4.,5))*.40);
 a*=(1.-crack*.52)*(1.-pit*.34)*(.86+.28*g)*(.93+.14*lam); return vec4(sqrt(a),clamp(h,0.,1.)); }`);
  T.rockN = B.normal(T.rock, S / 105);
  T.grass = B.tex(S, S, `vec4 px(vec2 u){ float n=0.; for(int i=0;i<4;i++){vec2 o=u+float(i)*.17; float p=64.+32.*float(i); vec2 r=mod(float(i),2.)<.5?vec2(p,p*.25):vec2(p*.25,p); n=max(n,vn(o*r+vn(o*8.,8.)*5.,p)*(.7+.1*float(i)));} float f=fbmP(u,5.,6),g=fbmP(u+.3,30.,4); float h=n*.6+g*.3+f*.2;
 vec3 a=mix(vec3(.045,.085,.016),vec3(.21,.29,.065),smoothstep(.3,.95,h)); a=mix(a,vec3(.36,.33,.13),smoothstep(.55,.75,f)*.55*n); a=mix(a,vec3(.27,.21,.12),smoothstep(.66,.8,fbmP(u+.6,9.,5))*.6); return vec4(sqrt(a),h);}`);
  T.grassN = B.normal(T.grass, S / 200);
  T.sand = B.tex(S, S, `vec4 px(vec2 u){ float w=fbmP(u,4.,4); float rp=sin((u.y*26.+w*7.+.6*sin(u.x*6.2831853*2.))*6.2831853)*.5+.5; float g=fbmP(u,120.,3),f=fbmP(u+.4,6.,5); float ft=smoothstep(.18,.05,wor(u+w*.02,9.).x)*step(.45,vn(u*9.,9.)); float h=rp*.16*smoothstep(.35,.6,f)+g*.35+f*.5-ft*.2;
 vec3 a=mix(vec3(.62,.50,.35),vec3(.88,.79,.63),smoothstep(.3,.75,h)); a*=.92+.16*g; a=mix(a,vec3(.5,.4,.28),smoothstep(.93,.97,vn(u*260.,260.))*.5); return vec4(sqrt(a),h);}`);
  T.sandN = B.normal(T.sand, S / 260);
  T.noise = B.tex(256, 256, `vec4 px(vec2 u){return vec4(fbmP(u,4.,6),fbmP(u+.31,8.,5),fbmP(u+.73,3.,7),fbmP(u+.13,24.,3));}`);
  T.leafy = B.tex(S / 2, S / 2, `vec4 px(vec2 u){ vec2 c=wor(u,18.),d=wor(u+.3,34.); float h=(1.-c.x)*.6+(1.-d.x)*.4; h*=.55+.7*fbmP(u,5.,5); vec3 a=mix(vec3(.012,.03,.006),vec3(.11,.19,.03),smoothstep(.25,.75,h)); a=mix(a,vec3(.20,.24,.04),step(.7,vn(c*5.+u*18.,18.))*.35); return vec4(sqrt(a),h);}`);
  return T;
}
const GF = `
varying vec3 vWP; varying vec3 vWN; varying vec4 vZ;
uniform sampler2D tRock,tRockN,tGrass,tGrassN,tSand,tSandN,tNoise,tLeafy; uniform float uTime; uniform vec3 uS;
${AMB}
vec3 gWN,gAdd; vec3 DX,DY;
vec4 tg(sampler2D t,vec2 u,vec2 a,vec2 b){return textureGrad(t,u,a,b);}
// one rock scale, sampled only on the faces that matter. k = 1/metres
vec4 rockA(vec3 p,vec3 b,float k){ vec3 q=p*k,a=DX*k,c=DY*k; vec4 r=vec4(0.); if(b.x>.02)r+=b.x*tg(tRock,q.zy,a.zy,c.zy); if(b.z>.02)r+=b.z*tg(tRock,q.xy,a.xy,c.xy); if(b.y>.02)r+=b.y*tg(tRock,q.xz,a.xz,c.xz); return r; }
vec3 rockN(vec3 p,vec3 b,float k,inout float cav){ vec3 q=p*k,a=DX*k,c=DY*k,n=vec3(0.); cav=0.; if(b.x>.02){vec4 t=tg(tRockN,q.zy,a.zy,c.zy);n+=vec3(0.,t.y*2.-1.,t.x*2.-1.)*b.x;cav+=t.b*b.x;} if(b.z>.02){vec4 t=tg(tRockN,q.xy,a.xy,c.xy);n+=vec3(t.x*2.-1.,t.y*2.-1.,0.)*b.z;cav+=t.b*b.z;} if(b.y>.02){vec4 t=tg(tRockN,q.xz,a.xz,c.xz);n+=vec3(t.x*2.-1.,0.,t.y*2.-1.)*b.y;cav+=t.b*b.y;} return n; }
void ground(inout vec3 alb){
 vec3 N=normalize(vWN),p=vWP; float dist=length(cameraPosition-p); DX=dFdx(p); DY=dFdy(p); gAdd=vec3(0.);
 vec4 m2=texture2D(tNoise,p.xz/47.+.3),m3=texture2D(tNoise,p.zx/9.+.6); float far=smoothstep(140.,700.,dist),slope=1.-N.y;
 float wS=smoothstep(.35,.65,vZ.x+(m2.r-.5)*.7+(m3.r-.5)*.35),wJ=smoothstep(.35,.7,vZ.y+(m2.g-.5)*.6);
 float wR=smoothstep(.15,.29,slope+(m2.a-.5)*.18+(m3.b-.5)*.16-vZ.x*.02-vZ.y*(.10+.12*far));
 #ifdef ROCKMESH
 #ifdef BOTH
 if(vZ.x<-.5)
 #endif
 { wS=0.; wJ=smoothstep(.42,.6,m2.g); wR=1.-smoothstep(.70,.88,N.y+(m3.b-.5)*.5+(m3.r-.5)*.3)*smoothstep(3.,7.,p.y); }
 #endif
 vec3 soft=vec3(0.),n=N; float g1a=.5;
 if(wR<.99){ vec2 fn=vec2(0.);
  if(wS<.99){
   if(wJ<.99){ vec4 g1=tg(tGrass,p.xz/5.3,DX.xz/5.3,DY.xz/5.3),m1=texture2D(tNoise,p.xz/310.); float g2=tg(tGrass,p.zx/23.7+.2,DX.zx/23.7,DY.zx/23.7).a; g1a=g1.a; soft=g1.rgb*g1.rgb*mix(.46,1.18,smoothstep(.3,.75,g2))*mix(vec3(.84,1.,.80),vec3(1.42,1.12,.95),smoothstep(.34,.62,m1.r*.6+m2.g*.4)); if(dist<70.)fn=(tg(tGrassN,p.xz/5.3,DX.xz/5.3,DY.xz/5.3).xy*2.-1.)*.9*(1.-smoothstep(40.,70.,dist)); }
   if(wJ>.01){ vec4 l1=tg(tLeafy,p.xz/17.,DX.xz/17.,DY.xz/17.); float l2=tg(tLeafy,p.zx/61.,DX.zx/61.,DY.zx/61.).a; vec3 lf=l1.rgb*l1.rgb*mix(.55,1.55,l2)*mix(vec3(.8,1.,.8),vec3(1.5,1.2,.75),smoothstep(.35,.65,m2.b)); soft=mix(soft,lf,wJ); }
   float dirt=smoothstep(.10,.20,slope+(m3.g-.5)*.1); soft=mix(soft,vec3(.30,.23,.14)*(.5+g1a),dirt*.55);
  }
  if(wS>.01){ vec4 s1=tg(tSand,p.xz/4.1,DX.xz/4.1,DY.xz/4.1); float s2=tg(tSand,p.zx/31.+.4,DX.zx/31.,DY.zx/31.).a; vec3 sd=s1.rgb*s1.rgb*mix(.84,1.12,s2+.2); soft=mix(soft,sd,wS); if(dist<90.)fn=mix(fn,(tg(tSandN,p.xz/4.1,DX.xz/4.1,DY.xz/4.1).xy*2.-1.)*.55*(1.-smoothstep(50.,90.,dist)),wS); }
  if(vZ.z>.01)soft=mix(soft,vec3(.60,.52,.42)*(.8+.4*m3.r)*(.85+.3*g1a),vZ.z);
  n=normalize(N+vec3(fn.x,0.,fn.y)*(1.-vZ.z*.6)); }
 if(wR>.01){ vec3 b=pow(abs(N),vec3(6.)); b/=b.x+b.y+b.z; b=max(b-.08,0.); b/=b.x+b.y+b.z; vec3 pp=p; pp.y+=(m2.r-.5)*2.2; float cav=.5; vec3 rock,rn=N;
  vec4 big=rockA(pp+13.,b,1./38.); 
  if(dist<420.){ vec4 rk=rockA(pp,b,1./9.); rock=rk.rgb*rk.rgb*vec3(.74,.71,.69)*mix(.58,1.16,smoothstep(.25,.70,big.a)); rock=mix(rock,rock*big.rgb*big.rgb*1.75,.5); rn=rockN(pp,b,1./9.,cav)*1.45*(1.-smoothstep(200.,420.,dist)*.6);
   #ifndef LOWQ
   if(dist<60.){ float c2; rn+=rockN(p,b,1./2.3,c2)*.6*(1.-smoothstep(20.,60.,dist)); cav=mix(cav,c2,.3); }
   #endif
   rn=normalize(N+rn); }
  else { vec4 hg=rockA(p,b,1./150.); rock=mix(big.rgb*big.rgb,hg.rgb*hg.rgb,.5)*mix(.72,1.25,smoothstep(.3,.7,hg.a)); }
  float st=texture2D(tNoise,vec2((p.x+p.z)*.045,p.y*.007)).g; rock*=mix(vec3(1.),vec3(.50,.51,.52),smoothstep(.52,.74,st)*.62*(1.-b.y)); rock=mix(rock,rock*vec3(1.14,.88,.62),smoothstep(.5,.68,m2.b)*.5);
  rock=mix(rock,vec3(.060,.105,.022)*(.4+1.1*big.a),smoothstep(.30,.62,N.y+(m3.r-.5)*.5)*smoothstep(4.,9.,p.y)*.55); // moss and herbs on the ledges
  rock*=mix(vec3(.46,.44,.40),vec3(1.),smoothstep(.4,2.2,p.y+m2.g*1.6))*mix(.62,1.16,cav); 
  soft=mix(soft,rock,wR); n=normalize(mix(n,rn,wR)); }
 alb=soft;
 // sea-washed: dark, smooth and mirror-like just after each wave
 float run=.30+.20*sin(uTime*1.142+p.x*.021+m2.r*3.)+(m3.g-.5)*.22; float wet=1.-smoothstep(run,run+.75,p.y); if(wet>.01){ alb*=mix(1.,.50,wet); float mir=(1.-smoothstep(run-.05,run+.16,p.y))*wS; if(mir>0.){ vec3 V=(cameraPosition-p)/dist; float F=.03+.62*pow(1.-max(V.y,0.),5.); gAdd=mir*F*mix(vec3(.62,.78,.95),vec3(1.25,.98,.70),pow(max(dot(normalize(-V.xz),normalize(uS.xz)),0.),3.)*.6); n=normalize(mix(n,N,mir)); } }
 alb*=1.-vZ.w*.55; gWN=n;
}`;
/** kind: 'tile' (terrain with zones), 'mesh' (batched rock), 'inst' (scattered boulders) */
export function groundMaterial(T, S, uT, { rockMesh = false, low = false, both = false } = {}) { // both = terrain and rock meshes in one: rocks have zone.x < 0
  const m = new THREE.MeshLambertMaterial(); m.defines = { ...(low && { LOWQ: '' }), ...((rockMesh || both) && { ROCKMESH: '' }), ...(both && { BOTH: '' }) };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tRock: { value: T.rock }, tRockN: { value: T.rockN }, tGrass: { value: T.grass }, tGrassN: { value: T.grassN }, tSand: { value: T.sand }, tSandN: { value: T.sandN }, tNoise: { value: T.noise }, tLeafy: { value: T.leafy }, uTime: uT, uS: { value: S } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;varying vec3 vWN;varying vec4 vZ;${rockMesh ? '' : 'attribute vec4 zone;'}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n vec4 wp_=vec4(transformed,1.); vec3 wn_=objectNormal;\n#ifdef USE_INSTANCING\n wp_=instanceMatrix*wp_; wn_=mat3(instanceMatrix)*wn_;\n#endif\n#ifdef USE_BATCHING\n wp_=batchingMatrix*wp_; wn_=mat3(batchingMatrix)*wn_;\n#endif\n vWP=wp_.xyz; vWN=wn_; vZ=${rockMesh ? 'vec4(0.)' : 'zone'};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${GF}`).replace('#include <map_fragment>', 'ground(diffuseColor.rgb);')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gWN,0.)).xyz);').replace('#include <lights_fragment_maps>', 'irradiance+=coastAmb(gWN,uS);').replace('#include <envmap_fragment>', 'outgoingLight+=gAdd;');
  };
  m.customProgramCacheKey = () => 'cg3' + rockMesh + both; return m;
}
