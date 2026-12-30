// The boost bottle while a boost burns: blue from the top down, and never anything else above it (see AGENTS.md, "One boost at a time").
import test from 'node:test'; import assert from 'node:assert'; import { Bottle } from '../../game/js/ui/bottle.js';
const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647, T = 2.7;
function play(seed, jumps) { // jumps: bottles also change without warning, as after a restart or in a test
  const r = rnd(seed), m = new Bottle(); let Q = 0, left = 0, bad = 0, pend = 0; m.feed(0, false, 0);
  for (let k = 0; k < 6000; k++) {
    const e = r(); if (e < .012) { const n = r() < .25 ? 3 : 1, was = Q; Q = Math.min(9, Q + n); m.gain(n, 100, 100); } else if (jumps && e < .014) Q = Math.floor(r() * 10);
    if (left > 0) left = Math.max(0, left - 1 / 60 / T); else if (Q >= 3 && r() < .02) { Q -= 3; left = 1; }
    m.feed(Q, left > 0, left); m.step(1 / 60, false);
    const b = [0, 1, 2].map(i => m.blue(i)), low = b.findIndex(x => x > 0); if (low >= 0) for (let i = low + 1; i < 3; i++) if (!b[i] && (m.lv[i] > .02 || m.rd[i] > 0)) bad++;
  }
  return bad;
}
test('nothing but blue above a burning boost', () => { let bad = 0; for (let s = 1; s < 60; s++) bad += play(s, false); assert.equal(bad, 0); });
test('the same when the count jumps', () => { let bad = 0; for (let s = 1; s < 60; s++) bad += play(s, true); assert.equal(bad, 0); });
