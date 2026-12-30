// SNOWY PEAK: once around a mountain at dusk. Village, snowy forest, ski slope, switchbacks, ridge, avalanche, ice cave, frozen lake, ski jump.
// Research and sources: docs/snow_research.md. The parts are in levels/snow/.
import { PTS } from './snow/route.js'; import { build } from './snow/build.js';
export default {
  id: 'snow', name: 'Snowy Peak', tagline: 'Race the avalanche under the northern lights', swatch: ['#1c2a6e', '#8fb8f2', '#ff8fa0'], laps: 2, music: 'snow', tires: 'snow', night: true, dust: [.80, .86, 1],
  track: { points: PTS, width: 17, bank: 1 },
  ramps: [{ at: .302, d: 0 }, { at: .557, d: 0 }, { at: .703, d: 0 }, { at: .9165, d: 0, width: 9, len: 24, height: 5 }],
  pads: [{ at: .032, d: 0 }, { at: .125, d: 3 }, { at: .228, d: -3 }, { at: .44, d: 0 }, { at: .635, d: 0 }, { at: .856, d: 0 }],
  road: { asphalt: 0x5a5f6c, line: 0xf0f2f6, edge: 0xffb02e }, rampStyle: { glow: 0xff5a2a, body: 0x23304e }, padStyle: { color: 0xffa31a },
  build
};
