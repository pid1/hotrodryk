import * as THREE from 'three';
import './atmosphere.js'; import { setAtmosphere } from './atmosphere.js';
import { Track } from './track.js'; import { buildRoad, buildRamps, buildPads } from './road.js';
/** Builds everything for a level into `scene`. Returns a World with update(dt,t,focusPos,player). */
// The renderer listens for 'dispose' on everything it uploads, so this is a full list of what is in graphics memory.
// Whatever was uploaded during a world's life is freed with it, even if a level lost track of it. Shared items simply upload again.
const uploaded = new Set(), ED = THREE.EventDispatcher.prototype, add0 = ED.addEventListener, rem0 = ED.removeEventListener, mine = o => o.isBufferGeometry || (o.isTexture && !o.isRenderTargetTexture);
ED.addEventListener = function (t, f) { if (t === 'dispose' && mine(this)) uploaded.add(this); return add0.call(this, t, f); };
ED.removeEventListener = function (t, f) { if (t === 'dispose') uploaded.delete(this); return rem0.call(this, t, f); };
/** One invalid pixel in the sky (say pow() of a hair below zero, which only some graphics cards punish) spreads through the whole
 *  blurred environment and turns the road and every car black. So whatever a sky draws leaves its shader finite and not negative. */
function finite(m) {
  if (!m.isShaderMaterial || m.userData.finite) return; const f = m.fragmentShader.replace(/void\s+main\s*\(/, 'void skyMain('); if (f === m.fragmentShader || !f.includes('gl_FragColor')) return;
  m.fragmentShader = f + '\nfloat skyOk(float x){ return x>=0.?min(x,3e4):0.; }\nvoid main(){ skyMain(); vec4 q=gl_FragColor; gl_FragColor=vec4(skyOk(q.r),skyOk(q.g),skyOk(q.b),skyOk(q.a)); }'; m.userData.finite = true; m.needsUpdate = true;
}
export async function buildWorld(level, { scene, renderer, camera, quality = 'high', ultra = false, onProgress = () => { } }) {
  const before = new Set(uploaded);
  const root = new THREE.Group(); scene.add(root); const track = new Track(level.track);
  const S = f => f * track.length, ramps = (level.ramps ?? []).map(r => ({ d: 0, width: 7, len: 16, height: 3, ...r, s: S(r.at) })), pads = (level.pads ?? []).map(p => ({ d: 0, width: 4, len: 14, ...p, s: S(p.at) }));
  onProgress(.1, 'Paving the road'); await new Promise(r => setTimeout(r));
  const road = buildRoad(track, level.road, quality), rampG = buildRamps(track, ramps, level.rampStyle), padG = buildPads(track, pads, level.padStyle); root.add(road, rampG, padG);
  onProgress(.3, 'Building the world'); await new Promise(r => setTimeout(r));
  const L = await level.build({ THREE, root, scene, renderer, camera, track, ramps, pads, road, quality, ultra, onProgress }) ?? {};
  onProgress(.85, 'Lighting it up'); await new Promise(r => setTimeout(r));
  setAtmosphere(scene, { sunDir: L.sunDir, ...L.atmosphere });
  // image-based light
  const envScene = new THREE.Scene(); const back = (L.envObjects ?? []).map(o => [o, o.parent]); back.forEach(([o]) => { envScene.add(o); o.traverse(q => [].concat(q.material ?? []).forEach(finite)); });
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(envScene, L.envBlur ?? .01, .1, 5000); pm.dispose(); back.forEach(([o, p]) => p ? p.add(o) : envScene.remove(o));
  scene.environment = rt.texture; scene.environmentIntensity = L.envIntensity ?? 1;
  const sun = new THREE.DirectionalLight(L.sunColor ?? 0xffffff, L.sunIntensity ?? 3), dir = (L.sunDir ?? new THREE.Vector3(.4, 1, .3)).clone().normalize(), R = L.shadowRadius ?? 75;
  sun.castShadow = L.shadows !== false; const sharp = (q, u) => q === 'low' ? 1024 : q === 'medium' ? 2048 : u ? Math.min(6144, renderer.capabilities.maxTextureSize) : 3072; let ms = sharp(quality, ultra); sun.shadow.mapSize.set(ms, ms); Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 900 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06; sun.shadow.radius = ultra ? 3.5 : 2.5;
  root.add(sun, sun.target); if (L.hemi) root.add(new THREE.HemisphereLight(...L.hemi));
  const f = new THREE.Vector3(), q = new THREE.Matrix4().lookAt(dir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)), qi = q.clone().invert(), fwd = new THREE.Vector3();
  /** Points the shadow map at the road from a car (focus) onwards. gap = metres to a second car that shares it: the map then starts just behind the rear car */
  const aim = (focus, gap) => {
    camera.getWorldDirection(fwd); fwd.y = 0; f.copy(focus).addScaledVector(fwd.normalize(), gap ? Math.min(0, gap) + Math.min(R * .62 + Math.abs(gap) / 2, R - 14) : R * .62).applyMatrix4(qi); const tx = R * 2 / ms; f.x = Math.round(f.x / tx) * tx; f.y = Math.round(f.y / tx) * tx; f.applyMatrix4(q);
    sun.target.position.copy(f); sun.position.copy(f).addScaledVector(dir, 450);
  };
  return {
    reach: R, level, track, ramps, pads, root, sun, quality, ultra, info: L,
    /** picture quality changed during a race: sharper or softer shadows at once. The scenery itself is built for one quality */
    setShadows(q, u) { const n = sharp(q, u); if (n === ms) return; ms = n; sun.shadow.map?.dispose(); sun.shadow.map = null; sun.shadow.mapSize.set(n, n); sun.shadow.radius = u ? 3.5 : 2.5; }, grade: L.grade ?? {}, road,
    update(dt, t, focus, player, gap = 0) { aim(focus, gap); rampG.userData.tick(t); padG.userData.tick(t); L.update?.(dt, t, player); },
    /** The same moment for a second view: the shared camera and `player` are that view's now. No time passes. A track may give its own
     *  look(t, player) that does only what depends on who is watching; otherwise its update() is asked again with dt = 0,
     *  and whatever remembers the player from the frame before, or runs on a clock of its own, must leave that alone when dt is 0. */
    look(t, focus, player, shadows) { if (shadows) aim(focus, 0); if (L.look) return L.look(t, player); L.update?.(0, t, player); },
    dispose() { scene.remove(root); rt.dispose(); sun.shadow.map?.dispose(); L.dispose?.(); const seen = new Set(); root.traverse(o => { o.geometry?.dispose(); o.isInstancedMesh && o.dispose(); for (const m of [].concat(o.material ?? [])) if (!seen.has(m)) { seen.add(m); for (const k in m) m[k]?.isTexture && m[k].dispose(); m.dispose(); } }); for (const o of [...uploaded]) if (!before.has(o)) o.dispose(); scene.environment = null; scene.fog = null; scene.background = null; }
  };
}
