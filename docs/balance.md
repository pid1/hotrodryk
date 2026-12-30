# Balance baseline

Wins and time spent boosting for each way of playing, averaged over all twelve tracks with 25 races each (two laps). "Before" is a boost for every three bottles on the road and one for a trick. "Now" adds a bottle for each crash.
Compare with this after changing nitrous, speed or crashes: `node tools/balance.mjs <track> [git ref] [race|police|outlaw]`.

"Fair" is always-wins off. "I'll drive" is also always-wins off, steering by hand. A child steers now and then and boosts every 4.5 seconds. A masher presses boost all the time. A hunter steers at the nearest car and boosts whenever it can.

| Game and driver | Wins before | Wins now | Boosting before | Boosting now |
|---|---|---|---|---|
| Race hands off | 100% | 100% | 28% | 28% |
| Race masher | 100% | 100% | 71% | 72% |
| Race spins + boosts | 100% | 100% | 23% | 27% |
| Race hunter | 100% | 100% | 82% | 83% |
| Race fair, hands off | 0% | 0% | 0% | 0% |
| Race fair, child | 99% | 100% | 40% | 41% |
| Race fair, masher | 100% | 100% | 72% | 72% |
| Race fair, hunter | 100% | 100% | 82% | 83% |
| Race I'll drive, idle | 0% | 0% | 0% | 0% |
| Race I'll drive, child | 40% | 47% | 21% | 23% |
| Race I'll drive, masher | 1% | 3% | 15% | 15% |
| Race 2P mashers | 100% | 100% | 51% | 52% |
| Race 2P fair, children | 100% | 100% | 40% | 40% |
| Race 2P fair, mashers | 100% | 100% | 51% | 52% |
| Police hands off | 100% | 100% | 40% | 42% |
| Police masher | 100% | 100% | 46% | 48% |
| Police spins + boosts | 100% | 100% | 24% | 29% |
| Police hunter | 100% | 100% | 48% | 50% |
| Police fair, hands off | 49% | 49% | 0% | 0% |
| Police fair, child | 75% | 83% | 33% | 38% |
| Police fair, masher | 100% | 100% | 46% | 49% |
| Police fair, hunter | 100% | 100% | 48% | 52% |
| Police I'll drive, idle | 0% | 0% | 0% | 0% |
| Police I'll drive, child | 21% | 25% | 21% | 24% |
| Police I'll drive, masher | 12% | 11% | 15% | 15% |
| Police 2P mashers | 100% | 100% | 46% | 48% |
| Police 2P fair, children | 100% | 100% | 36% | 41% |
| Police 2P fair, mashers | 100% | 100% | 45% | 48% |
| Outlaw hands off | 100% | 100% | 28% | 28% |
| Outlaw masher | 100% | 100% | 66% | 74% |
| Outlaw spins + boosts | 100% | 100% | 24% | 36% |
| Outlaw hunter | 100% | 100% | 42% | 64% |
| Outlaw fair, hands off | 14% | 0% | 0% | 0% |
| Outlaw fair, child | 83% | 89% | 41% | 53% |
| Outlaw fair, masher | 99% | 99% | 67% | 74% |
| Outlaw fair, hunter | 75% | 85% | 42% | 64% |
| Outlaw I'll drive, idle | 0% | 0% | 0% | 0% |
| Outlaw I'll drive, child | 32% | 36% | 22% | 30% |
| Outlaw I'll drive, masher | 10% | 9% | 15% | 17% |
| Outlaw 2P mashers | 100% | 100% | 50% | 57% |
| Outlaw 2P fair, children | 92% | 95% | 39% | 51% |
| Outlaw 2P fair, mashers | 100% | 99% | 50% | 57% |

## One car, two jobs

Fire, and Police with the suction cup. Wins and boosting averaged over all twelve tracks, 25 races each: `node tools/crewsim.mjs <track> [fire|police]`. A good helper aims at the nearest fire or bad guy and presses when the ring is on it.

| Game and people | Wins | Boosting |
|---|---|---|
| Fire hands off, masher, stuck left, swapping seats (always wins) | 100% | 0-77% |
| Fire fair, hands off | 3% | 0% |
| Fire fair, child | 65% | 36% |
| Fire fair, masher | 84% | 76% |
| Fire fair, steers to the side of the fire | 100% | 0% |
| Fire I'll drive, idle | 1% | 0% |
| Fire I'll drive, child | 73% | 22% |
| Fire 2P fair, idle | 2% | 0% |
| Fire 2P fair, two children | 46% | 36% |
| Fire 2P fair, a good helper | 98% | 36% |
| Police partner, any (always wins) | 100% | 0-57% |
| Police partner fair, idle | 49% | 0% |
| Police partner fair, children | 100% | 39% |
| Police partner fair, a good helper | 100% | 39% |

Two children do a little worse in Fire than one with the pump: a small hand on the hose misses more. Always wins hides that; if it matters without it, raise `HAND` in `game/js/crew/rules.js`.

What keeps it in hand:

- A crash pays at most once every 3 seconds (`CRASH_REST` in `game/js/race.js`). Without it a hunter in Outlaws boosted 97% of the time.
- With always-wins off, the police hold a higher speed at the end of an Outlaws race, because players now have more boosts to beat them with.

`tools/same.mjs` compares races with a git ref, HEAD by default. Races differ on purpose from every version before crash bottles; the commit that added them is the new baseline.
