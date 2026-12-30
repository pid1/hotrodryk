// A quick double tap of the same steering arrow means "spin". Times are in milliseconds, taken from the key or finger event itself, so a slow frame can't
// turn two taps into one. No page needed: tools/taps.mjs measures how often ordinary steering sets it off by accident.
/** HOLD: longest first tap. GAP: longest pause before the second. SPAN: both together, from first press to second press. */
export const HOLD = 160, GAP = 190, SPAN = 310;
/** For small hands: while the car drives itself, a spin nobody meant does no harm, so slow double taps count too. */
export const EASY = { hold: 280, gap: 340, span: 580 };
export class DoubleTap {
  constructor() { this.reset(); }
  reset() { this.dir = 0; this.down = this.up = -1e9; }
  /** an arrow goes down (dir -1 left, 1 right). true = that was the second of two quick taps */
  press(dir, t, easy = false) { const h = easy ? EASY.hold : HOLD, g = easy ? EASY.gap : GAP, s = easy ? EASY.span : SPAN, yes = dir === this.dir && this.up >= this.down && this.up - this.down <= h && t - this.up <= g && t - this.down <= s; this.dir = yes ? 0 : dir; this.down = t; this.up = -1e9; return yes; }
  release(dir, t) { if (dir === this.dir) this.up = t; }
}
