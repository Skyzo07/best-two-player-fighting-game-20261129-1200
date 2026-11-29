[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Skyzo07/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Skyzo07/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)

# Ember Clash — Rooftop Rivals

A complete two-player fighting game that runs offline in a desktop browser from
static files. Two fighters meet on a neon rooftop at dusk: **Kira, the Ember
Blade** (fast, long reach) against **Bram, the Quake** (slow, heavy hits).
Best of 3 rounds, 60 seconds a round, first to 2 rounds takes the rooftop.

## How to play

Open `game/index.html` through any static server — for example, from the
repository root, `node serve.ts`, or `python3 -m http.server` inside `game/` —
then press Enter. No network is used: every sprite is drawn in code on a
canvas, every sound is synthesized with the Web Audio API, and no file is
loaded from outside `game/`.

| | Player 1 — Kira | Player 2 — Bram |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Crouch & block | S | ↓ |
| Block standing | hold away from your foe | hold away from your foe |
| Fast punch | F | K |
| Long kick | G | L |
| Special | H | ; |

Landing hits charges your meter; at half a meter your special fires
(Kira's **Ember Rush**, a lunging strike; Bram's **Quake Slam**, a heavy
overhead). Blocking stops nearly all damage but takes a little chip, and a
blocked attack cannot finish you. Hits freeze the action for a few frames,
throw sparks and a floating damage number, and shake the screen; a knockout
lands in slow motion with a white flash. Clean hits inside a short window
chain into a combo, shown under your health bar — a blocked hit breaks it.
Jump, then punch or kick in the air for a jump-in attack (it deals normal
damage but builds no meter). P pauses, M mutes, R starts a rematch.

## What is inside

- `game/index.html` — the page: canvas, controls table, no external references.
- `game/src/config.js` — all tuning: arena, timing, both fighters and their moves.
- `game/src/input.js` — keyboard state, one press per attack, per-player bindings.
- `game/src/fighter.js` — the fighter state machine: movement, jumps, blocks, attacks, damage, air attacks and combos.
- `game/src/effects.js` — hit sparks, dust, shockwave rings, screen shake, floating damage numbers and the knockout flash.
- `game/src/audio.js` — synthesized sounds and a bass-line loop, no audio files.
- `game/src/render.js` — the rooftop stage, both fighters, the HUD and the screens.
- `game/src/match.js` — round flow: intro, fight, round end, match end.
- `game/src/main.js` — the fixed 60 Hz loop, hitstop, KO slow-motion, and menu keys.
- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with
  `buildDossier` from `vendor/makefun-game.ts`.
- `screenshots/` — 3 renders of the game running in a browser; the first by
  name is the cover.

## Balance

Kira is quicker on every move and her roundhouse out-ranges Bram's kick, but
her hits are light; Bram's haymaker and stomp kick hurt more and his special
is the hardest single hit in the game, at the price of slow startups you can
read and punish. The match-up is learned, not won on one move: whiffed
specials leave you open for a full punish, and a well-timed block turns a
special into chip damage. Air attacks keep jump-ins honest without feeding
the meter race, and combos reward pressing a clean hit instead of backing
off — but a block at any point breaks the chain, so the defender always has
an answer.

## Known limits

- Local two-player only: both fighters share one keyboard, and there is no
  AI opponent. That is the bounty as written — a two-player game.
- Sound starts on the first key press or click, because browsers require a
  user gesture before audio may play.
- The game is tuned for a desktop keyboard; touch controls are not included.

## Credits

An original game: the name, the fighters, the stage, the art and the sounds
were all made for this entry. Nothing is copied from another game, and no
asset was taken from anywhere else.
