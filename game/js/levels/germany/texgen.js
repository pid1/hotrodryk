// Tiling PBR detail maps drawn once on the GPU (rock, gravel, sand, noise, leaves): 1024 px in a few ms instead of seconds of JS.
import * as THREE from 'three';
const LIB = `precision highp float; precision highp int; varying vec2 v;
uint hu(uvec3 x){x=x*1664525u+1013904223u;x.x+=x.y*x.z;x.y+=x.z*x.x;x.z+=x.x*x.y;x^=x>>16u;x.x+=x.y*x.z;x.y+=x.z*x.x;x.z+=x.x*x.y;return x.x^x.y^x.z;}
vec3 h3(vec2 i,float per,float sd){ivec2 q=ivec2(mod(i,per));uvec3 k=uvec3(uint(q.x),uint(q.y),uint(sd*17.+per));uint a=hu(k);return vec3(float(a&1023u),float((a>>10)&1023u),float((a>>20)&1023u))/1023.;}
float vn(vec2 u,float per,float sd){vec2 p=u*per,i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h3(i,per,sd).x,h3(i+vec2(1,0),per,sd).x,f.x),mix(h3(i+vec2(0,1),per,sd).x,h3(i+vec2(1,1),per,sd).x,f.x),f.y);}
float fb(vec2 u,float per,float sd,int n){float s=0.,a=.5,t=0.;for(int i=0;i<n;i++){s+=a*vn(u,per,sd+float(i));t+=a;a*=.5;per*=2.;}return s/t;}
// cellular: x=F1 y=F2-F1 (cell units) z=id, d=offset to the cell point
vec3 cell(vec2 u,float per,float sd,out vec2 d,out vec3 id){vec2 p=u*per,i=floor(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=i+vec2(x,y);vec3 h=h3(c,per,sd);vec2 q=c+.12+.76*h.xy-p;float l=length(q);if(l<a){b=a;a=l;d=q;id=vec3(h.z,h3(c,per,sd+3.).xy);}else if(l<b)b=l;}return vec3(a,b-a,id.x);}
`;
/** body defines `vec4 H(vec2 uv)`: x=height, y/z = extra channels. Output rg=normal, b=height, a=extra (or raw rgba when raw) */
export function gen(renderer, size, body, { strength = 1, raw = false, aniso = 4, srgb = false } = {}) {
  const rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: aniso });
  const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: LIB + body + (raw ? 'void main(){gl_FragColor=H(v);}' : `void main(){float e=1./${size.toFixed(1)};vec4 c=H(v);float x=H(v+vec2(e,0.)).x-H(v-vec2(e,0.)).x,y=H(v+vec2(0.,e)).x-H(v-vec2(0.,e)).x;vec3 n=normalize(vec3(-x,-y,2.*e*${(1 / strength).toFixed(3)}*8.));gl_FragColor=vec4(n.xy*.5+.5,c.x,c.y);}`) });
  const s = new THREE.Scene(), o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); o.frustumCulled = false; s.add(o); const cam = new THREE.Camera(), old = renderer.getRenderTarget(), sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rt); renderer.render(s, cam); renderer.setRenderTarget(old); renderer.shadowMap.autoUpdate = sh; o.geometry.dispose(); m.dispose(); rt.texture.userData.free = () => rt.dispose(); return rt.texture;
}
/** chiselled sandstone: tilted fracture facets, thin bedding, cracks. a = crack/pit darkness (1 = open face) */
export const ROCK = `vec4 H(vec2 u){vec2 w=vec2(fb(u,4.,2.,4),fb(u,4.,9.,4))-.5;vec2 q=fract(u+w*.10),d;vec3 id;float h=0.;
 vec3 c=cell(q*vec2(1.,1.),5.,1.,d,id);h+=(id.x-.5)*.20+dot(d,id.yz-.5)*.34;float k=smoothstep(.0,.055,c.y);
 vec3 e=cell(fract(q+w*.05),13.,4.,d,id);h+=(id.x-.5)*.075+dot(d,id.yz-.5)*.15;float k2=smoothstep(.0,.07,e.y);
 e=cell(fract(q+.3),34.,6.,d,id);h+=(id.x-.5)*.03+dot(d,id.yz-.5)*.06;
 float bed=vn(vec2(.5,fract(u.y+w.x*.05)),26.,3.)*.6+vn(vec2(.5,fract(u.y+w.y*.03)),60.,7.)*.4;h+=(bed-.5)*.13;
 h+=(fb(u,8.,11.,6)-.5)*.34+(fb(u,64.,5.,3)-.5)*.05;float pit=smoothstep(.66,.8,vn(u,48.,13.))*.06*smoothstep(.45,.6,fb(u,5.,21.,2));
 float cr=mix(1.,k,.75)*mix(1.,k2,.4*smoothstep(.4,.6,fb(u,3.,31.,3)));h-=(1.-cr)*.11+pit;return vec4(clamp(h*.95+.5,0.,1.),clamp(cr-pit*7.,0.,1.),0.,1.);}`;
/** loose stones of three sizes on grit. a = stone id (0 = grit) */
export const GRAVEL = `vec4 H(vec2 u){float h=(fb(u,40.,3.,4)-.5)*.10+(fb(u,5.,8.,3)-.5)*.10,id0=0.;for(int i=0;i<3;i++){float per=i==0?12.:i==1?27.:58.,sd=float(i)*5.+2.;vec2 d;vec3 id;vec3 c=cell(fract(u+(vn(u,per*2.,sd)-.5)*.12/per),per,sd,d,id);float keep=i==0?.62:i==1?.45:.3;if(id.x<keep)continue;float r=mix(.24,.44,id.y);float a=id.z*6.28;d=mat2(cos(a),-sin(a),sin(a),cos(a))*d;d.y*=1.+id.y*.6;float q=1.-dot(d,d)/(r*r);if(q>0.){float st=min(sqrt(q),.78)+dot(d,id.yz-.5)*.7;float t=st*r*1.35*12./per*.62;if(t>h){h=t;id0=.25+.75*fract(id.x*7.31);}}}return vec4(clamp(h*.95+.18,0.,1.),id0,0.,1.);}`;
/** wind ripples + grain. a = grain */
export const SAND = `vec4 H(vec2 u){float w=fb(u,3.,2.,4),m=smoothstep(.36,.62,fb(u,4.,12.,3));float p=(u.y*15.+w*3.4+sin(u.x*6.2832)*.22)*6.2832;float r=sin(p)*.5+.5;r=pow(r,1.6)*.8+.2*(sin(p*2.+w*9.)*.5+.5);float g=vn(u,300.,5.)*.6+vn(u,150.,6.)*.4;return vec4(r*.26*(.25+m)+fb(u,6.,8.,4)*.4+g*.035,g,0.,1.);}`;
/** r,g = fbm at two scales, b = ridged, a = independent fbm */
export const NOISE = `vec4 H(vec2 u){float r=1.-abs(fb(u,6.,41.,5)*2.-1.);return vec4(clamp((fb(u,5.,1.,6)-.5)*1.5+.5,0.,1.),clamp((fb(u,24.,9.,4)-.5)*1.4+.5,0.,1.),r*r,clamp((fb(u,4.,61.,5)-.5)*1.5+.5,0.,1.));}`;
