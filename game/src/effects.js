// Ember Clash — hit sparks, dust, shockwave rings, screen shake, floating
// damage numbers, combat labels (PARRY! / COUNTER!) and the knockout flash.
// Particles are plain objects; nothing here knows about fighters or rounds,
// it only takes positions and colours and draws them until they fade.
// Damage numbers are particles too (kind 'text'): they rise, shrink slightly
// and fade over about 40 frames, so a landed hit reads its damage at a glance.

export class Effects {
  constructor() {
    this.particles = [];
    this.shake = 0;
    // White flash over the whole stage, 0 to 1; the renderer draws it.
    this.flash = 0;
  }

  addHitSpark(x, y, color) {
    for (let i = 0; i < 16; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * 5;
      this.particles.push({
        kind: 'dot', x, y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 1,
        life: 14 + Math.random() * 10, max: 24,
        size: 2 + Math.random() * 3, color, gravity: 0.25,
      });
    }
    this.shake = Math.max(this.shake, 5);
  }

  addBlockSpark(x, y) {
    for (let i = 0; i < 8; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1 + Math.random() * 3;
      this.particles.push({
        kind: 'dot', x, y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 1,
        life: 8 + Math.random() * 6, max: 14,
        size: 1.5 + Math.random() * 2, color: '#7ef0d4', gravity: 0.1,
      });
    }
    this.shake = Math.max(this.shake, 2);
  }

  addDust(x, y) {
    for (let i = 0; i < 6; i++) {
      this.particles.push({
        kind: 'dot', x: x + (Math.random() - 0.5) * 24, y: y - Math.random() * 4,
        vx: (Math.random() - 0.5) * 1.6, vy: -0.4 - Math.random() * 0.8,
        life: 12 + Math.random() * 8, max: 20,
        size: 2 + Math.random() * 3, color: '#8a7a9e', gravity: 0.05,
      });
    }
  }

  addRing(x, y, color) {
    this.particles.push({
      kind: 'ring', x, y, vx: 0, vy: 0,
      life: 18, max: 18, size: 6, color, gravity: 0,
    });
    this.shake = Math.max(this.shake, 9);
  }

  // A floating damage number. `big` is for specials and combo finishers: a
  // larger number in the attacker's accent colour instead of plain white.
  // The number rises against gravity (a negative gravity here) so it floats
  // up and away from the hit instead of falling back onto the fighters.
  addDamageNumber(x, y, text, color, big) {
    this.particles.push({
      kind: 'text', x: x + (Math.random() - 0.5) * 10, y,
      vx: (Math.random() - 0.5) * 0.6, vy: -1.6,
      life: 42, max: 42, size: big ? 26 : 19, color,
      text: String(text), gravity: -0.02,
    });
  }

  // A short grey "BLOCK" label where a blocked hit was absorbed.
  addBlockLabel(x, y) {
    this.particles.push({
      kind: 'text', x, y,
      vx: 0, vy: -1.1,
      life: 30, max: 30, size: 14, color: '#bfe9ff',
      text: 'BLOCK', gravity: 0,
    });
  }

  // A floating combat label: PARRY! in gold for a timed block, COUNTER! in
  // the attacker's accent for a hit on a foe mid-swing. Larger than the
  // damage numbers, so the read that earned it is the thing you see.
  addCombatLabel(x, y, text, color, size) {
    this.particles.push({
      kind: 'text', x, y,
      vx: 0, vy: -1.4,
      life: 38, max: 38, size, color,
      text, gravity: 0,
    });
  }

  addParryLabel(x, y) {
    this.addCombatLabel(x, y, 'PARRY!', '#ffd94d', 24);
  }

  addCounterLabel(x, y, color) {
    this.addCombatLabel(x, y, 'COUNTER!', color, 24);
  }

  // A guard break is the loudest label in the game: red, biggest, so the
  // moment a guard shatters the whole rooftop sees it.
  addGuardBreakLabel(x, y) {
    this.addCombatLabel(x, y, 'GUARD BREAK!', '#ff5a3c', 28);
  }

  // An Ember Shove reads in teal, between a block and a parry: the defender
  // spent meter to buy space, and the label says what just happened.
  addPushblockLabel(x, y) {
    this.addCombatLabel(x, y, 'SHOVE!', '#7ef0d4', 22);
  }

  // The shove's burst: a teal ring and a spray of sparks flying in the
  // shove's direction (dir is the defender's facing, toward the attacker),
  // so the push reads as a push and not another block.
  addPushblockBurst(x, y, dir) {
    this.addRing(x, y, '#7ef0d4');
    for (let i = 0; i < 10; i++) {
      const angle = (Math.random() - 0.5) * Math.PI * 0.9;
      const speed = 2 + Math.random() * 4;
      this.particles.push({
        kind: 'dot', x, y,
        vx: Math.cos(angle) * speed * dir, vy: Math.sin(angle) * speed - 1,
        life: 10 + Math.random() * 8, max: 18,
        size: 2 + Math.random() * 2, color: '#7ef0d4', gravity: 0.1,
      });
    }
    this.shake = Math.max(this.shake, 4);
  }

  // The knockout burst: a ring plus a spray of sparks in the loser's colours,
  // a white flash over the stage and the biggest shake in the game.
  addKOBlast(x, y, color) {
    this.addRing(x, y, color);
    this.addRing(x, y, '#ffe9a8');
    for (let i = 0; i < 30; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 3 + Math.random() * 7;
      this.particles.push({
        kind: 'dot', x, y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 2,
        life: 18 + Math.random() * 16, max: 34,
        size: 2 + Math.random() * 4, color, gravity: 0.3,
      });
    }
    this.flash = 0.55;
    this.shake = Math.max(this.shake, 13);
  }

  // Match-win confetti: coloured paper falling over the winner, in the
  // two fighters' accent colours plus gold.
  addConfetti(x, y) {
    const colors = ['#ff7a4d', '#4dd8ff', '#ffd94d', '#ff5a8a', '#7ef0d4'];
    for (let i = 0; i < 48; i++) {
      this.particles.push({
        kind: 'confetti', x: x + (Math.random() - 0.5) * 560, y: y - Math.random() * 60,
        vx: (Math.random() - 0.5) * 1.2, vy: 0.6 + Math.random() * 1.4,
        life: 110 + Math.random() * 50, max: 160,
        size: 4 + Math.random() * 4, color: colors[i % colors.length],
        gravity: 0.06, rot: Math.random() * Math.PI * 2, vr: (Math.random() - 0.5) * 0.3,
      });
    }
  }

  update() {
    for (const p of this.particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      if (p.kind === 'confetti') {
        p.rot += p.vr;
        p.vx += Math.sin(p.life * 0.15) * 0.05;
      }
      p.life--;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    this.shake *= 0.85;
    if (this.shake < 0.3) this.shake = 0;
    this.flash *= 0.82;
    if (this.flash < 0.02) this.flash = 0;
  }

  draw(ctx) {
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.max);
      if (p.kind === 'ring') {
        const progress = 1 - alpha;
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size + progress * 70, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'text') {
        ctx.globalAlpha = Math.min(1, alpha * 1.5);
        ctx.font = `bold ${p.size}px "Trebuchet MS", Verdana, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(20, 10, 30, 0.85)';
        ctx.strokeText(p.text, p.x, p.y);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
      } else if (p.kind === 'confetti') {
        ctx.globalAlpha = Math.min(1, alpha * 1.5);
        ctx.fillStyle = p.color;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      } else {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}
