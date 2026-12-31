// Puts Thunder Gulch together, step by step so the loading screen keeps moving.
import * as THREE from 'three'; import { Land } from './route.js'; import { SunBake, SUN } from './lit.js'; import { textures, groundMaterial, terrain, verge, dirtRoad, creek, heavens } from './land.js';
import { Kit, kitMaterial } from './kit.js'; import { buildAtlas, buildPlants } from './atlas.js'; import { Site, town } from './town.js'; import { railway, herdCamp, goldCamp, ranch, dressRamps, rocks, flume, yard } from './places.js'; import { plants } from './plants.js'; import { show } from './show.js';
const pause = () => new Promise(r => setTimeout(r));
/** one draw call for the whole road; painted kerbs do not belong in 1885 */
function weld(road) { const mat = road.userData.roadMaterial, all = [], rest = []; road.traverse(m => { if (m.isMesh) (m.material === mat ? all : rest).push(m); }); for (const m of rest) { m.removeFromParent(); m.geometry.dispose(); } if (all.length < 2) return; const g = new THREE.BufferGeometry(); for (const n of Object.keys(all[0].geometry.attributes)) { const k = all[0].geometry.attributes[n].itemSize, a = new Float32Array(all.reduce((s, m) => s + m.geometry.attributes[n].count * k, 0)); let o = 0; for (const m of all) { a.set(m.geometry.attributes[n].array, o); o += m.geometry.attributes[n].count * k; } g.setAttribute(n, new THREE.BufferAttribute(a, k)); }
  const I = []; let b = 0; for (const m of all) { for (const i of m.geometry.index.array) I.push(i + b); b += m.geometry.attributes.position.count; } g.setIndex(I); for (const m of all) { m.removeFromParent(); m.geometry.dispose(); } const m = new THREE.Mesh(g, mat); m.name = 'road'; m.receiveShadow = true; m.frustumCulled = false; road.add(m); if (road.userData.roadMeshes) road.userData.roadMeshes = [m]; }
export async function build(ctx) {
  const { root, track, road, renderer, ramps, quality, onProgress } = ctx, low = quality === 'low', mid = quality === 'medium', time = { value: 0 }, L = track.length, step = async (p, s) => { onProgress(p, s); await pause(); };
  const land = new Land(track), bake = new SunBake(low), T = textures(renderer); T.white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); T.white.needsUpdate = true;
  await step(.34, 'Rolling out the prairie'); bake.base((x, z) => land.height(x, z)); await pause(); const at = buildAtlas(low); await pause(); const pm = buildPlants(low); await step(.42, 'Hammering up the town');
  const K = new Kit(track, at.cells), S = new Site(K, bake, land, low); S.mid = mid; town(S); await pause(); railway(S); await step(.5, 'Laying the railway'); herdCamp(S); goldCamp(S); flume(S); yard(S); ranch(S); rocks(S); dressRamps(S, root, ramps); await pause();
  const pl = plants(S, root, pm, time); await step(.58, 'Planting cottonwoods'); const km = kitMaterial(bake, at.map, low), kit = K.build(root, km, 'built', { ahead: low ? 520 : mid ? 560 : 900, behind: 40, cast: !low, shadowAhead: mid ? 60 : 120 }); await pause();
  const gm = groundMaterial(bake, T, low), sky = heavens(root, low || mid); await terrain(land, root, gm, low, mid, pause); await step(.7, 'Painting the sunset'); const vg = verge(land, root, gm, low, mid); weld(road, root); dirtRoad(road, land, bake, T, low, time); creek(land, root, bake, T, low, time); await pause(); bake.finish(); await step(.76, 'Saddling the horses');
  const act = await show(S, root, { at, noise: T.nz, plantsMap: pm, low, mid, time, pause });
  // low: ramps and pads too far along the lap to make out are left out (two calls a ramp, one a pad), and only the baked shadows are drawn: every car keeps the dark patch under it
  const far = []; if (low) for (const [n, l, k] of [['ramps', ramps, 2], ['pads', ctx.pads, 1]]) root.getObjectByName(n)?.children.forEach((o, i) => { const e = l?.[i / k | 0]; if (e) far.push([o, e.s, k > 1 ? 450 : 260]); });
  const info = {
    sunDir: SUN, sunColor: 0xffcf98, sunIntensity: 5.4, shadowRadius: 75, shadows: !low, hemi: [0x9fb6e0, 0xd8a868, 1], envObjects: [sky], envIntensity: 1.15,
    atmosphere: { color: 0xc4b39c, density: .00034, sunColor: 0xffb868, sunGlow: 1.15, falloff: .004, baseHeight: 0, sunPower: 6 },
    grade: { exposure: 1, contrast: 1.07, saturation: 1.0, lift: 0x2a2030, vignette: .25, ao: .85, shafts: .6, shaftColor: 0xffbf70, bloom: { strength: .22, radius: .6, threshold: 1.25 } },
    dispose() { for (const k in T) T[k].userData?.free?.(); }, // baked on the GPU: world.js can't see these
    update(dt, t, player) { time.value = t % 1000; sky.userData.tick(t); act.info.onSfx = info.onSfx; act.update(dt, t, player); const s = player?.s; if (s === undefined) { vg.all(); kit.all(); pl.all(); for (const [o] of far) o.visible = true; } else { vg.tick(s); kit.tick(s); pl.tick(s); for (const [o, a, d] of far) { const k = track.delta(s, a); o.visible = k > -150 && k < d; } } }
  };
  return info;
}
