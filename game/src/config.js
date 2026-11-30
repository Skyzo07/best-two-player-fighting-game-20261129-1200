// Ember Clash — tuning and fighter definitions.
// Every number the fight runs on lives here, so balance can be changed in one place.
// One logic step is one frame at 60 frames a second; speeds are pixels per frame.
//
// Balance, after the third play-through pass:
// - Kira's roundhouse now hits a touch harder (10) and recovers a frame sooner,
//   so her spacing game pays; Bram's Quake Slam starts up two frames sooner
//   (12) because at 14 it was jumped on sight every time.
// - Meter gain is the same for both fighters per move kind, so the special race
//   is decided by who lands clean hits, not by who picked whom.
// - Bram's haymaker and stomp kick start up sooner (5 and 10, from 7 and 11)
//   and he walks a touch faster (2.9): headless CPU-vs-CPU matches had Kira
//   winning 10 of 10, because her faster startups stuffed Bram's swings into
//   counter hits before they ever came out. He still hits harder per swing —
//   he just gets to swing now. After the change the same 10 seeded matches
//   split 6–4 to Kira, with total damage 195 to 167: still Kira's game up
//   close, but Bram wins his share.
// - Recoveries are two frames shorter across the board (v6): a swing
//   comes back sooner, so more attacks fit in a round and the defender
//   gets more chances to block — the fight stays dense instead of
//   resetting to neutral after every exchange. The whiff-punish window
//   is unchanged (the last 4 frames of recovery), so reads still pay.
//   versions but build no meter and lunge nowhere, so they are a spacing tool
//   and a jump-in punish, never a meter farm: the special race still runs on
//   grounded hits. A blocked hit breaks the attacker's combo.
// - A parry (block started within 8 frames of the hit) leaves the attacker
//   open for 22 frames and banks 15 meter for the defender, so a timed block
//   is a punish, not a stall. A counter (a clean hit on a foe mid-attack)
//   deals 1.5x damage, so reading a swing pays more than trading with it.
// - High/low mixups: every fighter has an overhead chop (crouch + punch,
//   height 'high', blocked only standing) and a sweep (crouch + kick, height
//   'low', blocked only crouching, knocks the foe down with a pop-up).
//   Mid attacks are blocked either way. Blocking is now a read, not a hold:
//   the defender must guess high or low, and the attacker must guess which
//   the defender will pick. The champion CPU tracks how its foe blocks and
//   punishes the habit — crouch too much and it chops overhead, stand too
//   much and it sweeps your legs.

export const CANVAS_WIDTH = 960;
export const CANVAS_HEIGHT = 540;
export const GROUND_Y = 452;
export const ARENA_LEFT = 60;
export const ARENA_RIGHT = 900;
export const GRAVITY = 0.85;
export const ROUND_TIME_SECONDS = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_HEALTH = 100;
export const MAX_METER = 100;
export const SPECIAL_COST = 50;
export const CHIP_DAMAGE = 1;
// Frames a combo stays alive without another landed hit.
export const COMBO_WINDOW_FRAMES = 90;
// Frames of half-speed action after a knockout lands, so the finish reads
// before the round-end banner comes up.
export const KO_SLOWMO_FRAMES = 48;
// Frames a fighter flashes white after taking a clean hit.
export const HIT_FLASH_FRAMES = 6;
// Frames after a block starts during which a blocked hit is a parry: the
// defender timed the block to the swing, so no chip lands, the attacker is
// left open, and the defender banks meter. Six frames, not eight (v6):
// the faster recoveries mean the defender re-blocks fresh far more often,
// and an eight-frame window turned too many plain blocks into parries —
// the parry stays a read you have to time, and a block held a beat late
// is a block again.
export const PARRY_WINDOW_FRAMES = 6;
// Frames the attacker reels after their hit is parried — a full punish window.
export const PARRY_STUN_FRAMES = 22;
// Meter the defender gains for a parry.
export const PARRY_METER_GAIN = 15;
// A clean hit that lands while the foe is mid-attack is a counter: it deals
// this multiple of its damage, so reading a swing and punishing it pays.
export const COUNTER_DAMAGE_MULTIPLIER = 1.5;
// The guard gauge: how much blocked pressure a fighter can take before the
// guard shatters (see guard.js). A broken guard is a full punish window.
export const GUARD_MAX = 100;

// An attack's shape: reach in pixels from the attacker's centre, damage, and
// its three phases in frames. Startup is the wind-up you can read, active is
// the frames that can land, recovery is the whiff punish window. `height` is
// which block stops it: 'mid' is blocked standing or crouching, 'low' only
// crouching, 'high' only standing.
function makeAttack(name, range, damage, startup, active, recovery, knockback, lunge, meterGain, height = 'mid') {
  return { name, range, damage, startup, active, recovery, knockback, lunge, meterGain, height };
}

export const FIGHTER_DEFS = [
  {
    id: 'kira',
    name: 'KIRA',
    title: 'the Ember Blade',
    width: 44,
    height: 96,
    walkSpeed: 3.4,
    jumpVelocity: 15.5,
    colors: {
      skin: '#f2c29b', hair: '#e23b2e', gi: '#d9362b', trim: '#ffb347',
      pants: '#3a2b3f', boots: '#241a26', accent: '#ff7a4d',
    },
    punch: makeAttack('Jab', 66, 5, 4, 3, 5, 2, 0, 8),
    kick: makeAttack('Roundhouse', 96, 10, 8, 4, 9, 5, 2, 12),
    special: makeAttack('Ember Rush', 120, 15, 10, 6, 14, 9, 9, 0),
    // Crouch + punch: an overhead chop — slow, but a crouching block cannot
    // stop it. Crouch + kick: a low sweep that knocks the foe down.
    overhead: makeAttack('Ember Chop', 70, 9, 13, 3, 13, 5, 2, 10, 'high'),
    sweep: makeAttack('Ember Sweep', 88, 7, 9, 3, 14, 6, 3, 10, 'low'),
    // Punch + kick together hurls the Ember Bolt: the cast itself is a short
    // wind-up with no melee reach (range is the fireball's flight), and the
    // damage lives on the bolt in projectile.js, not on this swing.
    bolt: makeAttack('Ember Bolt', 40, 0, 8, 2, 14, 0, 0, 0),
  },
  {
    id: 'bram',
    name: 'BRAM',
    title: 'the Quake',
    width: 52,
    height: 100,
    walkSpeed: 2.9,
    jumpVelocity: 14.0,
    colors: {
      skin: '#d9a06f', hair: '#c22f5e', gi: '#2b6fd9', trim: '#7ef0d4',
      pants: '#232c3f', boots: '#141a26', accent: '#4dd8ff',
    },
    punch: makeAttack('Haymaker', 72, 8, 5, 4, 9, 4, 0, 8),
    kick: makeAttack('Stomp Kick', 92, 12, 10, 5, 14, 7, 1, 12),
    special: makeAttack('Quake Slam', 110, 18, 12, 6, 19, 12, 6, 0),
    overhead: makeAttack('Quake Chop', 74, 12, 15, 3, 16, 6, 2, 10, 'high'),
    sweep: makeAttack('Quake Sweep', 84, 9, 11, 3, 16, 7, 2, 10, 'low'),
    // Punch + kick together hurls the Ember Bolt: the cast itself is a short
    // wind-up with no melee reach (range is the fireball's flight), and the
    // damage lives on the bolt in projectile.js, not on this swing.
    bolt: makeAttack('Ember Bolt', 40, 0, 8, 2, 14, 0, 0, 0),
  },
];
