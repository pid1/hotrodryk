// every track has its fires: a new track needs node tools/fires.mjs <url> <track>
import test from 'node:test'; import assert from 'node:assert'; import { LEVEL_IDS } from '../levels.mjs'; import { PLACES } from '../../game/js/crew/places.js';
test('every track has places for twelve fires, in order and apart', () => { for (const id of LEVEL_IDS) { const L = PLACES[id]; assert.ok(L?.length === 12, id); L.forEach((a, i) => { assert.ok(a.length === 5 && Math.abs(a[1]) > 8, id + ' ' + i); if (i) assert.ok(a[0] - L[i - 1][0] >= 80, id + ' ' + i); }); } });
