import * as THREE from 'three';
/** HDR sky dome: gradient + sun disc/halo + lit fbm clouds + optional stars. Follows the camera. */
export function makeSky(o = {}) {
  const c = x => new THREE.Color(x), p = { zenith: 0x1d4f9c, mid: 0x6fa3d8, horizon: 0xdfe6ea, ground: 0x6b6258, sunColor: 0xfff0d8, sunDir: new THREE.Vector3(.3, .5, .2), sunSize: .9996, sunIntensity: 60, halo: 1, cloudCover: .45, cloudScale: 1, cloudLight: 0xffffff, cloudDark: 0x8f9bb0, cloudSpeed: .004, stars: 0, brightness: 1, ...o };
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uZ: { value: c(p.zenith) }, uM: { value: c(p.mid) }, uH: { value: c(p.horizon) }, uG: { value: c(p.ground) }, uS: { value: c(p.sunColor) }, uD: { value: p.sunDir.clone().normalize() }, uCL: { value: c(p.cloudLight) }, uCD: { value: c(p.cloudDark) }, uP: { value: new THREE.Vector4(p.sunSize, p.sunIntensity, p.halo, p.stars) }, uC: { value: new THREE.Vector4(p.cloudCover, p.cloudScale, p.cloudSpeed, p.brightness) }, uT: { value: 0 } },
    vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 q=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=q.xyww; }`,
    fragmentShader: `varying vec3 vD; uniform vec3 uZ,uM,uH,uG,uS,uD,uCL,uCD; uniform vec4 uP,uC; uniform float uT;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.;a*=.5;}return s;}
void main(){ vec3 d=normalize(vD); float y=max(d.y,0.);
 vec3 col=mix(uH,uM,smoothstep(0.,.22,y)); col=mix(col,uZ,smoothstep(.12,.75,y));
 float sd=clamp(dot(d,uD),0.,1.); col+=uS*(pow(sd,8.)*.22+pow(sd,64.)*.5+pow(sd,600.)*1.6)*uP.z;
 if(uP.w>0.){ vec2 q=d.xz/(1.+y)*180.; float r=h(floor(q)); vec2 g=fract(q)-.5; col+=vec3(1.)*uP.w*step(.985,r)*smoothstep(.22,.0,length(g))*smoothstep(.02,.3,y)*(.4+r); }
 float cov=0.;
 if(uC.x>0.&&d.y>.015){ vec2 q=d.xz/(d.y+.09)*.85*uC.y+vec2(uT*uC.z*6.,uT*uC.z*2.); float a=fb(q+fb(q*.7)*.7);
  cov=smoothstep(1.-uC.x-.12,1.-uC.x+.28,a); float b=fb(q+uD.xz*.28+fb(q*.7)*.7); float lit=clamp(.55+(a-b)*2.6,0.,1.);
  vec3 cc=mix(uCD,uCL,lit)+uS*pow(sd,10.)*(1.-cov*.7)*1.3; cov*=smoothstep(.015,.2,d.y); col=mix(col,cc,cov*.92); }
 col+=uS*uP.y*smoothstep(uP.x,uP.x+(1.-uP.x)*.4,dot(d,uD))*(1.-cov*.9);
 if(d.y<0.) col=mix(uH,uG,smoothstep(0.,-.12,d.y));
 gl_FragColor=vec4(col*uC.w,1.); }`
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), m); mesh.frustumCulled = false; mesh.renderOrder = -1000; mesh.name = 'sky';
  mesh.userData.tick = t => { m.uniforms.uT.value = t; }; return mesh;
}
