// From the title to the race, one question at a time: how many play, which game, which vehicle, which track. Mixed into UI, so `this` is the UI.
//   ui.step = 'title' | 'players' | 'game' | 'car' | 'track', while ui.screen is 'menu' ('custom' is the paint drawer over 'car', 'pick' is 'car' for two people)
// Tapping a card answers the question and moves on. The trail along the top shows the answers so far; tapping one goes back to it.
import { icon, classIcon, modeIcon, driverIcon, pairIcon, sideCar, picture } from './art.js'; import { lettering, logo } from './letters.js'; import { film, cut } from './clips.js'; import { shareSwitch } from './crew.js';
/** the four games: [id, title, what you do, the same for two people, colors of the title] */
export const MODES = [['race', 'RACE', 'Be first across the finish line.', 0, 'gold'], ['police', 'POLICE', 'You are the police. Catch all the bad guys!', 0, 'ice'], ['outlaw', 'OUTLAWS', 'You are on the run. Get away from the police!', 0, 'hot'], ['fire', 'FIRE', 'Drive the fire truck and put out every fire.', 'One drives the fire truck, one sprays the water.', 'flame']];
/** one line about each track */
const SAY = { coast: 'A sunny island, a big bridge and a leaping whale', neon: 'A glowing city at night, with a dragon in the sky', canyon: 'Volcanoes, lava jumps and a giant T. rex', muertos: 'Marigolds, sugar skulls and glowing streets', west: 'A steam train, cowboys and bandits', space: 'Race around a space station while rockets launch', reef: 'An undersea city with a giant octopus', snow: 'Northern lights and a waving yeti', site: 'Tunnels, diggers and a wrecking ball', stadium: 'Mud, monster trucks and a cheering crowd', germany: 'Giant pretzels, a ketchup arch and one very long sausage', america: 'Mount Rushmore in sunglasses, and so many eagles', texas: 'Longhorns, oil derricks and a football stadium' };
const TIPS = ['Tap left, left or right, right to spin around!', 'Bump a car while you boost and send it flying!', 'Land a trick off a jump to fill your bottle!'];
const NAMES = { players: 'Players', game: 'Game', car: 'Vehicle', track: 'Track' }, words = (t, palette = 'cream') => lettering(t, { palette, depth: 10 }), arrows = `<span class="fwd">${icon.right}${icon.right}</span>`;

/** everything of the menu but the two-player picker */
export const menuHTML = (ui, { btn, esc, SWATCH }) => `
<section class="scr menu" hidden><div class="back-film"></div><div class="shade"></div><div class="swipe"></div>
  <div class="step title">${logo(ui.fullTitle)}
    ${btn('driver', 'driver', 'Drive for me: the car drives itself and always wins', `<span class="robot">${driverIcon.robot}</span><span class="hands">${driverIcon.hands}</span><b class="says"></b>`, 'role="switch"')}
    ${btn('gear', 'settings', 'Settings for grown-ups', icon.gear)}
    <div class="acts">${btn('same', 'same', 'Same again', '<span class="th"></span><span class="tx"><b>Same again</b><small></small></span>')}${btn('play hot', 'play', 'Play', words('PLAY'))}</div></div>
  <div class="step players"><h1>${words("WHO'S PLAYING?", 'gold')}</h1><div class="cards">
    ${btn('tile', 'seats', 'One player', `<span class="fr" data-f="one"></span><span class="tx">${words('1 PLAYER')}<p>Just you.</p></span>`, 'data-n="1"')}
    ${btn('tile', 'seats', 'Two players, side by side', `<span class="fr"><img src="${(globalThis.SHOT_BASE ?? '') + 'img/two_s.webp'}" alt=""></span><span class="tx">${words('2 PLAYERS')}<p>Same team, side by side, on one screen.</p></span>`, 'data-n="2"')}</div></div>
  <div class="step game"><h1>${words('PICK A GAME', 'gold')}</h1><div class="cards modes" role="group" aria-label="Game">${MODES.map(([k, t, say, , pal]) => btn('tile mode', 'mode', `${t[0] + t.slice(1).toLowerCase()}: ${say}`, `<span class="fr"></span><span class="mi">${modeIcon[k]}</span><span class="tx">${words(t, pal)}<p></p></span>`, `data-k="${k}"`)).join('')}</div></div>
  <div class="step car">${btn('stage', 'totrack', 'This one! Next: pick a track. Left and right change the vehicle', '')}
    <div class="classes" role="group" aria-label="Kind of vehicle">${ui.classes.map((k, i) => btn('cls', 'class', k.name, classIcon[k.id] ?? esc(k.name), `data-i="${i}"`)).join('')}</div>
    ${btn('arrow al', 'prev', 'Previous vehicle', icon.left)}${btn('arrow ar', 'next', 'Next vehicle', icon.right)}
    <div class="foot"><div class="plate"><div class="carname"></div><p></p></div>${btn('cust', 'customize', 'Paint and change the vehicle', `${icon.paint}<b>Paint</b>`)}${btn('fore hot', 'totrack', 'Next: pick a track', words('NEXT') + arrows)}</div>
    <div class="drawer"><div class="blobs">${ui.colors.map((c, i) => btn('blob', 'paint', c.name, `<i style="--c:${esc(c.hex)}"></i>`, `data-i="${i}"`)).join('')}</div>
      <div class="fins">${ui.finishes.map((f, i) => btn('fin f-' + (SWATCH[f] ?? 'gloss'), 'finish', f, '<i></i>', `data-i="${i}"`)).join('')}</div>
      <div class="extras">${btn('pol', 'police', 'Police version', icon.bar, 'role="switch"')}${btn('try', 'trysiren', 'Try the siren', icon.siren)}${btn('done', 'done', 'Done', icon.tick)}</div></div></div>
  <div class="step track-step"><div class="tname"></div><div class="tracks">${ui.levels.map((l, i) => btn('track', 'level', l.name, `<span class="pic">${picture(l)}</span>`, `data-i="${i}"`)).join('')}</div>${btn('go hot', 'go', 'Go! Start the race', words('GO!') + arrows)}</div>
</section>`;
/** two people choose their vehicles, each on their own half */
export const pickHTML = (ui, { btn, esc, cap, KEYS4, cluster }) => `
<section class="scr pick" hidden><div class="shade"></div><i class="split"></i>
  ${[0, 1].map(n => `<div class="pk n${n}" data-n="${n}" role="group" aria-label="${n ? 'Right' : 'Left'} player's vehicle">
    <div class="pkinds">${ui.classes.map((k, i) => btn('cls', 'pclass', k.name, classIcon[k.id] ?? esc(k.name), `data-i="${i}" data-n="${n}"`)).join('')}</div>
    ${btn('arrow al', 'pprev', 'Previous vehicle', icon.left + cap(KEYS4[n][1]), `data-n="${n}"`)}${btn('arrow ar', 'pnext', 'Next vehicle', icon.right + cap(KEYS4[n][3]), `data-n="${n}"`)}
    <div class="pname"></div><div class="ppaint"><span class="pcap">${cap(KEYS4[n][0])}${cap(KEYS4[n][2])}</span>${ui.colors.map((c, i) => btn('blob', 'ppaint', c.name, `<i style="--c:${esc(c.hex)}"></i>`, `data-i="${i}" data-n="${n}"`)).join('')}</div></div>`).join('')}
  <div class="jobs">${cluster(0)}${cluster(1)}</div>${shareSwitch}${btn('fore hot', 'totrack', 'Next: pick a track', words('NEXT') + arrows)}</section>`;
export const barHTML = ({ btn, cap }) => `<nav class="bar" aria-label="Steps" hidden>${btn('back', 'back', 'Back', icon.left + cap('Esc'))}<div class="trail"></div></nav>`;
export const loadHTML = `<section class="scr loading" hidden><div class="ld-pic"></div><div class="ld-shade"></div><div class="ld-name"></div><div class="ld-road"><i class="ld-fill"></i><canvas class="ld-fire" width="270" height="110"></canvas><span class="ld-car"></span></div><p class="ld-tip"></p></section>`;

export const flowUI = {
  get steps() { return this.canTwo ? ['players', 'game', 'car', 'track'] : ['game', 'car', 'track']; },
  /** is the garage behind something that hides it? Then it needn't be drawn */
  get covered() { return this.screen === 'menu' && this.step !== 'car'; },
  /** go to a step */
  _go(k) {
    if (k !== 'title' && k !== 'players' && !this.canTwo) this.two = false; const duo = k === 'car' && this.two; this.step = k; this.screen = this.screen === 'menu' || this.screen === 'custom' || this.screen === 'pick' ? '' : this.screen; // so _show starts afresh
    if (k === 'car') this._garage(); this._show(duo ? 'pick' : 'menu'); if (k === 'track') this._center();
  },
  _back() {
    if (this.screen === 'custom') return this._act('done'); const all = this.steps, i = all.indexOf(this.step); if (this.step === 'title') return this._home()?.focus({ preventScroll: true }); this._snd('click'); this._go(i > 0 ? all[i - 1] : 'title');
  },
  /** show what belongs to this step; called by _show */
  _stepShown() {
    const menu = this.screen === 'menu' || this.screen === 'custom', on = menu || this.screen === 'pick', M = this.d.menu; M.dataset.step = this.step; for (const e of M.querySelectorAll(':scope>.step')) e.hidden = !e.classList.contains({ track: 'track-step' }[this.step] ?? this.step);
    this.d.bar.hidden = !on || this.step === 'title' || this.screen === 'custom'; if (on) { this._words(); this._trail(); } if (!menu || this.shown !== this.step) cut(M); if (this.screen !== 'loading') cut(this.d.load); this.shown = menu ? this.step : ''; if (menu) this._films();
  },
  _films(wait = 0) {
    const $ = s => this.$(s), L = this.state.levelId, F = $('.back-film'); if (this.step === 'car') return; film(F, L, { wait: this.step === 'title' || this.step === 'track' ? wait : 1e9 });
    if (this.step === 'players') film($('.fr[data-f]'), L, { wait }); if (this.step === 'game') for (const e of this.el.querySelectorAll('.mode')) film(e.firstElementChild, e.dataset.k === 'race' ? L : e.dataset.k, { big: false, wait });
  },
  /** the texts that depend on what is chosen */
  _words() {
    const s = this.state, L = this.level, put = (e, h) => { if (e.was !== h) e.innerHTML = e.was = h; }, $ = q => this.$(q), c = this.car, a = this.settings.autodrive;
    $('.says').textContent = a ? 'Drives for me' : "I'll drive"; const duo = this.lastTwo && this.canTwo; put($('.same .th'), picture(L)); put($('.same small'), `${c.name}${duo && !this.shared ? ' + ' + this.cars.find(k => k.id === this.mate.carId).name : ''}<br>${L.name}`);
    put($('.carname'), words(c.name.toUpperCase())); put($('.plate p'), this.fire ? 'Fire is always the fire truck' : c.tagline ?? ''); put($('.tname'), words(L.name.toUpperCase(), 'gold') + `<p>${SAY[L.id] ?? ''}</p>`);
    for (const e of this.el.querySelectorAll('.mode')) { const m = MODES.find(m => m[0] === e.dataset.k); e.querySelector('p').textContent = this.two && m[3] || m[2]; } this.el.querySelectorAll('.players .tile').forEach((e, i) => e.classList.toggle('on', !!i === !!(this.two || this.step === 'title' && this.lastTwo)));
    this.el.querySelectorAll('.pname').forEach((e, n) => put(e, words(this.cars.find(k => k.id === this.look(n).carId).name.toUpperCase())));
  },
  _trail() {
    const s = this.state, all = this.steps, at = all.indexOf(this.step), pic = { players: () => pairIcon[this.two ? 'two' : 'one'], game: () => modeIcon[s.mode], car: () => sideCar(s.color, 'sidecar', this._look(0)), track: () => '' };
    const h = all.map((k, i) => `${i ? '<i class="dash"></i>' : ''}<button type="button" class="crumb ${i < at ? 'was' : i === at ? 'now' : ''}" data-act="jump" data-k="${k}" aria-label="${NAMES[k]}" ${i === at ? 'aria-current="step"' : ''} ${i < at ? '' : 'disabled'}>${i < at ? `<span class="ic">${pic[k]()}</span>` : `<span>${i + 1}</span><span class="lb">${NAMES[k]}</span>`}</button>`).join(''), T = this.$('.trail'); if (T.was !== h) T.innerHTML = T.was = h;
  },
  /** left and right change the vehicle or the track right away, without moving the highlight. true = done */
  _turn(way, again) {
    const d = way === 'l' ? -1 : way === 'r' ? 1 : 0; if (this.screen !== 'menu' || !d) return this.screen === 'menu' && this.step === 'track'; // nothing above or below GO
    if (this.step === 'track') { const n = this.levels.length; this._level((this.levels.indexOf(this.level) + d + n) % n); return true; }
    if (this.step === 'car' && document.activeElement?.matches('.stage')) { if (!again && !this.fire) this._act(d < 0 ? 'prev' : 'next'); return true; } return false;
  },
  /** the title comes in with a bang, once the intro is over */
  arrive() { const e = this.$('.title'); e.classList.add('slam'); setTimeout(() => e.classList.remove('slam'), 1400); this._films(); },
  _loadStart() {
    film(this.$('.ld-pic'), this.state.levelId); this.$('.ld-name').innerHTML = words(this.level.name.toUpperCase(), 'gold'); this.$('.ld-car').innerHTML = (this.two && !this.crew ? [1, 0] : [0]).map(n => sideCar(this.look(n).color, 'sidecar', this._look(n))).join(''); this.$('.ld-tip').textContent = TIPS[Math.random() * TIPS.length | 0]; this.tail ??= new Tail(this.$('.ld-fire'), this.$('.ld-road')); this.tail.start();
  },
};
/** the fire behind the car on the loading screen; the car glides to where loading has got to */
class Tail {
  constructor(c, road) { this.x = c.getContext('2d'); this.road = road; this.want = 0; }
  start() { this.want = this.at = 0; this.bits = []; this.last = performance.now(); cancelAnimationFrame(this.raf); const f = now => { if (!this.x.canvas.offsetWidth && this.bits.length) return; this.raf = requestAnimationFrame(f); this.draw(Math.min(.05, (now - this.last) / 1000)); this.last = now; }; this.raf = requestAnimationFrame(f); }
  draw(dt) {
    this.at += (Math.max(this.want, .03) - this.at) * Math.min(1, dt * 5); this.road.style.setProperty('--f', this.at.toFixed(4)); const x = this.x, B = this.bits; for (let i = 0; i < 4; i++) B.push({ x: 262, y: 74 + Math.random() * 10, v: 260 + Math.random() * 260, w: (Math.random() - .5) * 34, l: 1 }); x.clearRect(0, 0, 270, 110); x.globalCompositeOperation = 'lighter';
    for (let i = B.length; i--;) { const p = B[i]; p.l -= dt * 2.1; if (p.l <= 0) { B.splice(i, 1); continue; } p.x -= p.v * dt; p.y += (p.w - 14) * dt; const r = 5 + 17 * Math.sin(Math.min(1, p.l) * 2.6), h = p.l > .7 ? '255,240,170' : p.l > .4 ? '255,140,30' : '230,50,10', g = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); g.addColorStop(0, `rgba(${h},${p.l * .5})`); g.addColorStop(1, `rgba(${h},0)`); x.fillStyle = g; x.fillRect(p.x - r, p.y - r, r * 2, r * 2); }
  }
}
