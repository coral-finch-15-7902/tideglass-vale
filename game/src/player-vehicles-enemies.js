// Living things: the player, vehicles, enemies, collectibles and particles.

import { PLAYER_TUNING, ENEMY_TUNING } from './config.js';
import { SeededRandom } from './random.js';

export function createPlayer() {
  return {
    x: 760, y: 1210, vx: 0, vy: 0, angle: -0.4, facing: 1,
    health: PLAYER_TUNING.maxHealth, stamina: PLAYER_TUNING.maxStamina,
    walkCycle: 0, moving: false, swimming: false, dashTime: 0, dashCooldown: 0,
    attackCooldown: 0, attackSwing: 0, hurtFlash: 0, vehicle: null, gliding: false,
  };
}

export function createVehicles() {
  return [
    { id: 'skiff', kind: 'skiff', name: 'Wind-Skiff', x: 1010, y: 1245, angle: 0.2, speed: 0, rider: false },
    { id: 'mossback', kind: 'mossback', name: 'Mossback Mount', x: 880, y: 620, angle: 2.6, speed: 0, rider: false, graze: 0 },
    { id: 'skiff2', kind: 'skiff', name: 'Marsh Skiff', x: 860, y: 1900, angle: -0.6, speed: 0, rider: false },
  ];
}

const ENEMY_SPAWNS = [
  ['sprite', 620, 2050], ['sprite', 800, 1880], ['sprite', 540, 1840], ['sprite', 900, 2120], ['sprite', 700, 2200],
  ['wolf', 1050, 420], ['wolf', 1300, 520], ['wolf', 520, 700], ['wolf', 2400, 620],
  ['golem', 2960, 1080], ['golem', 3140, 1300], ['golem', 2780, 1760],
  ['sprite', 1500, 1500], ['wolf', 2100, 1500], ['sprite', 2650, 1450],
];

export function createEnemies() {
  const enemies = ENEMY_SPAWNS.map(([kind, x, y], i) => ({
    id: `enemy-${i}`, kind, x, y, homeX: x, homeY: y,
    health: ENEMY_TUNING[kind].health, maxHealth: ENEMY_TUNING[kind].health,
    angle: 0, state: 'idle', hurtFlash: 0, attackCooldown: 1 + (i % 4) * 0.4, wander: i * 1.7, alive: true,
    mode: 'stalk', modeTime: 0, vx: 0, vy: 0, attackPose: 0,
  }));
  enemies.push({
    id: 'warden', kind: 'warden', x: 3220, y: 430, homeX: 3220, homeY: 430,
    health: ENEMY_TUNING.warden.health, maxHealth: ENEMY_TUNING.warden.health,
    angle: Math.PI / 2, state: 'idle', hurtFlash: 0, attackCooldown: 0.8, wander: 0, alive: true, phase: 1,
    mode: 'volley', modeTime: 0, vx: 0, vy: 0, attackPose: 0, ringCooldown: 2.2,
  });
  return enemies;
}

/** Shards, herbs, crystals, coins and the three sky-mirrors. */
export function createCollectibles(seed) {
  const rng = new SeededRandom(`${seed}-loot`);
  const items = [];
  const add = (kind, x, y) => items.push({ kind, x, y, taken: false, bob: rng.range(0, Math.PI * 2) });
  // Tideglass shards around the lake shore and dunes.
  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * Math.PI * 2 + rng.range(-0.1, 0.1);
    add('shards', 1780 + Math.cos(a) * rng.range(640, 720), 1080 + Math.sin(a) * rng.range(390, 450));
  }
  for (let i = 0; i < 6; i += 1) add('shards', rng.range(2550, 3300), rng.range(1750, 2200));
  // Glow-herbs in the marsh and pinewood.
  for (let i = 0; i < 12; i += 1) add('herbs', rng.range(420, 1080), rng.range(1720, 2240));
  for (let i = 0; i < 5; i += 1) add('herbs', rng.range(350, 1200), rng.range(250, 760));
  // Violet crystals near the cavern.
  for (let i = 0; i < 9; i += 1) add('crystals', rng.range(2820, 3320), rng.range(960, 1420));
  // Coins along roads and in town.
  for (let i = 0; i < 26; i += 1) add('coins', rng.range(380, 3300), rng.range(280, 2200));
  // Sky-mirrors at the observatory.
  add('mirror', 1720, 300);
  add('mirror', 1980, 300);
  add('mirror', 1850, 470);
  // The bell buoy on the lake by the causeway.
  add('bell', 1780, 820);
  return items;
}

export class ParticleField {
  constructor() {
    this.particles = [];
  }

  burst(x, y, colour, count = 14, speed = 160, life = 0.7, size = 4) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      this.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
        life: life * (0.6 + Math.random() * 0.7), maxLife: life, colour, size: size * (0.6 + Math.random()),
      });
    }
  }

  trail(x, y, colour, size = 5) {
    this.particles.push({ x, y, vx: 0, vy: -14, life: 0.55, maxLife: 0.55, colour, size });
  }

  update(dt) {
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 130 * dt;
      p.vx *= 0.96;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }
}

export function createProjectiles() {
  return [];
}
