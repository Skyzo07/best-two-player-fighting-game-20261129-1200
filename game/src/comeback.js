// Ember Clash v5 — Ember Surge, the comeback mechanic.
// A fighter down to their last 30 health catches fire: their hits deal a
// quarter more damage, their meter builds twice as fast, and their special
// costs less. A round is never over while the loser can still swing — the
// surge turns a beating into a comeback story, and the leader has to finish
// the job instead of coasting. The renderer draws the burning fighter with
// a pulsing ember aura, and the HUD tags them SURGE, so the comeback reads
// at a glance.

import { SPECIAL_COST } from './config.js';

export const SURGE_HP_THRESHOLD = 30;
export const SURGE_DAMAGE_MULTIPLIER = 1.25;
export const SURGE_METER_MULTIPLIER = 2;
export const SURGE_SPECIAL_COST = 40;

export function surgeActive(fighter) {
  return fighter.health > 0 && fighter.health <= SURGE_HP_THRESHOLD;
}

export function surgeDamage(damage, fighter) {
  if (!surgeActive(fighter)) return damage;
  return Math.max(1, Math.round(damage * SURGE_DAMAGE_MULTIPLIER));
}

export function surgeMeterGain(gain, fighter) {
  return surgeActive(fighter) ? gain * SURGE_METER_MULTIPLIER : gain;
}

// A surging fighter's special costs less: the comeback has a finisher in
// reach sooner, so a burning fighter is dangerous, not just loud.
export function specialCostFor(fighter) {
  return surgeActive(fighter) ? SURGE_SPECIAL_COST : SPECIAL_COST;
}
