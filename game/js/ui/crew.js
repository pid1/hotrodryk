// The interface of the games where two people share one car (rules: ../crew/rules.js), and of Fire. Mixed into UI, so `this` is the UI.
//   ui.crew = two people, one car    ui.together = how they like to play Police (remembered)    ui.setDriver(n) = who has the wheel    ui.helper = the other one, or -1
import { icon, pairIcon } from './art.js';
export const TRUCK = 'firetruck';
/** the helper's big button: a drop of water, or the cup. On their side in place of the boost bottle, and on a touch screen in Fire when somebody plays alone */
export const toolButton = `<div class="tool" role="button" aria-label="Water or suction cup"><span class="t-in"></span><span class="t-swap">${icon.swap}</span></div>`;
/** picker, Police only: two cars, or one car with two jobs. The Tab key flips it, and it says so */
export const shareSwitch = `<button type="button" class="pair share" data-act="share" role="switch" aria-label="One car, two jobs: one drives, one catches"><span class="half p1">${pairIcon.two}</span><span class="half p2">${pairIcon.cup}</span><kbd>Tab</kbd></button>`;
const put = (e, html) => { if (e.was !== html) e.innerHTML = e.was = html; };
export const crewUI = {
  get fire() { return this.state.mode === 'fire'; },
  /** would two people share one car in the chosen game? */
  get shared() { return this.fire || (this.state.mode === 'police' && this.together); },
  get crew() { return this.two && this.shared; },
  get helper() { return this.crew ? 1 - this.driver : -1; },
  /** another game. Fire is played in the fire truck; the car from before comes back afterwards */
  _mode(k) { const s = this.state; if (k === s.mode) return; if (k === 'fire') { this.before = s.carId; s.carId = TRUCK; this._usePaint(); } else if (s.mode === 'fire') { s.carId = this.before ?? this.cars[0].id; this._usePaint(); } s.mode = k; },
  /** who does what, for everything on the screen that shows it */
  _roles() {
    const c = this.crew, d = this.d, job = this.fire ? 'drop' : 'cup', S = this.$('.share'); this.moved = true; d.hud.classList.toggle('two', this.two); d.hud.classList.toggle('crew', c); d.hud.classList.toggle('solo', !this.two); d.pick.classList.toggle('crew', c); d.pick.dataset.mode = this.state.mode; this.el.classList.toggle('duo', this.two && !c); d.sides[1].el.hidden = !this.two; S.hidden = this.state.mode !== 'police'; S.setAttribute('aria-checked', !!this.together);
    for (const e of this.el.querySelectorAll('.pair:not(.share) .p2')) put(e, pairIcon[this.shared ? 'crew' : 'two']);
    for (const n of [0, 1]) { const h = n === this.helper; d.sides[n].el.classList.toggle('gun', h); put(d.sides[n].tool.firstElementChild, icon[job]); for (const e of this.el.querySelectorAll('.w' + n)) { put(e.querySelector('.wf'), icon[h ? job : 'bottle']); put(e.querySelector('.ws'), icon[h ? 'swap' : 'siren']); put(e.querySelector('.wr'), c ? icon[h ? 'aim' : 'steer'] : ''); e.classList.toggle('helps', h); } }
  },
  setDriver(n) { const was = this.driver; this.driver = n; this._roles(); if (was === n) return; for (const q of this.d.sides) q.boost.classList.remove('down'); this.fresh(); this.dirs = [0, 0]; this._steer(); if (this.crew) this.cue(3); }, // keys that are held now belong to the new job
  _share() { this.together = !this.together; this._snd('select'); this._garage(); },
  /** a hand on the hose, for somebody alone at a touch screen: hold it to spray, slide sideways to aim */
  _hose(e) { this.touches.set(e.pointerId, 'hose'); this.hoseX = e.clientX; this.d.sides[0].tool.classList.add('down'); this._fire('hose', 0); },
  _hoseMove(e) { const x = (e.clientX - this.hoseX) / 46; this._fire('hose', Math.abs(x) < .15 ? 0 : Math.max(-1, Math.min(1, x))); },
  _hoseOff() { this.d.sides[0].tool.classList.remove('down'); this._fire('hose', null); },
};
