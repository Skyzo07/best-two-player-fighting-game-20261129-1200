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
  rival: { reactionFrames: 8, blockChance: 0.5, parryChance: 0.35, aggression: 0.65 },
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
  }

  // One decision for this logic step: { held: [codes], pressed: [codes] }.
  decide(self, opponent, match) {
    this.frame++;
    const b = this.bindings;
    const held = [];
    const pressed = [];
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
        if (this.plan.kind === 'block') held.push(away);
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

    // A swing is coming in: read it. A fresh block timed to the swing's
    // first frames is a parry if the hit lands inside the parry window;
    // a later block still stops the damage, at the price of chip.
    const oppAttacking = opponent.state === 'attack' && opponent.currentAttack !== null;
    if (oppAttacking) {
      const oppRange = opponent.currentAttack.range + self.width / 2 + 10;
      if (dist < oppRange + 40) {
        const roll = r();
        if (roll < this.parryChance && opponent.stateTime <= 3) {
          this.plan = { kind: 'block', untilFrame: this.frame + 26 };
          held.push(away);
          return { held, pressed };
        }
        if (roll < this.parryChance + this.blockChance) {
          this.plan = { kind: 'block', untilFrame: this.frame + 18 };
          held.push(away);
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

    // In range: attack, weighted by distance — the jab up close, the long
    // kick at its tip — or hold a block and wait for a mistake.
    const roll = r();
    if (dist <= self.def.punch.range) {
      if (roll < 0.42 * this.aggression + 0.1) pressed.push(b.punch);
      else if (roll < 0.8) pressed.push(b.kick);
      else if (roll < 0.9) {
        this.plan = { kind: 'block', untilFrame: this.frame + 14 };
        held.push(away);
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
