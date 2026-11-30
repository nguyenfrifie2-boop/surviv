// ===== PARTICLES.JS =====
class ParticleSystem {
  constructor() {
    this.particles = [];
    this.grenades = [];
    this.smokeZones = [];
    this.muzzleFlashes = [];
    this.tracers = [];
    this.texts = [];
    this.ripples = [];
  }

  addMuzzleFlash(x, y, angle) {
    this.muzzleFlashes.push({ x, y, angle, life: 0.08, maxLife: 0.08 });
  }

  addTracer(x1, y1, x2, y2, color = 'rgba(255,245,160,0.85)') {
    this.tracers.push({ x1, y1, x2, y2, life: 0.14, maxLife: 0.14, color });
  }

  addRipple(x, y) {
    this.ripples.push({ x, y, r: 6, maxR: 24, life: 0.55, maxLife: 0.55 });
  }

  addHitSparks(x, y, angle, count = 6, color = '#f39c12') {
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * Math.PI;
      const speed = 2 + Math.random() * 4;
      const a = angle + spread + Math.PI;
      this.particles.push({
        x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
        life: 0.25 + Math.random() * 0.25, maxLife: 0.5,
        size: 1.5 + Math.random() * 2.5, color,
        type: 'spark',
      });
    }
  }

  addBlood(x, y, count = 8) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.2 + Math.random() * 3.5;
      this.particles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        life: 0.45 + Math.random() * 0.45, maxLife: 0.85,
        size: 2.5 + Math.random() * 3.5, color: '#c0392b',
        type: 'blood',
      });
    }
  }

  addExplosion(x, y, radius) {
    this.particles.push({ x, y, r: 0, maxR: radius, life: 0.4, maxLife: 0.4, type: 'shockwave' });
    for (let i = 0; i < 32; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 3 + Math.random() * 8;
      this.particles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        life: 0.4 + Math.random() * 0.5, maxLife: 0.9,
        size: 5 + Math.random() * 9, color: `hsl(${15 + Math.random() * 35},100%,${50 + Math.random() * 25}%)`,
        type: 'fire',
      });
    }
    for (let i = 0; i < 16; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * 6;
      this.particles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        life: 0.6 + Math.random() * 0.5, maxLife: 1.1,
        size: 2 + Math.random() * 4, color: '#636e72',
        type: 'debris',
      });
    }
    if (typeof Sound !== 'undefined') Sound.playExplosion();
  }

  addSmoke(x, y, radius, duration) {
    this.smokeZones.push({ x, y, radius, life: duration, maxLife: duration });
  }

  addGrenade(x, y, tx, ty, type = 'frag', fuseTime = 2.4, ownerId = 'local') {
    const dist = Math.min(Math.hypot(tx - x, ty - y), 280);
    const angle = Math.atan2(ty - y, tx - x);
    // Initial velocity so total distance over deceleration matches throw distance
    const speed = (dist / 280) * 8.5;
    this.grenades.push({
      x, y, angle,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      fuse: fuseTime, maxFuse: fuseTime,
      type, ownerId,
      exploded: false,
      bouncesLeft: 2,
    });
  }

  addFloatingText(x, y, text, color = '#fff') {
    this.texts.push({ x, y, text, color, life: 1.0, maxLife: 1.0, vy: -1.1 });
  }

  update(dt, map) {
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.life -= dt;
      if (r.life <= 0) { this.ripples.splice(i, 1); continue; }
      r.r = 6 + (r.maxR - 6) * (1 - r.life / r.maxLife);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      if (p.vx !== undefined) {
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.91;
        p.vy *= 0.91;
      }
      if (p.type === 'shockwave') {
        p.r = p.maxR * (1 - p.life / p.maxLife);
      }
    }

    for (let i = this.muzzleFlashes.length - 1; i >= 0; i--) {
      this.muzzleFlashes[i].life -= dt;
      if (this.muzzleFlashes[i].life <= 0) this.muzzleFlashes.splice(i, 1);
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      this.tracers[i].life -= dt;
      if (this.tracers[i].life <= 0) this.tracers.splice(i, 1);
    }

    for (let i = this.smokeZones.length - 1; i >= 0; i--) {
      this.smokeZones[i].life -= dt;
      if (this.smokeZones[i].life <= 0) this.smokeZones.splice(i, 1);
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      t.y += t.vy;
      if (t.life <= 0) this.texts.splice(i, 1);
    }

    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      if (g.exploded) { this.grenades.splice(i, 1); continue; }
      g.fuse -= dt;
      const nx = g.x + g.vx * (dt * 60);
      const ny = g.y + g.vy * (dt * 60);

      const hit = map.circleCollides(nx, ny, 7, true);
      if (hit) {
        g.vx *= -0.5;
        g.vy *= -0.5;
        g.bouncesLeft--;
        if (g.bouncesLeft < 0) { g.vx = 0; g.vy = 0; }
      } else {
        g.x = nx;
        g.y = ny;
      }
      g.vx *= 0.95;
      g.vy *= 0.95;

      g.x = Math.max(12, Math.min(map.width - 12, g.x));
      g.y = Math.max(12, Math.min(map.height - 12, g.y));

      if (g.fuse <= 0) {
        g.exploded = true;
        this.grenades.splice(i, 1);
        if (g.type === 'frag') {
          this.addExplosion(g.x, g.y, WEAPONS.frag.blastRadius);
          if (g.ownerId === 'local' && typeof Game !== 'undefined') {
            Game.onExplosion(g.x, g.y, WEAPONS.frag.blastRadius, WEAPONS.frag.damage);
          }
        } else if (g.type === 'smoke') {
          this.addSmoke(g.x, g.y, WEAPONS.smoke.smokeRadius, WEAPONS.smoke.smokeDuration);
        }
      }
    }
  }

  draw(ctx) {
    // Ripples
    for (const r of this.ripples) {
      ctx.save();
      ctx.globalAlpha = (r.life / r.maxLife) * 0.5;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Tracers
    for (const t of this.tracers) {
      ctx.save();
      ctx.globalAlpha = t.life / t.maxLife;
      ctx.strokeStyle = t.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(t.x1, t.y1);
      ctx.lineTo(t.x2, t.y2);
      ctx.stroke();
      ctx.restore();
    }

    // Particles
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.type === 'shockwave') {
        ctx.strokeStyle = 'rgba(255,180,50,0.85)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.8, p.size * (p.type === 'blood' ? 1 : alpha)), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Muzzle flashes
    for (const mf of this.muzzleFlashes) {
      const alpha = mf.life / mf.maxLife;
      ctx.save();
      ctx.translate(mf.x, mf.y);
      ctx.rotate(mf.angle);
      ctx.globalAlpha = alpha;
      const grd = ctx.createRadialGradient(0, 0, 0, 0, 0, 22);
      grd.addColorStop(0, 'rgba(255,255,200,0.95)');
      grd.addColorStop(0.5, 'rgba(255,170,20,0.7)');
      grd.addColorStop(1, 'rgba(255,100,0,0)');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(24, -8);
      ctx.lineTo(28, 0);
      ctx.lineTo(24, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Grenades
    for (const g of this.grenades) {
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.arc(2, 3, 7, 0, Math.PI * 2); ctx.fill();
      ctx.rotate(g.angle + performance.now() / 160);
      ctx.fillStyle = g.type === 'frag' ? '#2e7d32' : '#90a4ae';
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5; ctx.stroke();
      if (g.fuse < 1.2) {
        ctx.fillStyle = `rgba(255,50,50,${0.4 + 0.5 * Math.abs(Math.sin(g.fuse * 14))})`;
        ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  // Drawn AFTER players & canopy so smoke obscures vision
  drawSmokeAndTexts(ctx) {
    for (const s of this.smokeZones) {
      const alpha = Math.min(0.86, (s.life / s.maxLife) * 1.4);
      ctx.save();
      const sg = ctx.createRadialGradient(s.x, s.y, 10, s.x, s.y, s.radius);
      sg.addColorStop(0, `rgba(210,215,220,${alpha})`);
      sg.addColorStop(0.65, `rgba(185,190,195,${alpha * 0.85})`);
      sg.addColorStop(1, `rgba(160,165,170,0)`);
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const t of this.texts) {
      const alpha = Math.min(1, (t.life / t.maxLife) * 2);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 14px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      ctx.lineWidth = 3;
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }
  }
}
