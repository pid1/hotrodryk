// The track ids, read from the LEVELS list in main.js, so test tools never need their own copy.
import fs from 'fs'; export const LEVEL_IDS = fs.readFileSync(new URL('../game/js/main.js', import.meta.url), 'utf8').match(/LEVELS = \[([^\]]+)\]/)[1].split(',').map(s => s.trim());
