// A Fourth of July postcard with every landmark squeezed onto one lap. The parts are in levels/america/; sources in docs/america_research.md.
import { route } from './america/route.js'; import { build } from './america/build.js';
export default {
  id: 'america', name: 'Star-Spangled Speedway', tagline: 'Presidents in sunglasses, a rocket launch and a very big pie', swatch: ['#d8283a', '#f6f3ea', '#2456c8'], laps: 2, music: 'america', dust: [.46, .42, .26],
  track: { points: route(), width: 17, bank: 1 }, ramps: [{ at: .066 }, { at: .352 }, { at: .752 }], pads: [{ at: .175, d: 3 }, { at: .245, d: -3 }, { at: .43, d: 0 }, { at: .575, d: 0 }, { at: .69, d: -3 }, { at: .885, d: 3 }],
  road: { asphalt: 0x918a82, line: 0xfff6e2, edge: 0xfff6e2 }, rampStyle: { glow: 0xff3a3a, body: 0x1f3a8a }, padStyle: { color: 0x3a8aff }, build,
};
