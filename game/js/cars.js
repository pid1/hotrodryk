// HOT RODRYK cars: original machines, fully procedural. See cars/*.js
import * as THREE from 'three';
import { assemble } from './cars/build.js'; import { buildWheel } from './cars/wheels.js'; import { Collector } from './cars/geo.js';
import { paintMaterial, partsMaterial, glassMaterial, tyreMaterial, blurTexture, blobTexture, glowMesh } from './cars/materials.js';
import { farGeometry, farCar } from './cars/far.js';
import blazewing from './cars/blazewing.js'; import chromejaw from './cars/chromejaw.js'; import starlance from './cars/starlance.js'; import sandstomper from './cars/sandstomper.js'; import rumblesaur from './cars/rumblesaur.js'; import quickfire from './cars/quickfire.js'; import gravelfox from './cars/gravelfox.js'; import tusker from './cars/tusker.js'; import pincher from './cars/pincher.js';
const DEFS = [blazewing, rumblesaur, tusker, pincher, quickfire, gravelfox, chromejaw, starlance, sandstomper];
/** vehicle classes, in menu order; every car has `cls` */
export const CLASSES = [{ id: 'hyper', name: 'Hypercars' }, { id: 'street', name: 'Muscle & Hot Rods' }, { id: 'dirt', name: 'Rally & Off-Road' }, { id: 'monster', name: 'Monster Trucks' }];
export const CARS = DEFS.map(({ id, name, tagline, defaultColor, stats, cls }) => ({ id, name, tagline, defaultColor, stats, cls }));
export const COLORS = [['Blaze Orange', '#ff5a00'], ['Rocket Red', '#d90f1e'], ['Sunshine', '#ffc400'], ['Slime Green', '#5fd00a'], ['Jungle', '#0b6b3a'], ['Ocean Teal', '#00a7b5'], ['Sky Blue', '#1f8bff'], ['Midnight', '#14278f'], ['Grape', '#6d1fd1'], ['Bubblegum', '#ff4fa3'], ['Snow', '#f2f4f5'], ['Shadow', '#0b0c0f']].map(([name, hex]) => ({ name, hex }));
export const FINISHES = ['gloss', 'metallic', 'matte', 'chrome'];
const cache = new Map(), r1 = x => Math.max(0, Math.min(1, x));
function geometry(id, low) {
  const key = id + low; if (cache.has(key)) return cache.get(key); const def = DEFS.find(d => d.id === id) ?? DEFS[0], t = performance.now(), b = assemble(def, low), w = buildWheel({ ...def.wheel, low });
  const g = { def, paint: b.paint.build(), parts: b.parts.build(), glass: b.glass.build(), spare: b.spare, ...w }; g.info = { build: performance.now() - t, paint: b.paint.tris, parts: b.parts.tris, glass: b.glass.tris, tyre: low ? 0 : w.tyre.index.count / 3, rim: w.rim.index.count / 3, caliper: w.caliper.index.count / 3 }; g.info.total = g.info.paint + g.info.parts + g.info.glass + (g.info.tyre + g.info.rim) * (b.spare ? 5 : 4) + (low ? 0 : g.info.caliper * 4); if (low) g.far = farGeometry(g); cache.set(key, g); return g;
}
/** build everything ahead of time (e.g. while the loading bar shows) */
export async function preloadCars(ids = DEFS.map(d => d.id), qualities = ['high', 'low']) { for (const i of ids) for (const q of qualities) { geometry(i, q === 'low'); await new Promise(r => setTimeout(r)); } }
let glassM, blobM, blurG, planeG;
export function createCar(id, { color, finish = 'metallic', quality = 'high' } = {}) {
  const low = quality === 'low', G = geometry(id, low), def = G.def, A = def.axles, group = new THREE.Group(); group.name = def.id;
  glassM ??= glassMaterial(); blobM ??= new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); planeG ??= new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const pm = paintMaterial(), um = partsMaterial(), U = um.userData.U, mesh = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; group.add(o); return o; };
  mesh(G.paint, pm); mesh(G.parts, um); const gl = mesh(G.glass, glassM, false); gl.renderOrder = 5; gl.receiveShadow = false;
  const shadow = mesh(planeG, blobM, false); shadow.receiveShadow = false; shadow.scale.set(def.dims.width * 1.42, 1, def.dims.length * 1.26); shadow.position.y = .014; shadow.renderOrder = -1;
  const glow = glowMesh(def.dims.length); group.add(glow);
  const inst = (g, m, cast, n = 4) => { const o = new THREE.InstancedMesh(g, m, n); o.castShadow = cast; o.receiveShadow = true; o.frustumCulled = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(o); return o; };
  const tyre = low ? null : inst(G.tyre, tyreMaterial(), true, G.spare ? 5 : 4), rim = inst(G.rim, um, low || G.def.wheel.knobs, G.spare ? 5 : 4), cal = low ? null : inst(G.caliper, um, false);
  const W = def.wheel, bm = new THREE.MeshStandardMaterial({ map: blurTexture(), transparent: true, depthWrite: false, metalness: .7, roughness: .4, color: 0x000000 }); { const c = (W.accent ?? W.face)?.c ?? [.2, .2, .2], d = W.face?.c ?? c; bm.color.setRGB(c[0] * .6 + d[0] * .5, c[1] * .6 + d[1] * .5, c[2] * .6 + d[2] * .5); }
  blurG ??= new THREE.CircleGeometry(1, 40).rotateY(Math.PI / 2); const blur = inst(blurG, bm, false); blur.visible = false; blur.renderOrder = 4;
  const wheels = [[A.f, 1], [A.f, -1], [A.r, 1], [A.r, -1]], O = new THREE.Object3D(), O2 = new THREE.Object3D(); let spin = [0, 0], st = 0, bl = 0; O.rotation.order = 'YXZ';
  if (G.spare) { const m = new THREE.Matrix4().makeRotationY(Math.PI / 2).scale(new THREE.Vector3(.72, G.spare.s, G.spare.s)).setPosition(...G.spare.p); tyre?.setMatrixAt(4, m); rim.setMatrixAt(4, m); }
  const place = () => {
    wheels.forEach(([a, s], i) => {
      const k = a.R / W.R, kw = a.W / W.W, y = a.y ?? a.R; O.position.set(a.x * s, y, a.z); O.rotation.set(s > 0 ? spin[i >> 1] : -spin[i >> 1], (s < 0 ? Math.PI : 0) - (i < 2 ? st * .40 : 0), 0); O.scale.set(kw, k, k); O.updateMatrix(); tyre?.setMatrixAt(i, O.matrix); rim.setMatrixAt(i, O.matrix);
      const q = O.rotation.x; O.rotation.x = 0; O.updateMatrix(); if (cal) cal.setMatrixAt(i, O.matrix); O.rotation.x = q;
      if (blur.visible) { const n = G.xo * kw - .012, ry = O.rotation.y; O.position.x += Math.cos(ry) * n; O.position.z -= Math.sin(ry) * n; O.scale.set(1, W.rim * k, W.rim * k); O.updateMatrix(); blur.setMatrixAt(i, O.matrix); }
    }); for (const m of [tyre, rim, cal, blur]) if (m) m.instanceMatrix.needsUpdate = true;
  };
  const far = low ? farCar(G.far) : null, near = group.children.filter(o => o !== shadow); let isFar = false; if (far) group.add(far.mesh);
  const col = new THREE.Color(), hsl = {}; let fin = finish, brakeS = 0, boostS = 0;
  const paint = () => {
    pm.userData.U.uFlop.value.copy(col).getHSL(hsl); const u = pm.userData.U, K = u.uK.value, dark = hsl.l < .12;
    const P = { gloss: [.42, 0, 1, .02, .25, .0], metallic: [.36, .46, 1, .03, .85, .05], matte: [.52, .25, .12, .55, .3, .03], chrome: [.09, 1, 1, .02, .3, .0] }[fin] ?? [.36, .46, 1, .03, .85, .05];
    pm.roughness = P[0]; pm.metalness = P[1]; pm.clearcoat = P[2]; pm.clearcoatRoughness = P[3]; K.x = P[4]; K.y = P[5] * (dark ? .4 : 1); pm.color.copy(col); if (fin === 'metallic') { pm.color.multiplyScalar(dark ? 1.6 : 1.12); if (hsl.l > .75) { pm.metalness = .18; pm.color.multiplyScalar(.74); } } if (fin === 'chrome') pm.color.lerp(new THREE.Color(1, 1, 1), .25);
    u.uFlop.value.setHSL((hsl.h + (hsl.h > .12 && hsl.h < .45 ? -.05 : .035) + 1) % 1, Math.min(1, hsl.s * 1.05), hsl.l * (hsl.s < .15 ? .55 : .36)); if (dark) u.uFlop.value.setHSL(hsl.h, hsl.s, hsl.l * 1.6 + .02);
  };
  const api = {
    group, dims: def.dims, exhausts: def.exhausts.map(e => new THREE.Vector3(...e)), headlights: def.headlights.map(e => new THREE.Vector3(...e)), shadow, info: G.info,
    setColor(hex) { col.set(hex); paint(); far?.paint(col); }, setFinish(f) { fin = f; paint(); },
    /** rivals far down the road are drawn as one simple mesh */
    get far() { return isFar; }, setFar(on) { if (!far || on === isFar) return; isFar = on; far.mesh.visible = on; for (const o of near) o.visible = !on; },
    update(dt, { speed = 0, steer = 0, brake = 0, boost = 0, night = 0, air = 0 } = {}) {
      dt = Math.min(.1, Math.max(0, dt || 0));
      spin[0] = (spin[0] + speed * dt / A.f.R) % 6.28318; spin[1] = (spin[1] + speed * dt / A.r.R) % 6.28318; st += (steer - st) * (1 - Math.exp(-14 * dt)); brakeS += (r1(brake) - brakeS) * (1 - Math.exp(-22 * dt)); boostS += (r1(boost) - boostS) * (1 - Math.exp(-9 * dt));
      bl = r1((Math.abs(speed) - 16) / 12); blur.visible = !isFar && bl > .01; bm.opacity = bl; U.uSpin.value = bl > .98 ? 1 : 0; const c = U.uCh.value; c[1] = 1.6; c[2] = 2.4 + 6.5 * brakeS + .5 * r1(night); c[3] = 2.0 + 1.6 * r1(night); c[4] = 0; c[5] = .03 + 7 * boostS; shadow.visible = air < .98; const gn = r1(night), ga = 1 - r1(air); glow.visible = !isFar && !low && ga > .02 && brakeS > .03; glow.material.uniforms.uA.value.setRGB(0, 0, 0); glow.material.uniforms.uB.value.setRGB(.5, .008, .01).multiplyScalar((brakeS * (.12 + .75 * gn)) * ga); if (!isFar) place();
    },
    dispose() { far?.dispose(); pm.dispose(); um.dispose(); bm.dispose(); glow.material.dispose(); for (const m of [tyre, rim, cal, blur]) m?.dispose(); group.removeFromParent(); }
  };
  api.setColor(color ?? def.defaultColor); api.update(0, {}); return api;
}
