// Sky dome with a cloudscape that is ray-marched ONCE into a texture, so it costs one texture read per frame.
import * as THREE from 'three';
import { pass } from './batch.js';
export const SKY_GLSL = `
vec3 skyGrad(vec3 d,vec3 S){ float y=max(d.y,0.); float az=max(dot(normalize(d.xz+1e-5),normalize(S.xz))*.5+.5,0.);
 vec3 hz=mix(vec3(.44,.69,.93),vec3(1.02,.86,.64),pow(az,5.)*.8);
 vec3 c=mix(hz,vec3(.15,.46,.90),smoothstep(0.,.20,y)); c=mix(c,vec3(.030,.17,.60),smoothstep(.08,.75,y));
 float sd=clamp(dot(d,S),0.,1.); c+=vec3(1.,.82,.56)*(pow(sd,7.)*.13+pow(sd,48.)*.38+pow(sd,500.)*1.5); return c; }
`;
const CLOUD = `uniform vec3 S;
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+1.),f.x),f.y),f.z);}
${SKY_GLSL}
const float B=1100.,T=3300.;
float wl(vec3 p){vec3 i=floor(p),f=fract(p);float m=1.;for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 g=vec3(x,y,z),c=i+g;vec3 o=fract(sin(vec3(dot(c,vec3(127.1,311.7,74.7)),dot(c,vec3(269.5,183.3,246.1)),dot(c,vec3(113.5,271.9,124.6))))*43758.545);vec3 d=g+o-f;m=min(m,dot(d,d));}return 1.-sqrt(m);}
float dens(vec3 p,bool hi){ float h=(p.y-B)/(T-B); if(h<0.||h>1.)return 0.; vec3 q=p/1900.;
 float c=n3(vec3(q.xz*.40+11.,3.7))*.60+n3(vec3(q.xz*1.05,9.1))*.40; float tall=mix(.30,1.,smoothstep(.35,.75,n3(vec3(q.xz*.33,21.))));
 float prof=smoothstep(0.,.07,h)*smoothstep(tall,tall*.35,h); float b=smoothstep(.525,.80,c)*prof; if(b<.01)return 0.;
 float d=wl(q*2.6)*.56+wl(q*6.1+4.)*.27; if(hi)d+=wl(q*13.7)*.13+.035; else d+=.09;
 return smoothstep(0.,.30,b*1.75-(1.-d)*1.12-.03); }
vec4 px(vec2 u){ float az=u.x*6.2831853,el=pow(u.y,1.7)*1.5707963; vec3 d=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el));
 float sy=max(d.y,.004); // gentle earth curvature keeps the far deck above the horizon
 float t0=B/(sy+.035),t1=min(T/(sy+.035),t0+16000.); const int N=112; float dt=(t1-t0)/float(N); float j=hash21(u*vec2(4177.,2311.)); float tr=1.; vec3 L=vec3(0.); float dist=0.,ws=0.;
 float g=dot(d,S),ph=mix(.75,2.3,pow(max(g,0.),7.))+.12;
 for(int i=0;i<N;i++){ float t=t0+dt*(float(i)+j); vec3 p=d*t; p.y=t*(sy+.035); float a=dens(p,true); if(a>.004){
   float sh=0.; for(int k=1;k<=5;k++){float s=70.*float(k*k)*.55; sh+=dens(p+S*s,k<3)*float(2*k-1)*70.*.55;}
   float h=(p.y-B)/(T-B); float be=exp(-sh*.013)+.28*exp(-sh*.0028); vec3 c=vec3(1.26,1.08,.88)*be*ph*1.35+mix(vec3(.30,.40,.56),vec3(.50,.68,.94),h*1.3)*.60;
   float x=exp(-a*dt*.012); L+=tr*(1.-x)*c; ws+=tr*(1.-x); dist+=tr*(1.-x)*t; tr*=x; if(tr<.01)break; } }
 if(ws>0.)dist/=ws; vec3 hz=skyGrad(normalize(vec3(d.x,.03,d.z)),S); float fg=1.-exp(-dist/17000.); L=mix(L,hz*ws,fg); 
 // high thin cirrus
 vec2 q=d.xz/(d.y+.22)*1.5; q=mat2(.86,.5,-.5,.86)*q; vec2 wq=vec2(vn(q*1.3+3.,512.),vn(q*1.3+19.,512.))*vec2(.35,.22); q+=wq; float ci=vn(q*vec2(.9,1.5)+7.,512.)*.40+vn(q*vec2(2.7,5.)+3.,512.)*.28+vn(q*vec2(6.,12.),512.)*.18+vn(q*vec2(14.,26.),512.)*.14; ci=smoothstep(.52,.86,ci)*smoothstep(.06,.3,d.y)*.26; L+=tr*ci*vec3(1.08,1.02,.95); tr*=1.-ci;
 float e=smoothstep(0.,.018,d.y); return vec4(L*e,mix(1.,tr,e)); }`;
export function makeCoastSky(baker, S, quality) {
  const [w, h] = quality === 'low' ? [2048, 512] : [4096, 1024], tex = baker.tex(w, h, CLOUD, { half: true, uniforms: { S }, mips: false }); tex.wrapT = THREE.ClampToEdgeWrapping;
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { S: { value: S }, tC: { value: tex }, uR: { value: 0 } },
    vertexShader: `varying vec3 vD;void main(){vD=position;vec4 q=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=q.xyww;}`,
    fragmentShader: `varying vec3 vD;uniform vec3 S;uniform sampler2D tC;uniform float uR;${SKY_GLSL}
void main(){vec3 d=normalize(vD);vec3 c=skyGrad(d,S); if(d.y>0.){float el=asin(d.y)/1.5707963;vec4 k=textureLod(tC,vec2(atan(d.z,d.x)/6.2831853+uR,pow(el,1./1.7)),0.);c=c*k.a+k.rgb;c+=vec3(1.,.86,.62)*42.*smoothstep(.99955,.9998,dot(d,S))*k.a*k.a;}
 else c=mix(c,vec3(.10,.30,.40),smoothstep(0.,-.10,d.y)); gl_FragColor=vec4(c,1.);}` });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, ...(quality === 'high' ? [48, 32] : [32, 20])), m); mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.name = 'sky'; mesh.onBeforeRender = () => { pass.shadow = false; }; // drawn last of the solid things: hidden sky costs nothing
   mesh.userData.tick = t => { m.uniforms.uR.value = t * .00003; }; mesh.userData.tex = tex; return mesh;
}
