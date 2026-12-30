# Handover from the visual QA of coast, neon, canyon, muertos, west and space

Everything that breaks the picture on these tracks was fixed in the tracks' own files. One change is left for `game/js/main.js`.

## A failed restart leaves the frame loop throwing

**Seen:** an exception in `frame`, called from `tick`, on the canyon track (message unknown, probably an older version).

**Tried:** canyon in all three games at low, medium, high and ultra, 14 pieces of long race each into the results screen and beyond, with random steering, spins and boosts, pause, restart, resizing, quality changes, quitting while racing and while loading, switching tracks, and losing the graphics context. Nothing threw.

**What can produce it:** Restart on the same track calls `setupRace()` directly. That first runs `clearRace()` (which empties `cars` and clears `race`) and then builds everything again, while `mode` is still `'race'`. If anything in there throws once, the error is only logged, and from then on every frame throws in `frame`, with the picture frozen. Forcing one error during a restart gave exactly that: `TypeError: Cannot read properties of undefined (reading 'dims')` in `chase`, from `frame`, from `tick`, on every frame. `startRace()` already guards against this by going back to the menu; Restart does not. This is a possible cause, not a proven one.

**File:** `game/js/main.js`, in the `new UI({ … on: { … } })` block.

Old:

```js
restart: () => { paused = false; audio.resume(); world && state.levelId === world.level.id && !world.rebuild ? setupRace() : startRace(); },
```

New:

```js
restart: () => { paused = false; audio.resume(); if (!world || state.levelId !== world.level.id || world.rebuild) return startRace(); try { setupRace(); } catch (e) { console.error(e); toMenu(); } },
```

**Why:** one failed restart then ends in the menu, with the real error in the console, instead of a frozen race. The change has not been run.
