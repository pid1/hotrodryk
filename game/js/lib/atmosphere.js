// Replaces three's flat fog with aerial perspective: exponential distance fog, thinner with height,
// tinted toward the sun. Import this BEFORE creating materials. Works for every built-in material.
import * as THREE from 'three';
// [sunDir xyz, sunColor rgb, baseHeight, heightFalloff(1/m), sunPower]
export const FOGX = new Float32Array([0, 1, 0, 1, .8, .6, 0, .004, 8]);
THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
varying vec3 vFogView;
#endif`;
THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
vFogView = mvPosition.xyz;
#endif`;
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
uniform vec3 fogColor; varying vec3 vFogView; uniform float fogX[9];
#ifdef FOG_EXP2
uniform float fogDensity;
#else
uniform float fogNear; uniform float fogFar;
#endif
vec3 applyAerial(vec3 col){
  float dist=length(vFogView); vec3 rd=(vec4(vFogView/max(dist,.001),0.)*viewMatrix).xyz;
  #ifdef FOG_EXP2
  float dens=fogDensity;
  #else
  float dens=1./fogFar;
  #endif
  float b=fogX[7], h0=max(cameraPosition.y-fogX[6],0.), k=b*rd.y*dist;
  float integ=abs(k)<1e-3?1.:(1.-exp(-k))/k;
  float f=1.-exp(-dens*dist*exp(-b*h0)*clamp(integ,0.,6.));
  float s=pow(clamp(dot(rd,vec3(fogX[0],fogX[1],fogX[2])),0.,1.),fogX[8]);
  return mix(col,mix(fogColor,vec3(fogX[3],fogX[4],fogX[5]),s*.8),clamp(f,0.,1.));
}
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
#ifdef OPAQUE_ADDITIVE
#else
gl_FragColor.rgb = applyAerial(gl_FragColor.rgb);
#endif
#endif`;
for (const k in THREE.ShaderLib) { const u = THREE.ShaderLib[k].uniforms; if (u?.fogColor) u.fogX = { value: FOGX }; }
THREE.UniformsLib.fog.fogX = { value: FOGX };
/** uniforms to spread into your own ShaderMaterial({fog:true}); include the fog_* chunks and define mvPosition. */
export const fogUniforms = () => ({ fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 }, fogNear: { value: 1 }, fogFar: { value: 1000 }, fogX: { value: FOGX } });
export function setAtmosphere(scene, { color = 0x9fb8cc, density = .0009, sunDir = new THREE.Vector3(0, 1, 0), sunColor = 0xffd9a8, sunGlow = 1, baseHeight = 0, falloff = .004, sunPower = 8 } = {}) {
  scene.fog = new THREE.FogExp2(color, density); const c = new THREE.Color(sunColor).multiplyScalar(sunGlow), d = sunDir.clone().normalize();
  FOGX.set([d.x, d.y, d.z, c.r, c.g, c.b, baseHeight, falloff, sunPower]);
}
