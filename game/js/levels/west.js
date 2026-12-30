// THUNDER GULCH: a high-plains frontier town at golden hour. Research and sources: docs/west_research.md. Pieces live in ./west/*.
import { route } from './west/route.js';
import { build } from './west/build.js';
export default {
  id: 'west', name: 'Thunder Gulch', tagline: 'Race the steam train, catch the bandits and watch the sky!', swatch: ['#2d6a8e', '#e3a83c', '#ffe2a8'],
  laps: 2, music: 'west', dust: [.80, .60, .38], dirt: true,
  track: { points: route(), width: 17, bank: 1 },
  ramps: [{ at: .052, d: 0, width: 7, len: 16, height: 2.8 }, { at: .185, d: 1.5, width: 7, len: 16, height: 3.1 }, { at: .405, d: 0, width: 7, len: 16, height: 3 }, { at: .728, d: -1, width: 7, len: 16, height: 3 }],
  pads: [{ at: .125, d: 3 }, { at: .25, d: -3 }, { at: .35, d: 0 }, { at: .53, d: 3 }, { at: .67, d: -3 }, { at: .87, d: 0 }],
  road: { asphalt: 0x8a6a48, line: 0x8a6a48, edge: 0x8a6a48, lanes: 1, dust: .5, dustColor: 0xb98a5a, rough: 1 },
  rampStyle: { glow: 0xffb347, body: 0x6a4a2e }, padStyle: { color: 0xffa31a },
  build
};
