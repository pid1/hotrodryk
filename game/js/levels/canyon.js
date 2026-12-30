// "Moab, a very long time ago": red sandstone arches, erupting volcanoes, dinosaurs and lava rivers to jump. Pieces live in ./canyon/*. Research: docs/moab_research.md
import * as THREE from 'three';
import { makeSky } from '../lib/sky.js';
import { clamp, damp, smoothstep } from '../lib/noise.js';
import { mergeGeometries } from '../../vendor/jsm/utils/BufferGeometryUtils.js';
import { POINTS, Fields, LAVA, VENT, Z } from './canyon/layout.js';
import { SunBake, rockMaterial, rockTextures, setRenderer } from './canyon/rock.js';
import { terrain, verge } from './canyon/terrain.js';
import { landmarks } from './canyon/landmarks.js';
import { lavaWorld, lavaMaterial, fire } from './canyon/lava.js';
import { dirtRoad } from './canyon/roadskin.js';
import { mergeRoad } from './coast/roadskin.js';
import { makeDino } from './canyon/dino.js';
import { herds } from './canyon/herd.js';
import { flora, water } from './canyon/flora.js';
import { Puffs, sunShafts, flyers, plumes, motes } from './canyon/fx.js';
import { gate } from './canyon/gate.js';
import { buildRex } from './canyon/rex.js';
const pause = () => new Promise(r => setTimeout(r));
const SUN = new THREE.Vector3(-.65, .345, .76).normalize();
export default {
  id: 'canyon', name: 'Dino Lava Leap', tagline: 'Jump rivers of lava between volcanoes, stone arches and real dinosaurs!', swatch: ['#2f63b8', '#ff6a1f', '#c9683c'],
  laps: 2, music: 'canyon', dust: [.74, .40, .25], dirt: true,
  track: { points: POINTS, width: 17, bank: 1 },
  ramps: [...LAVA.map(l => ({ at: l.at, d: 0, width: 17, len: 16, height: 3.2 })), { at: Z.slab, d: 2.5, width: 7, len: 16, height: 3.2 }],
  pads: [{ at: .14, d: 3 }, { at: .23, d: -3 }, { at: .365, d: 3 }, { at: .56, d: -3 }, { at: .69, d: 2 }, { at: .9, d: 0 }],
  road: { asphalt: 0x8a5238, line: 0x8a5238, edge: 0x8a5238, lanes: 1, rough: 1 },
  padStyle: { color: 0x35d6ff },
  async build(ctx) {
    const { root, track, road, camera, quality: q, onProgress } = ctx, T0 = performance.now(), tm = {}, low = q === 'low', mid = q === 'medium', L = track.length, mark = k => { tm[k] = Math.round(performance.now() - T0); };
    setRenderer(ctx.renderer); const F = new Fields(track), bake = new SunBake(SUN), uT = { value: 0 }; mark('fields');
    const sky = makeSky({ sunDir: SUN, zenith: 0x1c4a8f, mid: 0x5b86bd, horizon: 0xf9b582, ground: 0xb0633c, sunColor: 0xffc98f, sunIntensity: 40, halo: .7, cloudCover: .46, cloudScale: .8, cloudLight: 0xffd8b8, cloudDark: 0x9a7f9c }); root.add(sky);
    const rockM = rockMaterial(bake, { kind: 'rock', quality: q }), groundM = rockMaterial(bake, { kind: 'ground', quality: q }), farM = rockMaterial(bake, { kind: 'rock', quality: q, shimmer: uT });
    const big = [], add = (g, m, { name, cut = 1e9, cast = false } = {}) => { const o = new THREE.Mesh(g, m); o.name = name; o.receiveShadow = true; o.castShadow = cast && !low; o.matrixAutoUpdate = false; g.computeBoundingSphere(); root.add(o); big.push({ o, c: g.boundingSphere.center, r: g.boundingSphere.radius, cut, cast: o.castShadow }); return o; };
    for (const g of await terrain(F, q, pause, verge(F, track, q))) add(g, groundM, { name: 'ground', cut: g.userData.far ? 1e9 : low ? 620 : 1500 }); mark('terrain'); onProgress?.(.45, 'Digging out the dinosaurs'); await pause();
    bake.base((x, z) => F.height(x, z)); mark('bakebase'); await pause();
    // all rock is welded into square tiles so that only a handful of meshes are ever in view
    const C = low ? 520 : mid ? 420 : 320, tiles = new Map(), solid = [], put = (g, x, z, o = {}) => { delete g.userData.lod; if (o.solid) solid.push(g); const k = o.far ? 'f' + Math.floor((Math.atan2(z + 450, x - 200) / 6.2832 + .5) * (low ? .999 : mid ? 1.999 : 4.999)) : (o.cast ? 'c' : 'r') + Math.floor((x + 900) / C) + ',' + Math.floor((z + 1500) / C); (tiles.get(k) ?? tiles.set(k, []).get(k)).push(g); };
    const lw = lavaWorld(F, track, ctx.ramps, q); for (const [g, x, z, kind] of lw.rocks) put(g, x, z, { far: kind === 'far' }); mark('lava'); onProgress?.(.5, 'Pouring the lava'); await pause();
    landmarks(F, track, q, put); mark('landmarks'); onProgress?.(.56, 'Carving the arches'); await pause();
    for (const g of solid) bake.splat(g); bake.finish((x, z) => { const e = F.lavaEdge(x, z); return e > 90 ? 0 : Math.exp(-Math.max(0, e) / 11) * .62; }); const proxyTick = bake.proxy(F, root); mark('bake'); await pause();
    for (const [k, l] of tiles) add(l.length > 1 ? mergeGeometries(l) : l[0], k[0] === 'f' ? farM : rockM, { name: k[0] === 'f' ? 'far' : 'rock', cast: k[0] === 'c', cut: k[0] === 'f' ? 1e9 : low ? 560 : 1300 }); tiles.clear(); mark('merge'); await pause();
    const lava = new THREE.Mesh(lw.geo, lavaMaterial(uT)); lava.name = 'lava'; lava.frustumCulled = false; root.add(lava); const fr = fire(F, track, root, uT, q);
    const cone = (k, s, n, c, g) => { const v = VENT[k]; return [v.x, v.y + v.h * .95, v.z, s, n, c, g]; }, plume = plumes(root, SUN, [cone('A', 1, low ? 20 : 34, [.60, .50, .52], 1.9), cone('B', 1.15, low ? 14 : 22, [.56, .48, .54], 1.2), cone('C', .16, low ? 6 : 9, [.8, .7, .68], 1.6)]);
    const ramps = root.getObjectByName('ramps'); if (ramps) for (const c of ramps.children) c.visible = false; // our stone ramps take their place
    const rock = (g, o) => add(g, rockM, o), gTick = gate(track, bake, root, rock, q); mark('gate'); await pause();
    const plants = flora(track, F, bake, root, q, uT), rTick = water(bake, rockTextures().sand, F, root); mark('flora'); await pause();
    const dino = Object.assign(makeDino(bake, q), { low }), dinoTick = dinoActor(dino, track, F, camera); root.add(dino.group); mark('dino'); await pause();
    const herd = herds(track, F, bake, root, q); mark('herd'); onProgress?.(.64, 'Waking the herds'); await pause();
    const puffs = new Puffs(low ? 60 : 140, SUN), shaftTick = low ? null : sunShafts(track, bake, F, SUN, root), flyTick = flyers(track, bake, root, low ? 7 : 13), moteTick = low ? null : motes(bake, root); root.add(puffs.mesh); puffs.mesh.name = 'puffs'; dino.puffs = puffs; mark('fx'); await pause();
    const rex = await buildRex({ ...ctx, bake, fields: F, sunDir: SUN }).catch(e => (console.error(e), null)); if (low && rex) rex.debug.mesh.castShadow = false; mark('rex'); await pause();
    dirtRoad(road, bake, uT, { slick: [[.095 * L, .155 * L], [.33 * L, .425 * L], [.845 * L, .885 * L]], ash: [[.045 * L, .088 * L], [.445 * L, .56 * L]], sand: [[.755 * L, .84 * L], [.2 * L, .24 * L]], cuts: F.cross.map(c => [c.s0 - .4, c.s1 + .4]) }); mergeRoad(road); mark('road');
    if (typeof location !== 'undefined' && location.pathname.endsWith('viewer.html')) console.log('canyon build', JSON.stringify(tm));
    let hemi = null, over = 0, lastS = 0; const hc = new THREE.Color(), hot = new THREE.Color(0xff6a20), base = new THREE.Color(0xe09a6a);
    const info = {
      sunDir: SUN, sunColor: 0xffbd80, sunIntensity: 6.6, shadowRadius: 80, shadows: !low, hemi: [0xa8bfe8, 0xe09a6a, 1.1], envObjects: [sky], envIntensity: 1.3,
      atmosphere: { color: 0xc9977f, density: .00042, sunColor: 0xffa860, falloff: .0045, baseHeight: 0 },
      grade: { exposure: 1.02, contrast: 1.08, saturation: 1.06, tint: 0xffffff, lift: 0x241f3c, vignette: .26, ao: .9, shafts: .7, shaftColor: 0xffb56a, bloom: { strength: .24, radius: .6, threshold: 1.25 } },
      update(dt, t, player) {
        const cam = camera.position, s = player?.s ?? 0, f = s / L; uT.value = t % 1000; sky.userData.tick(t);
        for (const b of big) { const d = cam.distanceTo(b.c) - b.r, o = b.o; o.visible = d < b.cut; o.receiveShadow = d < 150; if (b.cast) o.castShadow = d < 90; }
        // eruptions: each volcano breathes in its own rhythm; both lava rivers throw their fountains as the player takes off
        const P = fr.pow; P[0] = .55 + .45 * smoothstep(-.2, .8, Math.sin(t * .42)); P[1] = .5 + .5 * smoothstep(-.1, .9, Math.sin(t * .33 + 2)); P[2] = .6 + .4 * Math.sin(t * .9); let near = 0;
        F.cross.forEach((c, i) => { const d = player ? track.delta(s, c.sc) : 1e3, k = smoothstep(150, 40, d) * smoothstep(-90, -30, d); P[3 + i * 2] = damp(P[3 + i * 2], .3 + .7 * k, 4, dt); P[4 + i * 2] = P[3 + i * 2]; near = Math.max(near, smoothstep(34, 8, Math.abs(d))); if (dt && player && track.delta(lastS, c.lip - 8) > 0 && track.delta(s, c.lip - 8) <= 0 && Math.abs(track.delta(lastS, s)) < 30) info.onSfx?.('lava'); }); if (dt) lastS = s; P[7] = 1;
        over = damp(over, near, 7, dt); hemi ??= root.children.find(o => o.isHemisphereLight) ?? null; if (hemi) { hemi.groundColor.copy(hc.copy(base).lerp(hot, over)); hemi.intensity = 1.1 + over * 2.2; }
        proxyTick(s); dinoTick(dt, t, player); gTick(t, s); rTick(t, f > .5 && f < .76); shaftTick?.(t, f > .7 && f < .85); flyTick(t, player); plume(t, P[0]); moteTick?.(t); plants(t, camera); herd(dt, t, player, camera); puffs.update(dt); rex?.update(dt, t, player);
      },
      obstacles: rex?.obstacles, rex, roarAt: Z.bramble - .06,
      dispose() { rex?.dispose(); bake.tex.dispose(); }
    }; return info;
  }
};
/** Bramble the long-neck walks up the left side of the road toward the player, watches them, rears up and calls as they get close. */
function dinoActor(D, track, F, camera) {
  const s0 = Z.bramble * track.length, dl = -27, fr = track.frame(0), f2 = track.frame(0), v = new THREE.Vector3(), inv = new THREE.Matrix4(); let walked = 0, roarT = 0, init = false;
  return (dt, t, pl) => { const s = s0 - walked, ahead = pl ? track.delta(pl.s, s) : 300; if (pl && (ahead < -260 || ahead > 900)) { walked = 0; roarT = 0; }
    if (ahead < 200 && ahead > -30) roarT += dt; const roar = roarT > .15 && roarT < 3.9 && ahead < 200 ? 1 : 0, walk = ahead < 700 && walked < 62 ? 1 - roar * .75 : 0;
    track.frame(s, fr); const g = D.group; g.position.copy(fr.pos).addScaledVector(v.set(fr.right.x, 0, fr.right.z).normalize(), dl); g.position.y = fr.pos.y - .42; g.rotation.y = Math.atan2(-fr.tan.x, -fr.tan.z) - .16;
    let yaw = .25 * Math.sin(t * .3), pitch = 0; if (pl && ahead < 420 && ahead > -120) { g.updateMatrixWorld(); inv.copy(g.matrixWorld).invert(); v.copy(pl.pos).applyMatrix4(inv); yaw = clamp(Math.atan2(v.x, v.z), -1.15, 1.15); pitch = roar ? 0 : clamp(1 - Math.hypot(v.x, v.z) / 90, 0, 1); }
    walked += D.pose({ dt, t, walk, roar, lookYaw: yaw, lookPitch: pitch }); const cd = camera.position.distanceTo(g.position); g.visible = cd < 640; D.mesh.castShadow = !D.low && cd < 110; for (const x of D.small) x.visible = cd < 260; D.roar = roar;
    if (D.puffs && pl && Math.abs(ahead) < 350) { const r = Math.random; for (const p of D.steps) { p.applyMatrix4(g.matrixWorld); for (let i = 0; i < 7; i++) D.puffs.emit(p.x + (r() - .5) * 2, p.y + .4, p.z + (r() - .5) * 2, { vx: (r() - .5) * 7, vz: (r() - .5) * 7, vy: .8 + r(), s0: .8, s1: 3 + r() * 2, life: 1.4 + r(), a: .42, c: [.9, .58, .38], drag: 1.6 }); } if (roar && r() < dt * 22) { D.head.getWorldPosition(v); const q = new THREE.Vector3(0, .1, 1).transformDirection(D.head.matrixWorld); D.puffs.emit(v.x + q.x * 4.5, v.y + q.y * 4.5, v.z + q.z * 4.5, { vx: q.x * 16, vy: q.y * 16, vz: q.z * 16, s0: .5, s1: 3.5, life: .9, a: .13, c: [1, .97, .95], drag: 1.8 }); } } D.steps.length = 0; };
}
