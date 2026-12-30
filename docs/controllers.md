# Controllers

`game/js/ui/pad.js` reads game controllers and turns them into plain actions for a player. It is finished and tested on its own, but **not plugged into the game yet**: see [Plugging it in](#plugging-it-in).

| | In a race | In menus |
|---|---|---|
| Left stick or D-pad | Steers | Moves the highlight; repeats when held |
| A (the bottom button) | Boost | Choose |
| Right trigger | Boost | |
| B (the right button) | | Back |
| X (the left button) | Lights and siren | |
| Shoulder buttons, or two quick flicks of the stick or D-pad | Spin | |
| Menu | Pause | Back, so it also ends a pause |

Buttons go by **position**. To change what one does, edit `BUTTONS` at the top of `pad.js`. The dead zone, steering curve, flick times, repeat speed and rumble strengths are just below it.

## Which address to use at home

**The plain http address works.** `npm run lan` and `http://<computer>:8080` from another computer is fine for controllers in current Chrome, Edge, Firefox and Safari. No certificate or browser setting is needed.

The idea that controllers need https is out of date:

| Browser | Needs https? | Source |
|---|---|---|
| Chrome, Edge | No. It was planned and never switched on. Chrome only counts such pages | [`navigator_gamepad.idl`](https://chromium.googlesource.com/chromium/src/+/main/third_party/blink/renderer/modules/gamepad/navigator_gamepad.idl) has no secure-page rule; `RestrictGamepadAccess` in [`runtime_enabled_features.json5`](https://chromium.googlesource.com/chromium/src/+/main/third_party/blink/renderer/platform/runtime_enabled_features.json5) is still "experimental" |
| Firefox 125 and later | No. The rule was removed | [Bug 1870037](https://bugzilla.mozilla.org/show_bug.cgi?id=1870037), [`Navigator.webidl`](https://github.com/mozilla-firefox/firefox/blob/main/dom/webidl/Navigator.webidl) |
| Firefox 91 to 124 | **Yes** | [Bug 1704005](https://bugzilla.mozilla.org/show_bug.cgi?id=1704005) |
| Safari | No | [`Navigator+Gamepad.idl`](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/Modules/gamepad/Navigator%2BGamepad.idl) |

The standard's authors [closed the question](https://github.com/w3c/gamepad/issues/145) in February 2024. `tools/pad.mjs` also checks it in real Chromium and WebKit, on a plain http page that isn't localhost. Firefox was checked in its source only.

If a browser ever refuses, in this order:
1. On the computer running the game, use `http://localhost:8080`. Browsers [treat localhost as secure](https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts).
2. Use the public game, which is https.
3. In Chrome, check that `chrome://flags/#restrict-gamepad-access` isn't enabled.

A home certificate isn't worth the trouble for this.

### Our own headers
- `tools/build.mjs` writes a `Permissions-Policy` that doesn't mention `gamepad`, and [its default is to allow everyone](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Permissions-Policy/gamepad). So the hosted game isn't blocked. Don't add `gamepad=()`. `wrangler.toml` sets no headers.
- **Embedded pages:** the hosted game can't be embedded at all (`frame-ancestors 'none'`). A copy of the game inside another site's frame gets controllers by default in the current Chrome and WebKit source, unless that site forbids it. For a frame we write ourselves, add `allow="gamepad"`, which older browsers wanted. The frame has to be clicked first.
- If a page does forbid controllers, `pads.blocked` becomes true and the game carries on without them.

## What browsers do with each controller

"Standard" means the browser puts every button in the usual place. From the browsers' current source, not from trying each one:

| | Xbox | PlayStation 4 and 5 | Switch Pro |
|---|---|---|---|
| **Chrome, Edge** (Mac, Windows, Linux) | Standard | Standard | Standard |
| **Safari** (Mac) | Standard | Standard | Standard if macOS supports it |
| **Firefox, Mac** | Standard for most. The newer Bluetooth firmware of the One S, Adaptive and Elite 2 (product codes 0b20 to 0b22) isn't in its list, so it arrives raw | Standard, except the Access controller | Marked standard, but its code sends every stick direction to left-right and drops the D-pad. **Use Chrome or Safari** |
| **Firefox, Windows** | Standard | Standard | As on Mac |
| **Firefox, Linux** | Standard | Standard | Usually standard, from the Linux driver |

Sources: Chrome [Mac](https://chromium.googlesource.com/chromium/src/+/main/device/gamepad/gamepad_standard_mappings_mac.mm), [Windows](https://chromium.googlesource.com/chromium/src/+/main/device/gamepad/gamepad_standard_mappings_win.cc), [Linux](https://chromium.googlesource.com/chromium/src/+/main/device/gamepad/gamepad_standard_mappings_linux.cc); Firefox [layouts](https://github.com/mozilla-firefox/firefox/blob/main/dom/gamepad/GamepadRemapping.cpp), [Mac](https://github.com/mozilla-firefox/firefox/blob/main/dom/gamepad/cocoa/CocoaGamepad.cpp), [Windows](https://github.com/mozilla-firefox/firefox/blob/main/dom/gamepad/windows/WindowsGamepad.cpp), [Linux](https://github.com/mozilla-firefox/firefox/blob/main/dom/gamepad/linux/LinuxGamepad.cpp); Safari [`GameControllerGamepad.mm`](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/platform/gamepad/cocoa/GameControllerGamepad.mm); the [standard layout](https://w3c.github.io/gamepad/#remapping).

**Raw controllers.** For a pad the browser doesn't know, `pad.js` guesses by maker (Xbox by Bluetooth, older Xbox, PlayStation, Switch), else assumes the usual order. It works out a D-pad that arrives as a slider. The stick, D-pad and four main buttons matter most; the triggers of a raw Xbox pad are left out, so boost with A.

**Pairing with a Mac:** hold the controller's Connect button, then choose it in Bluetooth settings. Apple [lists the supported models](https://support.apple.com/en-us/111101).

**Rumble:** Chrome and Edge, and Safari on Mac. Not Firefox, iPhone or iPad ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Gamepad/vibrationActuator)). Nothing lasts over 200 ms, with a quarter-second rest after each. `pads.rumbling = false` turns it all off.

**Sound:** browsers stay silent until the player does something. In Chrome a controller button counts. In WebKit's source only the moment the controller appears does. Hence the `gamepadconnected` line in `main.js` below.

## How it behaves

- **Asleep without a controller:** after one look at the start it does nothing until the browser says one has appeared.
- **The first press only says hello.** Browsers hide a controller until a button is pressed. That press gives the pad its seat and shows the highlight, and nothing else.
- **Seats:** the first pad is player one, the second player two. In a one-player game every pad drives player one. `pads.keyboard = 0` keeps the first seat for the keyboard.
- **Losing a pad:** the wheels straighten at once. If it isn't back in a quarter of a second, the race pauses, but only if it was the pad that player used last. It gets its old seat back without a press. Two identical pads are told apart by their place in the browser's list.
- **Held buttons don't carry over** from a menu to the race or back.
- **Spins:** a flick has to go from the middle to past three quarters in about 50 ms, twice. While the car drives itself slower ones count too.

## Plugging it in

Written for the two-player version, where `_fire('steer', x, n)`, `_boost(n)`, `_siren(n)`, `tapsOf[n]` and `two` exist. These lines were tried on a copy of it with pretend pads, except the `gamepadconnected` one for sound. Race rules need no change: `setSteer` already takes values between -1 and 1.

### `ui.js`

At the top:
<!-- import -->
```js
import { Pads, padCell } from './pad.js';
```
In the constructor, right after `this._build(); this._bind();`:
<!-- make -->
```js
this.padSteer = [0, 0]; this.pads = new Pads({ easy: () => this.settings.autodrive !== false, act: (n, what, v) => this._pad(n, what, v), join: n => { this._padOn(n); if (this.screen !== 'hud') this._keysOn(true); } }); this.pads.rumbling = this.settings.rumble;
```
Replace `_who` with these. With one pad, every key belongs to the other player:
<!-- methods -->
```js
  _who(code) { if (!this.two) return 0; const a = this.pads.has(0), b = this.pads.has(1); return a !== b ? (a ? 1 : 0) : code.startsWith('Arrow') ? 1 : 0; }
  /** once a frame, from main.js */
  frame(now) { this.pads.players = this.two ? 2 : 1; this.pads.poll(now); }
  /** the controls list shows pad buttons once a pad is used, keys again once a key is */
  _padOn(n) { if (this.el.classList.contains('pad-on')) return; this.el.classList.add('pad-on'); for (const e of this.el.querySelectorAll('.cp')) e.innerHTML = padCell(e.dataset.row, this.pads.kind(n)); }
  _padOff(n) { this.pads.elsewhere(n); this.el.classList.remove('pad-on'); }
  /** player n did something on a controller */
  _pad(n, what, v) {
    this._padOn(n); if (what === 'steer') { this.padSteer[n] = v; return this._steer(); }
    if (this.screen === 'hud') {
      if (what === 'spin') this._fire('spin', v, n); else if (what === 'boost') { this._boost(n); setTimeout(() => this.d.sides[n].boost.classList.remove('down'), 150); }
      else if (what === 'siren') this._siren(n); else if (what === 'pause') { this._keysOn(true); this._pause(); } return;
    }
    const scope = this._scope(); if (!scope) return; if (scope === this.d.pick && what === 'move') return v === 'l' || v === 'r' ? this._swap(n, v === 'l' ? -1 : 1) : this._repaint(n, v === 'u' ? -1 : 1);
    const seen = this.keysOn, home = this._home(), at = scope.contains(document.activeElement) ? document.activeElement : home; this._keysOn(true);
    if (what === 'move') this._move(at, v); else if (what === 'choose') { if (seen || at === home) at.click(); }
    else if (what === 'back') { const to = scope === this.d.sheet ? 'close' : { pause: 'resume', custom: 'done', pick: 'one', results: 'home' }[this.screen]; if (to) this._act(to); else home.focus({ preventScroll: true }); }
  }
```
At the end of `_show(n)`:
<!-- show -->
```js
if (this.pads) this.pads.mode = n === 'hud' ? 'race' : n === 'loading' ? 'off' : 'menu';
```
Small changes:

| Where | Change |
|---|---|
| `_steer()` | `const D = [0, 0];` becomes `const D = [...this.padSteer];` |
| `keydown`, right after `const c = e.code;` | add `this._padOff(this._who(c));` |
| `DEFAULTS` | add `rumble: true` |
| the settings list, after Music | add `['rumble', 'Controller rumble', '']` |
| `_set(k, v)` | add `if (k === 'rumble') this.pads.rumbling = v;` |
| `controls()`, at the end of each row | add `<span class="cp" data-row="${i}"></span>` before `</li>` |

### `ui.css`
<!-- css -->
```css
.hr-ui .cp{display:none;gap:4px}.hr-ui.pad-on .cp{display:flex}.hr-ui.pad-on .controls>ul .ck,.hr-ui.pad-on .controls>ul .ct{display:none}.hr-ui .cp svg{display:block;width:32px}
```

### `main.js`

| Where | Change |
|---|---|
| `tick(now)`, before anything that can return early | add `ui.frame(now);` |
| after `ui` is made | add `addEventListener('gamepadconnected', () => audio.unlock());` |

First line of `onEvent(n, d, m = 0)`:
<!-- rumble -->
```js
  const feel = { boost: 'boost', land: 'land', bump: 'bump', smash: 'bump', catch: 'bump' }[n]; if (feel) ui.pads.rumble(m, feel);
```

Afterwards run `tools/keys.mjs`, `tools/pad.mjs` and the two-player tests, then add the new files to the lists in AGENTS.md and CONTRACT.md. The privacy page needs no change: nothing about a controller is stored or sent.

## Testing

`node tools/pad.mjs <url of your own server>` uses pretend controllers in Chromium and WebKit. Accidental spins, over about 22 minutes of pretend driving each:

| Driver | You steer | Car drives itself |
|---|---|---|
| Steers in proportion (calm adult, keen child) | 0 | 0 |
| Weaves, always to the rim and back | 1.4 a minute | 2.1 a minute |
| Twitchy, jabs to the rim | 1.4 a minute | 1.4 a minute |

A row of jabs to the rim is the same movement as a double flick, so the last two can't be zero. The keyboard's figure for them is 0.85 a minute when steering yourself.

### Trying a real one
1. Pair the controller and start the game's server: `npm start`.
2. Open `http://localhost:5180/js/ui/dev/pad.html` in Chrome (use your server's port).
3. Press any button. The page shows the raw buttons and sticks, and what the game would do.

**Only a real controller can prove:**
- that this controller, on this computer, is recognized and has its buttons in the right places
- how the stick rests, and whether the dead zone and curve feel right to small hands
- whether real thumbs' flicks are understood, and how often ordinary play sets one off
- that rumble is gentle, and that Bluetooth adds no annoying delay
- what happens when it falls asleep, runs flat or reconnects, and that the browser reports it
- that sound starts when a controller is the first thing touched
- Firefox, and Safari itself: the tests use WebKit's engine, not Safari
