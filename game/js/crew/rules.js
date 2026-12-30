// One vehicle, two jobs: the rules, without any drawing, so tools can run them in Node. A race that has a crew has ONE car (race.players[0]) and one or two seats:
//   driver: steers, boosts, spins, lights and siren.    helper: Left and Right aim, Up works the tool, Down swaps seats.
// Two tools. 'water': Fire mode, the fire truck's hose. 'grab': the suction cup of a police partner, in Police.
//   race.crew.hooked = the bad guy the cup holds on to, or null    .seats 1 or 2    .driver = which person (0 left, 1 right) drives    .aim = where the helper points, radians to the right    .target / .locked = what the ring is on
// A seat nobody uses works by itself: always when one person plays, and after AWAY seconds when the second one wandered off.
// Everything a person presses comes in through take(); it answers whose car it is for, or -1 when the helper used it up.
import { clamp, damp, rng, smoothstep } from '../lib/noise.js';
/** BURST: seconds of water for one tap, so nobody has to hold a key. REST: a hand on the hose keeps the helper off this long. RANGE: how far water puts anything out (m).
 *  CALM: seconds without aiming before the hose turns to the nearest fire by itself */
export const FIRES = 12, FIRE_CRUISE = 60, FIRE_BOOST = 94, BURST = 3, AWAY = 6, REST = 3, RANGE = 72, CALM = 1.1, GRAB = 31, CUP_REST = .95;
/** how much of a fire goes out in a second: the hose by itself, and with a person on it. A boost is extra pressure. LAZY: with always wins off, the pump runs
 *  slower when nobody has touched anything for a while, so doing nothing isn't enough */
const AUTO = 1.08, HAND = 2, PRESSURE = 2.5, LAZY = .74, TURN = 3.2;
export class Crew {
  /** tool 'water' | 'grab'. fires: [{s, d}] places beside the road (from lineUp, or made up in tools) */
  constructor(race, { tool = 'water', seats = 1, fires = [] } = {}) {
    Object.assign(this, { race, tool, seats, driver: 0, aim: 0, steer: 0, held: false, wet: 0, quiet: 0, idle: 0, hand: 0, target: -1, locked: false, on: false, flow: 0, hit: 0, swapAt: 0, fly: 0, rest: 0, hooked: null, gone: 0 }); this.r = rng(race.o.seed + 77);
    const L = race.o.laps, n = fires.length; /* each lap has its own fires, counted from the end so that the last one is near the finish. One that was missed burns on */
    this.fires = fires.map((f, i) => { const lap = L - 1 - (n - 1 - i) % L; return { i, s: f.s, d: f.d, lap, x: lap ? 0 : 1, tough: .86 + this.r() * .28, lit: !lap, out: 0 }; });
    if (tool === 'water') { const T = race.track; race.cars.forEach((c, i) => { if (!i) { c.s = -6; c.d = c.target = 0; return; } c.s = 26 + (i - 1) * 74; c.d = c.target = i % 2 ? 3.6 : -3.6; c.v = 0; }); }
  }
  get helper() { return this.seats > 1 ? 1 - this.driver : -1; }
  /** fires that still have to be put out, the ones that are not burning yet included */
  get left() { let n = 0; for (const f of this.fires) if (!f.out) n++; return n; }
  /** a key of person n: what = 'steer' (v -1..1), 'use', 'hold' (v true/false), 'spin', 'swap'. -> 0: it is the driver's, or -1: dealt with here */
  take(what, n, v) {
    if (what === 'swap') { this.swap(); return -1; }
    if (this.seats < 2 || n === this.driver) return what === 'hold' ? -1 : 0;
    this.idle = 0; if (what === 'steer') { this.steer = v; if (v) this.quiet = 0; } else if (what === 'hold') { if (this.tool === 'water') this.held = !!v; } else if (what === 'use') this.use(); return -1;
  }
  /** one press of the tool */
  use() { this.idle = 0; if (this.race.state !== 'race' || this.race.over) return; if (this.tool === 'water') this.wet = BURST; else this.shoot(); }
  /** a single player's own hand on the hose (touch): x -1..1 aims, null lets go */
  own(x) { if (x === null) { this.held = false; this.steer = 0; this.hand = Math.min(this.hand, REST); return; } this.held = true; this.steer = x; if (x) this.quiet = 0; this.hand = 1e9; }
  swap() { const R = this.race; if (this.seats < 2 || R.over || R.t < this.swapAt) return false; this.swapAt = R.t + 1.2; const m = R.players[0]; m.input.steer = 0; m.idle = 0; this.driver = 1 - this.driver; this.steer = 0; this.held = false; this.idle = 0; R.emit('swap', this.driver, 0); return true; }
  /** the second seat is taken, or person n gets up. Whoever stays drives */
  join() { if (this.seats > 1 || this.race.over || this.race.player.finished) return false; this.seats = 2; this.driver = 0; this.hand = 0; this.idle = 0; this.steer = 0; this.held = false; return true; }
  leave() { if (this.seats < 2 || this.race.over) return false; this.seats = 1; this.driver = 0; this.steer = 0; this.held = false; this.wet = 0; this.hand = 0; this.race.players[0].input.steer = 0; if (this.tool === 'grab') this._drop(); return true; }
  /** does the seat work by itself now? */
  get auto() { return this.seats > 1 ? this.idle > AWAY : this.hand <= 0; }
  /** how far to the side something looks. Stretched when far away, or everything in the distance would be straight ahead */
  _side(ds, dd) { return Math.atan2(dd, Math.max(3, ds < 0 ? ds : ds * .4)); }
  step(dt) {
    const R = this.race, p = R.player; this.idle += dt; this.quiet += dt; this.hand -= dt; this.wet = Math.max(0, this.wet - dt); this.aim = clamp(this.aim + this.steer * TURN * dt, -1.5, 1.5); if (this.tool === 'water') this._water(dt, p); else this._grab(dt, p);
  }
  /** picks what the ring sits on: [index, side, distance] list */
  _pick(list, spread) { let best = -1, bs = 1e9; for (const [i, a, D] of list) { const off = Math.abs(a - this.aim); if (off > spread + (i === this.target ? .5 : 0)) continue; const q = off * 1.6 + D / 60 - (i === this.target ? .3 : 0); if (q < bs) { bs = q; best = i; } } return best; }

  /* ---------------- water ---------------- */
  _water(dt, p) {
    const R = this.race, T = R.track, easy = R.o.alwaysWin, L = T.length, near = []; let must = null; if (R.over || p.finished) { this.on = false; this.flow = this.hit = 0; this.target = -1; this.locked = false; return; }
    for (const f of this.fires) {
      if (!f.lit && p.s > (f.lap - 1) * L + f.s + 70) { f.lit = true; f.x = 1; R.emit('ignite', f.i, 0); } if (!f.lit || f.out) continue; // lights up out of sight, just after the truck has passed on the lap before
      const ds = T.delta(p.s, f.s), end = R.total - L + f.s; // where on the whole route its last chance is
      if (easy && p.s > end + 14) { if (R.t > this.gone) { this.gone = R.t + .12; this._quench(f); } continue; } // always wins, switched on late: what is behind is seen to by others
      if (ds < -16 || ds > RANGE + 34) continue; const a = this._side(ds, f.d - p.d); near.push([f.i, a, Math.abs(ds)]); if (easy && p.s < end + 14 && p.s > end - RANGE && (!must || ds < T.delta(p.s, must.s))) must = f;
    }
    let auto = this.auto, power = auto ? AUTO : HAND; if (must) { const left = T.delta(p.s, must.s) - 7, t = left / Math.max(30, p.v), need = must.x / Math.max(.05, t); if (auto || need > 1.05) { auto = true; this.target = must.i; power = Math.max(1.05, need * 1.15); } } // always wins: the last chance is never missed
    if (auto) { if (!must) this.target = near.length ? near.reduce((a, b) => (this._cost(b) < this._cost(a) ? b : a))[0] : -1; const n = near.find(q => q[0] === this.target); this.aim = damp(this.aim, n ? n[1] : 0, 7, dt); this.locked = !!n; this.on = !!n; }
    else { this.target = this._pick(near, easy ? .9 : .7); if (this.target < 0 && near.length && this.quiet > CALM) this.aim = damp(this.aim, near.reduce((a, b) => (b[2] < a[2] ? b : a))[1], 3, dt); const n = near.find(q => q[0] === this.target); this.locked = !!n; if (n && !this.steer) this.aim = damp(this.aim, n[1], 9, dt); this.on = this.held || this.wet > 0; }
    this.flow = this.on ? Math.min(1, this.flow + dt * 2.4) : 0; this.hit = 0; const f = this.fires[this.target]; if (!f || f.out || !this.locked || this.flow < 1 && !must) return;
    const ds = T.delta(p.s, f.s); if (ds > RANGE || ds < -14) return; const side = clamp(1.32 - Math.abs(f.d - p.d) * .034, .7, 1.1); // closer to that side of the road is better
    this.hit = power * (must && auto ? 1 : side / f.tough * (p.boosting ? PRESSURE : 1) * (!easy && auto && p.me.idle > 8 ? LAZY : 1)); f.x -= this.hit * dt; if (f.x <= .03) this._quench(f);
  }
  _cost([i, a, D]) { return D - (i === this.target ? 12 : 0); }
  _quench(f) { const R = this.race; f.x = 0; f.lit = true; f.out = R.t; if (f.i === this.target) this.target = -1; if (!this.left) R.endT = R.t + 2.4; R.emit('quench', f.i, 0); }
  /** the race is over: with always wins, nothing is left burning */
  end() { if (this.tool === 'water' && this.race.o.alwaysWin) for (const f of this.fires) if (!f.out) this._quench(f); }
  /** ordinary traffic: slower than the truck, keeps its lane, moves over a little for the siren. One that was left behind turns up again far ahead */
  drive(c) {
    const R = this.race, p = R.player, T = R.track, ds = c.s - p.s; if (ds < -70 && R.total - p.s > 500 && R.t > (this.next ?? 0)) { const s = p.s + 440 + this.r() * 60; if (!R.cars.some(o => o !== c && Math.abs(o.s - s) < 45) && !R.ground(s, 0) && !R.ramps.some(q => { const e = T.delta(s, q.s); return e > -q.len - 20 && e < 60; })) { this.next = R.t + 1; Object.assign(c, { s, d: this.r() < .5 ? 3.8 : -3.8, h: 0, dv: 0, v: 44, slip: 0, onRamp: null, air: false, whirl: 0 }); c.target = c.d; } }
    return c.whirl > 0 ? 40 : 40 + c.skill * 8;
  }
  /** where traffic wants to be: its own lane, further over when the truck comes up behind */
  lane(c) { const R = this.race, p = R.player, ds = c.s - p.s, side = Math.sign(c.d || c.phase - 4.5); return ds > 0 && ds < 45 && Math.abs(c.d - p.d) < 3 ? clamp((Math.sign(c.d - p.d) || side) * (R.half - .3), -R.half, R.half) : side * 3.9; }
  /** the truck runs into car b: b slides aside with one silly turn. By boost or spin it counts as a crash */
  bump(m, b, dd, hard) { const g = Math.sign(dd || b.d || 1); b.whirl = b.whirlT = hard ? 1.1 : .8; b.whirlDir = g; b.dv = g * (hard ? 15 : 10); b.v = Math.max(b.v, m.car.v * (hard ? .95 : .85)); b.hitCd = 1.2; m.stats.smashes++; this.race.emit('shove', b, 0); if (hard) this.race._crash(m, b); }

  /* ---------------- suction cup ---------------- */
  _grab(dt, p) {
    if (this.seats < 2) return; const R = this.race, near = []; this.rest = Math.max(0, this.rest - dt); let auto = this.auto, c = this.hooked; if (p.finished || R.over) { this._drop(); this.target = -1; this.locked = false; return; }
    if (this.fly > 0 && (this.fly -= dt) <= 0) { if (this.want && !this.want.out) { c = this.hooked = this.want; this.stuck = 0; R.emit('stuck', c, 0); } else this.rest = CUP_REST; this.want = null; }
    if (c) { if (c.out || c.s < p.s - 8) return this._drop(); this.stuck += dt; this.target = c.i; this.locked = true; this.aim = damp(this.aim, this._side(c.s - p.s, c.d - p.d), 9, dt); if (this.stuck > .3) { const k = clamp((this.stuck - .3) * 2); c.s += (p.v - c.v) * dt * k - (9 + this.stuck * 9) * k * dt; c.d = damp(c.d, p.d, 2.4 * k, dt); c.target = c.d; c.boostT = 0; } if (c.s - p.s < 4.9 && Math.abs(c.d - p.d) < 2.6 || this.stuck > 3) { R._catch(c, p); this._drop(); } return; } // wound in: the rope brings them back to the bumper
    for (const o of R.cars) if (!o.player && !o.out) { const ds = o.s - p.s; if (ds > 2 && ds < 60) near.push([o.i, this._side(ds, o.d - p.d), ds]); }
    if (auto) { const q = p.me.quarry, n = q && near.find(x => x[0] === q.i); this.target = n ? n[0] : -1; this.aim = damp(this.aim, n ? n[1] : 0, 6, dt); if (n && R.o.alwaysWin && !p.me.shy && n[2] < GRAB - 4 && this.fly <= 0 && this.rest <= 0 && R.t > (this.again ?? 0)) { this.again = R.t + 4; this.shoot(); } }
    else { this.target = this._pick(near, R.o.alwaysWin ? .9 : .6); if (this.quiet > CALM && near.length && this.target < 0) this.aim = damp(this.aim, near.reduce((a, b) => (b[2] < a[2] ? b : a))[1], 3, dt); const n = near.find(q => q[0] === this.target); if (n && !this.steer) this.aim = damp(this.aim, n[1], 8, dt); }
    const o = R.cars[this.target]; const D = o ? o.s - p.s : 99; this.locked = D < (p.me.shy ? 14 : GRAB); // the next one keeps out of reach for a while after a catch, so that the chase lasts
  }
  /** let fly. When the ring is tight it always sticks */
  shoot() { const R = this.race, p = R.player, o = this.locked ? R.cars[this.target] : null; if (this.tool !== 'grab' || this.hooked || this.fly > 0 || this.rest > 0 || p.finished) return false; this.want = o; this.fly = o ? .12 + Math.max(3, o.s - p.s) / 52 : .5; R.emit('shoot', o, 0); return true; }
  _drop() { if (this.hooked || this.fly > 0) { this.hooked = this.want = null; this.fly = 0; this.rest = .5; this.race.emit('letgo', undefined, 0); } }
}
