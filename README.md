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
blocked attack cannot finish you. Block *just* as a hit lands — within 8
frames of starting your block — and it is a **parry**: no chip at all, your
foe reels for 22 frames, and you bank 15 meter. A clean hit on a foe
mid-attack is a **counter** for 1.5× damage. Hits freeze the action for a few
frames, throw sparks and a floating damage number, and shake the screen; a
knockout lands in slow motion with a white flash, and the rooftop crowd
jumps and cheers. Clean hits inside a short window chain into a combo, shown
under your health bar — a blocked hit breaks it. Jump, then punch or kick in
the air for a jump-in attack (it deals normal damage but builds no meter).
P pauses, M mutes, R starts a rematch.

No second player around? Press **1** on the title screen to fight the CPU
on rival difficulty — it spaces with its long kick, blocks and parries swings
it reads, fires its special when charged, and backs off when hurt — or **2**
for a rookie CPU that gives you room to learn the reads. A rematch keeps the
mode you started with.

## What is inside

- `game/index.html` — the page: canvas, controls table, no external references.
- `game/src/config.js` — all tuning: arena, timing, both fighters and their moves.
- `game/src/input.js` — keyboard state, one press per attack, per-player bindings.
- `game/src/fighter.js` — the fighter state machine: movement, jumps, blocks, attacks, damage, air attacks, combos, parries and counter hits.
- `game/src/ai.js` — the CPU opponent: seeded rival/rookie controllers that space, block, parry, jump in and fire specials, plus the CpuInput adapter.
- `game/src/effects.js` — hit sparks, dust, shockwave rings, screen shake, floating damage numbers, PARRY! / COUNTER! labels and the knockout flash.
- `game/src/audio.js` — synthesized sounds and a bass-line loop, no audio files.
- `game/src/render.js` — the rooftop stage and its cheering crowd, both fighters, the HUD and the screens.
- `game/src/match.js` — round flow: intro, fight, round end, match end.
- `game/src/main.js` — the fixed 60 Hz loop, hitstop, KO slow-motion, CPU wiring and menu keys.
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
special into chip damage — or, timed to the swing, into a parry that leaves
the attacker reeling. Air attacks keep jump-ins honest without feeding
the meter race, and combos reward pressing a clean hit instead of backing
off — but a block at any point breaks the chain, so the defender always has
an answer.

Measured headlessly (10 full CPU-vs-CPU matches, seeded, rival difficulty):
every match completes (10/10, 25 KOs, 0 timeouts), with 20.4 parries and
16.9 counter hits a match on average — the reads land in real play, not just
in the design doc — and the match-up splits 6–4 to Kira with total damage
195 to 167, close enough that either fighter wins a given match. The rival
CPU also beats a button-masher 10/10, so it plays a real game rather than
flailing. The headless suite lives beside the entry, not in it.

## Known limits

- Local play only: two players share one keyboard, or one player fights the
  CPU (press 1 or 2 on the title screen). There is no online play — that is
  the bounty as written, a game that runs from its own files with no network.
- Sound starts on the first key press or click, because browsers require a
  user gesture before audio may play.
- The game is tuned for a desktop keyboard; touch controls are not included.

## Credits

An original game: the name, the fighters, the stage, the art and the sounds
were all made for this entry. Nothing is copied from another game, and no
asset was taken from anywhere else.
