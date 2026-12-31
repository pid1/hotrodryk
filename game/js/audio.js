// All sound in the game is synthesised here: engine, effects and four original tunes. No samples, no network.
// The graph takes any BaseAudioContext (new GameAudio({context: offlineCtx})) so it can be rendered and measured in tests.

const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x) || 0;
const lerp = (a, b, t) => a + (b - a) * t;
const mtof = m => 440 * 2 ** ((m - 69) / 12);
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pc = s => NOTE[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0);
const midi = s => { const m = /^([A-G][#b]?)(-?\d)$/.exec(s); return pc(m[1]) + 12 * (+m[2] + 1); };
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus: [0, 5, 7], 5: [0, 7] };
const chord = s => { const m = /^([A-G][#b]?)(.*)$/.exec(s); return { root: pc(m[1]), iv: QUAL[m[2]] }; };
// closest inversion around a centre note keeps the voice leading smooth without writing voicings by hand
const voicing = (c, centre) => c.iv.map(i => { let n = c.root + i; while (n < centre - 6) n += 12; return n; }).sort((a, b) => a - b);
function rng(seed) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); }

/* ------------------------------------------------------------------ songs */
// 16 steps to the bar (a section can say `bar: 12` for waltz time). Melody tokens: note/length in 16ths, "-" rest, "*" tremolo picked. Bass letters are relative to the
// chord: r root, 5 fifth, o octave, 3 third, 7 seventh, n = semitone below the next root. "-" holds, "." rests.
const SONGS = {
  // swung garage groove: organ, twangy guitar, finger snaps
  menu: {
    bpm: 98, swing: .3, bassTone: 'round', level: 1, order: ['A', 'B', 'A', 'C'],
    A: {
      chords: 'Am7 D7 Am7 D7 Am7 D7 F E7',
      k: ['X..x..X...x.....', 'X..x..X...x..o..'], s: ['....X.......X...', '....X..o....X..o'], h: ['x.ox.oxox.ox.oxo'], snap: ['....x.......x...'],
      bass: ['r--.r.o.r.5-7.n.'], comp: ['..x...x-..x.....', '..x...x-..x..x..'], compTone: 'organ',
      lead: 'guitar', tune: 'A4/2 C5/2 -/2 D5/1 Eb5/1 E5/3 D5/1 C5/2 A4/2 | -/4 F#4/2 A4/2 C5/3 A4/5 | A4/2 C5/2 -/2 D5/1 Eb5/1 E5/3 G5/1 E5/4 | -/4 D5/2 C5/2 A4/3 F#4/5 | A4/2 C5/2 -/2 D5/1 Eb5/1 E5/3 D5/1 C5/2 A4/2 | -/2 A5/2 G5/2 E5/2 D5/2 C5/2 A4/4 | C5/3 A4/3 F4/2 -/2 A4/2 C5/2 F5/2 | E5/3 D5/3 B4/2 G#4/4 -/4',
    },
    B: {
      chords: 'F G Am7 Am7 F G C E7',
      k: ['X.....X.X.....x.'], s: ['....X.......X...'], h: ['x.x.x.x.x.x.x.x.'], sh: ['..o...o...o...o.'],
      bass: ['r---r.o.5---r.n.'], comp: ['X-----..X---....'], compTone: 'organ',
      lead: 'horn', tune: 'A5/6 G5/2 F5/4 C5/4 | B5/6 A5/2 G5/4 D5/4 | C6/6 B5/2 A5/8 | -/4 E5/4 G5/4 A5/4 | F5/6 G5/2 A5/4 C6/4 | B5/6 G5/2 D5/8 | C6/4 G5/4 E5/4 C5/4 | B4/4 D5/4 G#5/4 E5/4',
    },
    C: {
      chords: 'Am7 Am7 D7 D7 Am7 Am7 E7 E7',
      k: ['X..x......x.....'], s: ['................', '..............oo'], h: ['x...x...x...x...'], snap: ['....X.......X...'], tom: ['................', '............h.m.'],
      bass: ['r--.r.o...5-7.n.', 'r--.r.o.r.7.5.3.'], comp: ['................', '........x..x....'], compTone: 'guitar',
      lead: 'pluck', tune: '-/16 | -/8 E5/1 -/1 G5/2 E5/2 C5/2 | -/16 | -/8 D5/1 -/1 F#5/2 A5/4 | -/16 | -/8 A5/1 -/1 G5/2 E5/2 D5/2 | E5/2 -/2 E5/2 -/2 G#5/2 -/2 G#5/2 -/2 | B5/2 B5/2 G#5/2 E5/2 D5/2 B4/2 G#4/4',
    },
  },
  // sunny funk-rock with tropical mallets
  coast: {
    bpm: 116, swing: .12, bassTone: 'funk', level: 1, pump: .35, order: ['A', 'B', 'A', 'C'],
    A: {
      chords: 'Gmaj7 A Bm7 F#m7 Gmaj7 A D A7',
      k: ['X...X...X...X...', 'X...X...X...X..x'], s: ['....x.......x...', '....x..o....x.o.'], clap: ['....x.......x...'], h: ['..x...x...x...x.'], sh: ['xoxoxoxoxoxoxoxo'], conga: ['..h..h.m..h..m.l'],
      bass: ['r..r..o.r..5..o.', 'r..r..o.r.5.o.n.'], comp: ['..x..x....x..x..'], compTone: 'guitar',
      lead: 'pluck', tune: '-/2 B4/2 D5/1 -/1 D5/2 F#5/3 E5/1 -/4 | C#5/3 E5/3 A5/2 -/2 E5/2 C#5/2 E5/2 | -/2 F#5/2 D5/1 -/1 D5/2 B4/3 D5/1 -/4 | C#5/3 A4/3 F#4/2 -/2 A4/2 C#5/2 E5/2 | -/2 B4/2 D5/1 -/1 D5/2 F#5/3 G5/1 -/4 | A5/3 E5/3 C#5/2 -/2 E5/2 F#5/2 G5/2 | F#5/3 D5/3 A4/2 -/2 D5/2 E5/2 F#5/2 | E5/6 -/2 C#5/2 E5/2 A5/4',
    },
    B: {
      chords: 'Em7 A7 Dmaj7 Bm7 Em7 A7 D D',
      k: ['X...X...X...X...'], s: ['....X.......X...', '....X.......X..o'], clap: ['....x.......x...'], h: ['x.x.x.x.x.x.x.x.'], oh: ['..x...x...x...x.'], sh: ['xoxoxoxoxoxoxoxo'],
      bass: ['r.r.o.r.r.r.o.5.'], comp: ['X--.x.X--.x.x...'], compTone: 'stab', pad: true,
      lead: 'horn', tune: 'G5/6 F#5/2 E5/4 B4/4 | C#5/6 D5/2 E5/8 | F#5/6 E5/2 D5/4 A4/4 | B4/4 D5/4 F#5/8 | G5/6 A5/2 B5/4 G5/4 | A5/6 G5/2 E5/8 | F#5/3 F#5/3 D5/2 A4/2 D5/2 F#5/4 | D5/8 -/8',
    },
    C: {
      chords: 'Bm7 Bm7 G A Bm7 Bm7 G A',
      k: ['X.....X...X.....', 'X.....X...X..x..'], s: ['....X.......X...'], h: ['xoxoxoxoxoxoxoxo'], conga: ['h..h..m.h..h..ml'], cow: ['....x.......x...'],
      bass: ['r-.r..7.o..7r.5.', 'r-.r..7.o.7.5.n.'], comp: ['x..x..x.x..x....', 'x..x..x.x..x.xx.'], compTone: 'guitar',
      lead: 'pluck', tune: '-/16 | -/8 F#5/1 -/1 F#5/2 E5/2 D5/2 | -/16 | -/8 E5/1 -/1 E5/2 C#5/2 A4/2 | -/16 | -/8 D5/1 -/1 D5/2 F#5/2 B5/2 | -/8 B4/2 D5/2 G5/2 B5/2 | E5/2 E5/2 G5/2 G5/2 A5/2 A5/2 C#6/2 E6/2',
    },
  },
  // night-drive synthwave: rolling octave bass, arpeggio, big gated snare
  neon: {
    bpm: 118, swing: 0, bassTone: 'saw', level: 1, pump: .55, gated: true, order: ['I', 'A', 'B', 'A'],
    I: {
      chords: 'Fm Fm Db Eb Fm Fm Db C7',
      k: ['X...X...X...X...'], s: ['................', '................', '................', '............X.X.'], h: ['..x...x...x...x.'],
      bass: ['rrorrrorrrorrror'.replace(/(.)/g, '$1')], arp: '0213021302130213', pad: true,
      lead: 'saw', tune: '-/16 | -/16 | -/16 | -/16 | F4/12 G4/4 | Ab4/12 C5/4 | Db5/8 Ab4/8 | G4/8 Bb4/4 C5/4',
    },
    A: {
      chords: 'Fm Fm Db Db Ab Ab Eb Eb',
      k: ['X...X...X...X...', 'X...X...X...X.x.'], s: ['....X.......X...'], h: ['x.xxx.xxx.xxx.xx'], oh: ['..x...x...x...x.'],
      bass: ['rrorrrorrrorrro5'], arp: '0123210301232103', pad: true,
      lead: 'saw', tune: 'C5/6 Ab4/2 F4/8 | -/4 Ab4/4 Bb4/4 C5/4 | Db5/6 C5/2 Ab4/8 | -/4 F4/4 Ab4/4 Db5/4 | C5/6 Eb5/2 C5/8 | -/4 Bb4/4 C5/4 Eb5/4 | Bb4/6 G4/2 Eb4/8 | Bb4/4 C5/4 Db5/4 Bb4/4',
    },
    B: {
      chords: 'Db Eb Fm Cm Db Eb Fm C7',
      k: ['X...X...X...X...'], s: ['....X.......X...', '....X.......X..x'], clap: ['....x.......x...'], h: ['x.x.x.x.x.x.x.x.'], oh: ['..X...X...X...X.'],
      bass: ['rororororororo5o'], arp: '0321032103210321', pad: true, comp: ['X--...X--...X-..'], compTone: 'stab',
      lead: 'saw', tune: 'F5/6 Eb5/2 Db5/8 | G5/6 F5/2 Eb5/8 | Ab5/6 G5/2 F5/4 C5/4 | Eb5/8 G5/8 | F5/4 Ab5/4 Db6/6 C6/2 | Bb5/6 G5/2 Eb5/8 | C6/6 Ab5/2 F5/8 | E5/8 G5/4 C5/4',
    },
  },
  // fiesta by candlelight: bright horns, strummed guitar, marimba break (original tune)
  muertos: {
    bpm: 132, swing: 0, bassTone: 'round', level: 1, order: ['A', 'B', 'A', 'C', 'B'],
    A: {
      chords: 'Am Am E7 E7 Dm Am E7 Am',
      k: ['X.....X.X.......'], s: ['....x..x....x...', '....x..x....x.xx'], sh: ['x.oxx.oxx.oxx.ox'], conga: ['h..h..l.h..hl.l.'],
      bass: ['r...5...r...5.n.', 'r..5..o.r...5.n.'], comp: ['..xx..x...xx..x.'], compTone: 'guitar',
      lead: 'horn', tune: 'E5/3 E5/3 F5/2 E5/4 C5/4 | A4/3 C5/3 E5/2 A5/8 | G#5/3 G#5/3 A5/2 G#5/4 E5/4 | B4/3 D5/3 E5/2 B5/8 | A5/3 F5/3 D5/2 F5/4 A5/4 | E5/3 C5/3 A4/2 E5/8 | D5/3 B4/3 G#4/2 B4/4 D5/4 | C5/4 B4/2 C5/2 A4/8',
    },
    B: {
      chords: 'C G Am F C G F E7',
      k: ['X...X...X...X...'], s: ['....X.......X...', '....X.......X.xx'], sh: ['x.x.x.x.x.x.x.x.'], clap: ['............x...'], conga: ['..h..hl...h..hl.'],
      bass: ['r...5...r.5.o.n.'], comp: ['..x...x...x.x.x.'], compTone: 'guitar', pad: true,
      lead: 'horn', tune: 'G5/6 E5/2 C5/8 | D5/4 G5/4 B5/8 | A5/6 E5/2 C5/8 | F5/4 A5/4 C6/8 | G5/3 G5/3 A5/2 G5/4 E5/4 | D5/3 D5/3 E5/2 D5/4 B4/4 | C5/4 F5/4 A5/4 C6/4 | B5/6 G#5/2 E5/8',
    },
    C: {
      chords: 'Am G F E7 Am G F E7',
      k: ['X.......X.......'], s: ['................', '................', '................', '............x.xx'], sh: ['x.oxx.oxx.oxx.ox'], conga: ['h..h..l.h..hl.l.'],
      bass: ['r.....5.r...5.n.'], comp: ['....x.......x...'], compTone: 'guitar',
      lead: 'pluck', tune: 'A4/2 C5/2 E5/2 C5/2 A5/2 E5/2 C5/2 E5/2 | G4/2 B4/2 D5/2 B4/2 G5/2 D5/2 B4/2 D5/2 | F4/2 A4/2 C5/2 A4/2 F5/2 C5/2 A4/2 C5/2 | E4/2 G#4/2 B4/2 D5/2 E5/2 D5/2 B4/2 G#4/2 | A5/2 E5/2 C5/2 E5/2 A5/2 C6/2 A5/2 E5/2 | G5/2 D5/2 B4/2 D5/2 G5/2 B5/2 G5/2 D5/2 | F5/2 C5/2 A4/2 C5/2 F5/2 A5/2 F5/2 C5/2 | E5/3 E5/3 G#5/2 B5/4 E5/4',
    },
  },
  // space: driving synth-wave arpeggios under a wide, heroic lead
  space: {
    bpm: 128, swing: 0, bassTone: 'round', level: 1, pump: .35, order: ['A', 'B', 'A', 'C', 'B'],
    A: {
      chords: 'Dm Dm Bb C Dm Dm Gm A',
      k: ['X...X...X...X...'], s: ['....X.......X...', '....X.......X..x'], h: ['..x...x...x...x.'],
      bass: ['r.r.r.r.r.r.r.o.', 'r.r.r.r.r.o.5.o.'], comp: ['x..x..x.x..x..x.'], compTone: 'pluck', pad: true,
      lead: 'pluck', tune: 'D5/2 F5/2 A5/2 F5/2 D5/2 F5/2 A5/2 D6/2 | C6/4 A5/4 F5/8 | D5/2 F5/2 Bb5/2 F5/2 D5/2 F5/2 Bb5/2 D6/2 | C6/4 G5/4 E5/8 | D5/2 F5/2 A5/2 F5/2 D5/2 F5/2 A5/2 D6/2 | E6/4 D6/4 A5/8 | G5/2 Bb5/2 D6/2 Bb5/2 G5/4 Bb5/4 | A5/4 C#6/4 E6/8',
    },
    B: {
      chords: 'Bb C Dm Dm Bb C F A',
      k: ['X...X...X...X...'], s: ['....X.......X...', '....X.......X.xx'], h: ['x.x.x.x.x.x.x.x.'], clap: ['....x.......x...'],
      bass: ['r.r.r.r.o.o.r.r.'], comp: ['X-----x.X-----x.'], compTone: 'organ', pad: true,
      lead: 'horn', tune: 'D5/6 F5/2 Bb5/8 | C6/6 Bb5/2 G5/8 | A5/6 F5/2 D5/8 | F5/4 A5/4 D6/8 | D6/6 C6/2 Bb5/8 | C6/6 D6/2 E6/8 | F6/4 C6/4 A5/8 | E6/8 C#6/8',
    },
    C: {
      chords: 'Dm Am Bb F Gm Dm A A',
      k: ['X.......X.......'], s: ['................', '................', '................', '............x.xx'], sh: ['x.x.x.x.x.x.x.x.'],
      bass: ['r.......r.......'], pad: true,
      lead: 'horn', tune: 'A5/12 F5/4 | E5/12 C5/4 | D5/8 F5/8 | C5/12 A4/4 | Bb4/8 D5/8 | A4/8 D5/8 | E5/8 C#5/8 | A4/4 C#5/4 E5/4 A5/4',
    },
  },
  // undersea city: bubbly mallets over a slow, warm groove
  reef: {
    bpm: 112, swing: .1, bassTone: 'round', level: 1, pump: .3, order: ['A', 'B', 'A', 'C'],
    A: {
      chords: 'Cmaj7 Am7 Fmaj7 G Cmaj7 Em7 Fmaj7 G',
      k: ['X...X...X...X...'], s: ['....x.......x...', '....x.......x..o'], h: ['..x...x...x...x.'], sh: ['xoxoxoxoxoxoxoxo'], conga: ['..h..h.m..h..m.l'],
      bass: ['r..r..5.r..o..5.', 'r..r..5.r.5.o.n.'], comp: ['..x...x...x...x.'], compTone: 'organ', pad: true,
      lead: 'pluck', tune: 'E5/2 G5/2 B5/2 G5/2 E5/4 D5/4 | C5/2 E5/2 A5/2 E5/2 G5/8 | A5/3 G5/3 E5/2 C5/4 E5/4 | D5/4 G5/4 B5/8 | E5/2 G5/2 B5/2 C6/2 B5/4 G5/4 | E5/3 G5/3 B5/2 D6/8 | C6/3 A5/3 F5/2 A5/4 C6/4 | B5/4 A5/4 G5/8',
    },
    B: {
      chords: 'F G Em Am F G C C',
      k: ['X...X...X...X...'], s: ['....X.......X...'], clap: ['....x.......x...'], oh: ['..x...x...x...x.'], sh: ['xoxoxoxoxoxoxoxo'],
      bass: ['r.r.o.r.r.r.o.5.'], comp: ['X--.x.X--.x.x...'], compTone: 'stab', pad: true,
      lead: 'horn', tune: 'A4/6 C5/2 F5/8 | G5/6 F5/2 D5/8 | E5/6 G5/2 B5/8 | A5/4 G5/4 E5/8 | F5/6 A5/2 C6/8 | B5/4 G5/4 D5/8 | E5/4 G5/4 C6/8 | -/8 G4/4 G4/4',
    },
    C: {
      chords: 'Am7 Am7 Fmaj7 Fmaj7 Dm7 Dm7 G G',
      k: ['X.......X.......'], s: ['................', '................', '................', '............x.xx'], sh: ['x.x.x.x.x.x.x.x.'], conga: ['h..h..m.h..h..ml'],
      bass: ['r.......5.......'], arp: '0123210301232103', pad: true,
      lead: 'pluck', tune: 'C6/4 A5/4 E5/8 | -/8 A5/2 B5/2 C6/4 | A5/4 F5/4 C5/8 | -/8 F5/2 G5/2 A5/4 | F5/4 A5/4 D6/8 | -/8 D5/2 F5/2 A5/4 | B5/4 G5/4 D5/8 | D5/2 G5/2 B5/2 D6/2 G5/8',
    },
  },
  // snowy peak: glittering, galloping, with a wide mountain tune
  snow: {
    bpm: 138, swing: 0, bassTone: 'round', level: 1, pump: .3, order: ['A', 'B', 'A', 'C', 'B'],
    A: {
      chords: 'D D G A Bm Bm G A',
      k: ['X...X...X...X...'], s: ['....X.......X...', '....X.......X.x.'], h: ['x.xxx.xxx.xxx.xx'], sh: ['x.x.x.x.x.x.x.x.'],
      bass: ['r.rrr.rrr.rrr.5.'], comp: ['..x...x...x...x.'], compTone: 'pluck', arp: '0213021302130213', pad: true,
      lead: 'pluck', tune: 'F#5/3 A5/3 D6/2 A5/8 | F#5/3 A5/3 E6/2 D6/8 | B5/3 D6/3 G5/2 B5/8 | A5/4 C#6/4 E6/8 | D6/3 B5/3 F#5/2 B5/8 | D6/3 C#6/3 B5/2 F#5/8 | G5/4 B5/4 D6/4 B5/4 | C#6/4 B5/4 A5/8',
    },
    B: {
      chords: 'G A D Bm G A D D',
      k: ['X...X...X...X...'], s: ['....X.......X...', '....X.......X.xx'], clap: ['....x.......x...'], h: ['x.x.x.x.x.x.x.x.'], oh: ['..x...x...x...x.'],
      bass: ['r.r.r.r.o.o.5.5.'], comp: ['X-----x.X-----x.'], compTone: 'organ', pad: true,
      lead: 'horn', tune: 'B4/4 D5/4 G5/8 | A5/6 G5/2 E5/8 | F#5/4 A5/4 D6/8 | B5/6 A5/2 F#5/8 | G5/4 B5/4 D6/8 | E6/6 C#6/2 A5/8 | D6/16 | -/8 A4/4 A4/4',
    },
    C: {
      chords: 'Bm F#m G D Em Bm A A',
      k: ['X.......X.......'], s: ['................', '................', '................', '............x.xx'], tom: ['................', '................', '................', '........l.l.m.mh'], sh: ['x.x.x.x.x.x.x.x.'],
      bass: ['r.......r.......'], arp: '0321032103210321', pad: true,
      lead: 'horn', tune: 'F#5/12 D5/4 | C#5/12 A4/4 | B4/8 D5/8 | A4/12 D5/4 | E5/8 G5/8 | F#5/8 B4/8 | C#5/8 E5/8 | A4/4 C#5/4 E5/4 A5/4',
    },
  },
  // construction site: stomping work-song funk with clanks
  site: {
    bpm: 108, swing: .14, bassTone: 'funk', level: 1, pump: .2, order: ['A', 'B', 'A', 'C', 'B'],
    A: {
      chords: 'A7 A7 D7 A7 A7 A7 E7 A7',
      k: ['X.....X.X.......', 'X.....X.X..X....'], s: ['....X.......X...', '....X.......X..x'], clap: ['....x.......x...'], h: ['x.x.x.x.x.x.x.x.'], cow: ['x.....x.....x...', 'x.....x...x.x...'],
      bass: ['r..r..o.r.7.5.n.', 'r..r..o.7.5.r...'], comp: ['..x..x....x..x..'], compTone: 'guitar',
      lead: 'horn', tune: 'A4/2 A4/2 C5/2 A4/2 E5/4 D5/4 | C5/2 A4/2 G4/4 A4/8 | D5/2 D5/2 F#5/2 D5/2 A5/4 G5/4 | E5/2 C5/2 A4/4 -/8 | A4/2 A4/2 C5/2 A4/2 E5/4 G5/4 | A5/3 G5/3 E5/2 C5/8 | B4/4 D5/4 E5/4 G#5/4 | A5/4 E5/4 A4/8',
    },
    B: {
      chords: 'D G D A Bm G A A',
      k: ['X...X...X...X...'], s: ['....X.......X...', '....X.......X.xx'], h: ['x.x.x.x.x.x.x.x.'], oh: ['..x...x...x...x.'],
      bass: ['r.r.o.r.r.5.o.n.'], comp: ['X--.x.X--.x.x...'], compTone: 'stab', pad: true,
      lead: 'horn', tune: 'F#5/6 E5/2 D5/8 | G5/4 B5/4 D6/8 | A5/6 F#5/2 D5/8 | E5/4 C#5/4 A4/8 | B4/4 D5/4 F#5/8 | G5/6 F#5/2 D5/8 | E5/4 E5/4 A5/8 | C#6/4 A5/4 E5/8',
    },
    C: {
      chords: 'A7 A7 A7 A7 D7 D7 E7 E7',
      k: ['X...X...X...X...'], s: ['................', '................', '................', '............x.xx'], cow: ['x..x..x.x..x..x.'], tom: ['l.l.....l.l.....', 'l.l.....l.m.h.m.'], clap: ['....x.......x...'],
      bass: ['r.....r.7.....5.', 'r.....r.5.7.n...'],
      lead: 'pluck', tune: 'A4/2 -/2 A4/2 C5/2 D5/2 C5/2 A4/4 | -/16 | A4/2 -/2 A4/2 C5/2 E5/2 D5/2 C5/4 | -/16 | D5/2 -/2 D5/2 F#5/2 A5/2 F#5/2 D5/4 | -/16 | E5/2 E5/2 G#5/2 G#5/2 B5/2 B5/2 D6/4 | E6/4 D6/4 B5/4 G#5/4',
    },
  },
  // monster stadium: big fuzzy riffs, stomps and claps
  stadium: {
    bpm: 142, swing: 0, bassTone: 'saw', level: 1, gated: true, order: ['A', 'B', 'A', 'C', 'B'],
    A: {
      chords: 'Em Em G A Em Em C D',
      k: ['X...X...X.X.X...', 'X...X...X.X.X.x.'], s: ['....X.......X...', '....X.......X..x'], h: ['x.x.x.x.x.x.x.x.'],
      bass: ['r.rrr.rrr.rr5.n.'], comp: ['X.xxX...X.xxX...'], compTone: 'guitar',
      lead: 'surf', tune: 'E4/2 E4/2 G4/2 E4/2 A4/4 G4/4 | E4/2 D4/2 E4/4 -/8 | G4/2 G4/2 B4/2 G4/2 D5/4 B4/4 | A4/4 C#5/4 E5/8 | E4/2 E4/2 G4/2 E4/2 B4/4 A4/4 | G4/2 E4/2 D4/4 E4/8 | C5/4 E5/4 G5/4 E5/4 | D5/4 F#5/4 A5/8',
    },
    B: {
      chords: 'C D Em Em C D G B7',
      k: ['X...X...X...X...'], s: ['....X.......X...', '....X.......X.xx'], clap: ['....x.......x...'], ride: ['x.x.x.x.x.x.x.x.'],
      bass: ['r.r.r.r.o.o.r.r.'], comp: ['X-----x.X-----x.'], compTone: 'guitar', pad: true,
      lead: 'horn', tune: 'G5/6 E5/2 C5/8 | A5/6 F#5/2 D5/8 | B5/6 G5/2 E5/8 | G5/4 A5/4 B5/8 | C6/6 B5/2 G5/8 | D6/6 C6/2 A5/8 | B5/4 D6/4 G5/8 | F#5/4 A5/4 B5/8',
    },
    C: { // stomp, stomp, clap: room for the crowd
      chords: 'Em Em Em Em Em Em D D',
      k: ['X...X.......X.X.'], s: ['................', '................', '................', '............x.xx'], clap: ['........X.......'], tom: ['l...l.......l.l.'],
      bass: ['r...r...........', 'r...r.......5.n.'],
      lead: 'horn', tune: '-/16 | E5/2 -/2 E5/2 G5/2 E5/8 | -/16 | E5/2 -/2 G5/2 A5/2 B5/8 | -/16 | B5/2 -/2 A5/2 G5/2 E5/8 | F#5/4 F#5/4 A5/4 A5/4 | D6/4 A5/4 F#5/4 D5/4',
    },
  },
  // Germany: goofy Oktoberfest, spliced from four traditional tunes (all public domain, notes taken from published scores, see docs/music_sources.md):
  // E "Auf de schwaebsche Eisebahne", V "Die Vogelhochzeit", M and N "Muss i denn", W, T and X "O du lieber Augustin"
  germany: {
    bpm: 134, swing: .08, bassTone: 'tuba', level: 1, order: ['E', 'V', 'M', 'N', 'W', 'T', 'X', 'F'],
    E: {
      bar: 8, chords: 'F F Gm Gm F F C7 F F F Gm Gm F F C7 F',
      k: ['X...X...'], s: ['..x...x.', '..x...x.', '..x...x.', '..x...xx'], sh: ['x.x.x.x.'], bass: ['r...5...'], comp: ['..x...x.'], compTone: 'accordion', honk: ['........', '........', '........', '........', '........', '........', '........', '....X...', '........', '........', '........', '......X.', '........', '........', '........', '........'],
      lead: 'clarinet', tune: 'C5/3 C5/1 C5/2 C5/2 | C5/2 C5/2 F5/2 F5/2 | D5/3 D5/1 D5/2 D5/2 | D5/2 D5/2 G5/2 G5/2 | A5/3 G5/1 A5/2 G5/2 | G5/2 F5/2 C5/4 | C5/2 C5/2 D5/2 E5/2 | F5/2 F5/2 F5/4 | C5/2 C5/2 C5/2 C5/2 | C5/2 C5/2 F5/4 | D5/2 D5/2 D5/2 D5/2 | D5/2 D5/2 G5/4 | A5/3 G5/1 A5/2 G5/2 | G5/2 F5/2 C5/4 | C5/2 C5/2 D5/2 E5/2 | F5/2 F5/2 F5/2 D5/2',
    },
    V: { // the birds' wedding: accordion, then clarinet on top
      bar: 8, chords: 'Bb F7 Bb F7 Bb F7 F7 Bb Bb F7 Bb F7 Bb F7 F7 Bb',
      k: ['X...X...'], s: ['..x...x.', '..x...x.', '..x...x.', '..x...xx'], sh: ['x.x.x.x.'], bass: ['r...5...'], comp: ['..x...x.'], compTone: 'accordion', cow: ['x...x...'],
      lead: 'accordion', tune: 'F5/2 D5/2 F5/2 D5/2 | Eb5/2 C5/2 Eb5/2 C5/2 | D5/2 Bb4/2 F5/2 D5/2 | C5/2 F5/2 F5/2 F5/1 D5/1 | Bb4/2 Bb4/2 Bb4/2 F5/1 D5/1 | C5/2 C5/2 C5/2 F5/1 Eb5/1 | D5/2 Bb4/2 C5/2 A4/2 | Bb4/4 -/2 D5/2 | F5/2 D5/2 F5/2 D5/2 | Eb5/2 C5/2 Eb5/2 C5/2 | D5/2 Bb4/2 F5/2 D5/2 | C5/2 F5/2 F5/2 F5/1 D5/1 | Bb4/2 Bb4/2 Bb4/2 F5/1 D5/1 | C5/2 C5/2 C5/2 F5/1 Eb5/1 | D5/2 Bb4/2 C5/2 A4/2 | Bb4/4 Bb4/2 C5/2',
    },
    M: { // everybody up on the benches
      bar: 8, chords: 'Bb Eb F7 Bb F7 Bb Cm F7 Bb Bb Bb Eb F7 Bb F7 Bb Cm F7 Bb Bb',
      k: ['X...X...'], s: ['....X...', '....X.xx'], clap: ['....x...'], sh: ['x.x.x.x.'], hey: ['........', '........', '........', '....X...', '........', '........', '........', '........', '....X...', '........', '........', '........', '........', '....X...', '........', '........', '........', '........', '....X...', '........'],
      bass: ['r...5...'], comp: ['..x...x.'], compTone: 'accordion',
      lead: 'horn', tune: 'D5/4 D5/2 F5/2 | Eb5/4 Eb5/2 G5/2 | F5/4 F5/2 Eb5/2 | D5/8 | F5/4 F5/2 Eb5/2 | D5/4 D5/2 F5/2 | Eb5/4 Eb5/4 | C5/4 F5/4 | D5/8 | -/4 Bb4/2 C5/2 | D5/4 D5/2 F5/2 | Eb5/4 Eb5/2 G5/2 | F5/4 F5/2 Eb5/2 | D5/8 | F5/4 F5/2 Eb5/2 | D5/4 D5/2 F5/2 | Eb5/4 Eb5/4 | C5/4 F5/4 | D5/8 | -/4 Bb4/2 D5/2',
    },
    N: {
      bar: 8, chords: 'F7 F7 Bb Bb Eb Eb F F Bb Bb F7 Bb F7 Bb Cm F7 Bb Bb',
      k: ['X...X...'], s: ['....X...', '....X.xx'], clap: ['....x...'], sh: ['x.x.x.x.'], hey: ['........', '........', '........', '....X...', '........', '........', '........', '........', '........', '........', '........', '....X...', '........', '........', '........', '........', '........', 'X...X...'], honk: ['........', '........', '........', '........', '........', '........', '........', 'X.......', '........', '........', '........', '........', '........', '........', '........', '........', '........', '........'],
      bass: ['r...5...'], comp: ['..x...x.'], compTone: 'accordion',
      lead: 'horn', tune: 'C5/6 D5/2 | Eb5/4 C5/4 | D5/6 Eb5/2 | F5/8 | G5/4 G5/4 | Bb5/4 A5/2 G5/2 | F5/8 | -/4 Bb4/2 D5/2 | F5/4 F5/2 G5/2 | F5/4 F5/2 Bb5/2 | F5/4 F5/2 Eb5/2 | D5/8 | F5/4 F5/2 Eb5/2 | D5/4 D5/2 F5/2 | Eb5/4 Eb5/4 | C5/4 F5/4 | D5/8 | -/8',
    },
    W: { // oom-pah-pah
      bar: 12, chords: 'F F C7 F F F C7 F',
      k: ['X...........'], s: ['....o...o...'], h: ['....x...x...'], bass: ['r...........', '5...........'], comp: ['....x...x...'], compTone: 'accordion',
      lead: 'clarinet', tune: 'C6/6 D6/2 C6/2 Bb5/2 | A5/4 F5/4 F5/4 | G5/4 C5/4 C5/4 | A5/4 F5/4 F5/4 | C6/6 D6/2 C6/2 Bb5/2 | A5/4 F5/4 F5/4 | G5/4 C5/4 C5/4 | A5/4 F5/4 F5/4',
    },
    T: { // the tuba has waited all day for its solo, and a slide whistle keeps interrupting
      bar: 12, chords: 'F F C7 F F F C7 F',
      k: ['X...........'], h: ['....x...x...'], cow: ['....x...x...'], bass: ['............'], comp: ['....x...x...'], compTone: 'accordion',
      lead: 'tuba', tune: 'C3/6 D3/2 C3/2 Bb2/2 | A2/4 F2/4 F2/4 | G2/4 C2/4 C2/4 | A2/4 F2/4 F2/4 | C3/6 D3/2 C3/2 Bb2/2 | A2/4 F2/4 F2/4 | G2/4 C2/4 C2/4 | A2/4 F2/4 F2/4',
      lead2: 'slide', tune2: '-/12 | -/12 | -/12 | -/4 C6/8 | -/12 | -/12 | -/12 | -/4 A6/8',
    },
    X: {
      bar: 12, chords: 'C7 F C7 F F F C7 F',
      k: ['X...........'], s: ['....x...x...'], clap: ['....x...x...'], honk: ['............', '........X...', '............', '........X...', '............', '............', '............', '............'], hey: ['............', '............', '............', '............', '............', '............', '............', '........X...'],
      bass: ['r...........', '5...........'], comp: ['....x...x...'], compTone: 'accordion',
      lead: 'accordion', tune: 'G5/4 C5/4 C5/4 | A5/4 F5/4 F5/4 | G5/4 C5/4 C5/4 | A5/4 F5/4 F5/4 | C6/6 D6/2 C6/2 Bb5/2 | A5/4 F5/4 F5/4 | G5/4 C5/4 C5/4 | F5/12',
    },
    F: { // back on the train, with the whole tent shouting along
      bar: 8, chords: 'F F Gm Gm F F C7 F F F Gm Gm F F C7 F',
      k: ['X...X...'], s: ['..x.X.x.', '..x.X.xx'], cow: ['x...x...'], sh: ['x.x.x.x.'], hey: ['........', '....X...', '........', '....X...', '........', '........', '........', '....X...', '........', '....X...', '........', '....X...', '........', '........', '........', '....X...'],
      bass: ['r...5...', 'r...5.5.'], comp: ['..x...x.'], compTone: 'accordion',
      lead: 'horn', tune: 'C5/3 C5/1 C5/2 C5/2 | C5/2 C5/2 F5/2 F5/2 | D5/3 D5/1 D5/2 D5/2 | D5/2 D5/2 G5/2 G5/2 | A5/3 G5/1 A5/2 G5/2 | G5/2 F5/2 C5/4 | C5/2 C5/2 D5/2 E5/2 | F5/2 F5/2 F5/4 | C5/2 C5/2 C5/2 C5/2 | C5/2 C5/2 F5/4 | D5/2 D5/2 D5/2 D5/2 | D5/2 D5/2 G5/4 | A5/3 G5/1 A5/2 G5/2 | G5/2 F5/2 C5/4 | C5/2 C5/2 D5/2 E5/2 | F5/2 F5/2 F5/4',
    },
  },
  // America: "The Star-Spangled Banner" (tune from about 1775, public domain). First a parade band, then with electric guitar and rock drums
  america: {
    bpm: 126, swing: 0, bassTone: 'round', level: 1, order: ['I', 'A', 'A2', 'B', 'C', 'J', 'D', 'D2', 'E', 'F'],
    I: {
      bar: 12, chords: 'Bb F7', k: ['X...........'], s: ['x.xxx.xxx.xx', 'xxxxxxxxxxXX'], bass: ['r...........'], pad: true,
      lead: 'horn', tune: '-/12 | -/8 F5/3 D5/1',
    },
    J: {
      bar: 12, chords: 'Bb F7', k: ['X...X...X...'], s: ['............', 'x.x.xxxxXXXX'], tom: ['l.l.m.m.h.h.', '............'], bass: ['r...........'], pad: true,
      lead: 'surf', tune: '-/12 | -/8 F5/3 D5/1',
    },
    A: {
      bar: 12, chords: 'Bb Bb C7 F Bb F7 Bb Bb',
      k: ['X...........'], s: ['x..xx.x.x.xx'], h: ['....x...x...'],
      bass: ['r...5...5...'], comp: ['....x...x...'], compTone: 'organ', pad: true,
      lead: 'horn', tune: 'Bb4/4 D5/4 F5/4 | Bb5/8 D6/3 C6/1 | Bb5/4 D5/4 E5/4 | F5/8 F5/2 F5/2 | D6/6 C6/2 Bb5/4 | A5/8 G5/2 A5/2 | Bb5/4 Bb5/4 F5/4 | D5/4 Bb4/4 F5/3 D5/1',
    },
    A2: {
      bar: 12, chords: 'Bb Bb C7 F Bb F7 Bb Bb',
      k: ['X...........'], s: ['x..xx.x.x.xx'], h: ['....x...x...'],
      bass: ['r...5...5...'], comp: ['....x...x...'], compTone: 'organ', pad: true,
      lead: 'horn', tune: 'Bb4/4 D5/4 F5/4 | Bb5/8 D6/3 C6/1 | Bb5/4 D5/4 E5/4 | F5/8 F5/2 F5/2 | D6/6 C6/2 Bb5/4 | A5/8 G5/2 A5/2 | Bb5/4 Bb5/4 F5/4 | D5/4 Bb4/4 D6/2 D6/2',
    },
    B: {
      bar: 12, chords: 'Bb Bb F7 F7 Bb F7 C7 F7',
      k: ['X...........'], s: ['x..xx.x.x.xx'], h: ['....x...x...'],
      tom: ['l.l.m.m.h.h.'],
      bass: ['r...5...5...'], comp: ['....x...x...'], compTone: 'organ', pad: true,
      lead: 'horn', tune: 'D6/4 Eb6/4 F6/4 | F6/8 Eb6/2 D6/2 | C6/4 D6/4 Eb6/4 | Eb6/8 Eb6/4 | D6/6 C6/2 Bb5/4 | A5/8 G5/2 A5/2 | Bb5/4 D5/4 E5/4 | F5/8 F5/4',
    },
    C: {
      bar: 12, chords: 'Bb Eb Cm F7 Bb Bb F7 Bb',
      k: ['X...........'], s: ['x..xx.x.x.xx'], h: ['....x...x...'],
      bass: ['r...5...5...'], comp: ['....x...x...'], compTone: 'organ', pad: true,
      lead: 'horn', tune: 'Bb5/4 Bb5/4 Bb5/2 A5/2 | G5/4 G5/4 G5/4 | C6/4 Eb6/2 D6/2 C6/2 Bb5/2 | Bb5/4 A5/4 F5/2 F5/2 | Bb5/6 C6/2 D6/2 Eb6/2 | F6/8 Bb5/2 C6/2 | D6/6 Eb6/2 C6/4 | Bb5/8 -/4',
    },
    D: {
      bar: 12, chords: 'Bb Bb C7 F Bb F7 Bb Bb',
      k: ['X.....X.....', 'X.....X...x.'], s: ['....X...X...', '....X...X.xx'], h: ['x.x.x.x.x.x.'],
      bass: ['r.r.r.r.o.5.'], comp: ['X-----x.X---'], compTone: 'guitar', pad: true,
      lead: 'surf', tune: 'Bb4/4 D5/4 F5/4 | Bb5/8 D6/3 C6/1 | Bb5/4 D5/4 E5/4 | F5/8 F5/2 F5/2 | D6/6 C6/2 Bb5/4 | A5/8 G5/2 A5/2 | Bb5/4 Bb5/4 F5/4 | D5/4 Bb4/4 F5/3 D5/1',
    },
    D2: {
      bar: 12, chords: 'Bb Bb C7 F Bb F7 Bb Bb',
      k: ['X.....X.....', 'X.....X...x.'], s: ['....X...X...', '....X...X.xx'], h: ['x.x.x.x.x.x.'],
      bass: ['r.r.r.r.o.5.'], comp: ['X-----x.X---'], compTone: 'guitar', pad: true,
      lead: 'surf', tune: 'Bb4/4 D5/4 F5/4 | Bb5/8 D6/3 C6/1 | Bb5/4 D5/4 E5/4 | F5/8 F5/2 F5/2 | D6/6 C6/2 Bb5/4 | A5/8 G5/2 A5/2 | Bb5/4 Bb5/4 F5/4 | D5/4 Bb4/4 D6/2 D6/2',
    },
    E: {
      bar: 12, chords: 'Bb Bb F7 F7 Bb F7 C7 F7',
      k: ['X.....X.....', 'X.....X...x.'], s: ['....X...X...', '....X...X.xx'], h: ['x.x.x.x.x.x.'],
      tom: ['l.l.m.m.h.h.'],
      bass: ['r.r.r.r.o.5.'], comp: ['X-----x.X---'], compTone: 'guitar', pad: true,
      lead: 'surf', tune: 'D6/4 Eb6/4 F6/4 | F6/8 Eb6/2 D6/2 | C6/4 D6/4 Eb6/4 | Eb6/8 Eb6/4 | D6/6 C6/2 Bb5/4 | A5/8 G5/2 A5/2 | Bb5/4 D5/4 E5/4 | F5/8 F5/4',
    },
    F: {
      bar: 12, chords: 'Bb Eb Cm F7 Bb Bb F7 Bb',
      k: ['X.....X.....', 'X.....X...x.'], s: ['....X...X...', '....X...X.xx'], h: ['x.x.x.x.x.x.'],
      bass: ['r.r.r.r.o.5.'], comp: ['X-----x.X---'], compTone: 'guitar', pad: true,
      lead: 'horn', tune: 'Bb5/4 Bb5/4 Bb5/2 A5/2 | G5/4 G5/4 G5/4 | C6/4 Eb6/2 D6/2 C6/2 Bb5/2 | Bb5/4 A5/4 F5/2 F5/2 | Bb5/6 C6/2 D6/2 Eb6/2 | F6/8 Bb5/2 C6/2 | D6/6 Eb6/2 C6/4 | Bb5/8 -/4',
    },
  },
  // prehistoric: big tumbling drums, low horns, call and answer
  canyon: {
    bpm: 124, swing: 0, bassTone: 'round', level: 1, pump: .2, order: ['A', 'B', 'A', 'C', 'B'],
    A: {
      chords: 'Em Em G D Em Em C D',
      k: ['X.....X...X.....', 'X.....X...X...X.'], s: ['....X.......X...', '....X.......X.x.'], tom: ['l..l..m.l..l.mh.', 'l..l..m.l.hhmmll'], sh: ['x.x.x.x.x.x.x.x.'],
      bass: ['r..r..r.r..r.5..', 'r..r..r.o..5.n..'], comp: ['X---....X---....'], compTone: 'organ',
      lead: 'horn', tune: 'E4/4 G4/2 A4/2 B4/8 | A4/2 G4/2 E4/4 -/8 | D4/4 G4/2 A4/2 B4/4 D5/4 | A4/8 -/8 | E4/4 G4/2 A4/2 B4/8 | D5/2 B4/2 A4/4 G4/4 E4/4 | C5/6 B4/2 G4/8 | A4/4 B4/4 D5/8',
    },
    B: {
      chords: 'G D Em C G D C D',
      k: ['X...X...X...X...'], s: ['....X.......X...', '....X.......X.xx'], tom: ['................', '................', '................', '........hhmmllll'], sh: ['x.x.x.x.x.x.x.x.'],
      bass: ['r.r.r.5.o.o.5.n.'], comp: ['X-----x.X-----x.'], compTone: 'organ', pad: true,
      lead: 'horn', tune: 'B4/6 D5/2 G5/8 | F#5/4 D5/4 A4/8 | B4/6 E5/2 G5/8 | E5/4 D5/4 C5/8 | B4/4 D5/4 G5/4 B5/4 | A5/6 F#5/2 D5/8 | E5/4 G5/4 C6/4 B5/4 | A5/12 -/4',
    },
    C: {
      chords: 'Em Em Em Em C D Em D',
      k: ['X..X..X.X..X..X.'], s: ['................', '................', '................', '............x.xx'], tom: ['l.lml.mhl.lml.mh', 'llm.llm.hhmmll..'], sh: ['x.oxx.oxx.oxx.ox'],
      bass: ['r.......r.......', 'r.......r...5.n.'],
      lead: 'pluck', tune: 'E4/2 -/2 E4/2 G4/2 A4/4 -/4 | B4/2 A4/2 G4/2 E4/2 -/8 | E4/2 -/2 E4/2 G4/2 B4/4 -/4 | D5/2 B4/2 A4/2 G4/2 E4/8 | C5/4 E5/4 G5/8 | D5/4 F#5/4 A5/8 | E5/4 B4/4 G4/4 E4/4 | F#4/4 A4/4 D5/8',
    },
  },
  // Old West surf-rock: springy tremolo guitar, tumbling toms
  // "The Old Chisholm Trail", as printed in John A. Lomax, Cowboy Songs and Other Frontier Ballads (1910): his melody and chords, every note twice as long, up from E flat to A.
  // The two-step, the hoedown variation (H) and the marching band (D) are ours. See docs/music_sources.md
  texas: {
    bpm: 132, swing: 0, bassTone: 'round', level: .8, order: ['I', 'A', 'S', 'H', 'D', 'A', 'H'],
    I: {
      bar: 8, chords: 'A A E7 A', k: ['X...X...'], s: ['..x...x.', '..x...xx'], bass: ['r...5...'], comp: ['..x...x.'], compTone: 'guitar',
      lead: 'fiddle', tune: 'E5/1 E5/1 E5/2 E5/1 E5/1 E5/2 | A4/1 A4/1 C#5/2 E5/1 E5/1 A5/2 | B4/1 B4/1 E5/2 B4/1 D5/1 G#4/2 | A4/4 -/4',
    },
    A: {
      bar: 8, chords: 'A E7 A E7 A E7 A E7 A E7 A E7 A E7 A A',
      k: ['X...X...'], s: ['..x...x.', '..x...xo'], h: ['x.x.x.x.'], bass: ['r...5...', 'r...5...', 'r...5...', 'r...5.n.'], comp: ['..x...x.'], compTone: 'guitar',
      lead: 'fiddle', tune: 'E5/2 E5/2 E5/4 | D5/4 D5/4 | E5/2 E5/2 E5/2 E5/2 | B4/4 A4/4 | E5/2 E5/2 E5/2 E5/2 | D5/2 D5/2 B4/2 B4/2 | E5/4 E5/2 E5/2 | B4/4 A4/2 A4/2 | E5/4 E5/4 | E5/2 E5/2 B4/2 B4/2 | A4/4 A4/2 A4/2 | D5/4 F#5/3 F#5/1 | E5/4 E5/4 | E5/2 E5/2 B4/2 B4/2 | A4/8 | A4/4 -/4',
    },
    S: { // the steel guitar has the tune, the fiddle answers in the gaps
      bar: 8, chords: 'A E7 A E7 A E7 A E7 A E7 A E7 A E7 A A',
      k: ['X...X...'], s: ['..x...x.'], clap: ['..X...X.'], h: ['x.x.x.x.'], bass: ['r...5...', 'r...5...', 'r.3.5...', 'r...5.n.'], comp: ['..x...x.'], compTone: 'guitar', pad: true,
      lead: 'steel', tune: 'E5/2 E5/2 E5/4 | D5/4 D5/4 | E5/2 E5/2 E5/2 E5/2 | B4/4 A4/4 | E5/2 E5/2 E5/2 E5/2 | D5/2 D5/2 B4/2 B4/2 | E5/4 E5/2 E5/2 | B4/4 A4/2 A4/2 | E5/4 E5/4 | E5/2 E5/2 B4/2 B4/2 | A4/4 A4/2 A4/2 | D5/4 F#5/3 F#5/1 | E5/4 E5/4 | E5/2 E5/2 B4/2 B4/2 | A4/8 | A4/8',
      lead2: 'fiddle', tune2: '-/8 | -/8 | -/8 | -/4 A5/1 B5/1 C#6/2 | -/8 | -/8 | -/8 | -/4 E5/1 G#5/1 B5/2 | -/8 | -/8 | -/8 | -/8 | -/8 | -/8 | E5/1 F#5/1 A5/1 B5/1 C#6/1 B5/1 A5/2 | E5/1 E5/1 A5/2 A5/2 -/2',
    },
    H: { // hoedown: the same tune with the bow going twice as fast
      bar: 8, chords: 'A E7 A E7 A E7 A E7 A E7 A E7 A E7 A A',
      k: ['X...X...', 'X...X.x.'], s: ['..X...X.', '..X..xXx'], h: ['xxxxxxxx'], clap: ['..X...X.'], bass: ['r.5.o.5.', 'r.5.o.5.', 'r.5.o.5.', 'r.5.o.n.'], comp: ['..x...x.'], compTone: 'guitar',
      lead: 'fiddle', tune: 'E5/1 C#5/1 E5/1 C#5/1 E5/2 C#5/1 E5/1 | D5/2 B4/1 D5/1 D5/2 B4/1 G#4/1 | E5/1 C#5/1 E5/1 C#5/1 E5/1 C#5/1 E5/1 C#5/1 | B4/2 G#4/1 B4/1 A4/4 | E5/1 F#5/1 E5/1 C#5/1 E5/1 F#5/1 E5/1 C#5/1 | D5/1 E5/1 D5/1 B4/1 B4/1 C#5/1 B4/1 G#4/1 | E5/2 C#5/1 E5/1 E5/1 F#5/1 E5/1 C#5/1 | B4/2 G#4/1 B4/1 A4/1 G#4/1 A4/2 | E5/2 A5/1 E5/1 E5/2 C#5/1 E5/1 | E5/1 F#5/1 E5/1 D5/1 B4/1 D5/1 B4/1 G#4/1 | A4/2 C#5/1 A4/1 A4/1 B4/1 A4/2 | D5/2 B4/1 D5/1 F#5/2 G#5/1 F#5/1 | E5/2 A5/1 E5/1 E5/2 C#5/1 E5/1 | E5/1 F#5/1 E5/1 D5/1 B4/1 D5/1 B4/1 G#4/1 | A4/1 B4/1 C#5/1 E5/1 A5/1 E5/1 C#5/1 E5/1 | A5/2 E5/2 A4/4',
    },
    D: { // Friday night: the school band takes it, drumline underneath
      bar: 8, chords: 'A E7 A E7 A E7 A E7 A E7 A E7 A E7 A A',
      k: ['X...X...'], s: ['x.xxx.xx', 'xxx.x.XX'], tom: ['l...m...', 'l.l.m.h.'], cow: ['x...x...'], bass: ['r...5...'], comp: ['..x...x.'], compTone: 'organ', pad: true,
      lead: 'horn', tune: 'E5/2 E5/2 E5/4 | D5/4 D5/4 | E5/2 E5/2 E5/2 E5/2 | B4/4 A4/4 | E5/2 E5/2 E5/2 E5/2 | D5/2 D5/2 B4/2 B4/2 | E5/4 E5/2 E5/2 | B4/4 A4/2 A4/2 | E5/4 E5/4 | E5/2 E5/2 B4/2 B4/2 | A4/4 A4/2 A4/2 | D5/4 F#5/3 F#5/1 | E5/4 E5/4 | E5/2 E5/2 B4/2 B4/2 | A4/8 | A4/4 -/4',
    },
  },
  west: {
    bpm: 150, swing: 0, bassTone: 'round', level: 1, order: ['A', 'B', 'A', 'C', 'B'],
    A: {
      chords: 'Dm Dm C Dm Dm Dm Bb A',
      k: ['X.....X.X.......'], s: ['....X.x.....X...', '....X.x.....X.x.'], h: ['x.x.x.x.x.x.x.x.'],
      bass: ['r.r.5.r.o.r.5.r.', 'r.r.5.r.o.7.5.n.'], comp: ['....x.......x...'], compTone: 'guitar',
      lead: 'surf', tune: 'D4/2 D4/2 F4/2 D4/2 A4/4 G4/2 F4/2 | E4/2 F4/2 D4/4 -/2 A3/2 C4/2 D4/2 | E4/2 E4/2 G4/2 E4/2 C5/4 Bb4/2 G4/2 | A4/2 F4/2 D4/4 -/8 | D4/2 D4/2 F4/2 D4/2 A4/4 G4/2 F4/2 | E4/2 F4/2 A4/4 -/2 A4/2 C5/2 D5/2 | D5/4 Bb4/4 F4/4 Bb4/4 | A4*/8 C#5*/4 E5*/4',
    },
    B: {
      chords: 'F C Gm Dm Bb F Gm A',
      k: ['X.....X.X.....X.'], s: ['....X.......X...'], ride: ['x...x.x.x...x.x.'], tom: ['................', '................', '................', '........hhmmll..'],
      bass: ['r.r.r.5.o.o.5.n.'], comp: ['X-----x.X-----x.'], compTone: 'organ',
      lead: 'surf', tune: 'A4/6 C5/2 F5/8 | E5/6 D5/2 C5/8 | Bb4/6 D5/2 G5/8 | F5/6 E5/2 D5/8 | D5*/8 F5*/8 | C5*/8 A4*/8 | Bb4/4 D5/4 G5/4 F5/4 | E5*/8 C#5*/4 A4*/4',
    },
    C: {
      chords: 'Dm Dm Dm Dm Gm Gm A A',
      k: ['X...X...X...X...'], s: ['................', '................', '................', '............x.x.'], tom: ['l.lml.mhl.lml.mh', 'l.lml.mhh.m.l...'], sh: ['x.x.x.x.x.x.x.x.'],
      bass: ['r.....r.r.......', 'r.....r.r.7.5.n.'],
      lead: 'surf', tune: '-/8 D4/2 F4/2 G4/2 Ab4/2 | A4/4 -/12 | -/8 D4/2 F4/2 G4/2 F4/2 | D4/4 -/12 | -/8 G4/2 Bb4/2 C5/2 C#5/2 | D5/4 -/12 | A4*/16 | A4*/4 C#5*/4 E5*/4 G5*/4',
    },
  },
};

// flatten a song into one event list per step
function compile(song) {
  const steps = [], put = (i, e) => (steps[i] ??= []).push(e);
  let bar0 = 0, pos = 0;
  for (const id of song.order) {
    const S = song[id], ch = S.chords.split(' ').map(chord), L = S.bar ?? 16, at = b => pos + b * L, cyc = (a, b) => a[b % a.length];
    const nextRoot = b => (ch[b + 1] ?? ch[0]).root;
    if (bar0) put(at(0), { i: 'crash', v: .55 }); else put(0, { i: 'crash', v: .4 });
    ch.forEach((c, b) => {
      for (const d of ['k', 's', 'clap', 'snap', 'h', 'oh', 'sh', 'ride', 'cow', 'tom', 'conga', 'hey', 'honk']) if (S[d]) [...cyc(S[d], b)].forEach((x, i) => {
        if (x === '.') return;
        const v = x === 'X' ? 1 : x === 'x' ? .75 : x === 'o' ? .35 : .8;
        put(at(b) + i, { i: d, v, p: x === 'h' ? 1.35 : x === 'm' ? 1 : x === 'l' ? .75 : 1 });
      });
      const root = 28 + ((c.root - 4 + 12) % 12), third = c.iv[1] === 3 || c.iv[1] === 4 ? c.iv[1] : 4;
      const bs = cyc(S.bass, b);
      for (let i = 0; i < L; i++) {
        const x = bs[i]; if (x === '.' || x === '-') continue;
        let len = 1; while (bs[i + len] === '-') len++;
        let n = root + ({ r: 0, 5: 7, o: 12, 3: third, 7: c.iv[3] ?? 10 }[x] ?? 0);
        if (x === 'n') { n = 28 + ((nextRoot(b) - 4 + 12) % 12) - 1; if (n < 28) n += 12; }
        put(at(b) + i, { i: 'bass', n, len: len === 1 ? .85 : len - .1, v: x === 'o' ? .85 : 1 });
      }
      const v = voicing(c, S.compTone === 'guitar' ? 62 : 60);
      if (S.comp) { const p = cyc(S.comp, b); for (let i = 0; i < L; i++) if (p[i] === 'x' || p[i] === 'X') { let len = 1; while (p[i + len] === '-') len++; put(at(b) + i, { i: 'comp', tone: S.compTone, ns: v, len: p[i] === 'X' ? len : .8, v: p[i] === 'X' ? 1 : .8 }); } }
      if (S.pad) put(at(b), { i: 'pad', ns: v, len: L });
      if (S.arp) { const up = [...v, v[0] + 12, v[1] + 12]; [...S.arp].forEach((x, i) => put(at(b) + i, { i: 'arp', n: up[+x] + 12, v: i % 4 ? .7 : 1 })); }
    });
    for (const [tune, lead] of [[S.tune, S.lead], [S.tune2, S.lead2]]) tune?.split('|').forEach((bar, b) => {
      let i = 0;
      for (const tok of bar.trim().split(/\s+/)) {
        const [n, l] = tok.split('/'), len = +l;
        if (n !== '-') { const trem = n.endsWith('*'), m = midi(n.replace('*', '')); if (trem) for (let k = 0; k < len; k++) put(at(b) + i + k, { i: 'lead', tone: lead, n: m, len: 1, v: k % 2 ? .62 : .8 }); else put(at(b) + i, { i: 'lead', tone: lead, n: m, len, v: 1 }); }
        i += len;
      }
      if (i !== L) throw new Error(`bar ${b} of ${id} has ${i} steps`);
    });
    bar0 += ch.length; pos += ch.length * L;
  }
  return { steps, length: pos, bars: bar0 };
}

/* ------------------------------------------------------- pre-computed one-shots */
function makeBuffers(ctx) {
  const sr = ctx.sampleRate, R = rng(77), nz = () => R() * 2 - 1, B = {};
  const buf = (sec, fn, ch = 1) => { const n = Math.floor(sec * sr), b = ctx.createBuffer(ch, n, sr); for (let c = 0; c < ch; c++) { const d = b.getChannelData(c), st = {}; for (let i = 0; i < n; i++) d[i] = fn(i / sr, st, c) * Math.min(1, (n - i) / (sr * .004)); } return b; };
  const hp = (s, x, k, key = 'h') => { s[key] = (s[key] ?? 0) + k * (x - (s[key] ?? 0)); return x - s[key]; };
  const lp = (s, x, k, key = 'l') => (s[key] = (s[key] ?? 0) + k * (x - (s[key] ?? 0)));
  B.noise = buf(2.2, () => nz() * .5);
  { const d = B.noise.getChannelData(0), n = d.length, f = Math.floor(sr * .2); for (let i = 0; i < f; i++) d[i] = d[i] * Math.sqrt(i / f) + d[n - f + i] * Math.sqrt(1 - i / f); B.noiseEnd = (n - f) / sr; }
  B.brown = buf(2.2, (t, s) => { s.b = ((s.b ?? 0) + .03 * nz()) / 1.012; return s.b * 4; });
  { const d = B.brown.getChannelData(0), n = d.length, f = Math.floor(sr * .2); for (let i = 0; i < f; i++) d[i] = d[i] * Math.sqrt(i / f) + d[n - f + i] * Math.sqrt(1 - i / f); }
  B.k = buf(.34, (t, s) => { s.p = (s.p ?? 0) + (46 + 120 * Math.exp(-t * 38)) / sr; return Math.sin(s.p * 6.2832) * Math.exp(-t * 10) * .95 + nz() * Math.exp(-t * 500) * .3; });
  B.s = buf(.26, (t, s) => (hp(s, nz(), .12) * Math.exp(-t * 19) * .62 + (Math.sin(t * 6.2832 * 188) + .6 * Math.sin(t * 6.2832 * 331)) * Math.exp(-t * 30) * .42));
  B.sGate = buf(.42, (t, s) => (hp(s, nz(), .09) * (t < .24 ? .62 * Math.exp(-t * 3) : .3 * Math.exp(-(t - .24) * 45)) + Math.sin(t * 6.2832 * (175 + 60 * Math.exp(-t * 60))) * Math.exp(-t * 18) * .6) * .85);
  B.clap = buf(.24, (t, s) => { const x = hp(s, nz(), .2); const e = t < .03 ? Math.exp(-(t % .01) * 260) : Math.exp(-(t - .03) * 24); return lp(s, x, .5) * e * .8; });
  B.snap = buf(.12, (t, s) => { const x = nz() - (s.a ?? 0) * .4; s.a = x; return (Math.sin(t * 6.2832 * 1750) * .5 + x * .3) * Math.exp(-t * 55) * .8; });
  const metal = t => { let v = 0; for (const f of [2050, 3075, 3990, 5270, 6240, 8110]) v += ((t * f) % 1) < .5 ? 1 : -1; return v / 6; };
  B.h = buf(.07, (t, s) => hp(s, nz() * .6 + metal(t) * .7, .55) * Math.exp(-t * 75) * .55);
  B.oh = buf(.24, (t, s) => hp(s, nz() * .6 + metal(t) * .7, .55) * Math.exp(-t * 15) * .42);
  B.ride = buf(.5, (t, s) => (hp(s, nz() * .25 + metal(t * .83) * .6, .5) * Math.exp(-t * 8) + Math.sin(t * 6.2832 * 3130) * Math.exp(-t * 18) * .2) * .42);
  B.sh = buf(.09, (t, s) => hp(s, nz(), .4) * Math.sin(Math.min(1, t / .025) * 1.57) * Math.exp(-t * 42) * .5);
  B.crash = buf(1.5, (t, s, c) => hp(s, nz() * .7 + metal(t * (1.07 + c * .02)) * .4, .35) * Math.exp(-t * 3.6) * .5, 2);
  B.tom = buf(.36, (t, s) => { s.p = (s.p ?? 0) + (118 + 70 * Math.exp(-t * 26)) / sr; return Math.sin(s.p * 6.2832) * Math.exp(-t * 11) * .85 + nz() * Math.exp(-t * 120) * .2; });
  B.conga = buf(.22, (t, s) => { s.p = (s.p ?? 0) + (235 + 40 * Math.exp(-t * 60)) / sr; return (Math.sin(s.p * 6.2832) + .3 * Math.sin(s.p * 6.2832 * 1.52)) * Math.exp(-t * 22) * .6 + nz() * Math.exp(-t * 300) * .2; });
  { // a table of merry people shouting "HEY!": buzzy voices shaped by two mouth resonances that glide from "e" to "y"
    const V = [118, 131, 149, 208, 233, 262].map((f, i) => [f, .012 * ((i * 7) % 5), .9 + ((i * 3) % 4) * .06]);
    B.hey = buf(.42, t => { let v = 0; for (const [f, d, a] of V) { const u = t - d; if (u < 0) continue; const g = f * (1 + .22 * Math.exp(-u * 9)), m = Math.min(1, u / .3), F1 = 620 - 260 * m, F2 = 1750 + 420 * m; let q = 0; for (let h = 1; h * g < 3400; h++) { const x = h * g; q += Math.sin(6.2832 * h * (f * u + f * .22 / 9 * (1 - Math.exp(-u * 9)))) * (Math.exp(-(((x - F1) / 190) ** 2)) + .55 * Math.exp(-(((x - F2) / 260) ** 2)) + .12 / h); } v += q * a * Math.min(1, u / .02) * Math.exp(-Math.max(0, u - .14) * 13); } return v * .17 + nz() * .25 * Math.exp(-t * 60); });
  }
  B.honk = buf(.3, t => { const f = 311 - 40 * t, e = t < .13 ? 1 : Math.exp(-(t - .13) * 26); let v = 0; for (let h = 1; h < 9; h++) v += Math.sin(6.2832 * h * f * t + h) / h ** .7 * (h % 3 ? 1 : .5); return v * .2 * e * Math.min(1, t / .008); }); // a rubber-bulb clown horn
  B.cow = buf(.16, t => ((((t * 562) % 1) < .5 ? 1 : -1) + (((t * 845) % 1) < .5 ? 1 : -1)) * Math.exp(-t * 28) * .2);
  B.ir = buf(1.3, (t, s, c) => lp(s, nz(), .5) * Math.exp(-t * 5.2) * (t < .012 ? t / .012 : 1) * .5, 2);
  // springy tail for the surf guitar: a chain of chirped echoes
  B.spring = buf(1.1, (t, s, c) => { let v = 0; for (let k = 1; k < 9; k++) { const u = t - k * (.037 + c * .003); if (u > 0 && u < .05) v += Math.sin(6.2832 * (3200 * u - 24000 * u * u)) * Math.sin(u / .05 * 3.1416) * .62 ** k; } return v * .5 + lp(s, nz(), .35) * Math.exp(-t * 6) * .22; }, 2);
  const strings = {};
  B.string = m => { // plucked string (Karplus-Strong), one per third, repitched in between
    const z = Math.round(m / 3) * 3; if (strings[z]) return [strings[z].b, mtof(m) / strings[z].f];
    const f = mtof(z), N = Math.max(8, Math.round(sr / f - .5)), n = Math.floor(sr * 1.5), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0), ring = new Float32Array(N), pick = Math.max(1, Math.floor(N * .18)), r2 = rng(z * 991);
    const ex = Array.from({ length: N }, () => r2() * 2 - 1); let l = 0; for (let i = 0; i < N; i++) { l += .65 * (ex[i] - l); ex[i] = l; }
    let mean = 0; for (let i = 0; i < N; i++) { ring[i] = ex[i] - ex[(i + pick) % N]; mean += ring[i] / N; } for (let i = 0; i < N; i++) ring[i] -= mean;
    const g = .001 ** (1 / (f * 2.4)); let p = 0, pk = 0;
    for (let i = 0; i < n; i++) { const q = (p + 1) % N, v = ring[p]; ring[p] = g * .5 * (ring[p] + ring[q]); p = q; d[i] = v; pk = Math.max(pk, Math.abs(v)); }
    for (let i = 0; i < n; i++) d[i] *= .8 / pk * Math.min(1, i / 30) * Math.min(1, (n - i) / 2000);
    strings[z] = { b, f: sr / (N + .5) }; return [b, mtof(m) / strings[z].f];
  };
  const wave = a => ctx.createPeriodicWave(new Float32Array(a.length), new Float32Array(a));
  B.wOrgan = wave([0, 1, .7, .55, .35, 0, .22, 0, .18, 0, 0, 0, .08]);
  B.wHorn = wave([0, .8, 1, .85, .6, .45, .3, .22, .15, .1, .06, .04]);
  // engine: one wave period is a full four-stroke cycle. Strong 4th and 8th = firing pulses; the uneven rest is the burble
  const h = [0, .10, .24, .16, 1, .2, .34, .15, .85, .13, .24, .1, .5, .1, .15, .07, .34, .06, .1, .05, .2, .04, .07, .03, .14, .03, .05, .02, .1, .02, .03, .02, .06];
  const re = new Float32Array(h.length), im = new Float32Array(h.length); h.forEach((a, i) => { const ph = (i * i * .37) % 6.28; re[i] = a * Math.cos(ph); im[i] = a * Math.sin(ph); });
  B.wEngine = ctx.createPeriodicWave(re, im);
  return B;
}
const curve = fn => { const c = new Float32Array(1025); for (let i = 0; i < 1025; i++) c[i] = fn(i / 512 - 1); return c; };
const tanh = (k, g = 1) => curve(x => g * Math.tanh(k * x) / Math.tanh(k));

/* --------------------------------------------------------------- music player */
class Music {
  constructor(ctx, B, out, name) {
    this.ctx = ctx; this.B = B; this.name = name; this.song = SONGS[name]; this.c = Music.cache[name] ??= compile(this.song);
    this.stepDur = 60 / this.song.bpm / 4; this.pos = 0; this.t = 0;
    const G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    this.out = G(0, out); this.nodes = [this.out];
    this.pump = G(1, this.out);
    const rev = ctx.createConvolver(); rev.buffer = name === 'west' ? B.spring : B.ir; const rg = G(name === 'west' ? .55 : .42, this.out); rev.connect(rg);
    const dl = ctx.createDelay(1), fb = G(.32), df = ctx.createBiquadFilter(); dl.delayTime.value = this.stepDur * 3; df.type = 'lowpass'; df.frequency.value = 2600; dl.connect(df); df.connect(fb); fb.connect(dl); df.connect(this.out);
    const chan = (g, send, echo, pumped, pan) => { const c = G(g), p = ctx.createStereoPanner?.(); let o = c; if (p) { p.pan.value = pan || 0; c.connect(p); o = p; } o.connect(pumped ? this.pump : this.out); if (send) o.connect(G(send, rev)); if (echo) o.connect(G(echo, dl)); return c; };
    this.ch = { drums: chan(.4, .05), perc: chan(.62, .1, 0, 0, .25), snare: chan(.55, name === 'neon' ? .3 : .12), bass: chan(.2, 0, 0, 1), comp: chan(.3, .2, 0, 1, -.3), pad: chan(.12, .35, 0, 1), arp: chan(.2, .2, .3, 1, .3), lead: chan(.42, .28, .22, 0, .05) };
    // guitars run through a small amp: drive, then a mid-forward cabinet
    const amp = (drive, g, to, cab) => { const i = G(g), w = ctx.createWaveShaper(), f = ctx.createBiquadFilter(), l = ctx.createBiquadFilter(); w.curve = tanh(drive, .7); f.type = 'peaking'; f.frequency.value = 1700; f.gain.value = 5; f.Q.value = .8; l.type = 'lowpass'; l.frequency.value = cab; i.connect(w); w.connect(f); f.connect(l); l.connect(to); return i; };
    this.gtrLead = amp(name === 'west' ? 2.2 : 3.2, .8, this.ch.lead, name === 'west' ? 5200 : 3800); this.gtrComp = amp(1.8, .5, this.ch.comp, 4200);
    this.dispose = () => { this.out.disconnect(); fb.disconnect(); dl.disconnect(); };
  }
  start(t, fade = .5) { this.t = t; const g = this.out.gain; g.setValueAtTime(0, t); g.linearRampToValueAtTime(this.song.level, t + fade); }
  stop(t, fade = .35) { const g = this.out.gain; g.cancelScheduledValues(t); g.setTargetAtTime(0, t, fade / 3); this.dead = true; if (!(this.ctx instanceof (globalThis.OfflineAudioContext ?? Object))) setTimeout(this.dispose, fade * 1000 + 400); }
  // plays every step that starts before `until`; if the page stalled, silently skips what is already in the past
  scheduleUntil(until, now = 0) {
    while (!this.dead && this.t < until) {
      const late = this.t < now, i = this.pos % this.c.length;
      if (!late) { const sw = i % 2 ? this.song.swing * this.stepDur : 0; for (const e of this.c.steps[i] ?? []) this.play(e, this.t + sw); }
      this.pos++; this.t += this.stepDur;
    }
  }
  hit(b, t, v, rate, to) { const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = v; s.connect(g); g.connect(to); s.start(t); return [s, g]; }
  osc(type, f, t, end, to, det = 0) { const o = this.ctx.createOscillator(); typeof type === 'string' ? o.type = type : o.setPeriodicWave(type); o.frequency.value = f; o.detune.value = det; o.connect(to); o.start(t); o.stop(end); return o; }
  env(t, a, peak, d, sus, dur, r, to) { const g = this.ctx.createGain(), p = g.gain; p.setValueAtTime(0, t); p.linearRampToValueAtTime(peak, t + a); p.setTargetAtTime(peak * sus, t + a, d); p.setTargetAtTime(0, t + Math.max(dur, a + .01), r); g.connect(to); return g; }
  filt(type, f, q, to) { const x = this.ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; x.connect(to); return x; }
  /** a fat, rude tuba: scoops up into the note, with a flutter at the start */
  tuba(n, t, d, v, to) {
    const f = mtof(n < 29 ? n + 12 : n), end = t + d + .15, g = this.env(t, .014, v * .95, .1, .72, Math.max(.09, d * .85), .035, to), fl = this.filt('lowpass', 420, 2.2, g); fl.frequency.setValueAtTime(380, t); fl.frequency.linearRampToValueAtTime(1500, t + .04); fl.frequency.setTargetAtTime(620, t + .05, .09);
    for (const [type, k, c] of [['sawtooth', 1, -4], ['sawtooth', 1, 5], ['triangle', 2, 0]]) { const o = this.osc(type, f * k, t, end, fl, c); o.frequency.setValueAtTime(f * k * .8, t); o.frequency.exponentialRampToValueAtTime(f * k, t + .055); }
    const l = this.ctx.createOscillator(), lg = this.ctx.createGain(); l.frequency.value = 27; lg.gain.setValueAtTime(.3 * v, t); lg.gain.setTargetAtTime(0, t + .03, .05); l.connect(lg); lg.connect(g.gain); l.start(t); l.stop(end);
  }
  play(e, t) {
    const { B, ch } = this, sd = this.stepDur;
    switch (e.i) {
      case 'k': this.hit(B.k, t, e.v, 1, ch.drums); if (this.song.pump) { const p = this.pump.gain; p.setTargetAtTime(1 - this.song.pump, t, .008); p.setTargetAtTime(1, t + .06, .09); } return;
      case 's': return void this.hit(this.song.gated ? B.sGate : B.s, t, e.v * (this.song.gated ? 1 : .95), 1, ch.snare);
      case 'clap': return void this.hit(B.clap, t, e.v * .7, 1, ch.snare);
      case 'snap': return void this.hit(B.snap, t, e.v, 1, ch.snare);
      case 'h': return void this.hit(B.h, t, e.v * .75, 1, ch.perc);
      case 'crash': return void this.hit(B.crash, t, e.v, 1, ch.perc);
      case 'oh': case 'sh': case 'ride': case 'cow': case 'hey': case 'honk': return void this.hit(B[e.i], t, e.v * .8, 1, ch.perc);
      case 'tom': return void this.hit(B.tom, t, e.v * .8, e.p, ch.drums);
      case 'conga': return void this.hit(B.conga, t, e.v * .8, e.p, ch.perc);
      case 'bass': {
        if (this.song.bassTone === 'tuba') return void this.tuba(e.n, t, e.len * sd, e.v, ch.bass);
        const f = mtof(e.n), d = e.len * sd, tone = this.song.bassTone, end = t + d + .12, g = this.env(t, .004, e.v, .12, .7, d, .02, ch.bass);
        const fl = this.filt('lowpass', 300, tone === 'funk' ? 6 : 2, g), top = { round: 1100, funk: 1900, saw: 1500 }[tone];
        fl.frequency.setValueAtTime(top, t); fl.frequency.setTargetAtTime(tone === 'round' ? 520 : 560, t, tone === 'funk' ? .05 : .08);
        this.osc(tone === 'round' ? 'triangle' : 'sawtooth', f, t, end, fl); if (tone !== 'round') { const s = this.ctx.createGain(); s.gain.value = .45; s.connect(g); this.osc('sine', f, t, end, s); } else { const q = this.ctx.createGain(); q.gain.value = .5; q.connect(fl); this.osc('sawtooth', f, t, end, q, 5); };
        return;
      }
      case 'comp': {
        const d = e.len * sd;
        if (e.tone === 'guitar') { e.ns.forEach((n, i) => { const [b, r] = B.string(n), [s, g] = this.hit(b, t + i * .007, e.v * .6, r, this.gtrComp); g.gain.setTargetAtTime(0, t + Math.max(.07, d), .025); s.stop(t + d + .3); }); return; }
        if (e.tone === 'accordion') { const g = this.env(t, .01, e.v * .4, .2, .75, d, .025, ch.comp), fl = this.filt('lowpass', 3600, .7, g); for (const n of e.ns) for (const c of [-13, 0, 14]) this.osc('square', mtof(n), t, t + d + .2, fl, c); return; }
        const organ = e.tone === 'organ', g = this.env(t, .006, e.v * (organ ? .5 : .55), organ ? .3 : .12, organ ? .8 : .45, d, .03, ch.comp), fl = this.filt('lowpass', organ ? 2400 : 3200, .8, g);
        if (!organ) fl.frequency.setTargetAtTime(900, t, .1);
        e.ns.forEach((n, i) => { this.osc(organ ? B.wOrgan : 'sawtooth', mtof(n), t, t + d + .2, fl, i % 2 ? 6 : -6); }); return;
      }
      case 'pad': { const d = e.len * sd, g = this.env(t, .12, .8, 1, .85, d - .05, .12, ch.pad), fl = this.filt('lowpass', 1100, .5, g); fl.frequency.linearRampToValueAtTime(1900, t + d * .6); e.ns.forEach((n, i) => { this.osc('sawtooth', mtof(n), t, t + d + .5, fl, i % 2 ? 9 : -9); }); return; }
      case 'arp': { const g = this.env(t, .003, e.v, .07, .12, sd * .8, .03, ch.arp), fl = this.filt('lowpass', 3400, 3, g); fl.frequency.setTargetAtTime(900, t, .06); this.osc('square', mtof(e.n), t, t + sd + .15, fl); return; }
      case 'lead': {
        const f = mtof(e.n), d = e.len * sd;
        if (e.tone === 'guitar' || e.tone === 'surf') { const [b, r] = B.string(e.n), [s, g] = this.hit(b, t, e.v * .9, r, this.gtrLead); if (e.tone === 'guitar' && e.len >= 3) { s.playbackRate.setValueAtTime(r * .944, t); s.playbackRate.linearRampToValueAtTime(r, t + .07); } g.gain.setTargetAtTime(0, t + d * .97, .03); s.stop(t + d + .25); return; }
        if (e.tone === 'pluck') { const g = this.env(t, .002, e.v * .95, .16, 0, d + .3, .05, ch.lead), h = this.ctx.createGain(); h.connect(ch.lead); h.gain.setValueAtTime(.4 * e.v, t); h.gain.setTargetAtTime(0, t, .025); this.osc('sine', f, t, t + d + .6, g); this.osc('triangle', f * 2, t, t + d + .6, g, 5).detune.value = 3; this.osc('sine', f * 4, t, t + .2, h); return; }
        if (e.tone === 'tuba') return void this.tuba(e.n, t, d * .92, e.v * .8, ch.lead);
        if (e.tone === 'slide') { const g = this.env(t, .03, .5 * e.v, .3, .8, d * .95, .04, ch.lead), up = e.n % 2 === 0, o = this.osc('sine', f, t, t + d + .3, g), o2 = this.osc('triangle', f, t, t + d + .3, g, 8); for (const x of [o, o2]) { x.frequency.setValueAtTime(f * (up ? .5 : 1), t); x.frequency.exponentialRampToValueAtTime(f * (up ? 1 : .5), t + d * .9); } return; } // slide whistle: up on even notes, down on odd ones
        if (e.tone === 'clarinet' || e.tone === 'accordion') { // cheeky: scoops up into every note, wobbles on the long ones
          const cl = e.tone === 'clarinet', g = this.env(t, .012, (cl ? .5 : .34) * e.v, .2, .8, d * .82, .03, ch.lead), fl = this.filt('lowpass', cl ? 2300 : 3800, .8, g), os = (cl ? [0] : [-14, 0, 13]).map(c => this.osc('square', f, t, t + d + .25, fl, c));
          for (const o of os) { o.frequency.setValueAtTime(f * .92, t); o.frequency.exponentialRampToValueAtTime(f, t + .045); } if (d > .28) { const l = this.osc('sine', 6.2, t, t + d + .25, this.filt('allpass', 100, 1, fl)), lg = this.ctx.createGain(); l.disconnect(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(26, t + .3); l.connect(lg); for (const o of os) lg.connect(o.detune); } return; }
        if (e.tone === 'fiddle') { // bowed: bites a little under the note, a wooden body, wobbles when held
          const g = this.env(t, .016, .5 * e.v, .2, .8, d * .9, .035, ch.lead), body = this.filt('peaking', 480, 1.4, g), fl = this.filt('lowpass', 4200, .8, body), os = [-6, 6].map(c => this.osc('sawtooth', f, t, t + d + .2, fl, c)); body.gain.value = 6;
          for (const o of os) { o.frequency.setValueAtTime(f * .965, t); o.frequency.exponentialRampToValueAtTime(f, t + .03); } if (d > .3) { const l = this.ctx.createOscillator(), lg = this.ctx.createGain(); l.frequency.value = 6; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(16, t + .25); l.connect(lg); for (const o of os) lg.connect(o.detune); l.start(t); l.stop(t + d + .2); } return; }
        if (e.tone === 'steel') { // slides up into every note and sings
          const g = this.env(t, .02, .62 * e.v, .5, .7, d, .09, ch.lead), fl = this.filt('lowpass', 2600, 1.2, g), os = [this.osc('triangle', f, t, t + d + .45, fl), this.osc('sawtooth', f, t, t + d + .45, this.filt('lowpass', 1300, .5, fl), 4)], l = this.ctx.createOscillator(), lg = this.ctx.createGain();
          for (const o of os) { o.frequency.setValueAtTime(f * (d > .4 ? .84 : .944), t); o.frequency.exponentialRampToValueAtTime(f, t + (d > .4 ? .13 : .06)); } l.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(20, t + .35); l.connect(lg); for (const o of os) lg.connect(o.detune); l.start(t); l.stop(t + d + .45); return; }
        const horn = e.tone === 'horn', g = this.env(t, horn ? .025 : .012, .55 * e.v, .25, .7, d * .94, .05, ch.lead), fl = this.filt('lowpass', 1200, horn ? .7 : 2, g);
        fl.frequency.setValueAtTime(900, t); fl.frequency.linearRampToValueAtTime(horn ? 3000 : 3600, t + .05); fl.frequency.setTargetAtTime(1900, t + .06, .25);
        const end = t + d + .3, os = horn ? [this.osc(B.wHorn, f, t, end, fl, -5), this.osc(B.wHorn, f, t, end, fl, 6)] : [this.osc('sawtooth', f, t, end, fl, -8), this.osc('sawtooth', f, t, end, fl, 8)];
        if (d > .3) { const l = this.ctx.createOscillator(), lg = this.ctx.createGain(); l.frequency.value = 5.4; lg.gain.setValueAtTime(0, t); lg.gain.setValueAtTime(0, t + .18); lg.gain.linearRampToValueAtTime(11, t + .4); l.connect(lg); os.forEach(o => lg.connect(o.detune)); l.start(t); l.stop(end); }
      }
    }
  }
}
Music.cache = {};

/* ---------------------------------------------------------------- game audio */
/* crew games: little wooden pops at uneven times, and one turn of a toy ratchet (eight clicks, every other one lower) */
const CRACKLE = 3.4, RATCHET = .64;
const pops = (ctx, len, list) => { const sr = ctx.sampleRate, b = ctx.createBuffer(1, Math.ceil(len * sr), sr), d = b.getChannelData(0), n = d.length; for (const [at, f, v, tau] of list) { const o = at * sr | 0, m = Math.min(n, tau * sr * 7 | 0); for (let i = 0; i < m; i++) { const t = i / sr; d[(o + i) % n] += v * Math.min(1, t * 2500) * Math.exp(-t / tau) * (Math.sin(6.2832 * f * t) + .35 * Math.sin(6.2832 * f * 2.7 * t)); } } return b; };
const crackles = ctx => { let r = 7; const R = () => (r = r * 16807 % 2147483647) / 2147483647, L = []; for (let i = 0; i < 46; i++) L.push([R() * CRACKLE, 420 + 1500 * R() * R(), .14 + .5 * R() ** 3, .003 + .008 * R()]); return pops(ctx, CRACKLE, L); };
const ratchet = ctx => pops(ctx, RATCHET, Array.from({ length: 8 }, (_, i) => [i * RATCHET / 8, i % 2 ? 620 : 830, .55, .009]));
/* siren voices: f = middle pitch in Hz, swing = how far it moves each way, rate = cycles a second, snap = how sudden (low: a wail, high: two notes) */
const SIREN = {
  police: { f: 494, swing: 150, rate: .42, snap: 1.1, top: .10, low: .22 },   // a smooth, round wail
  fire: { f: 330, swing: 95, rate: .24, snap: .9, top: .16, low: .42 },       // deep and slow
  ambulance: { f: 457, swing: 65, rate: .62, snap: 7, top: .07, low: .2 },    // gentle two notes, a fourth apart
};
export class GameAudio {
  constructor({ context = null } = {}) {
    this.sound = true; this.music = true; this.wanted = null; this.manual = false; this.lastSfx = {}; this.p = new Map(); this.gear = 1; this.offline = !!context; this.windSet = false;
    if (context) this._init(context);
    else if (typeof window !== 'undefined') {
      // any touch or key un-locks (and re-wakes after an iOS interruption); no need to call unlock() by hand
      const wake = () => this.unlock(); for (const e of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(e, wake, { capture: true, passive: true });
      const vis = () => { this.hidden = document.hidden; this._power(); }; document.addEventListener('visibilitychange', vis); window.addEventListener('pagehide', () => { this.hidden = true; this._power(); }); window.addEventListener('pageshow', vis);
    }
  }
  get ready() { return !!this.ctx && (this.offline || this.ctx.state === 'running'); }
  unlock() {
    if (this.offline) return;
    if (!this.ctx) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { }
      this._init(new C({ latencyHint: 'interactive' }));
      const s = this.ctx.createBufferSource(); s.buffer = this.ctx.createBuffer(1, 1, this.ctx.sampleRate); s.connect(this.ctx.destination); s.start();
      if (this.wanted) this._startMusic();
    }
    this._power();
  }
  suspend() { this.manual = true; this._power(); }
  resume() { this.manual = false; this._power(); }
  _power() { if (!this.ctx || this.offline) return; const run = !this.manual && !this.hidden, s = this.ctx.state; if (run && s !== 'running') this.ctx.resume().catch(() => { }); else if (!run && s === 'running') this.ctx.suspend().catch(() => { }); }

  _init(ctx) {
    this.ctx = ctx; this.B = makeBuffers(ctx);
    const G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; to && g.connect(to); return g; };
    // everything -> compressor -> soft clipper. The clipper's ceiling (.86) is the hard limit on what can reach a child's ears
    const clip = ctx.createWaveShaper(); clip.curve = tanh(1.15, .86); clip.connect(ctx.destination);
    const post = G(.6, clip), comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = .004; comp.release.value = .2; comp.connect(post);
    this.mix = G(1, comp);
    this.sfxOn = G(this.sound ? 1 : 0, this.mix); this.engineBus = G(1, this.sfxOn); this.sfxBus = G(1.05, this.sfxOn);
    this.musicOn = G(this.music ? 1 : 0, this.mix); this.duck = G(1, this.musicOn); this.musicBus = G(.8, this.duck);
    const rev = ctx.createConvolver(); rev.buffer = this.B.ir; rev.connect(G(.35, this.sfxOn)); this.sfxRev = G(.5, rev);
  }
  _set(param, v, tau = .05) { if (Math.abs((this.p.get(param) ?? 1e9) - v) <= Math.abs(v) * .004 + 1e-4) return; this.p.set(param, v); const t = this.ctx.currentTime; param.setTargetAtTime(v, t, tau); }

  setSound(b) { this.sound = !!b; if (this.ctx) this._set(this.sfxOn.gain, b ? 1 : 0, .03); }
  setMusic(b) { this.music = !!b; if (!this.ctx) return; this._set(this.musicOn.gain, b ? 1 : 0, .05); if (!b) this._stopMusic(); else if (this.wanted) this._startMusic(); }
  playMusic(name) { if (!SONGS[name]) name = 'coast'; if (this.wanted === name && this.cur && !this.cur.dead) return; this.wanted = name; if (this.ctx) this._startMusic(); }
  stopMusic() { this.wanted = null; this._stopMusic(); }
  _stopMusic() { if (this.cur) { this.cur.stop(this.ctx.currentTime); this.cur = null; } clearInterval(this.timer); this.timer = 0; }
  _startMusic() {
    if (!this.music) return; this._stopMusic();
    this.cur = new Music(this.ctx, this.B, this.musicBus, this.wanted); this.cur.start(this.ctx.currentTime + (this.offline ? 0 : .12), this.offline ? .02 : .4);
    if (this.offline) return;
    const tick = () => this.cur?.scheduleUntil(this.ctx.currentTime + 1, this.ctx.currentTime + .005);
    this.timer = setInterval(tick, 140); tick();
  }
  _dip(to, hold, back = .35) { const g = this.duck.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, .03); g.setTargetAtTime(1, t + hold, back); }

  /* ---- engine ---- */
  _startEngine() {
    const { ctx, B } = this, G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; to && g.connect(to); return g; }, F = (type, f, q, to) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; to && x.connect(to); return x; };
    const E = this.E = { src: [] }, osc = (w, to, det = 0) => { const o = ctx.createOscillator(); typeof w === 'string' ? o.type = w : o.setPeriodicWave(w); o.detune.value = det; o.connect(to); o.start(); E.src.push(o); return o; };
    const noise = (b, to, rate = 1) => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopEnd = B.noiseEnd; s.playbackRate.value = rate; s.connect(to); s.start(); E.src.push(s); return s; };
    E.out = G(0, this.engineBus);
    // exhaust: two slightly detuned cycles -> drive -> body resonance -> low-pass that opens with throttle
    E.lp = F('lowpass', 500, .9, E.out); const body = F('peaking', 150, 1.1, E.lp); body.gain.value = 6; const sh = ctx.createWaveShaper(); sh.curve = tanh(2.2, .75); sh.connect(body); E.drive = G(.4, sh);
    E.o1 = osc(B.wEngine, E.drive, -4); E.o2 = osc(B.wEngine, E.drive, 9); E.sub = G(.12, E.lp); E.o3 = osc('sine', E.sub);
    // intake growl one octave up, only under load
    E.grGain = G(0, E.out); const gr = F('bandpass', 700, 1.2, E.grGain); E.gr = gr; E.o4 = osc('sawtooth', gr, 5);
    // breath: noise chopped by the firing pulses
    E.brGain = G(0, E.out); const chop = G(.4, E.brGain), brF = F('bandpass', 900, .7, chop); noise(B.noise, brF); const cm = G(.5, chop.gain); E.o5 = osc('sawtooth', cm); E.br = brF;
    // jet: low roar + tearing mid + rising whistle kept far back
    E.jet = G(0, this.engineBus); const jl = F('lowpass', 420, 1, E.jet); noise(B.brown, G(1.3, jl), .9); E.jm = F('bandpass', 1100, .6, G(.55, E.jet)); noise(B.noise, E.jm, .8); const jg = G(.16, E.jet); const jgl = F('lowpass', 700, 2, jg); E.o6 = osc('sawtooth', jgl); E.o6.frequency.value = 62; E.o7 = osc('sawtooth', jgl); E.o7.frequency.value = 93.4;
    E.windG = G(0, this.engineBus); E.windF = F('bandpass', 500, .5, E.windG); noise(B.noise, E.windF, .7);
    // tyres: soft "shhh" with a wobbling rubber note under it
    E.skid = G(0, this.engineBus); const sf = F('bandpass', 1050, 1.6, E.skid); noise(B.noise, sf, .9); const sg = F('bandpass', 760, 5, G(.16, E.skid)); const s1 = osc('sawtooth', sg), s2 = osc('sawtooth', sg); s1.frequency.value = 370; s2.frequency.value = 392; const wob = osc('sine', G(14, s1.frequency)); wob.frequency.value = 11;
  }
  _stopEngine() { const E = this.E; if (!E) return; this.E = null; this._stopSirens(); this._stopCrew(); const t = this.ctx.currentTime; for (const g of [E.out, E.jet, E.windG, E.skid]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .06); } E.src.forEach(s => s.stop(t + .5)); this.p.clear(); this._set(this.musicBus.gain, .8, .3); if (!this.offline) setTimeout(() => { for (const g of [E.out, E.jet, E.windG, E.skid]) g.disconnect(); }, 700); }
  // six speeds with a little hysteresis, for callers that only know the speed
  _autoRpm(speed) { const top = [0, .2, .36, .52, .68, .84, 1.12]; while (this.gear < 6 && speed > top[this.gear]) this.gear++; while (this.gear > 1 && speed < top[this.gear - 1] - .05) this.gear--; const lo = top[this.gear - 1]; return clamp(.38 + .6 * (speed - lo + .04) / (top[this.gear] - lo + .04)) * (this.gear === 1 ? clamp(.25 + speed * 5) : 1); }
  /** Two players: two engines, the left player's a little to the left and the right one's to the right, together about as loud as one. The second is this same engine
      with its own parts and memory. */
  pair(on) {
    if (!this.ctx || !!this.twin === !!on) return; const c = this.ctx;
    if (!on) { this.twin._stopEngine(); const { ends } = this.twin; this.twin = null; this.engineBus.disconnect(); this.engineBus.connect(this.sfxOn); setTimeout(() => ends.forEach(n => n.disconnect()), 800); return; }
    const ends = [], side = p => { const g = c.createGain(), q = c.createStereoPanner(); g.gain.value = .72; q.pan.value = p; g.connect(q); q.connect(this.sfxOn); ends.push(g, q); return g; }; this.engineBus.disconnect(); this.engineBus.connect(side(-.35));
    this.twin = Object.assign(Object.create(this), { E: null, p: new Map(), gear: 1, sir: null, windSet: true, lastRpm: null, shiftT: null, twin: null, ends, engineBus: side(.35), musicBus: c.createGain() });
  }
  /** n = whose engine: 0, or 1 for a second player after pair(true) */
  engine({ rpm, load = .6, speed = 0, boost = 0, airborne = false, on = true } = {}, n = 0) {
    if (n) return this.twin?.engine(arguments[0]);
    if (!this.ctx || (!this.offline && this.ctx.state !== 'running')) return;
    if (!on) { if (this.E) this._stopEngine(); return; }
    if (!this.E) { this._startEngine(); this._set(this.musicBus.gain, .62, .4); this.lastRpm = null; if (this.sir) { this._siren(this.sir[0], 0); this._siren(this.sir[1], 1); } }
    const E = this.E, t = this.ctx.currentTime; speed = clamp(speed); boost = clamp(boost); load = clamp(load);
    let r = rpm == null ? this._autoRpm(speed) : clamp(rpm);
    // a sudden fall in revs is an up-shift: cut the throttle for a moment and let the exhaust pop
    if (this.lastRpm != null && this.lastRpm - r > .12 && t - (this.shiftT ?? -1) > .25) { this.shiftT = t; this._pop(t); }
    this.lastRpm = r; const shifting = t - (this.shiftT ?? -9) < .09; if (shifting) load *= .25; if (airborne) { load *= .55; r = Math.min(1, r + .1); }
    const f = (12.5 + 29 * r) * (1 + .07 * boost), tau = shifting ? .03 : .045;
    this._set(E.o1.frequency, f, tau); this._set(E.o2.frequency, f * 1.003, tau); this._set(E.o3.frequency, f * 4, tau); this._set(E.o4.frequency, f * 8, tau); this._set(E.o5.frequency, f * 4, tau);
    this._set(E.drive.gain, .28 + .5 * load + .12 * r, .05); this._set(E.lp.frequency, 420 + 900 * r + 2100 * load * (.35 + r * .65) + 500 * boost, .06);
    this._set(E.gr.frequency, 480 + 700 * r, .06); this._set(E.grGain.gain, .1 * load * r, .06); this._set(E.brGain.gain, .05 + .13 * load * r, .06); this._set(E.br.frequency, 650 + 900 * r, .06);
    this._set(E.out.gain, (.082 + .046 * load + .025 * r) * (1 - .25 * boost), .05);
    this._set(E.jet.gain, boost * .36, boost > .1 ? .07 : .2); this._set(E.jm.frequency, 700 + 1100 * boost, .25);
    if (!this.windSet) this._wind(speed * speed * .7 + boost * .3);
  }
  _pop(t) { const n = this.gear % 3 + 1; for (let i = 0; i < n; i++) this._noise({ t: t + .03 + i * .055, dur: .05, type: 'lowpass', f0: 900, f1: 250, q: 1, gain: .34 - i * .08, to: this.engineBus }); }
  _wind(x) { const E = this.E; if (!E) return; x = clamp(x); this._set(E.windG.gain, x * .16, .12); this._set(E.windF.frequency, 350 + 1100 * x, .12); }
  wind(x) { this.windSet = true; this._wind(x); }
  skid(x, n = 0) { if (n) return this.twin?.skid(x); if (this.E) this._set(this.E.skid.gain, clamp(x) * .17, .05); }

  /* ---- sirens ---- */
  /** Two can sound at once: slot 0 (the player) and slot 1 (someone else). Call every frame if you like: only volume and distance (metres) glide, the wail never restarts.
      Heard only while the engine runs, so menus are silent; the sound setting and pausing apply as to every effect. A new voice in the same slot cross-fades. */
  siren(on, { volume = 1, distance = 0, voice = 'police', slot = 0 } = {}) {
    const S = (this.sir ??= [{ on: false, vol: 0, d: 0, voice: 'police', n: null }, { on: false, vol: 0, d: 0, voice: 'police', n: null }])[slot ? 1 : 0];
    S.on = !!on; S.vol = clamp(volume); S.d = Math.max(0, distance || 0); S.voice = SIREN[voice] ? voice : 'police'; if (this.E) this._siren(S, slot ? 1 : 0);
  }
  _siren(S, slot) {
    if (!S.n) { if (!S.on) return; const c = this.ctx; S.n = { out: c.createGain(), lp: c.createBiquadFilter(), ease: c.createGain(), v: {}, src: [], live: false }; S.n.out.gain.value = 0; S.n.ease.connect(S.n.lp); S.n.lp.connect(S.n.out); S.n.out.connect(this.sfxOn); S.n.lp.Q.value = .5; }
    const N = S.n, k = 1 / (1 + (S.d / 28) ** 2); if (S.on && !N.v[S.voice]) this._sirenVoice(N, S.voice, slot);
    // full for the first few seconds, then it settles back so it never wears on the ears
    if (S.on !== N.live) { N.live = S.on; if (S.on) { const g = N.ease.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(1, t, .05); g.setTargetAtTime(.62, t + 4, 1.8); } }
    this._set(N.out.gain, S.on ? S.vol * k * (this.sir[slot ? 0 : 1].on ? .054 : .068) : 0, S.on ? .09 : .07); this._set(N.lp.frequency, 500 + 1500 * k, .12);
    for (const v in N.v) this._set(N.v[v].gain, v === S.voice ? 1 : 0, .12);
  }
  _sirenVoice(N, name, slot) {
    const c = this.ctx, d = SIREN[name], up = slot ? 5 / 6 : 1, G = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }, osc = (type, f, to) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(); N.src.push(o); return o; };
    // the second siren sings a minor third lower and a little slower: the two make a chord instead of beating against each other
    const out = N.v[name] = G(0, N.ease), sh = c.createWaveShaper(); sh.curve = tanh(d.snap); osc('sine', d.rate * (slot ? .87 : 1), sh);
    const a = osc('triangle', d.f * up, G(.8, out)), b = osc('sine', d.f * up * 2, G(d.top, out)), e = osc('sine', d.f * up / 2, G(d.low, out)); sh.connect(G(d.swing * up, a.frequency)); sh.connect(G(d.swing * up * 2, b.frequency)); sh.connect(G(d.swing * up / 2, e.frequency));
  }
  _stopSirens() { for (const S of this.sir ?? []) { const N = S.n; if (!N) continue; S.n = null; const t = this.ctx.currentTime; N.out.gain.cancelScheduledValues(t); N.out.gain.setTargetAtTime(0, t, .05); N.src.forEach(o => o.stop(t + .4)); if (!this.offline) setTimeout(() => N.out.disconnect(), 600); } }

  /* ---- crew games: water, fire and winch ---- */
  /** Three steady sounds, made the first time each is wanted. Call them every frame if you like: only levels glide. Heard only while the engine runs, and forgotten when it stops, so
      a menu or the next race starts silent; the sound setting and pausing apply as to every effect.
        spray(on, { volume, hiss })          the water cannon, with its own start and stop. hiss 0..1: how well it is hitting a fire (sizzle)
        crackle(on, { volume, distance })    a cosy fire, softer and duller with distance in metres. Pass the nearest one
        reel(on, { volume, tight })          the winch's ratchet. tight 0..1: quicker and higher as the catch comes in */
  spray(on, { volume = 1, hiss = 0 } = {}) {
    const N = this._crew('spray', on); if (!N) return; on = !!on; volume = clamp(volume);
    if (N.on !== on) { N.on = on; const t = this.ctx.currentTime; if (on ? t - (N.end ?? -9) > .35 : t - N.at > .25) this.sfx(on ? 'waterOn' : 'waterOff'); if (on) N.at = t; else N.end = t; }
    this._set(N.out.gain, on ? volume * .15 : 0, on ? .07 : .09); this._set(N.hiss.gain, on ? clamp(hiss) * 1.3 : 0, .1);
  }
  crackle(on, { volume = 1, distance = 0 } = {}) { const N = this._crew('crackle', on); if (!N) return; const k = 1 / (1 + (Math.max(0, distance || 0) / 22) ** 2); this._set(N.out.gain, on ? clamp(volume) * k * .2 : 0, .12); this._set(N.lp.frequency, 700 + 3800 * k, .15); }
  reel(on, { volume = 1, tight = 0 } = {}) { const N = this._crew('reel', on); if (!N) return; tight = clamp(tight); this._set(N.out.gain, on ? clamp(volume) * .2 : 0, .03); this._set(N.src[0].playbackRate, .8 + .6 * tight, .1); }
  _crew(name, on) {
    const all = this.crew ??= {}; if (all[name] || !on || !this.E) return all[name] ?? null;
    const c = this.ctx, B = this.B, N = { src: [], on: false, at: 0 }, G = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }, F = (type, f, q, to) => { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; x.connect(to); return x; };
    const loop = (b, to, rate = 1, end = B.noiseEnd) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.loopEnd = end; s.playbackRate.value = rate; s.connect(to); s.start(); N.src.push(s); return s; }, lfo = (f, v, to) => { const o = c.createOscillator(); o.frequency.value = f; o.connect(G(v, to)); o.start(); N.src.push(o); };
    N.out = G(0, this.sfxOn); N.lp = F('lowpass', 4200, .5, N.out);
    if (name === 'spray') { // a round rush with a slow gurgle in it, not white noise; the sizzle is a thin layer on top
      const mid = F('bandpass', 880, .7, G(1.5, N.lp)), low = F('bandpass', 300, .8, G(.42, N.lp)); loop(B.noise, mid, .85); loop(B.brown, low, 1.1); lfo(5.3, 190, mid.frequency); lfo(3.1, 90, low.frequency);
      N.hiss = G(0, N.out); const hp = F('bandpass', 5200, .7, N.hiss); loop(B.noise, hp, 1.2); lfo(9, 900, hp.frequency);
    } else if (name === 'crackle') { loop(B.crackle ??= crackles(c), N.lp, 1, CRACKLE); loop(B.brown, F('bandpass', 230, .7, G(.55, N.lp)), .6); }
    else loop(B.ratchet ??= ratchet(c), N.lp, 1, RATCHET);
    return all[name] = N;
  }
  _stopCrew() { const t = this.ctx.currentTime, all = this.crew; this.crew = null; for (const k in all) { const N = all[k]; N.out.gain.cancelScheduledValues(t); N.out.gain.setTargetAtTime(0, t, .05); N.src.forEach(o => o.stop(t + .4)); if (!this.offline) setTimeout(() => N.out.disconnect(), 600); } }

  /* ---- one-shots ---- */
  _tone({ t, dur, type = 'sine', f0, f1 = f0, gain = .3, a = .004, to = this.sfxBus, rev = 0, bend = dur, hold = 0 }) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); typeof type === 'string' ? o.type = type : o.setPeriodicWave(type);
    o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + bend);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + a); if (hold) g.gain.setValueAtTime(gain, t + a + hold); g.gain.setTargetAtTime(0, t + a + hold, (dur - hold) / 4.5); o.connect(g); g.connect(to); if (rev) { const r = c.createGain(); r.gain.value = rev; g.connect(r); r.connect(this.sfxRev); } o.start(t); o.stop(t + dur + .15);
  }
  _noise({ t, dur, type = 'bandpass', f0, f1 = f0, q = .8, gain = .3, a = .004, to = this.sfxBus, rev = 0, brown = false, swell = 0 }) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = brown ? this.B.brown : this.B.noise; s.loop = true; s.loopEnd = this.B.noiseEnd;
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const pk = t + (swell || a); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain *= 2, pk); g.gain.setTargetAtTime(0, pk, Math.max(.01, (dur - (pk - t)) / 4)); s.connect(f); f.connect(g); g.connect(to); if (rev) { const r = c.createGain(); r.gain.value = rev; g.connect(r); r.connect(this.sfxRev); }
    s.start(t, (this.nOff = ((this.nOff ?? 0) + .37) % 1.5)); s.stop(t + dur + .2);
  }
  sfx(name) {
    if (!this.ready || !this.sound) return; const t = this.ctx.currentTime + .002; if (t - (this.lastSfx[name] ?? -1) < .06) return; this.lastSfx[name] = t;
    const T = o => this._tone({ ...o, t: t + (o.at ?? 0) }), N = o => this._noise({ ...o, t: t + (o.at ?? 0) }), H = this.B.wHorn, O = this.B.wOrgan;
    switch (name) {
      case 'whistle': for (const [f, d] of [[311, 0], [370, 0], [466, 0], [311, .75], [370, .75], [466, .75]]) T({ at: d, dur: d ? 1.5 : .55, type: 'square', f0: f * .97, f1: f, bend: .12, gain: .055, hold: d ? .9 : .3, a: .06, rev: .6 }); N({ dur: 2, type: 'bandpass', f0: 1900, gain: .1, a: .08, rev: .4 }); break; // steam train
      case 'moo': T({ dur: 1.3, type: 'sawtooth', f0: 128, f1: 172, bend: .35, gain: .17, hold: .6, a: .12, rev: .5 }); T({ at: .1, dur: 1.2, type: 'triangle', f0: 256, f1: 340, bend: .35, gain: .12, hold: .5, a: .15, rev: .5 }); break;
      case 'neigh': for (let i = 0; i < 7; i++) T({ at: i * .1, dur: .13, type: 'sawtooth', f0: 1150 - i * 85 + (i % 2) * 190, f1: 950 - i * 80, bend: .09, gain: .06, rev: .4 }); break;
      case 'ufo': for (let i = 0; i < 9; i++) T({ at: i * .22, dur: .32, type: 'sine', f0: i % 2 ? 620 : 410, f1: i % 2 ? 410 : 620, bend: .22, gain: .11, a: .05, rev: .8 }); break; // friendly warble
      case 'beep': for (const at of [0, .2]) for (const f of [370, 466]) T({ at, dur: at ? .34 : .13, type: 'square', f0: f, gain: .045, a: .008, hold: at ? .2 : .06, rev: .2 }); break; // a friendly car horn: toot-toot
      case 'yeehaw': [[330, 620, 0, .34], [600, 300, .36, .75]].forEach(([a, b, at, dur]) => { T({ at, dur, type: 'sawtooth', f0: a, f1: b, bend: dur * .8, gain: .07, hold: dur * .45, a: .03, rev: .5 }); T({ at, dur, type: 'triangle', f0: a * 2, f1: b * 2, bend: dur * .8, gain: .09, hold: dur * .45, a: .03, rev: .5 }); N({ at, dur, type: 'bandpass', f0: a * 3.2, f1: b * 3.6, q: 3, gain: .05, a: .03 }); }); break;
      case 'creak': [[0, 210, 300], [.42, 290, 190]].forEach(([at, a, b]) => { for (let i = 0; i < 9; i++) T({ at: at + i * .036, dur: .05, type: 'sawtooth', f0: a + (b - a) * i / 8, gain: .05, rev: .4 }); }); T({ at: .8, dur: .3, type: 'sine', f0: 92, f1: 60, gain: .3 }); break; // an oil pump nods
      case 'sizzle': N({ dur: 1.7, type: 'highpass', f0: 3200, f1: 5200, gain: .09, a: .12 }); for (let i = 0; i < 16; i++) N({ at: .05 + i * .095 + (i * 7 % 5) * .013, dur: .035, type: 'bandpass', f0: 2300 + (i * 5 % 7) * 520, q: 3, gain: .16 }); break;
      case 'bubble': for (let i = 0; i < 9; i++) { const f = 150 + (i * 5 % 7) * 42; T({ at: i * .12 + (i % 3) * .03, dur: .13, type: 'sine', f0: f, f1: f * 2.1, bend: .1, gain: .17, a: .01, rev: .2 }); } break;
      case 'drumline': [0, .11, .22, .275, .33, .44, .55, .66, .77, .825, .88, .935, .99].forEach((at, i) => N({ at, dur: .09, type: 'bandpass', f0: 2100, q: .7, gain: i % 4 ? .12 : .24, rev: .35 })); [0, .44, .66, .99].forEach((at, i) => T({ at, dur: .24, f0: i % 2 ? 96 : 118, f1: 52, gain: .4, rev: .3 })); break;
      case 'cheer': N({ dur: 2.4, type: 'bandpass', f0: 850, f1: 1250, q: .6, gain: .24, a: .35, rev: .5 }); N({ at: .1, dur: 2.1, type: 'bandpass', f0: 2300, f1: 1900, q: .9, gain: .1, a: .4, rev: .5 }); for (let i = 0; i < 5; i++) T({ at: .1 + i * .19, dur: .45, type: 'triangle', f0: 520 + (i * 3 % 5) * 90, f1: 820 + (i * 2 % 5) * 90, bend: .3, gain: .028, a: .08, rev: .6 }); break;
      case 'goal': N({ dur: 3, type: 'bandpass', f0: 800, f1: 1500, q: .6, gain: .34, a: .2, rev: .5 }); [[0, 440], [.14, 554.4], [.28, 659.3], [.42, 880]].forEach(([at, f], i) => { for (const m of [1, .5]) T({ at, dur: i === 3 ? 1 : .2, type: H, f0: f * m, gain: .11, a: .01, hold: i === 3 ? .5 : .06, rev: .5 }); }); break;
      case 'ding': [0, .13].forEach(at => [1318.5, 2637].forEach((f, i) => T({ at, dur: .7, type: 'sine', f0: f, gain: i ? .05 : .15, a: .002, rev: .4 }))); break; // the bell at the pumps
      case 'alphorn': [[174.6, 0, .7], [261.6, .7, .5], [349.2, 1.2, .5], [261.6, 1.7, 1.5]].forEach(([f, at, dur]) => { T({ at, dur, type: 'sawtooth', f0: f * .97, f1: f, bend: .08, gain: .07, a: .07, hold: dur * .6, rev: .7 }); T({ at, dur, type: 'sine', f0: f, f1: f, gain: .16, a: .06, hold: dur * .6, rev: .6 }); }); break; // long, mellow, far across the valley
      case 'yodel': [[392, 0], [659, .16], [392, .34], [659, .5], [784, .68]].forEach(([f, at], i) => T({ at, dur: i === 4 ? 1 : .19, type: 'triangle', f0: f * .94, f1: f, bend: .04, gain: .17, a: .02, hold: i === 4 ? .5 : .1, rev: .6 })); break;
      case 'cuckoo': [0, .75].forEach(k => { T({ at: k, dur: .24, type: 'sine', f0: 784, f1: 784, gain: .2, a: .02, hold: .12, rev: .4 }); T({ at: k + .28, dur: .4, type: 'sine', f0: 622, f1: 622, gain: .2, a: .02, hold: .18, rev: .4 }); }); break;
      case 'cowbell': [0, .19, .47].forEach((at, i) => { T({ at, dur: .5, type: 'square', f0: 540 - i * 24, f1: 538 - i * 24, gain: .035, a: .002, rev: .4 }); T({ at, dur: .4, type: 'triangle', f0: 812 - i * 30, f1: 810 - i * 30, gain: .07, a: .002, rev: .4 }); }); break;
      case 'splash': N({ dur: .9, type: 'bandpass', f0: 1500, f1: 420, gain: .4, a: .01, rev: .35 }); N({ dur: 1.5, type: 'lowpass', f0: 700, f1: 160, gain: .35, a: .06, rev: .4 }); for (let i = 0; i < 6; i++) T({ at: .25 + i * .11, dur: .1, type: 'sine', f0: 260 + i * 61, f1: 620 + i * 70, bend: .08, gain: .07, a: .005 }); break; // into the water, then bubbles
      case 'crunch': N({ dur: .3, type: 'bandpass', f0: 900, f1: 260, gain: .5, a: .003 }); [0, .07, .16].forEach((at, i) => { N({ at, dur: .09, type: 'highpass', f0: 2600 - i * 500, gain: .16, a: .002 }); T({ at, dur: .16, type: 'square', f0: 190 - i * 38, f1: 70, gain: .06, a: .002 }); }); T({ at: .3, dur: .5, type: 'sine', f0: 420, f1: 640, bend: .3, gain: .06, a: .01, rev: .3 }); break; // a junk car squashed flat, and one spring let go
      case 'avalanche': N({ dur: 4.2, type: 'lowpass', f0: 120, f1: 520, gain: .5, a: 1.1, rev: .5 }); N({ at: .6, dur: 3.4, type: 'bandpass', f0: 700, f1: 1500, gain: .12, a: 1.2, rev: .5 }); T({ dur: 3.6, type: 'sine', f0: 46, f1: 34, gain: .3, a: .8 }); break; // a big soft rumble, no crack
      case 'clang': [523, 1187, 1853].forEach((f, i) => T({ dur: 1.3 - i * .35, type: 'triangle', f0: f, f1: f * .995, gain: .13 - i * .035, a: .002, rev: .5 })); N({ dur: .06, type: 'highpass', f0: 3000, gain: .2, a: .001 }); break; // steel on steel
      case 'eagle': [0, .24, .42, .58, .72].forEach((at, i) => T({ at, dur: i ? .13 : .22, type: 'triangle', f0: 2500 - i * 130, f1: 1900 - i * 110, bend: .1, gain: .09, a: .006, rev: .5 })); break; // a real bald eagle: a run of high, falling chirps
      case 'jet': N({ dur: 3.4, type: 'bandpass', f0: 380, f1: 1500, gain: .34, a: 1.3, rev: .4 }); N({ at: 1.1, dur: 3, type: 'lowpass', f0: 520, f1: 110, gain: .5, a: .3, rev: .5 }); T({ at: .8, dur: 2.6, type: 'sine', f0: 88, f1: 42, gain: .22, a: .5 }); break; // a friendly fly-past
      case 'rocket': N({ dur: 3.2, type: 'lowpass', f0: 180, f1: 900, gain: .5, a: .5, rev: .5 }); N({ dur: 3, type: 'bandpass', f0: 500, f1: 1600, gain: .14, a: .7, rev: .5 }); T({ dur: 2.8, type: 'sine', f0: 40, f1: 66, gain: .35, a: .4 }); break; // lift-off, no bang
      case 'airlock': N({ dur: .7, type: 'highpass', f0: 2600, f1: 900, gain: .12, a: .03, rev: .4 }); T({ at: .5, dur: .18, type: 'triangle', f0: 150, f1: 85, gain: .3, rev: .4 }); break;
      case 'lava': N({ dur: 1.6, type: 'lowpass', f0: 420, f1: 90, gain: .5, a: .1, rev: .5 }); T({ dur: 1.2, type: 'sine', f0: 62, f1: 38, gain: .4, a: .05 }); for (let i = 0; i < 4; i++) T({ at: .15 + i * .19, dur: .12, type: 'sine', f0: 150 + i * 37, f1: 320 + i * 40, bend: .09, gain: .1 }); break;
      case 'sirenOn': [[392, 0], [523, .11], [659, .22]].forEach(([f, at]) => T({ at, dur: .28, type: 'triangle', f0: f * .96, f1: f, bend: .04, gain: .2, a: .012, hold: .06, rev: .35 })); break;
      case 'sirenOff': [[587, 0], [440, .11], [294, .22]].forEach(([f, at], i) => T({ at, dur: i === 2 ? .4 : .24, type: 'triangle', f0: f, f1: f * .97, gain: .17, a: .012, hold: .05, rev: .35 })); break;
      case 'caught': this._dip(.45, .9); [[0, 392], [.13, 523.3], [.26, 659.3], [.42, 784]].forEach(([at, f], i) => { T({ at, dur: i === 3 ? .9 : .22, type: H, f0: f, gain: .17, a: .008, hold: i === 3 ? .35 : .07, rev: .5 }); T({ at, dur: .3, type: 'triangle', f0: f / 2, gain: .12, hold: .05 }); }); T({ at: .42, dur: .8, type: H, f0: 523.3, gain: .11, hold: .3, rev: .5 }); T({ at: .42, dur: .3, f0: 130, f1: 60, gain: .4 }); break; // hero's little fanfare
      case 'escaped': this._dip(.5, .8); [[0, 440], [.09, 554.4], [.18, 659.3], [.32, 554.4], [.44, 880]].forEach(([at, f], i) => T({ at, dur: i === 4 ? .8 : .2, type: O, f0: f * .95, f1: f, bend: .04, gain: .15, a: .01, hold: i === 4 ? .25 : .06, rev: .5 })); N({ dur: .6, f0: 500, f1: 2400, gain: .2, swell: .3 }); break; // a cheeky getaway
      // crew games
      case 'waterOn': T({ dur: .22, type: 'sine', f0: 170, f1: 420, bend: .16, gain: .2, a: .01 }); N({ dur: .5, f0: 380, f1: 1500, q: .8, gain: .3, swell: .14, rev: .2 }); break; // glug, then whoosh
      case 'waterOff': N({ dur: .45, f0: 1100, f1: 320, q: .9, gain: .18, a: .02 }); [0, .13, .24].forEach((at, i) => T({ at: .16 + at, dur: .12, type: 'sine', f0: 520 - i * 90, f1: 900 - i * 120, bend: .07, gain: .13 - i * .03, a: .004, rev: .25 })); break; // three last drips
      case 'steam': N({ dur: 1, type: 'bandpass', f0: 5200, f1: 1500, q: .6, gain: .17, a: .03, rev: .3 }); N({ dur: .7, type: 'lowpass', f0: 900, f1: 260, gain: .26, a: .05 }); T({ at: .04, dur: .4, type: 'sine', f0: 300, f1: 150, gain: .16, a: .03 }); break; // pfffff
      case 'allout': this._dip(.45, .9); [[0, 523.3], [.1, 659.3], [.2, 784], [.32, 1046.5]].forEach(([at, f], i) => { T({ at, dur: i === 3 ? .8 : .2, type: H, f0: f * .97, f1: f, bend: .03, gain: .15, a: .008, hold: i === 3 ? .28 : .06, rev: .5 }); T({ at, dur: .3, type: 'triangle', f0: f / 2, gain: .11, hold: .05 }); }); [1318.5, 1568, 2093].forEach((f, i) => T({ at: .42 + i * .07, dur: .35, type: 'triangle', f0: f, gain: .08, rev: .7 })); break; // the fire is out: tada, and a sparkle
      case 'launch': T({ dur: .3, type: 'sine', f0: 190, f1: 620, bend: .16, gain: .34, a: .006 }); T({ dur: .24, type: 'triangle', f0: 380, f1: 1100, bend: .16, gain: .08, a: .01, rev: .2 }); N({ dur: .3, f0: 500, f1: 1600, q: 1, gain: .22, swell: .08 }); break; // a cork from a toy
      case 'thwop': this._dip(.6, .25); N({ dur: .07, type: 'bandpass', f0: 1500, f1: 500, q: 1.2, gain: .5, a: .002 }); T({ dur: .2, type: 'sine', f0: 520, f1: 105, bend: .09, gain: .6, a: .003 }); T({ at: .09, dur: .24, type: 'sine', f0: 150, f1: 330, bend: .13, gain: .28, a: .012 }); break; // smack, then the rubber sucks in
      case 'boing': for (const [ty, m, g] of [['triangle', 1, .22], ['sine', 2, .1]]) [[0, 200, 420], [.13, 400, 250], [.25, 255, 370], [.36, 350, 265], [.46, 270, 320]].forEach(([at, a, b], i) => T({ at, dur: .19, type: ty, f0: a * m, f1: b * m, bend: .12, gain: g * .82 ** i, a: .012, hold: .05, rev: .2 })); break; // springs back
      case 'click': T({ dur: .07, type: 'triangle', f0: 760, f1: 400, gain: .42 }); N({ dur: .03, f0: 2400, gain: .16 }); break;
      case 'select': T({ dur: .13, type: 'triangle', f0: 440, f1: 660, bend: .05, gain: .3 }); T({ at: .06, dur: .2, type: 'triangle', f0: 880, gain: .24, rev: .3 }); N({ dur: .05, f0: 1800, gain: .14 }); break;
      case 'count': this._dip(.45, .35); T({ dur: .38, type: H, f0: 294, gain: .34, hold: .12, rev: .5 }); T({ dur: .38, type: 'sine', f0: 147, gain: .3, hold: .1 }); N({ dur: .06, f0: 1500, gain: .22 }); break;
      case 'go': this._dip(.35, .7); [587.3, 440, 740, 880].forEach((f, i) => T({ at: i * .012, dur: .95, type: H, f0: f, gain: .17, hold: .32, rev: .6 })); T({ dur: .5, f0: 160, f1: 55, gain: .5 }); N({ dur: .8, type: 'highpass', f0: 3500, gain: .14, rev: .5 }); N({ at: .02, dur: .7, f0: 400, f1: 2400, gain: .22, swell: .3 }); break;
      case 'boost': this._dip(.45, .6); T({ dur: .55, f0: 130, f1: 38, gain: .65 }); N({ dur: .9, f0: 500, f1: 2600, q: .7, gain: .6, swell: .09, rev: .4 }); N({ dur: .5, type: 'lowpass', f0: 700, f1: 160, gain: .8, brown: true }); T({ dur: .5, type: 'sawtooth', f0: 90, f1: 360, gain: .1, bend: .4 }); T({ at: .02, dur: .45, type: 'triangle', f0: 330, f1: 990, bend: .3, gain: .14, rev: .4 }); break;
      case 'ramp': N({ dur: .55, f0: 350, f1: 1900, q: 1, gain: .45, swell: .2 }); T({ dur: .5, type: 'triangle', f0: 196, f1: 784, bend: .42, gain: .24, rev: .5 }); T({ dur: .16, f0: 110, f1: 60, gain: .5 }); break;
      case 'land': this._dip(.6, .18); T({ dur: .34, f0: 105, f1: 36, gain: .8 }); N({ dur: .2, type: 'lowpass', f0: 900, f1: 180, gain: .5 }); N({ at: .05, dur: .26, f0: 1000, f1: 700, q: 1.5, gain: .2 }); T({ at: .07, dur: .14, type: 'triangle', f0: 82, f1: 60, gain: .28 }); break;
      case 'whoosh': N({ dur: .5, f0: 420, f1: 1500, q: 1.2, gain: .5, swell: .19 }); N({ dur: .5, type: 'lowpass', f0: 500, f1: 260, gain: .4, swell: .2, brown: true }); break;
      case 'spin': N({ dur: .62, f0: 380, f1: 2300, q: 1.1, gain: .62, swell: .2, rev: .25 }); N({ at: .22, dur: .5, f0: 2100, f1: 420, q: 1.3, gain: .34, swell: .1 }); N({ dur: .55, type: 'lowpass', f0: 300, f1: 760, gain: .4, swell: .22, brown: true }); T({ dur: .4, type: 'sawtooth', f0: 520, f1: 760, bend: .3, gain: .035, a: .05, hold: .16 }); T({ dur: .4, type: 'sawtooth', f0: 556, f1: 790, bend: .3, gain: .03, a: .05, hold: .16 }); break; // round and past: air rushing up, then away, with a chirp of tires
      case 'pickup': [659.3, 880, 1108.7, 1318.5].forEach((f, i) => { T({ at: i * .055, dur: .3, type: 'triangle', f0: f, gain: .23, rev: .5 }); T({ at: i * .055, dur: .1, f0: f * 2, gain: .07 }); }); N({ at: .1, dur: .3, type: 'highpass', f0: 5000, gain: .05 }); break;
      case 'hit': T({ dur: .2, f0: 150, f1: 58, gain: .55 }); N({ dur: .15, f0: 1400, f1: 600, gain: .95 }); T({ dur: .11, type: 'square', f0: 233, f1: 180, gain: .07 }); break;
      case 'roar': this._dip(.6, .9); T({ dur: 1.5, type: 'sawtooth', f0: 150, f1: 62, gain: .2, rev: .5 }); T({ at: .03, dur: 1.4, type: 'sawtooth', f0: 113, f1: 48, gain: .2, rev: .5 }); N({ dur: 1.5, type: 'lowpass', f0: 1300, f1: 260, gain: .55, a: .12, rev: .5 }); break; // friendly dinosaur
      case 'smash': this._dip(.6, .2); T({ dur: .32, f0: 170, f1: 44, gain: .7 }); N({ dur: .3, type: 'lowpass', f0: 5200, f1: 700, gain: .9, rev: .4 }); [523, 811, 1171, 1530].forEach((f, i) => T({ at: .02 + i * .042, dur: .16, type: 'triangle', f0: f, f1: f * .8, gain: .12, rev: .4 })); for (let i = 0; i < 4; i++) N({ at: .09 + i * .06, dur: .05, f0: 1500 + i * 330, q: 3, gain: .4 - i * .06 }); break;
      case 'lap': this._dip(.45, .6); [[0, 587.3], [.1, 740], [.2, 880], [.34, 1174.7]].forEach(([at, f], i) => T({ at, dur: i === 3 ? .7 : .2, type: H, f0: f, gain: .2, hold: i === 3 ? .2 : .06, rev: .6 })); T({ at: .34, dur: .5, type: H, f0: 440, gain: .13, hold: .2 }); break;
      case 'stunt': this._dip(.5, .5); [523.3, 659.3, 784, 1046.5].forEach((f, i) => T({ at: i * .045, dur: .5, type: O, f0: f * .944, f1: f, bend: .05, gain: .13, hold: .16, rev: .7 })); N({ dur: .45, f0: 700, f1: 3600, gain: .26, swell: .22 }); T({ at: .18, dur: .3, f0: 120, f1: 50, gain: .5 }); break;
      case 'win': { // original fanfare: F-ish brass call, answered an octave up over timpani
        this._dip(.16, 2.6, .8); const m = [[0, .14, 62], [.16, .14, 66], [.32, .14, 69], [.48, .34, 74], [.86, .14, 71], [1.02, .14, 74], [1.18, 1.3, 78]];
        for (const [at, d, n] of m) { T({ at, dur: d + .35, type: H, f0: mtof(n), gain: .2, hold: d * .8, rev: .6 }); T({ at, dur: d + .3, type: H, f0: mtof(n - 12), gain: .12, hold: d * .8 }); }
        for (const n of [62, 66, 69]) T({ at: 1.18, dur: 1.7, type: H, f0: mtof(n), gain: .09, hold: 1, rev: .6 });
        for (const at of [0, .48, 1.18, 1.34, 1.5]) T({ at, dur: .4, f0: 110, f1: 70, gain: .42 }); N({ at: 1.18, dur: 1.4, type: 'highpass', f0: 4200, gain: .16, rev: .5 });
        [81, 85, 86, 90, 93].forEach((n, i) => T({ at: 1.5 + i * .09, dur: .35, type: 'triangle', f0: mtof(n), gain: .1, rev: .8 })); break;
      }
    }
  }
}
export const SONG_NAMES = Object.keys(SONGS);
export const songInfo = n => { const c = Music.cache[n] ??= compile(SONGS[n]); return { bars: c.bars, seconds: c.length * 60 / SONGS[n].bpm / 4, bpm: SONGS[n].bpm, steps: c.steps }; };
