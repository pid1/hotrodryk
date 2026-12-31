# Hot Rodryk: guide for contributors

Read this first, whether you are a person or an AI coding agent. It holds the design principles, the decisions already made, and how work is
checked. [CONTRACT.md](CONTRACT.md) holds the code interfaces (levels, cars, UI, audio). If the two disagree, this file wins; fix the other one.

## What this is

An arcade racer that runs in a browser, made for a young child. It should feel like a big arcade cabinet: huge jumps, boosts, spectacular places.
It exists because the games kids like in this genre are full of purchases and pressure. This one has none.
The rules below follow from [Quiet Software](https://github.com/pid1/kunnandi/blob/main/articles/quiet_software.md): no ads, up-sells, gambling, gamification or
addictive patterns. The engines may be loud; the software isn't.

Three things decide every argument, in this order:

1. **A small child can enjoy it alone.** Pressing GO is enough: the car drives itself and he still wins.
2. **It looks spectacular.** Aim for a AAA mobile racer, not "good for a web page".
3. **It runs smoothly on the device in his hands,** which is often a phone.

## Never

- No shop, currency, ads, loot, energy, timers, streaks, unlocks, accounts, external links or "come back tomorrow". Every car, color and track is
  available from the start.
- No tracking or analytics. The public game sends nothing and has no code that could. [Performance metrics](#performance-metrics) exist only in copies
  people run themselves.
- No copying. No real car makers, models, badges, grilles or liveries; nothing lifted from another game; no existing characters or tunes.
  "A rally car in the spirit of a famous one" means its own shape, name and livery. Genre ideas (nitro, ramps, neon city) are fine.
- No downloaded assets, fonts or CDNs, and no network requests to anyone else. Models, textures, music and sound are all generated in code.
- Nothing scary, violent or sad. Creatures are big and exciting, never threatening. Smashed rivals tumble away and carry on.
- Nothing private in the repository. See below.

## This is a public repository

Treat everything committed, pushed, or written in an issue, pull request or commit message as published to the world for good. Deleting it later
doesn't take it back: history, forks and caches keep it. This applies to every person and every AI session, on every commit.

**Never include**
- Names, addresses, emails, photos, routines or any other detail about the maintainer's family, players or contributors. The game's title and default
  name setting contain a first name: leave it there, add nothing to it, and don't explain whose it is.
- Passwords, keys, tokens, account or zone ids, `.env` files, private hostnames, home-network addresses, device names or ids.
- Local paths such as a home folder, raw performance metrics, logs, or screenshots showing a desktop, browser tabs, bookmarks or notifications.
- Anything learned from a private conversation, another project, or a connected account (mail, calendar, chat), even if it seems harmless.
- Text, code or art you don't have the right to share under this project's license.

**Before every commit**
1. Read the whole diff and the list of new files, including pictures and their metadata. Add files by name, not with `git add -A`.
2. Run `npm run check:private`. Then search the diff yourself for the items above, and prove the search works by first finding something you know is there.
3. Write the commit message and pull request for strangers. Describe the change, not who asked for it or why at home.
4. If unsure, leave it out and ask the maintainer.

If something private does get in, stop and tell the maintainer straight away. Don't try to hide it with another commit; a leaked key must be replaced.

## Design principles

**Play**
- One big button (boost) and optional steering. Every new feature must work for someone who never touches it.
- With "always wins" on (the default), the player wins every race, including hands-off or holding one direction. This is tested, not hoped for.
- Obstacles and set pieces never block, stop or punish. The T. rex is driven *between the legs* of.
- Self-driving and "always wins" are two switches behind the gear. The switch in the corner of the title screen, "Drives for me", turns both on or off together.
  If the two differ, it shows who is driving. Both stay **on** by default (decided). Up and Down skip this button, so a child mashing keys doesn't switch the helper off.
- Every setting also works from the pause screen, and the race goes on where it was. Picture quality changes at once; the amount of scenery changes at the next race.
  "Always wins" switched on part-way must still come true: `node tools/late.mjs`.
- **Spin:** two quick taps left or right whirl the car round once. Whatever it touches tumbles, as with a boost. Free, then 1.5 s of rest; not in the air, before GO or after
  the finish. No button, no words, and the camera never spins. The tap window is in `ui/taps.js`: keep accidental spins at about one a minute or fewer (`node tools/taps.mjs`).
- **Drift is only for show:** nothing in the race rules reads the angle (`slip`), so it can't make a car slower or harder to steer. Heavy cars slide less, rally and muscle cars more
  (`LOOSE` in `main.js`). Smoke from the tires stays slight: it never hides the road or the car.

**From the start to the race** (`ui/flow.js`, `ui/clips.js`)

- One question at a time: title, who's playing, which game, which vehicle, which track. Never put two of them on one screen again: the old menu had everything on one
  and nobody could tell what was selected or where to go next.
- Tapping a card answers and moves on. The trail along the top shows the answers, and tapping one goes back to it. Back, Esc and controller B go back one step.
- "Same again" on the title starts at once with the last choices, so the new steps never stand between a child and a race. Every step also starts on the last choice.
- Films play behind the menu, always over a photo, so nothing is missing without them: offline file, slow connection, reduced motion.
- The intro (`game/index.html`) plays while the game loads. It's silent, because browsers block sound before the first tap. Any key, tap or controller button skips it,
  and that press does nothing else. If it can't play, the title appears. Automated browsers skip it; add `?intro` to see it there.

**The four games** (`state.mode`, picked on their own step)
- **Race** is the original. Changes for the others must leave it exactly as it was: `node tools/same.mjs` compares it with the last commit.
- **Police:** you always drive a police version or a rescue vehicle. Seven bad guys with a masked money sack on the roof flee ahead. Any touch catches one: coins fly, it
  spins and pulls over. There is always one within reach. The race ends just after the last catch, or at the line.
- **Outlaws:** two police cars drive ahead of you, one beside you, the rest close behind, and they swap places. Boost into them and they tumble, then come
  straight back; one left far behind joins again from the side of the road ahead. You are never alone for more than 4 seconds (`tools/company.mjs`). Reach the finish to get away. A bump slows you for a moment.
- **Fire:** always in the fire truck (the car from before comes back afterwards). Twelve small fires stand beside the road, a hay bale or an ice cream cart, never a home, and nobody
  ever needs rescuing. Put them all out before the finish. Each goes down in three clear steps, then steam, confetti and flowers. The hose aims and sprays by itself, so a child who touches
  nothing wins; on a touch screen a water button takes over (hold to spray, slide to aim). Other cars are ordinary traffic and are only pushed aside. With "always wins" on, no fire is ever left.
  - Rules: `crew/rules.js`, no drawing. Pictures and sound: `crew/stage.js`. The places are found by `node tools/fires.mjs <url> <track>`, which writes `crew/places.js`:
    **run it after changing anything within 20 m of a road, and for every new track**, then look at its twelve pictures. A track without places is searched while loading, a second or more.
    A track lists who and what a fire must stay 7 m away from (people, flags) in `info.keepClear`, `[[x, z], ...]`; whole stretches are in `KEEP_CLEAR` in `crew/fires.js`.
- Comic, never menacing: no weapons, no injuries, nobody is arrested or locked up, losing looks friendly. With "always wins" off, boosting and
  steering a little should win about half the time or more; doing nothing usually loses. The sacks are play money for show: never a score, a currency or a prize.
- **Lights and siren are one switch.** Its round button shows only on touch screens, in a car that has them; with a keyboard and mouse there is a key and nothing on screen. On at the start of Police, off at the start of the others; the last choice is kept until
  the page closes. At most two other sirens are heard, quietly, fading with distance.
- Flashing light, on the car or on the road, comes from the car's own `sirenColor()`: under 3 flashes a second, a slow glow with reduced motion. Never add a second flashing effect.

**One car, two jobs** (Fire always, and Police when the two choose it in the picker: a picture switch, or Tab)
- One full-size view. The driver steers, boosts and has the siren. The helper aims with their left and right keys, works the tool with their boost key and **swaps seats** with their siren key.
  A tap is enough: 3 seconds of water, or one shot. The ring helps the aim a lot, and is the color of whoever aims.
- Fire's tool is the hose. A person on it puts fires out nearly twice as fast as the pump alone. Police's tool is a **suction cup**: it sticks to a bad guy and reels them in for the usual
  catch, and springs back from a miss. It is a toy, not a weapon.
- A seat nobody uses works by itself after 6 seconds. `race.crew` holds all of it; `race.players` has one entry, and `state.mate` is null while `state.crew` is true.

**Two players, one keyboard** (co-op, two cars in Race, Police and Outlaws; competing comes later)
- The screen splits in two. Left player: A and D steer, W or Space boosts, S switches lights and siren. Right player: the arrows do the same. Two quick taps spin. Enter, Esc
  and P pause for both. Boosts are taps, never holds: many keyboards can't report several held keys at once.
- **One team.** One shared trophy with both cars, one place on screen (the better of the two), and nobody is ever told who was first. Players only bump each other softly: they
  can't smash, catch or spin each other. Whoever is behind quietly gets a little faster; whoever is ahead is never slowed. The first one home celebrates until the other arrives.
- Eight cars in these games, both players' included. Police: six bad guys, any catch counts for both, and each player has one of their own to chase. Outlaws: three police cars each.
- "Drive for me" and "always wins" apply to both. Someone who presses nothing for 6 seconds is driven along, so a race never waits for somebody who left.
- "Who's playing?" is the first step after PLAY where two can play, and the one car / two cars button is on the pause screen: anybody can join or leave without losing the race. Whoever stays keeps
  their car. Only screens wide enough to split, with a mouse or trackpad or two controllers, show it: not phones or tablets by touch.
- Each side has its own boost button in its outer corner; lap, place and bad guys are shared, top middle. On the start grid each side shows the keys that drive it, in its car's
  color, and they fade at GO.
- Two views cost nearly twice as much, so two players get one quality step less than one would; already on Low, three quarters of the resolution. No slow motion for two. A car between a
  camera and its own car is not drawn in that view.
- Everything that belongs to a person is in `Player` (`race.js`), and every key, event and view carries a player number. A competitive game needs only another ending.
- **Tracks:** a second view asks your `update()` again with `dt = 0`, or your own `look(t, player)`. Hide, light and simplify by the `player` you are given. Whatever remembers the last frame or
  runs on its own clock must leave that alone when `dt` is 0, or it fires twice, or never.

**Controllers** ([docs/controllers.md](docs/controllers.md))
- They do what the keys do, everywhere: a new screen or button has to work with stick, A and B too. In a one-player race they add nothing to the screen; key hints show the controller's buttons for whoever uses one.
- First controller left, second right. With one controller and two players, the whole keyboard belongs to the other player. Losing the one in use pauses.
- Rumble is short and gentle, for boosts and bumps only, with a switch in settings.

**On screen during a race**
- Keep it quiet. What is there now is the whole list: position, lap, pause, boost, and on touch devices the steering arrows and the siren button
  in a car that has one. Police shows the bad guys still to catch, and Fire the fires still burning, as small pictures instead of the position; Outlaws shows no position.
- **The boost button is a bottle** with three glass chambers, one per boost, bottom first. It counts nitrous bottles: nine fill it, three make a boost. A chamber
  with one or two bottles holds calm amber fire; the third makes its rings white-hot and its fire roar: count the glowing rings to count the boosts. A boost
  burns three bottles' worth down in **blue** from the very top, leaving empty glass. Bottles fly in from where they were earned (`ui.gain`): one from the road, three for a trick. No numbers or words.
- Words that pop up: only the 3-2-1-GO countdown and the lap / final-lap banners.
- Arrows appear only on touch devices. Wide screen: level with each other at the left and right edges, as low as the bottle in the right corner allows (a thumb resting in the
  corner has to reach both). On a sideways phone the bottle is a little smaller to make that possible. Upright: one row at the bottom, left arrow, boost, right arrow; the siren and
  water buttons sit just above the arrows.
- Every screen works with the arrow keys and Enter alone; Escape goes one step back. Arrows only move the highlight; Enter or Space chooses.
  "Where I am" is the icy blue ring with a pointer; "what is chosen" is yellow, a tick or a white ring. Never mix the two. The ring shows only after a key
  is used. The title starts on PLAY, each step on what was chosen last, the vehicle step on the vehicle itself, the track step on GO, pause on Keep racing,
  results on Next track.
- Paint, finish and the police version live in the customizer, behind the brush-and-wrench button. The vehicle step keeps the car, its kind, Paint and NEXT. Each car
  remembers its own look.
- Upright and wide are both fully supported. Never ask the player to rotate the device.
- Controls are for small fingers: 72 px minimum for main controls (GO, the games, everything pressed in a race), 48 px for all others, 8 px or more between neighbours, 16 px from the
  left and right edges, and nothing under a notch or home bar. `tools/touch.mjs` measures all of it. Icons before words; he may not read yet.
- **Phones and tablets have their own layout** (`.hand` at the end of `ui.css`; a computer never gets it). Upright: who drives and settings beside the title, the car, one row with
  everything about the car (arrows, customizer), the games, the tracks, GO. Phone on its side: car and tracks on the left, who drives, the games in two rows of two and GO in a column under
  the right thumb. When the page is very short the kinds of car are only in the customizer. The games, the tracks and GO are never folded away.

**Cars**
- Each is a clear, different category with a silhouette a child can name. All cars share the same colors and finishes.
- Realistic construction, finished edges. Check from ground level: nothing floating, spiky or sticking out under bumpers, sills and arches.
- Effects belong to the car. Flames leave the actual exhaust pipes, in that car's own colors, and stay lined up through turns, jumps and rolls.

**Tracks**
- Each is a real sense of place with one headline moment a child will shout about, timed so he always sees it, plus two or three smaller ones.
- Research before building, especially for a culture or tradition. Write the notes in `docs/`, and depict it with respect, joy and accurate detail.
  *Marigold Night* (Día de los Muertos) is about the art and architecture: marigolds, sugar skulls, papel picado, candlelight. It is a warm neon
  night with no rain.
- Give every stretch its own silhouette. The first canyon was rejected for repeating one balanced-rock shape; use a landmark once.
- The canyon is **prehistoric Moab, Utah**: real arches and fins, volcanoes, lava rivers every car jumps over, dinosaurs walking about, a dirt road.
  No train, no paving.
- *Old West* has the train, cowboys, horses, a longhorn herd and comic bandits (no gunplay), and one easter egg: a UFO quietly borrowing a cow.
- Boost flames **match the paint the player picked**, not the car, so every color choice changes the fire. Rivals follow their paint too.
- **Everything counts in nitrous bottles** (`Player.bottles` in `race.js`): nine fill the meter, a boost takes three. A bottle on the road is one, crashing another car by boost or spin (or catching
  one in Police) is one, landing a trick is three. A part charge always shows. The nozzle's flame burns inside the opening: the front lip hides its foot. **One boost at a time:** pressing again does nothing until the last one has burned right down. A boost burns the bottle down in blue from the very top and leaves empty glass; a part charge is amber, never red, and never hangs above what is burning. A crash pays at most once every 3 seconds (`CRASH_REST`), or a boost into a crowd of police would pay for the next one
  for ever. In two-player each earns their own, and bumping the partner earns nothing. After any change here run `node tools/balance.mjs` and compare with [docs/balance.md](docs/balance.md).
- Boost pickups are **glowing blue nitrous bottles** (they replaced lightning bolts), to match the nitrous-style boost flames. Our own label, no real brand:
  a golden bottle with white wings (`lib/winged.js`), the same on the road, on the boost button and in the controls list.
- The name in the logo and on signs comes from a grown-up setting (`lib/name.js`), "Rodryk" by default. Use `playerName()` for any new sign; never type a name
  into a track. It stays on the device and must never go into performance metrics.
- *Germany* is affectionate and incredibly silly: giant steins, pretzels, bratwursts, river jumps, Alps and alphorns, plus Omi and Opi (never "Oma and Opa") waving from a bench. No military or wartime
  imagery, no real breweries or brands.
- *America* is a cheerful Fourth of July postcard: landmarks, eagles, rockets and famous aircraft flying past. Aircraft are unarmed and only do air-show passes, never near buildings.
  Presidents are long-gone historical ones, as friendly giants. No living politicians, parties, slogans or campaign imagery.
- *Star Station* is a race around a space station above a planet, with rockets launching. Bright and exciting, never lonely or scary.
- Easter eggs are welcome: small, funny, off to the side, never needed.
- Things close to the road edge give the feeling of speed. Spend detail there before the horizon.

### Decided already: don't bring these back
Tried, then removed on request:

| Removed | Why |
|---|---|
| Speedometer | Visual clutter |
| Progress bar along the top | Noisy, did nothing useful |
| "BIG AIR", "BARREL ROLL", "SMASH", "BOOST +1" pop-ups | Distracting. The effects and sounds stay |
| Headlight beams on the road | Didn't look good. The lamps themselves still glow |
| "Rotate your phone" message | Upright is supported |
| Steering arrows on desktop | Not needed with a keyboard |

## Running it

Needs a current Node.js.

```bash
npm install
```
```bash
npx playwright install chromium webkit
```
```bash
npm start
```

Then open <http://localhost:5180>. There is no build step while developing: edit and refresh.

| Command | What it does |
|---|---|
| `npm start` | Dev server for `game/` on port 5180. Most test tools expect it to be running |
| `npm run build` | Writes `dist/web` (separate files) and `dist/hot-rodryk.html` (one offline file). Replaces `dist/`, so it also changes a running LAN copy |
| `npm run lan` | Serves `dist/web` to your home network on port 8080, and collects performance metrics in a local file |
| `npm run telemetry` | Shows what your own devices reported (`-- --watch` for live) |
| `npm run build:site` | Builds the hosted version into `build/site` |
| `npm run hosted` | Runs the hosted version on this computer |
| `node tools/press.mjs` | Retakes every picture in the README and on the website. See [the release checklist](docs/release_checklist.md) |
| `npm run check:private` | Looks for private details in everything git would include. Run before every commit |
| `npm test` | Tests that the public builds send nothing, and that the home-network metrics tool follows its rules |

URL switches: `?perf` shows speed readings, `?q=high|medium|low` forces quality, `?seed=5&fixed` makes a repeatable run. `game/viewer.html` shows a
single car or a spot on a track; its options are listed at the top of the file. In the page, `window.__game` exposes the running game to tests.

## Where things are

```
game/js/main.js        game loop, cameras, quality tiers, loading, wiring
game/js/race.js        race rules, self-driving, rivals. No rendering, so it can be simulated quickly
game/js/cars.js        car list, paint, wheels      cars/<id>.js = one design each; the rest of cars/ is the shared toolkit
game/js/levels/<id>.js one track each, with its parts in levels/<id>/
game/js/bottles.js         draws the boost meters over the finished picture; rules in ui/bottle.js, pictures in bottle_art.js
game/js/flames.js, fx.js   boost fire; smoke, sparks, light trails
game/js/lib/           shared: road, track math, sky, atmosphere, noise, post-processing, world setup and clean-up
game/js/ui/            menus, race display (HTML/CSS/SVG), controllers     game/js/audio.js   all music and sound
tools/                 servers, tests, measuring and screenshot scripts; each has a usage line at the top
game/img/              photos of the tracks for the menu and loading screen, taken by tools/cards.mjs
game/vid/              short films of the tracks and games, and the intro, made by tools/film.mjs
docs/                  research notes for cars and tracks, hosting, the release checklist; docs/media/ is taken by tools/press.mjs
wrangler.toml          hosting (static files on Cloudflare)
marketing/   facts and pictures for the landing page
game/shots/, dist/, telemetry/   generated, not in git
```

**Adding a track:** see [Building a track](#building-a-track). In short: write `levels/<id>.js`; import it and add it to `LEVELS` in `main.js` (tests and
tools read that list); write its song in `audio.js`; add it to `ui/demo.html`; and when it looks right, photograph it for the menu and loading screen
with `node tools/cards.mjs`, film it with `node tools/film.mjs <url> tracks <id>` (it needs a line in `TRACKS` there), and give it one line in `SAY` in `ui/flow.js`.

**Adding a car:** start with [references](#designing-from-references). Write `cars/<id>.js`; add it to `DEFS` in `cars.js`; give it a flame size, pipe directions and light-trail positions in `FLAME` in
`flames.js`; check it in the garage (tall ones move the camera), and with every finish. **Adding a paint:** add its fire to `FIRE` in the same file.

## Designing from references

For every new or reworked vehicle, and for the real places, buildings, animals and machines on a track. The designs that work best here (the hot rod, the
monster trucks) are a real thing, understood first and then exaggerated. The ones that looked wrong were invented from memory.

1. **Look at the real thing.** Several photos of each: side, front three-quarter, rear three-quarter, and close-ups of wheels, engine and underside.
   Wikimedia Commons is a good start.
2. **Look at how others modelled it.** BeamNG.drive's vehicles, Rigs of Rods, and openly licensed models show how proportions, wheel placement, suspension,
   panel breaks and add-on parts hold together in 3D. For tracks, use maps, elevation, and photos from the road.
3. **Measure.** Write down ratios before modelling: wheelbase to length, tire to body height, cab to body, ride height, overhangs.
4. **Exaggerate one or two things a lot.** Bigger tires, longer pipes, a taller wing. Keep the rest true, so it still reads as the real thing.
5. **Compare side by side** with the references from the same angles, underside included, and fix what looks stuck on.
6. **Write it down** in `docs/car_research/references.md` or `docs/<id>_research.md`: links, ratios, and what was exaggerated.

**References are for looking, never for copying.** BeamNG.drive's models are proprietary, and "open" models carry their own licenses, often ones that
don't fit BSD-3. Don't download, import, trace or convert anyone's model, texture, livery or badge, and don't commit reference images: link to them.
No real makes, agencies, emblems or characters. The red cross and the Star of Life are protected emblems, so rescue vehicles use our own.

**Customizing is part of the design.** Every vehicle has to look deliberate in all twelve paints and four finishes, in its police version, and with
its flame in the paint's color. Decide early which panels take the paint and which stay chrome, black or white. Tracks work with the player's own name
on signs, and with every vehicle, from the lowest hypercar to the tallest truck.

## Building a track

What we have learned building the others. `CONTRACT.md` has the technical interface.

### Rules
- **Own only your files:** `game/js/levels/<id>.js`, `game/js/levels/<id>/*`, `docs/<id>_research.md`, and screenshots in `game/shots` with your own prefix.
  Need a shared change (`lib/`, `main.js`, `race.js`, `fx.js`)? Work around it and say exactly what you want in your report.
- **Never break the game.** `main.js` imports every track, so one bad import stops everything for everybody. Write new files first, switch the track file to
  them when they load, then `node --check` and a page load. If another track is broken, work in a scratch copy on a spare port with that import removed.
- Everything is made in code. No downloads, real brands, copied characters, or real and family names. Signs with a name use `playerName()` from `lib/name.js`.
- Do not commit, publish, or stop servers you didn't start. A dev server normally runs on http://localhost:5180.

### Design
- **Start from references:** see [Designing from references](#designing-from-references).
- Research real places, machines, animals and light first. Note sources with links.
- One lap is about 60 to 90 seconds. Plan 6 to 9 stretches, each with its own silhouette and a surprise. Use each landmark once: repeats were rejected.
- One headline moment every lap, timed to the player so it is always seen. One small, funny easter egg off to the side.
- Thrilling, bright and friendly. Never scary, sad or violent. Nothing can hurt, stop or slow the car, and nobody can fall off or get stuck.
- The road reads instantly at speed: clear edges, clear bends. `levels/coast/roadskin.js` shows how a track gives the road its own surface.
- Boost pickups are glowing blue bottles and flames match the car's paint: keep both easy to see.
- Lamps and glows must not blow out to white. Nothing important hides behind the car or the boost button (bottom right).
- Trees, animals and people look cheap most easily. Check them against photos, up close. Watch scale: some plants once came out 20 m tall by mistake.

### Hooks
`dust: [r,g,b]`, `dirt: true` (dust from the wheels everywhere), `tires: 'smoke'|'dust'|'spray'|'snow'` (what a slide throws up; smoke, or dust on dirt, if left out), `night: true`; from what `build()` returns: `obstacles`, `rex`, `roarAt`, `update`. After the build, the game
adds `onSfx(name)` to that object: call it from `update()` for one-off sounds in `audio.js`, sparingly.

### Budgets
Per frame in the real game with cars, at the worst view on the lap. `tools/perf.mjs` adds up calls across frames, so reset `renderer.info` yourself.

| Quality | Draw calls | Triangles |
|---|---|---|
| High | 220 | 850k |
| Medium | 140 | 450k |
| Low | 90 | 220k |

Cars and effects use most of the low budget, so the track alone should stay near **30 calls and 100k triangles on low**. Merge, instance, share one atlas, and animate
crowds, plants and water on the GPU; `levels/muertos` is a good example. `build()` takes at most 12 s at 6x CPU slowdown (`tools/load.mjs`) and yields between
steps. Memory must not grow (`tools/leak.mjs`).

### Work loop
At least 8 rounds of: change, capture, look critically, compare with photos and the best arcade racers. Useful: `tools/spot.mjs` (exact points on the lap, no
banners), `tools/shot.mjs`, `tools/play.mjs`, `tools/boost.mjs`. Check high and low, wide and 390x844 upright. Keep commands under a minute, run a few checks at
a time, and run timing measurements alone.

Done means: `tools/sim.mjs <id>` wins 25/25 in every "always wins" row, `tools/fires.mjs <url> <id>` finds twelve good places, `tools/e2e.mjs <number>` passes, `tools/leak.mjs` is flat, `tools/portrait.mjs 390x844` passes.

### Reporting back
For agents working for a lead: under 300 words: what is where (lap fractions), budgets per quality, tests with results, what you didn't test, what is weak, shared changes you'd like.

### Menu picture and song
- Cards and loading screens are **real photos of the track**, not drawings: drawings didn't show what the game looks like. Choose a spot with
  `node tools/cards.mjs <id> try "<lap fractions>" <car> <paint>`, then take it by giving one fraction. Show the track's headline moment, with a car
  whose paint stands out. Retake it whenever the track's look changes. Until a photo exists, the card falls back to a drawing in `ui/art.js`.
- Every track has its own song in `audio.js`: original, or a tune old enough to be in the public domain, arranged by us (America plays the national anthem, Germany
  splices four folk songs). Take the notes from a published score, never from memory, and list it in `docs/music_sources.md`. A section can use `bar: 12` for waltz time. Songs are checked by `node game/js/ui/dev/audio_test.mjs`.
- The track row in the menu slides sideways, so any number of tracks fits.
- Its film loops for three seconds, stays under about 900 KB, and shows the same headline moment as the photo. Refilm it when the track's look changes.

### Ultra quality
Automatic picks Ultra only on very fast graphics cards (speed test under 1.5 ms). It is High drawn at up to 4K and scaled down, with finer light and shadow, full-detail
rivals and longer sight. Tracks still receive `quality: 'high'`, plus `ultra: true`: use it to add density or reflections. Never make Ultra the only way something looks good.

### Working in parallel
One agent or person per track, each in its own files. The lead owns the shared files, reviews pictures as well as numbers, tests a clean copy without unfinished tracks,
and ships each track as soon as it is ready instead of waiting for the others.

## Performance

Slowness on real devices has been the biggest complaint, so budgets are part of the design. Full frame, worst view on the lap, everything included:

| Quality | Typical device | Draw calls | Triangles |
|---|---|---|---|
| high | desktop graphics card | 220 | 850k |
| medium | laptop, strong tablet | 140 | 450k |
| low | phone | 90 | 220k |

- One car: high 70k triangles and 14 calls, low 15k and 6. Rivals always use the low version.
- Check a whole lap with `node tools/budget.mjs <track> low` (and `medium`, `high`). A few spots are still over; don't add more. `tools/carcost.mjs` shows what the cars cost.
- Rivals further off than `FAR` in `main.js` are drawn as one simple mesh (`cars/far.js`). A new car gets this by itself; compare it with the full one.
- Phones are limited by **how many objects and triangles** are drawn, more than by resolution. Merge, instance and cull before lowering sharpness.
- Loading: a track's `build()` stays under 12 s with the processor slowed 6× (`tools/load.mjs`), and yields between steps so the bar moves.
- Everything a track uploads must be freed when leaving it. `lib/world.js` does this; `tools/leak.mjs` proves it.
- Nothing should compile or upload for the first time during a race. Warm it up on the loading screen (`tools/start.mjs` finds the freezes).
- Measure honestly: uncapped, at real screen sizes, old and new in the same minute, best of three, with nothing else running. "60 fps" from a small
  capped window on a fast computer means nothing. `perf.mjs` and `ablate.mjs` time frames; confirm draw counts with `?perf`, because `perf.mjs` can
  add them up across frames.

### Performance metrics
Real devices tell us more than a fast development machine. People who run the game themselves can collect readings on their own network:
[docs/measuring.md](docs/measuring.md). The rules are strict because the players are children:

- **Never in the public game.** The hosted and offline builds contain no metrics code, setting or address, and this project runs no collector. `npm test`
  checks this. Don't add one.
- In the copies that have it, it is off until someone turns it on. `npm run lan` starts it on through a visible flag, and says so.
- Always show where readings are going. An address that came from a link is never saved.
- Only what helps fix performance, from the fixed list in `metrics_schema.js`. Never names, free text, location, cookies or a lasting id. Adding a field needs
  the maintainer's agreement and a change to docs/measuring.md.
- Never commit the log or paste raw readings in public.

Use these readings to choose what to fix.

## Checking your work

Look at it. Passing tests don't mean it looks right. Take screenshots, compare them with a photo or a top mobile racer, name the three weakest
things, fix them, and repeat. Check wide and upright, high and low quality, straights and turns.

With `npm start` running:

| Changed | Run |
|---|---|
| Anything | `node tools/e2e.mjs 0`, then `1`, `2` and so on (one per track in `LEVELS`, safe to run together) |
| Race rules or a track's route | `node tools/sim.mjs <track> [race\|police\|outlaw\|fire]` (all four without a game): every "always wins" row must be 25/25. `node tools/same.mjs`: Race is unchanged |
| Always wins | `node tools/stress.mjs <track,track> 150`: many more seeds than sim.mjs; one loss is a fail |
| "Always wins", settings during a race | `node tools/late.mjs <track,track>`: switched on at many points of the race, it must still win |
| Nitrous, speed, crashes, how hard it is | `node tools/balance.mjs <track> [git ref] [race\|police\|outlaw]`: time spent boosting and wins, before and after |
| Spin, drift, tire smoke | `node tools/spin.mjs <url> <track,track> [car] [WxH] [low\|high] [reduced]` and look at the pictures; `node tools/taps.mjs` for accidental spins |
| Outlaws | `node tools/company.mjs`: is there always someone to hit? `node tools/lights.mjs <url> neon`: can you spot them at night? |
| Fire, or one car with two jobs | `node tools/crewsim.mjs <track> fire` and `police`; `node tools/crewplay.mjs <url> <track>` plays both with real keys and touch; `node tools/leak.mjs <url> <track>` |
| The side of a road, or a new track | `node tools/fires.mjs <url> <track>`, then `node tools/jet.mjs <url> <track> low` (and `high`): is anything inside a fire, in the way of the water, or under the flowers? Look at the pictures of both |
| Scenery, cameras, a new game or view | `node tools/lap.mjs <url> <track> <race\|police\|outlaw\|fire> <low\|high> <1\|2\|share> [pictures] [finish]`: a whole lap, or the seconds after the line, as contact sheets to look at |
| Looks of a track, all games | `node tools/firecheck.mjs <url> <track> <quality>` (is each fire clear?), `node tools/lapsheet.mjs <url> <track> <game> <quality> <one\|two>` (a lap in pictures), `node tools/pops.mjs <url> <track> <quality>` (does scenery pop?), `node tools/finish.mjs <url> <track> <quality>` (finish camera), `node tools/winch.mjs <url> <track> all` (the rope), and look at the pictures |
| One of the games | `node tools/e2e.mjs 0 <url> police` (or `outlaw`, `fire`), `node tools/budget.mjs <track> low <url> police`, and look at the pictures from `node tools/modes.mjs` |
| UI or layout | `node game/js/ui/dev/ui_test.mjs`, `node tools/hud.mjs`, `node tools/portrait.mjs 390x844` and `360x640`, and `node tools/touch.mjs <url> phones`, then `tablets`: every screen on fifteen sizes with notch and home bar, and several fingers at once |
| A layout for phones | `node tools/samelook.mjs <url before> <url after>`: the computer's menu is the same to the pixel |
| Sound | `node game/js/ui/dev/audio_test.mjs`, and listen to it |
| A sky, or `lib/world.js` | `node tools/skycheck.mjs <url>`: one bad pixel in a sky once turned the road and every car black on some computers. Clamp before `pow()` |
| A track, or anything that loads | `node tools/leak.mjs`, `node tools/load.mjs <track> low 6`, `node tools/start.mjs` |
| Speed | `node tools/perf.mjs <track> high`, `medium` and `low`, one at a time |
| The name setting, logo or settings sheet | `node tools/name.mjs` |
| The intro, or the steps from the title to the race | `node tools/flow.mjs <url> [intro,film,mouse,keys,back,garage,home]`: every way in, forward and back. Run the parts side by side |
| The keyboard, or any button on any screen | `node tools/keys.mjs`: the whole game by key presses |
| Controllers, or any button or hint | `node tools/padplay.mjs <url> [track] [part]`: the whole game with pretend controllers; `node tools/pad.mjs <url>` for `ui/pad.js` alone |
| Anything two players see or do | `node tools/two.mjs <url> race <track>` (also `police`, `outlaw`): picker, both playing at once, joining, leaving, one trophy. `node tools/sim.mjs <track> all onlytwo`, `node tools/e2e.mjs 0 <url> race two`, `node tools/leak.mjs <url> <track> 4 all two` |
| A car's wheels, `cars/ride.js`, a ramp or the road's shape | `node tools/ground.mjs <url> [tracks] [low,high] [cars]`: no tire more than 3 cm off the road standing, 6 cm moving |
| How fast two views are | `node tools/split_time.mjs <track> race <url>`, alone; pictures: `node tools/split_shot.mjs` |
| The kinds-of-car row, or adding a car | `node tools/classes.mjs`; for a tall car, or anything built over a road, `node tools/clear.mjs` |
| Performance metrics or hosting | `npm test` |
| Boost or flames | `node tools/boost.mjs <car> <track>`; `node tools/flames.mjs <car> <track>` for all twelve paints |
| A build | `node tools/boot.mjs <url or file>` (Chromium and WebKit) |

The tools start Chromium with Mac graphics settings (`--use-angle=metal`); on Linux or Windows change that flag. Simulators and emulated phones are
not real phones: say so when something hasn't been tried on one.

Fix a failing test's cause. Change the test only when the design really changed, and say which decision changed it.

## Working together

- Keep changes focused. Several people or agents may be working at once: edit only the files your task needs, and say so if you need a shared one
  (`lib/`, `main.js`, `race.js`).
- Don't add dependencies or a build step for development without agreeing it first.
- New work goes to the test copy first (`npm run deploy:beta`), and to the public game only once the maintainer has tried it and said yes. See
  [the release checklist](docs/release_checklist.md).
- Agents: don't commit, push, publish or deploy unless the maintainer asks, and follow [the public repository rules](#this-is-a-public-repository)
  every time you do. Stop only processes you started. Ask before deleting something you didn't make.
- Report plainly: what changed, what you tested, what you didn't, and what is still weak.
- When the maintainer makes a design decision, add it here in the same change, so nobody has to say it twice.
