// ===== WEAPONS.JS =====
const WEAPONS = {
  fists: {
    name: 'Nắm Đấm', slot: 'melee', icon: '🤛', emoji: '🤛',
    damage: 24, range: 40, fireRate: 2.2, spread: 0, pellets: 1,
    ammoType: null, magSize: Infinity, reloadTime: 0,
    moveSpeed: 1.05, knockback: 9, sound: 'melee',
  },
  knife: {
    name: 'Dao', slot: 'melee', icon: '🔪', emoji: '🔪',
    damage: 42, range: 46, fireRate: 2.6, spread: 0, pellets: 1,
    ammoType: null, magSize: Infinity, reloadTime: 0,
    moveSpeed: 1.05, knockback: 8, sound: 'melee',
  },

  // Pistols
  m9: {
    name: 'M9', slot: 'gun', icon: '🔫', emoji: '🔫', category: 'Súng lục',
    damage: 18, range: 420, fireRate: 6.5, spread: 0.055, pellets: 1,
    ammoType: '9mm', magSize: 15, reloadTime: 1.4,
    moveSpeed: 1.0, bulletSpeed: 28, knockback: 3,
    color: '#3b3e42', length: 22, width: 6, sound: 'pistol',
  },
  deagle: {
    name: 'Desert Eagle', slot: 'gun', icon: '🔫', emoji: '🔫', category: 'Súng lục',
    damage: 42, range: 480, fireRate: 3.2, spread: 0.07, pellets: 1,
    ammoType: '7.62', magSize: 7, reloadTime: 1.9,
    moveSpeed: 0.96, bulletSpeed: 34, knockback: 8,
    color: '#95a5a6', length: 26, width: 7, sound: 'deagle',
  },

  // SMGs
  mp5: {
    name: 'MP5', slot: 'gun', icon: '🔫', emoji: '🔫', category: 'Tiểu liên',
    damage: 14, range: 360, fireRate: 11.5, spread: 0.075, pellets: 1,
    ammoType: '9mm', magSize: 30, reloadTime: 1.9,
    moveSpeed: 0.98, bulletSpeed: 27, knockback: 2,
    color: '#2f3640', length: 34, width: 7, hasStock: true, sound: 'smg',
  },
  mac10: {
    name: 'MAC-10', slot: 'gun', icon: '🔫', emoji: '🔫', category: 'Tiểu liên',
    damage: 12, range: 290, fireRate: 16, spread: 0.13, pellets: 1,
    ammoType: '9mm', magSize: 32, reloadTime: 1.7,
    moveSpeed: 1.0, bulletSpeed: 25, knockback: 2,
    color: '#485460', length: 28, width: 7, sound: 'smg',
  },

  // Shotguns
  m870: {
    name: 'M870', slot: 'gun', icon: '🔫', emoji: '🔫', category: 'Shotgun',
    damage: 13, range: 240, fireRate: 1.2, spread: 0.22, pellets: 9,
    ammoType: '12g', magSize: 5, reloadTime: 2.5,
    moveSpeed: 0.92, bulletSpeed: 24, knockback: 12,
    color: '#6d4c41', length: 44, width: 8, hasStock: true, sound: 'shotgun',
  },
  mp220: {
    name: 'MP220', slot: 'gun', icon: '🔫', emoji: '🔫', category: 'Shotgun',
    damage: 15, range: 220, fireRate: 2.4, spread: 0.26, pellets: 9,
    ammoType: '12g', magSize: 2, reloadTime: 1.5,
    moveSpeed: 0.94, bulletSpeed: 23, knockback: 14,
    color: '#5d4037', length: 38, width: 9, hasStock: true, sound: 'shotgun',
  },

  // ARs
  ak47: {
    name: 'AK-47', slot: 'gun', icon: '🔫', emoji: '🔫', category: 'Súng trường',
    damage: 24, range: 520, fireRate: 8.5, spread: 0.065, pellets: 1,
    ammoType: '7.62', magSize: 30, reloadTime: 2.3,
    moveSpeed: 0.92, bulletSpeed: 34, knockback: 5,
    color: '#8d5524', barrelColor: '#2c3e50', length: 46, width: 8, hasStock: true, sound: 'ar',
  },
  m416: {
    name: 'M416', slot: 'gun', icon: '🔫', emoji: '🔫', category: 'Súng trường',
    damage: 20, range: 540, fireRate: 10.5, spread: 0.055, pellets: 1,
    ammoType: '5.56', magSize: 30, reloadTime: 2.0,
    moveSpeed: 0.93, bulletSpeed: 35, knockback: 4,
    color: '#34495e', length: 46, width: 8, hasStock: true, sound: 'ar',
  },
  scar: {
    name: 'SCAR-H', slot: 'gun', icon: '🔫', emoji: '🔫', category: 'Súng trường',
    damage: 27, range: 560, fireRate: 7.5, spread: 0.055, pellets: 1,
    ammoType: '5.56', magSize: 20, reloadTime: 2.2,
    moveSpeed: 0.91, bulletSpeed: 36, knockback: 6,
    color: '#c29b61', length: 48, width: 8, hasStock: true, sound: 'ar',
  },

  // Snipers
  mosin: {
    name: 'Mosin-Nagant', slot: 'gun', icon: '🔫', emoji: '🔫', category: 'Bắn tỉa',
    damage: 85, range: 950, fireRate: 0.85, spread: 0.01, pellets: 1,
    ammoType: '7.62', magSize: 5, reloadTime: 3.1,
    moveSpeed: 0.85, bulletSpeed: 52, knockback: 12, isSniper: true,
    color: '#795548', barrelColor: '#2c3e50', length: 58, width: 7, hasStock: true, sound: 'sniper',
  },
  sv98: {
    name: 'SV-98', slot: 'gun', icon: '🔫', emoji: '🔫', category: 'Bắn tỉa',
    damage: 88, range: 1000, fireRate: 0.95, spread: 0.008, pellets: 1,
    ammoType: '7.62', magSize: 10, reloadTime: 2.8,
    moveSpeed: 0.84, bulletSpeed: 55, knockback: 11, isSniper: true,
    color: '#2e7d32', barrelColor: '#1e272e', length: 58, width: 8, hasStock: true, sound: 'sniper',
  },

  // Grenades
  frag: {
    name: 'Lựu Đạn Nổ', slot: 'grenade', icon: '💣', emoji: '💣',
    damage: 110, range: 260, blastRadius: 190, fuseTime: 2.4,
    ammoType: 'frag', moveSpeed: 1.0,
  },
  smoke: {
    name: 'Lựu Đạn Khói', slot: 'grenade', icon: '💨', emoji: '💨',
    damage: 0, range: 260, blastRadius: 150, fuseTime: 1.8, smokeRadius: 150, smokeDuration: 10,
    ammoType: 'smoke', moveSpeed: 1.0,
  },
};

const LOOT_TABLE_GUN = [
  { id: 'm9',     w: 18 }, { id: 'deagle', w: 8  },
  { id: 'mp5',    w: 15 }, { id: 'mac10',  w: 13 },
  { id: 'm870',   w: 14 }, { id: 'mp220',  w: 10 },
  { id: 'ak47',   w: 12 }, { id: 'm416',   w: 11 }, { id: 'scar', w: 8 },
  { id: 'mosin',  w: 5  }, { id: 'sv98',   w: 4  },
];

const LOOT_TABLE_ITEM = [
  { id: 'bandage',  w: 22, name: 'Băng Gạc',       icon: '🩹', heal: 15,  time: 2.5, medType: 'bandage' },
  { id: 'medkit',   w: 9,  name: 'Túi Cứu Thương', icon: '💊', heal: 100, time: 5.0, medType: 'medkit'  },
  { id: 'soda',     w: 15, name: 'Nước Tăng Lực',  icon: '🥤', heal: 30,  time: 2.5, medType: 'soda', boost: true },
  { id: 'frag',     w: 12, name: 'Lựu Đạn Nổ',     icon: '💣', grenadeType: 'frag',  count: 1 },
  { id: 'smoke',    w: 9,  name: 'Lựu Đạn Khói',   icon: '💨', grenadeType: 'smoke', count: 1 },
  { id: 'knife',    w: 6,  name: 'Dao Găm',        icon: '🔪', meleeId: 'knife' },
  { id: 'armor1',   w: 13, name: 'Giáp Cấp 1',     icon: '🦺', armor: 35,  level: 1 },
  { id: 'armor2',   w: 8,  name: 'Giáp Cấp 2',     icon: '🦺', armor: 60,  level: 2 },
  { id: 'armor3',   w: 4,  name: 'Giáp Cấp 3',     icon: '🦺', armor: 90,  level: 3 },
  { id: 'helmet1',  w: 13, name: 'Mũ Cấp 1',       icon: '⛑️', helmet: 25, level: 1 },
  { id: 'helmet2',  w: 8,  name: 'Mũ Cấp 2',       icon: '⛑️', helmet: 45, level: 2 },
  { id: 'helmet3',  w: 4,  name: 'Mũ Cấp 3',       icon: '⛑️', helmet: 70, level: 3 },
  { id: 'scope2x',  w: 9,  name: 'Ống Ngắm 2x',    icon: '🔭', scopeMult: 1.45, scopeLabel: '2x' },
  { id: 'scope4x',  w: 5,  name: 'Ống Ngắm 4x',    icon: '🔭', scopeMult: 2.0,  scopeLabel: '4x' },
  { id: 'backpack', w: 9,  name: 'Ba Lô',          icon: '🎒', bagLevel: 2 },
];

const LOOT_TABLE_AMMO = [
  { ammoType: '9mm',  count: 45, w: 26 },
  { ammoType: '7.62', count: 30, w: 22 },
  { ammoType: '5.56', count: 35, w: 22 },
  { ammoType: '12g',  count: 15, w: 16 },
];

function weightedRandom(table, rngFn = Math.random) {
  const total = table.reduce((s, e) => s + e.w, 0);
  let r = rngFn() * total;
  for (const e of table) { r -= e.w; if (r <= 0) return e; }
  return table[table.length - 1];
}
