# UX plan (after v1)

Order: desktop keyboard first, then touch.

## 1. Desktop keyboard (built)
The whole game works with the arrow keys and Enter. `node tools/keys.mjs` plays it that way.
- **One rule in every menu:** arrows move the highlight to the nearest thing that way, Enter or Space chooses it, Escape goes one step back.
- **Where you are and what is chosen look different.** An icy blue ring with a bouncing pointer is "you are here"; yellow, the tick and the white ring
  still mean "chosen". The ring appears with the first key and goes away for a mouse or a finger.
- **The menu starts on GO,** so Enter or Space races at once. Left from GO goes to the chosen track and Right does nothing. Left and Right used to change the car
  and Up and Down the track, without showing it. Keeping that only on GO would give the same key two meanings on one screen. Up from GO is the three games,
  then the paint button and the big yellow arrows beside the car. Down does nothing in a race except switch the siren.
- **Down from the tracks, or Escape anywhere on the menu, goes back to GO,** so choosing the first of twelve tracks is never a long walk back.
- **Pause** starts on Keep racing, **results** on Next track, **settings** on Close, so a stray Enter there does no harm.
- **In a race** Enter pauses, so it no longer boosts. A key held since the menu, or a second press within 0.6 seconds, is ignored.
- **A list of controls** is in the settings sheet, with the touch buttons on touch devices. No remapping yet.

## 2. Touch (built)
Phones and tablets have their own layout; computers are unchanged. The rules are in AGENTS.md under "On screen during a race"; `node tools/touch.mjs` checks them.
- **Upright menu:** the title shares its row with "who drives" and settings, and the car's arrows and customizer sit in one row under the car, so nothing covers the car and it is
  drawn larger. When the browser's bars leave little height, the kinds of car move into the customizer; the arrows still go through every car.
- **Phone on its side:** two parts. The car, its arrows and the tracks on the left; who drives, the four games and GO in a column under the right thumb.
- **Customizer:** colors, finishes and the police version are all on one screen, 48 px or more each.
- **Race:** arrows larger when upright, and lower on a sideways phone, just above a slightly smaller bottle. The list of flames is one row on a sideways phone.
- **Pause and results:** upright, the big button is in the lower half with Home and Again side by side under it. They used to run into the gear and the podium on short phones.
- **Settings:** the list of controls shows keys only after somebody uses a keyboard.
- **Still to check on a real phone:** reach with a small hand, the swipe-from-the-edge gestures, and the browser's bars coming and going.

## Idea to explore: a car configurator
Now that cars have their own row of kinds, paint and finish could move into the car picker as a small configurator, which would free space on the main menu. Built: see the car customizer below.

## Game modes and the car customizer (built)
How they work and the rules for changing them: AGENTS.md, "The three games".
- **Three modes, picked by picture:** Race (what exists today), Police (you drive a police car and catch the bad guys), Outlaws (you get away from the police, and can crash into their cars).
- **Every car has a police version.** It can also be chosen for an ordinary race.
- **Lights and siren** can be switched on and off during a race: a key, a click, and a button on touch screens. Only shown when driving a police car.
- **Car customizer:** its own screen for color, finish and the police version. This moves paint off the main menu and frees space for the modes.
- **Rescue Vehicles:** a fifth kind of car, with a standard police car, a fire truck and an ambulance. Lights and siren are built in.

## Two players on one computer (after the police modes ship)
Research and proposals first, then build.
- **One keyboard:** W, A, S, D for one player, the arrow keys for the other.
- **Version 1 is co-op (built), version 2 is competitive.** Both work in every game mode.
- **Not now:** playing over a network.

**Decided:** build both A (split screen, same team, in every mode) and C (one vehicle, two jobs) from [the proposals](multiplayer_proposals.md).
C becomes its own Fire mode, beside Police: one drives the fire truck, the other aims the water. Still after the police modes ship.

**Decided:** the second seat in a police car gets a giant suction-cup grabber on a rope. Left and Right aim, Up fires, Down swaps seats, the same as the
water. It sticks to a bad guy's car with a "thwop" and reels them in while the driver closes the gap. A miss springs back at once.

**Built in version 1:** split screen in Race, Police and Outlaws; a picker where both choose at once; joining and leaving from the pause screen; one team, one trophy. The rules are
in AGENTS.md under "Two players, one keyboard".

**Next for two players:** the competitive version, two pads, tablets (two touch halves), and a try on a real laptop: its speed is so far only an estimate.

**Assumed unless told otherwise:** Fire mode can be played alone, with the other seat working itself; the car behind gets a little help in co-op;
one shared trophy.

## From players (built)
- **Settings from the pause screen.** A player didn't find the gear until late. Reach the same sheet mid-race, picture quality included, and come back to the race where it was.
- **Spin move.** Double-tap left or right to whirl the car around once. Anything it touches goes flying, as with a boost. Works by touch and by keyboard.
- **A touch of drift.** The back steps out in bends, with a slight wisp of smoke from the rear tires: more in sharper bends, dust instead on dirt, spray on wet or underwater roads. With self-driving on it is only for show; steering yourself, you control it.
- **"Drive for me" or "I'll drive".** One picture button on the main menu that turns self-driving and "always wins" on or off together. Decided: easy mode
  stays on by default. The two separate switches stay in settings; if they differ, the button shows whether the car drives itself. Nobody's saved choice
  changes, GO is still one press away, and the button works by touch, mouse and keyboard.

## Controllers (built, not yet tried with a real one)
How it works and who drives what: [controllers.md](controllers.md).

Play with a paired Xbox controller, or any pad the browser reports with the "standard" layout, wherever the browser's Gamepad API is available.
- **Race:** left stick or D-pad steers, A or the right trigger boosts, X switches lights and siren, a quick double flick (or a shoulder button) spins, Menu pauses.
- **Menus:** the stick or D-pad moves the same highlight as the arrow keys, A chooses, B goes back. The controls list shows pad buttons once a pad is used.
- **Joining in:** browsers hide a pad until a button is pressed on it. Unplugging or a flat battery mid-race pauses the game.
- **Two players:** two pads, or one pad and the keyboard. This also avoids the limit on how many keys a keyboard can report at once.
- **Rumble** where the browser supports it: small, for boosts and bumps, with a switch in settings.
- **Checked:** current browsers allow controllers on plain http pages too, so the home-network address works.
- **Testing:** simulated pads in the automatic tests (`tools/padplay.mjs`). Still to do: a real controller in Chrome, Firefox and Safari.

## Boost meter (built)
Chosen from eight designs: a bottle with three glass chambers whose rings turn white-hot when a boost is ready. A part charge shows as embers, bottles fly in from where
they were earned, and a boost burns down in blue. How to read it: AGENTS.md, "On screen during a race". Still to come: a bottle for each crash.
Everything counts in nitrous bottles: the meter holds nine, and three make one boost.

| What happens | Bottles |
|---|---|
| Pick up a bottle | 1 |
| Crash another car (new) | 1 |
| Land a trick off a jump | 3 |
| Boost | uses 3 |

Crashing by boosting or spinning both count, in all three games. Check that chained crashes don't turn into an endless boost, and that "I'll drive" can still be lost.

## Visual QA pass (after two players, the boost meter and Fire mode have shipped, before controllers)
Several agents, each with its own area, looking for anything that breaks the picture. Measure with a tool first, then confirm by eye.

- **Cars on the road:** every vehicle, police versions included, on every track and quality level: wheels touch the ground, neither floating nor sinking, on flat road, slopes, banks, ramps, landings, in drifts and spins. Reported: Sandstomper seems to float while driving.
- **Things inside other things:** signs in cliffs, trees in buildings, props in the road, scenery poking through walls and tunnels.
- **Moving things:** birds, creatures, planes, trains, boats and crowds followed for a whole loop, checking for paths through solid objects.
- **Cameras:** chase, finish, podium, garage and both split-screen halves never go inside anything.
- **Surfaces:** flicker where two overlap, gaps, seams, things popping into view, shadows detached from what casts them.
- **Every mode:** Race, Police, Outlaws, Fire, one player and two.

Each finding gets a track, a place on the lap, a picture and a severity. Fix, then look again from the same spot. Checks that can be automated stay as tools, so new cars and tracks are covered too.
