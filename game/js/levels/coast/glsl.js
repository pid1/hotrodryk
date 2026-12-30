import * as THREE from 'three';
export const NOISE = `
float hash21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p,float per){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(hash21(mod(i,per)),hash21(mod(i+vec2(1,0),per)),f.x),mix(hash21(mod(i+vec2(0,1),per)),hash21(mod(i+1.,per)),f.x),f.y);}
float fbmP(vec2 u,float per,int oct){float s=0.,a=.5,n=0.;for(int i=0;i<oct;i++){s+=a*vn(u*per+float(i)*per,per);n+=a;a*=.5;per*=2.;}return s/n;}
vec2 worA(vec2 p,vec2 per){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=hash22(mod(i+g,per))*.9;float d=length((g+o-f)*vec2(1.,.8));if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(a,b);}
vec2 wor(vec2 u,float per){vec2 p=u*per,i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=hash22(mod(i+g,per));float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(a,b);}
`;
/** Renders procedural textures on the GPU: instant, high resolution, mipmapped. */
export class Baker {
  constructor(renderer) { this.r = renderer; this.list = []; this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.scene.add(this.q); }
  /** body defines vec4 px(vec2 uv) */
  tex(w, h, body, { srgb = false, uniforms = {}, half = false, repeat = true, aniso = 8, mips = true, strips = 0 } = {}) {
    const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace, generateMipmaps: mips, minFilter: mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping, wrapT: repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping, anisotropy: aniso });
    this.list.push(rt); const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, { value: v }])), vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 vU;\n${NOISE}\n${body}\nvoid main(){gl_FragColor=px(vU);}` });
    this.q.material = m; const old = this.r.getRenderTarget(), tm = this.r.toneMapping; this.r.toneMapping = THREE.NoToneMapping; this.r.setRenderTarget(rt); this.r.render(this.scene, this.cam); this.r.setRenderTarget(old); this.r.toneMapping = tm; m.dispose(); rt.texture.userData.size = w; return rt.texture;
  }
  /** normal (rg), cavity (b), height (a) from the alpha/any channel of a height texture */
  normal(src, strength = 2, ch = 'a') { const w = src.image.width; return this.tex(w, w, `uniform sampler2D s;float H(vec2 u){return textureLod(s,u,0.).${ch};}
vec4 px(vec2 u){float e=1./${w}.;float x=H(u-vec2(e,0.))-H(u+vec2(e,0.)),y=H(u-vec2(0.,e))-H(u+vec2(0.,e));float h=H(u),b=textureLod(s,u,4.).${ch};vec3 n=normalize(vec3(vec2(x,y)*${strength.toFixed(2)},1.));return vec4(n.xy*.5+.5,clamp(.5+(h-b)*1.6,0.,1.),h);}`, { uniforms: { s: src } }); }
  dispose() { this.list.forEach(r => r.dispose()); this.q.geometry.dispose(); }
}
