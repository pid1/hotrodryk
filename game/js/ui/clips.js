// Short films made in the game by tools/film.mjs: one of each track, and one of each chase. They play behind the menu and on the loading screen.
// A clip always lies over a photo, so nothing is missing when it can't play: offline file, slow connection, "reduce motion", a phone saving power.
import { SHOTS, shotUrl } from './shots.js';
/** games with a film of their own; Race shows the chosen track */
export const GAMES = ['police', 'outlaw', 'fire'];
const calm = matchMedia('(prefers-reduced-motion: reduce)'), base = () => globalThis.SHOT_BASE ?? '';
const url = n => (SHOTS.includes(n) || GAMES.includes(n)) && !globalThis.__SHOTS && !calm.matches && !navigator.connection?.saveData ? `${base()}vid/${n}.mp4` : null;
export const photo = (n, big) => shotUrl(n, big) ?? globalThis.__SHOTS?.[n + '_s.webp'] ?? `${base()}img/${n}_s.webp`;
/** show film n in this box. wait = ms before the film is fetched, so flicking through the tracks doesn't fetch all of them */
export function film(box, n, { big = true, wait = 0 } = {}) {
  if (box.dataset.film !== n) { box.dataset.film = n; const old = box.firstElementChild, i = new Image(); i.alt = ''; i.draggable = false; i.src = photo(n, big); for (const e of [...box.children]) if (e !== old) e.remove(); box.append(i); if (old) { const gone = () => setTimeout(() => old.remove(), 260); i.complete ? gone() : i.addEventListener('load', gone, { once: true }); i.className = 'in'; } }
  clearTimeout(box.filmT); const u = url(n); if (!u || box.querySelector('video')?.dataset.n === n) return;
  box.filmT = setTimeout(() => { for (const e of box.querySelectorAll('video')) e.remove(); const v = document.createElement('video'); v.dataset.n = n; v.muted = v.loop = v.playsInline = true; for (const a of ['muted', 'playsinline', 'disablepictureinpicture', 'disableremoteplayback']) v.setAttribute(a, ''); v.addEventListener('playing', () => v.classList.add('on'), { once: true }); v.addEventListener('error', () => v.remove(), { once: true }); v.src = u; box.append(v); v.play().catch(() => v.remove()); }, wait);
}
/** stop the films in this part of the page and let go of them; the photos stay */
export function cut(root) { for (const box of root.querySelectorAll('[data-film]')) { clearTimeout(box.filmT); for (const v of box.querySelectorAll('video')) { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); } } }
