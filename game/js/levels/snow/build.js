// Puts Snowy Peak together, step by step so the loading screen keeps moving.
import * as THREE from 'three'; import { rng, clamp, damp, smoothstep } from '../../lib/noise.js'; import { Land, Z } from './route.js'; import { SUN, U, Lamps, litMat } from './lit.js'; import { snowTex, noiseTex, puffTex, atlas, branchTex } from './tex.js';
import { Kit, Stretches, glowPoints, freeze } from './kit.js'; import { groundMat, ground, massif, lake, winterRoad, weldRoad } from './land.js'; import { propMat, Village, poles, roadside } from './village.js'; import { forest } from './flora.js'; import { sky, aurora, flakes, plumes } from './sky.js'; import { cave, caveLights } from './cave.js'; import { avalanche } from './avalanche.js'; import { beastMat } from './shape.js'; import { places, lifeKeep, life } from './life.js';
const pause = () => new Promise(r => setTimeout(r));
export async function build(ctx) {
  const { root, scene, track, road, quality, onProgress } = ctx, low = quality === 'low', mid = quality === 'medium', L = track.length, step = async (p, s) => { onProgress(p, s); await pause(); };
  const T = { snow: snowTex(low), noise: noiseTex(low) }; await pause(); T.puff = puffTex(low); const A = atlas(low); T.branch = branchTex(low); await step(.36, 'Waiting for fresh snow');
  const land = new Land(track), lamps = new Lamps(), kit = new Kit(track, lamps, A.cells), show = new Stretches(track, low ? 480 : mid ? 700 : 1000), uni = { car: { value: new THREE.Vector4() }, dim: { value: 1 } };
  await pause();
  const gm = groundMat(T, low), sk = sky(T, low), au = aurora(T, low), fl = flakes(low); root.add(sk, au, fl);
  caveLights(lamps, track); const V = new Village(kit, land, low || mid); V.build(); roadside(V); places(V, land); await step(.42, 'Hanging up the lights');
  massif(land, root, gm, low, mid); await step(.5, 'Ploughing the road'); show.add(await ground(land, lamps, root, gm, low, mid, pause)); lake(land, root, T, low, lamps); weldRoad(road, lamps, track, low); winterRoad(road, land, T, low, uni); await pause(); const cv = cave(land, root, T, lamps, low, mid); await step(.7, 'Lighting the aurora'); const bm = beastMat(T), av = avalanche(land, root, T, bm, { low, mid, ultra: ctx.ultra }); await pause(); const lk = lifeKeep(land), belts = forest(land, root, T, lamps, { low, mid, keep: (x, z, s, d) => V.clear(x, z) && !(s > (Z.cave0 - .012) * L && s < (Z.cave1 + .006) * L && Math.abs(d) < 34) && lk(x, z, s, d) }); await pause();
  root.add(plumes(land, T)); const pm = propMat(T, A, low); V.mat = pm; const lf = await life(V, land, root, T, bm, lamps, { low, mid }, pause); V.owlPosts(); const po = poles(kit, root, pm, lamps, low); belts.push(po); show.add(kit.build(root, pm, 'props', !low && !mid)); const glows = glowPoints(kit.glows, U.uT); root.add(glows); const wh = V.bigWheel(pm); root.add(wh.m, wh.c); await pause();
  let sun = null, hemi = null, inn = 0; const mid0 = (cv.s0 + cv.s1) / 2, half = (cv.s1 - cv.s0) / 2, HC = new THREE.Color(0x7f93e0), HI = new THREE.Color(0x4fc4ff);
  const info = {
    keepClear: [...lf.people, ...po.near], sunDir: SUN, sunColor: 0xffb48c, sunIntensity: 2.6, shadows: !low, shadowRadius: 75, hemi: [0x7f93e0, 0x6a5a80, 1.9], envObjects: [sk, au], envIntensity: 1,
    atmosphere: { color: 0x4c5296, density: .00030, sunColor: 0xc8705f, sunGlow: 1, falloff: .0045, baseHeight: -20, sunPower: 5 },
    grade: { exposure: 1.2, contrast: 1.06, saturation: 1.08, vignette: .24, ao: .8, shafts: .25, shaftColor: 0xff9a70, bloom: { strength: .28, threshold: 1 } },
    update(dt, t, player) {
      U.uT.value = t % 3600; if (!sun) { sun = root.children.find(o => o.isDirectionalLight); hemi = root.children.find(o => o.isHemisphereLight); }
      const p = player?.track ? player : null, s = p ? track.wrap(p.s) : null, f = p ? s / L : 0; show.tick(s); for (const b of belts) b.tick(s); av.tick(dt, p, info); lf.tick(dt, t, p); U.uAur.value.setRGB(.03, .11, .07).multiplyScalar(.8 + .3 * Math.sin(t * .5) + .15 * Math.sin(t * 1.3));
      wh.tick(t); wh.m.visible = wh.c.visible = !p || Math.abs(track.delta(s, 130)) < 500; 
      { const e = s == null ? 1e9 : Math.abs(track.delta(s, mid0)); cv.mesh.visible = cv.rays.visible = e < half + (low ? 480 : 800); if (e > half + 330) cv.rays.visible = s == null; inn = smoothstep(half + 6, half - 22, e); } // the sun does not reach into the ice
      if (sun) { sun.intensity = 2.6 * (1 - .93 * inn); hemi.color.lerpColors(HC, HI, inn); hemi.intensity = 1.9 - .5 * inn; scene.environmentIntensity = 1 - .55 * inn; fl.userData.on.value = .6 * (1 - .85 * inn); }
      if (p) { const fr = track.frame(s); uni.car.value.set(p.pos.x, p.pos.z, Math.atan2(fr.tan.x, fr.tan.z), clamp(1 - (p.pos.y - fr.pos.y) * .25)); }
    }
  }; return info;
}
