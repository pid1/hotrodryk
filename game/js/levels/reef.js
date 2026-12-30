// UNDERSEA CITY: off the end of a sunny pier, down through the surface, and round a reef, a kelp forest, a pirate ship, a glowing trench and a city of shells.
// Research and sources: docs/reef_research.md. No real lights or shadow maps: sun ripples, depth and lamps are all in reef/core.js.
import { route } from './reef/route.js'; import { build } from './reef/build.js';
export default {
  id: 'reef', name: 'Undersea City', tagline: 'Splash into the city under the sea', swatch: ['#0b6a8c', '#2fe0d0', '#ff8a5c'], laps: 2, music: 'reef', tires: 'spray', night: true, dust: [.86, .80, .62],
  track: { points: route(), width: 17, bank: 0 },
  ramps: [{ at: .1795, d: 0 }, { at: .474, d: 0 }, { at: .713, d: 0 }, { at: .925, d: 0 }], pads: [{ at: .082, d: 0 }, { at: .14, d: 3 }, { at: .33, d: -3 }, { at: .6, d: 0 }, { at: .795, d: 3 }, { at: .885, d: -3 }],
  road: { asphalt: 0x9c8f7a, line: 0xffa53a, edge: 0xfff0d0 }, rampStyle: { glow: 0xff8a2a, body: 0x7a3a22 }, padStyle: { color: 0xffa31a },
  async build(ctx) { const B = await build(ctx); return B.info; }
};
