// ===== ENTITIES.JS =====

class Bullet {
  constructor(ownerId, x, y, angle, weaponId) {
    const w = WEAPONS[weaponId];
    this.ownerId = ownerId;
    this.x = x;
    this.y = y;
    this.prevX = x;
    this.prevY = y;
    this.startX = x;
    this.startY = y;
    this.angle = angle;
    this.weaponId = weaponId;
    this.speed = (w && w.bulletSpeed) || 30;
    this.damage = (w && w.damage) || 15;
    this.range = (w && w.range) || 400;
    this.isSniper = !!(w && w.isSniper);
    this.travelDist = 0;
    this.vx = Math.cos(angle) * this.speed;
    this.vy = Math.sin(angle) * this.speed;
    this.alive = true;
  }

  update(dt, map, players) {
    if (!this.alive) return null;
    this.prevX = this.x;
    this.prevY = this.y;

    const frameScale = dt * 60;
    const dxStep = this.vx * frameScale;
    const dyStep = this.vy * frameScale;
    const totalStepDist = Math.hypot(dxStep, dyStep);
    const steps = Math.max(1, Math.ceil(totalStepDist / 7));
    const sx = dxStep / steps;
    const sy = dyStep / steps;

    for (let s = 0; s < steps; s++) {
      this.x += sx;
      this.y += sy;
      this.travelDist += Math.hypot(sx, sy);

      if (this.x < 0 || this.x > C.MAP_W || this.y < 0 || this.y > C.MAP_H) {
        this.alive = false;
        return null;
      }
      if (this.travelDist >= this.range) {
        this.alive = false;
        return null;
      }

      const hitObj = map.circleCollides(this.x, this.y, 3, true);
      if (hitObj) {
        this.alive = false;
        return { type: 'object', obj: hitObj, x: this.x, y: this.y };
      }

      for (const p of players) {
        if (!p.alive || p.id === this.ownerId) continue;
        const dx = this.x - p.x;
        const dy = this.y - p.y;
        if (dx * dx + dy * dy < (C.PLAYER_RADIUS + 3) * (C.PLAYER_RADIUS + 3)) {
          this.alive = false;
          return { type: 'player', player: p, x: this.x, y: this.y };
        }
      }
    }
    return null;
  }

  draw(ctx) {
    if (!this.alive) return;
    ctx.save();
    const tailLen = this.isSniper ? 44 : 26;
    const tx = this.x - Math.cos(this.angle) * Math.min(tailLen, this.travelDist);
    const ty = this.y - Math.sin(this.angle) * Math.min(tailLen, this.travelDist);

    const grad = ctx.createLinearGradient(tx, ty, this.x, this.y);
    grad.addColorStop(0, 'rgba(255,255,180,0)');
    grad.addColorStop(1, this.isSniper ? 'rgba(255,230,100,0.95)' : 'rgba(255,245,170,0.9)');

    ctx.strokeStyle = grad;
    ctx.lineWidth = this.isSniper ? 3.5 : 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(this.x, this.y);
    ctx.stroke();

    ctx.fillStyle = '#fffde7';
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.isSniper ? 2.5 : 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

class Player {
  constructor(id, name, isLocal, color = null) {
    this.id = id;
    this.name = name;
    this.isLocal = isLocal;
    this.alive = true;
    this.x = 500;
    this.y = 500;
    this.angle = 0;
    this.velX = 0;
    this.velY = 0;

    // Stats
    this.hp = C.PLAYER_MAX_HP;
    this.maxHp = C.PLAYER_MAX_HP;
    this.armor = 0;
    this.maxArmor = 0;
    this.armorLevel = 0;
    this.helmet = 0;
    this.maxHelmet = 0;
    this.helmetLevel = 0;
    this.boost = 0;
    this.boostTimer = 0;

    // Inventory: [Gun1, Gun2, Melee, Grenade]
    this.weapons = [
      null,
      null,
      { id: 'fists', mag: Infinity, name: 'Nắm Đấm' },
      { id: 'frag', count: 1, name: 'Lựu Đạn' },
    ];
    this.currentSlot = 2; // Start with fists
    this.ammo = { '9mm': 0, '7.62': 0, '5.56': 0, '12g': 0 };
    this.grenades = { frag: 1, smoke: 0 };
    this.grenadeType = 'frag';
    this.meds = { bandage: 1, medkit: 0, soda: 0 };
    this.scopeMult = 1.0;
    this.scopeLabel = '1x';
    this.bagLevel = 1;
    this.baseMaxAmmo = { '9mm': 120, '7.62': 90, '5.56': 100, '12g': 36 };
    this.maxAmmo = { ...this.baseMaxAmmo };

    // State
    this.reloading = false;
    this.reloadTimer = 0;
    this.fireCooldown = 0;
    this.healing = false;
    this.healTimer = 0;
    this.healMaxTime = 1;
    this.healItem = null;
    this.inBush = false;
    this.inWater = false;
    this.rippleTimer = 0;
    this.meleeSwing = 0;
    this.kills = 0;
    this.damageDealt = 0;
    this.damageTaken = 0;

    // Visuals
    this.bodyColor = color || C.COL.PLAYER_BODY;
    this.handColor = color || C.COL.PLAYER_HAND;
    this.deathTime = 0;

    // Knockback
    this.kbVx = 0;
    this.kbVy = 0;
  }

  get grenadeCount() {
    return (this.grenades[this.grenadeType] || 0);
  }

  get totalGrenades() {
    return (this.grenades.frag || 0) + (this.grenades.smoke || 0);
  }

  get currentWeapon() {
    if (this.currentSlot === 3) {
      return {
        id: this.grenadeType,
        name: WEAPONS[this.grenadeType]?.name || 'Lựu Đạn',
        count: this.grenadeCount,
      };
    }
    return this.weapons[this.currentSlot];
  }

  get weaponDef() {
    if (this.currentSlot === 3) {
      return WEAPONS[this.grenadeType] || WEAPONS.frag;
    }
    const w = this.weapons[this.currentSlot];
    if (!w) return WEAPONS.fists;
    return WEAPONS[w.id] || WEAPONS.fists;
  }

  switchWeapon(slot) {
    if (slot < 0 || slot > 3) return;
    if (slot <= 1 && !this.weapons[slot]) return; // Cannot select empty gun slot
    if (slot === 3 && this.totalGrenades <= 0) return;

    // Pressing slot 3 while already on slot 3 toggles frag/smoke if both owned
    if (slot === 3 && this.currentSlot === 3) {
      this.cycleGrenade();
      return;
    }
    if (slot === 3 && this.grenadeCount <= 0) {
      this.grenadeType = this.grenades.frag > 0 ? 'frag' : 'smoke';
    }

    if (this.reloading) {
      this.reloading = false;
      this.reloadTimer = 0;
    }
    this.currentSlot = slot;
  }

  cycleGrenade() {
    const other = this.grenadeType === 'frag' ? 'smoke' : 'frag';
    if ((this.grenades[other] || 0) > 0) {
      this.grenadeType = other;
      return true;
    }
    return false;
  }

  pickupWeapon(weaponId) {
    const wd = WEAPONS[weaponId];
    if (!wd) return { picked: false };
    // Empty primary slot
    for (let i = 0; i <= 1; i++) {
      if (!this.weapons[i]) {
        this.weapons[i] = { id: weaponId, mag: wd.magSize, name: wd.name };
        this.currentSlot = i;
        return { picked: true, dropped: null };
      }
    }
    // Replace current primary gun if holding slot 0 or 1, else replace slot 0
    const replaceSlot = this.currentSlot <= 1 ? this.currentSlot : 0;
    const oldWeapon = this.weapons[replaceSlot];
    if (oldWeapon && oldWeapon.id === weaponId) return { picked: false };
    this.weapons[replaceSlot] = { id: weaponId, mag: wd.magSize, name: wd.name };
    this.currentSlot = replaceSlot;
    return { picked: true, dropped: oldWeapon ? oldWeapon.id : null };
  }

  pickupItem(item) {
    if (item.type === 'gun') {
      const res = this.pickupWeapon(item.data);
      return res.picked;
    }
    if (item.type === 'ammo') {
      const { ammoType, count } = item.data;
      const max = this.maxAmmo[ammoType] || 100;
      const cur = this.ammo[ammoType] || 0;
      if (cur >= max) return false;
      this.ammo[ammoType] = Math.min(max, cur + count);
      return true;
    }
    if (item.type === 'item') {
      const d = item.data;
      if (d.meleeId === 'knife') {
        if (this.weapons[2] && this.weapons[2].id === 'knife') return false;
        this.weapons[2] = { id: 'knife', mag: Infinity, name: 'Dao' };
        return true;
      }
      if (d.grenadeType) {
        const gt = d.grenadeType;
        const maxG = 4 * this.bagLevel;
        if ((this.grenades[gt] || 0) >= maxG) return false;
        this.grenades[gt] = Math.min(maxG, (this.grenades[gt] || 0) + (d.count || 1));
        if (this.grenadeCount === 0) this.grenadeType = gt;
        return true;
      }
      if (d.armor !== undefined && (d.level > this.armorLevel || (d.level === this.armorLevel && this.armor < d.armor))) {
        this.armor = d.armor;
        this.maxArmor = d.armor;
        this.armorLevel = d.level;
        return true;
      }
      if (d.helmet !== undefined && (d.level > this.helmetLevel || (d.level === this.helmetLevel && this.helmet < d.helmet))) {
        this.helmet = d.helmet;
        this.maxHelmet = d.helmet;
        this.helmetLevel = d.level;
        return true;
      }
      if (d.scopeMult !== undefined && d.scopeMult > this.scopeMult) {
        this.scopeMult = d.scopeMult;
        this.scopeLabel = d.scopeLabel || '2x';
        return true;
      }
      if (d.bagLevel !== undefined && d.bagLevel > this.bagLevel) {
        this.bagLevel = d.bagLevel;
        for (const at in this.baseMaxAmmo) {
          this.maxAmmo[at] = Math.round(this.baseMaxAmmo[at] * this.bagLevel);
        }
        return true;
      }
      if (d.medType) {
        const maxM = d.medType === 'bandage' ? 10 : 5;
        if ((this.meds[d.medType] || 0) >= maxM) return false;
        this.meds[d.medType] = (this.meds[d.medType] || 0) + 1;
        return true;
      }
    }
    return false;
  }

  useMed(medType) {
    if (!this.alive || this.healing) return false;
    if ((this.meds[medType] || 0) <= 0) return false;

    if (medType === 'soda') {
      if (this.boost >= 100) return false;
      this.meds.soda--;
      this.healing = true;
      this.healTimer = 2.5;
      this.healMaxTime = 2.5;
      this.healItem = { name: 'Nước Tăng Lực', boost: true, boostAdd: 40 };
      return true;
    }

    if (this.hp >= this.maxHp) return false;
    this.meds[medType]--;
    this.reloading = false;
    this.reloadTimer = 0;
    const healAmt = medType === 'medkit' ? 100 : 15;
    const time = medType === 'medkit' ? 4.5 : 2.2;
    this.healing = true;
    this.healTimer = time;
    this.healMaxTime = time;
    this.healItem = { name: medType === 'medkit' ? 'Túi Cứu Thương' : 'Băng Gạc', heal: healAmt };
    return true;
  }

  useBestHeal() {
    if (this.hp < 50 && this.meds.medkit > 0) return this.useMed('medkit');
    if (this.hp < this.maxHp && this.meds.bandage > 0) return this.useMed('bandage');
    if (this.hp < this.maxHp && this.meds.medkit > 0) return this.useMed('medkit');
    if (this.meds.soda > 0) return this.useMed('soda');
    return false;
  }

  reload() {
    const w = this.currentWeapon;
    if (!w || !w.id || this.currentSlot >= 2) return;
    const wd = WEAPONS[w.id];
    if (!wd || !wd.ammoType) return;
    if (w.mag >= wd.magSize) return;
    if ((this.ammo[wd.ammoType] || 0) <= 0) return;
    if (this.reloading || this.healing) return;
    this.reloading = true;
    this.reloadTimer = wd.reloadTime;
    if (this.isLocal && typeof Sound !== 'undefined') Sound.playReload();
  }

  shoot(angle) {
    const w = this.currentWeapon;
    const wd = this.weaponDef;
    if (!w || !wd) return null;
    if (this.reloading || this.healing) return null;
    if (this.fireCooldown > 0) return null;

    if (wd.slot === 'melee') {
      this.fireCooldown = 1 / wd.fireRate;
      this.meleeSwing = 0.2;
      return { type: 'melee', damage: wd.damage, range: wd.range, angle, knockback: wd.knockback };
    }

    if (wd.slot === 'grenade') {
      if (this.grenadeCount <= 0) return null;
      this.grenades[this.grenadeType]--;
      this.fireCooldown = 0.7;
      const thrownType = this.grenadeType;
      if (this.grenades[this.grenadeType] <= 0) {
        if (!this.cycleGrenade()) {
          // Switch back to gun or melee if out of grenades
          this.currentSlot = this.weapons[0] ? 0 : (this.weapons[1] ? 1 : 2);
        }
      }
      return { type: 'grenade', grenadeType: thrownType };
    }

    if (!wd.ammoType) return null;
    if (w.mag <= 0) {
      this.reload();
      return null;
    }
    w.mag--;
    this.fireCooldown = 1 / wd.fireRate;

    const bullets = [];
    for (let p = 0; p < wd.pellets; p++) {
      const spread = (Math.random() - 0.5) * wd.spread * 2;
      bullets.push({
        angle: angle + spread,
        weaponId: w.id,
        damage: wd.damage,
      });
    }
    return { type: 'shoot', bullets, sound: wd.sound };
  }

  takeDamage(dmg, source = null, bypassArmor = false) {
    if (!this.alive) return 0;
    let effective = dmg;

    if (!bypassArmor) {
      const isHeadshot = Math.random() < 0.15;
      if (!isHeadshot && this.armor > 0) {
        const armorAbsorb = [0, 0.25, 0.42, 0.58][this.armorLevel] || 0;
        effective = dmg * (1 - armorAbsorb);
        this.armor = Math.max(0, this.armor - dmg * armorAbsorb * 0.6);
        if (this.armor <= 0) this.armorLevel = 0;
      } else if (isHeadshot && this.helmet > 0) {
        const helmetAbsorb = [0, 0.2, 0.35, 0.5][this.helmetLevel] || 0;
        effective = dmg * (1 - helmetAbsorb);
        this.helmet = Math.max(0, this.helmet - dmg * 0.25);
        if (this.helmet <= 0) this.helmetLevel = 0;
      }
    }

    this.hp = Math.max(0, this.hp - effective);
    this.damageTaken += effective;
    if (source && source !== this) source.damageDealt += effective;

    if (this.hp <= 0) {
      this.alive = false;
      this.deathTime = performance.now();
      if (source && source !== this) source.kills++;
    }
    return effective;
  }

  update(dt, map, input, particles = null) {
    if (!this.alive) return;

    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.meleeSwing > 0) this.meleeSwing = Math.max(0, this.meleeSwing - dt);

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloading = false;
        const w = this.currentWeapon;
        if (w && this.currentSlot <= 1) {
          const wd = WEAPONS[w.id];
          if (wd && wd.ammoType) {
            const need = wd.magSize - w.mag;
            const have = this.ammo[wd.ammoType] || 0;
            const give = Math.min(need, have);
            w.mag += give;
            this.ammo[wd.ammoType] -= give;
          }
        }
      }
    }

    if (this.healing && this.healItem) {
      this.healTimer -= dt;
      if (this.healTimer <= 0) {
        this.healing = false;
        const item = this.healItem;
        if (item.boost) {
          this.boost = Math.min(100, this.boost + (item.boostAdd || 35));
          this.boostTimer = 15;
        } else {
          this.hp = Math.min(this.maxHp, this.hp + item.heal);
        }
        this.healItem = null;
      }
    }

    if (this.boost > 0) {
      this.boostTimer -= dt;
      if (this.boostTimer <= 0) {
        this.boost = Math.max(0, this.boost - 4);
        this.boostTimer = this.boost > 0 ? 1 : 0;
      }
      this.hp = Math.min(this.maxHp, this.hp + dt * 2.2);
    }

    const frameScale = dt * 60;

    if (this.isLocal && input) {
      let mvx = 0, mvy = 0;
      if (input.up)    mvy -= 1;
      if (input.down)  mvy += 1;
      if (input.left)  mvx -= 1;
      if (input.right) mvx += 1;

      if (input.joyMoveX || input.joyMoveY) {
        mvx += input.joyMoveX;
        mvy += input.joyMoveY;
      }

      const len = Math.hypot(mvx, mvy);
      if (len > 1) { mvx /= len; mvy /= len; }

      const wd = this.weaponDef;
      let speed = C.PLAYER_SPEED * (wd.moveSpeed || 1.0);
      if (this.boost > 0) speed *= 1.12;
      if (this.healing) speed *= 0.55;
      if (this.inWater) speed *= 0.72;

      this.velX = mvx * speed;
      this.velY = mvy * speed;
    }

    const totalVx = (this.velX + this.kbVx) * frameScale;
    const totalVy = (this.velY + this.kbVy) * frameScale;
    this.kbVx *= 0.72;
    this.kbVy *= 0.72;

    let nx = this.x + totalVx;
    let ny = this.y + totalVy;

    if (!map.circleCollides(nx, this.y, C.PLAYER_RADIUS)) {
      this.x = nx;
    }
    if (!map.circleCollides(this.x, ny, C.PLAYER_RADIUS)) {
      this.y = ny;
    }

    this.x = Math.max(C.PLAYER_RADIUS, Math.min(C.MAP_W - C.PLAYER_RADIUS, this.x));
    this.y = Math.max(C.PLAYER_RADIUS, Math.min(C.MAP_H - C.PLAYER_RADIUS, this.y));

    this.inBush = map.inBush(this.x, this.y, C.PLAYER_RADIUS);
    this.inWater = map.inWater(this.x, this.y);

    if (this.inWater && particles && (Math.abs(this.velX) > 0.2 || Math.abs(this.velY) > 0.2)) {
      this.rippleTimer -= dt;
      if (this.rippleTimer <= 0) {
        particles.addRipple(this.x, this.y);
        this.rippleTimer = 0.22;
      }
    }
  }

  draw(ctx, isObscured = false) {
    if (!this.alive) return;
    ctx.save();
    ctx.translate(this.x, this.y);

    if (isObscured) ctx.globalAlpha = C.BUSH_ALPHA;

    // Water ring around feet
    if (this.inWater) {
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, C.PLAYER_RADIUS + 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(3, 4, C.PLAYER_RADIUS * 0.95, C.PLAYER_RADIUS * 0.75, 0, 0, Math.PI * 2);
    ctx.fill();

    // Backpack (behind body)
    if (this.bagLevel > 1) {
      ctx.save();
      ctx.rotate(this.angle);
      ctx.fillStyle = '#4e342e';
      ctx.strokeStyle = '#222';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-C.PLAYER_RADIUS - 6, -10, 10, 20, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Draw hands & weapon
    this._drawWeaponAndHands(ctx);

    // Body
    const bodyG = ctx.createRadialGradient(-4, -4, 2, 0, 0, C.PLAYER_RADIUS);
    bodyG.addColorStop(0, this._lighten(this.bodyColor, 26));
    bodyG.addColorStop(1, this.bodyColor);
    ctx.fillStyle = bodyG;
    ctx.beginPath();
    ctx.arc(0, 0, C.PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2d2d2d';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Armor vest outline
    if (this.armorLevel > 0) {
      const armColors = ['', '#95a5a6', '#2980b9', '#8e44ad'];
      ctx.strokeStyle = armColors[this.armorLevel] || '#95a5a6';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, C.PLAYER_RADIUS - 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Helmet cap
    if (this.helmetLevel > 0) {
      const helColors = ['', '#7f8c8d', '#2471a3', '#2c3e50'];
      ctx.save();
      ctx.rotate(this.angle);
      ctx.fillStyle = helColors[this.helmetLevel] || '#7f8c8d';
      ctx.beginPath();
      ctx.arc(-1, 0, C.PLAYER_RADIUS * 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    // Nameplate & HP bar above player
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(-26, -C.PLAYER_RADIUS - 21, 52, 13);
    ctx.fillStyle = this.isLocal ? '#f9ca24' : '#ffffff';
    ctx.font = 'bold 10px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.name.substring(0, 10), 0, -C.PLAYER_RADIUS - 14.5);

    const hpW = 44;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(-hpW / 2, -C.PLAYER_RADIUS - 7, hpW, 4);
    ctx.fillStyle = this.hp > 50 ? '#2ecc71' : this.hp > 25 ? '#f39c12' : '#e74c3c';
    ctx.fillRect(-hpW / 2, -C.PLAYER_RADIUS - 7, hpW * (this.hp / this.maxHp), 4);

    // Reload / heal progress bar
    if (this.reloading || this.healing) {
      const wd = this.weaponDef;
      const pct = this.reloading
        ? 1 - this.reloadTimer / (wd.reloadTime || 2)
        : 1 - this.healTimer / (this.healMaxTime || 2);
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillRect(-22, C.PLAYER_RADIUS + 6, 44, 5);
      ctx.fillStyle = this.reloading ? '#f9ca24' : '#2ecc71';
      ctx.fillRect(-22, C.PLAYER_RADIUS + 6, 44 * Math.max(0, Math.min(1, pct)), 5);
    }

    ctx.restore();
  }

  _drawWeaponAndHands(ctx) {
    const wd = this.weaponDef;
    const handR = 6.5;
    ctx.save();
    ctx.rotate(this.angle);

    if (wd.slot === 'gun') {
      const gunLen = wd.length || 30;
      const gunW = wd.width || 7;
      // Stock
      if (wd.hasStock) {
        ctx.fillStyle = wd.color || '#555';
        ctx.fillRect(C.PLAYER_RADIUS - 10, -gunW * 0.45, 14, gunW * 0.9);
      }
      // Barrel
      ctx.fillStyle = wd.barrelColor || wd.color || '#333';
      ctx.fillRect(C.PLAYER_RADIUS - 2, -gunW / 2, gunLen, gunW);
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 1;
      ctx.strokeRect(C.PLAYER_RADIUS - 2, -gunW / 2, gunLen, gunW);

      // Sniper scope detail
      if (wd.isSniper) {
        ctx.fillStyle = '#111';
        ctx.fillRect(C.PLAYER_RADIUS + 6, -4, 14, 8);
      }

      // Trigger hand
      ctx.fillStyle = this.handColor;
      ctx.beginPath();
      ctx.arc(C.PLAYER_RADIUS + 4, 7, handR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#222';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Support hand
      const supportX = gunLen > 28 ? C.PLAYER_RADIUS + gunLen * 0.48 : C.PLAYER_RADIUS + 6;
      const supportY = gunLen > 28 ? -6 : -6;
      ctx.beginPath();
      ctx.arc(supportX, supportY, handR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (wd.slot === 'grenade') {
      ctx.fillStyle = this.handColor;
      ctx.beginPath();
      ctx.arc(C.PLAYER_RADIUS + 2, 9, handR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#222'; ctx.lineWidth = 1.5; ctx.stroke();

      ctx.beginPath();
      ctx.arc(C.PLAYER_RADIUS - 1, -9, handR, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();

      ctx.fillStyle = this.grenadeType === 'frag' ? '#2e7d32' : '#90a4ae';
      ctx.beginPath();
      ctx.arc(C.PLAYER_RADIUS + 8, 9, 5.5, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    } else {
      // Melee (fists or knife)
      const punch = this.meleeSwing > 0 ? Math.sin((this.meleeSwing / 0.2) * Math.PI) * 14 : 0;
      ctx.fillStyle = this.handColor;

      // Right hand (punches forward)
      ctx.beginPath();
      ctx.arc(C.PLAYER_RADIUS + 1 + punch, 10, handR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#222'; ctx.lineWidth = 1.5; ctx.stroke();

      if (this.currentWeapon && this.currentWeapon.id === 'knife') {
        ctx.fillStyle = '#dfe6e9';
        ctx.beginPath();
        ctx.moveTo(C.PLAYER_RADIUS + 6 + punch, 8);
        ctx.lineTo(C.PLAYER_RADIUS + 22 + punch, 10);
        ctx.lineTo(C.PLAYER_RADIUS + 6 + punch, 13);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Left hand
      ctx.fillStyle = this.handColor;
      ctx.beginPath();
      ctx.arc(C.PLAYER_RADIUS + 1, -10, handR, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }

    ctx.restore();
  }

  _lighten(hex, amount) {
    if (!hex || !hex.startsWith('#')) return hex || '#f8c291';
    const num = parseInt(hex.replace('#', ''), 16);
    const r = Math.min(255, (num >> 16) + amount);
    const g = Math.min(255, ((num >> 8) & 0xff) + amount);
    const b = Math.min(255, (num & 0xff) + amount);
    return `rgb(${r},${g},${b})`;
  }

  serialize() {
    return {
      id: this.id,
      name: this.name,
      x: this.x,
      y: this.y,
      angle: this.angle,
      hp: this.hp,
      armor: this.armor,
      maxArmor: this.maxArmor,
      armorLevel: this.armorLevel,
      helmet: this.helmet,
      helmetLevel: this.helmetLevel,
      bagLevel: this.bagLevel,
      alive: this.alive,
      currentSlot: this.currentSlot,
      weapons: this.weapons,
      grenadeType: this.grenadeType,
      grenades: this.grenades,
      kills: this.kills,
      boost: this.boost,
      reloading: this.reloading,
      healing: this.healing,
    };
  }

  applyState(state) {
    if (!state) return;
    if (state.name) this.name = state.name;
    this.x = state.x;
    this.y = state.y;
    this.angle = state.angle;
    this.hp = state.hp;
    this.armor = state.armor || 0;
    this.maxArmor = state.maxArmor || 0;
    this.armorLevel = state.armorLevel || 0;
    this.helmet = state.helmet || 0;
    this.helmetLevel = state.helmetLevel || 0;
    this.bagLevel = state.bagLevel || 1;
    this.alive = state.alive;
    this.currentSlot = state.currentSlot;
    this.weapons = state.weapons || this.weapons;
    this.grenadeType = state.grenadeType || 'frag';
    this.grenades = state.grenades || this.grenades;
    this.kills = state.kills || 0;
    this.boost = state.boost || 0;
    this.reloading = !!state.reloading;
    this.healing = !!state.healing;
  }
}
