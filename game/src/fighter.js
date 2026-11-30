// Ember Clash — one fighter.
// Movement, jumping, blocking, attacks and damage live here. A fighter is a
// small state machine: idle, walk, jump, block, attack, hit, blockstun, ko.
// Attacks run in three phases (startup, active, recovery) taken from config.js,
// and the hit is applied once, during the active frames, against the opponent's
// hurtbox. The fighter never draws itself and never plays a sound; it reports
// what happened as events the main loop turns into sparks and sounds.
//
// Two additions over the first version:
// - Air attacks: jump, then punch or kick in the air. An air attack deals its
//   normal damage but builds no meter and lunges nowhere, so it is a jump-in
//   and a spacing tool, not a meter farm. Specials stay grounded.
// - Combos: consecutive clean hits inside the combo window stack a combo
//   counter on the attacker; a blocked hit breaks it. The counter is shown
//   under the attacker's health bar and drives the damage-number colour.
//   The window only ticks while the fighter is updating, so a combo never
//   decays away during a round intro or a round-end banner.
// - Parries: a hit that lands within PARRY_WINDOW_FRAMES of the defender
//   starting their block is a parry — no chip, the attacker reels for
//   PARRY_STUN_FRAMES, the defender banks meter. A timed block is a punish.
// - Counter hits: a clean hit on a foe mid-attack deals 1.5x damage, so
//   reading a swing and stuffing it pays more than trading with it. The
//   block clock is `stateTime`: it counts frames in the current state, so a
//   fresh block reads as a small stateTime and a held block as a large one.
// - High/low mixups: crouch + punch is an overhead (height 'high'), crouch
//   + kick is a sweep (height 'low'). A block stops a hit only when its
//   height matches the block: a low sweep beats a standing block, an
//   overhead beats a crouching block, a mid is stopped by either. A sweep
//   that lands clean knocks the foe down with a small pop-up and a long
//   stun, so the sweep is a real knockdown tool and a real whiff risk.

import {
  ARENA_LEFT, ARENA_RIGHT, GRAVITY, GROUND_Y, MAX_HEALTH, MAX_METER,
  SPECIAL_COST, CHIP_DAMAGE, COMBO_WINDOW_FRAMES, HIT_FLASH_FRAMES,
  PARRY_WINDOW_FRAMES, PARRY_STUN_FRAMES, PARRY_METER_GAIN,
  COUNTER_DAMAGE_MULTIPLIER,
} from './config.js';
import { Guard, GUARD_BREAK_STUN_FRAMES } from './guard.js';
import { surgeActive, surgeDamage, surgeMeterGain, specialCostFor } from './comeback.js';
import { BOLT_COST } from './projectile.js';
import {
  PUSHBLOCK_COST, PUSHBLOCK_GUARD_RELIEF, PUSHBLOCK_SHOVE,
  PUSHBLOCK_SELF_PUSH, pushblockReady,
} from './pushblock.js';

const BLOCKSTUN_FRAMES = 9;
const HITSTUN_FRAMES = { punch: 10, kick: 14, special: 20, sweep: 24, overhead: 16 };

export class Fighter {
  constructor(def, x, facing, index) {
    this.def = def;
    this.index = index;
    this.name = def.name;
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.health = MAX_HEALTH;
    this.meter = 0;
    this.displayHealth = MAX_HEALTH;
    this.state = 'idle';
    this.stateTime = 0;
    this.animTime = 0;
    this.onGround = true;
    this.blockCrouch = false;
    this.currentAttack = null;
    this.attackKind = null;
    this.attackHitDone = false;
    this.stunFrames = 0;
    this.wins = 0;
    // Consecutive clean hits inside the combo window; 0 means no combo live.
    this.combo = 0;
    this.comboTimer = 0;
    // Frames left of the white hit flash the renderer draws.
    this.flashFrames = 0;
    // True for the match winner: the renderer draws the victory pose.
    this.victory = false;
    // The guard gauge: blocked hits strain it, a full gauge shatters it.
    this.guard = new Guard();
    // Set by startBolt and consumed by the main loop, which fires the bolt
    // through the ProjectileManager once both fighters have moved.
    this.pendingBolt = false;
  }

  get width() {
    return this.def.width;
  }

  // The hurtbox height by pose: crouching low dodges nothing by itself, but a
  // jumping foe above 130 pixels cannot be clipped by a grounded attack.
  currentHeight() {
    if (this.state === 'ko') return 34;
    if (this.state === 'block' && this.blockCrouch) return 64;
    // A sweeping fighter is down low, leg out — a low profile like a crouch.
    if (this.state === 'attack' && this.attackKind === 'sweep') return 64;
    if (this.state === 'jump') return 92;
    return this.def.height;
  }

  reset(x, facing) {
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.health = MAX_HEALTH;
    this.meter = 0;
    this.displayHealth = MAX_HEALTH;
    this.state = 'idle';
    this.stateTime = 0;
    this.onGround = true;
    this.blockCrouch = false;
    this.currentAttack = null;
    this.attackKind = null;
    this.attackHitDone = false;
    this.combo = 0;
    this.comboTimer = 0;
    this.flashFrames = 0;
    this.victory = false;
    this.guard.reset();
    this.pendingBolt = false;
  }

  setState(next) {
    if (this.state !== next) {
      this.state = next;
      this.stateTime = 0;
    }
  }

  isBlocking() {
    return this.state === 'block' && this.onGround;
  }

  // One logic frame. `bindings` is this fighter's key map, `input` the shared
  // keyboard state, `opponent` the other fighter, `events` the frame's outbox.
  update(bindings, input, opponent, events) {
    this.stateTime++;
    this.animTime++;
    if (this.flashFrames > 0) this.flashFrames--;
    if (this.comboTimer > 0) {
      this.comboTimer--;
      if (this.comboTimer === 0) this.combo = 0;
    }
    // The guard gauge drains back whenever the fighter is not holding a
    // block, so stepping away from pressure resets it.
    this.guard.tick(this.state === 'block');

    if (this.state === 'ko') {
      this.applyPhysics(events);
      return;
    }

    if (this.state === 'hit' || this.state === 'blockstun') {
      // The Ember Shove: a defender pinned in blockstun can tap Punch to
      // spend 25 meter, shove the attacker away and clear a chunk of guard
      // strain instead of eating the rest of the pressure. A tap with too
      // little meter is denied, so the player learns the cost at a glance.
      if (this.state === 'blockstun' && input.wasPressed(bindings.punch)) {
        if (this.tryPushblock(opponent, events)) {
          this.applyPhysics(events);
          return;
        }
        events.push({ type: 'deny', x: this.x, y: this.y - 110 });
      }
      if (this.stateTime >= this.stunFrames) this.setState('idle');
      this.applyPhysics(events);
      return;
    }

    if (this.state === 'attack') {
      const attack = this.currentAttack;
      const firstActive = attack.startup + 1;
      const lastActive = attack.startup + attack.active;
      if (this.attackKind === 'bolt') {
        // The cast has no melee hit: the fireball leaves the hand on the
        // first active frame, and the main loop fires it through the
        // ProjectileManager.
        if (this.stateTime === firstActive && !this.attackHitDone) {
          this.attackHitDone = true;
          this.pendingBolt = true;
          events.push({ type: 'boltCast', x: this.x + this.facing * 30, y: this.y - 72 });
        }
      } else if (this.stateTime >= firstActive && this.stateTime <= lastActive && !this.attackHitDone) {
        this.tryHit(opponent, attack, events);
      }
      if (this.stateTime >= attack.startup + attack.active + attack.recovery) {
        this.currentAttack = null;
        this.setState('idle');
      }
      this.applyPhysics(events);
      return;
    }

    // Away from the foe is the direction opposite this fighter's facing.
    const awayCode = this.facing === 1 ? bindings.left : bindings.right;
    const holdingAway = input.isDown(awayCode);
    const holdingDown = input.isDown(bindings.down);

    if (this.onGround) {
      if (holdingDown) {
        this.setState('block');
        this.blockCrouch = true;
        this.vx = 0;
      } else if (holdingAway) {
        this.setState('block');
        this.blockCrouch = false;
        this.vx = 0;
      } else if (input.isDown(bindings.left) || input.isDown(bindings.right)) {
        const dir = input.isDown(bindings.left) ? -1 : 1;
        this.setState('walk');
        this.vx = dir * this.def.walkSpeed;
        if (this.animTime % 18 === 0) events.push({ type: 'dust', x: this.x, y: GROUND_Y });
      } else {
        this.setState('idle');
        this.vx = 0;
      }

      if (input.wasPressed(bindings.jump)) {
        this.vy = -this.def.jumpVelocity;
        this.onGround = false;
        this.setState('jump');
        events.push({ type: 'dust', x: this.x, y: GROUND_Y });
        events.push({ type: 'jump', x: this.x, y: this.y });
      } else if (input.wasPressed(bindings.punch) && input.wasPressed(bindings.kick)) {
        // Punch + kick together, on the ground: hurl an Ember Bolt. The
        // two-button press is checked before either button alone, so the
        // bolt never comes out as a jab by accident.
        this.startBolt(events);
      } else if (input.wasPressed(bindings.punch)) {
        // Crouch + punch is the overhead chop; standing it is the jab.
        this.startAttack(holdingDown ? 'overhead' : 'punch', events);
      } else if (input.wasPressed(bindings.kick)) {
        // Crouch + kick is the low sweep; standing it is the long kick.
        this.startAttack(holdingDown ? 'sweep' : 'kick', events);
      } else if (input.wasPressed(bindings.special)) {
        this.startAttack('special', events);
      }
    } else {
      // A little air control, never more than the walk speed.
      if (input.isDown(bindings.left)) this.vx = Math.max(this.vx - 0.2, -this.def.walkSpeed);
      if (input.isDown(bindings.right)) this.vx = Math.min(this.vx + 0.2, this.def.walkSpeed);
      this.setState('jump');
      // Air attacks: punch or kick while airborne. No special in the air, and
      // no lunge — the attacker's momentum is whatever the jump gave them.
      if (input.wasPressed(bindings.punch)) {
        this.startAttack('punch', events);
      } else if (input.wasPressed(bindings.kick)) {
        this.startAttack('kick', events);
      }
    }

    // A free fighter always turns to face the foe.
    if (this.state !== 'attack') this.facing = opponent.x >= this.x ? 1 : -1;

    this.applyPhysics(events);
  }

  // A frame with no input: used during round intros, round ends and the
  // match-end screen, so a knocked-out fighter still falls and settles.
  idleTick(opponent) {
    this.stateTime++;
    this.animTime++;
    if (this.flashFrames > 0) this.flashFrames--;
    if (this.state !== 'ko' && this.state !== 'hit' && this.state !== 'blockstun') {
      this.setState('idle');
      this.vx = 0;
    }
    if (this.state !== 'attack') this.facing = opponent.x >= this.x ? 1 : -1;
    this.applyPhysics([]);
  }

  startAttack(kind, events) {
    const attack = this.def[kind];
    if (kind === 'special') {
      // A surging fighter's special costs less (see comeback.js), so the
      // comeback has its finisher in reach sooner.
      if (this.meter < specialCostFor(this)) {
        events.push({ type: 'deny', x: this.x, y: this.y - 110 });
        return;
      }
      this.meter -= specialCostFor(this);
    }
    this.currentAttack = attack;
    this.attackKind = kind;
    this.attackHitDone = false;
    this.state = 'attack';
    this.stateTime = 0;
    // A grounded attack lunges forward; an air attack keeps the jump's momentum.
    this.vx = this.onGround ? this.facing * (attack.lunge || 0) : this.vx * 0.5;
    events.push({ type: 'swing', kind, x: this.x, y: this.y });
  }

  // Punch + kick together: the Ember Bolt cast. It spends meter up front and
  // runs as an attack whose active frame hands the fireball to the main loop
  // through pendingBolt; the bolt itself lives in projectile.js.
  startBolt(events) {
    if (this.meter < BOLT_COST) {
      events.push({ type: 'deny', x: this.x, y: this.y - 110 });
      return;
    }
    this.meter -= BOLT_COST;
    this.currentAttack = this.def.bolt;
    this.attackKind = 'bolt';
    this.attackHitDone = false;
    this.state = 'attack';
    this.stateTime = 0;
    this.vx = 0;
    events.push({ type: 'swing', kind: 'bolt', x: this.x, y: this.y });
  }

  tryHit(opponent, attack, events) {
    if (opponent.state === 'ko') return;
    // Too high above to be reached by a grounded attack.
    if (opponent.y < this.y - 130) return;
    const reach = attack.range + opponent.width / 2;
    const forward = (opponent.x - this.x) * this.facing;
    if (forward < -10 || forward > reach) return;
    this.attackHitDone = true;
    // High/low blocking: a block stops a hit only when its height matches.
    // A low sweep beats a standing block, an overhead beats a crouching
    // block, and a mid attack is stopped by either — so blocking is a read.
    const height = attack.height || 'mid';
    let blocked = false;
    if (opponent.isBlocking()) {
      if (height === 'low') blocked = opponent.blockCrouch;
      else if (height === 'high') blocked = !opponent.blockCrouch;
      else blocked = true;
    }
    if (blocked && opponent.stateTime <= PARRY_WINDOW_FRAMES) {
      // A parry: the defender's block started only just before the hit
      // landed. No chip damage, the attacker is left wide open, and the
      // defender banks meter for reading the swing.
      opponent.meter = Math.min(MAX_METER, opponent.meter + PARRY_METER_GAIN);
      this.applyParryStun();
      this.combo = 0;
      this.comboTimer = 0;
      events.push({
        type: 'parry',
        kind: this.attackKind,
        x: opponent.x - this.facing * 20,
        y: opponent.y - opponent.currentHeight() * 0.6,
        damage: 0,
        blocked: true,
        combo: 0,
        air: !this.onGround,
        attacker: this.index,
        defender: opponent.index,
      });
      return;
    }
    // A clean hit on a foe mid-attack is a counter: it deals 1.5x damage.
    // A surging fighter (under 30 HP) hits a quarter harder on top of that,
    // so a comeback counter can turn the whole round.
    const counter = !blocked && opponent.state === 'attack';
    const baseDamage = counter
      ? Math.max(1, Math.round(attack.damage * COUNTER_DAMAGE_MULTIPLIER))
      : attack.damage;
    const damage = blocked ? CHIP_DAMAGE : surgeDamage(baseDamage, this);
    opponent.takeHit(
      damage,
      attack.knockback, this.facing, blocked, this.attackKind, events,
    );
    if (blocked) {
      // A blocked hit breaks the attacker's combo.
      this.combo = 0;
      this.comboTimer = 0;
    } else {
      // A clean hit extends the combo inside the window, or starts one.
      this.combo = this.comboTimer > 0 ? this.combo + 1 : 1;
      this.comboTimer = COMBO_WINDOW_FRAMES;
      // Grounded hits charge the meter; air hits do not. A surging fighter
      // builds meter twice as fast, so the comeback snowballs.
      if (this.onGround) this.meter = Math.min(MAX_METER, this.meter + surgeMeterGain(attack.meterGain || 8, this));
    }
    events.push({
      type: blocked ? 'block' : 'hit',
      kind: this.attackKind,
      x: opponent.x - this.facing * 20,
      y: opponent.y - opponent.currentHeight() * 0.6,
      damage,
      blocked,
      combo: this.combo,
      air: !this.onGround,
      // A counter hit, so the main loop can label it and size the number.
      counter,
      // Who landed it, so the main loop can colour the damage number with
      // the attacker's accent and size it for combos and specials.
      attacker: this.index,
    });
  }

  // A parried attacker is left open: their attack is cut short and they reel
  // for the parry stun, long enough for a full punish.
  applyParryStun() {
    this.currentAttack = null;
    this.attackKind = null;
    this.state = 'hit';
    this.stunFrames = PARRY_STUN_FRAMES;
    this.stateTime = 0;
    this.flashFrames = HIT_FLASH_FRAMES;
  }

  // The Ember Shove (pushblock): spend meter to shove the attacker out of
  // range and clear guard strain, ending blockstun at once. The attacker's
  // swing is not cancelled — it just lands on air — so the shove buys
  // space, not a punish. The guard comes back up held, not freshly timed:
  // stateTime is set past the parry window, so a shove can never be chained
  // straight into a parry. Returns false when the fighter cannot afford it.
  tryPushblock(opponent, events) {
    if (!pushblockReady(this)) return false;
    this.meter -= PUSHBLOCK_COST;
    this.guard.relieve(PUSHBLOCK_GUARD_RELIEF);
    // The attacker is in front of the defender, so the defender's facing
    // is the shove's direction; the defender hops back a step as well.
    opponent.vx = this.facing * PUSHBLOCK_SHOVE;
    this.vx = -this.facing * PUSHBLOCK_SELF_PUSH;
    this.setState('block');
    this.stateTime = PARRY_WINDOW_FRAMES;
    events.push({
      type: 'pushblock',
      x: this.x + this.facing * 26,
      y: this.y - 70,
      attacker: opponent.index,
      defender: this.index,
    });
    return true;
  }

  takeHit(damage, knockback, direction, blocked, kind, events) {
    if (this.state === 'ko') return;
    if (blocked) {
      // Chip damage can never finish a fighter.
      this.health = Math.max(1, this.health - damage);
      this.meter = Math.min(MAX_METER, this.meter + 3);
      this.vx = direction * 1.5;
      this.stateTime = 0;
      this.flashFrames = 3;
      // The blocked hit strains the guard: a full gauge shatters it, and
      // the defender reels for a long punish window instead of blockstun.
      if (this.guard.absorb(kind)) {
        this.state = 'hit';
        this.stunFrames = GUARD_BREAK_STUN_FRAMES;
        events.push({ type: 'guardbreak', x: this.x, y: this.y - 70 });
      } else {
        this.state = 'blockstun';
        this.stunFrames = BLOCKSTUN_FRAMES;
      }
    } else {
      this.health = Math.max(0, this.health - damage);
      this.meter = Math.min(MAX_METER, this.meter + surgeMeterGain(5, this));
      this.vx = direction * knockback;
      // A sweep that lands clean knocks the foe down: a small pop-up and a
      // long stun, so the sweep is a knockdown tool, not just another kick.
      if (kind === 'sweep') {
        this.vy = -4.5;
        this.onGround = false;
      } else if (!this.onGround) {
        this.vy = Math.min(this.vy, -3);
      }
      this.currentAttack = null;
      this.state = 'hit';
      this.stunFrames = HITSTUN_FRAMES[kind] || 10;
      this.stateTime = 0;
      this.flashFrames = HIT_FLASH_FRAMES;
    }
    if (this.health <= 0) {
      this.state = 'ko';
      this.stateTime = 0;
      this.vy = -6;
      this.vx = direction * 4;
      this.onGround = false;
      events.push({ type: 'ko', x: this.x, y: this.y - 60 });
    }
  }

  applyPhysics(events) {
    this.vy += GRAVITY;
    this.x += this.vx;
    this.y += this.vy;
    // Friction on the ground, except while walking or lunging through an attack.
    if (this.onGround && this.state !== 'walk' && this.state !== 'attack') this.vx *= 0.8;
    const half = this.width / 2;
    if (this.x < ARENA_LEFT + half) this.x = ARENA_LEFT + half;
    if (this.x > ARENA_RIGHT - half) this.x = ARENA_RIGHT - half;
    if (this.y >= GROUND_Y) {
      if (!this.onGround && this.vy > 6) events.push({ type: 'dust', x: this.x, y: GROUND_Y });
      this.y = GROUND_Y;
      this.vy = 0;
      if (!this.onGround) {
        this.onGround = true;
        if (this.state === 'jump') this.setState('idle');
      }
    } else {
      this.onGround = false;
    }
  }
}
