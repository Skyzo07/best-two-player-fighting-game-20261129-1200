// Ember Clash — everything drawn.
// The stage (a neon rooftop at dusk, with a crowd of onlookers along the back
// edge who sway and cheer when the fight gets loud), the two fighters (drawn
// from code, no image files), the HUD (health, meter, timer, round pips,
// combo, match mode) and the screens (title, banners, pause, match end).
// space facing right, from its feet; the caller mirrors it with scale() when
// the fighter faces left. Fighters are drawn at 1.2x their logic size so they
// read at a glance on a screenshot: the reach the player feels is unchanged,
// the sprite simply fills more of the frame.
//
// Hit feedback is drawn here, not in the fighter: a white flash over a
// fighter in its first frames after a clean hit, a shield arc while blocking,
// and a pulsing aura during a special's startup, so a special is telegraphed
// before it lands. The match winner strikes a victory pose on the match-end
// screen, drawn again large over the dimmed stage.

// A fixed skyline so the stage looks the same on every machine.
import { surgeActive } from './comeback.js';
import { GUARD_MAX } from './config.js';
import { guardBarColor } from './guard.js';

function skylineBuildings(seed, count, minW, maxW, minH, maxH) {
  const out = [];
  let s = seed;
  const next = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  let x = -20;
  for (let i = 0; i < count; i++) {
    const w = minW + next() * (maxW - minW);
    const h = minH + next() * (maxH - minH);
    out.push({ x, w, h, lit: next() });
    x += w + 6 + next() * 14;
  }
  return out;
}

const FAR_BUILDINGS = skylineBuildings(1234, 14, 50, 110, 90, 210);
const NEAR_BUILDINGS = skylineBuildings(987, 10, 70, 130, 50, 140);

// The rooftop crowd: sixteen onlookers along the back edge, seeded so the
// same crowd stands there on every machine. They sway gently while the fight
// is quiet and jump with their arms up when the excitement rises — a big
// combo, a special, a knockout. Dark silhouettes with a coloured trim, so
// they read as the crowd behind the fight, never as a third fighter.
const CROWD = (() => {
  const out = [];
  let s = 20261129;
  const next = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  const trims = ['#ff7a4d', '#4dd8ff', '#ffb347', '#ff5a8a', '#7ef0d4', '#b9a8d8'];
  for (let i = 0; i < 16; i++) {
    out.push({
      x: 40 + i * 58 + next() * 16,
      h: 30 + next() * 16,
      trim: trims[Math.floor(next() * trims.length)],
      phase: next() * Math.PI * 2,
      speed: 1.6 + next() * 1.4,
    });
  }
  return out;
})();

function drawCrowd(ctx, t, excitement) {
  for (const person of CROWD) {
    // A cheer is a little hop: the higher the excitement, the higher the hop.
    const hop = -Math.abs(Math.sin(t * person.speed + person.phase)) * 12 * excitement;
    const y = 452 + hop;
    const cheering = excitement > 0.45;
    ctx.fillStyle = '#241a38';
    // Body.
    roundedRect(ctx, person.x - 9, y - person.h, 18, person.h, 6, '#241a38');
    // Head.
    ctx.fillStyle = '#3a2b52';
    ctx.beginPath();
    ctx.arc(person.x, y - person.h - 7, 7, 0, Math.PI * 2);
    ctx.fill();
    // A coloured trim across the chest, so each onlooker reads apart.
    ctx.strokeStyle = person.trim;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(person.x - 9, y - person.h + 10);
    ctx.lineTo(person.x + 9, y - person.h + 10);
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (cheering) {
      // Arms thrown up.
      ctx.strokeStyle = '#241a38';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(person.x - 8, y - person.h + 8);
      ctx.lineTo(person.x - 15, y - person.h - 12);
      ctx.moveTo(person.x + 8, y - person.h + 8);
      ctx.lineTo(person.x + 15, y - person.h - 12);
      ctx.stroke();
    }
  }
}

function limb(ctx, x1, y1, x2, y2, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function roundedRect(ctx, x, y, w, h, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
}

export function drawStage(ctx, timeMs, excitement = 0.12) {
  const t = timeMs / 1000;
  // Dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, 452);
  sky.addColorStop(0, '#160b33');
  sky.addColorStop(0.55, '#3d1a4d');
  sky.addColorStop(1, '#7a2d4d');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 960, 452);
  // Low moon with a soft glow.
  const glow = ctx.createRadialGradient(760, 110, 10, 760, 110, 90);
  glow.addColorStop(0, 'rgba(255, 217, 160, 0.85)');
  glow.addColorStop(1, 'rgba(255, 217, 160, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(660, 10, 200, 200);
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath();
  ctx.arc(760, 110, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8b878';
  ctx.beginPath();
  ctx.arc(748, 100, 7, 0, Math.PI * 2);
  ctx.arc(770, 122, 5, 0, Math.PI * 2);
  ctx.fill();
  // Drifting clouds.
  ctx.fillStyle = 'rgba(40, 22, 66, 0.8)';
  for (let i = 0; i < 3; i++) {
    const cx = ((i * 340 + t * 6) % 1100) - 70;
    const cy = 60 + i * 46;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 70, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 40, cy + 6, 50, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Far skyline, then near skyline, each with a few lit windows.
  for (const layer of [
    { list: FAR_BUILDINGS, color: '#241640' },
    { list: NEAR_BUILDINGS, color: '#1a0f30' },
  ]) {
    ctx.fillStyle = layer.color;
    for (const b of layer.list) {
      ctx.fillRect(b.x, 452 - b.h, b.w, b.h);
      ctx.fillStyle = 'rgba(255, 214, 130, 0.5)';
      const cols = Math.floor(b.w / 18);
      const rows = Math.floor(b.h / 24);
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          if (((c * 7 + r * 13 + Math.floor(b.lit * 100)) % 11) < 2) {
            ctx.fillRect(b.x + 6 + c * 18, 452 - b.h + 8 + r * 24, 7, 10);
          }
        }
      }
      ctx.fillStyle = layer.color;
    }
  }
  // Neon sign on the tallest near building.
  const blink = Math.sin(t * 2.2) > -0.6;
  ctx.save();
  ctx.translate(120, 300);
  ctx.fillStyle = '#120a24';
  roundedRect(ctx, -70, -26, 140, 52, 6, '#120a24');
  ctx.font = 'bold 26px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = blink ? '#ff5a8a' : '#552244';
  ctx.shadowBlur = blink ? 18 : 4;
  ctx.fillStyle = blink ? '#ff7aa8' : '#8a4a66';
  ctx.fillText('EMBER', 0, 0);
  ctx.restore();
  // Two searchlights sweeping the sky from the rooftop's far corners.
  for (let i = 0; i < 2; i++) {
    const baseX = i === 0 ? 150 : 810;
    const sway = Math.sin(t * 0.45 + i * 2.6) * 0.5;
    const tipX = baseX + Math.sin(sway - 0.5 + i * 1.0) * 260;
    ctx.globalAlpha = 0.09;
    ctx.fillStyle = '#fff2c8';
    ctx.beginPath();
    ctx.moveTo(baseX - 12, 452);
    ctx.lineTo(tipX, 90);
    ctx.lineTo(baseX + 12, 452);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255, 242, 200, 0.5)';
    ctx.beginPath();
    ctx.arc(baseX, 448, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // String lights across the top of the stage.
  ctx.strokeStyle = 'rgba(20, 12, 36, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 40);
  ctx.quadraticCurveTo(480, 110, 960, 40);
  ctx.stroke();
  const bulbColors = ['#ffb347', '#4dd8ff', '#ff5a8a', '#7ef0d4'];
  for (let i = 0; i < 15; i++) {
    const u = i / 14;
    const x = u * 960;
    const y = 40 + Math.sin(u * Math.PI) * 62;
    const twinkle = 0.6 + 0.4 * Math.sin(t * 3 + i * 1.7);
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = bulbColors[i % bulbColors.length];
    ctx.beginPath();
    ctx.arc(x, y + 8, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Rooftop floor.
  const floor = ctx.createLinearGradient(0, 452, 0, 540);
  floor.addColorStop(0, '#33244d');
  floor.addColorStop(1, '#1c1230');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 452, 960, 88);
  ctx.strokeStyle = 'rgba(255, 90, 138, 0.9)';
  ctx.lineWidth = 3;
  ctx.shadowColor = '#ff5a8a';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(0, 452);
  ctx.lineTo(960, 452);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(120 * i, 452);
    ctx.lineTo(120 * i - 40, 540);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, 496);
  ctx.lineTo(960, 496);
  ctx.stroke();
  // The crowd along the back edge, behind the fighters: they sway while the
  // fight is quiet and jump when it gets loud.
  drawCrowd(ctx, t, excitement);
  // Rooftop clutter: two humming AC units with slowly turning fans, and an
  // antenna at the right edge with a blinking red beacon.
  for (const unitX of [60, 850]) {
    roundedRect(ctx, unitX, 424, 56, 28, 4, '#241a33');
    ctx.strokeStyle = '#3a2b5c';
    ctx.lineWidth = 2;
    ctx.strokeRect(unitX, 424, 56, 28);
    ctx.save();
    ctx.translate(unitX + 28, 438);
    ctx.rotate(t * 1.2);
    ctx.strokeStyle = '#7a6a9e';
    ctx.lineWidth = 3;
    for (let b = 0; b < 3; b++) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(9, 0);
      ctx.stroke();
      ctx.rotate((Math.PI * 2) / 3);
    }
    ctx.restore();
  }
  ctx.strokeStyle = '#3a2b5c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(920, 452);
  ctx.lineTo(920, 356);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(920, 380);
  ctx.lineTo(946, 368);
  ctx.stroke();
  if (Math.sin(t * 2.5) > 0) {
    ctx.fillStyle = '#ff3b30';
    ctx.shadowColor = '#ff3b30';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(920, 352, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  // A soft vignette so the fighters, not the sky, hold the middle of the frame.
  const vignette = ctx.createRadialGradient(480, 270, 240, 480, 270, 620);
  vignette.addColorStop(0, 'rgba(10, 6, 20, 0)');
  vignette.addColorStop(1, 'rgba(10, 6, 20, 0.32)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, 960, 540);
}

// How far a limb is extended, 0 to 1, from the attack's phase.
function attackExtension(fighter) {
  if (fighter.state !== 'attack' || fighter.currentAttack === null) return 0;
  const atk = fighter.currentAttack;
  const s = fighter.stateTime;
  if (s <= atk.startup) return (s / Math.max(1, atk.startup)) * 0.35;
  if (s <= atk.startup + atk.active) return 1;
  const back = s - atk.startup - atk.active;
  return Math.max(0.15, 1 - (back / Math.max(1, atk.recovery)) * 0.85);
}

export function drawFighter(ctx, fighter) {
  const c = fighter.def.colors;
  const ext = attackExtension(fighter);
  // A sweep is a low crouch with the leg out; an overhead winds the arm up
  // high and chops down — both read at a glance, unlike a jab.
  const sweeping = fighter.state === 'attack' && fighter.attackKind === 'sweep';
  const overhead = fighter.state === 'attack' && fighter.attackKind === 'overhead';
  const crouch = (fighter.state === 'block' && fighter.blockCrouch) || sweeping;
  const hipY = crouch ? -40 : -54;
  const chestY = crouch ? -66 : -82;
  const headY = crouch ? -80 : -102;
  const swing = fighter.state === 'walk' ? Math.sin(fighter.animTime * 0.28) * 9 : 0;
  const bob = fighter.state === 'idle' ? Math.sin(fighter.animTime * 0.09) * 1.5 : 0;
  // The victory bounce: the winner hops lightly on the spot.
  const victoryBounce = fighter.victory ? -Math.abs(Math.sin(fighter.animTime * 0.12)) * 7 : 0;

  ctx.save();
  ctx.translate(fighter.x, fighter.y);
  // 1.2x draw scale: the sprite reads at screenshot size; the logic
  // hitboxes in config.js are untouched.
  ctx.scale(fighter.facing * 1.2, 1.2);
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 34, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ember Surge aura: a fighter down to their last 30 health burns with a
  // pulsing ember glow, so the comeback reads before the damage does.
  if (surgeActive(fighter) && fighter.state !== 'ko') {
    const pulse = 0.3 + 0.18 * Math.sin(fighter.animTime * 0.35);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.ellipse(2, -58, 36, 58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  if (fighter.state === 'ko') {
    // Lying flat, head to the right, limbs sprawled.
    limb(ctx, -34, -8, -52, -22, 9, c.pants);
    limb(ctx, -30, -8, -46, 6, 9, c.pants);
    roundedRect(ctx, -34, -22, 62, 20, 8, c.gi);
    ctx.fillStyle = c.skin;
    ctx.beginPath();
    ctx.arc(36, -12, 11, 0, Math.PI * 2);
    ctx.fill();
    limb(ctx, 20, -16, 44, -30, 7, c.skin);
    limb(ctx, 22, -8, 46, 2, 7, c.skin);
    ctx.restore();
    return;
  }

  const lean = fighter.state === 'hit' ? -8 : fighter.state === 'attack' ? 6 : 0;
  const bodyY = bob + victoryBounce;
  ctx.translate(lean, bodyY);

  // A special's startup is telegraphed: a pulsing aura gathers at the fist
  // before the strike comes out, so it can be read and punished.
  if (fighter.state === 'attack' && fighter.attackKind === 'special' && fighter.stateTime <= fighter.currentAttack.startup) {
    const progress = fighter.stateTime / Math.max(1, fighter.currentAttack.startup);
    const pulse = 0.25 + 0.25 * Math.sin(fighter.animTime * 0.6);
    ctx.globalAlpha = pulse + progress * 0.35;
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.arc(20, chestY - 10, 14 + progress * 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Back leg.
  const backFootX = fighter.state === 'jump' ? -12 : -14 - swing;
  limb(ctx, 0, hipY, backFootX, -2, 10, c.pants);
  // Front leg: low and long on a sweep, extended on a kick, tucked on a jump.
  if (sweeping) {
    const reach = fighter.currentAttack.range * 0.75 * ext;
    limb(ctx, 0, hipY, reach, -10, 10, c.pants);
    limb(ctx, reach, -10, reach + 14, -6, 8, c.boots);
  } else if (fighter.state === 'attack' && fighter.attackKind === 'kick') {
    const reach = fighter.currentAttack.range * 0.7 * ext;
    limb(ctx, 0, hipY, reach, -38, 10, c.pants);
    limb(ctx, reach, -38, reach + 12, -30, 8, c.boots);
  } else if (fighter.state === 'jump') {
    limb(ctx, 0, hipY, 14, -24, 10, c.pants);
    limb(ctx, 14, -24, 24, -10, 8, c.boots);
  } else {
    limb(ctx, 0, hipY, 16 + swing, -2, 10, c.pants);
    limb(ctx, 16 + swing, -2, 24 + swing, -2, 8, c.boots);
  }
  limb(ctx, backFootX, -2, backFootX - 6, -2, 8, c.boots);

  // Torso.
  const torsoW = fighter.def.id === 'bram' ? 38 : 28;
  roundedRect(ctx, -torsoW / 2, chestY - 14, torsoW, hipY - chestY + 22, 9, c.gi);
  // Belt and trim.
  ctx.fillStyle = c.trim;
  ctx.fillRect(-torsoW / 2, hipY - 2, torsoW, 5);
  if (fighter.def.id === 'bram') {
    ctx.fillStyle = c.trim;
    ctx.beginPath();
    ctx.arc(-torsoW / 2 + 2, chestY - 4, 9, 0, Math.PI * 2);
    ctx.arc(torsoW / 2 - 2, chestY - 4, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Back arm.
  if (fighter.victory) {
    // Victory pose: both arms thrown up.
    limb(ctx, -4, chestY - 6, -20, chestY - 34, 8, c.skin);
  } else {
    limb(ctx, -4, chestY - 6, -18, chestY + 12, 8, c.skin);
  }
  // Front arm: extended on a punch or a special, guard up on a block.
  // An overhead winds the arm high above the head, then chops down.
  if (fighter.victory) {
    limb(ctx, 4, chestY - 6, 22, chestY - 36, 9, c.skin);
    ctx.fillStyle = c.skin;
    ctx.beginPath();
    ctx.arc(22, chestY - 36, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (overhead && fighter.stateTime <= fighter.currentAttack.startup) {
    limb(ctx, 4, chestY - 6, 14, chestY - 50, 9, c.skin);
    ctx.fillStyle = c.skin;
    ctx.beginPath();
    ctx.arc(14, chestY - 50, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (overhead) {
    const reach = 16 + fighter.currentAttack.range * 0.55 * ext;
    limb(ctx, 4, chestY - 6, reach, chestY + 10, 9, c.skin);
    ctx.fillStyle = c.skin;
    ctx.beginPath();
    ctx.arc(reach, chestY + 10, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (fighter.state === 'attack' && (fighter.attackKind === 'punch' || fighter.attackKind === 'special' || fighter.attackKind === 'bolt')) {
    const reach = 16 + fighter.currentAttack.range * 0.55 * ext;
    limb(ctx, 4, chestY - 6, reach, chestY - 10, 9, c.skin);
    ctx.fillStyle = c.skin;
    ctx.beginPath();
    ctx.arc(reach + 6, chestY - 10, 7, 0, Math.PI * 2);
    ctx.fill();
    if (fighter.attackKind === 'special') {
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = fighter.def.id === 'kira' ? '#ff7a4d' : '#4dd8ff';
      ctx.beginPath();
      ctx.arc(reach + 6, chestY - 10, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  } else if (fighter.state === 'block') {
    limb(ctx, 4, chestY - 6, 20, chestY - 22, 9, c.skin);
    limb(ctx, -4, chestY - 6, 14, chestY - 26, 8, c.skin);
  } else if (fighter.state === 'hit') {
    limb(ctx, 4, chestY - 6, -14, chestY - 24, 8, c.skin);
  } else {
    limb(ctx, 4, chestY - 6, 18, chestY + 2, 9, c.skin);
    ctx.fillStyle = c.skin;
    ctx.beginPath();
    ctx.arc(18, chestY + 2, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Head.
  ctx.fillStyle = c.skin;
  ctx.beginPath();
  ctx.arc(4, headY, 12, 0, Math.PI * 2);
  ctx.fill();
  // Eyes look toward the foe.
  ctx.fillStyle = '#1c1230';
  ctx.beginPath();
  ctx.arc(10, headY - 1, 2, 0, Math.PI * 2);
  ctx.fill();
  if (fighter.def.id === 'kira') {
    // Headband with two trailing ribbons.
    ctx.fillStyle = c.hair;
    ctx.fillRect(-8, headY - 12, 24, 5);
    const wave = Math.sin(fighter.animTime * 0.2) * 4;
    limb(ctx, -8, headY - 10, -24, headY - 6 + wave, 4, c.hair);
    limb(ctx, -8, headY - 8, -22, headY + 2 + wave, 4, '#ffb347');
    // Ponytail.
    limb(ctx, -6, headY - 8, -20, headY - 22, 6, '#3a1c14');
  } else {
    // Mohawk.
    ctx.fillStyle = c.hair;
    ctx.beginPath();
    ctx.moveTo(-6, headY - 10);
    ctx.lineTo(-2, headY - 26);
    ctx.lineTo(2, headY - 12);
    ctx.lineTo(6, headY - 26);
    ctx.lineTo(10, headY - 12);
    ctx.lineTo(12, headY - 10);
    ctx.closePath();
    ctx.fill();
  }

  // The white hit flash: the body whites out for the first frames after a
  // clean hit, so the hit reads even at a glance.
  if (fighter.flashFrames > 0) {
    ctx.globalAlpha = (fighter.flashFrames / 6) * 0.6;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(2, -58, 30, 52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(4, headY, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // The block shield: a translucent arc in front of a blocking fighter, in
  // their accent colour, so a block reads as a block and not a crouch.
  if (fighter.state === 'block') {
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(16, -58, 52, -1.1, 1.1);
    ctx.stroke();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.moveTo(16, -58);
    ctx.arc(16, -58, 52, -1.1, 1.1);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function healthBar(ctx, x, y, w, mirror, fighter, accent) {
  // Ghost bar: the pale trail left behind by recent damage.
  fighter.displayHealth += (fighter.health - fighter.displayHealth) * 0.06;
  if (Math.abs(fighter.displayHealth - fighter.health) < 0.2) fighter.displayHealth = fighter.health;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  roundedRect(ctx, x - 3, y - 3, w + 6, 22, 8, 'rgba(0, 0, 0, 0.55)');
  const ghostW = (w * fighter.displayHealth) / 100;
  const hpW = (w * fighter.health) / 100;
  ctx.fillStyle = '#f4ead8';
  if (mirror) ctx.fillRect(x + w - ghostW, y, ghostW, 16);
  else ctx.fillRect(x, y, ghostW, 16);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  if (mirror) {
    grad.addColorStop(0, '#7ef0d4');
    grad.addColorStop(1, '#37b6ff');
  } else {
    grad.addColorStop(0, '#ffb347');
    grad.addColorStop(1, '#ff5a3c');
  }
  ctx.fillStyle = grad;
  if (mirror) ctx.fillRect(x + w - hpW, y, hpW, 16);
  else ctx.fillRect(x, y, hpW, 16);
  // Low health flashes the bar's edge.
  if (fighter.health <= 25 && fighter.health > 0 && Math.floor(Date.now() / 300) % 2 === 0) {
    ctx.strokeStyle = '#ff3b30';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 3, y - 3, w + 6, 22);
  }
  return hpW;
}

export function drawHud(ctx, match, fighters) {
  const [a, b] = fighters;
  ctx.textBaseline = 'alphabetic';
  // Names.
  ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ff7a4d';
  ctx.fillText(`${a.name} — ${a.def.title}`, 24, 30);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#4dd8ff';
  ctx.fillText(`${b.def.title} — ${b.name}`, 936, 30);
  // Health bars.
  healthBar(ctx, 24, 40, 400, false, a, '#ff7a4d');
  healthBar(ctx, 536, 40, 400, true, b, '#4dd8ff');
  // Guard gauges, thin bars under the health bars: they fill as blocked
  // hits strain the guard, and a full gauge shatters it — so the pressure
  // the attacker is building reads at a glance.
  drawGuardBar(ctx, 24, 66, 400, false, a);
  drawGuardBar(ctx, 536, 66, 400, true, b);
  // Timer.
  ctx.fillStyle = '#1a1430';
  ctx.beginPath();
  ctx.arc(480, 48, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffb347';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#f4ead8';
  ctx.font = 'bold 26px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(match.timerSeconds), 480, 57);
  // Which round this is, under the timer.
  ctx.font = 'bold 11px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = 'rgba(244, 234, 216, 0.75)';
  ctx.fillText(`ROUND ${match.round}`, 480, 92);
  // How the match is being played, under the round: 2 PLAYERS, or VS CPU.
  const modeLabel = match.mode === 'versus' ? '2 PLAYERS'
    : match.mode === 'cpu-champion' ? 'VS CPU — CHAMPION'
    : match.mode === 'cpu-rival' ? 'VS CPU — RIVAL' : 'VS CPU — ROOKIE';
  ctx.fillText(modeLabel, 480, 108);
  // Round pips.
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = a.wins > i ? '#ffb347' : 'rgba(244, 234, 216, 0.25)';
    ctx.beginPath();
    ctx.arc(36 + i * 22, 76, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = b.wins > i ? '#4dd8ff' : 'rgba(244, 234, 216, 0.25)';
    ctx.beginPath();
    ctx.arc(924 - i * 22, 76, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  // Meters.
  drawMeter(ctx, 24, 88, 200, false, a);
  drawMeter(ctx, 736, 88, 200, true, b);
  // Live combos, under each fighter's meter: a combo of two or more hits
  // shows its count in the attacker's accent colour.
  drawCombo(ctx, 24, a, false);
  drawCombo(ctx, 936, b, true);
  // Ember Surge tags: a fighter under 30 HP burns, and the tag says so.
  drawSurgeTag(ctx, 24, a, false);
  drawSurgeTag(ctx, 936, b, true);
  // Fight hint.
  ctx.font = '13px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = 'rgba(244, 234, 216, 0.65)';
  ctx.textAlign = 'center';
  ctx.fillText('P1: A/D move · W jump · S block · F jab · G kick · H special      P2: ←/→ move · ↑ jump · ↓ block · K punch · L kick · ; special', 480, 528);
}

function drawGuardBar(ctx, x, y, w, mirror, fighter) {
  const fillW = (w * fighter.guard.value) / GUARD_MAX;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, 8);
  ctx.fillStyle = guardBarColor(fighter.guard.value);
  if (mirror) ctx.fillRect(x + w - fillW, y, fillW, 4);
  else ctx.fillRect(x, y, fillW, 4);
  ctx.font = 'bold 9px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = 'rgba(244, 234, 216, 0.6)';
  ctx.textAlign = mirror ? 'right' : 'left';
  ctx.fillText('GUARD', mirror ? x + w : x, y + 16);
  ctx.textAlign = 'center';
}

function drawSurgeTag(ctx, x, fighter, mirror) {
  if (!surgeActive(fighter)) return;
  ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = fighter.def.colors.accent;
  ctx.textAlign = mirror ? 'right' : 'left';
  ctx.fillText('EMBER SURGE!', x, 142);
  ctx.textAlign = 'center';
}

function drawCombo(ctx, x, fighter, mirror) {
  if (fighter.combo < 2) return;
  ctx.font = 'bold 16px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = fighter.def.colors.accent;
  ctx.textAlign = mirror ? 'right' : 'left';
  ctx.fillText(`${fighter.combo} HITS — COMBO!`, x, 124);
  ctx.textAlign = 'center';
}

function drawMeter(ctx, x, y, w, mirror, fighter) {
  const ready = fighter.meter >= 50;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  roundedRect(ctx, x - 2, y - 2, w + 4, 10, 5, 'rgba(0, 0, 0, 0.55)');
  const fillW = (w * fighter.meter) / 100;
  ctx.fillStyle = ready ? (fighter.index === 0 ? '#ffb347' : '#4dd8ff') : '#8a7a9e';
  if (mirror) ctx.fillRect(x + w - fillW, y, fillW, 6);
  else ctx.fillRect(x, y, fillW, 6);
  if (ready) {
    // The label sits under the bar, centred on it, so it never overlaps the
    // fill the way a label beside the bar did.
    ctx.font = 'bold 11px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText('SPECIAL READY', x + w / 2, y + 20);
  }
}

// Live fireballs: a glowing ember orb with a fading trail, drawn above the
// fighters so a bolt crossing the rooftop reads at a glance.
export function drawProjectiles(ctx, list) {
  for (const bolt of list) {
    const dir = Math.sign(bolt.vx) || 1;
    for (let i = 1; i <= 4; i++) {
      ctx.globalAlpha = 0.35 - i * 0.07;
      ctx.fillStyle = bolt.color;
      ctx.beginPath();
      ctx.arc(bolt.x - dir * i * 9, bolt.y, 9 - i, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const glow = ctx.createRadialGradient(bolt.x, bolt.y, 2, bolt.x, bolt.y, 22);
    glow.addColorStop(0, '#fff2c8');
    glow.addColorStop(0.45, bolt.color);
    glow.addColorStop(1, 'rgba(255, 90, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(bolt.x, bolt.y, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(bolt.x, bolt.y, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawBannerText(ctx, main, sub, stateTime) {
  const pop = Math.min(1, stateTime / 12);
  const scale = 1.35 - 0.35 * pop;
  ctx.save();
  ctx.translate(480, 240);
  ctx.scale(scale, scale);
  ctx.globalAlpha = Math.min(1, pop * 1.4);
  ctx.textAlign = 'center';
  ctx.font = 'bold 64px "Trebuchet MS", Verdana, sans-serif';
  ctx.shadowColor = 'rgba(255, 122, 77, 0.9)';
  ctx.shadowBlur = 26;
  ctx.fillStyle = '#ffb347';
  ctx.fillText(main, 0, 0);
  ctx.shadowBlur = 0;
  if (sub) {
    ctx.font = '20px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#f4ead8';
    ctx.fillText(sub, 0, 36);
  }
  ctx.restore();
}

export function drawTitle(ctx, timeMs, fighters) {
  const t = timeMs / 1000;
  ctx.fillStyle = 'rgba(13, 10, 26, 0.72)';
  ctx.fillRect(0, 0, 960, 540);
  ctx.textAlign = 'center';
  ctx.font = 'bold 72px "Trebuchet MS", Verdana, sans-serif';
  ctx.shadowColor = 'rgba(255, 122, 77, 0.9)';
  ctx.shadowBlur = 30;
  ctx.fillStyle = '#ffb347';
  ctx.fillText('EMBER CLASH', 480, 120);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 24px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#f4ead8';
  ctx.fillText('— ROOFTOP RIVALS —', 480, 158);
  ctx.font = '16px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#d8cde8';
  ctx.fillText('Two fighters. One rooftop. Best of 3 rounds, 60 seconds a round.', 480, 188);
  // Embers rising over the title: the rooftop is already burning before the
  // first round starts.
  for (let i = 0; i < 22; i++) {
    const ex = (i * 53 + 40) % 960;
    const ey = 540 - ((t * 26 + i * 71) % 540);
    ctx.globalAlpha = 0.35 + 0.3 * Math.sin(t * 2 + i);
    ctx.fillStyle = i % 3 === 0 ? '#ffb347' : '#ff7a4d';
    ctx.beginPath();
    ctx.arc(ex, ey, 2 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Fighter cards.
  drawTitleCard(ctx, 250, 300, fighters[0], '#ff7a4d');
  drawTitleCard(ctx, 710, 300, fighters[1], '#4dd8ff');
  ctx.font = '15px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#f4ead8';
  ctx.fillText('P1 KIRA: A/D move · W jump · S block · F jab · G kick · H special', 480, 420);
  ctx.fillText('P2 BRAM: ←/→ move · ↑ jump · ↓ block · K punch · L kick · ; special', 480, 444);
  ctx.font = 'bold 14px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('NEW — PUNCH while pinned in blockstun: EMBER SHOVE (25 meter) shoves the attacker away and clears your GUARD · F+G hurls an EMBER BOLT (25 meter) · under 30 HP you burn with EMBER SURGE', 480, 398);
  // How to start: Enter for two players on one keyboard, 1 or 2 to fight the
  // CPU instead — rival reads your swings, rookie gives you room to learn,
  // champion studies how you block and punishes the habit.
  ctx.font = 'bold 17px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.globalAlpha = 0.65 + 0.35 * Math.sin(t * 3);
  ctx.fillText('ENTER — 2 PLAYERS  ·  1 — VS CPU (RIVAL)  ·  2 — VS CPU (ROOKIE)  ·  3 — VS CPU (CHAMPION)', 480, 486);
  ctx.globalAlpha = 1;
  ctx.font = '13px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = 'rgba(244, 234, 216, 0.6)';
  ctx.fillText('Block just as a hit lands to PARRY it — your foe is left wide open. Hit a foe mid-swing for a COUNTER. Pinned in blockstun? Tap PUNCH to SHOVE (25 meter).', 480, 512);
  ctx.fillText('Crouch + punch is an OVERHEAD (block it standing) · crouch + kick is a SWEEP (block it crouching).', 480, 530);
}

function drawTitleCard(ctx, x, y, fighter, accent) {
  ctx.fillStyle = 'rgba(26, 20, 48, 0.9)';
  roundedRect(ctx, x - 130, y - 78, 260, 156, 12, 'rgba(26, 20, 48, 0.9)');
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 130, y - 78, 260, 156);
  // The fighter stands on the card's left, facing the middle of the screen;
  // the text sits on the right, clear of the sprite. The card's own 0.85
  // scale sits inside drawFighter's 1.2, so the sprite ends up just over
  // life size and its head stays inside the card's top edge.
  ctx.save();
  ctx.translate(x - 82, y + 56);
  ctx.scale(0.85, 0.85);
  const ghost = { ...fighter, x: 0, y: 0, state: 'idle', facing: fighter.index === 0 ? 1 : -1, animTime: fighter.animTime, currentAttack: null, attackKind: null, blockCrouch: false, flashFrames: 0, victory: false };
  drawFighter(ctx, ghost);
  ctx.restore();
  const tx = x - 28;
  ctx.textAlign = 'left';
  ctx.font = 'bold 22px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = accent;
  ctx.fillText(`P${fighter.index + 1} · ${fighter.name}`, tx, y - 40);
  ctx.font = '14px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#b9a8d8';
  ctx.fillText(fighter.def.title, tx, y - 18);
  ctx.fillStyle = '#f4ead8';
  ctx.font = '13px "Trebuchet MS", Verdana, sans-serif';
  const atk = fighter.def;
  ctx.fillText(`${atk.punch.name} ${atk.punch.damage} · ${atk.kick.name} ${atk.kick.damage}`, tx, y + 10);
  ctx.fillText(`${atk.special.name} ${atk.special.damage} (special)`, tx, y + 30);
  ctx.textAlign = 'center';
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(13, 10, 26, 0.7)';
  ctx.fillRect(0, 0, 960, 540);
  drawBannerText(ctx, 'PAUSED', 'Press P to resume', 12);
}

export function drawMatchEnd(ctx, match) {
  const winner = match.fighters[match.winner];
  ctx.fillStyle = 'rgba(13, 10, 26, 0.66)';
  ctx.fillRect(0, 0, 960, 540);
  ctx.textAlign = 'center';
  ctx.font = 'bold 58px "Trebuchet MS", Verdana, sans-serif';
  ctx.shadowColor = 'rgba(255, 122, 77, 0.9)';
  ctx.shadowBlur = 26;
  ctx.fillStyle = match.winner === 0 ? '#ff7a4d' : '#4dd8ff';
  ctx.fillText(`${winner.name} WINS THE MATCH`, 480, 150);
  ctx.shadowBlur = 0;
  ctx.font = '22px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#f4ead8';
  ctx.fillText(`Rounds: ${match.wins[0]} — ${match.wins[1]}`, 480, 195);
  ctx.font = '18px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#b9a8d8';
  ctx.fillText('Press R or Enter for a rematch', 480, 232);
  // The winner again, large, striking the victory pose in front of the text,
  // where the screenshot can see the pose instead of a dimmed idle fighter.
  ctx.save();
  ctx.translate(480, 505);
  ctx.scale(1.6, 1.6);
  const ghost = { ...winner, x: 0, y: 0, state: 'idle', facing: 1, animTime: winner.animTime, currentAttack: null, attackKind: null, blockCrouch: false, flashFrames: 0, victory: true };
  drawFighter(ctx, ghost);
  ctx.restore();
}
