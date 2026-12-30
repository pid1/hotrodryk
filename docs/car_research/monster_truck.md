# Monster truck: research notes for Rumblesaur

General construction and proportion facts only. No real truck, name, theme, body or livery is copied.

## What the sources say
| Topic | Finding | Source |
|---|---|---|
| Tyres | 66 in (1.68 m) tall, 43 in (1.09 m) wide, on 25 in rims: rim is about 38% of the diameter, width about 65% | [1] [2] |
| Tyre + wheel weight | about 645 lb (293 kg) each | [3] [4] |
| Tread | Deep separate lugs, historically hand-cut. The current series tyre has extra support blocks under the shoulder, deeper centre tread, shallower shoulder | [3] [5] [6] |
| Overall size | about 10.5-12 ft tall, 12-12.5 ft wide, 10,000-12,000 lb. The tyre is about half the height and most of the width | [1] [3] |
| Chassis | Custom welded tube frame, 2 in x .120 wall in one builder's account; triangulated instead of big rails | [1] [7] |
| Suspension | Four-link at each solid axle: links run from frame to axle, upper pair angled to hold the axle sideways; big rod ends at each end | [1] [3] [7] |
| Shocks | Long nitrogen shocks or coil-overs, 18-30 in stroke; up to 4 per wheel; bump stops and limit straps | [1] [3] [7] [8] |
| Axles | Heavy truck axles with planetary reduction at the hubs, so a drum-like hub sticks out of the wheel | [1] |
| Steering | Hydraulic, all four wheels | [1] |
| Engine | Supercharged, methanol, up to 575 cu in, mounted behind the driver | [1] |
| Exhaust | "Zoomies": four short upturned pipes a side | [9] |
| Body | One-piece fibreglass shell bolted to the frame; driver sits in the centre; clear polycarbonate shields | [1] |

## Gaps
No source gave a trustworthy wheelbase or overall length. No source covered livery colour. The sites for [5] and three others refused
or failed to load, so claims marked [5] come from search excerpts only. Wheelbase, colour and tread layout are our own design choices.

## Decisions for Rumblesaur (limits: 2.6 x 5.2 x 2.7 m)
- Tyres 1.45 m tall on 0.55 m rims (38%), over half the truck's height, tyres wider apart than the body.
- Sill about 1.3 m up so daylight, frame, links, shocks and axles all show. Colour the frame brightly, or it reads as a black void.
- Solid axles, 4 links and 4 shocks each, all ending at real brackets. Links stay inside the front tyres' steering sweep.
- Blown V8 in the bed behind the cab with 4 chrome zoomies a side: the best view of it is the chase camera.
- Dinosaur cues are shapes, not a costume: brow over round lamps, smile grille, nostril vents, roof plates, tone-on-tone flank bars, footprint on the tailgate.
- Tone-on-tone markings multiply the player's paint, so they work with every colour and finish.

## Sources
1. https://en.wikipedia.org/wiki/Monster_truck
2. https://engineerfix.com/what-size-are-monster-truck-tires/ (search excerpt)
3. https://engineerfix.com/how-tall-are-monster-trucks-a-look-at-their-massive-size/
4. https://www.monsterjam.com/wp-content/uploads/2023/12/Monster-Jam-Truck-Body-Facts-ENGLISH.pdf (search excerpt)
5. https://www.bkt-tires.com/ww/us/blog/events/behind-the-scenes-of-bkt-tires-for-monster-jam-10-years-of-adventure-and-innovation (search excerpt)
6. https://csmonitor.com/1999/0831/p22s2.html (search excerpt, early tyres carved by hand)
7. https://www.therangerstation.com/Magazine/winter2007/monstertech.shtml
8. https://www.racingjunk.com/news/so-you-want-to-build-a-monster-truck
9. https://www.dragzine.com/news/building-stainless-steel-zoomie-headers and RC zoomie listings (search excerpts)

## Rebuild: shared running gear, three themed trucks
The running gear now lives in `cars/monster.js` and is shared by Rumblesaur (dinosaur, pickup), Tusker (woolly mammoth, van cab) and Pincher (crab, bubble cab).
Photographs studied, measured ratios and what each one changed are in [references.md](references.md).
