// All 2D interface. Built for a player who cannot read: pictures, big targets, nothing that can be got wrong.
import { Bottle, PER } from './bottle.js'; import { lettering, logo, digit, nextId } from './letters.js';
import { icon, sideCar, picture, podium, chaseEnd, burst, classIcon, modeIcon, driverIcon, pairIcon } from './art.js'; import { crewUI, toolButton, shareSwitch, TRUCK } from './crew.js'; import { DoubleTap } from './taps.js'; import { shotUrl } from './shots.js'; import { padUI } from './padplay.js';

export const cssUrl = new URL('./ui.css', import.meta.url).href;
import { playerName, setPlayerName, drawable, DEFAULT_NAME, MAX_NAME } from '../lib/name.js';
const KEY = 'sunbolt.ui.v1', DEFAULTS = { name: '', autodrive: true, sound: true, music: true, quality: 'auto', alwaysWin: true, rumble: true };
const load = () => { try { const s = JSON.parse(localStorage.getItem(KEY)) || {}, old = 'thunderjaw', now = 'chromejaw'; if (s.carId === old) s.carId = now; if (s.paint?.[old]) { s.paint[now] ??= s.paint[old]; delete s.paint[old]; } return s; } catch { return {}; } }; // that car was renamed; keep a saved choice
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x) || 0;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ORD = n => ['th', 'st', 'nd', 'rd'][(n % 100 >> 3 ^ 1) && n % 10 < 4 ? n % 10 : 0];
// what each control is, how to do it by touch, and by keyboard; pictures first, words for the grown-up
const CAP = { l: ['left', 'Left arrow'], r: ['right', 'Right arrow'], u: ['up', 'Up arrow'], d: ['down', 'Down arrow'] }, cap = k => `<kbd${CAP[k] ? ' class="k1"' : ''}>${CAP[k] ? icon[CAP[k][0]] + `<span class="vh">${CAP[k][1]}</span>` : k}</kbd>`;
const CONTROLS = [['steer', 'Steer', ['left', 'right'], 'The arrow buttons', 'lr'], ['whirl', 'Spin', ['left', 'right'], 'Tap an arrow button twice, quickly', 'lr', '<em>2×</em>'], ['bottle', 'Boost', ['bottle'], 'The bottle button', ['Space', 'u']], ['siren', 'Lights and siren', ['siren'], 'The siren button', 'd'], ['drop', 'Water, in Fire', ['drop'], 'Hold the water button, slide it to aim', '', '', 'touchonly'], ['pause', 'Pause', ['pause'], 'The pause button', ['Enter', 'Esc']], ['move', 'Move', null, '', 'lrud'], ['tick', 'Choose', ['tap'], 'Tap it', ['Enter']], ['back', 'Back', null, '', ['Esc']]];
const controls = () => CONTROLS.map(([i, what, t, say, keys, twice = '', only = t ? '' : 'keyonly']) => `<li${only && ` class="${only}"`}><span class="ci">${icon[i]}</span><b>${what}</b>${t ? `<span class="ct">${twice}${t.map(x => `<i class="t-${x}">${icon[x]}</i>`).join('')}<span class="vh">${say}</span></span>` : ''}<span class="ck" data-row="${i}">${twice}${[...keys].map(cap).join('')}</span></li>`).join('');
// two players: the left one's keys, the right one's keys
const PAIR = [['steer', 'Steer, twice to spin', ['A', 'D'], ['l', 'r']], ['bottle', 'Boost', ['W'], ['u']], ['siren', 'Lights and siren', ['S'], ['d']], ['aim', 'Helper: aim', ['A', 'D'], ['l', 'r']], ['drop', 'Helper: water or cup', ['W'], ['u']], ['swap', 'Helper: swap seats', ['S'], ['d']]], pairKeys = () => PAIR.map(([i, what, a, b]) => `<li><span class="ci">${icon[i]}</span><b>${what}</b><span class="ck">${[a, b].map((k, n) => `<span class="kp" data-n="${n}" data-i="${i}">${k.map(cap).join('')}</span>`).join('<em>+</em>')}</span></li>`).join('');
/** the four keys of one player, laid out as on the keyboard: [up, left, down, right] */
const KEYS4 = [['W', 'A', 'S', 'D'], ['u', 'l', 'd', 'r']], cluster = n => `<div class="who w${n}" aria-hidden="true">${KEYS4[n].map((k, i) => `<span class="q${i}">${cap(k)}</span>`).join('')}<i class="wf">${icon.bottle}</i><i class="ws">${icon.siren}</i><i class="wr"></i></div>`;
/** the four games, chosen by picture; the names are for screen readers and grown-ups */
const MODES = [['race', 'Race'], ['police', 'Police: catch the bad guys'], ['outlaw', 'Outlaws: get away from the police'], ['fire', 'Fire: put out the fires']];
const SWATCH = { gloss: 'gloss', metallic: 'metallic', matte: 'matte', chrome: 'chrome' };

export class UI {
  constructor({ root = document.body, cars = [], colors = [], finishes = [], levels = [], title = 'HOT', on = {}, classes = [] } = {}) {
    classes = classes.filter(k => cars.some(c => c.cls === k.id)); if (classes.length) { const at = c => classes.findIndex(k => k.id === c.cls); cars = [...cars].sort((a, b) => at(a) - at(b)); } // the arrows walk through one kind of car after another
    Object.assign(this, { cars, classes, lastCar: {}, colors, finishes, levels, title, on });
    if (!document.getElementById('ui-css') && !document.querySelector(`link[href="${cssUrl}"]`)) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = cssUrl; document.head.append(l); this.cssReady = new Promise(r => { l.onload = l.onerror = r; }); } else this.cssReady = Promise.resolve();
    const s = load(), has = (list, k, v) => list.some(x => (k ? x[k] : x) === v), car = cars.find(c => c.id === s.carId) ?? cars.find(c => c.id === 'blazewing') ?? cars[0];
    this.settings = { ...DEFAULTS }; for (const k in DEFAULTS) if (typeof s.settings?.[k] === typeof DEFAULTS[k]) this.settings[k] = s.settings[k];
    setPlayerName(this.settings.name); // '' = the usual name
    // each car remembers its own paint job
    this.paint = s.paint && typeof s.paint === 'object' ? s.paint : {};
    this.state = { carId: car?.id, color: car?.defaultColor ?? colors[0]?.hex, finish: finishes.includes('metallic') ? 'metallic' : finishes[0], levelId: has(levels, 'id', s.levelId) ? s.levelId : levels[0]?.id, mode: MODES.some(m => m[0] === s.mode) ? s.mode : 'race', police: false };
    this.together = !!s.two?.together; this.driver = 0; if (this.fire) { this.before = this.state.carId; this.state.carId = TRUCK; }
    this._usePaint(); this.paint2 = s.two?.paint && typeof s.two.paint === 'object' ? s.two.paint : {}; const spare = cars.find(c => c.id !== car?.id && c.cls !== car?.cls) ?? cars[0];
    /** the second player's car; `two` = two people are playing now (a race, or the picker before it) */
    this.mate = { carId: has(cars, 'id', s.two?.carId) ? s.two.carId : spare?.id, color: spare?.defaultColor, finish: this.state.finish, police: false }; this._usePaint(1); this.two = false; this.dirs = [0, 0]; this.tapsOf = [new DoubleTap(), new DoubleTap()]; this.hs = [{}, {}]; this.bottles = [new Bottle(), new Bottle()]; this.moved = true;
    this.screen = ''; this.keys = new Set(); this.touches = new Map(); this.h = {}; this.keysOn = false; this.calm = matchMedia('(prefers-reduced-motion: reduce)');
    this.el = document.createElement('div'); this.el.className = 'hr-ui'; root.append(this.el); this.logoSize = new ResizeObserver(() => this._logoH()); this._build(); this._bind(); this._padStart(); new ResizeObserver(e => this.el.style.setProperty('--dh', e[0].contentRect.height.toFixed(0) + 'px')).observe(this.$('.deck')); // the logo's height depends on the name, and upright the row of car kinds sits right under it
  }
  /** which way player 1 steers now, and their double-tap memory */
  get dir() { return this.dirs[0]; } get taps() { return this.tapsOf[0]; }
  /** what player n (0 left, 1 right) drives */
  look(n) { return n ? this.mate : this.state; }
  _usePaint(n = 0) { const s = this.look(n), c = this.cars.find(c => c.id === s.carId), p = (n ? this.paint2 : this.paint)[s.carId]; s.color = p && this.colors.some(k => k.hex === p[0]) ? p[0] : c?.defaultColor ?? s.color; s.finish = p && this.finishes.includes(p[1]) ? p[1] : this.finishes.includes('metallic') ? 'metallic' : this.finishes[0]; s.police = !!p?.[2]; }
  /** remember this car's paint, finish and police choice */
  _keep(n = 0) { const s = this.look(n); (n ? this.paint2 : this.paint)[s.carId] = [s.color, s.finish, s.police]; }
  /** everything the game needs to start: `mate` is the second player's car, or null; `crew` = two people in one car */
  get choice() { return { ...this.state, mate: this.two && !this.crew ? { ...this.mate } : null, crew: this.crew }; }
  /** Two people need a wide screen, and a mouse-and-keyboard computer or two controllers: not phones, tablets by touch or upright windows */
  get canTwo() { return matchMedia('(min-width: 900px) and (min-aspect-ratio: 5/4)').matches && (this.twoPads || matchMedia('(pointer: fine)').matches); }
  get car() { return this.cars.find(c => c.id === this.state.carId); }
  /** is the player's car a police version right now? Rescue vehicles have their own lights instead */
  get isPolice() { return this._police(0); }
  _police(n) { const s = this.look(n), m = this.state.mode; return !this.cars.find(c => c.id === s.carId)?.siren && (m === 'police' || (m !== 'outlaw' && s.police)); }
  _save() { try { localStorage.setItem(KEY, JSON.stringify({ carId: this.fire ? this.before : this.state.carId, levelId: this.state.levelId, mode: this.state.mode, paint: this.paint, two: { carId: this.mate.carId, paint: this.paint2, together: this.together }, settings: this.settings })); } catch { } }
  _fire(n, ...a) { try { this.on[n]?.(...a); } catch (e) { console.error(e); } }
  _snd(n) { this._fire('sound', n); }
  $(s) { return this.el.querySelector(s); }
  get fullTitle() { return `${this.title} ${playerName().toUpperCase()}`; }
  get level() { return this.levels.find(l => l.id === this.state.levelId) ?? this.levels[0]; }
  get nextLevel() { return this.levels[(this.levels.indexOf(this.level) + 1) % this.levels.length]; }

  _build() {
    const btn = (cls, act, label, body, x = '') => `<button type="button" class="${cls}" data-act="${act}" aria-label="${esc(label)}" ${x}>${body}</button>`, pair = act => btn('pair', act, 'Two players, side by side', `<span class="half p1">${pairIcon.one}</span><span class="half p2">${pairIcon.two}</span>`, 'role="switch"');
    const side = n => `<div class="side n${n}" data-n="${n}" ${n ? 'hidden' : ''}><div class="energy"><i></i><i></i></div>${cluster(n)}<div class="siren" role="button" aria-label="Lights and siren" hidden><i></i>${icon.siren}</div>
  <div class="boost" role="button" aria-label="Boost"></div>${toolButton}</div>`; /* its picture, the bottle, is drawn by ../bottles.js in the game canvas underneath */
    this.el.innerHTML = `
<section class="scr menu" hidden><div class="shade"></div><div class="swipe"></div>
  ${logo(this.fullTitle)}
  ${btn('gear', 'settings', 'Settings for grown-ups', icon.gear)}
  ${btn('arrow al', 'prev', 'Previous car', icon.left)}${btn('arrow ar', 'next', 'Next car', icon.right)}
  ${this.classes.length > 1 ? `<div class="classes" role="group" aria-label="Kind of car">${this.classes.map((k, i) => btn('cls', 'class', k.name, classIcon[k.id] ?? esc(k.name), `data-i="${i}"`)).join('')}</div>` : ''}
  ${btn('cust', 'customize', 'Paint and change the car', icon.paint)}
  ${btn('driver', 'driver', 'Drive for me: the car drives itself and always wins', `<span class="half robot">${driverIcon.robot}</span><span class="half hands">${driverIcon.hands}</span>`, 'role="switch"')}
  <div class="deck">${pair('pair')}<div class="modes" role="group" aria-label="Game">${MODES.map(([k, n]) => btn('mode m-' + k, 'mode', n, `<span class="mi">${modeIcon[k]}</span><span class="tick">${icon.tick}</span>`, `data-k="${k}"`)).join('')}</div>
    <div class="extras">${btn('pol', 'police', 'Police version', `${icon.bar}<i class="sw"></i>`, 'role="switch"')}${btn('try', 'trysiren', 'Try the siren', icon.siren)}</div>${btn('done', 'done', 'Done', icon.tick)}<div class="plate"><span class="carname"></span><span class="pips">${this.cars.map(() => '<i></i>').join('')}</span></div>
    <div class="paints"><div class="blobs">${this.colors.map((c, i) => btn('blob', 'paint', c.name, `<i style="--c:${esc(c.hex)}"></i>`, `data-i="${i}"`)).join('')}</div>
    <div class="fins">${this.finishes.map((f, i) => btn('fin f-' + (SWATCH[f] ?? 'gloss'), 'finish', f, '<i></i>', `data-i="${i}"`)).join('')}</div></div>
    <div class="tracks">${this.levels.map((l, i) => btn('track', 'level', l.name, `<span class="pic">${picture(l)}</span><span class="tick">${icon.tick}</span>`, `data-i="${i}"`)).join('')}</div>
    ${btn('go', 'go', 'Go! Start the race', `<i class="go-bg"></i>${lettering('GO!', { palette: 'cream', cls: 'go-word', depth: 11 })}<span class="go-arr">${icon.right}${icon.right}</span>`)}
  </div>
</section>
<section class="scr hud" hidden><div class="touch"></div>${side(0)}${side(1)}<i class="split"></i>
  <div class="tl"><div class="place"></div><div class="left" role="img"></div><div class="lap">${icon.flag}<b></b></div></div>
  ${btn('pausebtn', 'pause', 'Pause', icon.pause)}
  <div class="steer sl">${icon.left}</div><div class="steer sr">${icon.right}</div>
</section>
<section class="scr pick" hidden><div class="shade"></div><i class="split"></i>
  ${[0, 1].map(n => `<div class="pk n${n}" data-n="${n}" role="group" aria-label="${n ? 'Right' : 'Left'} player's car">
    <div class="pkinds">${this.classes.map((k, i) => btn('cls', 'pclass', k.name, classIcon[k.id] ?? esc(k.name), `data-i="${i}" data-n="${n}"`)).join('')}</div>
    ${btn('arrow al', 'pprev', 'Previous car', icon.left + cap(KEYS4[n][1]), `data-n="${n}"`)}${btn('arrow ar', 'pnext', 'Next car', icon.right + cap(KEYS4[n][3]), `data-n="${n}"`)}
    <div class="ppaint"><span class="pcap">${cap(KEYS4[n][0])}${cap(KEYS4[n][2])}</span>${this.colors.map((c, i) => btn('blob', 'ppaint', c.name, `<i style="--c:${esc(c.hex)}"></i>`, `data-i="${i}" data-n="${n}"`)).join('')}</div></div>`).join('')}
  <div class="jobs">${cluster(0)}${cluster(1)}</div>${shareSwitch}${pair('one')}${btn('go', 'gotwo', 'Go! Start the race', `<i class="go-bg"></i>${lettering('GO!', { palette: 'cream', cls: 'go-word', depth: 11 })}<span class="go-arr">${icon.right}${icon.right}</span>`)}</section>
<div class="toasts" aria-live="polite"></div>
<div class="count" hidden><div class="lamps"><i></i><i></i><i></i></div><div class="num"></div></div>
<section class="scr loading" hidden><div class="ld-pic"></div><div class="ld-shade"></div>${logo(this.fullTitle)}<div class="ld-road"><i class="ld-fill"></i><span class="ld-car"></span><span class="ld-flag">${icon.flag}</span></div><p class="ld-text"></p></section>
<section class="scr pause" hidden><div class="dim"></div><div class="row">${btn('big b-ink', 'quit', 'Home', icon.home)}${btn('big huge b-hot', 'resume', 'Keep racing', icon.play)}${btn('big b-ink', 'restart', 'Start again', icon.again)}</div>${btn('gear2', 'settings', 'Settings for grown-ups', icon.gear)}
  ${pair('join')}${[0, 1].map(n => btn(`leave n${n}`, 'leave', `The ${n ? 'right' : 'left'} player stops playing`, `<span class="lv">${pairIcon.one}</span><span class="lx">${icon.close}</span>`, `data-n="${n}"`)).join('')}</section>
<section class="scr results" hidden><div class="dim"></div><div class="rays"></div><canvas class="confetti"></canvas><div class="rs-place"></div><div class="rs-podium"></div><div class="rs-time"></div>
  <div class="row">${btn('big b-ink', 'home', 'Home', icon.home)}${btn('big b-sun', 'again', 'Race again', icon.again)}${btn('big nexttrack b-hot', 'nexttrack', 'Next track', '<span class="pic"></span>' + icon.right)}</div></section>
<section class="sheet" hidden><div class="dim" data-close></div><div class="card" role="dialog" aria-modal="true" aria-label="Settings"><header><h2>Grown-up settings</h2>${btn('x', 'close', 'Close settings', icon.close)}</header><div class="rows">
  <label class="set name field"><span><b>Name on the game</b><small class="nm-note"></small></span><input type="text" maxlength="${MAX_NAME}" placeholder="${DEFAULT_NAME}" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="done" data-1p-ignore data-lpignore="true"></label>
  ${[['autodrive', 'Car drives itself', 'Off: the player has to steer round the bends.'], ['alwaysWin', 'Always wins', 'On: the player always finishes first.'], ['sound', 'Sound effects', ''], ['music', 'Music', ''], ['rumble', 'Controller rumble', '']].map(([k, a, b]) => `<button type="button" class="set" role="switch" data-act="toggle" data-k="${k}"><span><b>${a}</b>${b ? `<small>${b}</small>` : ''}</span><i class="sw"></i></button>`).join('')}
  <div class="set q"><span><b>Picture quality</b><small>Lower this if the game stutters.</small></span><div class="seg" role="group" aria-label="Picture quality">${['auto', 'ultra', 'high', 'medium', 'low'].map(q => `<button type="button" data-act="quality" data-k="${q}">${q[0].toUpperCase() + q.slice(1)}</button>`).join('')}</div></div>
  <section class="controls" aria-label="Controls"><h3>Controls</h3><ul>${controls()}</ul><div class="keyonly2"><h3>Two players: left + right</h3><ul>${pairKeys()}</ul></div></section></div></div></section>
<div class="here" aria-hidden="true" hidden><i></i>${icon.here}</div>`;
    const q = s => this.$(s), sides = [...this.el.querySelectorAll('.side')].map(e => ({ el: e, boost: e.querySelector('.boost'), siren: e.querySelector('.siren'), who: e.querySelector('.who'), tool: e.querySelector('.tool') })); this.d = { sides, pick: q('.pick'), menu: q('.menu'), hud: q('.hud'), load: q('.loading'), pause: q('.pause'), res: q('.results'), sheet: q('.sheet'), here: q('.here'), rows: q('.rows'), count: q('.count'), num: q('.num'), toasts: q('.toasts'), place: q('.place'), left: q('.left'), siren: sides[0].siren, lap: q('.lap b'), boost: sides[0].boost, sl: q('.sl'), sr: q('.sr'), touch: q('.touch') };
    q('.name input').value = this.settings.name; this._name(this.settings.name); this._sync();
  }
  /** new name: redraw both logos and the tab title; signs on the tracks pick it up at the next race */
  _name(v) {
    setPlayerName(v); this.el.querySelectorAll('.logo').forEach(e => { e.outerHTML = logo(this.fullTitle); }); document.title = `Hot ${playerName()}`;
    this.$('.nm-note').textContent = v.trim() && !/[A-Za-z0-9]/.test(drawable(v)) ? 'Sorry, the logo can only draw A to Z and numbers.' : 'For the logo and signs. Stays on this device.';
  }
  _logoH() { const l = this.$('.menu .logo'); if (!l) return; if (this.seenLogo !== l) { this.logoSize.disconnect(); this.logoSize.observe(this.seenLogo = l); } const h = l.getBoundingClientRect().height; if (h) this.el.style.setProperty('--lh', h.toFixed(1) + 'px'); }
  _sync() {
    this._logoH();
    const s = this.state, on = (sel, f) => this.el.querySelectorAll(sel).forEach((e, i) => { const v = f(e, i); e.classList.toggle('on', v); if (e.tagName === 'BUTTON') e.setAttribute('aria-pressed', v); });
    on('.deck .blob', (e, i) => this.colors[i].hex === s.color); on('.fin', (e, i) => this.finishes[i] === s.finish); on('.track', (e, i) => this.levels[i].id === s.levelId); const kind = this.cars.find(c => c.id === s.carId)?.cls; this.lastCar[kind] = s.carId; on('.classes .cls', (e, i) => this.classes[i].id === kind); on('.pips i', (e, i) => { e.hidden = this.classes.length > 1 && this.cars[i].cls !== kind; return this.cars[i].id === s.carId; }); on('.seg button', e => e.dataset.k === this.settings.quality); on('.mode', e => e.dataset.k === s.mode);
    const own = !!this.car?.siren, pol = this.$('.pol'); pol.hidden = own || s.mode === 'outlaw'; pol.classList.toggle('forced', s.mode === 'police'); pol.setAttribute('aria-checked', this.isPolice); pol.setAttribute('aria-disabled', s.mode === 'police'); this.$('.try').hidden = !own && !this.isPolice; this.d.menu.dataset.mode = s.mode;
    this.$('.driver').setAttribute('aria-checked', !!this.settings.autodrive); this.el.classList.toggle('can2', this.canTwo); for (const e of this.el.querySelectorAll('.pair:not(.share)')) e.setAttribute('aria-checked', this.two); this._roles();
    for (const n of [0, 1]) { const m = this.look(n), k = this.cars.find(c => c.id === m.carId)?.cls, pc = this.crew ? ['#ff8a10', '#19a7e8'][n] : m.color /* one car: each person still has a color */, P = this.$(`.pk.n${n}`); P.style.setProperty('--paint', m.color); this.d.sides[n].el.style.setProperty('--pc', pc); this.$(`.leave.n${n}`).style.setProperty('--pc', pc); const mark = (sel, f) => P.querySelectorAll(sel).forEach((e, i) => { const v = f(i); e.classList.toggle('on', v); e.setAttribute('aria-pressed', v); }); mark('.blob', i => this.colors[i].hex === m.color); mark('.cls', i => this.classes[i].id === k); (this.last2 ??= [{}, {}])[n][k] = m.carId; }
    this.$('.carname').textContent = this.cars.find(c => c.id === s.carId)?.name ?? ''; this.el.style.setProperty('--paint', s.color); this.el.querySelectorAll('[role=switch][data-k]').forEach(e => e.setAttribute('aria-checked', !!this.settings[e.dataset.k]));
  }

  /* ---------------- input ---------------- */
  _bind() {
    const el = this.el, stop = e => { if (!e.target.closest?.('input')) e.preventDefault(); }, name = this.$('.name input');
    name.addEventListener('input', () => { this.settings.name = name.value; this._save(); this._name(name.value); }); name.addEventListener('keydown', e => { if (e.key === 'Enter') name.blur(); }); name.addEventListener('blur', () => scrollTo(0, 0)); // iPhones leave the page shifted after the keyboard closes
    for (const t of ['contextmenu', 'selectstart', 'dragstart', 'gesturestart', 'dblclick']) el.addEventListener(t, stop);
    document.addEventListener('gesturestart', stop, { passive: false }); el.addEventListener('mousedown', stop); // keeps focus off tapped buttons so Space stays "boost"
    el.addEventListener('touchmove', e => { if (!e.target.closest('.card')) e.preventDefault(); }, { passive: false });
    // taps: forgiving about small fingers that slide, act on release
    el.addEventListener('pointerdown', e => { const b = e.target.closest('[data-act]'); if (!b || b.dataset.act === 'pause' || (e.button > 0)) return; b.classList.add('down'); this.press = { b, id: e.pointerId, scroll: b.closest('.rows')?.scrollTop, x: e.clientX, y: e.clientY }; });
    const up = e => { const p = this.press; if (!p || p.id !== e.pointerId) return; this.press = null; p.b.classList.remove('down'); if (e.type !== 'pointerup') return; const r = p.b.getBoundingClientRect(), m = 34; if (p.scroll != null && Math.abs(e.clientY - p.y) > 14) return; if (e.clientX > r.left - m && e.clientX < r.right + m && e.clientY > r.top - m && e.clientY < r.bottom + m) this._act(p.b.dataset.act, p.b); };
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    // the track row: fingers scroll it natively; a mouse can drag it or use the wheel
    const row = this.$('.tracks'); let drag = null; row.addEventListener('scroll', () => this._edges(), { passive: true }); window.addEventListener('resize', () => this._center());
    row.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { row.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
    row.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && !e.button) drag = { x: e.clientX, l: row.scrollLeft }; });
    window.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > 8) { this.press?.b.classList.remove('down'); this.press = null; row.scrollLeft = drag.l - dx; } }); window.addEventListener('pointerup', () => { drag = null; });
    el.addEventListener('click', e => { if (e.detail === 0) { const b = e.target.closest('[data-act]'); if (b) this._act(b.dataset.act, b); } }); // keyboard and switch-control activation
    this.$('[data-close]').addEventListener('pointerup', () => this._act('close'));
    let sw = null; const sp = this.$('.swipe'); sp.addEventListener('pointerdown', e => { sw = [e.pointerId, e.clientX, e.clientY]; }); window.addEventListener('pointerup', e => { if (sw?.[0] === e.pointerId) { const dx = e.clientX - sw[1]; if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - sw[2])) this._act(dx < 0 ? 'next' : 'prev'); } sw = null; }); window.addEventListener('pointercancel', () => { sw = null; });

    // steering arrows: touch screens only (or as soon as a finger touches a hybrid laptop)
    const hand = matchMedia('(pointer: coarse)'), held = () => { this.el.classList.toggle('hand', hand.matches); if (hand.matches) this.el.classList.add('touch-on'); }; held(); hand.addEventListener('change', held); /* hand = a phone or tablet: its own layout, at the end of ui.css */ window.addEventListener('resize', () => this.el.classList.toggle('can2', this.canTwo)); window.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') { this.el.classList.add('touch-on'); this._padDown(0); } }, true);
    // race: every finger is tracked on its own so steer + boost work together
    const hud = this.d.hud, side = e => (e.clientX < innerWidth / 2 ? -1 : 1);
    hud.addEventListener('pointerdown', e => { if (e.button > 0) return; e.preventDefault(); const t = e.target; try { t.releasePointerCapture?.(e.pointerId); } catch { } if (t.closest('[data-act=pause]')) return this._pause(); const n = +(t.closest('.side')?.dataset.n ?? 0); if (t.closest('.siren')) return this._siren(n); if (t.closest('.t-swap')) this._siren(n); else if (t.closest('.tool')) { this.two ? this._boost(n) : this._hose(e); } else if (t.closest('.boost')) { this.touches.set(e.pointerId, 'boost'); this._boost(n); } else if (!this.two) { this.touches.set(e.pointerId, side(e)); this._press(side(e), e); } this._steer(); });
    window.addEventListener('pointermove', e => { const v = this.touches.get(e.pointerId); if (v === 'hose') return this._hoseMove(e); if (v === -1 || v === 1) { const n = side(e); if (n !== v) { this.taps.reset(); this.touches.delete(e.pointerId); this.touches.set(e.pointerId, n); this._steer(); } } });
    const off = e => { const v = this.touches.get(e.pointerId); if (v === -1 || v === 1) this.taps.release(v, e.timeStamp); if (v === 'hose') this._hoseOff(); if (this.touches.delete(e.pointerId)) this._steer(); }; window.addEventListener('pointerup', off); window.addEventListener('pointercancel', off);
    window.addEventListener('blur', () => this._release()); document.addEventListener('visibilitychange', () => { if (document.hidden) { this._release(); if (this.screen === 'hud') this._pause(); } });

    // where the highlight is: it shows once a key is used and goes away for a mouse or a finger
    let far = 0; el.addEventListener('focusin', e => this._arrive(e.target)); this.$('.tracks').addEventListener('focusout', e => { if (e.relatedTarget && !e.relatedTarget.closest('.tracks')) this._center(true); });
    window.addEventListener('pointermove', e => { if (this.keysOn && e.pointerType === 'mouse' && (far += Math.abs(e.movementX) + Math.abs(e.movementY)) > 12) this._keysOn(false); }); window.addEventListener('wheel', () => this._keysOn(false), { passive: true });
    window.addEventListener('pointerdown', e => { const typing = document.activeElement?.matches('input') && !this.keysOn; this._keysOn(false); if (!typing && !e.target.closest?.('input')) this._home()?.focus({ preventScroll: true }); }, true); // so Space means GO again after a click

    const K = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }, WAY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' }, BOOST = ['Space', 'ArrowUp', 'KeyW'], SIREN = ['ArrowDown', 'KeyS'], ENTER = ['Enter', 'NumpadEnter'], ESC = ['Escape', 'KeyP'], who = c => this._who(c);
    const letGo = () => { this.keyBtn?.classList.remove('down'); this.keyBtn = null; };
    window.addEventListener('keyup', e => { if (K[e.code]) this.tapsOf[who(e.code)].release(K[e.code], e.timeStamp); if (this.keys.delete(e.code)) this._steer(); if (BOOST.includes(e.code)) { const n = who(e.code), q = this.d.sides[n]; q.boost.classList.remove('down'); q.tool.classList.remove('down'); if (this.crew) this._fire('hold', false, n); } if (e.code === 'Space' && e.target.closest?.('.hr-ui button')) e.preventDefault(); letGo(); });
    window.addEventListener('blur', letGo);
    window.addEventListener('keydown', e => {
      const c = e.code; if (e.isComposing || e.metaKey || ((e.ctrlKey || e.altKey) && !(this.two && this.screen === 'hud' && c.startsWith('Arrow')))) return; /* an elbow on Ctrl must not stop the partner's arrows */ this._padDown(who(c)); const enter = ENTER.includes(c) || e.key === 'Enter', go = c === 'Space' || enter, eat = () => e.preventDefault(), typing = e.target.closest?.('.hr-ui input');
      if (this.screen === 'hud') {
        if (K[c]) { eat(); if (!e.repeat) { this.keys.delete(c); this.keys.add(c); this._press(K[c], e, who(c)); this._steer(); } } else if (BOOST.includes(c)) { eat(); if (!e.repeat) { this._boost(who(c)); if (this.crew) this._fire('hold', true, who(c)); } }
        else if (SIREN.includes(c)) { eat(); if (!e.repeat) this._siren(who(c)); }
        else if (enter || ESC.includes(c)) { eat(); if (!e.repeat && !(enter && performance.now() < this.enterFrom)) { this._keysOn(true); this._pause(); } } return; // a key still held from the menu only repeats, so it can't pause
      }
      const scope = this._scope(); if (!scope) { if (go || WAY[c] || c === 'Tab') eat(); return; }
      if (scope === this.d.pick) { // the one screen where the keys don't move a highlight: two people choose at once, each with their own four keys
        if (c === 'Tab' && !e.shiftKey && this.state.mode === 'police') { eat(); return e.repeat ? undefined : this._share(); } if (c === 'Tab') return this._keysOn(true); if (WAY[c]) { eat(); if (e.repeat) return; return this._pick(who(c), WAY[c]); }
        const at = scope.contains(document.activeElement) && this.keysOn ? document.activeElement : this._home(); if (go) { eat(); if (e.repeat) return; letGo(); (this.keyBtn = at).classList.add('down'); at.click(); } else if (c === 'Escape' && !e.repeat) { eat(); this._keysOn(true); this._act('one'); } return;
      }
      if (typing) { // letters, Space, Left and Right belong to the text box
        if (enter && this.keysOn) typing.focus({ preventScroll: true }); if (!['ArrowUp', 'ArrowDown', 'Escape', 'Tab'].includes(c)) return;
      }
      const seen = this.keysOn, home = this._home(), at = scope.contains(document.activeElement) ? document.activeElement : home;
      if (c === 'Tab') return this._keysOn(true);
      if (WAY[c]) { eat(); this._keysOn(true); this._move(at, WAY[c]); }
      else if (go) { eat(); if (e.repeat) return; this._keysOn(true); if (!seen && at !== home) return; letGo(); (this.keyBtn = at).classList.add('down'); at.click(); } // never press something that wasn't showing
      else if (ESC.includes(c) && !e.repeat) { eat(); this._keysOn(true); if (scope === this.d.sheet) { if (c === 'Escape') this._act('close'); } else if (this.screen === 'pause') this._act('resume'); else if (c === 'Escape') { if (this.screen === 'custom') this._act('done'); else if (this.screen === 'results') this._act('home'); else home.focus({ preventScroll: true }); } }
    });
  }
  /* ---------------- keyboard: real focus moves about, .here is drawn round it ---------------- */
  _scope() { const d = this.d; return !d.sheet.hidden ? d.sheet : { menu: d.menu, custom: d.menu, pick: d.pick, pause: d.pause, results: d.res }[this.screen]; }
  /** where the highlight starts on this screen: always the friendliest thing to press */
  _home() { return this._scope()?.querySelector(this.d.sheet.hidden ? { menu: '.go', custom: '.done', pick: '.go', pause: '[data-act=resume]', results: '.nexttrack' }[this.screen] : '.x'); }
  _keysOn(v) { if (v !== this.keysOn) { this.keysOn = v; this.el.classList.toggle('keys', v); } if (v) this._here(); else this.d.here.hidden = true; }
  _move(from, way) {
    const scope = this._scope(), all = [...scope.querySelectorAll('button,input')].filter(e => e.offsetWidth), side = way === 'l' || way === 'r', back = way === 'l' || way === 'u';
    const row = from.closest('.classes,.modes,.blobs,.fins,.tracks,.seg'), inRow = all.filter(e => e !== from && row?.contains(e)), rest = []; // a long row counts as one thing, and you arrive at its chosen one
    for (const e of all) { if (e === from || row?.contains(e) || !side && scope === this.d.menu && e.matches('.driver,.pair')) continue; /* who drives and how many play are reached from the side, so Up, Up, Enter still changes the car and not the helper */ const r = e.closest('.modes,.tracks,.seg'); if (!r) rest.push([e, e]); else if (!rest.some(x => x[1] === r)) rest.push([r.querySelector('.on') ?? e, r]); }
    let to;
    if (scope === this.d.sheet) { // a plain list
      if (side) to = inRow.length ? row.children[[...row.children].indexOf(from) + (back ? -1 : 1)] : null;
      else { const n = rest.map(x => x[0]), after = n.findIndex(e => from.compareDocumentPosition(e) & 4), i = after < 0 ? n.length : after; to = n[back ? i - 1 : i]; if (!to && !back) this.d.rows.scrollTop = 1e5; if (to?.matches('.x')) this.d.rows.scrollTop = 0; }
    } else to = this._near(from, inRow.map(e => [e, e]), side, back) ?? this._near(from, rest, side, back) ?? (way === 'd' ? this._home() : null);
    to?.focus({ preventScroll: true });
  }
  /** the closest of list [what to focus, whose box to measure] on that side */
  _near(from, list, side, back) {
    const box = e => { const r = e.getBoundingClientRect(); return side ? { a: r.left, b: r.right, p: r.top, q: r.bottom } : { a: r.top, b: r.bottom, p: r.left, q: r.right }; }, f = box(from), mid = (f.a + f.b) / 2, c = (f.p + f.q) / 2; // a-b: the way we move, p-q: across it
    let L = list.map(([e, m]) => { const r = box(m); return { e, m: (r.a + r.b) / 2, h: r.b - r.a, gap: back ? f.a - r.b : r.a - f.b, ahead: back ? r.b <= mid : r.a >= mid, over: Math.min(f.q, r.q) - Math.max(f.p, r.p), least: Math.min(f.q - f.p, r.q - r.p) * .3, off: Math.max(0, r.p - c, c - r.q), mid: Math.abs((r.p + r.q) / 2 - c) }; }).filter(x => x.ahead && (!side || x.over > x.least)); if (!L.length) return null;
    const near = L.reduce((x, y) => (y.gap < x.gap ? y : x)); if (side) return near.e; L = L.filter(x => Math.abs(x.m - near.m) < Math.max(x.h, near.h) / 2); // the nearest row, then whatever is most straight above or below
    return L.reduce((x, y) => (Math.abs(y.off - x.off) < 12 ? y.mid < x.mid : y.off < x.off) ? y : x).e;
  }
  _arrive(e) {
    this._from = this._box; this._t0 = performance.now(); if (!this.keysOn) return;
    if (e.matches('.track')) this._center(true, e); const R = this.d.rows; if (R.contains(e)) { const r = (e.closest('.set') ?? e).getBoundingClientRect(), b = R.getBoundingClientRect(); if (r.top < b.top + 12) R.scrollTop -= b.top + 12 - r.top; else if (r.bottom > b.bottom - 12) R.scrollTop += r.bottom - b.bottom + 12; } this._here();
  }
  /** follow the focused button while it moves, glows or scrolls; stops by itself when there is nothing to point at */
  _here() {
    if (this._hereRaf) return; const H = this.d.here; let was = '';
    const step = () => {
      this._hereRaf = 0; const e = document.activeElement, s = this._scope(); if (!this.keysOn || !s?.contains(e)) { H.hidden = true; this._box = this._from = null; return; }
      const list = s === this.d.sheet, chip = e.matches('.blob,.fin'), on = e.matches('.on'), r = (chip ? e.firstElementChild : e).getBoundingClientRect(), p = list ? 0 : !chip ? 8 : on ? 10 : 4, deep = e.matches('.go,.big,.arrow,.done') ? 16 : 0, thin = e.matches('.blob') ? r.height * .17 : 0; // the big buttons have a thick lower edge; a slanted chip's box is wider than the chip
      let b = [r.left - p + thin / 2, r.top - p, r.width + 2 * p - thin, r.height + 2 * p + deep]; b[3] = Math.min(b[3], innerHeight - 9 - b[1]); // all of it on the screen
      const k = this._from && !this.calm.matches ? Math.min(1, (performance.now() - this._t0) / 110) : 1; if (k < 1) b = b.map((v, i) => this._from[i] + (v - this._from[i]) * (1 - (1 - k) ** 2)); this._box = b;
      const css = `left:${b[0].toFixed(1)}px;top:${b[1].toFixed(1)}px;width:${b[2].toFixed(1)}px;height:${b[3].toFixed(1)}px`, cls = 'here' + (list ? ' list' : r.top < innerHeight * .12 ? ' under' : '') + (chip ? ' chip' : '') + (e.matches('.fin') ? ' round' : ''); if (H.hidden) H.hidden = false; if (css !== was) H.style.cssText = was = css; if (H.className !== cls) H.className = cls; this._hereRaf = requestAnimationFrame(step);
    }; step();
  }
  /** a steering arrow goes down: the second of two quick taps on the same side is a spin */
  _press(dir, e, n = 0) { if (this.tapsOf[n].press(dir, e.timeStamp, this.settings.autodrive !== false)) this._fire('spin', dir, n); }
  _steer() {
    const D = [...this.padSteer]; for (const k of this.keys) D[this._who(k)] = k === 'ArrowLeft' || k === 'KeyA' ? -1 : 1; for (const v of this.touches.values()) if (v === 1 || v === -1) D[0] = v; // the newest press wins
    const held = [...this.touches.values()].includes('boost'); if (!held && this._boostTouch) for (const q of this.d.sides) q.boost.classList.remove('down'); this._boostTouch = held;
    D.forEach((d, n) => { if (d === this.dirs[n]) return; this.dirs[n] = d; if (!n) { this.d.sl.classList.toggle('on', d < 0); this.d.sr.classList.toggle('on', d > 0); } this._fire('steer', d, n); });
  }
  _release() { if ([...this.touches.values()].includes('hose')) this._hoseOff(); if (this.crew) for (const n of [0, 1]) this._fire('hold', false, n); for (const t of this.tapsOf) t.reset(); this.keys.clear(); this.touches.clear(); this._steer(); for (const q of this.d.sides) { q.boost.classList.remove('down'); q.tool.classList.remove('down'); } this.press?.b.classList.remove('down'); this.press = null; }
  _boost(n = 0) { const b = this.d.sides[n][n === this.helper ? 'tool' : 'boost']; b.classList.add('down'); this._fire('boost', n); }
  _siren(n = 0) { if (this.crew) return this._fire('siren', n); const b = this.d.sides[n].siren; if (b.hidden) return; b.classList.remove('kick'); void b.offsetWidth; b.classList.add('kick'); this._fire('siren', n); }
  /** race screen: does this car have lights and a siren, and are they on? */
  setSiren(has, on, n = 0) { const b = this.d.sides[n].siren; b.hidden = !has; this.d.sides[n].el.classList.toggle('nosiren', !has); b.classList.toggle('on', !!on); b.setAttribute('aria-pressed', !!on); }
  /** two players: whose side is whose, as the keys that drive it, for a few seconds */
  cue(sec = 4) { clearTimeout(this.cueT); this.d.hud.classList.toggle('cue', this.two); if (this.two) this.cueT = setTimeout(() => this.d.hud.classList.remove('cue'), sec * 1000); }
  /** the picker: player n's next or previous car; the next color */
  _swap(n, way) { const m = this.look(n), k = this.cars.findIndex(c => c.id === m.carId), N = this.cars.length; m.carId = this.cars[(k + way + N) % N].id; this._usePaint(n); this._snd('select'); const e = this.$(`.pk.n${n} ${way > 0 ? '.ar' : '.al'}`); e.classList.remove('nudge'); void e.offsetWidth; e.classList.add('nudge'); this._garage(); }
  _repaint(n, way) { const m = this.look(n), N = this.colors.length, k = this.colors.findIndex(c => c.hex === m.color); m.color = this.colors[(k + way + N) % N].hex; this._keep(n); this._snd('click'); this._garage(); }
  _pause() { if (this.screen !== 'hud') return; this._snd('click'); this.showPause(); this._fire('pause'); }
  _set(k, v) { this.settings[k] = v; this._save(); this._sync(); if (k === 'rumble') { this.pads.rumbling = v; this.pads.rumble(0, 'boost'); } this._fire('setting', k, v); }
  /** have the loading screen's photo ready before GO is pressed */
  _photo() { const u = shotUrl(this.level.id, true); if (u) (this._pre ??= new Image()).src = u; }
  _garage() { this._photo(); this._save(); this._sync(); this._fire('garage', this.choice); }
  _level(i) { this.state.levelId = this.levels[i].id; this._snd('select'); this._garage(); this._center(true); }
  /** slide the track row so the chosen one is in the middle */
  _center(smooth, t) { const r = this.$('.tracks'); t ??= r.children[this.levels.indexOf(this.level)]; if (!t || !r.clientWidth) return; r.scrollTo({ left: t.offsetLeft - r.offsetLeft - (r.clientWidth - t.offsetWidth) / 2, behavior: smooth && !matchMedia('(prefers-reduced-motion:reduce)').matches ? 'smooth' : 'instant' }); this._edges(); }
  /** fade whichever end of the row has more tracks */
  _edges() { const r = this.$('.tracks'); r.classList.toggle('more-l', r.scrollLeft > 8); r.classList.toggle('more-r', r.scrollLeft < r.scrollWidth - r.clientWidth - 8); }
  _race() { this._snd('select'); this._save(); this._sync(); this.showLoading(0); this._fire('race', this.choice); }
  _act(a, b) {
    const s = this.state, i = +b?.dataset.i, now = performance.now();
    if (['go', 'gotwo', 'again', 'nexttrack', 'home', 'quit', 'restart', 'resume', 'join', 'leave'].includes(a)) { if (now < (this.quiet ?? 0)) return; this.quiet = now + 450; }
    switch (a) {
      case 'prev': case 'next': { if (this.fire) return; const n = this.cars.length, k = this.cars.findIndex(c => c.id === s.carId); s.carId = this.cars[(k + (a === 'next' ? 1 : n - 1)) % n].id; this._usePaint(); this._snd('select'); const e = this.$(a === 'next' ? '.ar' : '.al'); e.classList.remove('nudge'); void e.offsetWidth; e.classList.add('nudge'); return this._garage(); }
      case 'class': { const k = this.classes[i].id; if (this.cars.find(c => c.id === s.carId)?.cls === k) { this._snd('click'); return; } s.carId = this.lastCar[k] ?? this.cars.find(c => c.cls === k).id; this._usePaint(); this._snd('select'); return this._garage(); }
      case 'paint': s.color = this.colors[i].hex; this._keep(); this._snd('click'); return this._garage();
      case 'finish': s.finish = this.finishes[i]; this._keep(); this._snd('click'); return this._garage();
      case 'police': if (s.mode === 'police') { b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); return this._fire('testSiren'); } s.police = !s.police; this._keep(); this._snd('select'); return this._garage();
      case 'trysiren': return this._fire('testSiren');
      case 'mode': if (s.mode === b.dataset.k) return this._snd('click'); this._mode(b.dataset.k); this._snd('select'); return this._garage();
      case 'customize': this._snd('select'); this._sync(); return this._show('custom');
      case 'done': this._snd('click'); this._show('menu'); this._center(); if (this.keysOn) this.$('.cust').focus({ preventScroll: true }); return;
      case 'level': return this._level(i);
      case 'go': this.two = false; return this._race();
      // two players: the picker, and joining or leaving in the middle of a race
      case 'pair': if (!this.canTwo) return; this.two = true; this._snd('select'); this._show('pick'); return this._garage();
      case 'one': this.two = false; this._snd('click'); this._show('menu'); this._garage(); this._center(); if (this.keysOn) this.$('.deck .pair').focus({ preventScroll: true }); return;
      case 'gotwo': this.two = true; return this._race();
      case 'share': return this._share();
      case 'pprev': case 'pnext': return this._swap(+b.dataset.n, a === 'pnext' ? 1 : -1);
      case 'ppaint': { const n = +b.dataset.n; this.look(n).color = this.colors[i].hex; this._keep(n); this._snd('click'); return this._garage(); }
      case 'pclass': { const n = +b.dataset.n, k = this.classes[i].id, m = this.look(n); if (this.cars.find(c => c.id === m.carId)?.cls === k) return this._snd('click'); m.carId = this.last2[n][k] ?? this.cars.find(c => c.cls === k).id; this._usePaint(n); this._snd('select'); return this._garage(); }
      case 'join': if (!this.canTwo) return; this.two = true; this._save(); this._sync(); this._snd('select'); this.showHUD(); this.cue(); return this._fire('join', this.choice);
      case 'leave': { const n = +b.dataset.n; if (!n && !this.crew) { const { carId, color, finish, police } = this.state; Object.assign(this.state, this.mate); Object.assign(this.mate, { carId, color, finish, police }); [this.paint, this.paint2] = [this.paint2, this.paint]; } /* whoever stays keeps the car they are in */ this.two = false; this._save(); this._sync(); this._snd('click'); this.showHUD(); return this._fire('leave', n, this.choice); }
      case 'nexttrack': s.levelId = this.nextLevel.id; return this._race();
      case 'again': case 'restart': this._snd('select'); this.showHUD(); return this._fire('restart');
      case 'home': case 'quit': this._snd('click'); this.two = false; this.showMenu(); return this._fire('quit');
      case 'resume': this._snd('click'); this.showHUD(); return this._fire('resume');
      case 'driver': { const v = !this.settings.autodrive; this._set('alwaysWin', v); this._set('autodrive', v); return this._snd('select'); }
      case 'settings': this._snd('click'); this.d.sheet.hidden = false; this.d.menu.inert = this.d.pause.inert = true; this._home().focus({ preventScroll: true }); return;
      case 'close': this.$('.name input').blur(); this._snd('click'); this.d.sheet.hidden = true; this.d.menu.inert = this.d.pause.inert = false; (this.keysOn ? this.$(this.screen === 'pause' ? '.gear2' : '.gear') : this._home())?.focus({ preventScroll: true }); return;
      case 'toggle': this._set(b.dataset.k, !this.settings[b.dataset.k]); return this._snd('click');
      case 'quality': this._set('quality', b.dataset.k); return this._snd('click');
    }
  }

  /* ---------------- screens ---------------- */
  _show(n) { if (this.screen === n) return; if (this.screen === 'hud') this._release(); this.screen = n; const d = this.d; for (const [k, e] of [['menu', d.menu], ['pick', d.pick], ['hud', d.hud], ['loading', d.load], ['pause', d.pause], ['results', d.res]]) e.hidden = k !== n && !(k === 'hud' && n === 'pause') && !(k === 'menu' && n === 'custom'); d.menu.classList.toggle('cz', n === 'custom'); if (n !== 'results') this._stopConfetti(); if (n !== 'hud' && n !== 'pause') { d.count.hidden = true; d.toasts.textContent = ''; } d.sheet.hidden = true; d.menu.inert = d.pause.inert = false; d.hud.inert = n === 'pause'; this.el.dataset.screen = n; d.pause.classList.toggle('two', this.two); this._roles();
    if (n === 'hud') this.enterFrom = performance.now() + 600; const h = this._home(); if (h) h.focus({ preventScroll: true }); else if (this.el.contains(document.activeElement)) document.activeElement.blur(); if (this.keysOn) this._here(); this.pads.mode = n === 'hud' ? 'race' : n === 'loading' ? 'off' : 'menu'; }
  showMenu() { this._sync(); this._show('menu');  this._center(); this._photo(); }
  /** how the little side-view car is dressed */
  _look(n = 0) { const c = this.cars.find(c => c.id === this.look(n).carId), police = this._police(n); return { police, bar: police || !!c?.siren, sack: this.state.mode === 'outlaw', voice: c?.voice, color: this.look(n).color }; }
  showLoading(frac = 0, text = '') {
    if (this.screen !== 'loading') { this.$('.ld-pic').innerHTML = picture(this.level, true); this.$('.ld-car').innerHTML = (this.two && !this.crew ? [0, 1] : [0]).map(n => sideCar(this.look(n).color, 'sidecar', this._look(n))).join(''); this._show('loading'); }
    const f = clamp(frac), e = this.$('.ld-road'); e.style.setProperty('--f', f.toFixed(3)); if (this.h.lt !== text) this.$('.ld-text').textContent = this.h.lt = text;
  }
  showHUD() { this._show('hud'); }
  /** over: the race is already won, so nobody can join or leave it any more */
  showPause(over) { this.d.pause.classList.toggle('late', !!over); this._show('pause'); }
  showCountdown(n) {
    if (this.screen !== 'hud') this.showHUD(); const d = this.d, go = typeof n !== 'number' || n <= 0, lit = go ? 3 : 4 - Math.min(3, n); clearTimeout(this.cT); d.count.hidden = false; d.count.classList.toggle('isgo', go);
    [...d.count.querySelectorAll('.lamps i')].forEach((e, i) => e.classList.toggle('lit', i < lit)); d.num.innerHTML = (go ? burst('#b8ff2e', '#fff9c8') : '') + lettering(go ? String(n || 'GO!').replace(/^0$/, 'GO!') : n, { palette: go ? 'lime' : 'flame', cls: 'cn', depth: 12 });
    this.cT = setTimeout(() => { d.count.hidden = true; }, go ? 1000 : 1600);
  }
  toast(text, kind = '') {
    const k = String(kind + ' ' + text).toLowerCase(), P = /smash|crash|hit/.test(k) ? ['hot', '#ff9a1f', '#fff0b0'] : /boost|nitro/.test(k) ? ['flame', '#10131f', '#ff5a1f'] : /air|jump|fly/.test(k) ? ['ice', '#ffd60a', '#ffffff'] : /lap|final|last/.test(k) ? ['cream', '#ff4b12', '#ffb01f'] : /1st|first|win|place/.test(k) ? ['gold', '#ff4b12', '#fff1b0'] : ['flame', '#0fc3e8', '#ffffff'];
    const e = document.createElement('div'); e.className = 'toast'; e.style.setProperty('--w', Math.min(1, .5 + String(text).length * .045)); e.innerHTML = burst(P[1], P[2]) + lettering(text, { palette: P[0], cls: 'tw', depth: 12, stroke: 16 });
    const T = this.d.toasts; while (T.children.length) T.firstChild.remove(); T.append(e); setTimeout(() => e.remove(), 1500);
  }
  showResults({ place = 1, time, best, stats, mode = 'race', caught, targets } = {}) {
    const n = Math.max(1, Math.round(place)), fmt = t => { t = Math.max(0, +t); return `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`; };
    const chase = mode !== 'race', mate = this.two && !this.crew ? this._look(1) : null; /* one trophy, both cars, and not a word about who was first */ this.d.res.dataset.mode = mode; this.$('.rs-place').innerHTML = chase ? '' : lettering(n, { palette: ['cream', 'gold', 'silver', 'bronze'][n] ?? 'ice', suffix: ORD(n), depth: 12 }); this.$('.rs-podium').innerHTML = chase ? chaseEnd(mode, { win: n === 1, caught, targets, ...this._look(), mate }) : podium(n, this.state.color, this._look(), mate);
    this.$('.rs-time').innerHTML = Number.isFinite(time) ? icon.watch + `<span>${fmt(time)}</span>` : ''; this.$('.nexttrack .pic').innerHTML = picture(this.nextLevel);
    this.d.res.dataset.place = n; this._show('results'); this.quiet = performance.now() + 900; /* a child still hammering BOOST must not skip the party */ this._confetti();
  }
  /** free area (CSS px) the car should be framed in while the menu is up */
  getStage() { const m = this.d.menu; if (m.hidden) return { x: 0, y: 0, w: innerWidth, h: innerHeight }; if (this.el.classList.contains('hand') && (innerHeight >= innerWidth || innerHeight <= 500)) return this._handStage(m); const L = m.querySelector('.logo').getBoundingClientRect(), D = m.querySelector('.deck').getBoundingClientRect(), C = m.querySelector('.classes')?.getBoundingClientRect(), y = this.screen === 'custom' ? C.bottom : innerWidth > innerHeight * 1.9 ? 0 : innerWidth < innerHeight ? Math.max(L.bottom, C?.bottom ?? 0) : L.bottom * .55; return { x: 0, y, w: innerWidth, h: Math.max(80, D.top - y) }; }
  /** phones, and tablets held upright: the gap between the controls, which the car then fills (`fit`). Upright it is a band above the row with the arrows; sideways it lies between the arrows */
  _handStage(m) {
    const R = s => { const r = m.querySelector(s)?.getBoundingClientRect(); return r?.width ? r : null; }, W = innerWidth, C = R('.classes'), P = R('.plate'), wide = W > innerHeight, cz = this.screen === 'custom', y = Math.max(C?.bottom ?? 0, cz ? 0 : R('.logo')?.bottom ?? 0) + 6;
    if (!wide) return { fit: true, x: 0, y, w: W, h: Math.max(60, m.querySelector('.deck').getBoundingClientRect().top - y) };
    const l = R('.arrow.al')?.right ?? R('.logo')?.left ?? 0, r = Math.min(R('.cust')?.left ?? W, R('.arrow.ar')?.left ?? W), low = R('.arrow.al')?.top ?? W, b = cz ? low : P?.top ?? R('.tracks').top + 10; return { fit: true, x: cz ? l - 60 : l, y, w: Math.max(80, cz ? r - l + 120 : r - l), h: Math.max(60, b - y - 4) };
  }

  _confetti() {
    this._stopConfetti(); if (this.calm.matches) return; const c = this.$('.confetti'), g = c.getContext('2d'), k = Math.min(1.5, devicePixelRatio || 1), W = c.width = innerWidth * k, H = c.height = innerHeight * k, C = ['#ffd60a', '#ff4b12', '#19c3ff', '#7be01f', '#ff4fa0', '#fff6e0', this.state.color];
    const mk = (i, first) => ({ x: first ? (i % 2 ? W * .02 : W * .98) : Math.random() * W, y: first ? H * .8 : -30, vx: first ? (i % 2 ? 1 : -1) * (.25 + Math.random() * .8) * W : (Math.random() - .5) * W * .08, vy: first ? -(.7 + Math.random() * .9) * H : H * (.12 + Math.random() * .16), s: (7 + Math.random() * 10) * k * Math.min(1.3, innerHeight / 600), r: Math.random() * 6.3, w: (Math.random() - .5) * 9, f: Math.random() * 6.3, c: C[i % C.length], round: i % 5 === 0 });
    const P = Array.from({ length: 130 }, (_, i) => mk(i, true)); let last = performance.now();
    const step = t => { const dt = Math.min(.04, (t - last) / 1000); last = t; g.clearRect(0, 0, W, H); P.forEach((p, i) => { p.vy += (H * .28 - p.vy) * dt * 1.7; p.vx *= 1 - dt * 1.5; p.x += (p.vx + Math.sin(t / 500 + p.f) * 24 * k) * dt; p.y += p.vy * dt; p.r += p.w * dt; if (p.y > H + 40) P[i] = mk(i); const sq = Math.cos(t / 140 + p.f); g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, Math.abs(sq) < .15 ? .15 : sq); g.fillStyle = p.c; if (p.round) { g.beginPath(); g.arc(0, 0, p.s * .5, 0, 6.3); g.fill(); } else g.fillRect(-p.s * .5, -p.s * .32, p.s, p.s * .64); g.restore(); }); this.raf = requestAnimationFrame(step); };
    this.raf = requestAnimationFrame(step);
  }
  _stopConfetti() { if (this.raf) cancelAnimationFrame(this.raf); this.raf = 0; }

  /* ---------------- 60 Hz: write only what changed ---------------- */
  updateHUD(o) {
    const h = this.h, d = this.d, left = o.left ?? null; if (o.mode !== h.mode) h.left0 = undefined;
    if (left !== h.left0) { if (left == null || h.left0 == null || left > h.left0) { d.left.innerHTML = left ? `<i>${icon[o.mode === 'fire' ? 'blaze' : 'sack']}</i>`.repeat(left) : ''; } else for (const e of [...d.left.children].filter(e => !e.matches('.bye')).slice(left)) { e.classList.add('bye'); setTimeout(() => e.remove(), 700); } h.left0 = left; d.left.setAttribute('aria-label', `${left} left to ${o.mode === 'fire' ? 'put out' : 'catch'}`); } // one picture for each bad guy still out there
    if (o.mode !== h.mode) { h.mode = o.mode; d.hud.dataset.mode = o.mode ?? 'race'; }
    if (o.place != null && o.place !== h.place) { const better = h.place && o.place < h.place; h.place = o.place; d.place.innerHTML = lettering(o.place, { palette: ['cream', 'gold', 'silver', 'bronze'][o.place] ?? 'cream', suffix: ORD(o.place) }); d.place.classList.remove('up'); if (better) { void d.place.offsetWidth; d.place.classList.add('up'); } }
    if (o.lap != null) { const v = Math.min(Math.max(1, o.lap), o.laps ?? 99) + (o.laps ? '/' + o.laps : ''); if (v !== h.lap) { h.lap = v; d.lap.innerHTML = lettering(v, { palette: 'cream', depth: 5, stroke: 10 }); } }
    if (o.sides) o.sides.forEach((q, n) => this._sideHUD(n, q)); else this._sideHUD(0, o);
  }
  /** one player's bottle, and the streaks at the edges while it burns. boosts = 0-3 with thirds: each third is one nitrous bottle */
  _sideHUD(n, o) {
    const h = this.hs[n], act = !!o.boostActive; if (o.boosts != null) this.bottles[n].feed(Math.round(clamp(o.boosts, 0, 3) * PER), act, clamp(o.boostLeft ?? 1)); if (act !== h.act) { h.act = act; this.d.sides[n].el.classList.toggle('boosting', act); }
  }
  /** player n just earned some nitrous bottles, at x, y on the page: they fly from there into that player's bottle. Only the picture: the count comes from updateHUD */
  gain(n, amount, x, y) { this.bottles[n]?.gain(amount, x, y); }
  /** a new race, or somebody joined or left: show the next count as it is, without a fuss */
  fresh() { for (const b of this.bottles) b.hud = -1; this.moved = true; }
}
for (const part of [crewUI, padUI]) Object.defineProperties(UI.prototype, Object.getOwnPropertyDescriptors(part));
export default UI;
