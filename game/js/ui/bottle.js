// The boost meter of one player: a bottle with three glass chambers, bottom first, three nitrous bottles to a chamber. A full chamber's rings turn white-hot: one
// boost is ready. A boost burns down in blue from the very top, three bottles' worth, and leaves empty glass: nothing red hangs above or inside what is burning. Rules and springs only: ../bottles.js draws it.
export const BOTTLES = 9, PER = 3, FLY = .45, GONE = .5, BURN = 2.7;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), LOOK = [0, .30, .60, 1]; // two bottles stop well short of the top; the third snaps it full
export class Bottle {
  constructor() {
    this.lv = [0, 0, 0]; this.v = [0, 0, 0]; this.rd = [0, 0, 0]; this.fl = [0, 0, 0]; this.k = [0, 0, 0]; this.due = [0, 0, 0]; this.hud = -1; this.calm = false; this.sparks = Array.from({ length: 70 }, () => ({ t: 9, life: 0, x: 0, y: 0, vx: 0, vy: 0, size: 0, blue: false })); this.sp = 0;
    this.fly = Array.from({ length: 6 }, () => ({ t: 9, n: 0, real: 0, x: 0, y: 0 })); this.snap(0);
  }
  snap(q) { this.q = q; this.left = 0; this.kick = this.jet = this.press = this.time = 0; this.party = 9; this.fed = false; for (let i = 0; i < 3; i++) { const n = this.count(i); this.lv[i] = LOOK[n]; this.rd[i] = +(n === PER); this.v[i] = this.fl[i] = this.k[i] = this.due[i] = 0; } for (const s of this.sparks) s.t = 9; for (const f of this.fly) f.t = 9; }
  /** bottles in chamber i, without what the boost is burning */
  count(i) { return clamp(this.q - i * PER, 0, PER); }
  /** how high the blue fire stands in chamber i, 0 = none there. It covers everything between what is left over and the top of the fire */
  blue(i) { if (!(this.left > 0) || this.q >= (i + 1) * PER) return 0; const a = clamp(Math.min(BOTTLES, this.q + PER * this.left) - i * PER, 0, PER), n = Math.min(2, a | 0); return LOOK[n] + (LOOK[n + 1] - LOOK[n]) * (a - n); }
  get ready() { return this.q >= PER; }
  get next() { return Math.min(2, (this.q / PER) | 0); }
  /** what the race says now: bottles 0-9, boosting?, how much of the boost is left. Bottles still in the air are shown when they land */
  feed(Q, active, left) {
    const rise = Q - this.hud, first = this.hud < 0, start = active && (!this.left || left > this.left + .1); this.hud = Q; this.fed = true; if (first || (!start && (rise < 0 || rise > PER))) this.snap(Q);
    else if (start) { this.q = Math.max(0, Q - this.air); this._burn(); }
    else if (rise > 0) { let r = rise; for (const f of this.fly) if (f.t < GONE && !f.real && r > 0) { f.real = Math.min(r, f.n); r -= f.real; } if (r > 0) this.add(r); }
    this.left = active ? Math.max(.001, left) : 0;
  }
  get air() { let n = 0; for (const f of this.fly) if (f.t < GONE) n += f.real; return n; }
  /** n bottles take off from x, y (page pixels) */
  gain(n, x, y) { if (this.calm) return; let f = this.fly[0]; for (const g of this.fly) if (g.t > f.t) f = g; if (f.t < GONE && f.real) this.add(f.real); f.t = 0; f.n = n; f.real = 0; f.x = x; f.y = y; }
  add(n) {
    const a = this.count(0), b = this.count(1), c = this.count(2), to = this.next, trick = n >= PER; this.q = Math.min(BOTTLES, this.q + n); if (this.calm) return; this.kick = Math.min(1.5, this.kick + (trick ? 1.1 : .5)); if (trick) this.party = 0;
    for (let i = 0; i < 3; i++) { const was = i ? i > 1 ? c : b : a, now = this.count(i); if (now > was) this.k[i] = Math.min(1.4, this.k[i] + .9); if (now === PER && was < PER) this.due[i] = .09; } this.burst(to, trick ? 34 : 12);
  }
  _burn() { this.left = 1; if (this.calm) return; this.press = 1; this.kick = 1.1; this.burst(Math.min(2, Math.ceil((this.q + PER) / PER) - 1), 22, true); }
  burst(i, n, blue = false) { const y = [-.72, -.12, .48][i] * .8 + .235, x = -.12 * (y - .235); while (n--) { const a = Math.PI * (.05 + .9 * Math.random()), s = .8 + 3.2 * Math.random() ** 1.5, p = this.sparks[this.sp = (this.sp + 1) % this.sparks.length]; p.x = x + (Math.random() - .5) * .5; p.y = y + (Math.random() - .5) * .12; p.vx = Math.cos(a) * s; p.vy = Math.sin(a) * s; p.t = 0; p.life = .3 + .4 * Math.random(); p.size = .4 + Math.random(); p.blue = blue; } }
  step(dt, held) {
    if (!this.fed && this.left > 0) { this.left = Math.max(0, this.left - dt / BURN); } this.fed = false; // after the finish nobody tells it anything
    if (!this.calm) this.time = (this.time + dt) % 600;
    for (const f of this.fly) { if (f.t >= GONE) continue; f.t += dt; if (f.t >= FLY + (f.n > 1 ? .05 : 0)) { f.t = 9; if (f.real) this.add(f.real); else { this.kick = Math.min(1.2, this.kick + .4); this.burst(this.next, f.n > 1 ? 26 : 8); if (f.n >= PER) this.party = 0; } } } // no room left: the fire still says thank you
    for (let i = 0; i < 3; i++) {
      const n = this.count(i), goal = LOOK[n], h = dt / 2, blue = this.blue(i); if (blue || (this.left > 0 && !n)) { this.lv[i] = blue; this.v[i] = 0; } /* while it burns, everything above the flame is empty glass */ else if (this.calm) { this.lv[i] = goal; this.v[i] = 0; } else for (let j = 0; j < 2; j++) { this.v[i] += ((goal - this.lv[i]) * 330 - this.v[i] * 20) * h; this.lv[i] = clamp(this.lv[i] + this.v[i] * h); }
      if (n < PER) this.rd[i] = this.due[i] = 0; else if (!this.rd[i] && (this.due[i] -= dt) <= 0) { this.rd[i] = this.lv[i] = 1; this.v[i] = this.due[i] = 0; if (!this.calm) { this.fl[i] = 1; this.k[i] = 1.3; this.kick = Math.min(1.5, this.kick + .6); this.burst(i, 20); } }
      this.k[i] *= Math.exp(-dt * 3.6); this.fl[i] *= Math.exp(-dt * 3.2);
    }
    this.kick *= Math.exp(-dt * 5); this.party += dt; const J = this.left > 0 ? 1 : 0; this.jet = this.calm ? J : this.jet + (J - this.jet) * Math.min(1, dt * (J ? 16 : 9)); if (this.jet < .004) this.jet = 0; this.press = held ? 1 : Math.max(0, this.press - dt * 5.5);
    for (const s of this.sparks) if (s.t < s.life) { s.t += dt; s.vy -= 2.6 * dt; s.vx *= 1 - 1.6 * dt; s.x += s.vx * dt; s.y += s.vy * dt; }
  }
}
