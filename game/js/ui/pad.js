// Game controllers. Turns whatever the browser says about each pad into plain actions for a player: steer, spin, boost, siren, pause; move, choose, back.
// It knows nothing about the race or the menus: padplay.js calls poll() once a frame and listens. How it behaves, and what each browser does: docs/controllers.md.
// Checked with pretend pads by tools/pad.mjs; look at a real one on js/ui/dev/pad.html.
import { EASY } from './taps.js';

/* ---------------- what each button does: change it here ---------------- */
/** at = place in the browsers' "standard" layout, which goes by position: a is the bottom button of the four, whatever is printed on it */
export const BUTTONS = {
  a:     { at: 0,  race: 'boost',     menu: 'choose' },
  b:     { at: 1,                     menu: 'back' },
  x:     { at: 2,  race: 'siren',     menu: 'share' },
  lb:    { at: 4,  race: 'spinLeft' },
  rb:    { at: 5,  race: 'spinRight' },
  rt:    { at: 7,  race: 'boost' },
  menu:  { at: 9,  race: 'pause',     menu: 'back' },
  up:    { at: 12, way: 'u' },
  down:  { at: 13, way: 'd' },
  left:  { at: 14, way: 'l' },
  right: { at: 15, way: 'r' },
};
/** Stick: nothing below DEAD (worn sticks don't rest at zero), full lock from FULL (small thumbs don't reach the rim), gentle in between. SOFT 0 = a straight line, 1 = very soft near the middle */
export const DEAD = .2, FULL = .88, SOFT = .6;
/** Flicks, in ms. A flick starts near the middle (IN), is out past OUT within RISE (plus a frame, because we only look once a frame), and comes back. Two of them to
 *  the same side make a spin. While the car drives itself the last three come from EASY in taps.js */
export const FLICK = { IN: .35, OUT: .75, RISE: 45, hold: 180, gap: 220, span: 400 };
/** Menus: pushed past ON moves the highlight, back under OFF lets go. Held: waits FIRST ms, then one step every NEXT ms */
export const MENU = { ON: .6, OFF: .4, FIRST: 420, NEXT: 180 };
/** Triggers slide: pressed from ON, let go under OFF, so a resting finger does nothing */
export const TRIGGER = { ON: .3, OFF: .15 };
/** Small and short. duration in ms, magnitudes 0-1. Nothing here may last longer than 200 ms */
export const RUMBLE = {
  boost: { startDelay: 0, duration: 160, strongMagnitude: .25, weakMagnitude: .45 },
  bump:  { startDelay: 0, duration: 90,  strongMagnitude: .35, weakMagnitude: .2 },
  land:  { startDelay: 0, duration: 120, strongMagnitude: .45, weakMagnitude: .15 },
};
const GAP = 250;      // ms of stillness after a shake, so a row of bumps never becomes a long buzz
const GRACE = 250;    // ms a pad may drop out before anybody is told
const DOZE = 60000;   // ms to keep looking for a lost pad every frame; after that the browser's own "connected" event wakes us
const MAX = 8, NB = 17, TRIG = 1 << 6 | 1 << 7;

/* ---------------- pads the browser doesn't know ---------------- */
/** Which maker's layout. 'other' gets pictures without letters */
export function kindOf(id = '') {
  if (/xbox|xinput|(^|vendor: ?)0?45e\b/i.test(id)) return 'xbox'; if (/dualshock|dualsense|playstation|(^|vendor: ?)0?54c\b/i.test(id)) return 'sony';
  return /nintendo|switch|joy-con|(^|vendor: ?)0?57e\b/i.test(id) ? 'nintendo' : 'other';
}
// For each standard place, the raw button that sits there; -1 = none. The D-pad arrives as an axis (see _read), or as buttons 12-15.
const SAME = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16], RAW = {
  xboxBluetooth: [0, 1, 3, 4, 6, 7, -1, -1, 10, 11, 13, 14, -1, -1, -1, -1, 12], xboxOld: [0, 1, 2, 3, 4, 5, -1, -1, 6, 7, 8, 9, -1, -1, -1, -1, 10],
  sony: [1, 2, 0, 3, 4, 5, 6, 7, 8, 9, 10, 11, -1, -1, -1, -1, 12], plain: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, -1, -1, -1, -1, -1] };
function layout(g, kind) {
  if (g.mapping === 'standard') return SAME; const n = g.buttons.length; if (kind === 'xbox') return n > 11 ? RAW.xboxBluetooth : RAW.xboxOld; if (kind === 'sony') return RAW.sony; return n >= 16 && kind !== 'nintendo' ? SAME : RAW.plain;
}

/* ---------------- numbers ---------------- */
/** how far the stick is pushed (-1..1) -> how hard the car steers (-1..1) */
export function steering(x) { const a = Math.abs(x); if (!(a > DEAD)) return 0; const k = Math.min(1, (a - DEAD) / (FULL - DEAD)), v = Math.round(64 * (k * (1 - SOFT) + k * k * SOFT)) / 64; return x < 0 ? -v : v; }
const race = new Array(NB).fill(''), menu = new Array(NB).fill(''); let UP = 0, DOWN = 0, LEFT = 0, RIGHT = 0;
for (const b of Object.values(BUTTONS)) { race[b.at] = b.race ?? ''; menu[b.at] = b.menu ?? ''; const m = 1 << b.at; if (b.way === 'u') UP |= m; if (b.way === 'd') DOWN |= m; if (b.way === 'l') LEFT |= m; if (b.way === 'r') RIGHT |= m; }
const nothing = () => { };

/** one place in the browser's list of pads. Made once, reused for good. Buttons are bits: bit n = standard button n */
class Slot {
  constructor(index) { this.index = index; this.live = this.joined = false; this.seat = -1; this.id = this.kind = ''; this.standard = true; this.map = SAME; this.pad = null; this.lostAt = -1; this.busy = 0; this.sent = 0; this.clear(); }
  clear() { this.now = this.was = 0; this.x = this.y = 0; this.centred = false; this.hat = -1; this.way = ''; this.wait = true; this.next = 0; this.flickReset(); this.side = 0; this.midAt = -1e9; }
  flickReset() { this.fdir = 0; this.fdown = this.fup = -1e9; }
}

/**
 * const pads = new Pads({ act(player, what, value), join(player, slot), leave(player, slot), easy(player) })
 *   act   'steer' -1..1 | 'spin' -1|1 | 'boost' | 'siren' | 'pause'      in a race
 *         'move' 'l'|'r'|'u'|'d' (then true if held) | 'choose' | 'back' | 'share' (one car or two)   in menus
 *   join  somebody pressed a button on a new pad. That press only says hello; it does nothing else      leave  a pad has gone
 *   easy  true while this player's car drives itself: slow double flicks count too
 * player is 0 or 1. With players = 1 every pad drives player 0.
 */
export class Pads {
  constructor({ act = nothing, join = nothing, leave = nothing, easy = () => true, get } = {}) {
    Object.assign(this, { act, join, leave, easy }); this.supported = !!(get ?? globalThis.navigator?.getGamepads); this.get = get ?? (() => navigator.getGamepads());
    /** did a Permissions-Policy header or an embedding page switch pads off? */
    this.blocked = false; /** the one on/off flag for shaking */ this.rumbling = true;
    this.slots = Array.from({ length: MAX }, (_, i) => new Slot(i)); this.seats = [{ slot: -1, id: '', index: -1 }, { slot: -1, id: '', index: -1 }]; this.last = [-1, -1];
    this._players = 1; this._mode = 'menu'; this._keys = -1; this.awake = false; this.lostAt = this.at = this.frame = 0; this._wake = () => { this.awake = this.supported && !this.blocked; this.lostAt = 0; };
    if (this.supported) { globalThis.addEventListener?.('gamepadconnected', this._wake); this._wake(); } // one look now, in case a pad was here before us; then it sleeps
  }
  dispose() { globalThis.removeEventListener?.('gamepadconnected', this._wake); this.release(); this.awake = this.supported = false; }

  /** 'race', 'menu' or 'off' (loading). A direction held across the change must be let go before it moves a highlight; a held button does nothing until pressed again */
  get mode() { return this._mode; }
  set mode(m) { if (m === this._mode) return; this.release(); this._mode = m; }
  get players() { return this._players; }
  set players(n) { if (n === this._players) return; this.release(); this._players = n; this.last[0] = this.last[1] = -1; for (const p of this.slots) if (p.live && p.joined && this._who(p) >= 0) this.last[this._who(p)] = p.index; }
  /** two players: keep this seat (0 or 1) for the keyboard, so pads take the other. -1 = pads may have both. A pad already sitting there moves over if it can */
  get keyboard() { return this._keys; }
  set keyboard(s) { if (s === this._keys) return; this.release(); this._keys = s; const a = this.seats[s], b = this.seats[1 - s]; if (a && a.slot >= 0 && b.slot < 0) { const p = this.slots[a.slot]; a.slot = -1; a.id = ''; this._sit(p, 1 - s); if (this._players === 2) { this.last[s] = -1; this.last[1 - s] = p.index; } } }
  /** is a pad connected and playing for this player? */
  has(player) { for (const p of this.slots) if (p.live && p.joined && this._who(p) === player) return true; return false; }
  /** is the button for this race action down right now? */
  held(player, what) { for (const p of this.slots) if (p.live && p.joined && this._who(p) === player) for (let i = 0; i < NB; i++) if (p.now & 1 << i && race[i] === what) return true; return false; }
  /** whose letters to draw in the controls list: 'xbox', 'sony', 'nintendo', 'other', or '' without a pad */
  kind(player = 0) { return this.slots[this.last[player]]?.kind ?? ''; }
  /** this player has just used the keyboard or the screen, so losing the pad needn't pause */
  elsewhere(player) { this.last[player] = -1; }
  /** wheels straight, forget half-finished flicks */
  release() { for (const p of this.slots) { p.flickReset(); p.wait = true; p.way = ''; if (p.sent) { p.sent = 0; const w = this._who(p); if (w >= 0) this.act(w, 'steer', 0); } } }

  /** once a frame. now = the frame's time in ms */
  poll(now) {
    if (!this.awake) return; this.frame = Math.min(100, now - this.at); this.at = now; let list; try { list = this.get(); } catch { this.blocked = true; list = null; }
    let live = 0, waiting = false;
    for (let i = 0; i < MAX; i++) {
      const p = this.slots[i], g = list && i < list.length ? list[i] : null;
      if (g && g.connected !== false && g.mapping !== 'xr-standard') { live++; if (p.live && p.id !== g.id) { this._lost(p, now); this._gone(p); } if (p.live) { this._read(p, g); this._think(p, now); } else this._came(p, g, now); }
      else { if (p.live) this._lost(p, now); if (p.lostAt >= 0) { if (now - p.lostAt >= GRACE) this._gone(p); else waiting = true; } }
    }
    if (live) this.lostAt = 0; else if (this.blocked) this.awake = waiting; else if (!waiting) { this.lostAt ||= now; if (!(this.seats[0].id || this.seats[1].id) || now - this.lostAt > DOZE) this.awake = false; }
  }
  _who(p) { return this._players === 1 ? 0 : p.seat; }

  /* ---- coming and going ---- */
  _came(p, g, now) {
    const back = p.lostAt >= 0 && p.id === g.id; if (p.lostAt >= 0 && !back) this._gone(p); p.lostAt = -1; p.live = true; p.clear();
    if (p.id !== g.id || !p.kind) { p.id = g.id; p.kind = kindOf(g.id); } p.standard = g.mapping === 'standard'; p.map = layout(g, p.kind); this._read(p, g); p.was = p.now;
    if (back && p.joined) return; const s = this._seatOf(p); if (s >= 0) { this._sit(p, s); this._hello(p); } else if (p.now) this._join(p); // browsers often hide a pad until a button is down, so that first press may already be over the line
  }
  /** the seat this pad had before it went away: same make in the same place in the list, else the same make */
  _seatOf(p) { let s = -1; for (let i = 1; i >= 0; i--) { const t = this.seats[i]; if (t.slot < 0 && i !== this._keys && t.id === p.id && t.id && (s < 0 || t.index === p.index || this.seats[s].index !== p.index)) s = i; } return s; }
  /** first come, first seated: an unused seat, else one whose pad has gone */
  _join(p) {
    let s = -1; for (let i = 1; i >= 0; i--) if (this.seats[i].slot < 0 && i !== this._keys && (s < 0 || !this.seats[i].id || this.seats[s].id)) s = i;
    if (s >= 0) this._sit(p, s); if (this._who(p) >= 0) this._hello(p);
  }
  _sit(p, s) { const t = this.seats[s]; t.slot = p.index; t.id = p.id; t.index = p.index; p.seat = s; }
  _hello(p) { p.joined = true; p.wait = true; const w = this._who(p); if (w < 0) return; this.last[w] = p.index; this.join(w, p); }
  /** out of sight: straighten the wheels at once, and give it a moment before saying so */
  _lost(p, now) { p.live = false; p.lostAt = now; p.pad = null; if (p.sent) { p.sent = 0; const w = this._who(p); if (w >= 0) this.act(w, 'steer', 0); } }
  _gone(p) {
    const w = p.joined ? this._who(p) : -1, mine = w >= 0 && this.last[w] === p.index; if (p.seat >= 0) this.seats[p.seat].slot = -1; p.seat = -1; p.joined = false; p.lostAt = -1; p.id = ''; if (w < 0) return;
    if (mine) this.last[w] = -1; this.leave(w, p); if (mine && this._mode === 'race') this.act(w, 'pause', 0);
  }

  /* ---- one pad, one frame ---- */
  _read(p, g) {
    p.pad = g; const B = g.buttons, A = g.axes, m = p.map; let now = 0;
    for (let i = 0; i < NB; i++) { const b = m[i] < 0 ? undefined : B[m[i]]; if (b === undefined) continue; const bit = 1 << i, v = b.value; if (TRIG & bit && v > 0 ? v >= (p.now & bit ? TRIGGER.OFF : TRIGGER.ON) : b.pressed) now |= bit; }
    let x = +A[0] || 0, y = +A[1] || 0;
    if (!p.standard) { // a D-pad on one axis: -1 up, then clockwise to 1; past 1 when nothing is pressed, which is how we recognise it
      if (p.hat < 0) for (let i = 2; i < A.length; i++) if (A[i] > 1.05) p.hat = i;
      const h = p.hat < 0 ? 9 : A[p.hat]; if (h >= -1.01 && h <= 1.01) { const k = Math.round((h + 1) * 3.5); if (k === 7 || k <= 1) now |= UP; if (k >= 1 && k <= 3) now |= RIGHT; if (k >= 3 && k <= 5) now |= DOWN; if (k >= 5) now |= LEFT; }
    }
    if (!p.centred) { if (Math.abs(x) < FLICK.IN && Math.abs(y) < FLICK.IN) p.centred = true; else x = y = 0; } // a stick counts once it has been seen at rest: some report nonsense until they are touched
    p.x = x; p.y = y; p.now = now;
  }
  _think(p, now) {
    const fresh = p.now & ~p.was, mode = this._mode; p.was = p.now; if (!p.joined || (p.seat < 0 && this._players === 2)) { if (fresh) this._join(p); return; }
    const w = this._who(p); if (w < 0) return; const turn = this._turn(p); if (fresh || Math.abs(p.x) > DEAD || (mode === 'menu' && Math.abs(p.y) > DEAD)) this.last[w] = p.index;
    if (fresh && mode !== 'off') { const T = mode === 'race' ? race : menu; for (let i = 0; i < NB; i++) if (fresh & 1 << i && T[i]) { const a = T[i]; if (a === 'spinLeft') this.act(w, 'spin', -1); else if (a === 'spinRight') this.act(w, 'spin', 1); else this.act(w, a, 1); if (this._mode !== mode) return; } }
    if (mode === 'race') { this._flick(p, turn, w, now); const s = turn === p.x ? steering(turn) : turn; if (s !== p.sent && this._mode === mode) { p.sent = s; this.act(w, 'steer', s); } }
    else if (mode === 'menu') this._menu(p, w, now);
  }
  /** left and right: the D-pad if it is pressed, else the stick */
  _turn(p) { const d = (p.now & RIGHT ? 1 : 0) - (p.now & LEFT ? 1 : 0); return d || (p.now & (LEFT | RIGHT) ? 0 : p.x); }
  _flick(p, x, w, now) {
    const a = Math.abs(x), dir = x < 0 ? -1 : 1; if (a < FLICK.IN) { if (p.side) { p.side = 0; p.fup = now; } p.midAt = now; return; } if (a < FLICK.OUT || p.side === dir) return;
    p.side = dir; if (now - p.midAt > FLICK.RISE + this.frame) { p.flickReset(); return; } // eased over, not flicked
    const E = this.easy(w), hold = E ? EASY.hold : FLICK.hold, gap = E ? EASY.gap : FLICK.gap, span = E ? EASY.span : FLICK.span, two = dir === p.fdir && p.fup >= p.fdown && p.fup - p.fdown <= hold && now - p.fup <= gap && now - p.fdown <= span;
    p.fdir = two ? 0 : dir; p.fdown = now; p.fup = -1e9; if (two) this.act(w, 'spin', dir);
  }
  _way(p) {
    const n = p.now; if (n & UP) return 'u'; if (n & DOWN) return 'd'; if (n & LEFT) return 'l'; if (n & RIGHT) return 'r';
    const ax = Math.abs(p.x), ay = Math.abs(p.y), h = p.x < 0 ? 'l' : 'r', v = p.y < 0 ? 'u' : 'd'; if (p.way === h && ax > MENU.OFF && ay < ax * 1.4) return h; if (p.way === v && ay > MENU.OFF && ax < ay * 1.4) return v; // a wobble on the diagonal doesn't zigzag
    return Math.max(ax, ay) < MENU.ON ? '' : ax > ay ? h : v;
  }
  _menu(p, w, now) {
    const d = this._way(p); if (!d) { p.way = ''; p.wait = false; return; } if (p.wait) return;
    const again = d === p.way; if (!again) { p.way = d; p.next = now + MENU.FIRST; } else if (now < p.next) return; else p.next = now + MENU.NEXT; this.act(w, 'move', d, again);
  }

  /** a short, gentle shake of the pad this player used last: 'boost', 'bump' or 'land'. False when it is off, too soon after the last one, or the browser or pad can't */
  rumble(player, what, now = performance.now()) {
    const p = this.slots[this.last[player]], e = RUMBLE[what], a = p?.pad?.vibrationActuator; if (!this.rumbling || !e || !a?.playEffect || now < p.busy || (a.effects && !a.effects.includes('dual-rumble'))) return false;
    p.busy = now + e.duration + GAP; try { a.playEffect('dual-rumble', e)?.catch?.(nothing); } catch { return false; } return true;
  }
}

/* ---------------- pictures for the controls list ---------------- */
// Same style as art.js: fat dark outline, flat bright shapes. Buttons are shown by where they sit; the letter is a bonus on pads that have it. No maker's marks.
const INK = '#10131f', CREAM = '#fff6e0', SUN = '#ffd60a', svg = b => `<svg viewBox="0 0 100 100" aria-hidden="true"><g stroke="${INK}" stroke-width="7" stroke-linejoin="round" paint-order="stroke">${b}</g></svg>`;
const LETTER = { A: 'M-11 14L0 -14L11 14M-7 5H7', B: 'M-8 14V-14H2A7 7 0 0 1 2 0H-8M2 0A7 7 0 0 1 2 14H-8', X: 'M-10 -14L10 14M10 -14L-10 14', Y: 'M-10 -14L0 1L10 -14M0 1V14' };
const PRINT = { xbox: { a: 'A', b: 'B', x: 'X' }, nintendo: { a: 'B', b: 'A', x: 'Y' } }, SPOT = { a: [50, 77], b: [77, 50], x: [23, 50], y: [50, 23] };
const face = (on, kind) => svg(Object.keys(SPOT).filter(k => k !== on).map(k => `<circle cx="${SPOT[k][0]}" cy="${SPOT[k][1]}" r="11" fill="#7d88a6"/>`).join('') + `<circle cx="${SPOT[on][0]}" cy="${SPOT[on][1]}" r="20" fill="${SUN}"/>`
  + (PRINT[kind]?.[on] ? `<path d="${LETTER[PRINT[kind][on]]}" transform="translate(${SPOT[on]}) scale(.8)" fill="none" stroke-width="6.500" stroke-linecap="round"/>` : ''));
const cap = (x, fill = CREAM) => `<circle cx="50" cy="60" r="34" fill="#4a5674"/><circle cx="${x}" cy="54" r="22" fill="${fill}"/>`, tri = (d, f = SUN) => `<path d="${d}" fill="${f}"/>`, HL = 'M4 54L20 40V68Z', HR = 'M96 54L80 40V68Z';
const half = (on, low) => `<path d="M14 30C14 12 20 5 29 5C38 5 42 13 42 30Z" fill="${on && low ? SUN : '#7d88a6'}"/><path d="M6 52C8 38 16 32 28 32H46V52Z" fill="${on && !low ? SUN : '#7d88a6'}"/>`, shoulder = (right, low) => svg(`<path d="M12 48H88C96 58 98 76 96 94H4C2 76 4 58 12 48Z" fill="#4a5674"/>${half(!right, low)}<g transform="translate(100) scale(-1 1)">${half(right, low)}</g>`); // the pad seen from the front edge: both sides drawn, one lit
/** 'stick', 'flick', 'dpad', 'a' (bottom), 'b' (right), 'x' (left), 'lb', 'rb', 'rt', 'menu' -> SVG text. kind from Pads.kind() */
export function padIcon(name, kind = 'other') {
  switch (name) {
    case 'stick': return svg(`<circle cx="50" cy="54" r="26" fill="#4a5674"/><circle cx="50" cy="50" r="17" fill="${CREAM}"/>` + tri(HL) + tri(HR));
    case 'flick': return svg(cap(64, SUN) + `<path d="M12 8L30 20L12 32ZM38 8L56 20L38 32Z" fill="${CREAM}"/>`);
    case 'dpad': return svg(`<path d="M36 8H64V36H92V64H64V92H36V64H8V36H36Z" fill="${CREAM}"/><path d="M14 50L28 41V59ZM86 50L72 41V59Z" fill="${INK}" stroke="none"/>`);
    case 'updown': return svg(`<path d="M36 8H64V36H92V64H64V92H36V64H8V36H36Z" fill="${CREAM}"/><path d="M50 14L41 28H59ZM50 86L41 72H59Z" fill="${INK}" stroke="none"/>`);
    case 'lb': return shoulder(false, false); case 'rb': return shoulder(true, false); case 'rt': return shoulder(true, true);
    case 'menu': return svg(`<circle cx="50" cy="50" r="38" fill="${CREAM}"/><path d="${kind === 'nintendo' ? 'M50 32V68M32 50H68' : 'M33 37H67M33 50H67M33 63H67'}" fill="none" stroke-width="8" stroke-linecap="round"/>`);
    default: return SPOT[name] ? face(name, kind) : '';
  }
}
/** the rows of the controls list in ui.js, by their picture there: which pad pictures, and the words for a screen reader */
export const PAD_CONTROLS = {
  steer: [['stick', 'dpad'], 'The left stick or the D-pad'], whirl: [['flick', 'lb', 'rb'], 'Flick the stick twice, quickly, or a shoulder button'], bottle: [['a', 'rt'], 'The bottom button or the right trigger'], siren: [['x'], 'The left one of the four buttons'],
  pause: [['menu'], 'The menu button'], move: [['stick', 'dpad'], 'The left stick or the D-pad'], tick: [['a'], 'The bottom button'], back: [['b'], 'The right one of the four buttons'],
};
/** ready to put in a row: <i>pictures</i> and hidden words */
export const padCell = (row, kind) => { const c = PAD_CONTROLS[row]; return c ? c[0].map(n => `<i>${padIcon(n, kind)}</i>`).join('') + `<span class="vh">${c[1]}</span>` : ''; };
