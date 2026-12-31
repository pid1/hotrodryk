// Photos of the tracks, taken in the game by tools/cards.mjs, which also writes the list below. Retake one after changing how a track looks.
export const SHOTS = ['coast', 'muertos', 'canyon', 'west', 'neon', 'space', 'germany', 'america', 'stadium', 'reef', 'site', 'snow', 'texas'];
/** address of a track's photo (small for cards, big for the loading screen), or null. The offline build carries the photos inside the page. */
export const shotUrl = (id, big) => { if (!SHOTS.includes(id)) return null; const f = id + (big ? '' : '_s') + '.webp'; return globalThis.__SHOTS?.[f] ?? (globalThis.SHOT_BASE ?? '') + 'img/' + f; };
