# Cars QA: changes for files other people own

`game/js/cars/ride.js` is written and tested, but nothing calls it until change 1 is in. Both changes were tried together in a copy of the game.

## 1. `game/js/main.js`: put the wheels on the road

**Why.** `place()` moved the whole car, wheels included, as one stiff block at the height of the middle of the car. Body roll and pitch therefore lifted the wheels: up to 7-10 cm clear of the road and 15 cm into it in bends, crests, dips and on ramps. `settle()` fits the car to the road under its four wheels, and lets the body lean on its springs while the tires stay down. In the air the wheels hang a little.

Add as the first import:

```js
import { settle } from './cars/ride.js';
```

In `place(i, dt)`, old text (the first lines of the function):

```js
  const c = race.cars[i], m = cars[i], f = i ? F : F0; race.track.frame(c.s, f); const g = m.group, k = race.tumble(c); M.makeBasis(X.copy(f.right).negate(), f.up, f.tan); g.quaternion.setFromRotationMatrix(M); const drift = c.slip;
  E.set(-c.pitch + k.pitch, -(c.yaw + drift) + k.yaw, c.roll + k.roll, 'YXZ'); g.quaternion.multiply(QA.setFromEuler(E)); const sus = c.air ? 0 : Math.sin(t * 31 + i) * .006 * c.v / 70; g.position.copy(f.pos).addScaledVector(f.right, c.d).addScaledVector(f.up, c.h + .02 + sus);
  if (k.roll || k.pitch) { const cy = m.dims.height * .5; X.set(0, cy, 0).applyQuaternion(g.quaternion); g.position.addScaledVector(f.up, cy).sub(X); } // spin about the body centre
```

New text (one line, the rest of the function stays):

```js
  const c = race.cars[i], m = cars[i], f = i ? F : F0; race.track.frame(c.s, f); const drift = c.slip, g = settle(m, c, race, f, race.tumble(c), dt, t);
```

`node tools/ground.mjs` fails without this change and passes with it. It sets `car.travel`, which nothing else needs to touch. If a second player or another view is added, every car placed on the track must go through `settle()`.

## 2. `game/js/fx.js`: dust starts behind the tire, not in front of it

**Why.** Dust was born at one fixed spot under the back of the car, at full strength. On tall cars (Sandstomper, Quickfire, the monster trucks) that is a pale blob over the lower half of the back tires, hiding where they touch the ground, so the car seems to hover. Now each puff starts at the road just behind that car's own tire and fades in. Tire smoke in a drift moves with it but keeps its strength.

Old:

```js
gravity = 0, drag = 0 } = {})
```

New:

```js
gravity = 0, drag = 0, soft = 0 } = {})
```

Old:

```js
(Math.random() - .5) * 2, 0], i * 4);
```

New:

```js
(Math.random() - .5) * 2, soft], i * 4);
```

Old:

```js
this.a0[i] * f * Math.min(1, (1 - f) * 8 + .2);
```

New:

```js
this.a0[i] * f * (this.a[i * 4 + 3] ? Math.min(1, (1 - f) * this.a[i * 4 + 3]) : Math.min(1, (1 - f) * 8 + .2));
```

Old:

```js
w = r.car.dims.width / 2 - .25, z = r.car.dims.wheelbase / 2,
```

New:

```js
[w, zr, R] = r.car.contact[2],
```

Old:

```js
p.set(s * w, .14, -z).applyMatrix4(m)
```

New:

```js
p.set(s * w, .06 + r.car.travel[s > 0 ? 2 : 3], zr - R - .3).applyMatrix4(m)
```

Old:

```js
gravity: T.fall, drag: .3 });
```

New:

```js
gravity: T.fall, drag: .3, soft: dust ? 2 : 0 });
```

Each old text appears exactly once in the file.

## 3. `AGENTS.md`: one row for the table of checks

```md
| A car's wheels, `cars/ride.js`, a ramp or the road's shape | `node tools/ground.mjs <url> [tracks] [low,high] [cars]`: no tire more than 3 cm off the road standing, 6 cm moving |
```
