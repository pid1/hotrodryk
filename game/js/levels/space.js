// Star Station: a glowing road round a space station, high above a living planet. The parts are in levels/space/; sources in docs/space_research.md.
import { route } from './space/route.js'; import { build } from './space/build.js';
export default {
  id: 'space', name: 'Star Station', tagline: 'Rockets, robots and a race above the world', swatch: ['#0b1030', '#6fd3ff', '#ffb347'], laps: 2, music: 'space',
  track: { points: route(), width: 17, bank: 1 }, ramps: [{ at: .072 }, { at: .393 }, { at: .694 }], pads: [{ at: .245, d: -3 }, { at: .345, d: 0 }, { at: .5, d: 3 }, { at: .635, d: -3 }, { at: .89, d: 0 }],
  road: { asphalt: 0x20242e, line: 0xf2efe6, edge: 0x20242e }, rampStyle: { glow: 0xffa31a, body: 0x2a2e3a }, padStyle: { color: 0xffc21a }, build,
};
