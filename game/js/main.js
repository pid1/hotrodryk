import * as THREE from 'three';
import './lib/atmosphere.js';
import { settle } from './cars/ride.js'; import { buildWorld } from './lib/world.js'; import { Post } from './lib/post.js'; import { View, layout, together } from './views.js'; import { clamp, damp, lerp, smoothstep } from './lib/noise.js';
import { Race, BOOST_T, BOOST_V } from './race.js'; import { Fx, makeNitro } from './fx.js'; import { Bottles } from './bottles.js'; import { Loot, SirenWash } from './loot.js'; import { Garage } from './garage.js';
import { CARS, CLASSES, COLORS, FINISHES, createCar, preloadCars } from './cars.js'; import { UI } from './ui/ui.js'; import { CrewStage, firePlaces } from './crew/stage.js'; import { GameAudio } from './audio.js';
import coast from './levels/coast.js'; import neon from './levels/neon.js'; import canyon from './levels/canyon.js'; import muertos from './levels/muertos.js'; import west from './levels/west.js'; import space from './levels/space.js'; import reef from './levels/reef.js'; import snow from './levels/snow.js'; import site from './levels/site.js'; import stadium from './levels/stadium.js'; import germany from './levels/germany.js'; import america from './levels/america.js'; import texas from './levels/texas.js';
export const TITLE = 'HOT'; const LEVELS = [coast, neon, canyon, muertos, west, space, reef, snow, site, stadium, germany, america, texas], Q = new URLSearchParams(location.search), $ = document.getElementById('game');
const touch = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 1;
// px = canvas pixels at most; msaa etc. = post options. `scale` lowers only the internal 3D resolution.
// Tracks and cars know three qualities. Ultra is "high" drawn at up to 4K and scaled down, with finer light and shadow; tracks can add more when build() gets `ultra`.
const TIERS = { ultra: { ss: 1.5, px: 8.3e6, dpr: 3, post: { msaa: 4, bloomDiv: 2, ao: true, shafts: true, sharpen: .2, fine: true } }, high: { px: 3.2e6, dpr: 2, post: { msaa: 4, bloomDiv: 2, ao: true, shafts: true, sharpen: .3 } }, medium: { px: 1.9e6, dpr: 1.5, post: { msaa: 2, bloomDiv: 4, ao: true, shafts: true, sharpen: .45 } }, low: { px: 1.05e6, dpr: 2, post: { msaa: 2, bloomDiv: 4, ao: false, shafts: false, sharpen: .55 } } };
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.setPixelRatio(1); renderer.info.autoReset = false; $.append(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, .2, 9000), audio = new GameAudio(), garage = new Garage(renderer, (id, o) => createCar(id, o)); garage.asPolice = s => asPolice(s); garage.voice = id => carInfo(id).voice;
const FAR = { low: 30, medium: 60, high: 130, ultra: 1e6 }; // metres at which a rival becomes one simple mesh
const isNight = l => l.night ?? l.id === 'neon';
// One view per player. `pair` = two people are racing: everything is drawn one quality step lower then (`drop` steps when that is still too slow).
const main = new View(0); let views = [main], near = false, pair = false, drop = 1;
let mode = 'menu', world, race, fx, bolts, cars = [], state, tier, post, scale = 1, W = 1, H = 1, t = 0, slow = 1, slowT = 0, cd = 0, cdN = 4, finT = 0, paused = false, stale = false, loot, wash, crew, sirenPick = [null, null], headlight, busy = false, token = 0;
const ui = new UI({ root: document.getElementById('ui'), cars: CARS, classes: CLASSES, colors: COLORS, finishes: FINISHES, levels: LEVELS, title: TITLE, on: {
  garage: s => { state = { ...s }; garage.set(s); if (mode === 'menu') setViews(s.mate ? 2 : 1); }, race: s => { state = { ...s }; startRace(); }, pause: () => { if (mode === 'race' && !paused) { paused = true; audio.suspend(); ui.showPause(race.over); } }, resume: () => { goOn(); ui.showHUD(); },
  restart: () => { paused = false; audio.resume(); if (!world || state.levelId !== world.level.id || world.rebuild) return startRace(); try { setupRace(); } catch (e) { console.error(e); toMenu(); } }, quit: () => { paused = false; audio.resume(); toMenu(); },
  join: s => { if (race?.join(s.crew)) { state = { ...s }; s.crew ? seated() : regroup(); } else { ui.two = false; ui.showHUD(); } goOn(); }, leave: (n, s) => { if (race?.crew?.seats > 1) { race.leave(n); state = { ...s }; seated(); } else if (race?.leave(n)) { state = { ...s }; if (!n) { main.chase = views[1].chase; sirenPick.reverse(); } regroup(); } goOn(); },
  steer: (x, n) => race?.setSteer(x, n), spin: (d, n) => { if (mode === 'race' && !paused) race?.spin(d, n); }, boost: n => race?.boost(n), siren: n => crewKey(n) || toggleSiren(race?.crew ? 0 : n), hold: (v, n) => race?.crew?.take('hold', n, v), hose: x => { if (race?.crew?.seats < 2) race.crew.own(x); }, testSiren: () => garage.test(audio), sound: n => { audio.unlock(); audio.sfx(n); },
  setting: (k, v) => { if (k === 'sound') audio.setSound(v); if (k === 'music') audio.setMusic(v); if (k === 'quality') { forced = null; try { localStorage.removeItem('hr_tier'); } catch { } drop = 1; A.cut = null; A.ceil = 1; A.good = 0; A.wait = 3; retier(); fits(); } if (k === 'autodrive' || k === 'alwaysWin') race?.set(k, v); } } });
const meters = new Bottles(renderer, ui); // the boost meters, drawn over the finished picture
function autoTier() { if (Q.get('q')) return Q.get('q'); const s = ui.settings.quality; if (s && s !== 'auto') return s; if (forced) return forced; if (touch) return bench && bench < 3 ? 'medium' : 'low'; if (bench) return bench < 1.5 ? 'ultra' : bench < 5 ? 'high' : bench < 12 ? 'medium' : 'low'; return touch ? 'low' : 'medium'; }
// How fast is this graphics chip really? Times the showroom drawn at a fixed size (ms per frame), instead of guessing from the device name.
let bench = 0, forced = null; const ORDER = ['low', 'medium', 'high', 'ultra'], detail = () => tier === 'ultra' ? 'high' : tier;
function benchmark() { const gl = renderer.getContext(), px = new Uint8Array(4), P = new Post(renderer, garage.scene, garage.cam, { msaa: 4, bloomDiv: 2, ao: false, shafts: false }); P.setSize(1600, 1000); garage.update(.016, 1.6); const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px), run = n => { const a = performance.now(); for (let i = 0; i < n; i++) P.render(); sync(); return (performance.now() - a) / n; }; run(2); const quick = run(2); bench = quick > 40 ? quick : Math.min(run(8), run(8)); P.dispose(); }
/** the quality for now. Two views cost almost twice as much as one, so two players get a step less, and three quarters of the resolution when there is no lower step */
const stepped = () => { const n = autoTier(); return pair && !Q.get('q') ? ORDER[Math.max(0, ORDER.indexOf(n) - drop)] : n; }, startScale = () => (pair && !Q.has('fixed') && !Q.get('q') && ORDER.indexOf(autoTier()) < drop ? .75 : 1);
function setTier() { const n = stepped(), k = startScale(); meters.lite = n === 'low' || n === 'medium'; if (n === tier && post) { if (k < scale) { scale = k; resize(); } return; } tier = n; post?.dispose(); scale = k; post = new Post(renderer, scene, camera, TIERS[tier].post); resize(); }
/** a new quality while a track is up: resolution, effects and shadows change at once, the scenery the next time it is built */
function retier() { setTier(); if (!world) return; post.setGrade(world.grade); post.sun = world.info.shaftDir ?? world.info.sunDir ?? null; world.setShadows(detail(), tier === 'ultra'); stale = true; }
/** was the scenery built for this quality? If not, the next race builds it again */
function fits() { if (world) world.rebuild = world.quality !== detail() || world.ultra !== (tier === 'ultra'); }
function size() { const T = TIERS[tier], w = innerWidth, h = innerHeight, r = Math.min((devicePixelRatio || 1) * (T.ss ?? 1), T.dpr, Math.sqrt(T.px / (w * h))); return [Math.max(320, Math.round(w * r)), Math.max(180, Math.round(h * r))]; }
function resize() { const [cw, ch] = size(); if (renderer.domElement.width !== cw || renderer.domElement.height !== ch) renderer.setSize(cw, ch, false); const two = views.length > 1, [vw, vh] = two ? layout(views, cw, ch) : [cw, ch]; W = Math.round(vw * scale); H = Math.round(vh * scale); post.setSize(W, H); camera.aspect = two ? vw / vh : innerWidth / innerHeight; if (!two) camera.userData.px = null; camera.updateProjectionMatrix(); stale = true; }
/** one view in the menu and for one player; two in the picker and for two players */
function setViews(n) { if (views.length === n) return; views = n > 1 ? [main, new View(1)] : [main]; near = false; resize(); }
addEventListener('resize', () => resize()); document.addEventListener('visibilitychange', () => { last = performance.now(); if (document.hidden) { if (mode === 'race' && !paused && race?.state === 'race' && !race.over && !race.player.finished) { paused = true; ui.showPause(); } audio.suspend(); } else if (!paused) audio.resume(); });
for (const e of ['pointerdown', 'keydown', 'gamepadconnected']) addEventListener(e, () => { audio.unlock(); if (mode === 'menu') audio.playMusic('menu'); }, { capture: true });

const goOn = () => { paused = false; last = performance.now(); audio.resume(); };
function toMenu() { ui.two = false; setViews(1); garage.quiet(audio); token++; busy = false; mode = 'menu'; clearRace(); if (pair) { pair = false; setTier(); } state = ui.choice; garage.set(state); world?.dispose(); world = null; audio.engine({ on: false, rpm: 0, load: 0, speed: 0, boost: 0 }); audio.pair(false); audio.skid(0); audio.wind(0); audio.playMusic('menu'); ui.showMenu(); }
// Lights and siren are one switch. Rescue vehicles have them built in; the other cars have them in their police version. On from the start only when you are the
// police; after that the player's own choice is kept until the page is closed.
const carInfo = id => CARS.find(c => c.id === id) ?? CARS[0], asPolice = s => !carInfo(s.carId).siren && (s.mode === 'police' || (s.mode !== 'outlaw' && !!s.police)), hasSiren = n => !!cars[n] && (cars[n].police || carInfo(lookOf(n).carId).siren);
/** what player n chose */
const lookOf = n => (n ? { ...state, ...state.mate } : state);
const sirenOn = n => sirenPick[n] ?? (race?.mode === 'police' || race?.mode === 'fire');
function setSiren(n) { const has = hasSiren(n); if (has) cars[n].setSiren?.(sirenOn(n)); if (race.crew) { if (!n) for (const i of [0, 1]) ui.setSiren(has, has && sirenOn(0), i); } else ui.setSiren(has, has && sirenOn(n), n); } // one car: its lights are for whoever drives
function toggleSiren(n = 0) { if (mode !== 'race' || paused || n >= race.players.length || !hasSiren(n)) return; sirenPick[n] = !sirenOn(n); setSiren(n); audio.sfx(sirenPick[n] ? 'sirenOn' : 'sirenOff'); }
/** two people in one car: whoever isn't driving swaps seats with the key that is the siren for the driver */
function crewKey(n) { const c = race?.crew; if (!(c?.seats > 1) || n === c.driver) return false; if (mode === 'race' && !paused) c.take('swap', n); return true; }
const stage = () => new CrewStage({ scene, world, race, cars, audio, quality: detail(), night: isNight(world.level) });
/** somebody sat down in the one car, or got up: nothing else about the race changes */
function seated() { if (!crew) crew = stage(); crew.seats(); ui.setDriver(race.crew.driver); ui.fresh(); setSiren(0); stale = true; }
/** the two nearest sirens are heard, never more: the players' first, then whichever police car is closest */
function hearSirens() {
  const L = [], P = race.players; for (const m of P) if (hasSiren(m.n) && sirenOn(m.n)) L.push({ volume: finT > 0 ? .25 : P.length > 1 ? .45 : .55, distance: 0, voice: carInfo(lookOf(m.n).carId).voice }); if (race.mode === 'outlaw' && finT < 2.5) { const near = race.cars.slice(P.length).map(c => [Math.min(...P.map(m => Math.abs(c.s - m.car.s))) + (c.smash > 0 ? 60 : 0), c.i]).sort((a, b) => a[0] - b[0]); for (const [d, i] of near) if (L.length < 2 && d < 120) L.push({ volume: .3, distance: d, voice: carInfo(cars[i].group.name).voice }); }
  for (let k = 0; k < 2; k++) audio.siren?.(!!L[k], { ...L[k], slot: k });
}
const noSirens = () => { for (let k = 0; k < 2; k++) audio.siren?.(false, { slot: k }); };
function clearRace() { noSirens(); crew?.dispose(); crew = null; loot?.dispose(); wash?.dispose(); loot = wash = null; fx?.dispose(); fx = null; if (bolts) { bolts.removeFromParent(); bolts.geometry.dispose(); bolts.material.dispose(); bolts = null; } for (const c of cars) { c.group.removeFromParent(); c.dispose?.(); } cars = []; headlight?.removeFromParent(); headlight = null; race = null; }
const frameYield = () => new Promise(r => { let done = 0; const f = () => done++ || r(); requestAnimationFrame(f); setTimeout(f, 60); });
async function startRace() {
  if (busy) return; garage.quiet(audio); busy = true; const me = ++token; mode = 'loading'; ui.showLoading(.02, ''); await frameYield(); await frameYield(); clearRace(); world?.dispose(); world = null; pair = !!state.mate; setTier();
  try {
    const lv = LEVELS.find(l => l.id === state.levelId) ?? LEVELS[0]; const w = await buildWorld(lv, { scene, renderer, camera, quality: detail(), ultra: tier === 'ultra', onProgress: (f, m) => ui.showLoading(f * .8, m) }); if (me !== token) return w.dispose(); world = w; post.setGrade(w.grade); post.sun = w.info.shaftDir ?? w.info.sunDir ?? null;
    ui.showLoading(.82, ''); await frameYield(); await preloadCars?.(undefined, ['low']); if (state.mode === 'outlaw') await preloadCars?.(undefined, ['low'], true); if (me !== token) return; setupRace(true);
    // compile + touch every texture around the lap so nothing hitches mid-race
    post.rp.scene = scene; post.rp.camera = camera; post.setGrade(w.grade); for (const c of cars) c.group.visible = true;
    const R = w.info.rex; if (R) { R.onRoar = () => { if (mode === 'race' && finT === 0) { audio.sfx('roar'); for (const v of views) jolt(v, .5); } }; R.onStep = k => { if (mode === 'race' && finT === 0) { for (const v of views) jolt(v, k * .55); if (k > .35) audio.sfx('land'); } }; }
    renderer.setRenderTarget(post.sceneRT); await Promise.race([renderer.compileAsync(scene, camera), new Promise(r => setTimeout(r, 8000))]); renderer.setRenderTarget(null); if (me !== token) return; ui.showLoading(.88, ''); await frameYield();
    const culled = []; scene.traverse(o => { if (o.isMesh && o.frustumCulled) { culled.push(o); o.frustumCulled = false; } }); const gl = renderer.getContext(), px = new Uint8Array(4); // one pass uploads every buffer; readPixels waits for the GPU while the loading screen still covers it
    for (let i = 0; i < 8; i++) { const s = i / 8 * w.track.length; w.track.at(s, 0, 3, camera.position); camera.lookAt(w.track.at(s + 30, 0, 2)); camera.updateMatrixWorld(); w.update(.016, t, camera.position, undefined); fx.update(.016, camera, 0, H); post.render(); if (i === 0) for (const o of culled) o.frustumCulled = true; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); ui.showLoading(.89 + i * .014, ''); await frameYield(); if (me !== token) return; }
    for (let i = 0; i < 3; i++) { chase(main, .016, .016); fx.update(.016, camera, 0, H); w.update(.016, t, cars[0].group.position, undefined); post.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); await frameYield(); if (me !== token) return; } for (const v of views) v.chase = null; await meters.warmUp(); if (me !== token) return;
    busy = false; begin();
  } catch (e) { console.error(e); busy = false; toMenu(); }
}
/** how far the back steps out in bends: heavy ones hardly, rally and muscle cars a lot. Only a look */
const LOOSE = { street: 1.25, dirt: 1.25, monster: .55, cruiser: 1.1, firetruck: .4, ambulance: .55 }, calm = matchMedia('(prefers-reduced-motion: reduce)');
const RIVAL = ['#f4c20d', '#1d6fe0', '#18a558', '#f26b1d', '#e9edf2', '#8f2fd6', '#14b8b0', '#d81e3a'];
/** which cars you race against. Rescue vehicles turn up in a plain race now and then; the police chasing you are mostly cruisers */
function castFor(m) {
  const base = CARS.filter(c => !c.siren).map(c => c.id), extra = CARS.filter(c => c.siren && c.id !== state.carId && c.id !== state.mate?.carId).map(c => c.id), n = base.indexOf(state.carId), free = base.filter(id => id !== state.mate?.carId), a = race.cars.slice(1).map((_, i) => state.mate ? free[(n + i + 1) % free.length] : base[(n + i + 1) % base.length]), r = Q.has('seed') ? (+Q.get('seed') * .381) % 1 : Math.random();
  if (m === 'outlaw') return a.map((id, i) => i % 3 === 2 || !extra.length ? id : 'cruiser'); if (m === 'race' && extra.length && r < .4) a[race.players.length + Math.floor(r * 10)] = extra[Math.floor(r * 97) % extra.length]; return a;
}
function setupRace(first) {
  clearRace(); const o = ui.settings, n = state.mate ? 2 : 1; setViews(n); race = new Race(world.track, world.ramps, world.pads, { mode: state.mode ?? 'race', players: state.crew ? 2 : n, crew: !!state.crew, ...(state.mode === 'fire' && { fires: firePlaces(world) }), laps: world.level.laps ?? 2, autodrive: o.autodrive, alwaysWin: o.alwaysWin, calm: calm.matches, seed: Q.has('seed') ? +Q.get('seed') : (Math.random() * 1e6) | 0 }, onEvent); race.obstacles = world.info.obstacles ?? null; // live [{s,d,r}] things standing on the road (e.g. the T. rex's feet)
  dress(); for (const v of views) Object.assign(v, { chase: null, shake: 0, flash: 0, fin: 0 }); slow = 1; slowT = 0; finT = 0; mode = first ? 'loading' : 'race'; for (const [i] of cars.entries()) { place(i, .016); see(i, main); if (cars[i].group.visible) burn(i, .016); } if (!first) begin();
}
/** builds the cars and effects for the race as it stands. A rival keeps its looks (`skin`) when somebody joins or leaves */
function dress() {
  fx = new Fx(scene, detail()); fx.night = isNight(world.level); fx.tires = world.level.tires ?? (world.level.dirt ? 'dust' : 'smoke'); if (world.level.dust) fx.dust = world.level.dust; world.info.onSfx = n => { if (finT === 0) audio.sfx(n); }; bolts = makeNitro(race, detail() !== 'high'); scene.add(bolts); const M = race.mode, N = race.players.length, cast = castFor(M), worn = [state.color, state.mate?.color];
  race.cars.forEach((c, i) => {
    const me = i < N ? lookOf(i) : null; if (!me) c.skin ??= (id => ({ id, police: M === 'outlaw' && !carInfo(id).siren, color: M === 'outlaw' || carInfo(id).siren ? carInfo(carInfo(id).siren ? id : 'cruiser').defaultColor : RIVAL.filter(x => !worn.includes(x))[N > 1 ? (i - 1) % 6 : i - 1], finish: 'metallic' }))(cast[i - 1]);
    const { id, police, color, finish } = me ? { id: me.carId, police: asPolice(me), color: me.color, finish: me.finish } : c.skin; c.loose = LOOSE[id] ?? LOOSE[carInfo(id).cls] ?? 1; const car = createCar(id, { police, color, finish, quality: (!me && tier !== 'ultra') || tier === 'low' ? 'low' : 'high' }); car.ph = Math.random() * 9; scene.add(car.group); cars.push(car); fx.addCar(car, me ? 0xff4a10 : 0xff2a12, color); if (!me && M === 'outlaw') car.setSiren?.(true);
  });
  if (M === 'police') loot = new Loot(scene, cars, cars.slice(N).map((_, i) => [i + N, 1.25]), detail() === 'low'); if (M === 'outlaw' || race.players.some(m => hasSiren(m.n))) wash = new SirenWash(scene, cars); for (let n = 0; n < 2; n++) setSiren(n); audio.pair(N > 1); if (race.crew) { crew = stage(); ui.setDriver(race.crew.driver); }
}
/** somebody joined or left in the middle of a race: the same race goes on with other cars and views */
function regroup() {
  const old = race.cars[1]; if (race.players.length < 2 && race.mode === 'race' && !old.skin) { const g = ui.mate; old.skin = { id: g.carId, police: false, color: g.color, finish: g.finish }; } // whoever leaves in a race stays on the road as a rival
  const r = race; clearRace(); race = r; pair = race.players.length > 1; drop = 1; A.cut = null; A.ceil = 1; A.good = 0; A.wait = 4; setViews(pair ? 2 : 1); retier(); fits(); ui.fresh(); post.rp.scene = scene; post.rp.camera = camera; dress(); for (const [i] of cars.entries()) place(i, .016); stale = true;
}
function begin() { mode = 'race'; paused = false; cd = 3.9; cdN = 4; ui.fresh(); ui.showHUD(); ui.cue(5.2); audio.playMusic(world.level.music ?? world.level.id); last = performance.now(); }
const _w = new THREE.Vector3(), _v = new THREE.Vector3();
const say = (m, k) => { if (k === 'lap') ui.toast(m, k); }; // only lap banners: stunt, smash and boost words were distracting
/** what a controller shakes for, and how (RUMBLE in ui/pad.js) */
const FEEL = { boost: 'boost', land: 'land', bump: 'bump', smash: 'bump', shove: 'bump', touch: 'bump', catch: 'bump' };
/** something happened to player m: their side shakes and flashes. Slow motion would hold up the other one, so two players have none */
function onEvent(n, d, m = 0) {
  const p = race.players[m].car, c = cars[m], V = views[m] ?? main, F0 = FP[m], v = _v.copy(F0.tan).multiplyScalar(p.v), slowly = s => { if (!race.two) slowT = s; }; crew?.event(n, d); if (FEEL[n]) ui.pads.rumble(race.crew?.seats > 1 ? race.crew.driver : m, FEEL[n]); _w.copy(c.group.position).y += .6;
  if (n === 'boost') { audio.sfx('boost'); V.shake = .5; V.flash = .16; V.flashC = '#ffd9a0'; fx.burst(_w.clone().addScaledVector(F0.tan, -2.4), v, 26); }
  else if (n === 'spin') { audio.sfx('spin'); if (!calm.matches) jolt(V, .15); fx.ring(_w.setY(_w.y - .4), v, F0.right, F0.tan, calm.matches); }
  else if (n === 'jump') { audio.sfx('ramp'); if (d > 1.3) say('BIG AIR!', 'air'); } else if (n === 'stuntStart') { audio.sfx('whoosh'); slowly(.55); } else if (n === 'land') { audio.sfx('land'); V.shake = Math.min(.9, .35 + d.air * .3); fx.burst(_w.setY(_w.y - .5), v, 22, world.level.dust ? 'dust' : 'smoke'); if (p.vyLand < -12) fx.burst(_w, v, 20); }
  else if (n === 'stunt') { audio.sfx('stunt'); say(d === 'flip' ? 'SUPER FLIP!' : 'BARREL ROLL!', 'stunt'); } else if (n === 'smash') { audio.sfx('smash'); say('SMASH!', 'smash'); V.shake = .9; slowly(.35); V.flash = .14; V.flashC = '#ffffff'; const o = cars[d.i].group.position; fx.burst(_w.set(o.x, o.y + .6, o.z), v, 60); fx.burst(_w, v, 14, 'smoke'); }
  else if (n === 'gone') { const o = cars[d.i].group; if (o.visible) fx.burst(_w.set(o.position.x, o.position.y + .8, o.position.z), X.set(0, 1.5, 0), 26, 'smoke'); }
  else if (n === 'catch') { audio.sfx('caught'); V.shake = .8; slowly(.4); const o = cars[d.i].group.position; X.copy(F0.tan).multiplyScalar(p.v * .92); loot?.spill(_w.set(o.x, o.y + 1.2, o.z), X, detail() === 'low' ? 18 : 34, o.y); fx.burst(_w, v, 34, 'coin'); }
  else if (n === 'shove') { audio.sfx('hit'); jolt(V, .3); fx.burst(_w.lerp(cars[d.i].group.position, .5), v, 16); } else if (n === 'swap') { audio.sfx('select'); ui.setDriver(d); }
  else if (n === 'nitro') bottlesFrom(d.at, d.n, m); // a bottle, a crash or a trick
  else if (n === 'pickup') { audio.sfx('pickup'); fx.burst(race.track.at(d.s, d.d, 1.2), v, 14, 'gold'); } else if (n === 'charge') { audio.sfx('select'); say('BOOST +1', 'boost'); } else if (n === 'pad') { audio.sfx('whoosh'); jolt(V, .3); } else if (n === 'bump') { audio.sfx('hit'); jolt(V, .35); const o = cars[d.i].group.position; fx.burst(_w.lerp(o, .5), v, 12); } else if (n === 'scrape') { audio.sfx('hit'); jolt(V, .25); fx.burst(_w.addScaledVector(F0.right, d * 1), v, 16); }
  else if (n === 'touch') { audio.sfx('hit'); for (const w of views) jolt(w, .15); fx.burst(_w.lerp(cars[d.i].group.position, .5), v, 8); } // the two players' cars bump: soft, and never anyone's loss
  else if (n === 'home') { audio.sfx('lap'); V.fin = .001; fx.burst(_w, v, 40, 'gold'); } // the first of two is there: their side celebrates while the other one drives on
  else if (n === 'lap') { audio.sfx('lap'); say(d === race.o.laps ? 'FINAL LAP!' : 'LAP ' + d, 'lap'); }
  else if (n === 'finish') { audio.sfx('win'); if (d.mode === 'outlaw' && d.place === 1) audio.sfx('escaped'); finT = .001; for (const w of views) w.fin ||= .001; slowly(1.2); const k = 'hr_best_' + world.level.id; let best = d.time; if (d.mode === 'race') try { best = Math.min(d.time, +localStorage[k] || 1e9); localStorage[k] = best; } catch { } finInfo = { ...d, best, stats: race.stats, total: race.cars.length }; say(d.place === 1 ? 'YOU WIN!' : 'FINISH!', 'win'); }
}
/** player n earned some nitrous bottles at a place in the world: they fly from there, as seen in that player's view, into their boost meter */
const eye = new THREE.PerspectiveCamera(), spot = new THREE.Vector3();
function bottlesFrom(at, amount, n = 0) { const v = views[n], two = views.length > 1; if (!v) return; if (two) v.look(eye); spot.copy(at).project(two ? eye : camera); const x = clamp(spot.x * .5 + .5, .05, .95), y = clamp(.5 - spot.y * .5, .1, .9); ui.gain(race.crew?.seats > 1 ? race.crew.driver : n, amount, (two ? (v.x + x * v.w) / renderer.domElement.width : x) * innerWidth, y * innerHeight); }
const thirds = q => Math.min(3, q.bottles / 3); // boosts in hand, counting single bottles
const jolt = (v, k) => { v.shake = Math.max(v.shake, k); };
// FP: the road under each player, F: under any other car
const road = () => ({ pos: new THREE.Vector3(), tan: new THREE.Vector3(0, 0, 1), right: new THREE.Vector3(1, 0, 0), up: new THREE.Vector3(0, 1, 0) });
let finInfo; const FP = [road(), road()], under = i => (i < race.players.length ? FP[i] : F), F = { pos: new THREE.Vector3(), tan: new THREE.Vector3(), right: new THREE.Vector3(), up: new THREE.Vector3() }, M = new THREE.Matrix4(), QA = new THREE.Quaternion(), E = new THREE.Euler(), X = new THREE.Vector3(), CP = new THREE.Vector3(), CL = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
/** puts car i on the road, turned the way it slides, tumbles and leans */
function place(i, dt) {
  const c = race.cars[i], m = cars[i], f = under(i); race.track.frame(c.s, f); const drift = c.slip, g = settle(m, c, race, f, race.tumble(c), dt, t);
  g.updateMatrixWorld(true); m.update(dt, { speed: c.v, steer: clamp(c.steer * .7 * (1 - Math.min(1, Math.abs(drift) * 3)) + race.track.curvature(c.s) * 18 - drift * 2.6, -1, 1), brake: c.brake, boost: c.boosting ? 1 : 0, t, night: isNight(world.level) ? 1 : 0, air: c.air ? 1 : 0 });
}
/** is car i drawn in this view, and as the simple mesh? Judged from where the shared camera is now */
function see(i, v) {
  const c = race.cars[i], m = cars[i], g = m.group;
  const vis = Math.abs(race.track.delta(race.cars[v.car].s, c.s)) < (tier === 'low' ? 200 : tier === 'medium' ? 300 : tier === 'high' ? 420 : 700); const chased = race.mode !== 'race', gone = i !== v.car && chased && race.state !== 'grid' && finT === 0 && camera.getWorldDirection(_v).dot(X.subVectors(g.position, camera.position)) < -5; // a chase keeps cars close together: don't draw the ones behind the camera, and simplify sooner
  g.visible = i === v.car || (!gone && !c.gone && vis && (race.state === 'grid' || g.position.distanceToSquared(camera.position) > (c.smash > 0 || v.fin > 0 ? 42 : 16))); /* a tumbling car never fills the screen */ let far = false; if (i !== v.car && g.visible) { const lim = FAR[tier] * (m.far ? .85 : 1) * (chased ? .35 : 1); const q = g.position.distanceToSquared(camera.position); let closer = 0; if (chased && tier !== 'ultra') for (let j = 0; j < cars.length; j++) if (j !== i && j !== v.car && cars[j]?.group.visible && cars[j].group.position.distanceToSquared(camera.position) < q) closer++; m.setFar?.(far = q > lim * lim || (closer > 1 && q > 150)); } /* in a chase only the two nearest get the detailed mesh */
  if ((views.length > 1 || v.fin > 0) && i !== v.car && g.visible && race.state !== 'grid') g.visible = !(v.block[i] = blocks(i, v)); /* nor may one hide the winner */ return far;
}
/** Half a screen has no room for a truck between the camera and your own car: is car i in the way? Low cars you see over stay. It comes back a little later than it left */
function blocks(i, v) {
  const o = cars[i], me = cars[v.car], c = camera.position; X.copy(me.group.position); X.y += me.dims.height * .6; X.sub(c); _v.copy(o.group.position).sub(c); const flat = Math.hypot(X.x, X.z), along = (_v.x * X.x + _v.z * X.z) / flat, side = Math.abs(_v.x * X.z - _v.z * X.x) / flat, more = v.block[i] ? .5 : 0;
  return along > -3 && along < flat - 1 + more && side < 1.5 + more && _v.y + o.dims.height > X.y / flat * Math.max(0, along - 2) - .25 - more;
}
/** boost fire, light trails and tire smoke of car i: once a frame, however many views there are. Uses the road frame place() left in FP or F */
function burn(i, dt) {
  const c = race.cars[i], f = under(i); fx.updateRig(fx.rigs[i], { boost: c.boosting || c.padT > .4, trail: c.v > 74, drift: c.air ? 0 : Math.abs(c.slip), whirl: c.whirl > 0, tan: f.tan, dust: world.level.dust && !c.air && (world.level.dirt || Math.abs(c.d) > race.half - 2), v: c.v }, dt, t, camera, i < race.players.length);
}
function chase(v, dt, rdt) {
  const p = race.cars[v.car], own = cars[v.car], T = race.track, sp = clamp(p.v / BOOST_V); camS = v.chase ??= { d: p.d, h: 0, dist: 7, fov: 60, roll: 0, side: 0, lx: 0 };
  if (race.state === 'grid') { // cinematic sweep over the grid
    const k = clamp(1 - cd / 3.9), e = k * k * (3 - 2 * k), two = views.length > 1, side = !two ? 1 : v === main ? -.55 : .55, /* two players: each camera comes in over its own side of the road, from behind, so nobody has to look for their car */ a = lerp(two ? 1 : 2.5, 0, e), r = lerp(11, 6.9, e) * (1 + tallness() * .4); T.frame(p.s, F); CP.copy(F.pos).addScaledVector(F.right, p.d + Math.sin(a) * r * side).addScaledVector(F.tan, -Math.cos(a) * r).addScaledVector(F.up, lerp(1.1, 2.25, e)); CL.copy(F.pos).addScaledVector(F.right, p.d * lerp(1, .9, e)).addScaledVector(F.tan, 9 * e).addScaledVector(F.up, lerp(.7, 1.05, e)); camera.position.copy(CP); camera.up.copy(UP); camera.lookAt(CL); setFov(lerp(46, 60, e)); return;
  }
  if (v.fin > 0) { const a = .5 + v.fin * .55, r = 7.5 * (1 + tallness() * .45); T.frame(p.s, F); CP.copy(own.group.position); CL.copy(CP).addScaledVector(F.up, .55); CP.addScaledVector(F.right, Math.sin(a) * r * .8).addScaledVector(F.tan, Math.cos(a) * r).addScaledVector(F.up, 1.5 + Math.sin(v.fin * .4) * .6); const d = p.d + Math.sin(a) * r * .8, e = race.half - .8, on = clamp(d, -e, e), g = race.ground(p.s + Math.cos(a) * r, on)?.h ?? 0; CP.addScaledVector(F.right, on - d); /* over the road: no posts in between */ v.finUp = v.fin < .1 ? g : damp(v.finUp, g, 6, rdt); CP.addScaledVector(F.up, v.finUp); /* over a ramp, not in it */ const k = smoothstep(0, 1.1, v.fin); if (views.length > 1) camera.position.addScaledVector(F.tan, p.v * dt); /* no slow motion for two: ride along */ camera.position.lerpVectors(camera.position, CP, k < 1 ? k * .3 : 1); camera.up.copy(UP); camera.lookAt(CL); setFov(damp(camera.fov, 52, 3, rdt)); return; }
  const b = p.boosting ? 1 : p.padT > 0 ? .5 : 0; camS.d = damp(camS.d, p.d * .86, 5.5, dt); camS.h = damp(camS.h, p.h * (p.air ? .72 : .95), p.air ? 4.5 : 9, dt); camS.dist = damp(camS.dist, 6.1 + b * .9 + (p.air ? 1.6 : 0) - sp * .3, 4, dt); camS.fov = damp(camS.fov, 57 + sp * 11 + b * 13, 4.5, dt); camS.roll = damp(camS.roll, clamp(T.curvature(p.s) * 6 + p.steer * .035, -.07, .07), 4, dt); camS.lx = damp(camS.lx, T.curvature(p.s + 25) * 160, 3, dt);
  const up = tallness(), tall = Math.max(0, own.dims.height - 1.25) + (crew?.grab ? 1.1 : 0); T.at(p.s - camS.dist * (1 + up * .32) - tall * 1.1, camS.d, 2.05 + up * .75 + tall * 1.05 + camS.h + (p.air ? .5 : 0), CP); // see over tall trucks
  T.at(p.s + 13, p.d * lerp(.8, .93, up) + clamp(camS.lx, -1.6, 1.6), 1 - up * .9 + camS.h * .85, CL); v.shake = damp(v.shake, 0, 4.2, rdt); const a = v.shake * .16 + Math.max(0, sp - .62) * .03; CP.x += Math.sin(t * 71) * a; CP.y += Math.sin(t * 83 + 1) * a; CP.z += Math.cos(t * 67) * a; T.frame(p.s, F); camera.position.copy(CP); camera.up.copy(F.up).addScaledVector(F.right, camS.roll); camera.lookAt(CL); setFov(camS.fov);
}
const tallness = () => clamp((1.05 - camera.aspect) / .55); // 0 = wide screen, 1 = phone held upright
function setFov(f) { f = Math.min(98, f * (1 + tallness() * .24)); if (Math.abs(f - camera.fov) > .01) { camera.fov = f; camera.updateProjectionMatrix(); } }
/** what a track is told about the car a view belongs to */
function tell(v) { const p = race.cars[v.car], q = v.player; q.pos.copy(cars[v.car].group.position); q.s = race.track.wrap(p.s); q.d = p.d; q.speed = p.v; q.lap = Math.max(0, Math.floor(p.s / race.track.length)); q.track = race.track; }
const lootAt = i => { const c = race.cars[i]; race.track.frame(c.s, F); return { v: c.v, tan: F.tan, floor: cars[i].group.position.y - c.h, out: c.out }; };
const washFor = v => wash?.update(i => { const c = race.cars[i]; if (c.gone || Math.abs(c.s - race.cars[v.car].s) > 160) return null; race.track.frame(c.s, F); F.pos.addScaledVector(F.right, c.d).addScaledVector(F.up, .07 + (c.air ? 0 : c.h)); return F; }, isNight(world.level) ? .85 : .4, camera, isNight(world.level) ? 1.5 : .9);
/** Two views: first everything that happens once (cars, fire, smoke), and each view's camera with the cars it shows... */
function both(dt, rdt) {
  for (let i = 0; i < cars.length; i++) place(i, dt);
  for (const v of views) { v.look(camera); chase(v, dt, rdt); v.keep(camera); v.look(camera); tell(v); v.speed = clamp(race.cars[v.car].v / BOOST_V); for (let i = 0; i < cars.length; i++) { v.simple[i] = see(i, v); v.show[i] = cars[i].group.visible; } }
  main.look(camera); for (let i = 0; i < cars.length; i++) if (cars[i].group.visible = views.some(v => v.show[i])) { race.track.frame(race.cars[i].s, under(i)); burn(i, dt); }
  loot?.update(dt, lootAt, camera); bolts.userData.tick(t); fx.update(dt, camera, main.speed, H);
}
/** ...then each view is drawn. The track is asked again for the second one, so what it hides, simplifies, lights and times follows that player. Shadows are drawn
 *  once when the cars are close together, otherwise once per view. */
function drawBoth(dt, rdt, draw) {
  const gap = race.cars[views[1].car].s - race.cars[0].s, SM = renderer.shadowMap; near = together(gap, world.reach, near);
  views.forEach((v, n) => {
    if (n && !draw) return; v.look(camera); cars.forEach((c, i) => { c.group.visible = v.show[i]; if (v.show[i]) c.setFar?.(v.simple[i]); });
    if (n) world.look(t, v.player.pos, v.player, !near); else world.update(dt, t, v.player.pos, v.player, near ? gap : 0); if (!draw) return;
    fx.face(camera, v.speed, H, fx.rigs[v.car], v.show); washFor(v); if (n) loot?.update(0, lootAt, camera);
    post.speedBlur = v.fin > 0 ? 0 : smoothstep(.64, 1, v.speed) * .32; /* softer than one player's: half a screen is all edge */ post.flash(v.flashC, v.flash); SM.autoUpdate = !(n && near); post.render(n ? 0 : rdt, v); SM.autoUpdate = true;
  });
}
let camS, last = performance.now(), jsMs = 0, probe = null; const player = main.player;
function tick(now) {
  requestAnimationFrame(tick); ui.frame(now); const rdt = Math.min(.05, Math.max(.001, (now - last) / 1000)); last = now; if (paused && stale && mode === 'race' && world) { stale = false; post.rp.scene = scene; post.rp.camera = camera; views.length > 1 ? drawBoth(0, 0, true) : post.render(0); meters.draw(0, race.crew?.seats ?? views.length); } if (paused || mode === 'loading') return; stale = false; adapt(rdt); const j = performance.now(); probe?.begin(); renderer.info.reset(); frame(rdt); const ms = performance.now() - j; probe?.end(ms); jsMs += (ms - jsMs) * .05;
}
function frame(rdt, draw = true) {
  t += rdt; if (mode === 'menu') { const duo = views.length > 1; garage.update(rdt, duo ? views[0].w / views[0].h : innerWidth / innerHeight, duo); if (draw && garage.car && !ui.covered) { post.rp.scene = garage.scene; post.rp.camera = garage.cam; post.setGrade({ exposure: 1, contrast: 1.08, vignette: .45, bloom: { strength: .22, radius: .7, threshold: 1.4 } }); post.speedBlur = 0; post.flash('#fff', 0); if (duo) views.forEach((v, n) => { garage.look(n); post.render(n ? 0 : rdt, v); }); else post.render(rdt); } return; }
  if (post.rp.scene !== scene) { post.rp.scene = scene; post.rp.camera = camera; post.setGrade(world.grade); }
  slowT = Math.max(0, slowT - rdt); slow = damp(slow, slowT > 0 ? .42 : 1, slowT > 0 ? 14 : 6, rdt); const dt = rdt * slow;
  if (race.state === 'grid') { cd -= rdt; const n = Math.ceil(cd - .6); if (n < cdN && n >= 1 && n <= 3) { cdN = n; ui.showCountdown(n); audio.sfx('count'); } if (cd <= .3) { ui.showCountdown('GO!'); audio.sfx('go'); race.start(); for (const v of views) v.shake = .4; } }
  let left = dt; while (left > 1e-5) { const h = Math.min(left, 1 / 90); race.step(h); left -= h; }
  const p = race.player, two = views.length > 1; bolts.visible = finT === 0; /* none in front of the winner */ if (two) both(dt, rdt); else { for (let i = 0; i < cars.length; i++) { place(i, dt); see(i, main); if (cars[i].group.visible) burn(i, dt); } chase(main, dt, rdt); tell(main); } if (world.info.roarAt && finT === 0 && player.s / race.track.length > world.info.roarAt && player.s / race.track.length < world.info.roarAt + .06 && race.roarLap !== player.lap) { race.roarLap = player.lap; audio.sfx('roar'); }
  if (!two) loot?.update(dt, lootAt, camera); crew?.update(dt); hearSirens();
  if (!two) { washFor(main); bolts.userData.tick(t); fx.update(dt, camera, clamp(p.v / BOOST_V), H); world.update(dt, t, player.pos, player); }
  let wind = 0; for (const { n, car: c } of race.players) { const v = clamp(c.v / BOOST_V), gear = clamp(c.v / 74) * 5, g = c.v > 74 ? 5 : Math.floor(gear), rpm = race.state === 'grid' ? .25 + Math.max(0, Math.sin(t * 5 + n)) * .4 : c.air ? .95 : .42 + (c.v > 74 ? .4 : (gear - g) * .5); audio.engine({ on: true, rpm, load: c.brake ? .1 : .85, speed: v, boost: c.boosting ? 1 : 0, airborne: c.air }, n); audio.skid(c.air ? 0 : c.whirl > 0 ? .5 : smoothstep(.16, .5, Math.abs(c.slip)) * .8, n); wind = Math.max(wind, v); } audio.wind(smoothstep(.45, 1, wind));
  for (const v of views) if (v.fin > 0) v.fin += rdt;
  if (finT > 0) { finT += rdt; if (finT > 3.4 && !finInfo.shown) { finInfo.shown = true; ui.showResults(finInfo); } }
  else ui.updateHUD({ sides: two ? race.players.map(q => ({ boosts: thirds(q), boostActive: q.car.boosting, boostLeft: q.car.boostT / BOOST_T })) : race.crew?.seats > 1 ? [0, 1].map(n => (n === race.crew.driver ? { boosts: thirds(race.players[0]), boostActive: p.boosting, boostLeft: p.boostT / BOOST_T } : {})) : null, place: race.place, total: cars.length, lap: Math.min(race.o.laps, (two ? race.lap ?? 0 : player.lap) + 1), laps: race.o.laps, boosts: thirds(race.players[0]), boostActive: p.boosting, boostLeft: p.boostT / BOOST_T, airborne: p.air, time: race.t - (race.t0 ?? race.t), mode: race.mode, left: race.mode === 'police' || race.mode === 'fire' ? race.left : null });
  for (const v of views) v.flash = damp(v.flash, 0, 7, rdt); if (two) { drawBoth(dt, rdt, draw); if (draw) meters.draw(rdt, 2); return; } if (!draw) return; post.speedBlur = finT > 0 ? 0 : smoothstep(.64, 1, clamp(p.v / BOOST_V)) * .62; post.flash(main.flashC, main.flash); post.render(rdt); meters.draw(rdt, race.crew?.seats);
}
// Keep it smooth: lower the internal 3D resolution first, then the quality tier. Undo it if it did not help (frame rate capped elsewhere).
let screenMs = 16.7; const menuMs = []; // the screen's own frame time, measured in the menu
const A = { t: 0, n: 0, wait: 2, ceil: 1, cut: null, good: 0, ms: 0 };
function adapt(dt) {
  if (mode === 'menu' && !document.hidden && dt < .05) { menuMs.push(dt * 1000); if (menuMs.length === 60) { screenMs = menuMs.sort((a, b) => a - b)[30]; menuMs.length = 0; } }
  if (document.hidden || Q.has('fixed') || mode !== 'race') return; A.t += dt; A.n++; if (A.t < 1) return; const ms = A.ms = A.t / A.n * 1000; A.t = A.n = 0; if (A.wait-- > 0) return;
  const max = tier === 'ultra' && screenMs < 10 ? Math.max(11.5, screenMs * 1.7) : 19.5; // on a fast screen, Ultra must stay fast
  if (ms > max) { A.good = 0; if (A.cut && ms > A.cut.ms * .93 && A.cut.n >= 2) { scale = A.cut.from; A.cut = null; A.wait = 25; const i = ORDER.indexOf(tier); if (i > 0 && !pair && (ui.settings.quality ?? 'auto') === 'auto') try { localStorage.hr_tier = ORDER[i - 1]; } catch { } return resize(); } // resolution is not the bottleneck: keep it sharp, build a lighter track next visit
    if (scale > .56) { A.cut ??= { ms, from: scale, n: 0 }; A.cut.n++; A.ceil = Math.min(A.ceil, scale * .97); scale = Math.max(.55, scale * clamp(Math.sqrt(max * .77 / ms), .72, .93)); A.wait = 1; resize(); } else { const i = ORDER.indexOf(tier); if (i > 0 && (ui.settings.quality ?? 'auto') === 'auto') { if (pair) drop++; /* says nothing about how fast it is for one player */ else { forced = ORDER[i - 1]; try { localStorage.hr_tier = forced; } catch { } } A.cut = null; A.ceil = 1; retier(); post.rp.scene = scene; A.wait = 3; } } }
  else { A.cut = null; if (scale < A.ceil && ++A.good > 10) { scale = Math.min(A.ceil, scale * 1.06); A.good = 0; A.wait = 1; resize(); } }
}
if (Q.has('perf')) { const d = document.createElement('pre'); d.style.cssText = 'position:fixed;left:50%;top:70px;transform:translateX(-50%);margin:0;padding:6px 10px;background:#000b;color:#7f7;font:13px/1.4 monospace;z-index:99;pointer-events:none'; document.body.append(d); let n = 0, w = 0, l = performance.now(), at = l; const g = renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'), name = x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : '?'; const f = z => { n++; w = Math.max(w, z - l); l = z; if (z - at > 1000) { d.textContent = `${Math.round(n * 1000 / (z - at))} fps  worst ${w.toFixed(0)} ms  JS ${jsMs.toFixed(1)} ms
${tier}  3D ${W}x${H} (${Math.round(scale * 100)}%)  draws ${renderer.info.render.calls}  tris ${renderer.info.render.triangles / 1e3 | 0}k
speed test ${bench.toFixed(1)} ms  ${name}`; n = w = 0; at = z; } requestAnimationFrame(f); }; requestAnimationFrame(f); }
garage.stage = () => ui.getStage(); if (!garage.car) garage.set(ui.state?.carId ? { ...ui.state } : { carId: CARS[0].id, color: CARS[0].defaultColor, finish: 'metallic', levelId: 'coast' }); try { forced = ORDER.includes(localStorage.hr_tier) ? localStorage.hr_tier : null; } catch { } if (!Q.get('q')) benchmark(); setTier(); audio.setSound(ui.settings.sound); audio.setMusic(ui.settings.music); state ??= ui.state ? { ...ui.state } : null; garage.set(ui.state ?? garage.st); ui.showMenu(); requestAnimationFrame(tick); setTimeout(() => preloadCars?.(undefined, ['low']), 1500); // rivals get built while the menu is up
 { const I = window.__intro, enter = () => { document.getElementById('boot')?.remove(); ui.arrive(); }; I ? I.game(enter) : enter(); } // the intro (index.html) may still be playing
window.__game = { get views() { return views; }, get near() { return near; }, set probe(p) { probe = p; }, get bench() { return bench; }, get adaptState() { return A; }, get post() { return post; }, renderer, meters, get cars() { return cars; }, get fx() { return fx; }, get crew() { return crew; }, get race() { return race; }, get mode() { return mode; }, get tier() { return tier; }, get scale() { return scale; }, get world() { return world; }, get finT() { return finT; }, get pair() { return pair; }, info: renderer.info, ui, garage, camera, THREE, audio, /** test helper: straight into a race. mate = the second player's {carId, color, ...}, or true for the one remembered. share = the two are in one car (Police) */ start({ mate, share, ...s }) { ui.two = !!mate; if (share != null) ui.together = share; ui._mode(s.mode ?? ui.state.mode); if (ui.fire) delete s.carId; if (mate) Object.assign(ui.mate, mate === true ? {} : mate); Object.assign(ui.state, s); state = ui.choice; garage.set(state); return startRace(); }, /** test helper: advance n seconds without waiting */ skip(sec) { for (let i = 0; i < sec * 30; i++) frame(1 / 30, false); }, hold(b) { paused = b; }, draw() { frame(1 / 60); } };
// Performance metrics, for people running the game themselves: docs/measuring.md. The hosted and offline builds set NO_METRICS, which leaves all of it out.
if (typeof NO_METRICS === 'undefined') import('./metrics.js').then(m => m.setupMetrics(window.__game)).catch(() => { });
