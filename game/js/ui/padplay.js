// Controllers in the game: what pad.js reports becomes what the keys do. Mixed into UI, so `this` is the UI. main.js calls ui.frame(now) once a frame. More: docs/controllers.md.
//   ui.pads = the controllers    ui.onPad[n] = player n is using one now, so the hints on the screen show its buttons and the other player has the whole keyboard
import { Pads, padIcon, padCell } from './pad.js';
/** what the keyboard showed is kept, and comes back when the controller is put down */
const swap = (e, html) => { if (!e) return; e.keyHtml ??= e.innerHTML; const h = html ?? e.keyHtml; if ((e.nowHtml ?? e.keyHtml) !== h) e.innerHTML = e.nowHtml = h; e.classList.toggle('padkey', html != null); };
const CLUSTER = ['a', 'stick', 'x', ''], PAIR = { steer: 'stick', bottle: 'a', siren: 'x', aim: 'stick', drop: 'a', swap: 'x' };
export const padUI = {
  _padStart() {
    this.padSteer = [0, 0]; this.padHeld = [false, false]; this.onPad = [false, false]; this.padKind = ['', ''];
    this.pads = new Pads({ easy: () => this.settings.autodrive !== false, act: (n, what, v, again) => this._pad(n, what, v, again),
      join: n => { this._pastIntro(); this.el.classList.add('pad-seen'); this._padUsed(n); this._can(); if (this.screen !== 'hud') this._keysOn(true); },
      leave: n => { if (this.two || !this.pads.kind(0)) this.onPad[n] = false; this._can(); this._hints(); } });
    this.pads.rumbling = this.settings.rumble;
  },
  /** any button ends the intro (index.html), and does nothing else. true = it was still playing */
  _pastIntro() { const I = globalThis.__intro; if (!I || I.over) return false; I.skip(); return true; },
  /** once a frame. Without a controller this is two comparisons */
  frame(now) { const P = this.pads, q = this.two ? 2 : 1; if (q !== P.players) this._padSeats(q); P.poll(now); if (this.padHeld[0] || this.padHeld[1]) this._padLetGo(); },
  /** one player became two, or the other way round. A controller nobody has touched since doesn't take a seat's keys away, unless there are no keys: a tablet with two controllers */
  _padSeats(q) { const P = this.pads, both = this.twoPads && !matchMedia('(pointer: fine)').matches, any = this.onPad[0] || this.onPad[1], s = this.onPad[0] ? P.slots[P.last[0]]?.seat ?? -1 : -1; P.players = q; this.onPad = q > 1 ? [both || s === 0, both || s === 1] : [any, false]; for (const n of [0, 1]) if (!this.onPad[n]) P.elsewhere(n); this._hints(); },
  _padLetGo() { for (const n of [0, 1]) if (this.padHeld[n] && !this.pads.held(n, 'boost')) { this.padHeld[n] = false; const q = this.d.sides[n]; q.boost.classList.remove('down'); q.tool.classList.remove('down'); if (this.crew) this._fire('hold', false, n); } },
  _can() { this.el.classList.toggle('can2', this.canTwo); },
  /** two controllers will do where there is no mouse and keyboard */
  get twoPads() { return !!this.pads && this.pads.seats.every(s => s.slot >= 0); },
  /** whose key is it? One player: every key works. Two: the arrows are the right one's, all others the left one's; if one of them has a controller, every key is the other one's */
  _who(code) { if (!this.two) return 0; const [a, b] = this.onPad; return a !== b ? (a ? 1 : 0) : code.startsWith('Arrow') ? 1 : 0; },
  _padUsed(n) { const k = this.pads.kind(n); if (this.onPad[n] && this.padKind[n] === k) return; this.onPad[n] = true; this.padKind[n] = k; this._hints(); },
  /** player n used the keyboard or the screen */
  _padDown(n) { if (this.two && this.onPad[n]) return; this.pads.elsewhere(n); if (this.onPad[n]) { this.onPad[n] = false; this._hints(); } },
  /** the picker: player n pressed left, right, up or down */
  _pick(n, w) { if (this.crew) n = 0; const d = w === 'l' || w === 'u' ? -1 : 1; return (w === 'l' || w === 'r') && !this.fire ? this._swap(n, d) : this._repaint(n, d); },
  /** player n did something on a controller */
  _pad(n, what, v, again) {
    if (v !== 0) this._padUsed(n); // 0: let go of the stick, or the controller has gone
    if (what === 'steer') { this.padSteer[n] = v; return this._steer(); }
    if (this.screen === 'hud') {
      if (what === 'spin') this._fire('spin', v, n); else if (what === 'boost') { this.padHeld[n] = true; this._boost(n); if (this.crew) this._fire('hold', true, n); }
      else if (what === 'siren') this._siren(n); else if (what === 'pause') { this._keysOn(true); this._pause(); } return;
    }
    if (globalThis.__intro && !globalThis.__intro.over) { if (v !== 0 && !again) this._pastIntro(); return; }
    const scope = this._scope(), pick = scope === this.d.pick; if (!scope) return;
    if (what === 'share') { if (pick && this.state.mode === 'police') this._share(); return; }
    if (pick && what === 'move') { if (!again) this._pick(n, v); return; } // held, it changes one car, like a key
    const seen = this.keysOn, home = this._home(), at = this._in(document.activeElement) ? document.activeElement : home; this._keysOn(true);
    if (what === 'move') { if (scope === this.d.sheet || !this._turn(v, again)) this._move(at, v); } else if (what === 'choose') { if (seen || at === home) at.click(); } // never press something that wasn't showing
    else if (what === 'back') { const to = scope === this.d.sheet ? 'close' : { pause: 'resume', results: 'home' }[this.screen]; if (to) this._act(to); else this._back(); }
  },
  /** the settings list, and every key drawn on the screen: the controller's buttons for whoever uses one */
  _hints() {
    const on = this.onPad, P = this.pads, any = on[0] || on[1], seat = n => P.slots[P.seats[n].slot]?.kind, kind = n => (this.two ? seat(n) : P.kind(0) || seat(n)) || 'other'; this.el.classList.toggle('pad-on', any);
    for (const e of this.el.querySelectorAll('.controls [data-row]')) swap(e, any && padCell(e.dataset.row, kind(on[0] ? 0 : 1)) || null);
    for (const n of [0, 1]) {
      const pad = this.two ? on[n] : any && !!seat(n), pic = i => (pad ? padIcon(i, kind(n)) : null);
      for (const e of this.el.querySelectorAll(`.kp[data-n="${n}"]`)) swap(e, pad ? `<i>${pic(PAIR[e.dataset.i])}</i>` : null);
      for (const e of this.el.querySelectorAll('.w' + n)) { e.classList.toggle('pad', pad); e.querySelectorAll('kbd').forEach((k, i) => swap(k, pic(CLUSTER[i]))); }
      const K = this.$('.pk.n' + n); K.classList.toggle('pad', pad); for (const e of K.querySelectorAll('.arrow kbd')) swap(e, pic('stick')); K.querySelectorAll('.pcap kbd').forEach((k, i) => swap(k, i ? pic('') : pic('updown')));
    }
    swap(this.$('.back kbd'), any ? padIcon('b', kind(on[0] ? 0 : 1)) : null); swap(this.$('.share kbd'), any ? padIcon('x', kind(on[0] ? 0 : 1)) : null);
  },
};
