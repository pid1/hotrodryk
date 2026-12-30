// The name in the logo and on a few signs. A grown-up can change it behind the gear. It stays in this browser: it is never put in a report or sent anywhere.
export const DEFAULT_NAME = 'Rodryk', MAX_NAME = 12;
const SWAP = { ß: 'ss', æ: 'ae', Æ: 'AE', œ: 'oe', Œ: 'OE', ø: 'o', Ø: 'O', ł: 'l', Ł: 'L', đ: 'd', Đ: 'D', ð: 'd', Ð: 'D', þ: 'th', Þ: 'TH', ı: 'i', '’': "'", '‘': "'" };
/** what our own block letters can draw of it: A-Z, 0-9 and a little punctuation; accents are dropped */
export const drawable = v => String(v ?? '').replace(/[^\x00-\x7f]/g, c => SWAP[c] ?? c).normalize('NFD').replace(/[^A-Za-z0-9 !'.-]/g, '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME).trim();
let name = DEFAULT_NAME;
export const setPlayerName = v => name = /[A-Za-z0-9]/.test(drawable(v)) ? drawable(v) : DEFAULT_NAME;
export const playerName = () => name;
