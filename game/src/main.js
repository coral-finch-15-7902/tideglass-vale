// Tideglass Vale: game state, simulation loop, combat, travel and quest flow.

import { VIEW, WORLD, STEP, PLAYER_TUNING, VEHICLE_TUNING, ENEMY_TUNING } from './config.js';
import { LANDMARKS, NPCS, buildBuildings, scatterProps } from './world-data.js';
import { paintGroundLayer, isSwimmable, biomeAt, inPoisonPool, onSafeStone } from './terrain.js';
import { createPlayer, createVehicles, createEnemies, createCollectibles, ParticleField } from './player-vehicles-enemies.js';
import { checkQuestAdvance, currentQuest } from './quest-chain-and-route.js';
import { Input } from './input.js';
import { ValeAudio } from './audio.js';
import { drawWorld, worldToScreen } from './render-world.js';
import { drawInterface } from './render-ui.js';
import { stageScreenshotScene } from './shots.js';
import {
  DISCOVERIES, PUZZLE_LANTERNS, PUZZLE_SEQUENCE, UPGRADE_LABELS,
  createDiscoveryState, describeRegionEffect,
} from './discovery-upgrade-region-systems.js';
import { clamp, distance, angleTo, angleLerp } from './random.js';

const params = new URLSearchParams(window.location.search);
const SEED = params.get('seed') || 'tideglass-7';
const SHOT = params.get('shot');

export function createGameState(seed = SEED) {
  return {
    seed,
    screen: 'title',
    frozen: false,
    time: 0,
    dayFraction: 0.12,
    nightFactor: 0,
    duskFactor: 0,
    clockLabel: '08:53',
    camera: { x: 760, y: 1120, zoom: 1.05 },
    ground: paintGroundLayer(),
    props: scatterProps(seed),
    buildings: buildBuildings(),
    npcs: NPCS.map((npc) => ({ ...npc })),
    player: createPlayer(),
    vehicles: createVehicles(),
    enemies: createEnemies(),
    collectibles: createCollectibles(seed),
    particles: new ParticleField(),
    projectiles: [],
    floaters: [],
    inventory: { shards: 0, herbs: 0, crystals: 0, coins: 0, tonics: 1 },
    questIndex: 0,
    questKills: 0,
    talkedTo: new Set(),
    discovered: new Set(['town']),
    mirrorsTurned: 0,
    bellRung: false,
    craftedTonic: false,
    gliderUnlocked: false,
    wardenDefeated: false,
    mapOpen: false,
    helpOpen: false,
    paused: false,
    dialogue: null,
    prompt: '',
    toast: '',
    toastTime: 0,
    ...createDiscoveryState(),
  };
}

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const audio = new ValeAudio();
let state = createGameState();
if (SHOT) stageScreenshotScene(state, SHOT);

function announce(message, title = '') {
  state.toast = message;
  state.toastTitle = title;
  state.toastTime = title ? 5.2 : 4.2;
  audio.quest();
}

function resetGame() {
  const keepShot = SHOT;
  state = createGameState();
  state.screen = 'play';
  if (keepShot) stageScreenshotScene(state, keepShot);
}

function updateClock(dt) {
  if (!state.frozen) state.dayFraction = (state.dayFraction + dt / 420) % 1; // a 7-minute day
  const hour = (6 + state.dayFraction * 24) % 24;
  const hh = Math.floor(hour);
  const mm = Math.floor((hour - hh) * 60);
  state.clockLabel = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  state.nightFactor = hour >= 20 || hour < 5 ? 1 : hour >= 18.5 ? (hour - 18.5) / 1.5 : hour < 6.5 ? 1 - (hour - 5) / 1.5 : 0;
  state.duskFactor = hour >= 17 && hour < 20 ? Math.sin(((hour - 17) / 3) * Math.PI) : 0;
}

function nearestInteractable() {
  const player = state.player;
  if (player.vehicle) return { kind: 'leave-vehicle', label: `E — Step off the ${player.vehicle.name}` };
  // Candidates compete on distance with small priority bonuses, so a vehicle
  // or puzzle lantern beside an NPC is never shadowed by the NPC.
  let best = null;
  let bestScore = 118;
  const consider = (score, action) => {
    if (score < bestScore) { bestScore = score; best = action; }
  };
  for (const lantern of PUZZLE_LANTERNS) {
    if (state.discoveriesFound.has('grotto')) break;
    const d = distance(player.x, player.y, lantern.x, lantern.y);
    consider(d - 18, { kind: 'puzzle-lantern', lantern, label: `E — Light the ${lantern.label}` });
  }
  for (const discovery of DISCOVERIES) {
    if (state.discoveriesFound.has(discovery.id)) continue;
    const d = distance(player.x, player.y, discovery.x, discovery.y);
    if (d < 118) consider(d, { kind: 'discovery', discovery, label: `E — Explore ${discovery.name}` });
  }
  for (const vehicle of state.vehicles) {
    const d = distance(player.x, player.y, vehicle.x, vehicle.y);
    if (d < VEHICLE_TUNING.boardDistance + 30) {
      consider(d - 28, { kind: 'vehicle', vehicle, label: `E — Ride the ${vehicle.name}` });
    }
  }
  for (const npc of state.npcs) {
    const d = distance(player.x, player.y, npc.x, npc.y);
    consider(d, { kind: 'npc', npc, label: `E — Talk to ${npc.name}` });
  }
  for (const item of state.collectibles) {
    if (item.taken) continue;
    if (item.kind !== 'mirror' && item.kind !== 'bell') continue;
    const d = distance(player.x, player.y, item.x, item.y);
    if (d < 92) {
      consider(d - 10, item.kind === 'mirror'
        ? { kind: 'mirror', item, label: 'E — Turn the sky-mirror' }
        : { kind: 'bell', item, label: 'E — Ring the bell buoy' });
    }
  }
  return best;
}

function interact(action) {
  const player = state.player;
  if (!action) return;
  if (action.kind === 'leave-vehicle') {
    player.vehicle.rider = false;
    player.vehicle.speed = 0;
    player.x += Math.cos(player.vehicle.angle + Math.PI / 2) * 54;
    player.y += Math.sin(player.vehicle.angle + Math.PI / 2) * 54;
    player.vehicle = null;
    audio.board();
  } else if (action.kind === 'vehicle') {
    player.vehicle = action.vehicle;
    action.vehicle.rider = true;
    player.gliding = false;
    announce(`Riding the ${action.vehicle.name}. WASD to travel, E to step off.`);
    audio.board();
  } else if (action.kind === 'npc') {
    state.dialogue = { npc: action.npc, line: 0 };
    state.talkedTo.add(action.npc.id);
    audio.pickup();
  } else if (action.kind === 'mirror') {
    action.item.taken = true;
    state.mirrorsTurned += 1;
    state.particles.burst(action.item.x, action.item.y - 24, '#ffe9a8', 26, 210, 0.9, 5);
    announce(`Sky-mirror turned (${state.mirrorsTurned}/3). Light races toward the shrine.`);
    audio.bell();
  } else if (action.kind === 'bell') {
    ringBell(action.item);
  } else if (action.kind === 'puzzle-lantern') {
    lightPuzzleLantern(action.lantern);
  } else if (action.kind === 'discovery') {
    claimDiscovery(action.discovery);
  }
}

function lightPuzzleLantern(lantern) {
  const expected = PUZZLE_SEQUENCE[state.puzzleStep];
  if (lantern.symbol === expected) {
    state.puzzleLit.add(lantern.symbol);
    state.puzzleStep += 1;
    state.particles.burst(lantern.x, lantern.y - 34, '#ffd166', 24, 190, 0.9, 5);
    audio.bell();
    if (state.puzzleStep >= PUZZLE_SEQUENCE.length) {
      announce('The grotto bell answers under the water. The chest is open!', 'RESONANCE PUZZLE SOLVED');
    } else {
      announce(`${lantern.label} lit (${state.puzzleStep}/3). The carving reads Wave → Bell → Star.`);
    }
  } else {
    state.puzzleStep = 0;
    state.puzzleLit.clear();
    announce('The lanterns gutter out. The carving reads Wave → Bell → Star.');
    audio.hurt();
  }
}

function claimDiscovery(discovery) {
  if (discovery.id === 'grotto' && state.puzzleStep < PUZZLE_SEQUENCE.length) {
    announce(discovery.clue, 'HIDDEN PLACE');
    return;
  }
  if (discovery.id === 'resonance-shrine' && state.inventory.crystals < 2) {
    announce(`${discovery.clue} You carry ${state.inventory.crystals}/2.`, 'HIDDEN PLACE');
    return;
  }
  if (discovery.id === 'resonance-shrine') state.inventory.crystals -= 2;
  state.discoveriesFound.add(discovery.id);
  state.upgrades[discovery.reward] = true;
  state.inventory.coins += 12;
  state.particles.burst(discovery.x, discovery.y - 44, '#ffd166', 46, 280, 1.2, 6);
  audio.bell();
  if (!state.sideQuest.done && state.discoveriesFound.size >= state.sideQuest.goal) {
    state.sideQuest.done = true;
    state.inventory.tonics += 2;
    announce(`${discovery.name} · ${UPGRADE_LABELS[discovery.reward]} unlocked · Lost Lanterns complete (+2 tonics)`, 'DISCOVERY');
  } else {
    announce(`${discovery.name} · ${UPGRADE_LABELS[discovery.reward]} unlocked · +12 coins`, 'DISCOVERY');
  }
}

function ringBell(item) {
  if (state.bellRung) return;
  state.bellRung = true;
  if (item) item.taken = false;
  state.particles.burst(1780, 800, '#ffd166', 34, 240, 1.1, 5);
  announce('The bell buoy rings — Tideglass Lake answers!');
  audio.bell();
}

function collectNearby() {
  const player = state.player;
  for (const item of state.collectibles) {
    if (item.taken) continue;
    if (item.kind === 'mirror') continue;
    const d = distance(player.x, player.y, item.x, item.y);
    if (item.kind === 'bell') {
      if (d < 110 && player.vehicle?.kind === 'skiff') ringBell(item);
      continue;
    }
    if (d > 46) continue;
    item.taken = true;
    state.inventory[item.kind] += 1;
    const names = { shards: 'Tideglass shard', herbs: 'Glow-herb', crystals: 'Violet crystal', coins: 'Coin' };
    const colours = { shards: '#67e8f9', herbs: '#a7f3d0', crystals: '#c4b5fd', coins: '#ffc94d' };
    state.particles.burst(item.x, item.y - 10, colours[item.kind], 12, 130, 0.6, 4);
    if (item.kind === 'coins') audio.coin(); else audio.pickup();
    if (item.kind !== 'coins') announce(`${names[item.kind]} gathered (${state.inventory[item.kind]})`);
  }
}

function playerAttack() {
  const player = state.player;
  if (player.attackCooldown > 0 || player.vehicle) return;
  player.attackCooldown = PLAYER_TUNING.attackCooldown;
  player.attackSwing = PLAYER_TUNING.attackCooldown;
  audio.swing();
  const aim = Math.atan2(input.mouse.y - VIEW.height / 2, input.mouse.x - VIEW.width / 2);
  player.angle = aim;
  player.facing = Math.cos(aim) >= 0 ? 1 : -1;
  let hitAny = false;
  for (const enemy of state.enemies) {
    if (!enemy.alive) continue;
    const d = distance(player.x, player.y, enemy.x, enemy.y);
    const reach = PLAYER_TUNING.attackRange + ENEMY_TUNING[enemy.kind].radius;
    if (d > reach) continue;
    let diff = Math.abs(((angleTo(player.x, player.y, enemy.x, enemy.y) - aim) % (Math.PI * 2)));
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > 1.25 && d > 54) continue;
    hitAny = true;
    const resonance = biomeAt(player.x, player.y) === 'crystal' ? 6 : 0;
    damageEnemy(enemy, PLAYER_TUNING.attackDamage + state.inventory.crystals * 2
      + (state.upgrades.crystalEdge ? 10 : 0) + resonance);
  }
  if (hitAny) audio.hit();
}

function damageEnemy(enemy, amount) {
  enemy.health -= amount;
  enemy.hurtFlash = 0.22;
  enemy.state = 'chase';
  state.particles.burst(enemy.x, enemy.y - 30, enemy.kind === 'warden' ? '#c4b5fd' : '#ffd166', 12, 170, 0.55, 4.5);
  // Damage number over the foe, sized up for the Warden.
  const big = enemy.kind === 'warden';
  state.floaters.push({
    x: enemy.x + (big ? -34 : 0), y: enemy.y - (big ? 196 : 84),
    text: `-${Math.round(amount)}`, colour: big ? '#ffe9a8' : '#ffd166',
    size: big ? 34 : 24, life: 0.95, maxLife: 0.95,
  });
  if (state.floaters.length > 14) state.floaters.splice(0, state.floaters.length - 14);
  if (enemy.health > 0) {
    if (enemy.kind === 'warden' && enemy.health < enemy.maxHealth * 0.45 && enemy.phase === 1) {
      enemy.phase = 2;
      announce('The Tide Warden shatters its mask — tide-orbs quicken!');
      state.particles.burst(enemy.x, enemy.y - 80, '#8b5cf6', 44, 300, 1.1, 6);
    }
    return;
  }
  enemy.alive = false;
  state.particles.burst(enemy.x, enemy.y - 30, '#ffffff', 34, 260, 1, 6);
  if (enemy.kind === 'sprite') state.questKills += 1;
  if (enemy.kind === 'warden') {
    state.wardenDefeated = true;
    announce('The Tide Warden bows. The first lantern is yours to light.');
    audio.bell();
  } else {
    state.inventory.coins += enemy.kind === 'golem' ? 6 : 3;
    announce(`${enemy.kind[0].toUpperCase()}${enemy.kind.slice(1)} defeated · +${enemy.kind === 'golem' ? 6 : 3} coins`);
  }
}

function hurtPlayer(amount) {
  const player = state.player;
  if (player.dashTime > 0 || state.screen !== 'play') return;
  player.health -= amount;
  player.hurtFlash = 0.35;
  audio.hurt();
  state.particles.burst(player.x, player.y - 24, '#ff5a5a', 10, 150, 0.5, 4.5);
  if (player.health <= 0) {
    player.health = 0;
    state.screen = 'down';
  }
}

function updatePlayer(dt) {
  const player = state.player;
  const move = input.moveVector();
  player.attackCooldown = Math.max(0, player.attackCooldown - dt);
  player.attackSwing = Math.max(0, player.attackSwing - dt);
  player.hurtFlash = Math.max(0, player.hurtFlash - dt);
  player.dashCooldown = Math.max(0, player.dashCooldown - dt);

  if (input.wasPressed('g') && state.gliderUnlocked && !player.vehicle) {
    player.gliding = !player.gliding;
    announce(player.gliding ? 'Glider open — the vale falls away below.' : 'Glider folded.');
    audio.dash();
  }
  if (input.wasPressed('q')) {
    const herbCost = state.upgrades.tonicMastery ? 2 : 3;
    if (state.inventory.herbs >= herbCost) {
      state.inventory.herbs -= herbCost;
      state.inventory.tonics += 1;
      state.craftedTonic = true;
      announce('Tonic crafted. Press T to drink.');
      audio.craft();
    } else announce(`Crafting needs ${herbCost} glow-herbs (you have ${state.inventory.herbs}).`);
  }
  if (input.wasPressed('t')) {
    if (state.inventory.tonics > 0 && player.health < PLAYER_TUNING.maxHealth) {
      state.inventory.tonics -= 1;
      player.health = Math.min(PLAYER_TUNING.maxHealth, player.health + (state.upgrades.tonicMastery ? 72 : 45));
      state.particles.burst(player.x, player.y - 30, '#ffb7d5', 18, 140, 0.8, 5);
      announce('Tonic drunk. Warmth spreads.');
      audio.craft();
    } else announce('No tonic to drink, or health is full.');
  }

  if (player.vehicle) {
    const vehicle = player.vehicle;
    const tuning = vehicle.kind === 'skiff'
      ? { speed: VEHICLE_TUNING.skiffSpeed, turn: VEHICLE_TUNING.skiffTurn }
      : { speed: VEHICLE_TUNING.mountSpeed, turn: VEHICLE_TUNING.mountTurn };
    if (move.x !== 0 || move.y !== 0) {
      const targetAngle = Math.atan2(move.y, move.x);
      vehicle.angle = angleLerp(vehicle.angle, targetAngle, dt * tuning.turn * 1.6);
      let topSpeed = tuning.speed;
      if (vehicle.kind === 'skiff') {
        if (state.upgrades.sailBoost) topSpeed *= 1.22;
        const biome = biomeAt(vehicle.x, vehicle.y);
        if (biome === 'lake' || biome === 'canal') topSpeed *= 1 + state.windFactor * 0.18;
      }
      vehicle.speed += (topSpeed - vehicle.speed) * Math.min(1, dt * 1.7);
    } else {
      vehicle.speed *= Math.max(0, 1 - dt * 1.5);
    }
    vehicle.x = clamp(vehicle.x + Math.cos(vehicle.angle) * vehicle.speed * dt, 50, WORLD.width - 50);
    vehicle.y = clamp(vehicle.y + Math.sin(vehicle.angle) * vehicle.speed * dt, 50, WORLD.height - 50);
    player.x = vehicle.x;
    player.y = vehicle.y;
    player.angle = vehicle.angle;
    player.facing = Math.cos(vehicle.angle) >= 0 ? 1 : -1;
    player.moving = Math.abs(vehicle.speed) > 30;
    player.swimming = false;
    if (vehicle.kind === 'skiff' && Math.abs(vehicle.speed) > 160 && Math.random() < 0.55) {
      state.particles.trail(vehicle.x - Math.cos(vehicle.angle) * 56, vehicle.y - Math.sin(vehicle.angle) * 56 + 14, 'rgba(255,255,255,0.85)', 4.5);
    }
    player.stamina = Math.min(PLAYER_TUNING.maxStamina, player.stamina + dt * 14);
    return;
  }

  const sprinting = input.down('shift') && player.stamina > 1 && (move.x !== 0 || move.y !== 0);
  if (input.wasPressed(' ') && player.dashCooldown <= 0 && player.stamina >= 18) {
    player.dashTime = PLAYER_TUNING.dashSeconds;
    player.dashCooldown = PLAYER_TUNING.dashCooldown;
    player.stamina -= 18;
    audio.dash();
  }
  player.dashTime = Math.max(0, player.dashTime - dt);
  player.swimming = isSwimmable(player.x, player.y) && !player.gliding;
  let speed = player.gliding ? VEHICLE_TUNING.gliderSpeed
    : player.swimming ? PLAYER_TUNING.swimSpeed
    : sprinting ? PLAYER_TUNING.runSpeed : PLAYER_TUNING.walkSpeed;
  if (player.dashTime > 0) speed = PLAYER_TUNING.dashSpeed;
  const biome = biomeAt(player.x, player.y);
  if (biome === 'marsh' && !player.gliding) speed *= 0.82;
  if (biome === 'snow' && !player.gliding && !state.upgrades.snowBoots) speed *= 0.88;
  if (biome === 'dunes' && state.gustFactor > 0.45 && !player.gliding) speed *= 0.86;
  if (inPoisonPool(player.x, player.y) && !onSafeStone(player.x, player.y) && !player.gliding) speed *= 0.62;
  player.moving = move.x !== 0 || move.y !== 0;
  if (player.moving) {
    player.angle = Math.atan2(move.y, move.x);
    player.facing = move.x >= 0 ? 1 : -1;
    player.walkCycle += dt * (sprinting || player.gliding ? 13 : 9.5);
    player.x = clamp(player.x + move.x * speed * dt, 40, WORLD.width - 40);
    player.y = clamp(player.y + move.y * speed * dt, 40, WORLD.height - 40);
    if (player.dashTime > 0 || player.gliding) {
      state.particles.trail(player.x, player.y + 10, player.gliding ? 'rgba(190,242,100,0.9)' : 'rgba(255,201,77,0.9)', 5);
    }
    if (player.swimming && Math.random() < 0.4) {
      state.particles.trail(player.x, player.y + 12, 'rgba(255,255,255,0.8)', 4);
    }
  }
  const staminaRate = sprinting ? (biome === 'snow' && !state.upgrades.snowBoots ? -34 : -24)
    : biome === 'pinewood' ? 26 : biome === 'snow' && !state.upgrades.snowBoots ? 9 : 17;
  player.stamina = clamp(player.stamina + dt * staminaRate, 0, PLAYER_TUNING.maxStamina);
  if (input.mouse.clicked || input.wasPressed('j', 'f')) playerAttack();
}

function updateRegionEffects(dt) {
  state.windAngle = -0.35 + Math.sin(state.time * 0.045) * 0.85;
  state.windFactor = Math.cos(state.player.angle - state.windAngle);
  state.gustFactor = Math.max(0, Math.sin(state.time * 0.23 + 1.2));
  state.hazardCooldown = Math.max(0, state.hazardCooldown - dt);
  const biome = biomeAt(state.player.x, state.player.y);
  state.regionEffect = describeRegionEffect(state, biome);
  const player = state.player;
  if (!player.vehicle && !player.gliding && inPoisonPool(player.x, player.y)
      && !onSafeStone(player.x, player.y) && state.hazardCooldown <= 0) {
    state.hazardCooldown = 1.1;
    hurtPlayer(6);
    announce('Poison pool! Cross on the pale safe stones.');
  }
}

function addHazardRing(x, y, radius, delay, damage, kind) {
  state.hazardRings.push({ x, y, radius, timer: delay, duration: delay, damage, kind });
}

function updateHazardRings(dt) {
  const player = state.player;
  for (const ring of state.hazardRings) {
    ring.timer -= dt;
    if (ring.timer <= 0 && !ring.spent) {
      ring.spent = true;
      state.particles.burst(ring.x, ring.y - 8, ring.kind === 'tide' ? '#67e8f9' : '#ffb020', 30, 260, 0.8, 5.5);
      if (distance(player.x, player.y, ring.x, ring.y) < ring.radius && player.dashTime <= 0) {
        hurtPlayer(ring.damage);
      }
    }
  }
  state.hazardRings = state.hazardRings.filter((ring) => ring.timer > -0.28);
}

function updateEnemies(dt) {
  const player = state.player;
  for (const enemy of state.enemies) {
    if (!enemy.alive) continue;
    enemy.hurtFlash = Math.max(0, enemy.hurtFlash - dt);
    enemy.attackCooldown = Math.max(0, enemy.attackCooldown - dt);
    const tuning = ENEMY_TUNING[enemy.kind];
    const dist = distance(enemy.x, enemy.y, player.x, player.y);
    if (dist < tuning.aggro) enemy.state = 'chase';
    else if (dist > tuning.aggro * 1.7) enemy.state = 'idle';
    enemy.modeTime = Math.max(0, (enemy.modeTime || 0) - dt);
    enemy.attackPose = Math.max(0, (enemy.attackPose || 0) - dt * 1.8);
    if (enemy.state === 'chase') {
      enemy.angle = angleTo(enemy.x, enemy.y, player.x, player.y);
      const stopAt = enemy.kind === 'warden' ? 190 : tuning.radius + 30;
      // Distinct behaviours: wolves circle then lunge, sprites strafe and
      // spit, golems telegraph a slam ring, the Warden volleys tide-orbs
      // and seeds exploding tide rings under the player.
      if (enemy.kind === 'wolf' && enemy.mode === 'lunge-warn') {
        if (enemy.modeTime <= 0) {
          enemy.mode = 'lunge'; enemy.modeTime = 0.34;
          enemy.vx = Math.cos(enemy.angle) * 640;
          enemy.vy = Math.sin(enemy.angle) * 640;
        }
      } else if (enemy.kind === 'wolf' && enemy.mode === 'lunge') {
        enemy.x += enemy.vx * dt; enemy.y += enemy.vy * dt;
        if (dist < 44 && enemy.attackCooldown <= 0) { enemy.attackCooldown = 1.1; hurtPlayer(tuning.damage + 4); }
        if (enemy.modeTime <= 0) { enemy.mode = 'stalk'; enemy.attackCooldown = Math.max(enemy.attackCooldown, 1.4); }
      } else if (enemy.kind === 'golem' && enemy.mode === 'slam-warn') {
        enemy.attackPose = 1;
        if (enemy.modeTime <= 0) { enemy.mode = 'stalk'; enemy.attackCooldown = 2.6; }
      } else if (dist > stopAt) {
        let moveAngle = enemy.angle;
        let speed = tuning.speed;
        if (enemy.kind === 'sprite') {
          moveAngle += Math.sin(state.time * 3.1 + enemy.wander) * 0.85;
          speed *= 1.12;
        }
        if (enemy.kind === 'wolf' && dist < 330) {
          moveAngle += Math.sin(state.time * 1.7 + enemy.wander) * 0.55;
        }
        enemy.x += Math.cos(moveAngle) * speed * dt;
        enemy.y += Math.sin(moveAngle) * speed * dt;
      }
      if (enemy.kind === 'warden') {
        enemy.ringCooldown = Math.max(0, (enemy.ringCooldown ?? 2.2) - dt);
        if (enemy.attackCooldown <= 0 && dist < 720) {
          enemy.attackCooldown = enemy.phase === 2 ? 1.05 : 1.7;
          enemy.attackPose = 1;
          const shots = enemy.phase === 2 ? 5 : 3;
          for (let i = 0; i < shots; i += 1) {
            const a = enemy.angle + (i - (shots - 1) / 2) * 0.24;
            state.projectiles.push({ x: enemy.x, y: enemy.y - 70, vx: Math.cos(a) * 265, vy: Math.sin(a) * 265, life: 3.2, damage: 13 });
          }
          audio.tone(196, 0.4, 'sine', 0.12, 392);
        }
        if (enemy.ringCooldown <= 0 && dist < 760) {
          enemy.ringCooldown = enemy.phase === 2 ? 2.1 : 3.0;
          enemy.attackPose = 1;
          addHazardRing(player.x, player.y, 118, 0.95, 16, 'tide');
          if (enemy.phase === 2) addHazardRing(player.x + 130, player.y - 70, 104, 1.2, 14, 'tide');
        }
      } else if (enemy.kind === 'wolf') {
        if (enemy.mode === 'stalk' && dist > 170 && dist < 360 && enemy.attackCooldown <= 0) {
          enemy.mode = 'lunge-warn'; enemy.modeTime = 0.48; enemy.attackPose = 1;
        } else if (dist < tuning.radius + 34 && enemy.attackCooldown <= 0 && enemy.mode === 'stalk') {
          enemy.attackCooldown = 0.95;
          hurtPlayer(tuning.damage);
        }
      } else if (enemy.kind === 'sprite') {
        if (enemy.attackCooldown <= 0 && dist < 380) {
          enemy.attackCooldown = 2.4;
          enemy.attackPose = 1;
          state.projectiles.push({ x: enemy.x, y: enemy.y - 24, vx: Math.cos(enemy.angle) * 230, vy: Math.sin(enemy.angle) * 230, life: 2.2, damage: 7 });
        }
      } else if (enemy.kind === 'golem') {
        if (enemy.mode === 'stalk' && dist < 165 && enemy.attackCooldown <= 0) {
          enemy.mode = 'slam-warn'; enemy.modeTime = 0.72; enemy.attackPose = 1;
          addHazardRing(enemy.x, enemy.y, 132, 0.72, 18, 'slam');
        }
      }
    } else {
      enemy.wander += dt * 0.5;
      enemy.x = enemy.homeX + Math.sin(enemy.wander) * 46;
      enemy.y = enemy.homeY + Math.cos(enemy.wander * 0.8) * 34;
      enemy.angle = Math.atan2(Math.cos(enemy.wander * 0.8), Math.cos(enemy.wander));
    }
  }
  for (const shot of state.projectiles) {
    shot.life -= dt;
    shot.x += shot.vx * dt;
    shot.y += shot.vy * dt;
    if (distance(shot.x, shot.y, player.x, player.y - 20) < 30) {
      shot.life = 0;
      hurtPlayer(shot.damage || 13);
    }
  }
  state.projectiles = state.projectiles.filter((s) => s.life > 0);
}

function updateDiscovery() {
  for (const landmark of LANDMARKS) {
    if (state.discovered.has(landmark.id)) continue;
    if (distance(state.player.x, state.player.y, landmark.x, landmark.y) < 430) {
      state.discovered.add(landmark.id);
      announce(`Discovered: ${landmark.name} — ${landmark.blurb}`);
    }
  }
}

function updateCamera(dt) {
  const player = state.player;
  const lookX = player.x + Math.cos(player.angle) * (player.vehicle ? 90 : 42);
  const lookY = player.y + Math.sin(player.angle) * (player.vehicle ? 60 : 30) - 24;
  const t = state.frozen ? 1 : Math.min(1, dt * 4.2);
  state.camera.x += (lookX - state.camera.x) * t;
  state.camera.y += (lookY - state.camera.y) * t;
  const targetZoom = player.vehicle?.kind === 'skiff' ? 0.96 : player.gliding ? 0.92 : 1.06;
  state.camera.zoom += (targetZoom - state.camera.zoom) * Math.min(1, dt * 2.4);
  const halfW = VIEW.width / state.camera.zoom / 2;
  const halfH = VIEW.height / state.camera.zoom / 2;
  state.camera.x = clamp(state.camera.x, halfW - 120, WORLD.width - halfW + 120);
  state.camera.y = clamp(state.camera.y, halfH - 100, WORLD.height - halfH + 100);
}

function update(dt) {
  updateClock(dt);
  state.toastTime = Math.max(0, state.toastTime - dt);
  if (state.screen === 'title') {
    state.camera.x = 820 + Math.sin(state.time * 0.07) * 260;
    state.camera.y = 1040 + Math.cos(state.time * 0.05) * 130;
    state.camera.zoom = 1.02;
    if (input.wasPressed('enter') || input.mouse.clicked) {
      state.screen = 'play';
      audio.ensureStarted();
      announce('Follow the gold route to Elder Maren.');
    }
    return;
  }
  if (state.screen === 'won' || state.screen === 'down') {
    if (input.wasPressed('enter')) {
      if (state.screen === 'down') {
        state.player.x = 760; state.player.y = 1210;
        state.player.health = 62;
        state.player.vehicle = null;
        state.vehicles.forEach((v) => { v.rider = false; });
      }
      state.screen = 'play';
    }
    if (input.wasPressed('r')) resetGame();
    return;
  }
  if (input.wasPressed('m', 'tab')) state.mapOpen = !state.mapOpen;
  if (input.wasPressed('h')) state.helpOpen = !state.helpOpen;
  if (input.wasPressed('p')) state.paused = !state.paused;
  if (input.wasPressed('escape')) { state.mapOpen = false; state.helpOpen = false; state.paused = false; }
  if (input.wasPressed('n')) announce(audio.toggleMute() ? 'Sound off.' : 'Sound on.');
  if (input.wasPressed('v')) {
    state.routeVisible = !state.routeVisible;
    announce(state.routeVisible ? 'Quest route shown.' : 'Quest route hidden — explore freely.');
  }
  if (input.wasPressed('r')) { resetGame(); return; }
  if (state.paused || state.mapOpen || state.helpOpen) return;
  if (input.mouse.clicked || input.keys.size > 0) audio.ensureStarted();

  if (state.dialogue) {
    if (input.wasPressed('e', 'enter', ' ')) {
      state.dialogue.line += 1;
      if (state.dialogue.line >= state.dialogue.npc.lines.length) state.dialogue = null;
    }
  } else {
    const action = nearestInteractable();
    state.prompt = action ? action.label : '';
    if (input.wasPressed('e')) interact(action);
  }
  updatePlayer(dt);
  collectNearby();
  updateRegionEffects(dt);
  updateEnemies(dt);
  updateHazardRings(dt);
  updateDiscovery();
  state.particles.update(dt);
  for (const floater of state.floaters) { floater.y -= 46 * dt; floater.life -= dt; }
  state.floaters = state.floaters.filter((floater) => floater.life > 0);
  const questBefore = state.questIndex;
  checkQuestAdvance(state, announce);
  if (state.questIndex !== questBefore && state.wardenDefeated && !currentQuest(state)) {
    state.screen = 'won';
  }
  updateCamera(dt);
  audio.updateAmbience(dt, state.nightFactor);
}

// Exposed for local play-testing and screenshot verification.
window.__tideglass = { get state() { return state; }, resetGame, worldToScreen };

let last = performance.now();
let accumulator = 0;
function frame(now) {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  let stepped = false;
  if (!state.frozen) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      state.time += STEP;
      update(STEP);
      accumulator -= STEP;
      stepped = true;
    }
  } else {
    updateClock(0);
  }
  drawWorld(ctx, state);
  drawInterface(ctx, state);
  if (stepped || state.frozen) input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
