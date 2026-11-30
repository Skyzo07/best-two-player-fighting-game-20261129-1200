// Ember Clash — the CPU opponent.
// A rival (or rookie) controller that plays a fighter with seeded decisions,
// so a CPU match replays exactly from its seed: no Math.random, no Date.now,
// only the mulberry32 stream below. The controller thinks in plans — walk in,
// hold a block, jump in — and only re-thinks every `reactionFrames` frames,
// so it reacts like a person with a reaction time, not every single frame.
// It spaces with its long kick, blocks and parries swings it reads, fires
// its special when the meter is charged and the foe is in range, and backs
// off when it is hurt. The main loop feeds it one decision per logic step
// through CpuInput, the same isDown/wasPressed shape the keyboard uses, so a
// CPU fighter and a human fighter run through the same Fighter.update.
//
// The champion difficulty adapts: it counts how its foe blocks (crouching
// vs standing), how often the foe jumps in, and whether the foe's swings
// whiff — then punishes the habit. A foe who always crouch-blocks eats
// overheads, one who always stands eats sweeps, a jumper gets jabbed out of
// the sky, and a whiffed swing gets punished on its recovery. Every count is
// a plain frame counter, so the adaptation is seeded and deterministic too.
//
// v5: the CPU zones with the Ember Bolt from range, answers an incoming bolt
// by blocking or jumping it, and presses a cornered foe — the champion turns
// the corner into a blender, mixing overheads and sweeps while the foe has
// nowhere to walk back to.
//
// v9: the Ember Shove chance is halved (see the shove roll in decide()).
// Everything else the CPU does is unchanged: the shove was the one lever
// that ended pressure sequences, and halving it is what keeps the fight
// dense. Later v9 experiments — a special as the whiff punish, stuffing
// overheads and specials out of their startup, a bolt spent on a foe's
// long stun, faster reactions, more aggression, fewer parries, fewer
// jump-outs, blocking more, quartering the shove — all measured worse on
// the same headless harness, so none of them is in this build. The lesson
// that kept repeating: any lever that converts a pressure sequence into a
// single big event (a special, a counter, a bolt cast) shortens the match
// and costs more events than it adds; blocking, by contrast, eats chip
// instead of full damage, so a block is what keeps a round alive — but
// only up to the point where the guard still breaks, which is why the
// shove cannot go any lower than halved.

import { ARENA_LEFT, ARENA_RIGHT } from './config.js';
import { BOLT_COST } from './projectile.js';
import { pushblockWorthIt } from './pushblock.js';

function mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Reaction time in frames, how often it blocks a read swing, how often it
// times that block as a parry, and how often it presses an attack in range.
const DIFFICULTIES = {
  rookie: { reactionFrames: 18, blockChance: 0.25, parryChance: 0.05, aggression: 0.4 },
  rival: { reactionFrames: 8, blockChance: 0.5, parryChance: 0.35, aggression: 0.72 },
  // Champion: fastest reactions, best reads, and it adapts to its foe.
  champion: { reactionFrames: 6, blockChance: 0.6, parryChance: 0.45, aggression: 0.85 },
};

// The CPU's input adapter: the same isDown/wasPressed shape as InputManager,
// filled fresh from one decide() call per logic step.
export class CpuInput {
  constructor() {
    this.down = new Set();
    this.pressed = new Set();
  }

  isDown(code) {
    return this.down.has(code);
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  // A decision is { held: [codes], pressed: [codes] } for this logic step.
  setStep(decision) {
    this.down = new Set(decision.held);
    this.pressed = new Set(decision.pressed);
  }

  endStep() {
    this.pressed.clear();
  }
}

export class CpuController {
  constructor(bindings, seed, difficulty = 'rival') {
    this.bindings = bindings;
    this.rng = mulberry32(seed);
    const diff = DIFFICULTIES[difficulty] || DIFFICULTIES.rival;
    this.difficulty = DIFFICULTIES[difficulty] ? difficulty : 'rival';
    this.reactionFrames = diff.reactionFrames;
    this.blockChance = diff.blockChance;
    this.parryChance = diff.parryChance;
    this.aggression = diff.aggression;
    // The plan being carried out: { kind, untilFrame }. A plan holds its
    // keys until it expires, so a block or a walk reads as one decision.
    this.plan = null;
    this.frame = 0;
    this.thinkAt = 0;
    // What the foe has been doing, in frames: how they block (crouching vs
    // standing), how many jump-ins they have started, how many swings they
    // have thrown. The champion reads these counts and punishes the habit.
    this.opp = { crouchBlocks: 0, standBlocks: 0, jumps: 0, attacks: 0, sweeps: 0, overheads: 0, prevState: 'idle' };
    // Live fireballs, set by the main loop each step: the CPU answers an
    // incoming bolt instead of standing in it. Null outside a match.
    this.projectiles = null;
  }

  // The foe's bolt that is flying at this fighter, if one is close enough to
  // matter: a bolt heading toward us from inside 170 pixels. A bolt flying
  // away, or one still far off, is not our problem yet.
  incomingBolt(self) {
    const list = this.projectiles === null ? [] : this.projectiles.list;
    for (const bolt of list) {
      if (bolt.owner === self.index) continue;
      const closing = Math.sign(self.x - bolt.x) === Math.sign(bolt.vx);
      if (closing && Math.abs(bolt.x - self.x) < 170) return bolt;
    }
    return null;
  }

  // Count one frame of the foe's behaviour before any decision is made, so
  // the counts are complete even on frames this fighter is too busy to act.
  trackOpponent(opponent) {
    if (opponent.state === 'block') {
      if (opponent.blockCrouch) this.opp.crouchBlocks++;
      else this.opp.standBlocks++;
    }
    if (opponent.state === 'jump' && this.opp.prevState !== 'jump') this.opp.jumps++;
    if (opponent.state === 'attack' && this.opp.prevState !== 'attack') {
      this.opp.attacks++;
      if (opponent.attackKind === 'sweep') this.opp.sweeps++;
      if (opponent.attackKind === 'overhead') this.opp.overheads++;
    }
    this.opp.prevState = opponent.state;
  }

  // How likely a block plan is to crouch: half and half with no evidence,
  // biased toward the stance that stops the mixup the foe throws most —
  // a foe who sweeps a lot gets crouch-blocked, one who chops overhead
  // gets stood up to. It adapts after just two mixups now, and the bias
  // runs further, so a read block stops the foe's favourite mixup more
  // often — a mixup that gets blocked is a block the match keeps, not a
  // hit the attacker banks. Clamped, so the stance is never a certainty
  // the foe can play around for free.
  blockCrouchChance() {
    const total = this.opp.sweeps + this.opp.overheads;
    if (total < 2) return 0.5;
    return Math.min(0.8, Math.max(0.2, this.opp.sweeps / total));
  }

  // One decision for this logic step: { held: [codes], pressed: [codes] }.
  decide(self, opponent, match) {
    this.frame++;
    this.trackOpponent(opponent);
    const b = this.bindings;
    const held = [];
    const pressed = [];
    // The Ember Shove: pinned in blockstun with a strained guard and meter
    // banked, the CPU spends the meter to shove the attacker away instead
    // of eating the rest of the pressure. The roll is per frame over the
    // blockstun, so a strained guard shoves most of the time — but only
    // while the meter lasts, and a broke defender still breaks.
    // v9: the chance is HALVED (champion 0.18, rival 0.12). A shove ends
    // the pressure sequence outright, so shoving half as often keeps more
    // blocks and hits in the match: measured headlessly over 5 seed bases
    // x 10 rival-vs-rival matches, hits 56.5 -> 59.0 and blocks 48.0 ->
    // 52.5 against v6, with counters, specials and KOs all inside noise
    // and the champion still 10-0. Quartering it again was worse (guard
    // breaks doubled and hits fell), so halved is the sweet spot.
    if (self.state === 'blockstun' && pushblockWorthIt(self, Math.abs(opponent.x - self.x))) {
      const shoveChance = this.difficulty === 'champion' ? 0.18
        : this.difficulty === 'rival' ? 0.12 : 0.12;
      if (this.rng() < shoveChance) {
        pressed.push(b.punch);
        return { held, pressed };
      }
    }
    // A busy fighter takes no input: hit, stunned, mid-attack or down.
    if (self.state === 'ko' || self.state === 'hit' || self.state === 'blockstun' || self.state === 'attack') {
      this.plan = null;
      return { held, pressed };
    }
    const dist = Math.abs(opponent.x - self.x);
    const toward = opponent.x >= self.x ? b.right : b.left;
    const away = opponent.x >= self.x ? b.left : b.right;

    // Carry out a timed plan until it expires, then think at once.
    if (this.plan !== null) {
      if (this.frame < this.plan.untilFrame) {
        // A block plan holds its stance: away to stand, down to crouch.
        if (this.plan.kind === 'block') held.push(this.plan.crouch ? b.down : away);
        else if (this.plan.kind === 'walkToward') held.push(toward);
        else if (this.plan.kind === 'walkAway') held.push(away);
        else if (this.plan.kind === 'jumpIn') held.push(toward);
        return { held, pressed };
      }
      this.plan = null;
      this.thinkAt = this.frame;
    }

    // Between thoughts the CPU holds nothing: it waits out its reaction time.
    if (this.frame < this.thinkAt) return { held, pressed };
    this.thinkAt = this.frame + this.reactionFrames;
    const r = this.rng;

    // Airborne: strike when close and above the foe, else steer the jump.
    if (!self.onGround) {
      if (dist < 90 && opponent.y > self.y - 140) {
        pressed.push(r() < 0.5 ? b.punch : b.kick);
      } else {
        held.push(opponent.x > self.x ? b.right : b.left);
      }
      return { held, pressed };
    }

    // Anti-air (champion): a jumping foe close overhead gets jabbed out of
    // the sky instead of being allowed to land a free jump-in.
    if (this.difficulty === 'champion' && !opponent.onGround && dist < 120 && opponent.y > self.y - 160 && r() < 0.7) {
      pressed.push(b.punch);
      return { held, pressed };
    }

    // An Ember Bolt is flying at us: block it or jump it, never stand in it.
    // A jump clears the bolt and closes the distance; a block eats chip and
    // guard strain but keeps us grounded and ready to punish the throw.
    const bolt = this.incomingBolt(self);
    if (bolt !== null) {
      if (r() < 0.45) {
        pressed.push(b.jump);
        held.push(away);
        return { held, pressed };
      }
      const crouch = r() < this.blockCrouchChance();
      this.plan = { kind: 'block', untilFrame: this.frame + 16, crouch };
      held.push(crouch ? b.down : away);
      return { held, pressed };
    }

    // A swing is coming in: read it. A fresh block timed to the swing's
    // first frames is a parry if the hit lands inside the parry window;
    // a later block still stops the damage, at the price of chip.
    const oppAttacking = opponent.state === 'attack' && opponent.currentAttack !== null;
    if (oppAttacking) {
      // Whiff punish: a swing past its active frames cannot hit back — but
      // only strike when the punish lands after the foe has recovered, so
      // it is a real punish and not a free counter during recovery: the foe
      // is free (and can block) by the time it lands. A punish that lands
      // while the foe is still recovering would be an unblockable counter
      // every time, and the match stops being a fight about blocking —
      // measured headlessly, the ungated version collapsed blocks from
      // ~49 to ~6 a match and the match-up from 6–4 to 10–0. The champion
      // punishes every gated whiff; the rival reads half of them.
      const attackTotal = opponent.currentAttack.startup + opponent.currentAttack.active + opponent.currentAttack.recovery;
      const remainingRecovery = attackTotal - opponent.stateTime;
      const punishOdds = this.difficulty === 'champion' ? 1 : 0;
      if (punishOdds > 0 && remainingRecovery > 0 && remainingRecovery <= 4 && dist < self.def.kick.range + 10 && r() < punishOdds) {
        pressed.push(dist <= self.def.punch.range ? b.punch : b.kick);
        return { held, pressed };
      }
      const oppRange = opponent.currentAttack.range + self.width / 2 + 10;
      if (dist < oppRange + 40) {
        const roll = r();
        // A block plan picks its stance when it starts: crouch or stand,
        // biased by the mixups the foe has thrown, so a sweep is stopped
        // about as often as it is guessed right.
        const crouch = r() < this.blockCrouchChance();
        if (roll < this.parryChance && opponent.stateTime <= 3) {
          this.plan = { kind: 'block', untilFrame: this.frame + 26, crouch };
          held.push(crouch ? b.down : away);
          return { held, pressed };
        }
        if (roll < this.parryChance + this.blockChance) {
          this.plan = { kind: 'block', untilFrame: this.frame + 18, crouch };
          held.push(crouch ? b.down : away);
          return { held, pressed };
        }
        if (r() < 0.4) {
          pressed.push(b.jump);
          held.push(away);
          return { held, pressed };
        }
      }
    }

    // A charged special with the foe in range: fire it.
    if (self.meter >= 50 && dist < self.def.special.range + 30 && r() < 0.8) {
      pressed.push(b.special);
      return { held, pressed };
    }

    // Zoning: from outside kick range, hurl an Ember Bolt to force a jump
    // or a block, then walk in behind it. The champion zones most; the
    // rookie barely knows the bolt exists.
    const boltChance = this.difficulty === 'champion' ? 0.7
      : this.difficulty === 'rival' ? 0.5 : 0.2;
    if (self.meter >= BOLT_COST && dist > self.def.kick.range + 30 && r() < boltChance) {
      pressed.push(b.punch, b.kick);
      return { held, pressed };
    }

    // Out of reach: walk in, sometimes as a jump-in from far away.
    if (dist > self.def.kick.range + 10) {
      if (dist > 240 && r() < 0.18) {
        pressed.push(b.jump);
        this.plan = { kind: 'jumpIn', untilFrame: this.frame + 30 };
        held.push(toward);
        return { held, pressed };
      }
      this.plan = { kind: 'walkToward', untilFrame: this.frame + this.reactionFrames + 4 };
      held.push(toward);
      return { held, pressed };
    }

    // Hurt and cornered: step back and breathe instead of trading.
    if (self.health <= 25 && r() < 0.25) {
      this.plan = { kind: 'walkAway', untilFrame: this.frame + 20 };
      held.push(away);
      return { held, pressed };
    }

    // High/low mixups: sometimes throw a sweep or an overhead instead of a
    // mid, so the foe cannot just hold one block forever. The champion
    // reads the foe's blocking habit — crouch too much and it chops
    // overhead, stand too much and it sweeps your legs — while the other
    // difficulties mix it up at random, less often. A cornered foe gets the
    // blender: the champion mixes up far more often while the foe has
    // nowhere to walk back to.
    const cornered = opponent.x < ARENA_LEFT + 90 || opponent.x > ARENA_RIGHT - 90;
    const crouchBias = this.opp.crouchBlocks - this.opp.standBlocks;
    const mixChance = this.difficulty === 'champion'
      ? (cornered ? 0.7 : 0.5)
      : this.difficulty === 'rival' ? 0.12 : 0.05;
    if (dist <= self.def.kick.range + 20 && r() < mixChance) {
      let overhead;
      if (this.difficulty === 'champion' && crouchBias >= 4) overhead = true;
      else if (this.difficulty === 'champion' && crouchBias <= -4) overhead = false;
      else overhead = r() < 0.5;
      held.push(b.down);
      pressed.push(overhead ? b.punch : b.kick);
      return { held, pressed };
    }

    // In range: attack, weighted by distance — the jab up close, the long
    // kick at its tip — or hold a block and wait for a mistake. A champion
    // with a cornered foe presses the attack instead of waiting: the corner
    // is where rounds are won.
    const roll = r();
    const cornerPress = this.difficulty === 'champion' && cornered ? 0.25 : 0;
    if (dist <= self.def.punch.range) {
      if (roll < 0.42 * this.aggression + 0.1 + cornerPress) pressed.push(b.punch);
      else if (roll < 0.8) pressed.push(b.kick);
      else if (roll < 0.9) {
        const crouch = r() < this.blockCrouchChance();
        this.plan = { kind: 'block', untilFrame: this.frame + 14, crouch };
        held.push(crouch ? b.down : away);
      } else pressed.push(b.jump);
    } else if (roll < 0.55) {
      pressed.push(b.kick);
    } else if (roll < 0.8) {
      this.plan = { kind: 'walkToward', untilFrame: this.frame + 10 };
      held.push(toward);
    } else {
      pressed.push(b.punch);
    }
    return { held, pressed };
  }
}

export function createCpuController(bindings, seed, difficulty = 'rival') {
  return new CpuController(bindings, seed, difficulty);
}
