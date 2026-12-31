// What the crew rules (rules.js) look and sound like: water, fires, suction cup and aiming ring for one race. main.js makes one after the cars are built and calls it once a frame.
//   const crew = new CrewStage({ scene, world, race, cars, audio, quality, night });     crew.update(dt) after the cars are placed     crew.event(name, data) for every race event
//   crew.seats() after somebody sat down or got up     crew.dispose()       firePlaces(world) while loading: where this track's fires stand
import * as THREE from 'three';
import { CrewKit } from './kit.js'; import { Water } from './water.js'; import { Fires, TRACK_FIRES, lineUp, atPlaces } from './fires.js'; import { PLACES } from './places.js'; import { Grabber } from './grabber.js'; import { AimCue } from './aim.js'; import { FIRES } from './rules.js';
/** the ring takes the color of whoever aims: the left player's, the right player's. On its own it is orange */
const RING = [[1, .55, 0], [.02, .55, 1]], V = () => new THREE.Vector3();
/** from places.js; a track that isn't in it yet is searched, once, which takes a second or two. After changing the roadside of a track, run tools/fires.mjs */
export const findPlaces = (world, check) => lineUp(world, { count: FIRES, gap: 90, check }), firePlaces = world => world.firePlaces ??= PLACES[world.level.id] ? atPlaces(world, PLACES[world.level.id]) : findPlaces(world);
export class CrewStage {
  constructor({ scene, world, race, cars, audio, quality, night }) {
    Object.assign(this, { race, cars, audio, vel: V(), at: V() }); const set = TRACK_FIRES[world.level.id] ?? { props: ['hay'], water: 'water' }; this.f = { pos: V(), tan: V(), right: V(), up: V() };
    this.kit = new CrewKit(scene, world, { quality, night }); this.cue = new AimCue(this.kit); if (race.crew.tool === 'grab') return void this.seats();
    this.water = new Water(this.kit, { style: set.water }); this.fires = new Fires(this.kit, { props: set.props.slice(0, 3), max: FIRES + 1, fire: set.fire }); this.fires.onStep = () => this.audio.sfx('steam'); firePlaces(world).forEach((o, i) => this.fires.add({ ...o, strength: race.crew.fires[i].x }));
  }
  /** the winch is only on the roof while there is somebody to work it */
  seats() { const R = this.race.crew; if (R.tool !== 'grab') return; if (R.seats > 1 && !this.grab) { this.grab = new Grabber(this.kit, this.cars[0], { range: 40 }); this.grab.on = n => { if (n !== 'reel' && n !== 'home') this.audio.sfx(n); }; } else if (R.seats < 2 && this.grab) { this.grab.dispose(); this.grab = null; this.audio.reel(false); } }
  event(n, d) {
    if (n === 'ignite') this.fires?.set(d, 1); else if (n === 'quench' && this.fires) { if (this.fires.strength(d) <= 0) this.fires.set(d, .1); this.fires.set(d, 0); this.audio.sfx('allout'); }
    else if (n === 'shoot') this.grab?.fire(d ? this.cars[d.i] : null); else if (n === 'letgo' || ((n === 'catch' || n === 'gone') && this.grab?.target === this.cars[d.i])) this.grab?.release();
  }
  update(dt) {
    const C = this.race.crew, p = this.race.player, car = this.cars[0]; this.race.track.frame(p.s, this.f); this.vel.copy(this.f.tan).multiplyScalar(p.v); this.fires ? this._water(dt, C, car) : this._grab(dt, C, p); this.cue.update(dt); this.kit.update(dt, this.vel);
  }
  _water(dt, C, car) {
    const F = this.fires, W = this.water, i = C.target, a = i >= 0 ? F.aim(i) : null, far = a ? a.distanceTo(car.group.position) : 0, room = a ? F.radius(i) : 0;
    for (const r of C.fires) if (r.lit && !r.out && F.strength(r.i) > r.x) F.douse(r.i, F.strength(r.i) - r.x);
    if (a) W.aimAt(car.turret, car.group, a, dt, room); else car.turret.aim(-Math.atan(Math.tan(Math.max(-1.35, Math.min(1.35, C.aim))) * .4), .3); // nothing in the ring: the hose goes where the helper points it
    const on = C.on && (!a || far < W.reach + 6); W.update(dt, { on, nozzle: car.turret.nozzle, vel: this.vel, to: a, room }); this.audio.spray(on, { hiss: C.hit > 0 ? 1 : 0 });
    this.cue.point(0, a, { size: Math.max(2.2, room * 1.6), locked: C.hit > 0, color: RING[Math.max(0, C.helper)] }); let near = 1e9; for (const r of C.fires) if (r.lit && !r.out) near = Math.min(near, F.aim(r.i).distanceTo(car.group.position)); this.audio.crackle(near < 90 && !this.race.over, { distance: near }); F.update(dt, car.group.position);
  }
  _grab(dt, C, p) {
    const G = this.grab, o = this.cars[C.target]; if (!G) return this.cue.point(0, null); if (o) { this.at.copy(o.group.position); this.at.y += o.dims.height * .6; } if (G.state === 'aim') o ? G.aimAt(this.at) : G.aim(-C.aim * .6);
    if (C.hooked && C.stuck > .25) G.reel(true); this.audio.reel(G.state === 'reel', { tight: C.hooked ? 1 - Math.min(1, (C.hooked.s - p.s) / 25) : 0 }); this.cue.point(0, G.state === 'aim' && o ? this.at : null, { size: 1.7, locked: C.locked, color: RING[Math.max(0, C.helper)] }); G.update(dt);
  }
  dispose() { this.audio.spray(false); this.audio.crackle(false); this.audio.reel(false); for (const x of [this.grab, this.fires, this.water, this.cue, this.kit]) x?.dispose(); }
}
