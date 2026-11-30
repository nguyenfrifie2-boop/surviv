// ===== MAP.JS =====
function createSeededRng(seed) {
  let a = (seed >>> 0) || 123456;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class GameMap {
  constructor() {
    this.width = C.MAP_W;
    this.height = C.MAP_H;
    this.objects = [];
    this.lootDrops = [];
    this._lootId = 0;
    this._seed = 12345;
    this._rng = Math.random;
    this._cachedCanvas = null;
    this._dirty = true;
  }

  generate(seed = Math.floor(Math.random() * 999999)) {
    this._seed = seed;
    const rng = createSeededRng(seed);
    this._rng = rng;
    this.objects = [];
    this.lootDrops = [];
    this._lootId = 0;

    // 1. Buildings (floors, walls, indoor crates)
    this._generateBuildings(rng);

    // 2. River / Ponds (wading water, bullets pass over)
    // Main curved river segment + 3 small ponds
    const riverY = 900 + rng() * 700;
    for (let s = 0; s < 7; s++) {
      this.objects.push({
        type: 'water',
        x: 200 + s * 340,
        y: riverY + Math.sin(s * 0.9) * 140,
        rx: 210,
        ry: 65 + rng() * 25,
        angle: Math.cos(s * 0.9) * 0.35,
        solid: false,
        isWater: true,
      });
    }
    for (let i = 0; i < 3; i++) {
      this.objects.push({
        type: 'water',
        x: 250 + rng() * (this.width - 500),
        y: 250 + rng() * (this.height - 500),
        rx: 80 + rng() * 90,
        ry: 55 + rng() * 60,
        angle: rng() * Math.PI,
        solid: false,
        isWater: true,
      });
    }

    // 3. Large rocks (block movement & bullets, indestructible)
    for (let i = 0; i < 24; i++) {
      const r = 22 + rng() * 22;
      const pos = this._pickClearPos(rng, 100, this.width - 100, 100, this.height - 100, r + 15);
      this.objects.push({
        type: 'rock',
        x: pos.x, y: pos.y, r,
        solid: true, indestructible: true,
      });
    }

    // 4. Trees (trunk blocks movement & bullets, canopy drawn on top)
    for (let i = 0; i < 46; i++) {
      const r = 28 + rng() * 14;
      const pos = this._pickClearPos(rng, 90, this.width - 90, 90, this.height - 90, r + 12);
      this.objects.push({
        type: 'tree',
        x: pos.x, y: pos.y,
        r,
        trunkR: r * 0.38,
        solid: true, indestructible: true,
      });
    }

    // 5. Bushes (walkable, fades & conceals players inside)
    for (let i = 0; i < 42; i++) {
      const r = 30 + rng() * 16;
      const pos = this._pickClearPos(rng, 80, this.width - 80, 80, this.height - 80, 10);
      this.objects.push({
        type: 'bush',
        x: pos.x, y: pos.y, r,
        solid: false,
      });
    }

    // 6. Wooden crates (destructible, drop loot)
    for (let i = 0; i < 32; i++) {
      const hp = 60 + Math.floor(rng() * 30);
      const pos = this._pickClearPos(rng, 110, this.width - 150, 110, this.height - 150, 32);
      this.objects.push({
        type: 'crate',
        x: pos.x - 22, y: pos.y - 22,
        w: 44, h: 44,
        hp, maxHp: hp,
        solid: true, destructible: true,
        id: 'crate_' + i,
      });
    }

    // 7. Supply crates (blue crates - higher tier loot)
    for (let i = 0; i < 8; i++) {
      const pos = this._pickClearPos(rng, 180, this.width - 230, 180, this.height - 230, 36);
      this.objects.push({
        type: 'supply',
        x: pos.x - 25, y: pos.y - 25,
        w: 50, h: 50,
        hp: 110, maxHp: 110,
        solid: true, destructible: true,
        id: 'supply_' + i,
        highQuality: true,
      });
    }

    // 8. Scatter initial ground loot around map
    this._scatterInitialLoot(rng);

    this._dirty = true;
  }

  _pickClearPos(rng, minX, maxX, minY, maxY, clearance) {
    for (let t = 0; t < 40; t++) {
      const x = minX + rng() * (maxX - minX);
      const y = minY + rng() * (maxY - minY);
      if (!this.circleCollides(x, y, clearance)) return { x, y };
    }
    return { x: minX + rng() * (maxX - minX), y: minY + rng() * (maxY - minY) };
  }

  _generateBuildings(rng) {
    const positions = [
      { x: 350,  y: 350  },
      { x: 1950, y: 350  },
      { x: 350,  y: 1950 },
      { x: 1950, y: 1950 },
      { x: 1160, y: 1160 },
      { x: 740,  y: 1180 },
      { x: 1620, y: 1180 },
    ];
    positions.forEach((pos, idx) => {
      const bw = 180 + Math.floor(rng() * 70);
      const bh = 150 + Math.floor(rng() * 70);
      this.objects.push({ type: 'floor', x: pos.x, y: pos.y, w: bw, h: bh });
      const door = Math.floor(rng() * 4);
      const wallThick = 12;
      const doorGap = 52;
      const walls = [
        { x: pos.x, y: pos.y, w: bw, h: wallThick },
        { x: pos.x, y: pos.y + bh - wallThick, w: bw, h: wallThick },
        { x: pos.x, y: pos.y, w: wallThick, h: bh },
        { x: pos.x + bw - wallThick, y: pos.y, w: wallThick, h: bh },
      ];
      walls.forEach((wall, wIdx) => {
        if (wIdx === door) {
          if (wall.w > wall.h) {
            const halfW = Math.floor((wall.w - doorGap) / 2);
            this.objects.push({ type: 'wall', x: wall.x, y: wall.y, w: halfW, h: wall.h, solid: true, indestructible: true });
            this.objects.push({ type: 'wall', x: wall.x + halfW + doorGap, y: wall.y, w: wall.w - halfW - doorGap, h: wall.h, solid: true, indestructible: true });
          } else {
            const halfH = Math.floor((wall.h - doorGap) / 2);
            this.objects.push({ type: 'wall', x: wall.x, y: wall.y, w: wall.w, h: halfH, solid: true, indestructible: true });
            this.objects.push({ type: 'wall', x: wall.x, y: wall.y + halfH + doorGap, w: wall.w, h: wall.h - halfH - doorGap, solid: true, indestructible: true });
          }
        } else {
          this.objects.push({ type: 'wall', ...wall, solid: true, indestructible: true });
        }
      });
      // Indoor crate
      this.objects.push({
        type: 'crate',
        x: pos.x + Math.floor(bw / 2) - 20,
        y: pos.y + Math.floor(bh / 2) - 20,
        w: 40, h: 40,
        hp: 75, maxHp: 75, solid: true, destructible: true,
        id: 'bldg_crate_' + idx,
      });
    });
  }

  _scatterInitialLoot(rng) {
    const spots = [
      { x: 430, y: 420 }, { x: 640, y: 310 }, { x: 310, y: 690 },
      { x: 2040, y: 2040 }, { x: 1860, y: 2220 }, { x: 2240, y: 1840 },
      { x: 1250, y: 1250 }, { x: 1020, y: 1020 }, { x: 1480, y: 1480 },
      { x: 820, y: 1580 }, { x: 1680, y: 820 }, { x: 1960, y: 550 },
      { x: 550, y: 1950 },
    ];
    for (const s of spots) {
      const clear = this._pickClearPos(() => rng(), s.x - 40, s.x + 40, s.y - 40, s.y + 40, 16);
      this.spawnLoot(clear.x, clear.y, rng() < 0.35, rng);
    }
  }

  spawnLoot(x, y, highQuality = false, rngFn = Math.random) {
    const drops = [];
    const roll = rngFn();
    if (roll < 0.6 || highQuality) {
      const gun = weightedRandom(LOOT_TABLE_GUN, rngFn);
      drops.push({ x, y, type: 'gun', data: gun.id, id: 'loot_' + (this._lootId++) });
    }
    if (roll < 0.85 || highQuality) {
      const ammo = weightedRandom(LOOT_TABLE_AMMO, rngFn);
      drops.push({ x: x + 22, y: y - 12, type: 'ammo', data: { ...ammo }, id: 'loot_' + (this._lootId++) });
    }
    if (roll < 0.7 || highQuality) {
      const item = weightedRandom(LOOT_TABLE_ITEM, rngFn);
      drops.push({ x: x - 22, y: y + 12, type: 'item', data: { ...item }, id: 'loot_' + (this._lootId++) });
    }
    if (highQuality) {
      const extra = weightedRandom(LOOT_TABLE_ITEM, rngFn);
      drops.push({ x: x + 10, y: y + 22, type: 'item', data: { ...extra }, id: 'loot_' + (this._lootId++) });
    }
    this.lootDrops.push(...drops);
    this._dirty = true;
    return drops;
  }

  removeLoot(id) {
    this.lootDrops = this.lootDrops.filter(l => l.id !== id);
  }

  destroyObject(id, precomputedDrops = null) {
    const obj = this.objects.find(o => o.id === id);
    if (!obj) return [];
    this.objects = this.objects.filter(o => o.id !== id);
    let drops;
    if (precomputedDrops) {
      this.lootDrops.push(...precomputedDrops);
      drops = precomputedDrops;
    } else {
      drops = this.spawnLoot(obj.x + (obj.w || 0) / 2, obj.y + (obj.h || 0) / 2, obj.highQuality);
    }
    this._dirty = true;
    return drops;
  }

  damageObject(id, dmg) {
    const obj = this.objects.find(o => o.id === id);
    if (!obj || !obj.destructible) return null;
    obj.hp -= dmg;
    this._dirty = true;
    if (obj.hp <= 0) {
      return this.destroyObject(id);
    }
    return null;
  }

  // Collision against solid obstacles (trees use trunk radius for movement/bullets)
  circleCollides(x, y, r, isBullet = false) {
    for (const obj of this.objects) {
      if (!obj.solid) continue;
      if (obj.type === 'rock') {
        const dx = x - obj.x, dy = y - obj.y;
        if (dx * dx + dy * dy < (r + obj.r) * (r + obj.r)) return obj;
      } else if (obj.type === 'tree') {
        const hitR = isBullet ? (obj.trunkR || obj.r * 0.38) : (obj.trunkR || obj.r * 0.42);
        const dx = x - obj.x, dy = y - obj.y;
        if (dx * dx + dy * dy < (r + hitR) * (r + hitR)) return obj;
      } else if (obj.w && obj.h) {
        const nx = Math.max(obj.x, Math.min(obj.x + obj.w, x));
        const ny = Math.max(obj.y, Math.min(obj.y + obj.h, y));
        const dx = x - nx, dy = y - ny;
        if (dx * dx + dy * dy < r * r) return obj;
      }
    }
    return null;
  }

  inWater(x, y) {
    for (const obj of this.objects) {
      if (obj.type !== 'water') continue;
      const cos = Math.cos(-(obj.angle || 0));
      const sin = Math.sin(-(obj.angle || 0));
      const dx = x - obj.x, dy = y - obj.y;
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;
      if ((lx * lx) / (obj.rx * obj.rx) + (ly * ly) / (obj.ry * obj.ry) <= 1) return true;
    }
    return false;
  }

  inBush(x, y, r = 10) {
    for (const obj of this.objects) {
      if (obj.type !== 'bush') continue;
      const dx = x - obj.x, dy = y - obj.y;
      if (dx * dx + dy * dy < (r * 0.5 + obj.r) * (r * 0.5 + obj.r)) return true;
    }
    return false;
  }

  // Prerender static ground + hard objects (bushes & tree canopies drawn later over players)
  prerender() {
    if (!this._dirty && this._cachedCanvas) return this._cachedCanvas;
    const cv = this._cachedCanvas || document.createElement('canvas');
    cv.width = this.width;
    cv.height = this.height;
    const ctx = cv.getContext('2d');

    // Grass grid
    for (let gx = 0; gx < this.width; gx += 100) {
      for (let gy = 0; gy < this.height; gy += 100) {
        ctx.fillStyle = ((gx / 100 + gy / 100) % 2 === 0) ? C.COL.GRASS : C.COL.GRASS2;
        ctx.fillRect(gx, gy, 100, 100);
      }
    }

    // Subtle grid lines like Surviv.io
    ctx.strokeStyle = 'rgba(0,0,0,0.06)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= this.width; x += 100) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, this.height); ctx.stroke();
    }
    for (let y = 0; y <= this.height; y += 100) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(this.width, y); ctx.stroke();
    }

    // Water first
    for (const obj of this.objects) {
      if (obj.type !== 'water') continue;
      ctx.save();
      ctx.translate(obj.x, obj.y);
      ctx.rotate(obj.angle || 0);
      // Sandy bank
      ctx.fillStyle = C.COL.SAND;
      ctx.beginPath();
      ctx.ellipse(0, 0, obj.rx + 10, obj.ry + 10, 0, 0, Math.PI * 2);
      ctx.fill();
      // Water
      const grd = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(obj.rx, obj.ry));
      grd.addColorStop(0, C.COL.WATER2);
      grd.addColorStop(1, C.COL.WATER);
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.ellipse(0, 0, obj.rx, obj.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floors
    for (const obj of this.objects) {
      if (obj.type !== 'floor') continue;
      ctx.fillStyle = '#c5b084';
      ctx.fillRect(obj.x, obj.y, obj.w, obj.h);
      ctx.strokeStyle = 'rgba(0,0,0,0.12)';
      ctx.lineWidth = 1;
      for (let py = obj.y + 20; py < obj.y + obj.h; py += 20) {
        ctx.beginPath(); ctx.moveTo(obj.x, py); ctx.lineTo(obj.x + obj.w, py); ctx.stroke();
      }
    }

    // Walls, Rocks, Crates, Supply, Tree trunks
    for (const obj of this.objects) {
      ctx.save();
      switch (obj.type) {
        case 'wall':
          ctx.fillStyle = '#6e5a44';
          ctx.fillRect(obj.x, obj.y, obj.w, obj.h);
          ctx.strokeStyle = '#3e3022';
          ctx.lineWidth = 2;
          ctx.strokeRect(obj.x, obj.y, obj.w, obj.h);
          break;
        case 'rock': {
          ctx.fillStyle = 'rgba(0,0,0,0.18)';
          ctx.beginPath();
          ctx.arc(obj.x + 4, obj.y + 5, obj.r, 0, Math.PI * 2);
          ctx.fill();
          const rg = ctx.createRadialGradient(obj.x - obj.r * 0.3, obj.y - obj.r * 0.3, obj.r * 0.1, obj.x, obj.y, obj.r);
          rg.addColorStop(0, '#b2bec3');
          rg.addColorStop(1, C.COL.ROCK2);
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.arc(obj.x, obj.y, obj.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#2d3436';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          break;
        }
        case 'tree': {
          const tr = obj.trunkR || obj.r * 0.38;
          ctx.fillStyle = '#5d4037';
          ctx.beginPath();
          ctx.arc(obj.x, obj.y, tr, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#3e2723';
          ctx.lineWidth = 2;
          ctx.stroke();
          break;
        }
        case 'crate': {
          const hpRatio = Math.max(0.2, obj.hp / obj.maxHp);
          ctx.fillStyle = `rgb(${Math.floor(175 - 30 * (1 - hpRatio))},${Math.floor(115 * hpRatio)},${Math.floor(55 * hpRatio)})`;
          ctx.fillRect(obj.x, obj.y, obj.w, obj.h);
          ctx.strokeStyle = '#4e342e';
          ctx.lineWidth = 3;
          ctx.strokeRect(obj.x, obj.y, obj.w, obj.h);
          ctx.beginPath();
          ctx.moveTo(obj.x + 4, obj.y + 4);
          ctx.lineTo(obj.x + obj.w - 4, obj.y + obj.h - 4);
          ctx.moveTo(obj.x + obj.w - 4, obj.y + 4);
          ctx.lineTo(obj.x + 4, obj.y + obj.h - 4);
          ctx.strokeStyle = 'rgba(62,39,35,0.45)';
          ctx.lineWidth = 2;
          ctx.stroke();
          break;
        }
        case 'supply': {
          ctx.fillStyle = '#1565c0';
          ctx.fillRect(obj.x, obj.y, obj.w, obj.h);
          ctx.strokeStyle = '#0d47a1';
          ctx.lineWidth = 3;
          ctx.strokeRect(obj.x, obj.y, obj.w, obj.h);
          ctx.fillStyle = '#f9ca24';
          ctx.font = 'bold 20px Arial';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('★', obj.x + obj.w / 2, obj.y + obj.h / 2 + 1);
          break;
        }
      }
      ctx.restore();
    }

    // Map border
    ctx.strokeStyle = '#7f0000';
    ctx.lineWidth = 18;
    ctx.strokeRect(9, 9, this.width - 18, this.height - 18);

    this._cachedCanvas = cv;
    this._dirty = false;
    return cv;
  }

  // Draw bushes and tree canopies OVER players for authentic Surviv.io concealment
  drawCanopy(ctx, localPlayer) {
    for (const obj of this.objects) {
      if (obj.type === 'bush') {
        let alpha = 0.92;
        if (localPlayer && localPlayer.alive) {
          const d = Math.hypot(localPlayer.x - obj.x, localPlayer.y - obj.y);
          if (d < obj.r + C.PLAYER_RADIUS + 18) alpha = 0.38;
        }
        ctx.save();
        ctx.globalAlpha = alpha;
        const bg = ctx.createRadialGradient(obj.x - 4, obj.y - 4, 2, obj.x, obj.y, obj.r);
        bg.addColorStop(0, '#7cb342');
        bg.addColorStop(0.65, '#43a047');
        bg.addColorStop(1, '#2e7d32');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(obj.x, obj.y, obj.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(27,94,32,0.5)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      } else if (obj.type === 'tree') {
        let alpha = 0.9;
        if (localPlayer && localPlayer.alive) {
          const d = Math.hypot(localPlayer.x - obj.x, localPlayer.y - obj.y);
          if (d < obj.r + C.PLAYER_RADIUS + 10) alpha = 0.4;
        }
        ctx.save();
        ctx.globalAlpha = alpha;
        const tg = ctx.createRadialGradient(obj.x - 5, obj.y - 5, 2, obj.x, obj.y, obj.r);
        tg.addColorStop(0, '#66bb6a');
        tg.addColorStop(0.6, '#388e3c');
        tg.addColorStop(1, '#1b5e20');
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.arc(obj.x, obj.y, obj.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(20,70,25,0.6)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  findSpawn(minX = 120, maxX = C.MAP_W - 120, minY = 120, maxY = C.MAP_H - 120) {
    let x, y, tries = 0;
    do {
      x = minX + Math.random() * (maxX - minX);
      y = minY + Math.random() * (maxY - minY);
      tries++;
    } while ((this.circleCollides(x, y, C.PLAYER_RADIUS + 16) || this.inWater(x, y)) && tries < 250);
    return { x, y };
  }
}
