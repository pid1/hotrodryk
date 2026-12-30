// Race simulation in track space. No rendering here, so it can be fast-forwarded in tests.
import { clamp, damp, rng, smoothstep } from './lib/noise.js';
import { rampProfile } from './lib/road.js';
export const G = 17, CRUISE = 70, BOOST_V = 106, BOOST_T = 2.7, CAR_L = 4.7, CAR_W = 2.1;
const PI2 = Math.PI * 2;
class Car {
  constructor(i, player) { Object.assign(this, { i, player, s: 0, d: 0, h: 0, v: 0, dv: 0, vy: 0, air: false, airT: 0, airDur: 1, stunt: null, stuntP: 0, boostT: 0, charges: player ? 3 : 0, steer: 0, yaw: 0, roll: 0, pitch: 0, target: 0, think: 0, spin: 0, smash: 0, brake: 0, slip: 0, padT: 0, finished: 0, place: i + 1, hitCd: 0, scrape: 0 }); }
  get boosting() { return this.boostT > 0; }
}
export class Race {
  /** opts: {laps, autodrive, alwaysWin, seed, count} emit(name,data) */
  constructor(track, ramps, pads, opts, emit = () => { }) {
    this.track = track; this.ramps = ramps; this.pads = pads; this.o = { laps: 2, autodrive: true, alwaysWin: true, seed: 7, count: 8, ...opts }; this.emit = emit; this.r = rng(this.o.seed); this.t = 0; this.state = 'grid'; this.half = track.width / 2 - 1.25; this.total = this.o.laps * track.length;
    this.cars = Array.from({ length: this.o.count }, (_, i) => new Car(i, i === 0)); this.player = this.cars[0];
    this.cars.forEach((c, i) => { const slot = i === 0 ? this.o.count - 1 : i - 1; c.s = -6 - slot * 6.5; c.d = c.target = slot % 2 ? 2.9 : -2.9; c.skill = this.r(); c.phase = this.r() * 9; });
    this.input = { steer: 0, boost: false }; this.idle = 0; this.manualT = 0; this.stats = { stunts: 0, smashes: 0, air: 0, boosts: 0, top: 0 };
    // charge pickups: rows of nitrous bottles away from ramps
    this.items = []; const L = track.length, rows = 9; for (let k = 0; k < rows; k++) { const s = L * (.07 + .88 * k / rows); if (ramps.some(q => { const e = track.delta(q.s, s); return e > -25 && e < 150; })) continue; const lane = [-4.6, 0, 4.6][Math.floor(this.r() * 3)]; for (let j = 0; j < 3; j++) this.items.push({ s: s + j * 11, d: lane, taken: -9, k }); }
  }
  start() { this.state = 'race'; }
  setSteer(x) { this.input.steer = x; if (x) this.idle = 0; }
  boost(auto = false) { const p = this.player; if (this.state !== 'race' || p.finished) return false; if (!auto) this.idle = 0; if (p.air && !p.stunt && p.airDur - p.airT > .55) this._stunt(p, 'flip'); if (p.charges < 1 || p.boostT > BOOST_T * .75) return false; p.charges--; p.boostT = BOOST_T; this.stats.boosts++; this.emit('boost'); return true; }
  _stunt(c, kind) { const left = c.airDur - c.airT; if (left < .5) return; c.stunt = kind; c.stT0 = c.airT; c.stDur = left * .9; if (c.player) this.emit('stuntStart', kind); }
  ground(s, d) { for (const r of this.ramps) { const q = this.track.delta(r.s, s); if (q >= 0 && q <= r.len && Math.abs(d - r.d) < r.width / 2 + .7) return { h: rampProfile(q / r.len) * r.height, r }; } return null; }
  /** Score lanes ahead: pads, ramps and nitrous good, slower traffic bad. */
  _lane(c) {
    const T = this.track; let best = c.target, bs = -1e9; for (let k = -4; k <= 4; k++) {
      const d = k / 4 * (this.half - .4); let sc = -Math.abs(d - c.d) * .09 - Math.abs(d) * .05 - T.curvature(c.s + 40) * -d * 6;
      for (const r of this.ramps) { const q = T.delta(c.s, r.s); if (q > -r.len && q < 170) sc += Math.abs(d - r.d) < r.width / 2 - 1.3 ? 3.2 : (Math.abs(d - r.d) < r.width / 2 + 1.3 ? -3 : 0); }
      for (const p of this.pads) { const q = T.delta(c.s, p.s); if (q > 4 && q < 110 && Math.abs(d - p.d) < 1.6) sc += 1.6; }
      if (c.player) for (const it of this.items) { if (this.t - it.taken < 12) continue; const q = T.delta(c.s, it.s); if (q > 4 && q < 110 && Math.abs(d - it.d) < 1.3) sc += c.charges < 3 ? .8 : .25; }
      for (const o of this.cars) if (o !== c) { const q = o.s - c.s; if (q > -5 && q < 34 && Math.abs(o.d - d) < 2.6) sc -= c.boosting ? -.5 : (o.v < c.v + 2 ? 2.6 : .7) * (1 - q / 60); }
      for (const o of this.obstacles?.() ?? []) { const q = T.delta(c.s, o.s); if (q > -3 && q < 130 && Math.abs(d - o.d) < o.r + 1.9) sc -= 9; }
      if (sc > bs) { bs = sc; best = d; }
    } return best;
  }
  step(dt) {
    this.t += dt; if (this.state === 'grid') return; const T = this.track, p = this.player, prog = clamp(p.s / this.total); this.idle += dt;
    for (const c of this.cars) {
      const K = T.curvature(c.s + c.v * .08); let want, steer = 0; c.hitCd -= dt; c.think -= dt; c.padT = Math.max(0, c.padT - dt); if (c.boostT > 0) { c.boostT = Math.max(0, c.boostT - dt); if (!c.boostT && c.player) this.emit('boostEnd'); }
      const auto = !c.player || this.o.autodrive || c.finished; const man = c.player && !c.finished ? this.input.steer : 0; if (c.player) this.manualT = man ? 1.3 : this.manualT - dt;
      // steering
      if (man) { steer = man; c.target = c.d + man * 1.2; } else if (auto && !(c.player && this.manualT > 0)) { if (c.think <= 0 && !c.air) { c.think = .22 + this.r() * .2; c.target = this._lane(c); } steer = clamp((c.target - c.d) * .55 - c.dv * .06, -1, 1) * (c.player ? .8 : .62); }
      c.steer = damp(c.steer, steer, man ? 11 : 6, dt); const lat = c.air ? 7 : 13.5; c.dv = damp(c.dv, c.steer * lat, c.air ? 3 : 7, dt);
      if (c.player && !auto && !c.air) c.dv -= K * c.v * c.v * .13 * dt * 7; // manual mode: bends push you gently outward
      c.d += c.dv * dt * smoothstep(0, 25, c.v); if (Math.abs(c.d) > this.half) { const sg = Math.sign(c.d); c.d = sg * this.half; if (c.dv * sg > 3 && c.player && !c.air && c.hitCd < 0) { this.emit('scrape', sg); c.hitCd = .35; } c.dv *= -.25; c.scrape = .25; if (c.player && !this.o.autodrive) c.v *= 1 - .25 * dt; } c.scrape -= dt;
      // speed
      if (c.player) {
        want = CRUISE * (1 - Math.min(.09, Math.abs(K) * 6)); if (c.boosting) want = BOOST_V; else if (c.padT > 0) want = 90;
        if (auto && this.o.alwaysWin && !c.finished && this.idle > 5 && c.charges > 0 && !c.boosting && c.s > 60 && this.idle % 7.5 < dt && Math.abs(K) < .006) this.boost(true);
      } else {
        const gap = this._gap(c, prog), err = p.s + gap - c.s; want = CRUISE - 1.5 + c.skill * 2 + Math.sin(this.t * .5 + c.phase) * 2;
        if (this.o.alwaysWin) { this.pv = damp(this.pv ?? CRUISE, Math.min(CRUISE, p.v), .12, dt); if (this.t > 8) want += Math.min(0, this.pv - CRUISE + 2); want += clamp(err * .24, -20, 40); if (err > 45 && c.boostT <= 0 && !c.air && c.smash <= 0 && this.t > 6) c.boostT = 1.6; if (prog > .8 && c.s > p.s - 6 && !p.finished) { want = Math.min(want, p.v - 9 - (prog - .8) * 50); c.boostT = 0; }; }
        else want = CRUISE + 1 + c.skill * 6 + clamp((p.s - c.s) * .035, -5, 14) + Math.sin(this.t * .4 + c.phase) * 2;
        if (c.smash > 0) want = 34; if (c.finished) want = 60;
      }
      if (c.finished) want = Math.min(want, 58);
      const acc = c.v < want ? (c.boosting ? 46 : c.padT > 0 ? 34 : c.v < 40 ? 24 : 13) : (c.smash > 0 ? 40 : c.v > 78 ? 15 : 9); c.brake = c.v > want + 6 && c.v < 72 && !c.boosting && c.smash <= 0 ? 1 : 0; c.v += clamp(want - c.v, -acc * dt, acc * dt); if (this.t < 0) c.v = 0; c.s += c.v * dt;
      // vertical
      const g = this.ground(c.s, c.d); if (!c.air) {
        const gh = g?.h ?? 0; if (c.onRamp && !g) { const r = c.onRamp; c.onRamp = null; if (T.delta(r.s, c.s) > r.len * .6) { c.air = true; c.airT = 0; c.vy = clamp(r.height * 2.6 + (c.v - 60) * .09, 7, 14.5); c.h = Math.max(c.h, r.height * .9); c.airDur = (c.vy + Math.sqrt(c.vy * c.vy + 2 * G * c.h)) / G; c.stunt = null; if (c.player) { this.emit('jump', c.airDur); if (man) this._stunt(c, man > 0 ? 'rollR' : 'rollL'); } else if (this.r() < .35) this._stunt(c, 'rollR'); } else c.h = 0; }
        else { c.h = gh > c.h ? gh : damp(c.h, gh, 18, dt); if (g) c.onRamp = g.r; else c.onRamp = null; }
      } else {
        c.airT += dt; c.vy -= G * dt; c.h += c.vy * dt;
        if (c.player && !c.stunt && c.airT > .12) { if (man) this._stunt(c, man > 0 ? 'rollR' : 'rollL'); else if (this.o.autodrive && this.idle > 1.5 && c.airT > .2) this._stunt(c, ['rollR', 'flip', 'rollL'][this.stats.stunts % 3]); }
        if (c.stunt) c.stuntP = clamp((c.airT - c.stT0) / c.stDur);
        const gh = g?.h ?? 0; if (c.h <= gh && c.vy < 0) { c.h = gh; c.air = false; c.vyLand = c.vy; if (c.player) { this.stats.air += c.airT; this.emit('land', { air: c.airT, stunt: c.stunt }); if (c.stunt) { this.stats.stunts++; c.charges = Math.min(3, c.charges + 1); this.emit('stunt', c.stunt); } } c.stunt = null; c.stuntP = 0; c.smash = Math.min(c.smash, .6); }
      }
      if (c.smash > 0) { c.smash -= dt; c.spin += dt * 9; if (c.smash <= 0) c.spin = 0; }
      // pads + nitrous
      if (!c.air) for (const q of this.pads) { const e = T.delta(q.s, c.s); if (e >= 0 && e < q.len && Math.abs(c.d - q.d) < q.width / 2 + .9 && c.padT <= .3) { c.padT = 1.1; if (c.player) this.emit('pad'); } }
      if (c.player && !c.finished) for (const it of this.items) if (this.t - it.taken > 12 && Math.abs(T.delta(it.s, c.s)) < 3.2 && Math.abs(c.d - it.d) < 2.3 && c.h < 2.5) { it.taken = this.t; this.bolt = (this.bolt ?? 0) + 1; this.emit('pickup', it); if (this.bolt >= 3) { this.bolt = 0; if (c.charges < 3) { c.charges++; this.emit('charge'); } } }
      // attitude
      const slide = c.air ? 0 : clamp(K * c.v * .42, -.3, .3) * smoothstep(.004, .009, Math.abs(K)); c.slip = damp(c.slip, slide, 3.5, dt); c.yaw = damp(c.yaw, Math.atan2(c.dv, Math.max(c.v, 20)) * 1.25, 9, dt); c.roll = damp(c.roll, clamp(-K * c.v * .09 - c.steer * .035, -.09, .09), 6, dt);
      const slope = c.air ? clamp(c.vy / 60, -.13, .16) : g ? .06 + g.r.height / g.r.len * .9 : 0; c.pitch = damp(c.pitch, slope, c.air ? 4 : 13, dt);
      if (!c.finished && c.s >= this.total) { c.finished = this.t; if (c.player) { this.order(); this.emit('finish', { place: c.place, time: this.t - this.t0 }); } }
      if (c.player) { this.stats.top = Math.max(this.stats.top, c.v); const lap = Math.floor(Math.max(0, c.s) / T.length); if (lap > (c.lap ?? 0)) { c.lap = lap; if (lap < this.o.laps) this.emit('lap', lap + 1); } }
    }
    this.t0 ??= this.t; this._collide(dt); this.order();
  }
  /** Where each rival should sit relative to the player (metres), as the race unfolds: a pack to chase, then to beat. */
  _gap(c, p) { const k = c.i - 1, n = this.o.count - 1; const passAt = .1 + .66 * k / n; /* rival k gets overtaken around here */ const a = 30 + (n - k) * 6 + k * 13, x = (passAt - p); return x > 0 ? Math.min(a, 8 + x * 190) : Math.max(-26 - k * 9, x * 260 - 5); }
  _collide(dt) {
    const C = this.cars; for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) {
      const a = C[i], b = C[j], ds = b.s - a.s, dd = b.d - a.d; if (Math.abs(ds) > CAR_L || Math.abs(dd) > CAR_W || Math.abs(a.h - b.h) > 1.3 || a.smash > 0 || b.smash > 0) continue;
      if (a.player && (a.boosting || a.padT > 0) && ds > -1 && !a.finished) { b.smash = 2.1; b.air = true; b.airT = 0; b.vy = 8.5; b.airDur = 1.1; b.stunt = null; b.h = .3; b.dv = Math.sign(dd || 1) * 9; b.v = a.v * .9; this.stats.smashes++; this.emit('smash', b); continue; }
      const push = (CAR_W - Math.abs(dd)) * Math.sign(dd || 1); if (Math.abs(dd) > CAR_W * .45) { a.d -= push * .5; b.d += push * .5; const m = (a.dv + b.dv) / 2; a.dv = m - Math.sign(dd) * 2; b.dv = m + Math.sign(dd) * 2; }
      else { const f = ds > 0 ? b : a, r = ds > 0 ? a : b; if (r.v > f.v) { if (r.player) { f.v = r.v + 3; f.dv += Math.sign(f.d - r.d || 1) * 6; } else r.v = f.v - 2; } const ov = CAR_L - Math.abs(ds); if (!f.player) f.s += ov * .2; if (!r.player) r.s -= ov * .2; if (dd !== 0) f.d += Math.sign(f.d - r.d) * dt * 5; }
      if ((a.player || b.player) && a.hitCd < 0) { a.hitCd = .5; this.emit('bump', b); }
    }
    for (const o of this.obstacles?.() ?? []) for (const c of C) { const q = this.track.delta(c.s, o.s), dd = c.d - o.d, w = o.r + 1; if (Math.abs(q) > o.r + 2.2 || Math.abs(dd) > w || c.h > 4) continue; const g = Math.sign(dd || -o.d || 1); c.d = o.d + g * (w + .02); c.dv = g * 7; if (c.player && c.hitCd < 0) { c.hitCd = .8; this.emit('stomp', o); } } // glance off, never stop
    for (const c of C) c.d = clamp(c.d, -this.half, this.half);
  }
  order() { const o = [...this.cars].sort((a, b) => (a.finished && b.finished) ? a.finished - b.finished : a.finished ? -1 : b.finished ? 1 : b.s - a.s); o.forEach((c, i) => c.place = i + 1); }
  /** visual roll/pitch offsets from stunts or a smash */
  tumble(c) { const e = x => x * x * (3 - 2 * x); if (c.smash > 0) return { roll: c.air ? c.spin * .8 : 0, pitch: 0, yaw: c.air ? c.spin : c.smash * 6 }; if (!c.stunt) return { roll: 0, pitch: 0, yaw: 0 }; const a = e(c.stuntP) * PI2; return c.stunt === 'flip' ? { roll: 0, pitch: -a, yaw: 0 } : { roll: c.stunt === 'rollR' ? a : -a, pitch: 0, yaw: 0 }; }
}
