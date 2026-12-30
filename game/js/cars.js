// HOT RODRYK cars: original machines, fully procedural. See cars/*.js
import * as THREE from 'three';
import { assemble } from './cars/build.js'; import { buildWheel } from './cars/wheels.js'; import { Collector } from './cars/geo.js';
import { paintMaterial, partsMaterial, glassMaterial, tyreMaterial, blurTexture, contactTexture, glowMesh } from './cars/materials.js';
import { farGeometry, farCar } from './cars/far.js'; import { livery } from './cars/livery.js'; import { POLICE, policeAdd } from './cars/police.js';
import blazewing from './cars/blazewing.js'; import chromejaw from './cars/chromejaw.js'; import starlance from './cars/starlance.js'; import sandstomper from './cars/sandstomper.js'; import rumblesaur from './cars/rumblesaur.js'; import quickfire from './cars/quickfire.js'; import gravelfox from './cars/gravelfox.js'; import tusker from './cars/tusker.js'; import pincher from './cars/pincher.js'; import cruiser from './cars/cruiser.js'; import firetruck from './cars/firetruck.js'; import ambulance from './cars/ambulance.js';
const DEFS = [blazewing, rumblesaur, tusker, pincher, quickfire, gravelfox, chromejaw, starlance, sandstomper, cruiser, firetruck, ambulance];
/** vehicle classes, in menu order; every car has `cls` */
export const CLASSES = [{ id: 'hyper', name: 'Hypercars' }, { id: 'street', name: 'Muscle & Hot Rods' }, { id: 'dirt', name: 'Rally & Off-Road' }, { id: 'monster', name: 'Monster Trucks' }, { id: 'rescue', name: 'Rescue Vehicles' }];
export const CARS = DEFS.map(({ id, name, tagline, defaultColor, stats, cls, siren = false, voice = 'police' }) => ({ id, name, tagline, defaultColor, stats, cls, siren, voice }));
export const COLORS = [['Blaze Orange', '#ff5a00'], ['Rocket Red', '#d90f1e'], ['Sunshine', '#ffc400'], ['Slime Green', '#5fd00a'], ['Jungle', '#0b6b3a'], ['Ocean Teal', '#00a7b5'], ['Sky Blue', '#1f8bff'], ['Midnight', '#14278f'], ['Grape', '#6d1fd1'], ['Bubblegum', '#ff4fa3'], ['Snow', '#f2f4f5'], ['Shadow', '#0b0c0f']].map(([name, hex]) => ({ name, hex }));
export const FINISHES = ['gloss', 'metallic', 'matte', 'chrome'];
const cache = new Map(), r1 = x => Math.max(0, Math.min(1, x));
/** livery drawn at road height -> where the raised body ends up */
const raised = (o, y) => { if (!y) return o; const P = p => p.map(([z, v]) => [z, v + y]), M = m => m.map(k => ({ ...k, ...(k.y !== undefined && { y: k.y + y }) })), [z0, z1, y0, y1] = o.box; return { ...o, box: [z0, z1, y0 + y, y1 + y], panels: (o.panels ?? []).map(P), lines: (o.lines ?? []).map(l => ({ ...l, p: P(l.p) })), checks: M(o.checks ?? []), side: M(o.side ?? []), rear: M(o.rear ?? []), ...(o.topY !== undefined && { topY: o.topY + y }) }; };
const livs = new Map(), liveryOf = (def, police) => { const o = def.livery ?? (police ? POLICE[def.id]?.liv : null); if (!o) return null; if (!livs.has(def.id)) livs.set(def.id, livery(raised(o, def.lift))); return livs.get(def.id); };
function geometry(id, low, police = false) {
  const def = DEFS.find(d => d.id === id) ?? DEFS[0]; police = !!police && !def.siren; const key = def.id + low + police; if (cache.has(key)) return cache.get(key); const t = performance.now(), b = assemble(def, low, police ? { police, extra: policeAdd(def.id) } : {}), w = buildWheel({ ...def.wheel, low });
  const g = { def, paint: b.paint.build(), parts: b.parts.build(), glass: b.glass.build(), spare: b.spare, mount: b.turret, turret: b.turret && !low ? b.turret.mesh.build() : null, liv: liveryOf(def, police), ...w }; g.info = { build: performance.now() - t, paint: b.paint.tris, parts: b.parts.tris, glass: b.glass.tris, turret: b.turret?.mesh.tris ?? 0, tyre: low ? 0 : w.tyre.index.count / 3, rim: w.rim.index.count / 3, caliper: w.caliper.index.count / 3 }; g.info.total = g.info.paint + g.info.parts + g.info.glass + g.info.turret + (g.info.tyre + g.info.rim) * (b.spare ? 5 : 4) + (low ? 0 : g.info.caliper * 4); if (low) g.far = farGeometry(g, g.liv); cache.set(key, g); return g;
}
/** build everything ahead of time (e.g. while the loading bar shows) */
export async function preloadCars(ids = DEFS.map(d => d.id), qualities = ['high', 'low'], police = false) { for (const i of ids) for (const q of qualities) { geometry(i, q === 'low', police); await new Promise(r => setTimeout(r)); } }
/* Emergency lights. All cars share one clock, so a whole chase never adds up to more than 2.5 flashes a second (both colours counted), with soft ramps.
   With "reduce motion" set, the two colours just breathe slowly. The clock is real time: slow motion or a slow frame rate can't change the rate. */
const IDLE = .05, BEAT = .8, calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null, bell = v => v > 0 ? v * v : 0;
export const sirenClock = { now: () => performance.now() / 1000 };
const flashAt = o => { const t = sirenClock.now(); if (calm?.matches) { const s = Math.sin(t * 2.1); o.x = .55 + .2 * s; o.y = .55 - .2 * s; } else { const s = Math.sin(t / BEAT * Math.PI * 2); o.x = bell(s); o.y = bell(-s); } };
/** how far the wheels can move up and down on their springs before they would touch the arches (metres) */
const TRAVEL = { blazewing: .04, starlance: .04, chromejaw: .045, sandstomper: .1, rumblesaur: .1, tusker: .1, pincher: .1, firetruck: .075, ambulance: .07 };
/** height of the body's underside: how dark the ground under it is */
const CLEAR = { blazewing: .11, starlance: .11, chromejaw: .15, gravelfox: .24, cruiser: .24, quickfire: .2, sandstomper: .44, rumblesaur: .95, tusker: .95, pincher: .95, firetruck: .5, ambulance: .44 }, shades = new Map();
const shadeOf = (def, w, l) => shades.get(def.id) ?? shades.set(def.id, new THREE.MeshBasicMaterial({ map: contactTexture(def, CLEAR[def.id] ?? .2, w, l), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })).get(def.id);
let glassM, blurG, planeG; const W3 = new THREE.Color();
export function createCar(id, { color, finish = 'metallic', quality = 'high', police = false } = {}) {
  const low = quality === 'low', G = geometry(id, low, police), def = G.def, lit = !!(police || def.siren), A = def.axles, group = new THREE.Group(); group.name = def.id;
  glassM ??= glassMaterial(); planeG ??= new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const farS = { value: new THREE.Vector2(IDLE, IDLE) }, siren = { on: false, out: Object.assign(new THREE.Color(0, 0, 0), { k: 0, x: 0, y: 0 }), a: new THREE.Color(...(def.lights?.[0] ?? [1, .03, .05])), b: new THREE.Color(...(def.lights?.[1] ?? [.05, .22, 1])) };
  const pm = paintMaterial(G.liv), um = partsMaterial(), U = um.userData.U, mesh = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; group.add(o); return o; };
  mesh(G.paint, pm); mesh(G.parts, um); const gl = mesh(G.glass, glassM, false); gl.renderOrder = 5; gl.receiveShadow = false;
  let turret = null; if (G.mount) { // roof water cannon: yaw and pitch turn one ball mount. On low the cannon itself is part of the body and stays put, but the nozzle point still aims
    const { at, pitch, nozzle } = G.mount, pivot = G.turret ? mesh(G.turret, um) : new THREE.Object3D(), tip = new THREE.Object3D(); if (!G.turret) group.add(pivot); pivot.name = 'turret'; pivot.position.set(...at); pivot.rotation.order = 'YXZ'; tip.position.set(...nozzle); pivot.add(tip);
    turret = { pivot, nozzle: tip, rest: pitch, moves: !!G.turret, min: .10, max: 1.1, aim(yaw = 0, p = pitch) { pivot.rotation.set(-Math.max(.10, Math.min(1.1, p)), yaw, 0); } }; turret.aim();
  }
  const sw = Math.max(def.dims.width * 1.3, (Math.max(A.f.x + A.f.W / 2, A.r.x + A.r.W / 2) + .4) * 2), sl = def.dims.length * 1.2, shadow = mesh(planeG, shadeOf(def, sw, sl), false); shadow.receiveShadow = false; shadow.scale.set(sw, 1, sl); shadow.position.y = .014; shadow.renderOrder = -1;
  const glow = glowMesh(def.dims.length); group.add(glow);
  const inst = (g, m, cast, n = 4) => { const o = new THREE.InstancedMesh(g, m, n); o.castShadow = cast; o.receiveShadow = true; o.frustumCulled = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(o); return o; };
  const tyre = low ? null : inst(G.tyre, tyreMaterial(), true, G.spare ? 5 : 4), rim = inst(G.rim, um, low || G.def.wheel.knobs, G.spare ? 5 : 4), cal = low ? null : inst(G.caliper, um, false);
  const W = def.wheel, bm = new THREE.MeshStandardMaterial({ map: blurTexture(), transparent: true, depthWrite: false, metalness: .7, roughness: .4, color: 0x000000 }); { const c = (W.accent ?? W.face)?.c ?? [.2, .2, .2], d = W.face?.c ?? c; bm.color.setRGB(c[0] * .6 + d[0] * .5, c[1] * .6 + d[1] * .5, c[2] * .6 + d[2] * .5); }
  blurG ??= new THREE.CircleGeometry(1, 40).rotateY(Math.PI / 2); const blur = inst(blurG, bm, false); blur.visible = false; blur.renderOrder = 4;
  const wheels = [[A.f, 1], [A.f, -1], [A.r, 1], [A.r, -1]], travel = [0, 0, 0, 0], contact = wheels.map(([a, s]) => [a.x * s, a.z, a.y ?? a.R]), wheelTravel = TRAVEL[def.id] ?? .05, O = new THREE.Object3D(), O2 = new THREE.Object3D(), roll2 = [A.f.y ?? A.f.R, A.r.y ?? A.r.R]; let spin = [0, 0], st = 0, bl = 0; O.rotation.order = 'YXZ';
  if (G.spare) { const m = new THREE.Matrix4().makeRotationY(Math.PI / 2).scale(new THREE.Vector3(.72, G.spare.s, G.spare.s)).setPosition(...G.spare.p); tyre?.setMatrixAt(4, m); rim.setMatrixAt(4, m); }
  const place = () => {
    wheels.forEach(([a, s], i) => { // each axle moves up and down with the road and tilts with it, whatever the body does
      const k = a.R / W.R, kw = a.W / W.W, j = i & 2; O2.position.set(0, (a.y ?? a.R) + (travel[j] + travel[j + 1]) / 2, a.z); O2.rotation.z = Math.atan((travel[j] - travel[j + 1]) / (2 * a.x)); O2.updateMatrix(); O.position.set(a.x * s, 0, 0); O.rotation.set(s > 0 ? spin[i >> 1] : -spin[i >> 1], (s < 0 ? Math.PI : 0) - (i < 2 ? st * .40 : 0), 0); O.scale.set(kw, k, k); O.updateMatrix(); O.matrix.premultiply(O2.matrix); tyre?.setMatrixAt(i, O.matrix); rim.setMatrixAt(i, O.matrix);
      const q = O.rotation.x; O.rotation.x = 0; O.updateMatrix(); O.matrix.premultiply(O2.matrix); if (cal) cal.setMatrixAt(i, O.matrix); O.rotation.x = q;
      if (blur.visible) { const n = G.xo * kw - .012, ry = O.rotation.y; O.position.x += Math.cos(ry) * n; O.position.z -= Math.sin(ry) * n; O.scale.set(1, W.rim * k, W.rim * k); O.updateMatrix(); O.matrix.premultiply(O2.matrix); blur.setMatrixAt(i, O.matrix); }
    }); for (const m of [tyre, rim, cal, blur]) if (m) m.instanceMatrix.needsUpdate = true;
  };
  const far = low ? farCar(G.far, lit ? farS : null) : null, near = group.children.filter(o => o !== shadow); let isFar = false; if (far) group.add(far.mesh);
  const col = new THREE.Color(), hsl = {}; let fin = finish, brakeS = 0, boostS = 0;
  const lights = () => {
    const c = U.uCh.value, o = siren.out; if (!siren.on) { c[6] = c[7] = farS.value.x = farS.value.y = IDLE; o.setRGB(0, 0, 0); o.k = 0; return; } flashAt(o);
    const x = o.x, y = o.y; c[6] = IDLE + 4 * x; c[7] = IDLE + 5.5 * y; farS.value.set(IDLE + 4 * x, IDLE + 5.5 * y); o.k = Math.max(x, y); const s = 1 / Math.max(.001, x + y); o.setRGB((siren.a.r * x + siren.b.r * y) * s, (siren.a.g * x + siren.b.g * y) * s, (siren.a.b * x + siren.b.b * y) * s);
  };
  const paint = () => {
    pm.userData.U.uFlop.value.copy(col).getHSL(hsl); const u = pm.userData.U, K = u.uK.value, dark = hsl.l < .12;
    const P = { gloss: [.42, 0, 1, .02, .25, .0], metallic: [.36, .46, 1, .03, .85, .05], matte: [.52, .25, .12, .55, .3, .03], chrome: [.09, 1, 1, .02, .3, .0] }[fin] ?? [.36, .46, 1, .03, .85, .05];
    pm.roughness = P[0]; pm.metalness = P[1]; pm.clearcoat = P[2]; pm.clearcoatRoughness = P[3]; K.x = P[4]; K.y = P[5] * (dark ? .4 : 1); pm.color.copy(col); if (fin === 'metallic') { pm.color.multiplyScalar(dark ? 1.6 : 1.12); if (hsl.l > .75) { pm.metalness = .18; pm.color.multiplyScalar(.74); } } if (fin === 'chrome') pm.color.lerp(new THREE.Color(1, 1, 1), .25);
    u.uFlop.value.setHSL((hsl.h + (hsl.h > .12 && hsl.h < .45 ? -.05 : .035) + 1) % 1, Math.min(1, hsl.s * 1.05), hsl.l * (hsl.s < .15 ? .55 : .36)); if (dark) u.uFlop.value.setHSL(hsl.h, hsl.s, hsl.l * 1.6 + .02);
    if (G.liv) { // second colour: white on strong and dark paints, near-black on pale and yellow ones, so the two always contrast
      const pale = .2126 * col.r + .7152 * col.g + .0722 * col.b > .42, ch = fin === 'chrome', W = ch ? .94 : .80, B = ch ? .035 : .010, s = u.uSec.value, k = u.uCon.value; if (pale) { s.setRGB(B, B, B * 1.5); k.setRGB(W, W, W); } else { s.setRGB(W, W, W); k.setRGB(.008, .012, .035); }
      if (G.liv.goldPale) pale ? u.uGold.value.copy(G.liv.goldPale) : u.uGold.value.set(0xffb21c); // gold letters turn red on pale paint
      if (G.liv.accent) { if (pale) s.copy(G.liv.accent); u.uGold.value.copy(pale ? G.liv.accent : W3.setRGB(W, W, W)); } // a car with its own stripe colour (ambulance: red on white)
      u.uLK.value.y = ch ? 1 : fin === 'metallic' ? .12 : 0;
    }
  };
  const api = {
    /** water cannon or null: aim(yaw, pitch) in radians (yaw + = the car's left, pitch + = up), nozzle = Object3D at the tip, +z is where the water goes */
    turret,
    police: !!police && !def.siren, hasSiren: lit, get siren() { return siren.on; },
    /** emergency lights on or off, at once. update() makes them flash */
    setSiren(on) { siren.on = !!on && lit; lights(); },
    /** colour of the light right now (a THREE.Color, the same object every time) with .k = strength 0..1. Black and 0 when off */
    sirenColor() { return siren.out; },
    /** the four wheels (front left, front right, rear left, rear right; left = +x): where they stand [x, z], how far each is up or down on its spring, and the most it can move. cars/ride.js sets them */
    contact, travel, wheelTravel,
    group, dims: def.dims, exhausts: def.exhausts.map(e => new THREE.Vector3(...e)), headlights: def.headlights.map(e => new THREE.Vector3(...e)), shadow, info: G.info,
    setColor(hex) { col.set(hex); paint(); far?.paint(col, G.liv && { sec: pm.userData.U.uSec.value, con: pm.userData.U.uCon.value, gold: pm.userData.U.uGold.value }); }, setFinish(f) { fin = f; paint(); },
    /** rivals far down the road are drawn as one simple mesh */
    get far() { return isFar; }, setFar(on) { if (!far || on === isFar) return; isFar = on; far.mesh.visible = on; for (const o of near) o.visible = !on; },
    update(dt, { speed = 0, steer = 0, brake = 0, boost = 0, night = 0, air = 0 } = {}) {
      dt = Math.min(.1, Math.max(0, dt || 0));
      spin[0] = (spin[0] + speed * dt / roll2[0]) % 6.28318; spin[1] = (spin[1] + speed * dt / roll2[1]) % 6.28318; st += (steer - st) * (1 - Math.exp(-14 * dt)); brakeS += (r1(brake) - brakeS) * (1 - Math.exp(-22 * dt)); boostS += (r1(boost) - boostS) * (1 - Math.exp(-9 * dt));
      bl = r1((Math.abs(speed) - 16) / 12); blur.visible = !isFar && bl > .01; bm.opacity = bl; U.uSpin.value = bl > .98 ? 1 : 0; const c = U.uCh.value; c[1] = 1.6; c[2] = 2.4 + 6.5 * brakeS + .5 * r1(night); c[3] = 2.0 + 1.6 * r1(night); c[4] = 0; c[5] = .03 + 7 * boostS; shadow.visible = air < .98; const gn = r1(night), ga = 1 - r1(air); glow.visible = !isFar && !low && ga > .02 && brakeS > .03; glow.material.uniforms.uA.value.setRGB(0, 0, 0); glow.material.uniforms.uB.value.setRGB(.5, .008, .01).multiplyScalar((brakeS * (.12 + .75 * gn)) * ga); if (siren.on) lights(); if (!isFar) place(); { const [a, b, c, d] = travel, z = A.f.z - A.r.z; shadow.rotation.set(-Math.atan((a + b - c - d) / 2 / z), 0, Math.atan((a - b) / A.f.x / 4 + (c - d) / A.r.x / 4), 'YXZ'); shadow.position.y = .014 + (c + d) / 2 - (a + b - c - d) / 2 * A.r.z / z; } // the contact shadow lies on the road too, not on the leaning body
    },
    dispose() { far?.dispose(); pm.dispose(); um.dispose(); bm.dispose(); glow.material.dispose(); for (const m of [tyre, rim, cal, blur]) m?.dispose(); group.removeFromParent(); }
  };
  lights(); api.setColor(color ?? def.defaultColor); api.update(0, {}); return api;
}
