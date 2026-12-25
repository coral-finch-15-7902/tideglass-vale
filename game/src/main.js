// Tideglass Vale: game state, simulation loop, combat, travel and quest flow.

import { VIEW, WORLD, STEP, PLAYER_TUNING, VEHICLE_TUNING, ENEMY_TUNING } from './config.js';
import { LANDMARKS, NPCS, buildBuildings, scatterProps } from './world-data.js';
import { paintGroundLayer, isSwimmable, biomeAt } from './terrain.js';
import { createPlayer, createVehicles, createEnemies, createCollectibles, ParticleField } from './entities.js';
import { checkQuestAdvance, currentQuest } from './quests.js';
import { Input } from './input.js';
import { ValeAudio } from './audio.js';
import { drawWorld, worldToScreen } from './render-world.js';
import { drawInterface } from './render-ui.js';
import { stageScreenshotScene } from './shots.js';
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

function announce(message) {
  state.toast = message;
  state.toastTime = 4.2;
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
  let best = null;
  let bestDist = 96;
  for (const npc of state.npcs) {
    const d = distance(player.x, player.y, npc.x, npc.y);
    if (d < bestDist) { bestDist = d; best = { kind: 'npc', npc, label: `E — Talk to ${npc.name}` }; }
  }
  for (const vehicle of state.vehicles) {
    const d = distance(player.x, player.y, vehicle.x, vehicle.y);
    if (d < VEHICLE_TUNING.boardDistance + 30 && d < bestDist + 30) {
      best = { kind: 'vehicle', vehicle, label: `E — Ride the ${vehicle.name}` };
      bestDist = d;
    }
  }
  for (const item of state.collectibles) {
    if (item.taken) continue;
    if (item.kind !== 'mirror' && item.kind !== 'bell') continue;
    const d = distance(player.x, player.y, item.x, item.y);
    if (d < 92 && d < bestDist) {
      best = item.kind === 'mirror'
        ? { kind: 'mirror', item, label: 'E — Turn the sky-mirror' }
        : { kind: 'bell', item, label: 'E — Ring the bell buoy' };
      bestDist = d;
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
    damageEnemy(enemy, PLAYER_TUNING.attackDamage + state.inventory.crystals * 2);
  }
  if (hitAny) audio.hit();
}

function damageEnemy(enemy, amount) {
  enemy.health -= amount;
  enemy.hurtFlash = 0.22;
  enemy.state = 'chase';
  state.particles.burst(enemy.x, enemy.y - 30, enemy.kind === 'warden' ? '#c4b5fd' : '#ffd166', 12, 170, 0.55, 4.5);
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
    if (state.inventory.herbs >= 3) {
      state.inventory.herbs -= 3;
      state.inventory.tonics += 1;
      state.craftedTonic = true;
      announce('Tonic crafted. Press T to drink.');
      audio.craft();
    } else announce(`Crafting needs 3 glow-herbs (you have ${state.inventory.herbs}).`);
  }
  if (input.wasPressed('t')) {
    if (state.inventory.tonics > 0 && player.health < PLAYER_TUNING.maxHealth) {
      state.inventory.tonics -= 1;
      player.health = Math.min(PLAYER_TUNING.maxHealth, player.health + 45);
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
      vehicle.speed += (tuning.speed - vehicle.speed) * Math.min(1, dt * 1.7);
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
  if (biome === 'snow' && !player.gliding) speed *= 0.88;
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
  player.stamina = clamp(player.stamina + dt * (sprinting ? -24 : 17), 0, PLAYER_TUNING.maxStamina);
  if (input.mouse.clicked || input.wasPressed('j', 'f')) playerAttack();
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
    if (enemy.state === 'chase') {
      enemy.angle = angleTo(enemy.x, enemy.y, player.x, player.y);
      const stopAt = enemy.kind === 'warden' ? 190 : tuning.radius + 30;
      if (dist > stopAt) {
        enemy.x += Math.cos(enemy.angle) * tuning.speed * dt;
        enemy.y += Math.sin(enemy.angle) * tuning.speed * dt;
      }
      if (enemy.kind === 'warden') {
        if (enemy.attackCooldown <= 0 && dist < 720) {
          enemy.attackCooldown = enemy.phase === 2 ? 1.05 : 1.7;
          const shots = enemy.phase === 2 ? 5 : 3;
          for (let i = 0; i < shots; i += 1) {
            const a = enemy.angle + (i - (shots - 1) / 2) * 0.24;
            state.projectiles.push({ x: enemy.x, y: enemy.y - 70, vx: Math.cos(a) * 265, vy: Math.sin(a) * 265, life: 3.2 });
          }
          audio.tone(196, 0.4, 'sine', 0.12, 392);
        }
      } else if (dist < tuning.radius + 34 && enemy.attackCooldown <= 0) {
        enemy.attackCooldown = 0.95;
        hurtPlayer(tuning.damage);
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
      hurtPlayer(13);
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
  updateEnemies(dt);
  updateDiscovery();
  state.particles.update(dt);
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
