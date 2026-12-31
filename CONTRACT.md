# HOT RODRYK — build contract

Code interfaces. Design principles, decisions, budgets and how to test are in [AGENTS.md](AGENTS.md), which wins if the two disagree.

Original browser arcade racer (Three.js r187, WebGL2, plain ES modules, no build step, no network, no downloaded assets:
everything procedural). Player is a young child on a phone, tablet or computer: spectacular, photoreal-leaning visuals, dead-simple controls,
car drives itself. NO shop, currency, ads, timers, streaks, loot, account, links or data collection of any kind.

**Everything must be ORIGINAL.** Do not reproduce any existing game, real car, brand, badge, logo, character, track, tune or
UI art. No real marque names or signature styling cues. Genre conventions (nitro, ramps, neon city) are fine.

## Files and owners — write ONLY your own files
- `game/js/lib/*` shared core (lead; read it, don't edit. If you hit a bug, report it in your final message and work around it)
- `game/js/cars.js` (+ `game/js/cars/*`)   -> cars agent
- `game/js/levels/<id>.js` (+ `game/js/levels/<id>/*`) -> one owner per level: `coast`, `neon`, `canyon`, `muertos`
- `game/js/ui/*` + `game/js/audio.js`       -> UI/audio agent
- `game/js/main.js`, physics, AI, fx, `index.html` -> lead
Imports: `import * as THREE from 'three'`; post/util addons live in `game/vendor/jsm/`. Don't add dependencies or commit to git.
Never kill processes you didn't start.

## Units/axes
Metres, Y up, seconds, linear colour, HDR (values > 1 bloom; threshold ~1). Physical-ish light: sun 3-6. Track space (s,d,h) in lib/track.js:
s metres forward, d metres right of centre, h above the road. Cars go +s at ~60-75 m/s, boost ~105 m/s. Chase camera ~2.2 m up, 6.5 m behind.

## Visual check loop (mandatory — you are judged on how it LOOKS)
Server already runs at http://localhost:5180 (else `node tools/serve.mjs 5180 &`). Take shots with
`node tools/shot.mjs game/shots/<yourprefix>_a.png "level=coast&s=0.25" ...` and open the PNG with Read. Viewer params are at the top of
`game/viewer.html` (level,s,h,d,look,pitch,t / car,color,ang,ch,dist). shot.mjs prints shader errors, draw calls, triangles, ms/frame.
Iterate many times: compare critically with what a photograph / a AAA mobile racer would show, list the 3 weakest things, fix, repeat.
At least 6 rounds. Kill: flat untextured surfaces, visible tiling, floating or intersecting props, uniform scatter, plastic look, crushed blacks,
blown whites, empty horizons, hard terrain-edge cutoffs, popping.

## Level module: `export default {...}`
```
{ id, name, tagline, swatch:['#sky','#mid','#accent'],      // swatch used by the menu card
  laps:2, music:'coast'|'neon'|'canyon'|'muertos', night?:true,
  track:{ points:[[x,y,z],...], width:17, bank:1 },          // closed loop, 3000-3600 m, >=9 control points, flowing: min radius ~70 m
  ramps:[{at:0..1,d,width:7,len:16,height:3}], pads:[{at,d}],// `at` = fraction of the lap. 3-4 ramps on straights, 4-6 pads. None in the first/last 6%.
  road:{...opts of buildRoad in lib/road.js},                // rampStyle/padStyle optional {glow}/{color}
  async build(ctx) -> { sunDir, sunColor, sunIntensity, shadowRadius?, hemi?:[sky,ground,int], envObjects:[Object3D] (rendered to the PMREM
      env map: your sky dome + maybe big glowing shapes), envIntensity, atmosphere:{color,density,sunColor,sunGlow,falloff,baseHeight},
      grade:{exposure,contrast,saturation,tint,lift,vignette,bloom:{strength,radius,threshold}},
      update(dt,t,player), dispose?() }
}
ctx = { THREE, root, scene, renderer, camera, track, ramps, pads, road, quality:'low'|'medium'|'high', onProgress }
player = { pos:Vector3, s, d, speed, lap }   (may be undefined)
```
s=0 is the start/finish: put a start gantry there (own design, text "START" is OK) on a straight at least 150 m long before and after.
- Straights are at least 200 m where ramps are. After a ramp keep 120 m of gentle road (cars fly ~60-110 m). Leave >= 12 m of clear height everywhere
  above the road (cars fly) and keep |d| <= width/2+1 clear of props. No self-crossing, and non-adjacent road sections >= 90 m apart.
- Barriers/edges along the road using track.sweepChunks. Terrain via your own height function wrapped in track.carve().
- Speed cues: things passing close at the road edge (posts, signs, trees, lamps) matter more for feel than distant detail.
- One headline SET PIECE that a small child will shout about, visible from the road, timed in update() from player.s so it is always seen
  (never blocks the road), plus 2-3 small ones.
- Budgets: see the table in AGENTS.md. Use InstancedMesh
  in spatial chunks (~200 m) so culling works, merged geometry, texture atlases. Build time < 4 s; yield (`await new Promise(r=>setTimeout(r))`) between big steps.
- Any animated vertex shader (foliage) via onBeforeCompile. Alpha-tested foliage: alphaTest + mipmaps that keep coverage. ShaderMaterials need `fog:true`,
  `...fogUniforms()` and the fog chunks. Everything random is seeded (lib/noise.js rng).

## Cars module `game/js/cars.js`
```
export const CARS = [{ id, name, tagline, defaultColor:'#..', stats:{speed,accel,handling} /*1-5, flavour only*/ } ...]
export const COLORS = [{name,hex} x12]      export const FINISHES = ['gloss','metallic','matte','chrome'?]
export function createCar(id,{color,finish='metallic',quality='high',police=false}) -> {
  group,            // origin on the ground under the car centre, nose toward +Z, y up. Real size: ~4.6 x 2.0 x 1.15 m
  setColor(hex), setFinish(name),
  exhausts:[Vector3], // local positions for flames       headlights:[Vector3]
  update(dt,{speed /*m/s*/,steer /*-1..1, + = right*/,brake /*0..1*/,boost /*0..1*/,t,night}), // spins/steers wheels, brake lights glow, lights on
  dims:{length,width,height,wheelbase,wheelRadius}, dispose(),
  police, hasSiren,        // a police version; has lights at all (police version or rescue vehicle)
  siren, setSiren(on),     // lights on or off; update(dt) makes them flash
  sirenColor() }           // the light's color right now: one reused THREE.Color, with its strength 0-1 in .k (0 when off)
// fire truck only (null on the others): car.turret = { aim(yaw,pitch) /*radians, yaw + = the car's left, pitch .10-1.10; aim() = rest*/, nozzle /*Object3D, +z = water direction*/, moves /*false on low: only the nozzle aims*/ }
export function preloadCars(ids, qualities, police=false)   // builds the shared meshes ahead of time, a car at a time
```
Rescue vehicles have `siren:true` and `voice:'police'|'fire'|'ambulance'` in CARS and no separate police version. Tallest: Tusker's police version, 3.23 m, so keep at least 4 m clear over the road (`node tools/clear.mjs`).
NOTE in the game +Z points along travel, so the driver's RIGHT is -X (x-right would be left-handed). Budget: high <= 70k tris, <= 14 draw calls; low <= 15k tris, <= 6 calls.

## UI module `game/js/ui/ui.js`
```
export class UI { constructor({root:HTMLElement, cars:CARS, colors:COLORS, finishes:FINISHES, levels:[level defs], title, on}) 
  on = { garage(state), race(state), pause(), resume(), restart(), quit(), steer(x -1..1, n), spin(dir -1|1, n) /*double tap*/, boost(n), siren(n), hold(down, n) /*crew only: the boost key is held or let go*/, hose(x) /*alone in Fire on a touch screen: -1..1 aims and sprays, null lets go*/, join(state), leave(n, state), testSiren(),
         // n = whose key: 0 (the only or left player) or 1 (right). join and leave: from the pause screen, the race goes on
         setting(key,value), sound(name) }
  // state = {carId,color,finish,police,levelId,mode:'race'|'police'|'outlaw'|'fire', mate: null | the second player's {carId,color,finish,police}, crew: true when two people share the one car (then mate is null)}; look saved per car; kept in localStorage (try/catch) by the UI
  showMenu(), showLoading(frac,text), showCountdown(n|'GO!'), showHUD(), showResults({place,time,best,stats,mode,caught,targets}), setSiren(has,on,n), showPause(over), gain(n, bottles, x, y) /*nitrous went in for player n; x, y = page pixels where it came from, missing when out of sight. The race event is 'nitro' {why: 'bottle'|'crash'|'trick', n: bottles that went in, at: world position}*/, cue(seconds) /*two players: show whose keys are whose*/
  updateHUD({place,total,lap,laps,boosts /*0-3, thirds are single bottles*/,boostActive,boostLeft /*0-1*/,airborne,time,mode,left /*bad guys to catch, or fires to put out*/,
             sides /*two players: [{boosts,boostActive,boostLeft}, ...]*/})
  gain(n, amount, x, y) // player n just earned `amount` nitrous bottles (1, or 3 for a trick) at page pixels x, y: they fly into that player's bottle. Picture only, call it in the
                        // same frame as the event; the count itself comes from updateHUD. In main.js use bottlesFrom(worldPosition, amount, n), which works out x, y in that player's view
  setDriver(n)          // two people in one car: who has the wheel now (race.crew.driver, event 'swap'). The other side shows the tool
  // race.crew (crew/rules.js) adds these events: 'ignite' and 'quench' (fire number), 'shoot' (car or null), 'stuck' (car), 'letgo', 'swap' (driver), 'shove' (car pushed aside)
  fresh()               // new race, or somebody joined or left: show the next count as it is, without flying bottles
  toast(text,kind)   // lap banners only; trick and boost words were removed on purpose
  frame(now)            // once a frame, before anything that can return early: reads the controllers (ui/pad.js, ui/padplay.js). ui.pads.rumble(n, 'boost'|'bump'|'land') shakes player n's
  settings {autodrive:true, sound:true, music:true, quality:'auto', alwaysWin:true, rumble:true}
}
```
`.boost` is only the round place to press. The bottle over it is drawn by `game/js/bottles.js` (`Bottles.draw(dt, sides)`, after `post.render`, in the game's own canvas) from the state in
`game/js/ui/bottle.js` (`ui.bottles[n]`: chambers, springs, sparks). `game/js/ui/dev/boost/` holds the design pages; they are not part of the built game.

The 3D garage/car preview is rendered by the game canvas BEHIND the UI; the UI must leave the centre clear for the car.

## Audio module `game/js/audio.js`  (WebAudio, all synthesised, original music)
```
export class GameAudio { unlock() /*call in a user gesture*/, setSound(b), setMusic(b), playMusic('menu'|'coast'|'neon'|'canyon'|'muertos'), stopMusic(), suspend(), resume(),
  engine({rpm 0-1,load 0-1,speed 0-1,boost 0-1,airborne,on}, n) /*every frame*/, skid(0-1, n), pair(on) /*two engines, left and right; n = whose*/, wind(0-1),
  siren(on,{volume,distance,voice,slot:0|1}) /*every frame is fine; two at most, slot 0 is the player*/,
  sfx(name) // 'sirenOn','sirenOff','caught','escaped','count','go','boost','ramp','land','whoosh','pickup','hit','smash','click','select','win','lap','stunt','spin' }
```

## Round 2: performance rules (measured, not guessed)
`node tools/perf.mjs <level> high|medium|low` = uncapped ms per frame around a lap (batched, GPU-bound). `node tools/ablate.mjs <level>` = cost of each feature/mesh.
Baseline (M3 Max, 1440x900@2x): coast 6.2 med/10.8 max, neon 6.2/8.9, canyon 5.7/6.7; low 2.2 (coast). Real players have GPUs 4-8x slower.
Frame-time targets on that machine: high <= baseline median and max <= 8 ms; low <= 1.8 ms. Draw-call and triangle budgets: AGENTS.md.
Other agents share the GPU: measure 3 times, take the lowest, compare A/B in the same minute. Post (lib/post.js) now has contact AO, sun shafts (from info.sunDir, override
with info.shaftDir), mip bloom and sharpening; grade also takes {ao:0-1, shafts:0-1.5, shaftColor}. Don't edit lib/, main.js, race.js or ui/.

## Round 3: car designs
Each design lives in `game/js/cars/<id>.js` (toolkit: build.js geo.js skin.js materials.js wheels.js). Bigger library: blazewing, starlance (hypercars), chromejaw (muscle),
sandstomper (off-roader), rumblesaur (monster truck), quickfire (blown hot rod / dragster), gravelfox (rally saloon).
All need the same colour + finish support: body panels in `paint`, everything else in `parts`. Original shapes, names, liveries: no real badge, grille signature, body copy or team livery.
Budget per car: high <= 70k tris / 14 calls, low <= 15k tris / 6 calls, width <= 2.6 m, length <= 5.2 m, height <= 2.7 m. No projected headlight beams (removed by request).
QA every car from ground level too (bottom edges!): no floating, spiky or stray geometry under sills, bumpers, splitters, diffusers or arches; nothing below y=0.05 but tyres; wheels centred in arches and never clipping at full steer.
