# Monster Stadium: research notes

A made-up night show: crushed cars, stunt trucks, a fairground, a mud run and a very loud crowd. All trucks, signs, creatures and places are our own.
Code: `game/js/levels/stadium.js` and `game/js/levels/stadium/`.

## What we learned and how it is used

| Real thing | Source | In the game |
|---|---|---|
| A stadium wave travels about 12 m/s (some 20 seats a second), 6 to 12 m wide, usually clockwise | [Farkas, Helbing, Vicsek, Nature 419, 2002](https://www.nature.com/articles/419131a), [preprint](https://arxiv.org/abs/cond-mat/0210073) | The wave runs all the way round the bowl. It moves about four times faster than real life so a racing driver notices it |
| Upper tiers are steeper than lower ones, so everybody can see over the row in front | [Athletic Business](https://www.athleticbusiness.com/facilities/stadium-arena/article/15141215/championship-caliber-seating-configurations-for-spectator-facilities), [FIFA stadium guidelines](https://publications.fifa.com/fr/football-stadiums-guidelines/technical-guideline/stadium-guidelines/seating-and-standing-areas) | Lower tier about 26 degrees, upper about 37 (our estimates), with stairs, doors, a row of boxes and lit boards to break up the colour |
| Corner floodlight masts are roughly 30 to 50 m tall | [ZGSM](https://zgsm-china.com/?p=5465), [UEFA lighting guide](https://documents.uefa.com/r/UEFA-Stadium-Lighting-Guide-2023-2023/) | Six masts of 74 to 80 m, larger than life so they show above the roof, plus a line of lamps on the roof edge |
| Monster trucks are about 12 ft tall and wide, at least 10,000 lb, on 66 inch tyres with about 30 inches of suspension travel | [Wikipedia](https://en.wikipedia.org/wiki/Monster_truck), [Truck body facts, PDF](https://www.monsterjam.com/wp-content/uploads/2023/12/Monster-Jam-Truck-Body-Facts-ENGLISH.pdf), [The News Wheel](https://thenewswheel.com/?p=102403) | Modelled at that size with axles, springs and frame showing, then drawn 1.35 to 1.9 times larger in the stunts so they read at speed |
| Show floors are built from hundreds of truckloads of dirt | [The News Wheel](https://thenewswheel.com/?p=125352) | Clods, ruts, tread prints, mounds and rows of small bumps instead of a flat brown floor |
| Large crowds can be drawn as flat pictures that turn to the viewer, up close and far away | [Dobbyn et al., 2005](https://history.siggraph.org/?p=113932) | Each card holds 3 to 5 people. The shader picks a pose, outfit and skin tone for every seat |
| No more than three flashes a second, and small flashes are safer than large ones | [WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html) | Fireworks and flames swell slowly. Camera flashes are a few pixels wide. There is no full-screen flash |

Not confirmed by a source: gangway widths, door spacing and exact tier angles. Those were chosen by eye.

## Rules we set ourselves

- **Crushing never slows anybody.** The race only knows one long, low ramp. The wrecks stand on it and are squashed to exactly its surface as a car arrives, then spring back.
- The wrecks are empty junk: rust, odd doors, missing wheels and bonnets.
- Stunts are driven by the player's place on the lap, so nobody can miss them, whatever their speed.
- The robot dragon and the inflatable monster are toys: round eyes, big teeth, silly arms.
- No adverts, sponsors, alcohol or gambling. Signs with a name use the name from the settings.
