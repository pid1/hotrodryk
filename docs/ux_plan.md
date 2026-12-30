# UX plan (after v1)

Order: desktop keyboard first, then touch.

## 1. Desktop keyboard (built)
The whole game works with the arrow keys and Enter. `node tools/keys.mjs` plays it that way.
- **One rule in every menu:** arrows move the highlight to the nearest thing that way, Enter or Space chooses it, Escape goes one step back.
- **Where you are and what is chosen look different.** An icy blue ring with a bouncing pointer is "you are here"; yellow, the tick and the white ring
  still mean "chosen". The ring appears with the first key and goes away for a mouse or a finger.
- **The menu starts on GO,** so Enter or Space races at once. Left from GO goes to the chosen track and Right does nothing. Left and Right used to change the car
  and Up and Down the track, without showing it. Keeping that only on GO would give the same key two meanings on one screen. Changing the car is
  now Up, Up, then Enter on the big yellow arrow.
- **Down from the tracks, or Escape anywhere on the menu, goes back to GO,** so choosing the first of twelve tracks is never a long walk back.
- **Pause** starts on Keep racing, **results** on Next track, **settings** on Close, so a stray Enter there does no harm.
- **In a race** Enter pauses, so it no longer boosts. A key held since the menu, or a second press within 0.6 seconds, is ignored.
- **A list of controls** is in the settings sheet, with the touch buttons on touch devices. No remapping yet.

## 2. Touch
- Every button within easy reach of a thumb, on real phones.
- Probably a separate phone layout that collapses parts of the menu.

## Idea to explore: a car configurator
Now that cars have their own row of kinds, paint and finish could move into the car picker as a small configurator, which would free space on the main menu. Shape not decided.
