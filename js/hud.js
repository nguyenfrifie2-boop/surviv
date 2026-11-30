// ===== HUD.JS =====
const HUD = {
  update(localPlayer, zoneState, allPlayers = []) {
    if (!localPlayer) return;

    // Alive count
    const aliveCount = allPlayers.filter(p => p && p.alive).length;
    const aliveEl = document.getElementById('alive-count');
    if (aliveEl) aliveEl.textContent = `👥 Còn sống: ${aliveCount}`;

    // HP
    const hpPct = Math.max(0, (localPlayer.hp / localPlayer.maxHp) * 100);
    document.getElementById('hp-bar').style.width = hpPct + '%';
    document.getElementById('hp-text').textContent = Math.ceil(localPlayer.hp);

    // Armor
    const arPct = localPlayer.maxArmor > 0 ? (localPlayer.armor / localPlayer.maxArmor) * 100 : 0;
    document.getElementById('armor-bar').style.width = arPct + '%';
    document.getElementById('armor-text').textContent = Math.round(localPlayer.armor);

    // Boost
    document.getElementById('boost-bar').style.width = (localPlayer.boost || 0) + '%';

    // Gear badges
    const eqArmor = document.getElementById('eq-armor');
    const eqHelmet = document.getElementById('eq-helmet');
    const eqBag = document.getElementById('eq-bag');
    const eqScope = document.getElementById('eq-scope');
    if (eqArmor) eqArmor.textContent = `🦺${localPlayer.armorLevel > 0 ? 'C' + localPlayer.armorLevel : '-'}`;
    if (eqHelmet) eqHelmet.textContent = `⛑️${localPlayer.helmetLevel > 0 ? 'C' + localPlayer.helmetLevel : '-'}`;
    if (eqBag) eqBag.textContent = `🎒${localPlayer.bagLevel > 1 ? 'C' + localPlayer.bagLevel : '1'}`;
    if (eqScope) eqScope.textContent = `🔭${localPlayer.scopeLabel || '1x'}`;

    // Weapon slots (0,1 = primary guns, 2 = melee, 3 = grenade)
    for (let i = 0; i < 4; i++) {
      const slot = document.getElementById('slot-' + i);
      const icon = document.getElementById('slot-icon-' + i);
      const name = document.getElementById('slot-name-' + i);
      const ammo = document.getElementById('slot-ammo-' + i);

      slot.classList.toggle('active', localPlayer.currentSlot === i);

      if (i === 3) {
        const gt = localPlayer.grenadeType;
        icon.textContent = gt === 'smoke' ? '💨' : '💣';
        name.textContent = gt === 'smoke' ? 'Khói' : 'Lựu Đạn';
        const cnt = localPlayer.grenades[gt] || 0;
        const otherCnt = localPlayer.grenades[gt === 'frag' ? 'smoke' : 'frag'] || 0;
        ammo.textContent = cnt > 0 ? `×${cnt}${otherCnt > 0 ? ' (G)' : ''}` : (otherCnt > 0 ? `×${otherCnt}` : '0');
        slot.classList.toggle('empty', localPlayer.totalGrenades <= 0);
        continue;
      }

      const w = localPlayer.weapons[i];
      if (w) {
        slot.classList.remove('empty');
        const wd = WEAPONS[w.id];
        icon.textContent = wd ? (wd.emoji || '🔫') : '—';
        name.textContent = w.name || '—';
        if (wd && wd.ammoType) {
          const reloading = localPlayer.reloading && localPlayer.currentSlot === i;
          ammo.textContent = reloading ? '♻️ Nạp...' : `${w.mag}/${localPlayer.ammo[wd.ammoType] || 0}`;
          ammo.style.color = w.mag === 0 ? '#e74c3c' : '#f9ca24';
        } else {
          ammo.textContent = '';
        }
      } else {
        slot.classList.add('empty');
        icon.textContent = '—';
        name.textContent = 'Trống';
        ammo.textContent = '';
      }
    }

    // Consumables counts
    const bdEl = document.getElementById('med-bandage-cnt');
    const mkEl = document.getElementById('med-medkit-cnt');
    const sdEl = document.getElementById('med-soda-cnt');
    if (bdEl) bdEl.textContent = localPlayer.meds.bandage || 0;
    if (mkEl) mkEl.textContent = localPlayer.meds.medkit || 0;
    if (sdEl) sdEl.textContent = localPlayer.meds.soda || 0;

    // Ammo counts
    document.getElementById('ammo-9mm').textContent = localPlayer.ammo['9mm'] || 0;
    document.getElementById('ammo-762').textContent = localPlayer.ammo['7.62'] || 0;
    document.getElementById('ammo-556').textContent = localPlayer.ammo['5.56'] || 0;
    document.getElementById('ammo-12g').textContent = localPlayer.ammo['12g'] || 0;

    // Zone timer
    if (zoneState) {
      const zt = document.getElementById('zone-timer');
      if (zoneState.shrinking) {
        zt.textContent = `🔴 Bo đang thu: ${Math.max(0, Math.ceil(zoneState.phaseTimer))}s`;
        zt.style.color = '#ff6b6b';
      } else if (zoneState.waiting) {
        zt.textContent = `⏱️ Bo tiếp theo: ${Math.max(0, Math.ceil(zoneState.phaseTimer))}s`;
        zt.style.color = '#f9ca24';
      } else {
        zt.textContent = '';
      }
    }

    // Action progress indicator (reload or heal)
    const ri = document.getElementById('reload-indicator');
    if (ri) {
      if (localPlayer.reloading) {
        const wd = localPlayer.weaponDef;
        const pct = Math.min(100, Math.max(0, Math.floor((1 - localPlayer.reloadTimer / (wd.reloadTime || 2)) * 100)));
        ri.style.opacity = '1';
        ri.textContent = `🔄 Đang nạp đạn... ${pct}%`;
      } else if (localPlayer.healing && localPlayer.healItem) {
        const pct = Math.min(100, Math.max(0, Math.floor((1 - localPlayer.healTimer / (localPlayer.healMaxTime || 2)) * 100)));
        ri.style.opacity = '1';
        ri.textContent = `💊 ${localPlayer.healItem.name}... ${pct}%`;
      } else {
        ri.style.opacity = '0';
      }
    }
  },

  addKillFeed(text, color = '#fff') {
    const feed = document.getElementById('killfeed');
    if (!feed) return;
    const entry = document.createElement('div');
    entry.className = 'kf-entry';
    const span = document.createElement('span');
    span.style.color = color;
    span.textContent = text;
    entry.appendChild(span);
    feed.prepend(entry);
    setTimeout(() => entry.remove(), 4500);
    while (feed.children.length > 5) feed.lastChild.remove();
  },

  showZoneWarning(show) {
    const el = document.getElementById('zone-warning');
    if (!el) return;
    if (show) {
      el.textContent = '⚠️ BẠN ĐANG ĐỨNG NGOÀI VÒNG BO!';
      el.style.opacity = '1';
    } else {
      el.style.opacity = '0';
    }
  },

  showInteractPrompt(text) {
    const el = document.getElementById('interact-prompt');
    if (!el) return;
    if (text) {
      el.style.display = 'block';
      document.getElementById('interact-text').textContent = text;
    } else {
      el.style.display = 'none';
    }
  },

  drawMinimap(mapData, localPlayer, remotePlayers, zone) {
    const canvas = document.getElementById('minimap-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const sx = W / C.MAP_W, sy = H / C.MAP_H;
    ctx.clearRect(0, 0, W, H);

    ctx.fillStyle = '#537d32';
    ctx.fillRect(0, 0, W, H);

    for (const obj of mapData.objects) {
      ctx.save();
      switch (obj.type) {
        case 'water':
          ctx.fillStyle = '#2b7ea1';
          ctx.beginPath();
          ctx.ellipse(obj.x * sx, obj.y * sy, obj.rx * sx, obj.ry * sy, obj.angle || 0, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'rock':
          ctx.fillStyle = '#7f8c8d';
          ctx.beginPath();
          ctx.arc(obj.x * sx, obj.y * sy, Math.max(1.5, obj.r * sx), 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'tree':
          ctx.fillStyle = '#2e7d32';
          ctx.beginPath();
          ctx.arc(obj.x * sx, obj.y * sy, Math.max(1.5, obj.r * sx * 0.8), 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'wall':
        case 'floor':
          ctx.fillStyle = obj.type === 'wall' ? '#6e5a44' : '#c5b084';
          if (obj.w && obj.h) ctx.fillRect(obj.x * sx, obj.y * sy, obj.w * sx, obj.h * sy);
          break;
      }
      ctx.restore();
    }

    if (zone && zone.r > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      ctx.arc(zone.cx * sx, zone.cy * sy, zone.r * sx, 0, Math.PI * 2, true);
      ctx.fillStyle = 'rgba(220,20,60,0.28)';
      ctx.fill('evenodd');

      ctx.strokeStyle = 'rgba(255,70,70,0.9)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(zone.cx * sx, zone.cy * sy, zone.r * sx, 0, Math.PI * 2);
      ctx.stroke();

      if (zone.targetR > 0 && zone.targetR < zone.r) {
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(zone.targetX * sx, zone.targetY * sy, zone.targetR * sx, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    for (const loot of mapData.lootDrops) {
      if (loot.type === 'gun') {
        ctx.fillStyle = '#f9ca24';
        ctx.fillRect(loot.x * sx - 1, loot.y * sy - 1, 2.5, 2.5);
      }
    }

    if (localPlayer && localPlayer.alive) {
      ctx.fillStyle = '#f9ca24';
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(localPlayer.x * sx, localPlayer.y * sy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.translate(localPlayer.x * sx, localPlayer.y * sy);
      ctx.rotate(localPlayer.angle);
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(6, 0); ctx.lineTo(2, -2.5); ctx.lineTo(2, 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  },

  drawFullMap(mapData, localPlayer, remotePlayers, zone) {
    const canvas = document.getElementById('map-canvas');
    if (!canvas) return;
    const size = Math.min(window.innerWidth * 0.76, window.innerHeight * 0.76);
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const sx = size / C.MAP_W, sy = size / C.MAP_H;

    ctx.fillStyle = '#609339';
    ctx.fillRect(0, 0, size, size);

    for (const obj of mapData.objects) {
      ctx.save();
      switch (obj.type) {
        case 'water':
          ctx.fillStyle = '#2b7ea1';
          ctx.beginPath();
          ctx.ellipse(obj.x * sx, obj.y * sy, obj.rx * sx, obj.ry * sy, obj.angle || 0, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'rock':
          ctx.fillStyle = '#7f8c8d';
          ctx.beginPath();
          ctx.arc(obj.x * sx, obj.y * sy, Math.max(3, obj.r * sx), 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'tree':
          ctx.fillStyle = '#2e7d32';
          ctx.beginPath();
          ctx.arc(obj.x * sx, obj.y * sy, Math.max(3, obj.r * sx), 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'wall':
          ctx.fillStyle = '#6e5a44';
          if (obj.w && obj.h) ctx.fillRect(obj.x * sx, obj.y * sy, obj.w * sx, obj.h * sy);
          break;
        case 'floor':
          ctx.fillStyle = '#c5b084';
          if (obj.w && obj.h) ctx.fillRect(obj.x * sx, obj.y * sy, obj.w * sx, obj.h * sy);
          break;
        case 'supply':
          ctx.fillStyle = '#1565c0';
          ctx.fillRect(obj.x * sx, obj.y * sy, obj.w * sx, obj.h * sy);
          break;
      }
      ctx.restore();
    }

    if (zone && zone.r > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, size, size);
      ctx.arc(zone.cx * sx, zone.cy * sy, zone.r * sx, 0, Math.PI * 2, true);
      ctx.fillStyle = 'rgba(220,20,60,0.25)';
      ctx.fill('evenodd');

      ctx.strokeStyle = '#e74c3c';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(zone.cx * sx, zone.cy * sy, zone.r * sx, 0, Math.PI * 2);
      ctx.stroke();

      if (zone.targetR > 0) {
        ctx.strokeStyle = '#ffffffaa';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(zone.targetX * sx, zone.targetY * sy, zone.targetR * sx, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    if (localPlayer) {
      ctx.fillStyle = '#f9ca24';
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(localPlayer.x * sx, localPlayer.y * sy, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(localPlayer.name || 'Bạn', localPlayer.x * sx, localPlayer.y * sy - 12);
    }
  },

  flashDamage() {
    let el = document.getElementById('damage-flash');
    if (!el) return;
    el.style.background = 'rgba(235,77,75,0.38)';
    setTimeout(() => { el.style.background = 'rgba(235,77,75,0)'; }, 120);
  },

  showGameOver(won, stats) {
    const screen = document.getElementById('gameover-screen');
    const title = document.getElementById('gameover-title');
    const subtitle = document.getElementById('gameover-subtitle');
    const statsEl = document.getElementById('gameover-stats');

    if (won) {
      title.textContent = '🏆 CHIẾN THẮNG!';
      title.className = 'gameover-title win';
      subtitle.textContent = '🍗 Winner Winner Chicken Dinner!';
    } else {
      title.textContent = '💀 BẠN ĐÃ BỊ HẠ GỤC';
      title.className = 'gameover-title lose';
      subtitle.textContent = 'Chúc bạn may mắn lần sau!';
    }

    statsEl.innerHTML = `
      <div>🎯 Số mạng hạ gục: <strong>${stats.kills}</strong></div>
      <div>⚔️ Sát thương gây ra: <strong>${Math.round(stats.damageDealt)}</strong></div>
      <div>🩸 Sát thương nhận: <strong>${Math.round(stats.damageTaken)}</strong></div>
      <div>⏱️ Thời gian sinh tồn: <strong>${stats.surviveTime}s</strong></div>
    `;

    screen.style.display = 'flex';
  },
};
