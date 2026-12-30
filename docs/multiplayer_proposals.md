# Two players on one keyboard: proposals

One player uses W A S D, the other the arrow keys. V1 is co-op, V2 competitive, and both work in Race, Police and Outlaws.
**Recommendation: A, side-by-side split screen, as a team.**

Costs are estimates from reading the code on 30 December 2026, while the new modes were still being built. Nothing was measured.

## What other games teach
- **A shared camera ties players together.** Early LEGO games had one. Older siblings felt held back and parents settled arguments, so later games [split the screen when players separated](https://gameinformer.com/b/features/archive/2013/01/14/ready-player-2-traveller-39-s-tales-and-co-op).
- **A camera that belongs to player 1 makes player 2 a guest.** In [Kirby and the Forgotten Land](https://purenintendo.com/?p=146777), one reviewer felt the second player was dragged along, but thought that might suit younger children.
- **Two jobs in one vehicle is proven.** Examples are [Double Dash](https://www.mariowiki.com/Mario_Kart:_Double_Dash!!) (driver and item thrower) and the arcade's [Lucky & Wild](https://www.hardcoregaming101.net/lucky-wild/).
- **Quiet steering help lets mixed ages play together.** [Smart Steering](https://www.mariowiki.com/Smart_Steering) keeps karts on the road, and a small antenna on the kart shows when it is helping.
- **Split screen costs speed and picture size**, because the world is [drawn once per view](https://gamedeveloper.com/design/shared-multi-split-screen-design).

I found no study of how camera types affect small children. My judgement: each child should find their own car in the same place all the time. That favors a fixed split.

## 1. Three proposals

### The same in all three
**Keys**

| | Left player | Right player |
|---|---|---|
| Steer | A, D | ←, → |
| Boost (one tap) | W, or Space | ↑ |
| Lights and siren (police and rescue vehicles) | S | ↓ |
| Pause, for both | Esc, P or Enter | same |

**Joining.** A picture button beside GO shows one car or two. Choosing two opens a picker with a car on each side. Each player's left and right keys change their car, up and down change its paint, and Enter starts. Police versions and finishes stay in the customizer. The same picture on the pause screen lets someone join or leave mid-race.

**Doing nothing.** After a few seconds without a key, that player's car drives and boosts itself, even if self-driving is off.

**Winning.** One trophy with both cars beside it. Nobody is told who was first.

### A. Split screen, same team
![Split screen](multiplayer/a_split_screen_team.svg)

**Feels like:** two arcade cabinets side by side. Each player has their own car, camera and flames. The left keys drive the left picture, the right keys the right.

- **Race:** two players and six rivals. With "Always wins" on, both finish ahead of every rival. The first one home celebrates until the partner arrives.
- **Police:** two police cars and one shared set of bad guys. Each player gets their own nearest target, so nobody is left out. Any catch counts for the team.
- **Outlaws:** both flee. The police take turns between the two cars, and either player can boost into them. The team escapes when both cross the line.
- **Staying close:** the car behind quietly gets a little faster, and the car ahead is never slowed. The partner is usually in sight.
- **Leaving:** the picture widens back to one view on the pause screen.
- **Speed cost: high.** See [the numbers](#frame-rate-numbers).
- **Effort: large,** though most of it is needed for V2 anyway.
- **Risks:** slower laptops; a narrower view of big landmarks; tall trucks filling half a screen. An upright window would stack the views.

### B. One camera, two cars kept together
![Shared camera](multiplayer/b_shared_camera_pair.svg)

**Feels like:** holding hands at top speed. A glowing ribbon joins the cars, and either player's boost launches both.

- **Race:** the pair moves through the pack together and finishes together.
- **Police:** the pair works like a net. Touching a bad guy with either car catches it.
- **Outlaws:** police pull alongside, and a shared boost scatters them.
- **Staying close:** the ribbon keeps the cars within about 12 m along the road. An idle car is simply towed.
- **Leaving:** the ribbon fades and the camera slides to the remaining car.
- **Speed cost: low.** One view, and one more detailed car in place of a rival.
- **Effort: medium.**
- **Risks:** "Which one is me?" Neither car sits in the middle, and one player's jump moves both players' camera. The road is 17 m wide, so two monster trucks fill it. V2 would need a different camera.

### C. One vehicle, two jobs
![One vehicle, two jobs](multiplayer/c_one_vehicle_crew.svg)

**Feels like:** a fire crew. One drives; the other aims a roof sprayer of harmless, bubbly water. Every vehicle gets a small sprayer, and the fire truck a huge one. The crew keys are ← → to aim, ↑ to spray and ↓ to swap seats. The driver works the lights and siren.

- **Race:** bubbles make rivals wobble aside with wipers going. Spraying a bottle collects it.
- **Police:** a soaked bad guy slows down, and the driver catches it.
- **Outlaws:** soaked police cars drop back in a cloud of bubbles.
- **Winning:** one car, one result.
- **Doing nothing:** an idle driver's car drives itself, and an idle sprayer picks its own targets.
- **Choosing:** one vehicle, so the second player picks the bubble color.
- **Leaving:** the sprayer folds away.
- **Speed cost: very low.** One view and a few extra draw calls.
- **Effort: medium.** It adds a new toy, sound and target rules in all modes, plus a mount on every vehicle.
- **Risks:** the second player isn't driving, which is probably what they want most.

## 2. Comparison

| | A. Split | B. Shared | C. Crew |
|---|---|---|---|
| Each player drives their own car | Yes | Yes | No |
| Easy to find yourself | Best | Weakest | Good |
| Feels like one team | Good | Very good | Best |
| Works in all three modes | Same rules | Needs the ribbon | Needs spray rules |
| Speed cost | High | Low | Very low |
| Effort | Large | Medium | Medium |
| Reused in V2 | Nearly all | About half | Little |

**Choose A.** It is the only one where both players get the whole game, and the only one that becomes V2 without a second camera system. The price is speed, so prove that first: draw two views on the busiest tracks before building menus. If a typical laptop can't hold 60 frames a second, fall back to B.

C is a lovely later addition, especially for the fire truck. A split that merges when the cars meet isn't worth it for V1: the picture would keep changing.

## 3. From co-op to competitive
V1 stores everything per player: car, boosts, place, assists and result. V2 then changes only the scoring and the ending.

- **Race:** first of the two.
- **Police:** most catches, or one flees while the other chases, then swap.
- **Outlaws:** most police cars bumped away.

**Fairness.** Each player gets a pictured helper with three levels: *drives for me*, *helps me steer*, *just me*. A small light on the car shows it is on, so help is never secret. Catch-up help goes to whoever is behind, with more for the higher levels. "Always wins" then means the computer cars never beat either player; between the two, the result is real. Both players get confetti.

## 4. Technical detail

### What assumes one player
| File | Where | Assumption |
|---|---|---|
| `race.js` | constructor, `setSteer`, `boost`, `step` | One `player`, `input`, `idle`, `manualT`, `stats` and `bolt`; `autodrive` and `alwaysWin` shared by all; events don't say whose they are |
| `race.js` | `_gap`, `_chase`, `_aim`, `_hunt`, `_reach` | Rivals, police and `quarry` react to one car |
| `race.js` | `_collide`, `_catch` | Only one car is a player. With two, a police player touching the partner would **catch** them, and a boosting player would **smash** them |
| `race.js` | `_finish` | The race ends with one car |
| `main.js` | `setupRace`, `state` | One chosen car and paint |
| `main.js` | `place`, `chase`, `camS`, `resize` | One camera decides visibility and far models |
| `main.js` | `onEvent`, `frame` | One shake, flash, slow motion, engine sound, HUD and result |
| `post.js` | `setSize`, `render` | One camera, drawn to the whole canvas; shadows redrawn on every call |
| `lib/world.js` | `update` | Shadows and level animation follow one car and one camera |
| `fx.js` | `Trail.update`, `updateRig`, `Fx.update` | Trails and speed streaks face one camera; one boost light |
| `ui.js` | key handlers, `_steer`, `_boost` | WASD and arrows feed the same `keys` set |
| `ui.js` | `updateHUD`, `showResults`, `_save` | One HUD, result and saved car |

Several tracks also hide or animate things by one camera or one `player.s`, including coast, neon, canyon, reef and site.

### Order of work
1. **`post.js` and `main.js`:** a throwaway two-view speed test.
2. **`race.js`:** a `players` list. One-player results must stay identical for the same seed. Add two-player rows to `tools/sim.mjs`: both idle, one idle, both boosting, one stuck left. The team must win 25 of 25.
3. **`ui.js`:** separate keys per player.
4. **`main.js`, `world.js`, `fx.js`, tracks:** per-player cameras and effects. Turn slow motion off for two, because one player's flip would slow both.
5. **HUD, picker, results and sound:** place and lap are shared; each player keeps a boost button.
6. **Police and Outlaws**, once their one-player rules settle.

### Frame-rate numbers
Limits per frame from AGENTS.md: high 220 draw calls and 850k triangles, medium 140 and 450k, low 90 and 220k.

- **Pixels:** about the same, since each view is half the size.
- **Objects:** nearly double. Shadows can be drawn once if the cars stay close, because the shadow area is usually 150 m wide. Assuming shadows are 15–30% of the work, two medium views come to about **240–260 calls and 770–830k triangles**, close to one high view.
- **So draw two-player one step down:** ultra uses high, high uses medium, and medium uses low (about 155–165 calls, 375–405k).
- **Post-processing:** use one half-size set of buffers twice, then copy each result to its side.
- **Reflections:** neon's mirror redraws for every camera, but only on high. Stepping down to medium avoids it.
- **No shortcut:** the browser feature that draws two views at once, [OVR_multiview2](https://developer.mozilla.org/en-US/docs/Web/API/OVR_multiview2), isn't available on Macs.

### Two people, one keyboard
Ordinary keyboards only guarantee **any two keys at once**. A third can be ignored when the keys form a [rectangle in the hidden wiring](https://deskthority.net/wiki/Rollover,_blocking_and_ghosting). The wiring differs by model, and I found no reliable list of bad WASD and arrow pairs. Many keyboards also stop at six keys.

- **Most at risk:** both players steering while one boosts (A + ← + W, D + → + ↑), then both steering and boosting.
- **Design for it:** boost is a tap, never a hold. Self-driving means a lost key costs little.
- **Avoid Shift, Ctrl, Alt and Cmd.** Five Shift taps open [Sticky Keys](https://www.ghacks.net/sticky-keys-windows/) on Windows, and Ctrl+W closes the tab. The game also ignores new key presses while Ctrl, Alt or Cmd is held, so one leaning elbow would block both players.
- **Test:** a small developer page that lights up held keys, tried on several real keyboards.

### Gamepads and touch
Gamepads come fairly cheap once each player has their own input: browsers can read them directly, and they avoid the keyboard limit. Touch doesn't come cheap: a phone is too small for two sets of buttons and has the tightest speed limit.

## 5. What would help network play later
- Keep `race.js` free of drawing, and send every action through a player number.
- Step the race in equal slices. Today the last slice of each frame varies.
- Keep the random seed, and make the race state easy to copy.
- The public game currently sends nothing to anyone. Network play would change that promise, so it needs its own decision.

## 6. Decisions for the owner
1. **Is slightly plainer scenery acceptable in two-player?** Suggested: yes. Smoothness matters more.
2. **Should the car behind get quiet help to stay close?** Suggested: yes in V1; visible and adjustable in V2.
3. **Should V1 hide which player finished first?** Suggested: yes. One trophy, both cars.
4. **May the two-player picker break the "arrows only move the highlight" rule?** Suggested: yes, on that screen only, because two people choose at once.
