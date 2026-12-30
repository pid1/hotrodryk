// Sea: depth-based colour over refracted sand with caustics, wave sets that roll in, stand up and break along the beach, layered
// chop, rough-sea sky reflection and a tight sparkling sun path. Every layer switches itself off where it cannot be seen.
import * as THREE from 'three';
import { fogUniforms } from '../../lib/atmosphere.js';
import { SKY_GLSL } from './sky.js';
import { BRIDGE } from './height.js';
export function buildOcean(root, land, B, T, S, sky, quality, stamps) {
  const N = 512, x0 = -1500, z0 = -1350, sx = 2900, sz = 2650, d = new Uint16Array(N * N * 4), H = THREE.DataUtils.toHalfFloat, o = {}, foam = new Float32Array(N * N), shade = new Float32Array(N * N), hh = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) hh[j * N + i] = land.h(x0 + (i + .5) / N * sx, z0 + (j + .5) / N * sz, o);
  const stamp = (arr, x, z, r, f) => { const i0 = Math.floor((x - r - x0) / sx * N), i1 = Math.ceil((x + r - x0) / sx * N), j0 = Math.floor((z - r - z0) / sz * N), j1 = Math.ceil((z + r - z0) / sz * N); for (let j = Math.max(0, j0); j <= Math.min(N - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(N - 1, i1); i++) { const q = Math.hypot(x0 + (i + .5) / N * sx - x, z0 + (j + .5) / N * sz - z) / r; if (q < 1) f(j * N + i, q); } };
  for (const [x, z, r] of stamps) { stamp(foam, x, z, r + 13, (k, q) => foam[k] = Math.max(foam[k], 1 - q)); stamp(hh, x, z, r + 26, (k, q) => { const e = Math.min(-.9, -9 * q + (1 - q) * 5); hh[k] = Math.max(hh[k], e); }); }
  const t = land.t; for (let f = BRIDGE[0] - .003; f < BRIDGE[1]; f += .0009) { const p = t.at(f * t.length), k = p.y / S.y; stamp(shade, p.x - S.x * k, p.z - S.z * k, 13, (n, q) => shade[n] = Math.max(shade[n], Math.min(1, (1 - q) * 2.4))); }
  // r depth, g wash around rocks (+) or bridge shade (-), ba = direction to the shore
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, i0 = Math.max(0, i - 2), i1 = Math.min(N - 1, i + 2), j0 = Math.max(0, j - 2), j1 = Math.min(N - 1, j + 2), gx = hh[j * N + i1] - hh[j * N + i0], gz = hh[j1 * N + i] - hh[j0 * N + i], l = Math.hypot(gx, gz) + .02; d[k * 4] = H(hh[k]); d[k * 4 + 1] = H(foam[k] > 0 ? foam[k] : -shade[k]); d[k * 4 + 2] = H(gx / l); d[k * 4 + 3] = H(gz / l); }
  const tD = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.HalfFloatType); tD.magFilter = tD.minFilter = THREE.LinearFilter; tD.needsUpdate = true;
  const low = quality === 'low', R = low ? 512 : 1024;
  const wv = B.tex(R, R, `vec4 px(vec2 u){float h=0.,a=1.,n=0.;vec2 w=vec2(fbmP(u,3.,3),fbmP(u+.5,3.,3))*.09; for(int i=0;i<6;i++){float p=4.*pow(2.,float(i));vec2 q=u+w+float(i)*.137; float v=1.-abs(vn(q*vec2(p,p*1.)+3.*vn(q*p*.5,p*.5),p)*2.-1.); v=mix(v*v,vn(q*p,p),.45);h+=v*a;n+=a;a*=.52;}return vec4(h/n);}`), wn = B.normal(wv, R / 110);
  const fo = B.tex(R, R, `vec4 px(vec2 u){vec2 w=.05*vec2(fbmP(u,5.,4),fbmP(u+.4,5.,4)); vec2 a=wor(u+w,11.),b=wor(u-w+.3,25.),c=wor(u+w*2.+.6,56.); float web=(1.-smoothstep(0.,.22,a.y-a.x))*.6+(1.-smoothstep(0.,.25,b.y-b.x))*.5+(1.-smoothstep(0.,.3,c.y-c.x))*.3; float f=fbmP(u,6.,6); vec2 k=wor(u+.12*vec2(vn(u*8.,8.),vn(u*8.+3.,8.)),9.); float ca=pow(1.-smoothstep(0.,.38,k.y-k.x),2.5); return vec4(web*smoothstep(.25,.7,f)*1.2,f,ca,web);}`);
  const W = [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 1, 0)); // splash rings: x,z,radius,strength
  const u = { ...fogUniforms(), S: { value: S }, tD: { value: tD }, tW: { value: wn }, tF: { value: fo }, tS: { value: T.sand }, tC: { value: sky.userData.tex }, uT: { value: 0 }, uW: { value: W }, uSun: { value: new THREE.Vector3(5.0, 4.1, 2.9) } };
  const WAVE = `
// one swell train: x = crest height 0..1, y = slope toward the shore, z = how long ago the crest passed 0..1
const float LAM=15.;
vec3 swell(float dep,vec2 p,float t){ float off=dep/.052; float j=sin(p.x*.031+p.y*.027)*.9+sin(p.x*.011-p.y*.017+1.7)*1.4; float ph=off/LAM+t*.182+j*.55; float w=fract(ph),id=floor(ph); float amp=.55+.45*sin(id*2.4+j*1.3);
 float zone=smoothstep(3.4,1.5,dep)*smoothstep(.0,.30,dep); float bk=exp(-w*5.),fr=smoothstep(.86,1.,w); float h=max(bk,fr); float sl=fr>bk?-(1.-abs(w-.93)/.07)*1.0:bk*.34; return vec3(h*amp*zone,sl*amp*zone,w); }`;
  const mat = new THREE.ShaderMaterial({ fog: true, transparent: true, uniforms: u, defines: { [low ? 'LOWQ' : 'HIQ']: '' },
    vertexShader: `varying vec3 vW;uniform float uT;uniform sampler2D tD;${WAVE}
#include <fog_pars_vertex>
void main(){ vec4 w=modelMatrix*vec4(position,1.); float r=length(w.xz-cameraPosition.xz); vec2 D=(w.xz-vec2(${x0}.,${z0}.))/vec2(${sx}.,${sz}.); float dep=-texture2D(tD,D).r; float a=smoothstep(0.,7.,dep)*(1.-smoothstep(150.,700.,r));
 w.y+=a*(sin(dot(w.xz,vec2(.071,.045))+uT*1.05)*.24+sin(dot(w.xz,vec2(-.052,.11))+uT*1.4)*.15+sin(dot(w.xz,vec2(.19,-.13))+uT*1.9)*.07); vW=w.xyz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `varying vec3 vW;uniform vec3 S,uSun;uniform sampler2D tD,tW,tF,tS,tC;uniform float uT;uniform vec4 uW[4];
#include <common>
#include <fog_pars_fragment>
${SKY_GLSL}${WAVE}
void main(){ vec3 V=cameraPosition-vW; float dist=length(V); V/=dist; vec2 p=vW.xz,px=dFdx(p),py=dFdy(p); vec4 D=texture2D(tD,(p-vec2(${x0}.,${z0}.))/vec2(${sx}.,${sz}.)); float dep=max(-D.r+vW.y,0.); if(-D.r<-2.5)discard;
 #define TG(t,q,k) textureGrad(t,q,px*(k),py*(k))
 float wash=max(D.g,0.),lit=1.+min(D.g,0.)*.72,fd=1./(1.+dist*.006);
 vec2 nn=(texture2D(tW,p/61.+uT*vec2(.0042,.0031)).xy-.5)*.62+(texture2D(tW,p.yx/233.-uT*vec2(.0012,.002)).xy-.5)*.9;
 if(dist<900.)nn+=(TG(tW,vec2(.8*p.x+.6*p.y,-.6*p.x+.8*p.y)/23.-uT*vec2(.011,-.006),1./23.).xy-.5)*.62*fd;
 if(dist<220.)nn+=(TG(tW,vec2(.6*p.x-.8*p.y,.8*p.x+.6*p.y)/7.3+uT*vec2(-.02,.027),1./7.3).xy-.5)*.5*fd*fd*(1.-smoothstep(150.,220.,dist));
 nn*=mix(.40,1.,smoothstep(1.,14.,dep)); vec3 sw=vec3(0.); if(dep<3.4&&dist<700.){ sw=swell(dep,p,uT); nn-=D.ba*sw.y*1.15; }
 vec3 N=normalize(vec3(nn.x,1.05+dist*.0009,nn.y)); float nv=clamp(dot(N,V),0.,1.);
 float F=.02+.98*pow(1.-nv,5.); F*=mix(.92,.40,smoothstep(20.,700.,dist)); // a rough sea seen edge-on shows wave faces, not a mirror
 vec3 light=uSun*S.y*.32*lit+vec3(.25,.36,.5); float path=dep*(1.+.75/max(V.y,.32)); vec3 tr=exp(-path*vec3(.36,.050,.040));
 vec3 scat=mix(vec3(.004,.36,.42),vec3(.003,.105,.215),smoothstep(3.5,19.,dep)); scat=mix(scat,vec3(.002,.052,.135),smoothstep(12.,30.,dep)); vec3 body=scat*light*(1.-tr)*1.15;
 if(dep<9.){ vec3 rd=refract(-V,N,.75); vec2 bp=p+rd.xz/max(-rd.y,.25)*dep; vec3 sand=TG(tS,bp/9.,1./9.).rgb; sand*=sand; sand*=mix(.58,1.08,smoothstep(.30,.60,TG(tF,bp/88.,1./88.).g)); // sea-grass patches
  if(dist<260.){ float c1=TG(tF,bp/19.+uT*vec2(.011,.007)+N.xz*.05,1./19.).b,c2=TG(tF,bp/14.-uT*vec2(.009,.012),1./14.).b; sand*=.86+(min(c1,c2)*2.1+c1*c2*1.4)*smoothstep(.1,1.2,dep)*exp(-dep*.26)*(1.-smoothstep(160.,260.,dist)); }
  body+=sand*light*tr*1.08*(1.-smoothstep(7.,9.,dep)); }
 float thru=max(0.,dot(N.xz,-S.xz)); body+=vec3(.0,.13,.11)*uSun.x*.16*thru*pow(1.-nv,2.)*lit+vec3(.02,.55,.46)*light*sw.x*.42; // sun glowing through the crests
 vec3 R=reflect(-V,N); R.y=abs(R.y)+.10+.12*smoothstep(30.,400.,dist); R=normalize(R); vec3 sk=skyGrad(R,vec3(S.x,S.y,S.z))*vec3(.86,.94,1.);
 #ifdef HIQ
 vec4 ck=textureLod(tC,vec2(atan(R.z,R.x)/6.2831853,pow(asin(R.y)/1.5707963,1./1.7)),0.); sk=mix(sk,sk*ck.a+ck.rgb,.75);
 #endif
 vec3 col=mix(body,min(sk,vec3(1.6))*(lit*.1+.8),F);
 // sun path: broken into separate glints near and far
 vec3 Hh=normalize(V+S); float nh=max(dot(N,Hh),0.); if(nh>.90){ float al=mix(.0016,.009,smoothstep(20.,900.,dist)),dd=nh*nh*(al-1.)+1.,sp=al/(3.14159*dd*dd); float k=dist<160.?3.1:dist<520.?9.:27.; float g1=texture2D(tW,p/k+uT*.03).a,g2=texture2D(tW,p.yx/(k*1.7)-uT*.021).a; float spark=smoothstep(.60,.80,g1*.6+g2*.5)*3.4+.10; col+=uSun*min(sp*.055*spark,9.)*(.10+F)*lit; }
 // foam: breaking crests, the lace they leave behind, swash, rock wash, white horses
 float fm=0.; vec4 f1=vec4(0.),f2=f1; bool shal=dep<3.0||wash>0.; 
 if(shal||(dep>8.&&dist<650.)){ f1=texture2D(tF,p/21.+uT*vec2(.004,.002)); f2=texture2D(tF,p.yx/8.7-uT*vec2(.006,.003)); }
 if(shal){ float w=sw.z,br=smoothstep(2.0,.9,dep); float crest=smoothstep(.30,.75,sw.x+f2.g*.35-.12)*smoothstep(.12,.0,min(w,1.-w))*br; float lace=br*exp(-w*2.6)*smoothstep(.95,.15,w)*smoothstep(.05,.7,f1.r*.75+f2.a*.45+exp(-w*8.)*.4)*(.35+.65*smoothstep(.2,.6,sw.x+.5*exp(-w*3.)));
  float swash=smoothstep(.34,.02,dep+.10*sin(uT*1.142+p.x*.021)-f1.g*.18); fm=max(crest,lace*.9); fm=max(fm,swash*(.40+f1.a*.8)); if(wash>0.)fm=max(fm,smoothstep(.25,.95,wash+f1.g*.35-.2+.08*sin(uT*1.3+p.x*.2))*(.25+f1.a*.8)); }
 else if(dist<650.)fm=smoothstep(.74,.88,f1.g*.55+nn.x*.5+.30)*smoothstep(8.,18.,dep)*f2.r*.55;
 for(int i=0;i<4;i++){vec4 w=uW[i]; if(w.w>0.){float r=length(p-w.xy); if(r<w.z+8.){ vec4 a=texture2D(tF,p/21.),b=texture2D(tF,p.yx/8.7); float q=smoothstep(w.z,w.z*.35,r)*.8+smoothstep(7.,0.,abs(r-w.z))*.9; fm=max(fm,clamp(q*w.w*(.4+a.a*.8+b.r*.5),0.,1.)); }}}
 fm=clamp(fm,0.,.97); col=mix(col,vec3(.93,.965,.98)*(uSun*S.y*.36*lit+vec3(.28,.35,.44)),fm);
 float a=smoothstep(.0,.14,dep); a=max(a*.92+.08*smoothstep(.2,.5,dep),fm*smoothstep(0.,.03,dep)); gl_FragColor=vec4(col,a);
#include <fog_fragment>
}` });
  const pos = [0, 0, 0], idx = [], na = low ? 48 : quality === 'medium' ? 60 : 112, rr = []; for (let r = 5; r < 8200; r *= low ? (r > 700 ? 1.4 : 1.15) : r > 700 ? 1.3 : quality === 'medium' ? 1.14 : 1.09) rr.push(r); rr.push(8600);
  rr.forEach(r => { for (let i = 0; i < na; i++) { const a = i / na * 6.2831853; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }); for (let i = 0; i < na; i++) idx.push(0, 1 + (i + 1) % na, 1 + i); for (let j = 0; j < rr.length - 1; j++) for (let i = 0; i < na; i++) { const a = 1 + j * na + i, b = 1 + j * na + (i + 1) % na, c = a + na, e = b + na; idx.push(a, b, c, b, e, c); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.name = 'sea'; root.add(mesh);
  return { mesh, rings: W, tick(t, cam) { u.uT.value = t; mesh.position.set(cam.position.x, 0, cam.position.z); }, dispose() { tD.dispose(); } };
}
