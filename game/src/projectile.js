// Ember Clash v5 — the Ember Bolt, a fireball for zoning.
// Press punch and kick together on the ground with 30 meter to hurl a bolt
// of ember across the rooftop. It is the spacing tool the game was missing:
// throw it from range to force a jump or a block, then walk in behind it.
// A bolt is blocked like any hit (chip, guard strain), parried like any hit
// (it bursts and feeds the defender meter), and a clean bolt still counts
// toward the thrower's combo. It costs meter, so it is a commitment, not
// spam — and the CPU answers a bolt by blocking or jumping it, never by
// standing in it.

import {
  ARENA_LEFT, ARENA_RIGHT, COMBO_WINDOW_FRAMES, MAX_METER,
  PARRY_WINDOW_FRAMES,
} from './config.js';
import { surgeDamage, surgeMeterGain } from './comeback.js';

export const BOLT_COST = 25;
export const BOLT_DAMAGE = 6;
export const BOLT_SPEED = 7;
export const BOLT_LIFE_FRAMES = 110;
export const BOLT_METER_GAIN = 8;
export const BOLT_PARRY_METER_GAIN = 15;

export class ProjectileManager {
  constructor() {
    this.list = [];
  }

  reset() {
    this.list = [];
  }

  get count() {
    return this.list.length;
  }

  fire(fighter) {
    this.list.push({
      x: fighter.x + fighter.facing * 34,
      y: fighter.y - 72,
      vx: fighter.facing * BOLT_SPEED,
      owner: fighter.index,
      color: fighter.def.colors.accent,
      life: BOLT_LIFE_FRAMES,
    });
  }

  // One logic frame for every live bolt. A bolt flies straight until it
  // leaves the rooftop or its life runs out; on contact it resolves exactly
  // like a melee hit, through the defender's own takeHit, so chip, guard
  // strain, guard breaks and knockouts all behave the same as a punch.
  update(fighters, events) {
    const survivors = [];
    for (const bolt of this.list) {
      bolt.x += bolt.vx;
      bolt.life--;
      if (bolt.life <= 0 || bolt.x < ARENA_LEFT - 20 || bolt.x > ARENA_RIGHT + 20) continue;
      const owner = fighters[bolt.owner];
      const target = fighters[1 - bolt.owner];
      const inHeight = bolt.y > target.y - target.currentHeight() && bolt.y < target.y + 4;
      const inReach = Math.abs(bolt.x - target.x) < 34;
      if (target.state !== 'ko' && inHeight && inReach) {
        const dir = Math.sign(bolt.vx);
        const facingBolt = (owner.x - target.x) * target.facing > 0;
        if (target.isBlocking() && facingBolt) {
          if (target.stateTime <= PARRY_WINDOW_FRAMES) {
            // A parried bolt bursts on the shield: no chip, no stun on the
            // thrower — the thrower is far away — but the defender banks
            // meter for reading the fireball.
            target.meter = Math.min(MAX_METER, target.meter + BOLT_PARRY_METER_GAIN);
            events.push({
              type: 'boltParry', kind: 'bolt', x: bolt.x, y: bolt.y,
              damage: 0, blocked: true, combo: 0, air: false,
              attacker: bolt.owner, defender: target.index,
            });
          } else {
            target.takeHit(1, 1, dir, true, 'bolt', events);
            owner.combo = 0;
            owner.comboTimer = 0;
            events.push({
              type: 'block', kind: 'bolt', x: bolt.x, y: bolt.y,
              damage: 1, blocked: true, combo: 0, air: false,
              counter: false, attacker: bolt.owner,
            });
          }
        } else {
          const damage = surgeDamage(BOLT_DAMAGE, owner);
          target.takeHit(damage, 3, dir, false, 'bolt', events);
          owner.combo = owner.comboTimer > 0 ? owner.combo + 1 : 1;
          owner.comboTimer = COMBO_WINDOW_FRAMES;
          owner.meter = Math.min(MAX_METER, owner.meter + surgeMeterGain(BOLT_METER_GAIN, owner));
          events.push({
            type: 'hit', kind: 'bolt', x: bolt.x, y: bolt.y,
            damage, blocked: false, combo: owner.combo, air: false,
            counter: false, attacker: bolt.owner,
          });
        }
        continue;
      }
      survivors.push(bolt);
    }
    this.list = survivors;
  }
}
