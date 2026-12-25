// Deterministic screenshot scenes: real game states, staged for the dossier.
// Each scene sets the same state a player reaches by playing, then freezes time.
// Order matters: cover (riding the skiff), route map, free-exploration
// discovery, and the Tide Warden boss mid-attack.

export function stageScreenshotScene(state, name) {
  state.screen = 'play';
  state.frozen = true;
  state.time = 12.34;
  state.mapOpen = false;
  state.helpOpen = false;
  state.paused = false;
  state.dialogue = null;
  state.toast = '';
  state.toastTitle = '';
  state.toastTime = 0;
  state.routeVisible = true;
  state.hazardRings = [];
  const player = state.player;
  player.health = 92;
  player.stamina = 84;
  player.dashTime = 0;
  player.vehicle = null;
  player.gliding = false;
  state.vehicles.forEach((v) => { v.rider = false; });

  if (name === 'map') {
    state.questIndex = 5; // Wake the Sky-Mirrors: a long gold route across the vale.
    state.talkedTo.add('elder');
    state.bellRung = true;
    state.craftedTonic = true;
    state.inventory = { shards: 7, herbs: 4, crystals: 0, coins: 18, tonics: 2 };
    state.discovered = new Set(['town', 'pinewatch', 'lake', 'causeway', 'marsh', 'dunes']);
    state.discoveriesFound = new Set(['grotto', 'pine-hollow']);
    state.upgrades.sailBoost = true;
    state.upgrades.lanternRange = true;
    player.x = 760; player.y = 1210; player.angle = -0.5; player.facing = 1;
    state.camera = { x: 760, y: 1180, zoom: 1.02 };
    state.dayFraction = 0.22;
    state.mapOpen = true;
    state.prompt = '';
    state.regionEffect = { label: '', detail: '' };
    return;
  }

  if (name === 'vehicle') {
    state.questIndex = 2; // Sail the Bell Causeway.
    state.talkedTo.add('elder');
    state.inventory = { shards: 5, herbs: 2, crystals: 0, coins: 14, tonics: 1 };
    state.discovered = new Set(['town', 'lake', 'causeway', 'pinewatch']);
    const skiff = state.vehicles[0];
    skiff.x = 1520; skiff.y = 880; skiff.angle = -0.32; skiff.speed = 430; skiff.rider = true;
    player.vehicle = skiff;
    player.x = skiff.x; player.y = skiff.y; player.angle = skiff.angle; player.facing = 1; player.moving = true;
    state.camera = { x: 1660, y: 810, zoom: 1.04 };
    state.dayFraction = 0.3;
    state.prompt = 'Sailing the Wind-Skiff · E to step ashore';
    state.regionEffect = { label: 'Lake wind · TAILWIND', detail: 'Sail speed up' };
    for (let i = 0; i < 22; i += 1) {
      state.particles.trail(skiff.x - 60 - i * 9, skiff.y + 26 + Math.sin(i * 1.7) * 16, 'rgba(255,255,255,0.9)', 4.5);
    }
    return;
  }

  if (name === 'discovery') {
    // Free exploration, off the gold route: the Sunken Bell Grotto puzzle
    // solved, chest open, Sail Boost unlocked. Route line hidden with V.
    state.questIndex = 1;
    state.talkedTo.add('elder');
    state.inventory = { shards: 4, herbs: 3, crystals: 1, coins: 24, tonics: 2 };
    state.discovered = new Set(['town', 'lake', 'causeway']);
    state.discoveriesFound = new Set(['grotto']);
    state.upgrades.sailBoost = true;
    state.puzzleStep = 3;
    state.puzzleLit = new Set(['wave', 'bell', 'star']);
    state.routeVisible = false;
    player.x = 1320; player.y = 1648; player.angle = -1.2; player.facing = 1; player.moving = false;
    player.walkCycle = 0.6;
    const skiff = state.vehicles[0];
    skiff.x = 1085; skiff.y = 1695; skiff.angle = 0.5; skiff.speed = 0; skiff.rider = false;
    state.camera = { x: 1270, y: 1610, zoom: 1.1 };
    state.dayFraction = 0.16;
    state.prompt = '';
    state.toastTitle = 'DISCOVERY';
    state.toast = 'Sunken Bell Grotto · Sail Boost unlocked · +12 coins';
    state.toastTime = 5;
    state.regionEffect = { label: 'Off-route · RESONANCE PUZZLE SOLVED', detail: 'Wave → Bell → Star' };
    for (let i = 0; i < 26; i += 1) {
      state.particles.trail(1320 + Math.sin(i * 2.4) * 90, 1500 + (i % 7) * 18, 'rgba(255,214,120,0.95)', 5);
    }
    return;
  }

  if (name === 'boss') {
    state.questIndex = 7; // The Tide Warden, mid-attack.
    state.talkedTo.add('elder');
    state.bellRung = true;
    state.craftedTonic = true;
    state.mirrorsTurned = 3;
    state.gliderUnlocked = true;
    state.inventory = { shards: 9, herbs: 5, crystals: 4, coins: 31, tonics: 3 };
    state.discovered = new Set(['town', 'pinewatch', 'lake', 'causeway', 'observatory', 'marsh', 'dunes', 'cavern', 'snowgate', 'shrine']);
    state.discoveriesFound = new Set(['grotto', 'pine-hollow', 'resonance-shrine']);
    state.upgrades.sailBoost = true;
    state.upgrades.crystalEdge = true;
    state.sideQuest.done = true;
    player.x = 2920; player.y = 580; player.angle = -0.85; player.facing = 1; player.moving = true;
    player.attackSwing = 0.2;
    player.dashTime = 0.14; // mid-dash through the tide ring
    const warden = state.enemies.find((e) => e.kind === 'warden');
    warden.x = 3140; warden.y = 430; warden.health = Math.round(warden.maxHealth * 0.62);
    warden.state = 'chase'; warden.phase = 2; warden.attackPose = 1; warden.hurtFlash = 0;
    state.projectiles = [
      { x: 3115, y: 445, vx: -210, vy: 85, life: 2, damage: 13 },
      { x: 3065, y: 500, vx: -235, vy: 45, life: 2, damage: 13 },
      { x: 3135, y: 390, vx: -165, vy: 135, life: 2, damage: 13 },
      { x: 3035, y: 545, vx: -190, vy: 20, life: 2, damage: 13 },
    ];
    state.hazardRings = [
      { x: 2920, y: 580, radius: 118, timer: 0.42, duration: 0.95, damage: 16, kind: 'tide' },
      { x: 3115, y: 495, radius: 104, timer: 0.68, duration: 1.2, damage: 14, kind: 'tide' },
    ];
    for (let i = 0; i < 20; i += 1) {
      state.particles.trail(player.x - i * 10, player.y + 14 + Math.sin(i) * 6, 'rgba(255,201,77,0.95)', 5.5);
    }
    state.particles.burst(warden.x - 30, warden.y - 90, '#c4b5fd', 18, 210, 0.8, 5.5);
    state.camera = { x: 3060, y: 520, zoom: 0.95 };
    state.dayFraction = 0.52; // violet dusk
    state.prompt = 'Dash through the tide ring · Space';
    state.regionEffect = { label: 'Snowfields · BITTER COLD', detail: 'Stamina drains faster' };
    return;
  }

  // Cover scene: riding the big-sailed Wind-Skiff out of Lantern Canal Town
  // toward Tideglass Lake. Character, vehicle, landmark, quest, minimap
  // route all readable at thumbnail size; labels kept to a minimum.
  state.questIndex = 1; // Tideglass for the Lamp.
  state.talkedTo.add('elder');
  state.inventory = { shards: 2, herbs: 1, crystals: 0, coins: 12, tonics: 1 };
  state.discovered = new Set(['town', 'lake', 'causeway']);
  const skiff = state.vehicles[0];
  skiff.x = 1150; skiff.y = 1135; skiff.angle = -0.28; skiff.speed = 455; skiff.rider = true;
  player.vehicle = skiff;
  player.x = skiff.x; player.y = skiff.y; player.angle = skiff.angle; player.facing = 1; player.moving = true;
  player.walkCycle = 1.2;
  state.camera = { x: 1120, y: 1110, zoom: 1.2 };
  state.dayFraction = 0.1; // golden morning
  state.prompt = '';
  state.regionEffect = { label: 'Lake wind · TAILWIND', detail: 'Sail speed up' };
  for (let i = 0; i < 26; i += 1) {
    state.particles.trail(skiff.x - 80 - i * 11, skiff.y + 34 + Math.sin(i * 1.6) * 18, 'rgba(255,255,255,0.92)', 5);
  }
}
