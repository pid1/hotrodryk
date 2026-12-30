// WURST CASE SCENARIO: a very silly picture-postcard Germany on a summer day. Research and sources: docs/germany_research.md. Pieces live in ./germany/*.
import { build } from './germany/build.js'; import { route } from './germany/route.js';
export default {
  id: 'germany', name: 'Wurst Case Scenario', tagline: 'Pretzels, polka and a very, very long dachshund!', swatch: ['#3f9be8', '#5cb83f', '#ffd23a'],
  laps: 2, music: 'germany', dust: [.46, .52, .28],
  track: { points: route(), width: 17, bank: 1 },
  ramps: [{ at: .1278, d: 0, width: 17, len: 16, height: 3.6 }, { at: .5027, d: 0, width: 17, len: 16, height: 3.6 }, { at: .675, d: 0, width: 7, len: 16, height: 3 }],
  pads: [{ at: .103, d: 0 }, { at: .235, d: -3 }, { at: .36, d: 3 }, { at: .485, d: 0 }, { at: .656, d: 3 }, { at: .84, d: -3 }],
  road: { asphalt: 0x5c5e62, lanes: 3, curb: ['#d8281e', '#f4f1e8'] },
  rampStyle: { glow: 0xffc83a, body: 0x8a5a34 }, padStyle: { color: 0xffb020 },
  build
};
