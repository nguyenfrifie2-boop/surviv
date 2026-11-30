// ===== BOT.JS =====
class Bot extends Player {
  constructor(id, name) {
    super(id, name, false, C.COL.BOT_BODY);
    this.handColor = C.COL.BOT_HAND;
    this.bodyColor = C.COL.BOT_BODY;
    this.isBot = true;

    this.aiState = 'loot';
    this.wanderTarget = null;
    this.wanderTimer = 0;
    this.sightRange = 360;
    this.reactionTimer = 0;
    this.aimError = 0.11;
    this.lootSearchTimer = 0;
    this.dodgeTimer = 0;
    this.dodgeDir = 1;
    this.memory = { lastKnownX: 0, lastKnownY: 0, lostTimer: 0 };
  }

  _steerAroundObstacles(map, desiredAngle) {
    const testAngles = [0, 0.55, -0.55, 1.1, -1.1, 1.65, -1.65];
    for (const offset of testAngles) {
      const a = desiredAngle + offset;
      const px = this.x + Math.cos(a) * (C.PLAYER_RADIUS + 26);
      const py = this.y + Math.sin(a) * (C.PLAYER_RADIUS + 26);
      if (!map.circleCollides(px, py, C.PLAYER_RADIUS)) {
        return a;
      }
    }
    return desiredAngle + Math.PI;
  }

  updateAI(dt, map, players, zone) {
    if (!this.alive) return [];

    this.reactionTimer -= dt;
    this.lootSearchTimer -= dt;
    this.wanderTimer -= dt;
    this.dodgeTimer -= dt;

    const actions = [];

    // Find nearest enemy (accounting for bush/smoke slightly)
    let nearest = null;
    let nearestDist = Infinity;
    for (const p of players) {
      if (!p || !p.alive || p.id === this.id) continue;
      const d = Math.hypot(p.x - this.x, p.y - this.y);
      const effectiveSight = p.inBush ? this.sightRange * 0.55 : this.sightRange;
      if (d < effectiveSight && d < nearestDist) {
        nearestDist = d;
        nearest = p;
      }
    }

    // Check zone danger
    let outsideZone = false;
    if (zone && zone.r > 0) {
      const zd = Math.hypot(this.x - zone.cx, this.y - zone.cy);
      if (zd > zone.r * 0.86) outsideZone = true;
    }

    const hasPrimaryGun = Boolean(this.weapons[0] || this.weapons[1]);

    if (outsideZone) {
      this.aiState = 'zone';
    } else if (nearest) {
      this.memory.lastKnownX = nearest.x;
      this.memory.lastKnownY = nearest.y;
      this.memory.lostTimer = 3.0;
      if (this.hp < 35 && ((this.meds.bandage || 0) > 0 || (this.meds.medkit || 0) > 0)) {
        this.aiState = 'flee';
      } else {
        this.aiState = 'fight';
      }
    } else if (this.memory.lostTimer > 0) {
      this.memory.lostTimer -= dt;
      this.aiState = 'chase';
    } else if (!hasPrimaryGun || this.lootSearchTimer <= 0) {
      this.aiState = 'loot';
      this.lootSearchTimer = 1.2;
    } else {
      this.aiState = 'wander';
    }

    // Use healing when safe or low HP
    if (this.hp < 55 && !this.healing) {
      this.useBestHeal();
    }

    // Auto pick best gun slot with ammo
    if (!this.reloading && !this.healing) {
      let chosen = 2; // fallback melee
      for (let s = 0; s <= 1; s++) {
        const w = this.weapons[s];
        if (!w) continue;
        const wd = WEAPONS[w.id];
        if (w.mag > 0 || (wd && wd.ammoType && (this.ammo[wd.ammoType] || 0) > 0)) {
          chosen = s;
          break;
        }
      }
      this.currentSlot = chosen;
    }

    const wd = this.weaponDef;
    const w = this.currentWeapon;
    if (w && wd.ammoType && w.mag === 0 && !this.reloading) {
      this.reload();
    }

    let mvx = 0, mvy = 0;

    switch (this.aiState) {
      case 'zone': {
        const a = Math.atan2(zone.cy - this.y, zone.cx - this.x);
        const steered = this._steerAroundObstacles(map, a);
        mvx = Math.cos(steered);
        mvy = Math.sin(steered);
        this.angle = steered;
        // Still shoot back if enemy spotted while running to zone
        if (nearest && this.reactionTimer <= 0) {
          this.angle = Math.atan2(nearest.y - this.y, nearest.x - this.x);
          const shotResult = this.shoot(this.angle);
          if (shotResult) {
            actions.push({ type: 'aiShoot', result: shotResult });
            this.reactionTimer = 0.14 + Math.random() * 0.2;
          }
        }
        break;
      }

      case 'fight':
      case 'chase': {
        const tx = this.aiState === 'fight' ? nearest.x : this.memory.lastKnownX;
        const ty = this.aiState === 'fight' ? nearest.y : this.memory.lastKnownY;
        const dist = Math.hypot(tx - this.x, ty - this.y);
        const angleToTarget = Math.atan2(ty - this.y, tx - this.x);

        const targetAngle = angleToTarget + (Math.random() - 0.5) * this.aimError * 2;
        this.angle = targetAngle;

        if (this.dodgeTimer <= 0) {
          this.dodgeDir = Math.random() < 0.5 ? -1 : 1;
          this.dodgeTimer = 0.5 + Math.random() * 0.7;
        }

        const preferDist = wd.isSniper ? 350 : (wd.slot === 'melee' ? 28 : 175);
        let moveAngle = angleToTarget;
        if (dist > preferDist + 30) {
          moveAngle = angleToTarget + this.dodgeDir * 0.4;
        } else if (dist < preferDist - 30) {
          moveAngle = angleToTarget + Math.PI + this.dodgeDir * 0.4;
        } else {
          moveAngle = angleToTarget + (Math.PI / 2) * this.dodgeDir;
        }
        const steered = this._steerAroundObstacles(map, moveAngle);
        mvx = Math.cos(steered);
        mvy = Math.sin(steered);

        if (this.aiState === 'fight' && this.reactionTimer <= 0) {
          const shotResult = this.shoot(this.angle);
          if (shotResult) {
            actions.push({ type: 'aiShoot', result: shotResult });
            this.reactionTimer = 0.12 + Math.random() * 0.22;
          }
        }
        break;
      }

      case 'loot': {
        let nearLoot = null;
        let nearLootDist = Infinity;
        for (const loot of (window._gameMapLoots || [])) {
          const d = Math.hypot(loot.x - this.x, loot.y - this.y);
          if (d < 450 && d < nearLootDist) {
            nearLootDist = d;
            nearLoot = loot;
          }
        }
        if (nearLoot) {
          const a = Math.atan2(nearLoot.y - this.y, nearLoot.x - this.x);
          const steered = this._steerAroundObstacles(map, a);
          mvx = Math.cos(steered);
          mvy = Math.sin(steered);
          this.angle = steered;
          if (nearLootDist < 55) {
            actions.push({ type: 'aiPickup', lootId: nearLoot.id });
          }
        } else {
          let nearBox = null;
          let nearBoxDist = Infinity;
          for (const obj of (window._gameMapObjects || [])) {
            if (!obj.destructible) continue;
            const cx = obj.x + (obj.w || 0) / 2;
            const cy = obj.y + (obj.h || 0) / 2;
            const d = Math.hypot(cx - this.x, cy - this.y);
            if (d < nearBoxDist) {
              nearBoxDist = d;
              nearBox = { cx, cy };
            }
          }
          if (nearBox) {
            const a = Math.atan2(nearBox.cy - this.y, nearBox.cx - this.x);
            const steered = this._steerAroundObstacles(map, a);
            mvx = Math.cos(steered);
            mvy = Math.sin(steered);
            this.angle = a;
            if (nearBoxDist < 68) {
              const shotResult = this.shoot(this.angle);
              if (shotResult) actions.push({ type: 'aiShoot', result: shotResult });
            }
          } else {
            this.aiState = 'wander';
          }
        }
        break;
      }

      case 'flee': {
        if (nearest) {
          const a = Math.atan2(this.y - nearest.y, this.x - nearest.x);
          const steered = this._steerAroundObstacles(map, a);
          mvx = Math.cos(steered);
          mvy = Math.sin(steered);
          this.angle = Math.atan2(nearest.y - this.y, nearest.x - this.x);
        }
        break;
      }

      case 'wander':
      default: {
        if (!this.wanderTarget || this.wanderTimer <= 0) {
          this.wanderTarget = map.findSpawn();
          this.wanderTimer = 2.5 + Math.random() * 2.5;
        }
        const wdx = this.wanderTarget.x - this.x;
        const wdy = this.wanderTarget.y - this.y;
        const dist = Math.hypot(wdx, wdy);
        if (dist > 24) {
          const a = Math.atan2(wdy, wdx);
          const steered = this._steerAroundObstacles(map, a);
          mvx = Math.cos(steered);
          mvy = Math.sin(steered);
          this.angle = steered;
        }
        break;
      }
    }

    const mLen = Math.hypot(mvx, mvy);
    if (mLen > 0) { mvx /= mLen; mvy /= mLen; }

    let speed = C.PLAYER_SPEED * (wd.moveSpeed || 1.0) * 0.92;
    if (this.inWater) speed *= 0.72;
    this.velX = mvx * speed;
    this.velY = mvy * speed;

    return actions;
  }
}
