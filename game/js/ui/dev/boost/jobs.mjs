// what the baker draws. Units: 1 = half the width of the boost button. v = [middle x, middle y, half width, half height]
const FAN = [-.80, 0, .80], mouth = (a, turn) => { const t = -a - turn, r = .45 + 1.04 * Math.cos(.42) + .06; return [Math.sin(t) * r * -1, Math.cos(t) * r, .45]; };
export const TILT = .16, TURN = { wide: .42, up: 0 };
const bar = [0, 0, 1.52, .56], btn = [0, 0, 1.08, 1.08], pip = [0, .2, 2.0, 1.75], bot = [0, .1, 1.22, 1.72], drg = [.05, .12, 1.36, 1.36], LB = [-.8, 0, .8].map(x => [x + .02, .42, .35]);
const pipes = turn => { const lp = [.80, 0, -.80].map(a => { const t = a + turn; return [-Math.sin(t) * 1.62, Math.cos(t) * 1.62, .55]; }); return { k: 'pipes', v: pip, w: 760, a2: turn, lp }; };
const BL = [-.62, -.06, .50].map(y => [-Math.sin(.16) * y, y, .95]), DL = [2.12, 1.50, .90].map(a => [.06 + Math.cos(a) * .98, .19 + Math.sin(a) * .98, .45]), DJ = [-.95, -.1, .75];
export const JOBS = {
  barBack: { k: 'barBack', v: bar, w: 660 }, barFront: { k: 'barFront', v: bar, w: 660, pass: 1 }, barLight: { k: 'barFront', v: bar, w: 330, pass: 3, lp: LB },
  ringA: { k: 'btnA', v: btn, w: 480, a1: 1 }, domeA: { k: 'btnA', v: btn, w: 480, a1: 2, logo: 'A' }, ringC: { k: 'btnC', v: btn, w: 480, a1: 1 }, domeC: { k: 'btnC', v: btn, w: 480, a1: 2, logo: 'C' },
  pipesWide: pipes(TURN.wide), pipesWideL: { ...pipes(TURN.wide), pass: 3, w: 380 }, pipesUp: pipes(TURN.up), pipesUpL: { ...pipes(TURN.up), pass: 3, w: 380 },
  botBack: { k: 'bottle', v: bot, w: 500, a2: TILT, pass: 2 }, botFront: { k: 'bottle', v: bot, w: 500, a2: TILT, pass: 1, logo: 'B' }, botLight: { k: 'bottle', v: bot, w: 250, a2: TILT, pass: 3, lp: BL, logo: 'B' },
  ...Object.fromEntries([['Sleep', 0, 1], ['Awake', .42, 0], ['Roar', 1, .12]].flatMap(([n, a1, a2]) => [['drg' + n, { k: 'dragon', v: drg, w: 600, a1, a2 }], ['drg' + n + 'L', { k: 'dragon', v: drg, w: 300, a1, a2, pass: 3, lp: n === 'Roar' ? [DJ, DL[1], DL[2]] : DL }]])),
  ...Object.fromEntries('ABCD'.split('').flatMap(l => [['logo' + l, { k: 'badge', v: [0, 0, 1, 1], w: 520, logo: l }], ['pick' + l, { k: 'pickup', v: [0, 0, .82, 1.22], w: 420, logo: l }]])),
};
/** the second page, boost_bottle.html: one wide bottle, four ways to show a ready boost */
const st = [-.12, -.02, 1.52, 1.72], SL = [-.72, -.12, .48].map(y => [Math.sin(.12) * -y, y, 1.15]);
export const BOTTLE_JOBS = {
  plate: { k: 'plate', v: btn, w: 480 }, stFront: { k: 'stack', v: st, w: 700, a2: .12, pass: 1, logo: 'W' }, stLight: { k: 'stack', v: st, w: 350, a2: .12, pass: 3, lp: SL, logo: 'W' }, lamps: { k: 'lamps', v: st, w: 700, a2: .12 },
  logoW: { k: 'badge', v: [0, 0, 1, 1], w: 520, logo: 'W' }, pickW: { k: 'pickup', v: [0, 0, .82, 1.22], w: 420, logo: 'W', a1: 2 },
};
