// Puts the postcard together, step by step so the loading screen keeps moving.
import * as THREE from 'three'; import { Land, Z } from './route.js'; import { SunBake, SUN } from './lit.js'; import { textures, groundMaterial, terrain, verge, roadSkin, waters, heavens } from './ground.js'; import { mergeRoad } from '../coast/roadskin.js';
import { Kit, kitMaterial, moveDepth } from './kit.js'; import { buildAtlas, buildPlants } from './atlas.js'; import { Site, town } from './town.js'; import { pretzelGate, beerGarden, grill, goldenRiver, deckRamp } from './food.js'; import { dackel } from './dackel.js'; import { plants } from './plants.js'; import { show } from './show.js'; import { river, castle, wood, autobahn, alps, roadside } from './places.js';
const pause = () => new Promise(r => setTimeout(r));
export async function build(ctx) {
  const { root, track, road, renderer, ramps, quality, onProgress } = ctx, low = quality === 'low', mid = quality === 'medium', time = { value: 0 }, L = track.length, step = async (p, s) => { onProgress?.(p, s); await pause(); };
  const land = new Land(track), bake = new SunBake(low), T = textures(renderer, low); await step(.32, 'Mowing the meadows'); bake.base((x, z) => land.height(x, z)); await pause(); const at = buildAtlas(low); await pause(); const pm = buildPlants(low); await step(.42, 'Baking the pretzels');
  const mv = { uT: { value: 0 }, uEv: { value: new Float32Array(16) } }, uDog = { value: -999 }; const K = new Kit(track, at.cells), D = new Kit(track, at.cells); D.moving = true; const S = new Site(K, D, bake, land, low, mid);
  town(S); await pause(); pretzelGate(S); await step(.48, 'Rolling out the steins'); beerGarden(S); await pause(); grill(S); await step(.52, 'Turning the sausages'); goldenRiver(S); river(S); castle(S); await pause(); wood(S); autobahn(S); alps(S); roadside(S); dackel(S, root, { uT: mv.uT, uDog, noise: T.nz }); for (const r of ramps) deckRamp(S, r); root.getObjectByName('ramps')?.children.forEach(o => o.visible = false); await pause();
  const win = { ahead: low ? 440 : mid ? 350 : 700, behind: 50, shadowAhead: mid ? 30 : 85 };
  const pl = plants(S, root, pm, time); await step(.56, 'Planting the wood');
  const kit = K.build(root, kitMaterial(bake, at.map, low), 'built', { ...win, cast: !low }); await pause(); const dyn = D.build(root, kitMaterial(bake, at.map, low, { moving: mv }), 'moving', { ...win, ahead: low ? 340 : mid ? 420 : 640, cast: !low }); if (!low) dyn.mesh.customDepthMaterial = moveDepth(mv); await step(.6, 'Raising the Alps');
  const gm = groundMaterial(bake, T, low), sky = heavens(root, low || mid); await terrain(land, root, gm, low, mid, pause); await step(.7, 'Filling the rivers'); const vg = verge(land, root, gm, low, mid); roadSkin(road, land, bake, T, low); mergeRoad(road); waters(land, root, bake, T, low, time); await pause(); bake.finish(); await step(.76, 'Tuning the tuba');
  const act = await show(S, root, { at, noise: T.nz, low, mid, pause, mv, uDog });
  const info = {
    keepClear: S.spots.map(p => [p.x, p.z]), sunDir: SUN, sunColor: 0xfff0d8, sunIntensity: 5.2, shadowRadius: 75, hemi: [0xa8c8f0, 0x9fae70, 1], envObjects: [sky], envIntensity: 1.1,
    atmosphere: { color: 0xa9c8e6, density: .0003, sunColor: 0xffe8c0, sunGlow: .5, falloff: .004, baseHeight: 0, sunPower: 8 },
    grade: { exposure: 1, contrast: 1.05, saturation: 1.05, lift: 0x202838, vignette: .2, ao: .85, shafts: .25, shaftColor: 0xfff0d0, bloom: { strength: .22, radius: .6, threshold: 1.25 } },
    dispose() { for (const k in T) T[k].userData?.free?.(); },
    // the castle is seen from far away, so it is a mesh of its own
    update(dt, t, player) { time.value = t % 1000; mv.uT.value = t % 600; sky.userData.tick(t); act.info.onSfx = info.onSfx; { const f = player ? player.s / L : .2; kit.far.visible = f > .06 && f < .31 || player?.s === undefined; } act.update(dt, t, player); const s = player?.s; if (s === undefined) { vg.all(); kit.all(); dyn.all(); pl.all(); } else { vg.tick(s); kit.tick(s); dyn.tick(s); pl.tick(s); } }
  };
  return info;
}
