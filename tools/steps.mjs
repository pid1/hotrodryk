// Shared by the menu tests: walking from the title to the race with real taps or clicks, and checking the words and pictures of whatever is on screen.
const ALL = ['title', 'players', 'game', 'car', 'track'];
/** the game has loaded and shows its title (the intro is skipped for robots) */
export const ready = p => p.waitForFunction('window.__game?.mode==="menu"&&!document.getElementById("boot")', null, { timeout: 60000 });
/** tap (or click, without a touch screen) the middle of a control, after checking that it can be hit there. The pause afterwards outlasts the guard against double presses. */
export async function press(p, sel, n = 0) {
  const e = p.locator(sel).nth(n); await e.waitFor({ timeout: 5000 }); await e.evaluate(e => e.closest('.tracks') && e.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' }));
  const r = await e.evaluate(e => { const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, t = document.elementFromPoint(x, y); return { x, y, hit: e.contains(t), by: t?.className?.baseVal ?? t?.className, touch: navigator.maxTouchPoints > 0 }; });
  if (!r.hit) throw Error(`${sel} can't be pressed: ${r.by || 'nothing'} is there`); r.touch ? await p.touchscreen.tap(r.x, r.y) : await p.mouse.click(r.x, r.y); await p.waitForTimeout(300);
}
/** where the menu is: a step, 'custom' (paint) or 'pick' (two people choose) */
export const where = p => p.evaluate(() => { const u = (window.__game ?? window).ui; return u.screen === 'menu' ? u.step : u.screen; });
/** go to a step with the buttons on the screen. to = title | players | game | car | custom | track; a phone or tablet has no 'players' */
export async function goTo(p, to, { mode, two = false } = {}) {
  for (let i = 0; i < 12; i++) {
    const at = await where(p), here = at === 'pick' ? 'car' : at; if (at === to || (to === 'car' && at === 'pick')) return at;
    if (at === 'custom') await press(p, '.done'); else if (to === 'custom' && here === 'car') await press(p, '.foot .cust'); else if (ALL.indexOf(here) > ALL.indexOf(to === 'custom' ? 'car' : to)) await press(p, '.bar .back');
    else await press(p, { title: '.play', players: `.players .tile[data-n="${two ? 2 : 1}"]`, game: mode ? `.mode[data-k=${mode}]` : '.mode.on', car: at === 'pick' ? '.pick .fore' : '.foot .fore' }[here]);
  } throw Error(`never got to ${to}, stuck at ${await where(p)}`);
}
/** Runs in the page: what is wrong with the words, lettering and icons on show. Nothing may hang over the edge, notch or home bar, leave its button, be cut off, or lie on something else.
    safe = [top, right, bottom, left]; least = the smallest letters allowed, in px */
export function words({ safe = [0, 0, 0, 0], least = 11 } = {}) {
  const [st, sr, sb, sl] = safe, w = innerWidth, h = innerHeight, out = [], n = v => Math.round(v), root = document.querySelector('.hr-ui'), sheet = root.querySelector('.sheet'), G = window.__game ?? window;
  if (!sheet.hidden || G.ui.screen === 'hud') return out; // a list that scrolls has its own checks, and so has the race
  const still = document.createElement('style'); still.textContent = '.hr-ui *{animation:none!important;transition:none!important}.hr-ui .on{transform:none!important}'; document.head.append(still);
  const shown = e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden],.vh,[inert],.toasts,.count,.sheet,.here'), L = [], add = (e, r, t, k) => r.width > 0 && r.height > 0 && L.push({ e, t, k, x: r.left, y: r.top, r: r.right, b: r.bottom });
  for (const e of root.querySelectorAll('*')) {
    if (!shown(e)) continue; const own = [...e.childNodes].filter(c => c.nodeType === 3 && c.data.trim());
    if (own.length) { const g = document.createRange(); let a = null; for (const c of own) { g.selectNodeContents(c); for (const r of g.getClientRects()) a = a ? { left: Math.min(a.left, r.left), top: Math.min(a.top, r.top), right: Math.max(a.right, r.right), bottom: Math.max(a.bottom, r.bottom) } : { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; } const f = parseFloat(getComputedStyle(e).fontSize), t = f * .14; /* the letters are lower than their line */ if (a) add(e, { left: a.left, right: a.right, top: a.top + t, bottom: a.bottom - t, width: a.right - a.left, height: a.bottom - a.top }, `"${own.map(c => c.data.trim()).join(' ').slice(0, 40)}"`, 'text'); if (f < least - .05) out.push(`"${e.textContent.trim().slice(0, 40)}" has letters of ${f.toFixed(1)} px, less than ${least}`); }
    else if (e.matches('.logo')) { for (const q of e.querySelectorAll('path')) add(e, q.getBoundingClientRect(), 'the title', 'art'); /* piece by piece: the corners of its box are empty */ } else if (e.matches('svg') && e.querySelector('linearGradient[id^=lt]')) add(e, e.getBoundingClientRect(), `the lettering in .${(e.parentElement.className || 'x').trim().replace(/ /g, '.')}`, 'art'); else if (e.matches('.mi')) add(e, e.getBoundingClientRect(), 'the icon in ' + e.parentElement.dataset.k, 'icon');
  }
  for (const a of L) { if (a.x < sl - 2 || a.y < st - 2 || a.r > w - sr + 2 || a.b > h - sb + 2) out.push(`${a.t} hangs over an edge: ${[a.x, a.y, w - a.r, h - a.b].map(n)} (left, top, right, bottom)`); if (a.b - a.y < 9 && a.t !== 'the title') out.push(`${a.t} is only ${n(a.b - a.y)} px tall`); const b = a.e.closest('button'); if (b && !a.e.closest('kbd')) /* the keys stand beside their buttons */ { const r = b.getBoundingClientRect(); if (a.x < r.left - 1 || a.r > r.right + 1 || a.y < r.top - 1 || a.b > r.bottom + 1) out.push(`${a.t} doesn't fit its button .${b.className}`); } }
  const B = [...root.querySelectorAll('button:not(.stage)')].filter(shown).filter(e => { const v = e.closest('.tracks'); if (!v) return true; const r = e.getBoundingClientRect(), q = v.getBoundingClientRect(); return r.right > q.left && r.left < q.right; }).map(e => { const r = e.getBoundingClientRect(), q = e.closest('.tracks')?.getBoundingClientRect(); return { e, t: '.' + e.className, x: Math.max(r.left, q?.left ?? -1e9), y: r.top, r: Math.min(r.right, q?.right ?? 1e9), b: r.bottom }; });
  const lap = (a, b, m) => Math.min(a.r, b.r) - Math.max(a.x, b.x) > m && Math.min(a.b, b.b) - Math.max(a.y, b.y) > m;
  for (let i = 0; i < L.length; i++) { for (let j = i + 1; j < L.length; j++) if (!L[i].e.contains(L[j].e) && !L[j].e.contains(L[i].e) && lap(L[i], L[j], 3)) out.push(`${L[i].t} and ${L[j].t} are on top of each other`); for (const b of B) if (!b.e.contains(L[i].e) && lap(L[i], b, 2)) out.push(`${L[i].t} is under ${b.t}`); }
  still.remove(); for (const a of document.getAnimations()) try { a.finish(); } catch { } /* the entrances would start again and be measured half way; endless ones go on */ return [...new Set(out)];
}
/** Runs in the page: put the longest of a kind on show, so that the longest is what gets checked. what = car | track */
export function longest(what) { const u = (window.__game ?? window).ui, top = L => L.reduce((a, b) => (b.name.length > a.name.length ? b : a)); if (what === 'track') u._level(u.levels.indexOf(top(u.levels))); else { u.state.carId = top(u.cars.filter(c => !u.fire || c.id === u.state.carId)).id; u._usePaint(); u._garage(); } return what === 'track' ? u.level.name : u.car.name; }
/** Runs in the page: drive this one (a car's id, or a function of the car) */
export function drive(id) { const u = (window.__game ?? window).ui, c = u.cars.find(c => c.id === id); if (!c) throw Error('no vehicle called ' + id); u.state.carId = id; u._usePaint(); u._garage(); return c.name; }
