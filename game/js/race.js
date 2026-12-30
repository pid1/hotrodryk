// Race simulation in track space. No rendering here, so it can be fast-forwarded in tests.
import { clamp, damp, rng, smoothstep } from './lib/noise.js';
import { rampProfile } from './lib/road.js'; import { Crew, FIRES, FIRE_CRUISE, FIRE_BOOST } from './crew/rules.js';
export const G = 17, CRUISE = 70, BOOST_V = 106, BOOST_T = 2.7, GONE_S = 6, CAR_L = 4.7, CAR_W = 2.1;
/** the spin: how long one turn takes (longer and softer with reduced motion), the wait before the next one, and how far it steps sideways */
export const SPIN_T = .6, SPIN_CALM = 1, SPIN_WAIT = 1.5, SPIN_STEP = 1.5;
const PI2 = Math.PI * 2;
/** race = a plain race. police = you catch the bad guys fleeing ahead. outlaw = police cars chase you: reach the finish first. fire = put out every fire before the finish, in the
 *  fire truck, with a little ordinary traffic about. Two people in Fire always share the truck; in Police they can share a car (`crew`): see crew/rules.js */
export const MODES = ['race', 'police', 'outlaw', 'fire'], COUNT = { race: 8, police: 8, outlaw: 6, fire: 6 };
/** two players: this many cars in every game, both of theirs included (Police: six bad guys, Outlaws: three police cars each) */
export const COUNT_TWO = 8;
/** two players, one team. HELP: the car behind gets this much faster at most (m/s), from HELP_FROM metres back. The car in front is never slowed.
 *  WAIT: the longest anyone waits at the finish (s). REFILL: a bottle one of them took is soon back for the other */
const HELP = 44, HELP_FROM = 12, WAIT = 8, REFILL = 12, REFILL_TWO = 1;
/** Outlaws: metres ahead of you (or behind) for each place in the chase */
const SLOT = [11, 23, -3.2, -11, -17, -23, -29];
/** Boosting is counted in nitrous bottles: this many fill the meter, a boost takes three. GAIN: what each thing you do is worth.
 *  CRASH_REST: seconds before another crash pays again. A row of cars hit at once is one bottle, or a boost into a crowd of police would pay for the next one for ever */
export const FULL = 9, BOOST_COST = 3, GAIN = { bottle: 1, crash: 1, trick: 3 }, CRASH_REST = 3;
class Car {
  constructor(i, player) { Object.assign(this, { i, player, s: 0, d: 0, h: 0, v: 0, dv: 0, vy: 0, air: false, airT: 0, airDur: 1, stunt: null, stuntP: 0, boostT: 0, steer: 0, yaw: 0, roll: 0, pitch: 0, target: 0, think: 0, spin: 0, smash: 0, brake: 0, slip: 0, padT: 0, finished: 0, place: i + 1, hitCd: 0, scrape: 0, out: 0, cool: 0, slow: 0, whirl: 0, whirlT: 1, whirlDir: 0, whirlAt: 0, loose: 1 }); }
  get boosting() { return this.boostT > 0; }
  /** whole boosts and the part of the next one; only a player has any */
  get charges() { return this.me ? this.me.bottles / BOOST_COST : 0; } set charges(n) { if (this.me) this.me.bottles = n * BOOST_COST; }
}
/** One person: their car, what they press, how long since they last did, how much help they get, and what they did. cars[n] is always player n's car, and its `me`.
 *  Everything that belongs to a person lives here, so a competitive game only needs another ending, and two people sharing one vehicle only other actions. */
class Player {
  constructor(n, car, autodrive) { Object.assign(this, { n, car, autodrive, input: { steer: 0 }, idle: 0, manualT: 0, bottles: FULL, crashAt: 0,  lastCatch: -9, quarry: null, shy: false, due: 0, stats: { stunts: 0, smashes: 0, air: 0, boosts: 0, spins: 0, top: 0 } }); car.me = this; }
}
export class Race {
  /** opts: {players: 1 or 2, crew: true = the two share one car (Police; Fire always), fires: [{s, d}] for Fire, mode, laps, autodrive, alwaysWin, seed, count, autoSpin: false = self-driving never spins, calm: gentler spins} emit(name, data, player number) */
  constructor(track, ramps, pads, opts, emit = () => { }) {
    const seats = opts.players > 1 ? 2 : 1; if (opts.mode === 'fire' || (opts.crew && opts.mode === 'police')) opts = { ...opts, players: 1, crew: true };
    this.track = track; this.ramps = ramps; this.pads = pads; this.o = { laps: 2, autodrive: true, alwaysWin: true, seed: 7, mode: 'race', autoSpin: true, players: 1, count: opts.players > 1 ? COUNT_TWO : COUNT[opts.mode] ?? 8, ...opts }; this.mode = this.o.mode; this.caught = 0; this.emit = emit; this.r = rng(this.o.seed); this.t = 0; this.state = 'grid'; this.half = track.width / 2 - 1.25; this.total = this.o.laps * track.length;
    this.cars = Array.from({ length: this.o.count }, (_, i) => new Car(i, i < this.o.players)); this.players = this.cars.slice(0, this.o.players).map((c, i) => new Player(i, c, this.o.autodrive)); this.player = this.cars[0]; const two = this.two;
    const p0 = -6 - (this.o.count - 1) * 6.5; this.cars.forEach((c, i) => { const slot = i === 0 ? this.o.count - 1 : i - 1; c.s = -6 - slot * 6.5; c.d = c.target = slot % 2 ? 2.9 : -2.9; c.skill = this.r(); c.phase = this.r() * 9; if (this.mode === 'outlaw') c.s = i ? -27 - (i - 1) * 6.5 : -6; if (this.mode === 'police' && i) c.s = p0 + 14 + i * 8; if (two) this._grid(c, i, p0); }); // the police start well behind you; bad guys start well ahead
    this._share();
    // charge pickups: rows of nitrous bottles away from ramps
    this.items = []; const L = track.length, rows = 9; for (let k = 0; k < rows; k++) { const s = L * (.07 + .88 * k / rows); if (ramps.some(q => { const e = track.delta(q.s, s); return e > -25 && e < 150; })) continue; const lane = [-4.6, 0, 4.6][Math.floor(this.r() * 3)]; for (let j = 0; j < 3; j++) this.items.push({ s: s + j * 11, d: lane, taken: -9, k }); }
    if (this.o.crew) this.crew = new Crew(this, this.mode === 'fire' ? { tool: 'water', seats, fires: this.o.fires ?? Array.from({ length: FIRES }, (_, i) => ({ s: 120 + (i + .5) * (L - 180) / FIRES, d: (i % 2 ? -1 : 1) * (track.width / 2 + 3) })) } : { tool: 'grab', seats });
  }
  start() { this.state = 'race'; }
  get two() { return this.players.length > 1; }
  // the first player's own things under their old names, for tools
  get input() { return this.players[0].input; } get idle() { return this.players[0].idle; } get stats() { return this.players[0].stats; } get quarry() { return this.players[0].quarry; } get lastCatch() { return Math.max(...this.players.map(m => m.lastCatch)); }
  /** two players start side by side behind everybody (left player on the left), police cars well behind them, bad guys well ahead */
  _grid(c, i, p0) { if (c.player) { c.s = this.mode === 'outlaw' ? -6 : p0 + 6.5; c.d = c.target = i ? 2.9 : -2.9; } else if (this.mode === 'outlaw') c.s = -27 - (i - 2) * 6.5; else if (this.mode === 'race') { const slot = i - 2; c.s = -6 - slot * 6.5; c.d = c.target = slot % 2 ? 2.9 : -2.9; } else c.s = p0 + 40 + (i - 2) * 9; }
  // what a player can do; n = whose keys
  setSteer(x, n = 0) { if (this.crew && (n = this.crew.take('steer', n, x)) < 0) return; const m = this.players[n]; if (!m) return; m.input.steer = x; if (x) m.idle = 0; }
  boost(n = 0, auto = false) { if (this.crew && !auto && (n = this.crew.take('use', n)) < 0) return false; const m = this.players[n], p = m?.car; if (!m || this.state !== 'race' || p.finished) return false; if (!auto) m.idle = 0; if (p.air && !p.stunt && p.airDur - p.airT > .55) this._stunt(p, 'flip'); if (m.bottles < BOOST_COST || p.boosting) return false; /* one at a time: a boost burns right down before the next */ m.bottles -= BOOST_COST; p.boostT = BOOST_T; m.stats.boosts++; this.emit('boost', undefined, n); return true; }
  /** Whirl the player's car round once, stepping a little to that side (dir -1 left, 1 right). Whatever it touches goes flying, as with a boost. */
  /** nitrous for player m: why = 'bottle', 'crash' or 'trick', from = the thing on the road it came from. Tells the screen how much really went in, and where in the world */
  _earn(m, why, from) {
    const was = m.bottles, n = Math.min(GAIN[why], FULL - was); if (n <= 0) return; m.bottles += n; this.emit('nitro', { why, n, at: this.track.at(from.s, from.d, (from.h ?? 0) + 1) }, m.n); if (why === 'bottle' && Math.floor(m.bottles / BOOST_COST) > Math.floor(was / BOOST_COST)) this.emit('charge', undefined, m.n);
  }
  /** player m sent car b flying, or caught it */
  _crash(m, b) { if (this.t < m.crashAt) return; m.crashAt = this.t + CRASH_REST; this._earn(m, 'crash', b); }
  spin(dir, n = 0, auto = false) { if (this.crew && !auto && (n = this.crew.take('spin', n)) < 0) return false; const m = this.players[n], p = m?.car; if (!m) return false; if (!auto) m.idle = 0; if (this.state !== 'race' || p.finished || p.air || p.onRamp || p.whirl > 0 || this.t < p.whirlAt) return false; p.whirl = p.whirlT = this.o.calm ? SPIN_CALM : SPIN_T; p.whirlDir = dir < 0 ? -1 : 1; p.whirlAt = this.t + p.whirl + SPIN_WAIT; m.stats.spins++; this.emit('spin', p.whirlDir, n); return true; }
  /* ---------------- two players, one team ---------------- */
  /** the player who is furthest back and not home yet */
  _last() { let q = null; for (const m of this.players) if (!m.car.finished && (!q || m.car.s < q.s)) q = m.car; return q; }
  /** Every other car has one player it cares about: its `foe`. One player: always them. Two: shared out between them, and near the end everybody minds the player who is
   *  behind, because the team is home only when both are. */
  _share() {
    const P = this.players, R = this.cars.filter(c => !c.player); if (P.length < 2) { for (const c of R) c.foe = this.player; return; }
    const last = this._last() ?? P[0].car, lead = P.reduce((a, m) => (m.car.s > a.s ? m.car : a), P[0].car);
    if (this.mode === 'police') { // each player has bad guys of their own; whoever runs out gets one from the other. The last one of all runs ahead of whoever is in front
      const L = R.filter(c => !c.out); for (const c of R) if (!c.foe || c.foe.finished) c.foe = lead.finished ? last : c.i % 2 ? P[1].car : P[0].car; if (L.length === 1) { L[0].foe = lead.finished ? last : lead; return; }
      if (!lead.finished) for (const m of P) if (!L.some(c => c.foe === m.car) && L.length) L.reduce((a, c) => (c.s > a.s ? c : a)).foe = m.car; return;
    }
    const all = lead.finished || (this.mode === 'race' ? last.s > this.total * .72 : this.total - lead.s < lead.v * 6); let moved = false; for (const c of R) { const f = all ? last : c.i % 2 ? P[1].car : P[0].car; if (c.foe !== f) { c.foe = f; moved = true; } }
    if (moved && this.mode === 'outlaw') for (const m of P) R.filter(c => c.foe === m.car).sort((a, b) => b.s - a.s).forEach((c, k) => { c.role = k; });
  }
  /** a little extra speed for whoever is behind, so the partner is usually in sight */
  _help(c) { const q = this.players[1 - c.me.n].car; return q.finished ? HELP : clamp((q.s - c.s - HELP_FROM) * .4, 0, HELP); }
  /** players only ever bump each other softly: both slide apart, nobody is smashed, caught, spun or held up */
  _nudge(a, b, dt) { const ds = b.s - a.s, dd = b.d - a.d; if (a.finished || b.finished || Math.abs(ds) > CAR_L + 1.5 || Math.abs(dd) > CAR_W + .2 || Math.abs(a.h - b.h) > 1.6) return; const g = Math.sign(dd || a.me.n - b.me.n) * (Math.abs(a.d) > this.half - .3 || Math.abs(b.d) > this.half - .3 ? 1.6 : 1), k = 9 * dt * clamp((CAR_W + .2 - Math.abs(dd)) * 1.2, .2, 1); a.d -= g * k; b.d += g * k; a.target -= g * k * 2; b.target += g * k * 2; if (Math.abs(ds) < CAR_L && Math.abs(dd) < CAR_W && a.hitCd < 0) { a.hitCd = b.hitCd = 1.2; a.dv -= g * 1.5; b.dv += g * 1.5; this.emit('touch', b, a.me.n); } }
  /** Somebody joins in the middle of a race: car 1 stops being a rival and turns up beside the first player */
  /** share: they want to be in one car (Police) */
  join(share) {
    if (share && !this.crew && this.mode === 'police' && !this.two) this.crew = new Crew(this, { tool: 'grab', seats: 1 }); if (this.crew && (share || this.mode === 'fire')) return this.crew.join(); this.crew = null; if (this.two || this.over || this.player.finished) return false; const p = this.player, o = this.cars[1], c = this.cars[1] = new Car(1, true); c.skill = o.skill; c.phase = o.phase; if (o.out) this.caught--; this.players.push(new Player(1, c, this.o.autodrive)); this.o.players = 2;
    c.s = p.s - (p.s > 8 ? 2 : 0); c.d = c.target = p.d + (p.d > 0 ? -3.6 : 3.6); c.v = p.v; c.lap = p.lap; const g = this.ground(c.s, c.d); c.h = g?.h ?? 0; c.onRamp = g?.r ?? null; this._team(); return true;
  }
  /** Somebody leaves: their car is a rival again (Police: one that was caught long ago). Whoever stays is player 0, in the car they were driving */
  leave(n) {
    if (this.crew?.seats > 1) return this.crew.leave(); if (!this.two || this.over) return false; if (n === 0) { this.cars.splice(0, 2, this.cars[1], this.cars[0]); this.players.reverse(); this.players.forEach((m, i) => { m.n = m.car.i = i; }); } this.players.length = 1; this.player = this.cars[0]; this.o.players = 1; this.waitT = 0;
    const p = this.player, o = this.cars[1], c = this.cars[1] = new Car(1, false); for (const k of ['s', 'd', 'h', 'v', 'skill', 'phase', 'lap', 'finished', 'onRamp', 'air', 'airT', 'airDur', 'vy']) c[k] = o[k]; c.target = c.d; if (this.mode === 'police') { c.out = Math.max(.01, this.t - 99); c.s = p.s - 200; c.v = 0; c.side = 1; c.d = this.half; c.h = 0; c.air = false; this.caught++; } else if (this.mode === 'outlaw') { c.s = p.s - 30; c.h = 0; c.air = false; c.onRamp = null; }
    this._keepVow(); this._team(); if (p.finished) this._finish(); return true;
  }
  _team() { for (const c of this.cars) { c.foe = null; if (!c.player) c.role = undefined; } this._share(); if (this.mode === 'police' && !this.left) this.endT ??= this.t + 1.3; if (this.mode === 'outlaw' && !this.two) this.cars.forEach((c, i) => { if (i) c.role = i - 1; }); }
  /** self-driving, hands off, with a rival right alongside: now and then it can't resist */
  _showOff(c) { const me = c.me; if (this.mode === 'fire' || !this.o.autoSpin || !this.o.alwaysWin || me.idle < 4 || this.t < (me.nextShow ?? 6) || this.t < c.whirlAt || c.air || Math.abs(this.track.curvature(c.s)) > .006) return; const o = this.cars.find(o => !o.player && !o.out && !o.air && o.smash <= 0 && o.s - c.s > -3 && o.s - c.s < 5 && Math.abs(o.d - c.d) < 3.6 && Math.abs(o.d - c.d) > 1); if (o && this.spin(o.d - c.d, me.n, true)) me.nextShow = this.t + 9; }
  /** change self-driving or "always wins" in the middle of a race. Switched on late, "always wins" still has to be true: see _yield */
  set(k, v) { if (this.o[k] === v) return; this.o[k] = v; if (k === 'autodrive') for (const m of this.players) m.autodrive = v; if (k !== 'alwaysWin') return; this._keepVow(); }
  /** Always wins, switched on or still on after somebody left in the middle of a race: from here on nobody beats the player to the line */
  _keepVow() { this.promised = this.o.alwaysWin && this.state === 'race'; if (this.promised && this._last()) for (const c of this.cars) if (!c.player && c.finished) c.finished += 1e6; }
  /** the player nobody may beat to the line, or null: when the promise was made late, and always for the slower of two (in the last seconds) */
  _vow(c) { if (this.mode === 'police' || this.mode === 'fire' || !(this.promised || (this.two && this.o.alwaysWin))) return null; const q = this._last(); return q && (this.promised || (this.total - q.s < q.v * 12 && c.s > q.s - 8)) ? q : null; }
  /** the promise was made late: nobody gets to the line before the player, so they ease off in good time */
  _yield(c, want, p) { const most = Math.max(0, this.total - 4 - c.s) / ((this.total - p.s) / Math.max(40, p.v) + .6); if (most >= want) return want; c.boostT = 0; c.hard = c.v > most + 2; return most; }
  _stunt(c, kind) { const left = c.airDur - c.airT; if (left < .5) return; c.stunt = kind; c.stT0 = c.airT; c.stDur = left * .9; if (c.player) this.emit('stuntStart', kind, c.me.n); }
  ground(s, d) { for (const r of this.ramps) { const q = this.track.delta(r.s, s); if (q >= 0 && q <= r.len && Math.abs(d - r.d) < r.width / 2 + .7) return { h: rampProfile(q / r.len) * r.height, r }; } return null; }
  /** Score lanes ahead: pads, ramps and nitrous good, slower traffic bad. */
  _lane(c) {
    const T = this.track; let best = c.target, bs = -1e9; for (let k = -4; k <= 4; k++) {
      const d = k / 4 * (this.half - .4); let sc = -Math.abs(d - c.d) * .09 - Math.abs(d) * .05 - T.curvature(c.s + 40) * -d * 6;
      for (const r of this.ramps) { const q = T.delta(c.s, r.s); if (q > -r.len && q < 170) sc += Math.abs(d - r.d) < r.width / 2 - 1.3 ? 3.2 : (Math.abs(d - r.d) < r.width / 2 + 1.3 ? -3 : 0); }
      for (const p of this.pads) { const q = T.delta(c.s, p.s); if (q > 4 && q < 110 && Math.abs(d - p.d) < 1.6) sc += 1.6; }
      if (c.player) for (const it of this.items) { if (this.t - it.taken < this.refill) continue; const q = T.delta(c.s, it.s); if (q > 4 && q < 110 && Math.abs(d - it.d) < 1.3) sc += c.charges < 3 ? .8 : .25; }
      for (const o of this.cars) if (o !== c && !o.out && (!(c.player && this.mode === 'police') || o.player)) { const q = o.s - c.s; if (q > -5 && q < 34 && Math.abs(o.d - d) < 2.6) sc -= c.boosting ? -.5 : (o.v < c.v + 2 ? 2.6 : .7) * (1 - q / 60); }
      for (const o of this.obstacles?.() ?? []) { const q = T.delta(c.s, o.s); if (q > -3 && q < 130 && Math.abs(d - o.d) < o.r + 1.9) sc -= 9; }
      if (c.player && this.mode === 'police') { const o = c.me.quarry; if (o) { const q = o.s - c.s; if (q > -4 && q < 60) sc += 5 * Math.max(0, 1 - Math.abs(o.d - d) / 3); } } // after them!
      if (sc > bs) { bs = sc; best = d; }
    } return best;
  }
  step(dt) {
    this.t += dt; if (this.state === 'grid') return; const T = this.track, two = this.two; for (const m of this.players) { m.idle += dt; m.prog = clamp(m.car.s / this.total); } if (two) this._share(); if (this.mode === 'police') this._hunt(); else if (this.mode === 'outlaw') for (const m of this.players) this._cops(m); this.crew?.step(dt);
    for (const c of this.cars) {
      if (c.out) { this._pullOver(c, dt); continue; } const me = c.me, p = me ? c : c.foe, prog = p.me.prog;
      const K = T.curvature(c.s + c.v * .08); let want, steer = 0; c.hitCd -= dt; c.think -= dt; c.padT = Math.max(0, c.padT - dt); if (c.boostT > 0) { c.boostT = Math.max(0, c.boostT - dt); if (!c.boostT && c.player) this.emit('boostEnd', undefined, me.n); }
      const auto = !me || me.autodrive || c.finished || ((two || this.crew?.seats > 1) && me.idle > 6); /* someone who wandered off is driven home */ const man = me && !c.finished ? me.input.steer : 0; if (me) me.manualT = man ? 1.3 : me.manualT - dt;
      if (c.player && auto) this._showOff(c); if (c.whirl > 0) { c.whirl = Math.max(0, c.whirl - dt); const k = 1 - c.whirl / c.whirlT; c.d += c.whirlDir * SPIN_STEP * 6 * k * (1 - k) / c.whirlT * dt; } // the step sideways
      // steering
      if (man) { steer = man; c.target = c.d + man * 1.2; } else if (auto && !(me && me.manualT > 0)) { if (c.think <= 0 && !c.air) { c.think = .22 + this.r() * .2; c.target = this._lane(c); if (this.mode !== 'race' && !c.player) c.target = this._aim(c, c.target); } steer = clamp((c.target - c.d) * .55 - c.dv * .06, -1, 1) * (c.player ? .8 : .62); }
      c.steer = damp(c.steer, steer, man ? 11 : 6, dt); const lat = c.air ? 7 : 13.5; c.dv = damp(c.dv, c.steer * lat, c.air ? 3 : 7, dt);
      if (c.player && !auto && !c.air) c.dv -= K * c.v * c.v * .13 * dt * 7; // manual mode: bends push you gently outward
      c.d += c.dv * dt * smoothstep(0, 25, c.v); if (Math.abs(c.d) > this.half) { const sg = Math.sign(c.d); c.d = sg * this.half; if (c.dv * sg > 3 && c.player && !c.air && c.hitCd < 0) { this.emit('scrape', sg, me.n); c.hitCd = .35; } c.dv *= -.25; c.scrape = .25; if (me && !me.autodrive) c.v *= 1 - .25 * dt * (two ? 1 - this._help(c) / HELP : 1); } c.scrape -= dt;
      // speed
      if (c.player) {
        const fire = this.mode === 'fire'; want = (fire ? FIRE_CRUISE : CRUISE) * (1 - Math.min(.09, Math.abs(K) * 6)); if (c.boosting) want = fire ? FIRE_BOOST : BOOST_V; else if (c.padT > 0) want = 90; if (c.slow > 0) { c.slow -= dt; want *= .88; } // a nudge from a police car: a moment, never a stop
        if (two && !c.finished) want += this._help(c) * (c.boosting ? .4 : 1);
        if (auto && this.o.alwaysWin && !c.finished && me.idle > 5 && c.charges >= 1 && !c.boosting && c.s > 60 && me.idle % 7.5 < dt && Math.abs(K) < .006) this.boost(me.n, true);
        else if (this.mode === 'police' && auto && this.o.alwaysWin && me.idle > 5 && c.charges >= 2 && !c.boosting && this._reach(me)) this.boost(me.n, true); // hands off, the car goes for it by itself
      } else if (this.mode !== 'race') want = this._chase(c, prog);
      else {
        const gap = this._gap(c, prog), err = p.s + gap - c.s; want = CRUISE - 1.5 + c.skill * 2 + Math.sin(this.t * .5 + c.phase) * 2;
        if (this.o.alwaysWin) { const f = p.me; f.pv = damp(f.pv ?? CRUISE, Math.min(CRUISE, p.v), .12, dt); if (this.t > 8) want += Math.min(0, f.pv - CRUISE + 2); want += clamp(err * .24, -20, 40); if (err > 45 && c.boostT <= 0 && !c.air && c.smash <= 0 && this.t > 6) c.boostT = 1.6; if (prog > .8 && c.s > p.s - 6 && !p.finished) { want = Math.min(want, p.v - 9 - (prog - .8) * 50); c.boostT = 0; }; }
        else want = CRUISE + 1 + c.skill * 6 + clamp((p.s - c.s) * .035, -5, 14) + Math.sin(this.t * .4 + c.phase) * 2;
        if (c.smash > 0) want = 34; if (c.finished) want = 60;
      }
      const vow = me ? null : this._vow(c); if (vow) want = this._yield(c, want, vow);
      if (c.finished) want = Math.min(want, 58);
      const acc = c.v < want ? (c.boosting ? 46 : c.padT > 0 ? 34 : c.v < 40 ? 24 : 13) : (c.smash > 0 ? 40 : c.hard ? 30 : c.v > 78 ? 15 : 9); c.hard = false; c.brake = c.v > want + 6 && c.v < 72 && !c.boosting && c.smash <= 0 ? 1 : 0; c.v += clamp(want - c.v, -acc * dt, acc * dt); if (this.t < 0) c.v = 0; c.s += c.v * dt;
      // vertical
      const g = this.ground(c.s, c.d); if (!c.air) {
        const gh = g?.h ?? 0; if (c.onRamp && !g) { const r = c.onRamp; c.onRamp = null; if (T.delta(r.s, c.s) > r.len * .6) { c.air = true; c.airT = 0; c.vy = clamp(r.height * 2.6 + (c.v - 60) * .09, 7, 14.5); c.h = Math.max(c.h, r.height * .9); c.airDur = (c.vy + Math.sqrt(c.vy * c.vy + 2 * G * c.h)) / G; c.stunt = null; if (c.player) { this.emit('jump', c.airDur, me.n); if (man) this._stunt(c, man > 0 ? 'rollR' : 'rollL'); } else if (this.r() < .35) this._stunt(c, 'rollR'); } else c.h = 0; }
        else { c.h = gh > c.h ? gh : damp(c.h, gh, 18, dt); if (g) c.onRamp = g.r; else c.onRamp = null; }
      } else {
        c.airT += dt; c.vy -= G * dt; c.h += c.vy * dt;
        if (c.player && !c.stunt && c.whirl <= 0 && c.airT > .12) { if (man) this._stunt(c, man > 0 ? 'rollR' : 'rollL'); else if (me.autodrive && me.idle > 1.5 && c.airT > .2) this._stunt(c, ['rollR', 'flip', 'rollL'][me.stats.stunts % 3]); }
        if (c.stunt) c.stuntP = clamp((c.airT - c.stT0) / c.stDur);
        const gh = g?.h ?? 0; if (c.h <= gh && c.vy < 0) { c.h = gh; c.air = false; c.vyLand = c.vy; if (c.player) { me.stats.air += c.airT; this.emit('land', { air: c.airT, stunt: c.stunt }, me.n); if (c.stunt) { me.stats.stunts++; this._earn(me, 'trick', c); this.emit('stunt', c.stunt, me.n); } } c.stunt = null; c.stuntP = 0; c.smash = Math.min(c.smash, .6); }
      }
      if (c.smash > 0) { c.smash -= dt; c.spin += dt * 9; if (c.smash <= 0) c.spin = 0; }
      // pads + nitrous
      if (!c.air) for (const q of this.pads) { const e = T.delta(q.s, c.s); if (e >= 0 && e < q.len && Math.abs(c.d - q.d) < q.width / 2 + .9 && c.padT <= .3) { c.padT = 1.1; if (c.player) this.emit('pad', undefined, me.n); } }
      if (c.player && !c.finished) for (const it of this.items) if (this.t - it.taken > this.refill && Math.abs(T.delta(it.s, c.s)) < 3.2 && Math.abs(c.d - it.d) < 2.3 && c.h < 2.5) { it.taken = this.t; this.emit('pickup', it, me.n); this._earn(me, 'bottle', it); }
      // attitude
      // the drift is only a look: nothing above reads c.slip. The back steps out in bends, further in sharp ones; steering into the bend brings it out, against it straightens the car
      const own = c.player && !c.finished && (man || !auto) ? (man * K > 0 ? 1.3 : man ? .3 : .6) : 1, slide = c.air || c.whirl > 0 ? 0 : clamp(Math.sign(K) * .4 * smoothstep(.0026, .009, Math.abs(K)) * smoothstep(20, 65, c.v) * c.loose * own, -.52, .52); c.slip = damp(c.slip, slide, 4, dt); c.yaw = damp(c.yaw, Math.atan2(c.dv, Math.max(c.v, 20)) * 1.25, 9, dt); c.roll = damp(c.roll, clamp(-K * c.v * .09 - c.steer * .035, -.09, .09), 6, dt);
      const slope = c.air ? clamp(c.vy / 60, -.13, .16) : g ? .06 + g.r.height / g.r.len * .9 : 0; c.pitch = damp(c.pitch, slope, c.air ? 4 : 13, dt);
      if (vow && !vow.finished && c.s >= this.total - .1 && !c.finished) { c.s = this.total - .1; c.v = 0; }
      if (!c.finished && c.s >= this.total) { c.finished = this.t; if (c.player) this._home(me); }
      if (c.player) { if (!c.finished && this.endT && this.t > this.endT) this._finish(); me.stats.top = Math.max(me.stats.top, c.v); const lap = Math.floor(Math.max(0, c.s) / T.length); if (lap > (c.lap ?? 0)) { c.lap = lap; if (lap < this.o.laps && lap > (this.lap ?? 0)) { this.lap = lap; this.emit('lap', lap + 1, me.n); } } }
    }
    if (this.waitT && this.t > this.waitT && !this.over) this._finish(); this.t0 ??= this.t; this._collide(dt); this.order();
  }
  /** the seconds before a taken bottle is back */
  get refill() { return this.two ? REFILL_TWO : REFILL; }
  /** a player reached the line. The first of two celebrates until the other one is there too */
  _home(m) { if (this.players.every(q => q.car.finished)) return this._finish(); this.waitT = this.t + WAIT; this.emit('home', undefined, m.n); }
  /** the race is over for everybody. One result for the team: the better place of the two in a race; in Outlaws both have to get away */
  _finish() {
    if (this.over) return; this.crew?.end(); this.over = true; const P = this.players, n = this.o.count - P.length; let place; for (const m of P) m.car.finished ||= this.t; this.order(); const worst = Math.max(...P.map(m => m.car.finished));
    const fire = this.mode === 'fire'; if (fire) place = this.left ? 2 : 1; else if (this.mode === 'police') place = this.caught === n ? 1 : 2; // in a chase, "first" means caught them all, or got away first
    else if (P.length > 1 && this.mode === 'outlaw') place = 1 + this.cars.filter(c => !c.player && c.finished && c.finished < worst).length; else place = this.place;
    if (P.length < 2 || this.mode === 'police') for (const m of P) m.car.place = place; this.emit('finish', { place, time: this.t - this.t0, mode: this.mode, caught: fire ? this.crew.fires.length - this.left : this.caught, targets: fire ? this.crew.fires.length : n });
  }
  /** where the team is: the better of its places, without saying whose it is */
  get place() { if (this.over && this.mode === 'fire') return this.left ? 2 : 1; /* first = every fire is out, whoever is ahead on the road */ return Math.min(...this.players.map(m => m.car.place)); }
  /* ---------------- police: a few bad guys ahead, one always near ---------------- */
  get left() { return this.mode === 'fire' ? this.crew.left : this.o.count - this.players.length - this.caught; }
  /** line them up: the nearest one is next. Not before `from` (so a chase lasts), and by `due` they come to you ("always wins"). */
  _hunt() {
    const n = this.o.count - this.players.length, all = this.cars.filter(c => !c.player && !c.out), first = this.two && (this.players[1].lastCatch < this.players[0].lastCatch) ? 1 : 0; // of two players, whoever has waited longest is next
    for (const m of this.players) {
      const L = all.filter(c => c.foe === m.car), own = L.length ? L : all; if (!own.includes(m.quarry)) m.quarry = own.reduce((a, b) => !a || b.s < a.s ? b : a, null); L.filter(c => c !== m.quarry).sort((a, b) => a.s - b.s).forEach((c, i) => { c.line = i + 1; }); if (m.quarry && L.length) m.quarry.line = 0;
      const k = Math.min(n - 1, this.caught + (m.n === first ? 0 : 1)), prog = m.car.s / this.total; m.shy = prog < .03 + (this.o.alwaysWin ? .8 : .62) * k / (n - 1) || this.t - m.lastCatch < 4; m.due = this.o.alwaysWin ? Math.max(0, prog - (.08 + .84 * k / (n - 1))) : 0;
    }
  }
  _reach(m) { const o = m.quarry, p = m.car; return o && !m.shy && !p.air && o.s - p.s > 3 && o.s - p.s < 42 && Math.abs(o.d - p.d) < 1.8; }
  /** how fast a car in a chase wants to go */
  _chase(c, prog) {
    if (this.mode === 'fire') return this.crew.drive(c); let p = c.foe; const { shy, due } = p.me, easy = this.o.alwaysWin, wob = Math.sin(this.t * .7 + c.phase * 3); let gap;
    if (this.mode === 'police') {
      if (p.finished) return CRUISE + 8; const first = c.line === 0; if (this.two && (shy || !first)) p = this.players.reduce((a, m) => (!m.car.finished && m.car.s > a.s && m.car.s < c.foe.s + 60 ? m.car : a), p); // not yet: out of reach of both
      let base = Math.min(CRUISE + 2, p.v); gap = first ? (shy ? 34 : easy ? 17 : 12) + wob * 4 : 34 + c.line * 17 + wob * 5; if (shy || !first || c.s < p.s) base = p.v; // out of reach for now: they boost when you do
      if (easy && due > 0 && (first || prog > .94)) gap = Math.max(2.5, 17 - due * 500 + (first ? 0 : c.line * 5)); else if (!easy) base = Math.max(base, Math.min(p.v, CRUISE - 2 + c.skill * 4));
      const err = p.s + gap - c.s; if (!c.air && c.boostT <= .1 && this.t > (this.two ? .2 : 1.5) && (err > 24 || (err > 0 && (shy || !first || c.s < p.s) && p.v > c.v + 2))) c.boostT = .4; return Math.max(22, base + clamp(err * .7, gap < 3 ? -16 : -11, 34));
    }
    // outlaw: everyone has a place round you (see _cops) and hurries back to it
    const flat = Math.min(CRUISE + 2, p.v), ds = c.s - p.s, rem = (this.total - p.s) / Math.max(40, p.v); if (c.smash > 0) { c.cool = this.t + .2 + c.skill * .5; if (ds > -12) return easy && rem < 4.5 ? 24 : 30; c.boostT = Math.max(c.boostT, .1); return p.v - 8; } // tumbles past you, then picks itself up at once
    if (p.finished) return 46; const front = c.role < 2;
    gap = this.t < 1.5 ? -14 - c.role * 5 : SLOT[c.role] + wob * (front ? 2 : 1) + (front ? c.skill * 3 : 0);
    if (easy && rem < 3) { // the last few seconds: they drop back beside you, and you are first
      const q = -4.2 - c.role * 1.5 - ds, want = p.v - 3 + Math.min(36, Math.sqrt(14 * Math.max(0, q))) - (q < -1 ? 13 + Math.max(0, 1.5 - rem) * 20 + (ds > 20 ? 20 : 0) : 0); c.boostT = q > 14 && !c.air && c.v < want ? .1 : 0; c.hard = c.v > want; return Math.max(24, want);
    }
    if (!easy && prog > .88) { c.boostT = 0; const own = CRUISE + 8.5 + c.skill * 2.5; return ds > 12 ? Math.min(own, p.v - 1) : own; } // no more catching up: one good boost near the end beats them, doing nothing does not
    const err = gap - ds; if (err > 5 && !c.air && c.boostT <= .1 && this.t > 1.5) c.boostT = .4;
    const want = Math.max(ds > 45 ? 34 : 26, (ds > 2 ? flat : p.v) + clamp(err * .7, ds > 45 ? -30 : -16, 40)); c.hard = ds > -8 && c.v > want + 6; return want; // the ones in front don't run away from a boost: they are there to be hit
  }
  /** Outlaws: who is where. Two in front of you, one beside you, the rest close behind; a gap is filled by whoever is nearest, and they swap places now and then.
   *  One that was left behind, out of sight, joins again from the side of the road ahead. */
  _cops(m) {
    const p = m.car, C = this.two ? [p, ...this.cars.filter(c => c.foe === p)] : this.cars, n = C.length - 1; if (!n) return; const mate = this.two ? this.players[1 - m.n].car : null, seen = (c, s) => mate && s - mate.s > -8 && s - mate.s < 160, // never vanishes or turns up in front of the partner
      ok = c => c.smash <= 0 && this.t > c.cool; for (let i = 1; i <= n; i++) C[i].role ??= i - 1; const at = k => C.find(c => c.role === k), swap = (a, b) => { const k = a.role; a.role = b.role; b.role = k; };
    if (this.t > (m.turn ??= 9)) { m.turn = this.t + 5 + this.r() * 3; const a = at(this.r() < .5 ? 0 : 1), b = at(2); if (a && b && ok(a) && ok(b)) swap(a, b); }
    const last = this.total - p.s < p.v * 7; for (let k = 0; k < Math.min(3, n); k++) { const h = at(k); if (ok(h) && h.s - p.s > -30) continue; let best = null, bd = 1e9; for (let i = 1; i <= n; i++) { const c = C[i], q = Math.abs(c.s - p.s - SLOT[k]); if (c.role > (last ? 2 : k) && ok(c) && q < bd) { bd = q; best = c; } } if (best && (!ok(h) || bd < Math.abs(h.s - p.s - SLOT[k]))) swap(h, best); }
    if (this.t < 3 || p.finished || (this.total - p.s) < p.v * 9 || this.t < (m.next ?? 0)) return; const s = p.s + 125 + this.r() * 25; if (seen(p, s) || C.some(c => c !== p && c.s > p.s + 40) || this.ground(s, 0) || this.ramps.some(q => { const e = this.track.delta(s, q.s); return e > -q.len - 20 && e < 60; })) return;
    const away = c => c !== p && ok(c) && !c.air && !seen(c, c.s), c = C.find(c => away(c) && c.s < p.s - 14 && c.role > 1) ?? C.find(c => away(c) && c.s < p.s - 40); if (!c) return; m.next = this.t + 1.5;
    c.side = this.r() < .5 ? -1 : 1; c.s = s; c.d = c.target = c.side * this.half; c.v = Math.max(30, p.v * .6); c.h = c.dv = c.boostT = c.padT = c.slip = 0; c.onRamp = null; c.warp = this.t; const f = at(1); if (c.role > 1 && f !== c && f.s < p.s + 4) swap(c, f);
  }
  /** where across the road it wants to be, given the lane it would pick by itself */
  _aim(c, lane) {
    if (this.mode === 'fire') return this.crew.lane(c);
    const p = c.foe, ds = c.s - p.s, H = this.half - .4, side = Math.sign(c.d - p.d || c.phase - 4.5);
    if (this.mode === 'police') { if (c.line === 0 && this.o.alwaysWin && p.me.due > 0) return clamp(p.d, -H, H); if (c.line === 0 && !this.o.alwaysWin && ds > 0 && ds < 17 && Math.abs(c.d - p.d) < 2.4) return p.d + side * 4.2 > H || p.d + side * 4.2 < -H ? p.d - side * 4.2 : p.d + side * 4.2; return clamp(lane + Math.sin(this.t * .9 + c.phase) * 2.2, -H, H); } // zigzag, looking guilty
    if (ds > 45) return (c.side || side) * this.half; if (ds > 6.5 && c.role < 2) return clamp(p.d + Math.sin(this.t * .6 + c.phase) * (c.role ? 3.4 : 2.4), -H, H); // in front of you: right where a boost will send it flying
    if (ds > -20 && Math.abs(c.d - p.d) < 3.3) return p.d + side * 3.4 > H || p.d + side * 3.4 < -H ? p.d - side * 3.4 : p.d + side * 3.4; return lane; // come past beside you, not through you
  }
  _catch(b, p) {
    const away = b.d - p.d, side = Math.abs(p.d) > this.half - 2.5 ? -Math.sign(p.d) : Math.sign(away || -p.d || 1); this.caught++; p.me.lastCatch = this.t; b.out = this.t; b.side = side; b.boostT = b.padT = b.brake = 0; b.stunt = null; b.v = Math.max(b.v, p.v) + 7; b.dv = side * 11; b.vy = 5; b.air = true; p.me.stats.caught = (p.me.stats.caught ?? 0) + 1; if (!this.left) this.endT = this.t + 1.3; this.emit('catch', b, p.me.n); this._crash(p.me, b);
  }
  /** caught: a silly spin, then it rolls to the side of the road. Once nobody can see it, or after GONE_S seconds in a puff of smoke, it is gone for good */
  _pullOver(c, dt) {
    const k = this.t - c.out; c.v = Math.max(0, c.v - (k < .5 ? 8 : 30) * dt); c.s += c.v * dt; c.dv = damp(c.dv, 0, 1.6, dt); const edge = c.side * (this.half + .2); c.d = clamp(c.d + c.dv * dt, -this.half - .2, this.half + .2); if (k > .6) c.d = damp(c.d, edge, 2.2, dt);
    c.vy -= G * dt; c.h += c.vy * dt; const g = this.ground(c.s, c.d)?.h ?? 0; if (c.h <= g) { c.h = g; c.vy = 0; c.air = false; } c.steer = c.slip = 0; c.yaw = damp(c.yaw, 0, 4, dt); c.roll = damp(c.roll, 0, 4, dt); c.pitch = damp(c.pitch, 0, 6, dt); c.brake = c.v > 1 ? 1 : 0; c.smash = 0;
    if (!c.gone && k > 2) { const seen = this.players.some(m => { const q = this.track.delta(m.car.s, c.s); return q > -14 && q < 450; }); if (!seen || k > GONE_S) { c.gone = true; if (seen) this.emit('gone', c); } }
  }
  /** Where each rival should sit relative to the player (metres), as the race unfolds: a pack to chase, then to beat. */
  _gap(c, p) { const k = c.i - this.players.length, n = this.o.count - this.players.length; const passAt = .1 + .66 * k / n; /* rival k gets overtaken around here */ const a = 30 + (n - k) * 6 + k * 13, x = (passAt - p); return x > 0 ? Math.min(a, 8 + x * 190) : Math.max(-26 - k * 9, x * 260 - 5); }
  _collide(dt) {
    const C = this.cars; for (const m of this.players) { const left = this.total - m.car.s; m.late = this.mode === 'police' && this.o.alwaysWin && left < 420 ? 6 + (420 - left) * .03 + (left < 110 ? 45 : 0) + (this.promised ? (420 - left) * .5 : 0) : 0; } // the last few seconds: near enough is a catch
    for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) {
      const a = C[i], b = C[j], ds = b.s - a.s, dd = b.d - a.d, me = a.me, late = me?.late; if (b.player) { this._nudge(a, b, dt); continue; } if (late && a.player && !b.out && !a.finished && Math.abs(ds) < late && Math.abs(dd) < late * .6) { this._catch(b, a); continue; } const whirl = a.player && a.whirl > 0 && !a.finished; if (Math.abs(ds) > CAR_L + (whirl ? .7 : 0) || Math.abs(dd) > CAR_W + (whirl ? 1.3 : 0) || Math.abs(a.h - b.h) > 1.3 || a.smash > 0 || b.smash > 0 || a.out || b.out) continue;
      if (a.player && this.mode === 'police') { if (!a.finished) this._catch(b, a); continue; } // any touch counts
      if (a.player && this.mode === 'fire') { const hard = whirl || a.boosting || a.padT > 0; if (!a.finished && b.whirl <= 0 && b.hitCd < 0 && (hard || Math.abs(dd) < CAR_W * .45)) { this.crew.bump(me, b, dd, hard); continue; } }
      const last = this.mode === 'outlaw' && this.o.alwaysWin && this.total - a.s < a.v * 4.5; // near the line any bump from behind knocks one aside, so nobody is pushed over it ahead of you
      if (whirl || (a.player && (a.boosting || a.padT > 0 || (last && ds > 1.5)) && ds > -1 && !a.finished)) { b.smash = 2.1; b.air = true; b.airT = 0; b.vy = 8.5; b.airDur = 1.1; b.stunt = null; b.h = .3; b.dv = Math.sign(dd || 1) * 9; b.v = a.v * (last ? .6 : .9); if (whirl && !last) { b.dv *= 1.4; b.v = ds < -1.5 ? a.v * .6 : ds < 2 ? a.v + 10 : a.v; } /* flung wide and ahead, or left behind: never into the camera */ me.stats.smashes++; this.emit('smash', b, me.n); this._crash(me, b); continue; }
      const push = (CAR_W - Math.abs(dd)) * Math.sign(dd || 1); if (Math.abs(dd) > CAR_W * .45) { a.d -= push * .5; b.d += push * .5; const m = (a.dv + b.dv) / 2; a.dv = m - Math.sign(dd) * 2; b.dv = m + Math.sign(dd) * 2; }
      else { const f = ds > 0 ? b : a, r = ds > 0 ? a : b; if (r.v > f.v) { if (r.player) { f.v = r.v + 3; f.dv += Math.sign(f.d - r.d || 1) * 6; } else r.v = Math.max(0, f.v - 2); } const ov = CAR_L - Math.abs(ds); if (!f.player) f.s += ov * .2; if (!r.player) r.s -= ov * .2; if (dd !== 0) f.d += Math.sign(f.d - r.d) * dt * 5; }
      if (a.player && a.hitCd < 0) { a.hitCd = .5; if (this.mode === 'outlaw' && a.player) { a.hitCd = 1.5; if (this.t - (me.slowed ?? -9) > 4) { a.slow = .5; me.slowed = this.t; } } this.emit('bump', b, me.n); }
    }
    for (const o of this.obstacles?.() ?? []) for (const c of C) { const q = this.track.delta(c.s, o.s), dd = c.d - o.d, w = o.r + 1; if (Math.abs(q) > o.r + 2.2 || Math.abs(dd) > w || c.h > 4) continue; const g = Math.sign(dd || -o.d || 1); c.d = o.d + g * (w + .02); c.dv = g * 7; if (c.player && c.hitCd < 0) { c.hitCd = .8; this.emit('stomp', o, c.me.n); } } // glance off, never stop
    for (const c of C) c.d = clamp(c.d, -this.half, this.half);
  }
  order() { const o = this.cars.filter(c => !c.out).sort((a, b) => (a.finished && b.finished) ? a.finished - b.finished : a.finished ? -1 : b.finished ? 1 : b.s - a.s); o.forEach((c, i) => c.place = i + 1); }
  /** visual roll/pitch offsets from stunts, a spin or a smash */
  tumble(c) { const e = x => x * x * (3 - 2 * x); if (c.whirl > 0) { const k = 1 - c.whirl / c.whirlT; return { roll: 0, pitch: 0, yaw: -c.whirlDir * PI2 * (this.o.calm ? e(k) : .5 * e(k) + .5 * (1 - (1 - k) ** 2)) }; } if (c.out) { const k = clamp((this.t - c.out) / 1.5); return { roll: 0, pitch: 0, yaw: c.side * PI2 * 2 * (1 - (1 - k) ** 2.2) }; } if (c.smash > 0) return { roll: c.air ? c.spin * .8 : 0, pitch: 0, yaw: c.air ? c.spin : c.smash * 6 }; if (!c.stunt) return { roll: 0, pitch: 0, yaw: 0 }; const a = e(c.stuntP) * PI2; return c.stunt === 'flip' ? { roll: 0, pitch: -a, yaw: 0 } : { roll: c.stunt === 'rollR' ? a : -a, pitch: 0, yaw: 0 }; }
}
