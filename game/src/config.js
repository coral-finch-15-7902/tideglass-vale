// Tideglass Vale tuning: world size, speeds, colours and control names in one place.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 3600, height: 2400 };
export const STEP = 1 / 60;

export const PLAYER_TUNING = {
  walkSpeed: 235,
  runSpeed: 355,
  swimSpeed: 130,
  dashSpeed: 720,
  dashSeconds: 0.18,
  dashCooldown: 0.85,
  maxHealth: 100,
  maxStamina: 100,
  attackRange: 118,
  attackDamage: 16,
  attackCooldown: 0.34,
  radius: 17,
};

export const VEHICLE_TUNING = {
  skiffSpeed: 520,
  skiffTurn: 2.6,
  mountSpeed: 430,
  mountTurn: 3.4,
  gliderSpeed: 610,
  gliderTurn: 2.2,
  boardDistance: 86,
};

export const ENEMY_TUNING = {
  sprite: { health: 34, speed: 118, damage: 7, radius: 18, aggro: 330 },
  wolf: { health: 52, speed: 176, damage: 10, radius: 20, aggro: 390 },
  golem: { health: 120, speed: 82, damage: 16, radius: 30, aggro: 360 },
  warden: { health: 620, speed: 96, damage: 20, radius: 54, aggro: 760 },
};

export const PALETTE = {
  ink: '#17202b',
  paper: '#fff7e3',
  gold: '#ffc94d',
  amber: '#ff9f43',
  teal: '#19b8a6',
  deepTeal: '#0b6e7a',
  lake: '#37c8d9',
  lakeDeep: '#127a9e',
  grass: '#69b65c',
  meadow: '#93cf6b',
  pine: '#2e7d5b',
  pineDark: '#1d5c46',
  marsh: '#5f9e7a',
  dune: '#ecc987',
  duneDark: '#d9a95f',
  snow: '#eef6ff',
  rock: '#8d99ae',
  roof: '#c84b4b',
  roofBlue: '#3867a8',
  wood: '#8a5a35',
  panel: 'rgba(16, 28, 38, 0.86)',
  panelEdge: 'rgba(255, 201, 77, 0.9)',
  danger: '#ff5a5a',
  violet: '#8b5cf6',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export const TITLE_FONT = 'Georgia, "Times New Roman", serif';

export const CONTROLS = [
  ['W A S D / Arrows', 'Move'],
  ['Mouse + Click', 'Aim and strike'],
  ['Shift', 'Sprint (stamina)'],
  ['Space', 'Dash'],
  ['E', 'Talk, gather, ride / leave vehicle'],
  ['M or Tab', 'Full route map'],
  ['V', 'Show / hide quest route'],
  ['Q / T', 'Craft tonic / drink tonic'],
  ['G', 'Glider (once unlocked)'],
  ['H / P / R', 'Help / pause / restart'],
  ['N', 'Sound on or off'],
];
