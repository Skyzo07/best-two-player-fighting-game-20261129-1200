// Ember Clash — the game loop and wiring.
// Fixed 60 Hz logic steps, a hitstop freeze on landed hits, a half-speed
// slow-motion beat on a knockout, screen shake from the effects system, and
// the menu keys. The loop never trusts the frame rate: it accumulates real
// time and runs whole logic steps, so the fight plays the same on any display.
// A match is either two humans on one keyboard, or one human against the CPU
// (rival, rookie or the adaptive champion): the CPU decides Player 2's keys
// once per logic step through CpuInput, the same isDown/wasPressed shape the
// keyboard uses.
//
// `window.__emberClash` exposes the live match, fighters, input, effects and
// a stats counter (parries, counters, blocks) for playtesting and
// screenshots: a probe can read the round, the health and the combo straight
// from the running game instead of guessing pixels.

import { CANVAS_WIDTH, CANVAS_HEIGHT, GROUND_Y, ARENA_LEFT, ARENA_RIGHT, FIGHTER_DEFS, KO_SLOWMO_FRAMES } from './config.js';
import { PLAYER_BINDINGS, InputManager } from './input.js';
import { Fighter } from './fighter.js';
import { Effects } from './effects.js';
import { SoundBank } from './audio.js';
import { Match } from './match.js';
import { CpuController, CpuInput } from './ai.js';
import { ProjectileManager } from './projectile.js';
import { drawStage, drawFighter, drawHud, drawTitle, drawBannerText, drawPause, drawMatchEnd, drawProjectiles } from './render.js';

const STEP_MS = 1000 / 60;
const HITSTOP_FRAMES = { punch: 4, kick: 6, special: 9, sweep: 7, overhead: 7 };

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new InputManager();
const sounds = new SoundBank();
const effects = new Effects();
const projectiles = new ProjectileManager();
const fighters = [
  new Fighter(FIGHTER_DEFS[0], 300, 1, 0),
  new Fighter(FIGHTER_DEFS[1], 660, -1, 1),
];
const match = new Match(fighters);
// How the match is played: null for two humans, 'rival' or 'rookie' when
// Player 2 is the CPU. The controller is rebuilt from a fixed seed at every
// match start, so a CPU match replays the same way for the same human input.
let cpuMode = null;
let cpuController = null;
const cpuInput = new CpuInput();
// Counts of the reads the match has seen, for the probe and the HUD.
const stats = { parries: 0, counters: 0, blocks: 0, pushblocks: 0 };
// How loud the rooftop crowd is, 0.12 idle to 1.0 roaring: a knockout sets it
// to full, a big combo or a special lifts it, and it falls back slowly.
let crowdExcitement = 0.12;
window.__emberClash = {
  match, fighters, input, effects, stats, projectiles,
  get cpuMode() { return cpuMode; },
};

let paused = false;
let hitstop = 0;
let slowmo = 0;
let lastTime = 0;
let accumulator = 0;

input.onFirstGesture = () => sounds.unlock();

function startMatch(difficulty = null) {
  sounds.unlock();
  sounds.select();
  cpuMode = difficulty;
  match.mode = difficulty === null ? 'versus' : `cpu-${difficulty}`;
  cpuController = difficulty === null
    ? null
    : new CpuController(PLAYER_BINDINGS[1], 20261129, difficulty);
  stats.parries = 0;
  stats.counters = 0;
  stats.blocks = 0;
  stats.pushblocks = 0;
  crowdExcitement = 0.12;
  projectiles.reset();
  match.startMatch();
  sounds.startMusic();
}

function togglePause() {
  if (match.state === 'fight' || match.state === 'intro') {
    paused = !paused;
    sounds.select();
  }
}

function toggleMute() {
  sounds.setMuted(!sounds.muted);
}

// Two fighters standing in each other cannot pass through: push them apart.
function separate(a, b) {
  const minGap = (a.width + b.width) / 2 - 6;
  const dx = b.x - a.x;
  if (Math.abs(dx) >= minGap) return;
  if (a.y < GROUND_Y - 40 && b.y < GROUND_Y - 40) return;
  const push = ((minGap - Math.abs(dx)) / 2) * (dx >= 0 ? 1 : -1);
  a.x -= push;
  b.x += push;
  const halfA = a.width / 2;
  const halfB = b.width / 2;
  a.x = Math.max(ARENA_LEFT + halfA, Math.min(ARENA_RIGHT - halfA, a.x));
  b.x = Math.max(ARENA_LEFT + halfB, Math.min(ARENA_RIGHT - halfB, b.x));
}

function consumeEvents(events) {
  for (const event of events) {
    if (event.type === 'hit') {
      if (event.kind === 'special') {
        sounds.specialHit();
        effects.addRing(event.x, event.y, fighters[0].def.colors.accent);
        crowdExcitement = Math.max(crowdExcitement, 0.6);
      } else if (event.kind === 'kick') sounds.kick();
      else sounds.punch();
      effects.addHitSpark(event.x, event.y, event.kind === 'special' ? '#ffb347' : '#ffe9a8');
      // The damage number: white for a single hit, the attacker's accent
      // colour and larger once a combo is rolling or a special lands — and
      // gold and largest for a counter, the read that earned it.
      const attacker = fighters[event.attacker];
      const comboHit = (event.combo || 0) >= 2;
      const big = event.kind === 'special' || comboHit || event.counter;
      const color = event.counter ? '#ffd94d' : big ? attacker.def.colors.accent : '#ffffff';
      effects.addDamageNumber(event.x, event.y - 24, event.damage, color, big);
      if (event.counter) {
        stats.counters++;
        effects.addCounterLabel(event.x, event.y - 52, attacker.def.colors.accent);
        crowdExcitement = Math.max(crowdExcitement, 0.7);
      }
      if (comboHit) crowdExcitement = Math.max(crowdExcitement, 0.75);
      hitstop = Math.max(hitstop, HITSTOP_FRAMES[event.kind] || 4);
    } else if (event.type === 'parry') {
      // A parry rings, flashes gold, and tells the whole rooftop: the
      // defender read the swing, the attacker is left wide open.
      stats.parries++;
      sounds.parry();
      effects.addRing(event.x, event.y, '#ffd94d');
      effects.addParryLabel(event.x, event.y - 52);
      crowdExcitement = 1;
      hitstop = Math.max(hitstop, 6);
    } else if (event.type === 'boltParry') {
      // A parried fireball bursts on the shield: the defender banks meter
      // for reading it, and the rooftop sees the gold ring, but the far-away
      // thrower is not stunned — only the bolt dies.
      stats.parries++;
      sounds.parry();
      effects.addRing(event.x, event.y, '#ffd94d');
      effects.addParryLabel(event.x, event.y - 52);
      crowdExcitement = Math.max(crowdExcitement, 0.8);
      hitstop = Math.max(hitstop, 4);
    } else if (event.type === 'guardbreak') {
      // The guard shattered: the defender reels, the crowd roars, and the
      // attacker has a free punish window. The biggest single hitstop
      // outside a knockout, so the break reads.
      sounds.guardBreak();
      effects.addGuardBreakLabel(event.x, event.y - 52);
      effects.addRing(event.x, event.y, '#ff5a3c');
      crowdExcitement = 1;
      hitstop = Math.max(hitstop, 8);
    } else if (event.type === 'pushblock') {
      // The Ember Shove: the defender spent meter to shove the attacker
      // away and clear guard strain. Teal burst, SHOVE! label, small
      // hitstop so the escape reads — and the crowd likes a great escape
      // almost as much as a parry.
      stats.pushblocks++;
      sounds.pushblock();
      const defender = fighters[event.defender];
      effects.addPushblockBurst(event.x, event.y, defender.facing);
      effects.addPushblockLabel(event.x, event.y - 52);
      crowdExcitement = Math.max(crowdExcitement, 0.8);
      hitstop = Math.max(hitstop, 4);
    } else if (event.type === 'boltCast') {
      // The fireball leaves the hand with a whoosh and a ring of embers.
      sounds.bolt();
      effects.addRing(event.x, event.y, '#ffb347');
    } else if (event.type === 'block') {
      stats.blocks++;
      sounds.block();
      effects.addBlockSpark(event.x, event.y);
      effects.addBlockLabel(event.x, event.y - 30);
      hitstop = Math.max(hitstop, 2);
    } else if (event.type === 'dust') {
      effects.addDust(event.x, event.y);
    } else if (event.type === 'swing') {
      sounds.swing();
    } else if (event.type === 'jump') {
      sounds.jump();
    } else if (event.type === 'deny') {
      sounds.deny();
    } else if (event.type === 'ko') {
      sounds.ko();
      effects.addKOBlast(event.x, event.y, '#ff5a3c');
      sounds.stopMusic();
      // The knockout lands in slow motion: half-speed logic for a beat,
      // then the round-end banner comes up at full speed. The hitstop on
      // top of it freezes the very first frame of the finish.
      slowmo = KO_SLOWMO_FRAMES;
      hitstop = Math.max(hitstop, 12);
      // The crowd goes wild for a knockout.
      crowdExcitement = 1;
    }
  }
}

function stepFrame() {
  if (paused) return;
  if (hitstop > 0) {
    hitstop--;
    return;
  }
  // Slow motion: run a logic step only every other frame while it lasts.
  if (slowmo > 0) {
    slowmo--;
    if (slowmo % 2 === 1) return;
  }
  const events = [];
  const previousState = match.state;
  match.update();
  if (previousState === 'intro' && match.state === 'fight') sounds.bell();
  // The match is won: confetti falls over the winner and the crowd roars.
  if (previousState !== 'matchEnd' && match.state === 'matchEnd') {
    effects.addConfetti(480, 90);
    crowdExcitement = 1;
  }

  if (match.state === 'fight') {
    // Player 2 is the CPU in a CPU match: it decides this step's keys.
    if (cpuController !== null) {
      // The CPU sees the live fireballs, so it can block or jump a bolt
      // flying at it instead of standing in it.
      cpuController.projectiles = projectiles;
      cpuInput.setStep(cpuController.decide(fighters[1], fighters[0], match));
    }
    fighters[0].update(PLAYER_BINDINGS[0], input, fighters[1], events);
    fighters[1].update(PLAYER_BINDINGS[1], cpuController !== null ? cpuInput : input, fighters[0], events);
    separate(fighters[0], fighters[1]);
    // A cast finished this step: hand the fireball to the manager, then
    // fly every live bolt and resolve its hits through the fighters.
    for (const fighter of fighters) {
      if (fighter.pendingBolt) {
        projectiles.fire(fighter);
        fighter.pendingBolt = false;
      }
    }
    projectiles.update(fighters, events);
    cpuInput.endStep();
  } else if (match.state !== 'title') {
    fighters[0].idleTick(fighters[1]);
    fighters[1].idleTick(fighters[0]);
  }
  consumeEvents(events);
  effects.update();
  // The crowd's roar falls back to a murmur between the loud moments.
  crowdExcitement += (0.12 - crowdExcitement) * 0.008;
}

function handleMenuKeys() {
  if (input.wasPressed('KeyM')) toggleMute();
  if (input.wasPressed('KeyP')) togglePause();
  if (match.state === 'title') {
    if (input.wasPressed('Enter') || input.wasPressed('Space')) startMatch(null);
    else if (input.wasPressed('Digit1')) startMatch('rival');
    else if (input.wasPressed('Digit2')) startMatch('rookie');
    else if (input.wasPressed('Digit3')) startMatch('champion');
  } else if (match.state === 'matchEnd' && (input.wasPressed('Enter') || input.wasPressed('Space') || input.wasPressed('KeyR'))) {
    // A rematch keeps the mode: a CPU match stays a CPU match.
    startMatch(cpuMode);
  } else if (match.state === 'roundEnd' && input.wasPressed('KeyR')) {
    startMatch(cpuMode);
  }
}

canvas.addEventListener('click', () => {
  sounds.unlock();
  if (match.state === 'title' || match.state === 'matchEnd') startMatch();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && match.state === 'fight' && !paused) paused = true;
});

function render(now) {
  ctx.save();
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  if (effects.shake > 0) {
    ctx.translate((Math.random() - 0.5) * effects.shake, (Math.random() - 0.5) * effects.shake);
  }
  drawStage(ctx, now, crowdExcitement);
  if (match.state !== 'title') {
    drawFighter(ctx, fighters[1]);
    drawFighter(ctx, fighters[0]);
    drawProjectiles(ctx, projectiles.list);
    effects.draw(ctx);
    drawHud(ctx, match, fighters);
    // The knockout flash whites the stage for a beat.
    if (effects.flash > 0) {
      ctx.fillStyle = `rgba(255, 244, 220, ${effects.flash.toFixed(3)})`;
      ctx.fillRect(-20, -20, CANVAS_WIDTH + 40, CANVAS_HEIGHT + 40);
    }
    // The round-end banner ("K.O.!", "TIME UP") stays off the match-end
    // screen, which has its own winner text.
    if (match.banner !== null && match.state !== 'matchEnd') drawBannerText(ctx, match.banner.main, match.banner.sub, match.stateTime);
    if (match.state === 'matchEnd') drawMatchEnd(ctx, match);
    if (paused) drawPause(ctx);
  } else {
    drawTitle(ctx, now, fighters);
  }
  ctx.restore();
}

function frame(now) {
  window.requestAnimationFrame(frame);
  if (lastTime === 0) lastTime = now;
  let elapsed = now - lastTime;
  lastTime = now;
  if (elapsed > 250) elapsed = 250;
  accumulator += elapsed;
  handleMenuKeys();
  while (accumulator >= STEP_MS) {
    accumulator -= STEP_MS;
    stepFrame();
  }
  render(now);
  input.endFrame();
}

window.requestAnimationFrame(frame);
