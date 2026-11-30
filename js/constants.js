// ===== CONSTANTS.JS =====
const C = {
  // Map
  MAP_W: 2500,
  MAP_H: 2500,
  TILE: 50,

  // Player
  PLAYER_RADIUS: 18,
  PLAYER_SPEED: 3.8,
  PLAYER_MAX_HP: 100,

  // Zone (Red Zone)
  ZONE_PHASES: [
    { delay: 25, duration: 35, damage: 4,  targetX: 1250, targetY: 1250, targetR: 950 },
    { delay: 12, duration: 30, damage: 7,  targetX: 1250, targetY: 1250, targetR: 600 },
    { delay: 10, duration: 28, damage: 12, targetX: 1250, targetY: 1250, targetR: 300 },
    { delay: 8,  duration: 22, damage: 20, targetX: 1250, targetY: 1250, targetR: 110 },
    { delay: 5,  duration: 999, damage: 35, targetX: 1250, targetY: 1250, targetR: 0 },
  ],
  ZONE_DAMAGE_INTERVAL: 0.5,

  // Colors
  COL: {
    GRASS: '#80af49',
    GRASS2: '#75a33f',
    WATER: '#2b7ea1',
    WATER2: '#236886',
    SAND: '#c8a96e',
    ROCK: '#7f8c8d',
    ROCK2: '#636e72',
    ZONE_OUTER: 'rgba(220,20,60,0.22)',
    ZONE_LINE: '#e74c3c',
    PLAYER_BODY: '#f8c291',
    PLAYER_HAND: '#f5b07a',
    ENEMY_BODY: '#f8c291',
    ENEMY_HAND: '#f5b07a',
    BOT_BODY: '#d6a2e8',
    BOT_HAND: '#c48bd9',
  },

  // Bush alpha when player hides inside
  BUSH_ALPHA: 0.38,

  // Network sync rate (20 Hz)
  TICK_RATE: 1000 / 20,
};
