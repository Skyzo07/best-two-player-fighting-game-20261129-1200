// Ember Clash — hit sparks, dust, shockwave rings and screen shake.
// Particles are plain objects; nothing here knows about fighters or rounds,
// it only takes positions and colours and draws them until they fade.

export class Effects {
  constructor() {
    this.particles = [];
    this.shake = 0;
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

  // The knockout burst: a ring plus a spray of sparks in the loser's colours.
  addKOBlast(x, y, color) {
    this.addRing(x, y, color);
    for (let i = 0; i < 24; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 3 + Math.random() * 6;
      this.particles.push({
        kind: 'dot', x, y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 2,
        life: 18 + Math.random() * 14, max: 32,
        size: 2 + Math.random() * 4, color, gravity: 0.3,
      });
    }
    this.shake = Math.max(this.shake, 11);
  }

  update() {
    for (const p of this.particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.life--;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    this.shake *= 0.85;
    if (this.shake < 0.3) this.shake = 0;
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
