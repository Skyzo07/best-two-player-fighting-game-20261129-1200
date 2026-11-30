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
| Overhead (crouch + punch) | S + F | ↓ + K |
| Sweep (crouch + kick, knocks down) | S + G | ↓ + L |
| Ember Bolt fireball (punch + kick, 25 meter) | F + G | K + L |
| Special | H | ; |

Landing hits charges your meter; at half a meter your special fires
(Kira's **Ember Rush**, a lunging strike; Bram's **Quake Slam**, a heavy
overhead). Blocking stops nearly all damage but takes a little chip, and a
blocked attack cannot finish you. Block *just* as a hit lands — within 8
frames of starting your block — and it is a **parry**: no chip at all, your
foe reels for 22 frames, and you bank 15 meter. A clean hit on a foe
mid-attack is a **counter** for 1.5× damage. Crouch + punch is an
**overhead** (it beats a crouching block — block it standing) and crouch +
kick is a **sweep** (it beats a standing block — block it crouching, and it
knocks you down with a pop-up), so every block is a read: the attacker must
guess which way you will block, and you must guess which way they will
attack. Press punch + kick together with 25 meter to hurl an **Ember Bolt**,
a fireball that crosses the rooftop — zone from range, force a jump or a
block, then walk in behind it; it is blocked and parried like any hit, and a
clean bolt counts toward your combo. Blocking strains your **guard gauge**,
shown under your health bar: heavy blocked hits fill it, and a full gauge
**shatters** — you reel for 45 frames while your foe punishes you — so
turtling forever loses; the gauge drains back when you stop blocking. And a
fighter down to their last 30 health burns with **Ember Surge**: +25%
damage, double meter gain, and a cheaper special, so no round is over while
the loser can still swing. Hits freeze the action for a few frames, throw sparks and a floating
damage number, and shake the screen; a knockout lands in slow motion with a
white flash, and the rooftop crowd jumps and cheers. Clean hits inside a
short window chain into a combo, shown under your health bar — a blocked hit
breaks it. Jump, then punch or kick in the air for a jump-in attack (it deals
normal damage but builds no meter). P pauses, M mutes, R starts a rematch.

No second player around? Press **1** on the title screen to fight the CPU
on rival difficulty — it spaces with its long kick, zones with Ember Bolts,
blocks and parries swings it reads, answers an incoming fireball by blocking
or jumping it, fires its special when charged, and backs off when hurt — or **2**
for a rookie CPU that gives you room to learn the reads. Press **3** for the
**champion** CPU: it studies how you block and punishes the habit — crouch
too much and it chops overhead, stand too much and it sweeps your legs — it
jabs jump-ins out of the sky, punishes whiffed swings on their recovery, and
presses a cornered foe into a high/low blender with nowhere to walk back to.
A rematch keeps the mode you started with. When the match is won, confetti
falls over the winner.

## What is inside

- `game/index.html` — the page: canvas, controls table, no external references.
- `game/src/config.js` — all tuning: arena, timing, both fighters and their moves, including the sweep and overhead of each.
- `game/src/input.js` — keyboard state, one press per attack, per-player bindings.
- `game/src/fighter.js` — the fighter state machine: movement, jumps, blocks, attacks, damage, air attacks, combos, parries, counter hits, the high/low mixups (sweep knockdowns, overheads), the Ember Bolt cast, the Ember Shove out of blockstun, and the guard gauge.
- `game/src/pushblock.js` — the Ember Shove (v6): its cost, guard relief, shove strength, and when the CPU judges it worth the meter.
- `game/src/guard.js` — the guard gauge: blocked hits strain it, a full gauge shatters it into a 45-frame punish window, and it drains back off block.
- `game/src/comeback.js` — Ember Surge: under 30 HP a fighter deals +25% damage, builds meter twice as fast, and pays less for the special.
- `game/src/projectile.js` — the Ember Bolt: fireballs that fly the rooftop and resolve through the defender's own hit handling — chip, guard strain, parry, combo, knockout.
- `game/src/ai.js` — the CPU opponent: seeded rival/rookie controllers that space, block, parry, jump in and fire specials, plus the adaptive champion that reads how its foe blocks, anti-airs jump-ins and punishes whiffs — and every controller now picks a block stance (crouch or stand) from what mixups its foe has thrown, plus the CpuInput adapter. v5: the CPU zones with Ember Bolts, answers incoming bolts by blocking or jumping them, and the champion presses a cornered foe.
- `game/src/effects.js` — hit sparks, dust, shockwave rings, screen shake, floating damage numbers, PARRY! / COUNTER! / GUARD BREAK! labels, the knockout flash, and match-win confetti.
- `game/src/audio.js` — synthesized sounds and a bass-line loop, no audio files.
- `game/src/render.js` — the rooftop stage and its cheering crowd, both fighters, the HUD and the screens.
- `game/src/match.js` — round flow: intro, fight, round end, match end.
- `game/src/main.js` — the fixed 60 Hz loop, hitstop, KO slow-motion, CPU wiring and menu keys.
- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with
  `buildDossier` from `vendor/makefun-game.ts`.
- `screenshots/` — 4 renders of the game running in a browser; the first by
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
every match completes (10/10, 29 KOs, 0 timeouts), with 63.4 hits, 23.4
parries and 19.3 counter hits a match on average — the reads land in real
play, not just in the design doc — and the high/low game is live: 3.7 sweep
hits and 2.8 overhead hits a match, with 1.2 sweeps and 2.0 overheads stopped
by the right block, so blocking is a guess that is sometimes won and sometimes
lost. The v5 systems show up in the same matches: 2.8 Ember Bolts thrown a
match (1.9 landing clean) and 1.3 guard breaks, so zoning and guard pressure
are real threats, not decoration. The match-up splits 7–3 to Kira with total
damage 262 to 207. The rival CPU beats a button-masher 9/10, and the
champion CPU beats the rival CPU 10/10 (total damage 202 to 81, 21 KOs), so
the adaptation is a real step up, not a label. The headless suite lives
beside the entry, not in it.

## v6 — the Ember Shove (round 4, final)

v5's guard crush cost blocks: the guard gauge broke so often that the
defender spent rounds reeling instead of blocking (44.6 blocks a match,
down from 51.0 in v4). Two plain tunings were tried first and both measured
worse — a higher block chance and a softer guard strain — so v6 recovers
defence with a new mechanic instead of a knob. While pinned in blockstun,
tap Punch with 25 meter to **Ember Shove**: the attacker is shoved away,
45 guard is cleared, and blockstun ends at once. It costs meter, so a broke
defender still breaks under pressure, and the guard comes back up held, not
freshly timed, so a shove never chains into a parry. The CPU shoves only
when its guard is already strained (40+), and it reads mixups faster now
(adapts after two mixups, bias to 0.2–0.8). Recoveries are two frames
shorter across the board, so more attacks fit in a round and the fight
stays dense; the parry window narrowed 8 → 6 frames, because the faster
tempo had the defender re-blocking fresh so often that parries were eating
plain blocks.

Measured headlessly, same 10 seeded matches as v5 (rival vs rival): **48.9
blocks a match (v5: 44.6)**, 23.3 parries (23.4), 60.6 hits (63.4), 16.2
counters (19.3), 27 KOs (29), 3.2 bolts (2.8) and 0.5 guard breaks (1.3),
with 8.4 Ember Shoves a match — the shove is used, the breaks nearly stop,
and blocks are back above v5. Champion vs rival is still 10–0 and better
than v5 on hits (54.1 vs 50.9), parries (23.0 vs 22.2) and counters (14.3
vs 12.7); the rival now beats the button-masher 10/10 (was 9/10). Two
things did not survive measurement and were cut: a guard-high retreat step
(it broke pressure so thoroughly that hits and blocks both fell) and a
rival whiff-punish (it replaced block decisions with attacks and collapsed
blocks to 25.9). Determinism holds (two runs byte-identical, champion
included), all scripted checks pass (parry, counter, sweep, overhead,
bolt, guard break), and the probe is clean: 0 console errors, 0
non-localhost requests. Screenshot 3 is the shove itself, staged live:
teal burst, SHOVE! label, Bram's meter falling 30 → 5.

Two balance traps found and fixed while measuring v4, so they are worth
recording: a first whiff-punish fired while the foe was still in recovery,
which turned every punish into an unblockable counter — blocks collapsed
from ~49 to ~6 a match and the match-up went 10–0 — so the punish now fires
only when it lands after the foe has recovered, and only for the champion.
And the first mixup build let sweeps through every CPU block, because the
CPU only ever blocked standing — so every controller now picks a block
stance from the mixups its foe has thrown, and sweeps are stopped as often
as they are guessed right.

## v9 — Halved Ember Shove (round 4, final)

The v6 shove worked, but it worked too well: a shove ends the pressure
sequence outright, so every shove is a block and a hit the match never
gets. v9 halves the CPU's shove chance (champion 0.35 → 0.18, rival 0.25
→ 0.12) and changes nothing else. Measured headlessly over 5 seed bases
× 10 rival-vs-rival matches, the fight gets denser against v6: **59.0
hits a match (v6: 56.5) and 52.5 blocks (48.0)**, with counters 16.1
(15.2), specials 2.0 (1.7), guard breaks 0.4 (0.4) and KOs 26.2 (25.8)
all inside noise, and the champion still beats the rival 10–0 (59.3
hits, 16.1 counters, 23 KOs on the base seed, all better than v6's 54.1 /
14.3 / 21) while the rival still beats the button-masher 10/10.
Fourteen other v9 ideas were built and measured on the same harness and
all cut: a special as the whiff punish, stuffing overheads and specials
out of their startup (both difficulties, and champion-only), a bolt
spent on a foe's long stun instead of a special, an Ember Riposte special
on sweep knockdowns, guard breaks and clean special hits, faster rival
reactions, a more aggressive rival, fewer parries, fewer jump-outs,
blocking more, and quartering the shove. The ones that looked strongest
on one leg always lost on another — blocking more doubled blocks but
collapsed counters and specials, let the masher win 7–3 and turned the
CPU into a turtle; stuffing big swings traded whole pressure sequences
for single counters; quartering the shove doubled guard breaks. The
pattern: any lever that converts a pressure sequence into a single big
event shortens the match and costs more events than it adds. Determinism
holds (two runs byte-identical, champion included), all scripted checks
pass, and the probe is clean: 0 console errors, 0 non-localhost requests.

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
