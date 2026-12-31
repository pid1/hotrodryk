// Everything is bigger in Texas: one lap through bluebonnets, a colossal longhorn, an oil patch, a smoker you drive through, Big Bend and a Friday night football field. The parts are in levels/texas/; sources in docs/texas_research.md.
import { route } from './texas/route.js'; import { build } from './texas/build.js'; const at = s => s / 3883.3;
export default {
  id: 'texas', name: 'Bigger in Texas', tagline: 'Drive under a giant longhorn, through a smoker and score a field goal', swatch: ['#1b2f63', '#f8f5ee', '#bf1b2c'], laps: 2, music: 'texas', dust: [.62, .45, .26],
  track: { points: route(), width: 17, bank: 1 }, ramps: [{ at: at(330), d: 3 }, { at: at(2154), width: 17, height: 3.2 }, { at: at(2960), width: 17, height: 3.2 }], pads: [{ at: at(120), d: -3 }, { at: at(860), d: 0 }, { at: at(1420), d: 3 }, { at: at(1790), d: 0 }, { at: at(2090), d: 0 }, { at: at(2880), d: 0 }, { at: at(3530), d: -3 }],
  road: { asphalt: 0xa29a92, line: 0xffc23a, edge: 0xfff6e2, lanes: 2, dust: .22, dustColor: 0xb98a5a }, rampStyle: { glow: 0xffb21f, body: 0x1b2f63 }, padStyle: { color: 0xff5a2a }, build,
};
