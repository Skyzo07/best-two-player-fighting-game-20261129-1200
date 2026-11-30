// Ember Clash v5 — the guard gauge.
// Every blocked hit strains the defender's guard: the gauge fills, and when
// it fills the guard shatters. A guard break leaves the defender reeling for
// a long punish window, so holding block forever is a losing plan — the
// attacker who keeps the pressure on is rewarded, and the defender must
// parry, move or strike back before the gauge pops. The gauge drains back
// whenever the fighter is not blocking, so a breather resets the pressure.

import { GUARD_MAX } from './config.js';

export const GUARD_BREAK_STUN_FRAMES = 45;
export const GUARD_REGEN_PER_FRAME = 0.25;

// How much guard a blocked hit of each kind costs. Heavy swings strain the
// guard most: five blocked kicks shatter a fresh guard, so sustained
// pressure — not one lucky swing — is what breaks a turtle.
const GUARD_DAMAGE = { punch: 10, kick: 20, special: 30, sweep: 22, overhead: 16, bolt: 14 };

export class Guard {
  constructor() {
    this.value = 0;
  }

  reset() {
    this.value = 0;
  }

  // Clear some of the strain, as an Ember Shove does: the guard breathes
  // again, but only by the relief given — the rest of the pressure stays.
  relieve(amount) {
    this.value = Math.max(0, this.value - amount);
  }

  // Absorb one blocked hit of `kind`. Returns true when the guard shatters.
  absorb(kind) {
    this.value += GUARD_DAMAGE[kind] || 8;
    if (this.value >= GUARD_MAX) {
      this.value = 0;
      return true;
    }
    return false;
  }

  // One logic frame: the gauge drains back while the fighter is not holding
  // a block, so disengaging resets the pressure — and a shove (see
  // pushblock.js) clears a chunk of it at once, which is what lets a
  // defender who spent meter survive a second press instead of breaking.
  tick(isBlocking) {
    if (!isBlocking && this.value > 0) {
      this.value = Math.max(0, this.value - GUARD_REGEN_PER_FRAME);
    }
  }
}

// What the HUD paints the gauge with: calm teal while it is low, amber
// once it is strained, red when one more heavy swing will shatter it.
export function guardBarColor(value) {
  if (value >= 80) return '#ff5a3c';
  if (value >= 50) return '#ffb347';
  return '#7ef0d4';
}
