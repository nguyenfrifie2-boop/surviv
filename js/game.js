// ===== GAME.JS - Main Orchestrator =====
const Game = (() => {
  let renderer, map, particles, input, net;
  let localPlayer = null;
  let remotePlayers = []; // remote peer + optional bot
  let bullets = [];
  let isHost = true;
  let isMobile = false;
  let botEnabled = true;
  let bot = null;
  let gameStarted = false;
  let gameOver = false;
  let startTime = 0;

  let zone = {
    cx: C.MAP_W / 2, cy: C.MAP_H / 2,
    r: C.MAP_W * 0.75,
    startCX: C.MAP_W / 2, startCY: C.MAP_H / 2, startR: C.MAP_W * 0.75,
    targetX: C.MAP_W / 2, targetY: C.MAP_H / 2, targetR: C.MAP_W * 0.75,
    phaseIndex: -1, phaseTimer: 25,
    shrinking: false, waiting: true, damage: 0,
  };
  let zoneDamageTimer = 0;
  let syncTimer = 0;
  let lastUpdateTime = 0;

  window._gameMapLoots = null;
  window._gameMapObjects = null;

  // ---- Public UI / Input Actions ----
  function switchWeapon(slot) {
    if (!localPlayer || !localPlayer.alive) return;
    localPlayer.switchWeapon(slot);
    sendNetEvent({ type: 'switchWeapon', slot: localPlayer.currentSlot, grenadeType: localPlayer.grenadeType });
  }

  function reloadWeapon() {
    if (!localPlayer || !localPlayer.alive) return;
    localPlayer.reload();
  }

  function interact() {
    if (!localPlayer || !localPlayer.alive) return;
    _tryPickup(localPlayer);
  }

  function cycleMobile() {
    if (!localPlayer || !localPlayer.alive) return;
    const order = [0, 1, 2, 3].filter(s =>
      (s <= 1 && localPlayer.weapons[s]) || s === 2 || (s === 3 && localPlayer.totalGrenades > 0)
    );
    const idx = order.indexOf(localPlayer.currentSlot);
    const next = order[(idx + 1) % order.length];
    switchWeapon(next);
  }

  function useMed(medType) {
    if (!localPlayer || !localPlayer.alive) return;
    localPlayer.useMed(medType);
  }

  function useHeal() {
    if (!localPlayer || !localPlayer.alive) return;
    localPlayer.useBestHeal();
  }

  function toggleMap() {
    const overlay = document.getElementById('map-overlay');
    if (!overlay) return;
    const visible = overlay.style.display !== 'none';
    overlay.style.display = visible ? 'none' : 'flex';
    if (!visible) HUD.drawFullMap(map, localPlayer, remotePlayers, zone);
    if (document.activeElement) document.activeElement.blur();
  }

  function toggleControlMode() {
    isMobile = !isMobile;
    if (input) input.setMobileMode(isMobile);
    const btn = document.getElementById('btn-toggle-mobile');
    if (btn) {
      btn.textContent = isMobile ? '🖥️' : '📱';
      btn.blur();
    }
  }

  function toggleMute() {
    const muted = Sound.toggleMute();
    const btn = document.getElementById('btn-toggle-sound');
    if (btn) {
      btn.textContent = muted ? '🔇' : '🔊';
      btn.blur();
    }
  }

  function onExplosion(x, y, radius, damage) {
    const allPlayers = [localPlayer, ...remotePlayers].filter(Boolean);
    for (const p of allPlayers) {
      if (!p || !p.alive) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < radius) {
        const dmg = damage * (1 - (d / radius) * 0.7);
        if (p === localPlayer) {
          const actual = p.takeDamage(dmg, null);
          HUD.flashDamage();
          particles.addFloatingText(p.x, p.y - 30, `-${Math.round(actual)}`, '#eb4d4b');
          if (!p.alive) _handlePlayerKilled(p, localPlayer);
        } else if (p.isBot && isHost) {
          const actual = p.takeDamage(dmg, localPlayer);
          particles.addFloatingText(p.x, p.y - 30, `-${Math.round(actual)}`, '#eb4d4b');
          if (!p.alive) _handlePlayerKilled(p, localPlayer);
        } else if (!p.isBot) {
          particles.addFloatingText(p.x, p.y - 30, `-${Math.round(dmg)}`, '#eb4d4b');
          sendNetEvent({ type: 'playerDamage', damage: dmg, attackerName: localPlayer.name });
        }
      }
    }
    sendNetEvent({ type: 'explosion', x, y, radius });
  }

  // ---- Lobby & Connection ----
  function initMenu() {
    isMobile = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (isMobile) {
      document.getElementById('mobile-mode').checked = true;
    }

    document.getElementById('btn-create').addEventListener('click', onCreateRoom);
    document.getElementById('btn-join').addEventListener('click', onJoinRoom);
    document.getElementById('room-code-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') onJoinRoom();
    });

    document.getElementById('hud-btn-copy').addEventListener('click', (e) => {
      const code = document.getElementById('hud-room-code').textContent;
      if (navigator.clipboard) {
        navigator.clipboard.writeText(code).then(() => {
          const btn = document.getElementById('hud-btn-copy');
          btn.textContent = '✅ Đã copy';
          setTimeout(() => { btn.textContent = '📋 Copy'; }, 1500);
        }).catch(() => {});
      }
      e.currentTarget.blur();
    });

    // Ensure HUD buttons never keep keyboard focus (so Space shoots instead of clicking button)
    document.getElementById('hud').addEventListener('click', (e) => {
      if (e.target.closest('button, .weapon-slot') && document.activeElement) {
        document.activeElement.blur();
      }
    });

    document.getElementById('mobile-mode').addEventListener('change', (e) => {
      isMobile = e.target.checked;
    });
    document.getElementById('bot-enabled').addEventListener('change', (e) => {
      botEnabled = e.target.checked;
    });
  }

  function _showLobbyError(msg) {
    const el = document.getElementById('lobby-error');
    if (!el) return;
    if (msg) {
      el.textContent = msg;
      el.style.display = 'block';
    } else {
      el.style.display = 'none';
    }
  }

  function onCreateRoom() {
    _showLobbyError(null);
    const name = document.getElementById('player-name').value.trim() || 'Chủ Phòng';
    botEnabled = document.getElementById('bot-enabled').checked;
    isMobile = document.getElementById('mobile-mode').checked;
    isHost = true;

    net = new Network();
    const initialCode = net.createRoom(
      (code) => {
        document.getElementById('hud-room-code').textContent = code;
        document.getElementById('hud-room-status').textContent = '⏳ Đang chờ người chơi 2 vào phòng...';
      },
      (errMsg) => {
        const st = document.getElementById('hud-room-status');
        if (st) st.textContent = `⚠️ P2P: ${errMsg} (Vẫn chơi được với Bot)`;
      }
    );

    // Host enters map immediately while waiting for player 2!
    startGame(name, true, Math.floor(Math.random() * 999999));

    const banner = document.getElementById('room-banner');
    banner.style.display = 'block';
    document.getElementById('hud-room-code').textContent = initialCode;
    document.getElementById('hud-room-status').textContent = '⏳ Đang mở phòng P2P & chờ người 2...';

    net.onConnected(() => {
      document.getElementById('hud-room-status').textContent = '✅ Người chơi 2 đã vào trận!';
      HUD.addKillFeed('👋 Người chơi 2 đã kết nối vào phòng!', '#2ecc71');
      setTimeout(() => {
        const b = document.getElementById('room-banner');
        if (b && net.connected) b.style.display = 'none';
      }, 3500);

      // Sync complete match state to Guest
      sendNetEvent({
        type: 'gameInit',
        mapSeed: map._seed,
        objects: map.objects.filter(o => o.destructible).map(o => ({ id: o.id, hp: o.hp })),
        destroyedIds: _getDestroyedIds(),
        lootDrops: map.lootDrops,
        playerState: localPlayer.serialize(),
        botState: bot ? bot.serialize() : null,
        botEnabled,
        zone,
      });
    });

    net.onDisconnected(() => {
      HUD.addKillFeed('⚠️ Người chơi 2 đã thoát phòng', '#e74c3c');
    });

    net.onMessage(onNetMessage);
  }

  function onJoinRoom() {
    _showLobbyError(null);
    const name = document.getElementById('player-name').value.trim() || 'Người Chơi 2';
    const code = document.getElementById('room-code-input').value.trim().toUpperCase();
    botEnabled = document.getElementById('bot-enabled').checked;
    isMobile = document.getElementById('mobile-mode').checked;
    isHost = false;

    if (!code || code.length < 4) {
      _showLobbyError('Vui lòng nhập mã phòng (4-6 ký tự)!');
      return;
    }

    showLoading('Đang kết nối tới phòng ' + code + '...');

    net = new Network();
    net.joinRoom(
      code,
      () => {
        hideLoading();
        startGame(name, false, 12345);
        HUD.addKillFeed('✅ Đã kết nối phòng ' + code + '!', '#2ecc71');
      },
      (errMsg) => {
        hideLoading();
        _showLobbyError('❌ ' + errMsg);
      }
    );

    net.onDisconnected(() => {
      HUD.addKillFeed('⚠️ Chủ phòng đã ngắt kết nối', '#e74c3c');
    });

    net.onMessage(onNetMessage);
  }

  function showLoading(text) {
    document.getElementById('loading-text').textContent = text;
    document.getElementById('loading-screen').style.display = 'flex';
  }

  function hideLoading() {
    document.getElementById('loading-screen').style.display = 'none';
  }

  // ---- Start Game ----
  function startGame(playerName, hostFlag, seed) {
    isHost = hostFlag;
    gameStarted = true;
    gameOver = false;
    startTime = Date.now();
    remotePlayers = [];
    bullets = [];
    bot = null;

    document.getElementById('menu-screen').style.display = 'none';
    document.getElementById('game-screen').style.display = 'block';
    hideLoading();

    map = new GameMap();
    map.generate(seed);
    window._gameMapLoots = map.lootDrops;
    window._gameMapObjects = map.objects;

    particles = new ParticleSystem();

    const canvas = document.getElementById('game-canvas');
    renderer = new Renderer(canvas);
    renderer.resize();
    window.addEventListener('resize', () => renderer.resize());

    // Spawn host top-left quadrant, guest bottom-right quadrant
    const spawn = isHost
      ? map.findSpawn(240, 850, 240, 850)
      : map.findSpawn(1650, 2260, 1650, 2260);

    localPlayer = new Player('local', playerName, true,
      isHost ? '#f8c291' : '#74b9ff');
    localPlayer.handColor = isHost ? '#f5b07a' : '#4a90e2';
    localPlayer.x = spawn.x;
    localPlayer.y = spawn.y;

    renderer.camX = localPlayer.x;
    renderer.camY = localPlayer.y;

    input = new InputManager();
    input.init(canvas, isMobile);
    input.setMobileMode(isMobile);
    const mobileBtn = document.getElementById('btn-toggle-mobile');
    if (mobileBtn) mobileBtn.textContent = isMobile ? '🖥️' : '📱';

    // Only Host spawns and simulates Bot AI (Guest receives Bot via gameInit/botUpdate)
    if (isHost && botEnabled) {
      _spawnBot();
    }

    zone = {
      cx: C.MAP_W / 2, cy: C.MAP_H / 2,
      r: C.MAP_W * 0.78,
      startCX: C.MAP_W / 2, startCY: C.MAP_H / 2, startR: C.MAP_W * 0.78,
      targetX: C.MAP_W / 2, targetY: C.MAP_H / 2, targetR: C.MAP_W * 0.78,
      phaseIndex: -1, phaseTimer: C.ZONE_PHASES[0].delay,
      shrinking: false, waiting: true, damage: 0,
    };

    lastUpdateTime = performance.now();
    requestAnimationFrame(_gameLoop);
  }

  function _spawnBot() {
    const spawnB = map.findSpawn(1000, 1900, 1000, 1900);
    bot = new Bot('bot1', 'Bot Tập Bắn');
    bot.x = spawnB.x;
    bot.y = spawnB.y;
    bot.ammo = { '9mm': 60, '7.62': 40, '5.56': 45, '12g': 20 };
    remotePlayers.push(bot);
  }

  function _getDestroyedIds() {
    const allIds = [];
    for (let i = 0; i < 32; i++) allIds.push('crate_' + i);
    for (let i = 0; i < 8; i++) allIds.push('supply_' + i);
    for (let i = 0; i < 7; i++) allIds.push('bldg_crate_' + i);
    const existing = new Set(map.objects.map(o => o.id));
    return allIds.filter(id => !existing.has(id));
  }

  // ---- Main Loop ----
  function _gameLoop(now) {
    if (!gameStarted) return;
    const dt = Math.min((now - lastUpdateTime) / 1000, 0.1);
    lastUpdateTime = now;

    _update(dt);
    _render(dt);

    requestAnimationFrame(_gameLoop);
  }

  function _update(dt) {
    if (gameOver) return;

    if (localPlayer && localPlayer.alive) {
      const worldMouse = renderer.screenToWorld(input.mouseX, input.mouseY);
      input.mouseWorldX = worldMouse.x;
      input.mouseWorldY = worldMouse.y;
      localPlayer.angle = input.computeAimAngle(localPlayer.x, localPlayer.y);

      if (input.weaponSlotJustPressed !== null) {
        switchWeapon(input.weaponSlotJustPressed);
      }
      if (input.grenadeCycleJustPressed) {
        if (localPlayer.cycleGrenade()) {
          HUD.addKillFeed(`Đổi sang ${WEAPONS[localPlayer.grenadeType].name}`, '#74b9ff');
        }
      }
      if (input.reloadJustPressed) reloadWeapon();
      if (input.interactJustPressed) interact();
      if (input.mapToggleJustPressed) toggleMap();
      if (input.medJustPressed) useMed(input.medJustPressed);
      if (input.healBestJustPressed) useHeal();

      if (input.fire || input.mobileFire) {
        _playerShoot(localPlayer);
      }
    }

    input.endFrame();

    if (localPlayer) {
      localPlayer.update(dt, map, input, particles);
    }

    // Host simulates Bot AI
    if (isHost && bot && bot.alive) {
      window._gameMapLoots = map.lootDrops;
      window._gameMapObjects = map.objects;
      const botActions = bot.updateAI(
        dt, map,
        [localPlayer, ...remotePlayers.filter(r => r !== bot)],
        zone
      );
      bot.update(dt, map, null, particles);
      _processBotActions(bot, botActions);
    }

    _updateBullets(dt);
    particles.update(dt, map);
    _updateZone(dt);
    _checkInteractPrompt();

    // Periodic P2P state sync (20 Hz)
    syncTimer += dt;
    if (syncTimer >= C.TICK_RATE / 1000) {
      syncTimer = 0;
      if (net && net.connected && localPlayer) {
        const pkt = {
          type: 'stateSync',
          player: localPlayer.serialize(),
        };
        if (isHost) {
          pkt.zone = zone;
          if (bot) pkt.bot = bot.serialize();
        }
        sendNetEvent(pkt);
      }
    }

    const allPlayers = [localPlayer, ...remotePlayers].filter(Boolean);
    HUD.update(localPlayer, zone, allPlayers);
    HUD.drawMinimap(map, localPlayer, remotePlayers, zone);

    _checkWinCondition();
  }

  function _playerShoot(player) {
    if (!player.alive) return;
    const wd = player.weaponDef;

    if (wd.slot === 'grenade') {
      const result = player.shoot(player.angle);
      if (!result) return;
      const tx = input.isMobile
        ? player.x + Math.cos(player.angle) * 200
        : input.mouseWorldX;
      const ty = input.isMobile
        ? player.y + Math.sin(player.angle) * 200
        : input.mouseWorldY;
      particles.addGrenade(player.x, player.y, tx, ty, result.grenadeType,
        WEAPONS[result.grenadeType]?.fuseTime || 2.4, 'local');
      sendNetEvent({
        type: 'grenade', x: player.x, y: player.y, tx, ty, grenadeType: result.grenadeType,
      });
      return;
    }

    const result = player.shoot(player.angle);
    if (!result) return;

    if (result.type === 'melee') {
      Sound.playShoot('melee', 1);
      _processMeleeHit(player, result);
      return;
    }

    if (result.type === 'shoot') {
      Sound.playShoot(result.sound || 'pistol', 1);
      const gunLen = player.weaponDef.length || 24;
      const mfX = player.x + Math.cos(player.angle) * (C.PLAYER_RADIUS + gunLen);
      const mfY = player.y + Math.sin(player.angle) * (C.PLAYER_RADIUS + gunLen);
      particles.addMuzzleFlash(mfX, mfY, player.angle);

      const weaponId = player.weapons[player.currentSlot]?.id;
      for (const b of result.bullets) {
        bullets.push(new Bullet(player.id, mfX, mfY, b.angle, weaponId));
      }
      sendNetEvent({
        type: 'shoot',
        shooterId: 'remote',
        x: mfX, y: mfY,
        angle: player.angle,
        weaponId,
        pellets: result.bullets,
      });
    }
  }

  function _processMeleeHit(attacker, result) {
    const all = [localPlayer, ...remotePlayers].filter(p => p && p !== attacker && p.alive);
    for (const p of all) {
      const dx = p.x - attacker.x;
      const dy = p.y - attacker.y;
      const dist = Math.hypot(dx, dy);
      if (dist < result.range + C.PLAYER_RADIUS) {
        Sound.playHit(p === localPlayer);
        particles.addBlood(p.x, p.y, 6);
        if (p === localPlayer) {
          const actual = p.takeDamage(result.damage, attacker);
          p.kbVx += (dx / Math.max(1, dist)) * result.knockback;
          p.kbVy += (dy / Math.max(1, dist)) * result.knockback;
          HUD.flashDamage();
          particles.addFloatingText(p.x, p.y - 30, `-${Math.round(actual)}`, '#eb4d4b');
          if (!p.alive) _handlePlayerKilled(p, attacker);
        } else if (p.isBot && isHost) {
          const actual = p.takeDamage(result.damage, attacker);
          p.kbVx += (dx / Math.max(1, dist)) * result.knockback;
          p.kbVy += (dy / Math.max(1, dist)) * result.knockback;
          particles.addFloatingText(p.x, p.y - 30, `-${Math.round(actual)}`, '#eb4d4b');
          if (!p.alive) _handlePlayerKilled(p, attacker);
        } else if (!p.isBot && attacker === localPlayer) {
          attacker.damageDealt += result.damage;
          particles.addFloatingText(p.x, p.y - 30, `-${Math.round(result.damage)}`, '#f9ca24');
          sendNetEvent({
            type: 'playerDamage',
            damage: result.damage,
            kbX: (dx / Math.max(1, dist)) * result.knockback,
            kbY: (dy / Math.max(1, dist)) * result.knockback,
            attackerName: attacker.name,
          });
        }
      }
    }

    // Melee damage to nearby crate/supply
    for (const obj of map.objects) {
      if (!obj.destructible) continue;
      const cx = obj.x + (obj.w || 0) / 2;
      const cy = obj.y + (obj.h || 0) / 2;
      if (Math.hypot(cx - attacker.x, cy - attacker.y) < result.range + 28) {
        _damageCrate(obj.id, result.damage * 0.65);
        break;
      }
    }
  }

  function _damageCrate(objId, dmg) {
    const obj = map.objects.find(o => o.id === objId);
    if (!obj || !obj.destructible) return;
    Sound.playHit(false);
    const drops = map.damageObject(objId, dmg);
    if (drops) {
      Sound.playCrateBreak();
      window._gameMapLoots = map.lootDrops;
      window._gameMapObjects = map.objects;
      sendNetEvent({ type: 'objectDestroyed', id: objId, drops });
    } else {
      sendNetEvent({ type: 'objectDamage', id: objId, hp: obj.hp });
    }
  }

  function _updateBullets(dt) {
    const allPlayers = [localPlayer, ...remotePlayers].filter(Boolean);
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      if (!b.alive) { bullets.splice(i, 1); continue; }

      const result = b.update(dt, map, allPlayers);

      if (!b.alive) {
        particles.addTracer(b.startX, b.startY, b.x, b.y, 'rgba(255,245,165,0.65)');

        if (result) {
          if (result.type === 'player') {
            const p = result.player;
            const attacker = _getPlayerById(b.ownerId);
            const isAuthoritativeBullet = (b.ownerId === 'local') || (isHost && b.ownerId === 'bot1');
            particles.addBlood(result.x, result.y, 7);
            Sound.playHit(p === localPlayer);

            if (isAuthoritativeBullet) {
              if (p === localPlayer) {
                const actual = p.takeDamage(b.damage, attacker);
                HUD.flashDamage();
                particles.addFloatingText(p.x, p.y - 30, `-${Math.round(actual)}`, '#eb4d4b');
                if (!p.alive) _handlePlayerKilled(p, attacker);
              } else if (p.isBot) {
                if (isHost) {
                  const actual = p.takeDamage(b.damage, attacker);
                  particles.addFloatingText(p.x, p.y - 30, `-${Math.round(actual)}`, '#eb4d4b');
                  if (!p.alive) _handlePlayerKilled(p, attacker);
                } else {
                  localPlayer.damageDealt += b.damage;
                  particles.addFloatingText(p.x, p.y - 30, `-${Math.round(b.damage)}`, '#f9ca24');
                  sendNetEvent({ type: 'botDamage', damage: b.damage, attackerName: localPlayer.name });
                }
              } else if (!p.isBot && b.ownerId === 'local') {
                localPlayer.damageDealt += b.damage;
                particles.addFloatingText(p.x, p.y - 30, `-${Math.round(b.damage)}`, '#f9ca24');
                sendNetEvent({ type: 'playerDamage', damage: b.damage, attackerName: localPlayer.name });
              }
            }
          } else if (result.type === 'object') {
            particles.addHitSparks(result.x, result.y, b.angle, 5, '#d4a015');
            if (result.obj.destructible && (b.ownerId === 'local' || (isHost && b.ownerId === 'bot1'))) {
              _damageCrate(result.obj.id, b.damage * 0.55);
            }
          }
        }
        bullets.splice(i, 1);
      }
    }
  }

  function _handlePlayerKilled(victim, attacker) {
    const killerName = attacker ? attacker.name : 'Vòng Bo';
    HUD.addKillFeed(`💀 ${killerName} đã hạ ${victim.name}`, '#eb4d4b');
    if (victim === localPlayer) {
      sendNetEvent({ type: 'playerDied', killerName });
    }
  }

  function _processBotActions(botEntity, actions) {
    for (const action of actions) {
      if (action.type === 'aiShoot') {
        const result = action.result;
        if (result.type === 'melee') {
          _processMeleeHit(botEntity, result);
        } else if (result.type === 'shoot') {
          const gunLen = botEntity.weaponDef.length || 24;
          const mfX = botEntity.x + Math.cos(botEntity.angle) * (C.PLAYER_RADIUS + gunLen);
          const mfY = botEntity.y + Math.sin(botEntity.angle) * (C.PLAYER_RADIUS + gunLen);
          particles.addMuzzleFlash(mfX, mfY, botEntity.angle);
          if (localPlayer) {
            const d = Math.hypot(botEntity.x - localPlayer.x, botEntity.y - localPlayer.y);
            Sound.playShoot(result.sound || 'pistol', Math.max(0, 1 - d / 900));
          }
          const weaponId = botEntity.weapons[botEntity.currentSlot]?.id || 'm9';
          if (result.bullets) {
            for (const b of result.bullets) {
              bullets.push(new Bullet(botEntity.id, mfX, mfY, b.angle, weaponId));
            }
            sendNetEvent({
              type: 'shoot',
              shooterId: 'bot1',
              x: mfX, y: mfY,
              angle: botEntity.angle,
              weaponId,
              pellets: result.bullets,
            });
          }
        }
      } else if (action.type === 'aiPickup') {
        const loot = map.lootDrops.find(l => l.id === action.lootId);
        if (loot && Math.hypot(loot.x - botEntity.x, loot.y - botEntity.y) < 65) {
          if (botEntity.pickupItem(loot)) {
            map.removeLoot(loot.id);
            window._gameMapLoots = map.lootDrops;
            sendNetEvent({ type: 'lootPickup', lootId: loot.id });
          }
        }
      }
    }
  }

  function _checkInteractPrompt() {
    if (!localPlayer || !localPlayer.alive) return;
    let nearest = null, nearestDist = Infinity;
    for (const loot of map.lootDrops) {
      const d = Math.hypot(loot.x - localPlayer.x, loot.y - localPlayer.y);
      if (d < 70 && d < nearestDist) { nearestDist = d; nearest = loot; }
    }
    if (nearest) {
      let txt = isMobile ? 'Chạm "Nhặt" để lấy ' : 'Nhấn F để nhặt ';
      if (nearest.type === 'gun') txt += WEAPONS[nearest.data]?.name || nearest.data;
      else if (nearest.type === 'ammo') txt += `${nearest.data.count} đạn ${nearest.data.ammoType}`;
      else txt += nearest.data?.name || 'vật phẩm';
      HUD.showInteractPrompt(txt);
    } else {
      HUD.showInteractPrompt(null);
    }
  }

  function _tryPickup(player) {
    let best = null, bestDist = Infinity;
    for (const loot of map.lootDrops) {
      const d = Math.hypot(loot.x - player.x, loot.y - player.y);
      if (d < 72 && d < bestDist) { bestDist = d; best = loot; }
    }
    if (!best) return;

    if (best.type === 'gun') {
      const res = player.pickupWeapon(best.data);
      if (!res.picked) return;
      map.removeLoot(best.id);
      // Drop replaced gun onto map if swapped
      if (res.dropped) {
        const dropObj = {
          x: player.x + 18, y: player.y + 18,
          type: 'gun', data: res.dropped,
          id: 'loot_drop_' + Date.now() + '_' + Math.floor(Math.random() * 999),
        };
        map.lootDrops.push(dropObj);
        sendNetEvent({ type: 'lootSwap', removedId: best.id, droppedLoot: dropObj });
      } else {
        sendNetEvent({ type: 'lootPickup', lootId: best.id });
      }
      window._gameMapLoots = map.lootDrops;
      Sound.playPickup();
      HUD.addKillFeed(`🔫 Nhặt ${WEAPONS[best.data]?.name || best.data}`, '#2ecc71');
      return;
    }

    if (player.pickupItem(best)) {
      map.removeLoot(best.id);
      window._gameMapLoots = map.lootDrops;
      Sound.playPickup();
      const label = best.type === 'ammo'
        ? `${best.data.count} đạn ${best.data.ammoType}`
        : (best.data?.name || 'vật phẩm');
      HUD.addKillFeed(`📦 Nhặt ${label}`, '#2ecc71');
      sendNetEvent({ type: 'lootPickup', lootId: best.id });
    }
  }

  // ---- Zone System ----
  function _updateZone(dt) {
    const ph = zone;

    if (isHost || !net || !net.connected) {
      if (ph.shrinking) {
        const phaseDur = _currentPhaseDuration();
        const progress = phaseDur > 0 ? Math.min(1, 1 - ph.phaseTimer / phaseDur) : 1;
        const phase = C.ZONE_PHASES[ph.phaseIndex];
        ph.cx = ph.startCX + (phase.targetX - ph.startCX) * progress;
        ph.cy = ph.startCY + (phase.targetY - ph.startCY) * progress;
        ph.r  = ph.startR  + (phase.targetR  - ph.startR)  * progress;

        ph.phaseTimer -= dt;
        if (ph.phaseTimer <= 0) {
          ph.shrinking = false;
          ph.waiting = true;
          const nextIdx = ph.phaseIndex + 1;
          ph.phaseTimer = nextIdx < C.ZONE_PHASES.length ? C.ZONE_PHASES[nextIdx].delay : 999;
        }
      } else if (ph.waiting) {
        ph.phaseTimer -= dt;
        if (ph.phaseTimer <= 0) {
          ph.phaseIndex++;
          if (ph.phaseIndex < C.ZONE_PHASES.length) {
            const phase = C.ZONE_PHASES[ph.phaseIndex];
            ph.startCX = ph.cx; ph.startCY = ph.cy; ph.startR = ph.r;
            ph.targetX = phase.targetX; ph.targetY = phase.targetY; ph.targetR = phase.targetR;
            ph.phaseTimer = phase.duration;
            ph.shrinking = true; ph.waiting = false;
            ph.damage = phase.damage;
            HUD.addKillFeed(`🔴 Vòng bo đang thu hẹp (Giai đoạn ${ph.phaseIndex + 1})!`, '#eb4d4b');
          }
        }
      }
    }

    // Apply zone damage to local player & Host's bot
    zoneDamageTimer += dt;
    if (zoneDamageTimer >= C.ZONE_DAMAGE_INTERVAL) {
      zoneDamageTimer = 0;
      if (localPlayer && localPlayer.alive) {
        const inZone = Math.hypot(localPlayer.x - ph.cx, localPlayer.y - ph.cy) <= ph.r;
        if (!inZone && ph.damage > 0) {
          localPlayer.takeDamage(ph.damage * C.ZONE_DAMAGE_INTERVAL, null, true);
          HUD.flashDamage();
          HUD.showZoneWarning(true);
          if (!localPlayer.alive) _handlePlayerKilled(localPlayer, null);
        } else {
          HUD.showZoneWarning(false);
        }
      }
      if (isHost && bot && bot.alive) {
        const botInZone = Math.hypot(bot.x - ph.cx, bot.y - ph.cy) <= ph.r;
        if (!botInZone && ph.damage > 0) {
          bot.takeDamage(ph.damage * C.ZONE_DAMAGE_INTERVAL, null, true);
          if (!bot.alive) _handlePlayerKilled(bot, null);
        }
      }
    } else if (localPlayer && localPlayer.alive) {
      const inZone = Math.hypot(localPlayer.x - ph.cx, localPlayer.y - ph.cy) <= ph.r;
      HUD.showZoneWarning(!inZone && ph.damage > 0);
    }
  }

  function _currentPhaseDuration() {
    const ph = C.ZONE_PHASES[zone.phaseIndex];
    return ph ? ph.duration : 30;
  }

  // ---- Win Condition ----
  function _checkWinCondition() {
    if (gameOver) return;
    const allPlayers = [localPlayer, ...remotePlayers].filter(Boolean);
    if (allPlayers.length < 2) return; // Solo waiting for P2 without bot

    const alive = allPlayers.filter(p => p.alive);
    if (alive.length <= 1) {
      gameOver = true;
      const survived = alive[0];
      const won = survived === localPlayer;
      const surviveTime = Math.round((Date.now() - startTime) / 1000);
      setTimeout(() => {
        HUD.showGameOver(won, {
          kills: localPlayer?.kills || 0,
          damageDealt: localPlayer?.damageDealt || 0,
          damageTaken: localPlayer?.damageTaken || 0,
          surviveTime,
        });
      }, 900);
    }
  }

  // ---- Render ----
  function _render(dt) {
    if (!renderer) return;
    renderer.updateCamera(localPlayer, dt);
    const allPlayers = [localPlayer, ...remotePlayers].filter(Boolean);
    renderer.drawFrame(map, allPlayers, bullets, particles, zone, localPlayer);
  }

  // ---- Network Handlers ----
  function sendNetEvent(msg) {
    if (net && net.connected) net.send(msg);
  }

  function onNetMessage(msg) {
    switch (msg.type) {
      case 'gameInit': {
        // Guest synchronizes exact map, objects, loot, host, bot & zone
        map.generate(msg.mapSeed);
        if (msg.destroyedIds) {
          for (const did of msg.destroyedIds) {
            map.objects = map.objects.filter(o => o.id !== did);
          }
        }
        if (msg.objects) {
          for (const objState of msg.objects) {
            const obj = map.objects.find(o => o.id === objState.id);
            if (obj) obj.hp = objState.hp;
          }
        }
        if (msg.lootDrops) map.lootDrops = msg.lootDrops;
        map._dirty = true;
        window._gameMapLoots = map.lootDrops;
        window._gameMapObjects = map.objects;

        if (msg.zone) zone = msg.zone;

        // Re-pick clean guest spawn now that exact map is loaded
        const gSpawn = map.findSpawn(1650, 2260, 1650, 2260);
        if (localPlayer) {
          localPlayer.x = gSpawn.x;
          localPlayer.y = gSpawn.y;
        }

        let rp = remotePlayers.find(p => p.id === 'remote');
        if (!rp) {
          rp = new Player('remote', msg.playerState?.name || 'Chủ Phòng', false, '#f8c291');
          rp.handColor = '#f5b07a';
          remotePlayers.push(rp);
        }
        if (msg.playerState) rp.applyState(msg.playerState);

        if (msg.botEnabled && msg.botState) {
          let b = remotePlayers.find(p => p.id === 'bot1');
          if (!b) {
            b = new Bot('bot1', msg.botState.name || 'Bot Tập Bắn');
            remotePlayers.push(b);
          }
          b.applyState(msg.botState);
          bot = b;
        }

        sendNetEvent({ type: 'guestReady', state: localPlayer.serialize() });
        break;
      }

      case 'guestReady': {
        let rp = remotePlayers.find(p => p.id === 'remote');
        if (!rp) {
          rp = new Player('remote', msg.state?.name || 'Người Chơi 2', false, '#74b9ff');
          rp.handColor = '#4a90e2';
          remotePlayers.push(rp);
        }
        if (msg.state) rp.applyState(msg.state);
        HUD.addKillFeed(`⚔️ ${rp.name} đã sẵn sàng chiến đấu!`, '#f9ca24');
        break;
      }

      case 'stateSync': {
        if (msg.player) {
          let rp = remotePlayers.find(p => p.id === 'remote');
          if (!rp) {
            rp = new Player('remote', msg.player.name || 'Đối Thủ', false, isHost ? '#74b9ff' : '#f8c291');
            rp.handColor = isHost ? '#4a90e2' : '#f5b07a';
            remotePlayers.push(rp);
          }
          rp.applyState(msg.player);
        }
        if (!isHost && msg.zone) {
          zone = msg.zone;
        }
        if (!isHost && msg.bot) {
          let b = remotePlayers.find(p => p.id === 'bot1');
          if (!b) {
            b = new Bot('bot1', msg.bot.name || 'Bot Tập Bắn');
            remotePlayers.push(b);
            bot = b;
          }
          b.applyState(msg.bot);
        }
        break;
      }

      case 'shoot': {
        if (msg.pellets) {
          particles.addMuzzleFlash(msg.x, msg.y, msg.angle);
          if (localPlayer) {
            const d = Math.hypot(msg.x - localPlayer.x, msg.y - localPlayer.y);
            const wd = WEAPONS[msg.weaponId];
            Sound.playShoot(wd?.sound || 'pistol', Math.max(0, 1 - d / 900));
          }
          for (const b of msg.pellets) {
            bullets.push(new Bullet(msg.shooterId || 'remote', msg.x, msg.y, b.angle, msg.weaponId));
          }
        }
        break;
      }

      case 'playerDamage': {
        if (localPlayer && localPlayer.alive) {
          const attacker = _getPlayerById('remote');
          const actual = localPlayer.takeDamage(msg.damage, attacker);
          if (msg.kbX) localPlayer.kbVx += msg.kbX;
          if (msg.kbY) localPlayer.kbVy += msg.kbY;
          HUD.flashDamage();
          Sound.playHit(true);
          particles.addBlood(localPlayer.x, localPlayer.y, 7);
          particles.addFloatingText(localPlayer.x, localPlayer.y - 30, `-${Math.round(actual)}`, '#eb4d4b');
          if (!localPlayer.alive) {
            HUD.addKillFeed(`💀 ${msg.attackerName || 'Đối thủ'} đã hạ ${localPlayer.name}`, '#eb4d4b');
            sendNetEvent({ type: 'playerDied', killerName: msg.attackerName || 'Đối thủ' });
          }
        }
        break;
      }

      case 'botDamage': {
        if (isHost && bot && bot.alive) {
          const attacker = _getPlayerById('remote');
          const actual = bot.takeDamage(msg.damage, attacker);
          particles.addBlood(bot.x, bot.y, 7);
          particles.addFloatingText(bot.x, bot.y - 30, `-${Math.round(actual)}`, '#eb4d4b');
          if (!bot.alive) {
            HUD.addKillFeed(`💀 ${msg.attackerName || 'Đối thủ'} đã hạ ${bot.name}`, '#eb4d4b');
          }
        }
        break;
      }

      case 'playerDied': {
        const rp = _getPlayerById('remote');
        if (rp) {
          rp.alive = false;
          rp.hp = 0;
          if (localPlayer && msg.killerName === localPlayer.name) {
            localPlayer.kills++;
          }
          HUD.addKillFeed(`💀 ${msg.killerName || '?'} đã hạ ${rp.name}`, '#f9ca24');
        }
        break;
      }

      case 'lootPickup': {
        map.removeLoot(msg.lootId);
        window._gameMapLoots = map.lootDrops;
        break;
      }

      case 'lootSwap': {
        map.removeLoot(msg.removedId);
        if (msg.droppedLoot) map.lootDrops.push(msg.droppedLoot);
        window._gameMapLoots = map.lootDrops;
        break;
      }

      case 'objectDamage': {
        const obj = map.objects.find(o => o.id === msg.id);
        if (obj) {
          obj.hp = msg.hp;
          map._dirty = true;
        }
        break;
      }

      case 'objectDestroyed': {
        map.destroyObject(msg.id, msg.drops || null);
        Sound.playCrateBreak();
        window._gameMapLoots = map.lootDrops;
        window._gameMapObjects = map.objects;
        break;
      }

      case 'grenade': {
        particles.addGrenade(msg.x, msg.y, msg.tx, msg.ty, msg.grenadeType || 'frag',
          WEAPONS[msg.grenadeType]?.fuseTime || 2.4, 'remote');
        break;
      }

      case 'explosion': {
        particles.addExplosion(msg.x, msg.y, msg.radius);
        break;
      }

      case 'switchWeapon': {
        const rp = _getPlayerById('remote');
        if (rp) {
          rp.currentSlot = msg.slot;
          if (msg.grenadeType) rp.grenadeType = msg.grenadeType;
        }
        break;
      }
    }
  }

  function _getPlayerById(id) {
    if (localPlayer && localPlayer.id === id) return localPlayer;
    return remotePlayers.find(p => p.id === id) || null;
  }

  window.addEventListener('DOMContentLoaded', () => {
    initMenu();
  });

  return {
    switchWeapon,
    reloadWeapon,
    interact,
    cycleMobile,
    useMed,
    useHeal,
    toggleMap,
    toggleControlMode,
    toggleMute,
    onExplosion,
  };
})();
