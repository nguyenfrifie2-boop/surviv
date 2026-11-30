// ===== RENDERER.JS =====
class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.camX = C.MAP_W / 2;
    this.camY = C.MAP_H / 2;
    this.zoom = 1.0;
    this._targetZoom = 1.0;
  }

  resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  updateCamera(player, dt) {
    if (!player) return;
    const lerpSpeed = 9;
    this.camX += (player.x - this.camX) * Math.min(1, lerpSpeed * dt);
    this.camY += (player.y - this.camY) * Math.min(1, lerpSpeed * dt);

    // Zoom based on scope & sniper
    this._targetZoom = 1.0 / (player.scopeMult || 1.0);
    if (player.weaponDef && player.weaponDef.isSniper && player.scopeMult < 1.8) {
      this._targetZoom *= 0.82;
    }
    this.zoom += (this._targetZoom - this.zoom) * Math.min(1, 5 * dt);
  }

  drawFrame(map, players, bullets, particles, zone, localPlayer) {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#1e272e';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.camX, -this.camY);

    // 1. Static ground & hard obstacles
    const mapImg = map.prerender();
    ctx.drawImage(mapImg, 0, 0);

    // 2. Loot drops on ground
    this._drawLoot(ctx, map.lootDrops);

    // 3. Particles (ripples, blood, tracers, muzzle flashes, grenades)
    particles.draw(ctx);

    // 4. Flying bullets
    for (const b of bullets) {
      b.draw(ctx);
    }

    // 5. Players (faded when enemy hides in bush)
    for (const p of players) {
      if (!p.alive) continue;
      const obscured = p.inBush && !p.isLocal;
      p.draw(ctx, obscured);
    }

    // 6. Bushes & Tree canopies on top of players (Surviv.io style!)
    map.drawCanopy(ctx, localPlayer);

    // 7. Smoke grenade clouds & floating damage texts above canopy
    particles.drawSmokeAndTexts(ctx);

    // 8. Red Zone overlay (outside safe circle)
    if (zone && zone.r > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(-500, -500, C.MAP_W + 1000, C.MAP_H + 1000);
      ctx.arc(zone.cx, zone.cy, zone.r, 0, Math.PI * 2, true);
      ctx.fillStyle = C.COL.ZONE_OUTER;
      ctx.fill('evenodd');

      ctx.strokeStyle = C.COL.ZONE_LINE;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(zone.cx, zone.cy, zone.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  _drawLoot(ctx, lootDrops) {
    for (const loot of lootDrops) {
      ctx.save();
      ctx.translate(loot.x, loot.y);

      const glowColor = loot.type === 'gun' ? '#f39c12'
        : (loot.type === 'ammo' ? '#74b9ff' : '#2ecc71');

      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.stroke();

      ctx.font = '14px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      let icon = '📦';
      let label = '';
      if (loot.type === 'gun') {
        const wd = WEAPONS[loot.data];
        icon = '🔫';
        label = wd ? wd.name : loot.data;
      } else if (loot.type === 'ammo') {
        icon = '🔸';
        label = `${loot.data.count} ${loot.data.ammoType}`;
      } else if (loot.type === 'item') {
        icon = loot.data.icon || '💊';
        label = loot.data.name || '';
      }
      ctx.fillText(icon, 0, 1);

      ctx.font = 'bold 9px Arial';
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.lineWidth = 2.5;
      const shortLabel = label.substring(0, 13);
      ctx.strokeText(shortLabel, 0, 22);
      ctx.fillStyle = '#fff';
      ctx.fillText(shortLabel, 0, 22);

      ctx.restore();
    }
  }

  screenToWorld(sx, sy) {
    const W = this.canvas.width;
    const H = this.canvas.height;
    return {
      x: (sx - W / 2) / this.zoom + this.camX,
      y: (sy - H / 2) / this.zoom + this.camY,
    };
  }
}
