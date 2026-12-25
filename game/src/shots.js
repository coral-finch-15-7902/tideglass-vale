// Deterministic screenshot scenes: real game states, staged for the dossier.
// Each scene sets the same state a player reaches by playing, then freezes time.

export function stageScreenshotScene(state, name) {
  state.screen = 'play';
  state.frozen = true;
  state.time = 12.34;
  state.mapOpen = false;
  state.helpOpen = false;
  state.paused = false;
  state.dialogue = null;
  state.toast = '';
  state.toastTime = 0;
  const player = state.player;
  player.health = 92;
  player.stamina = 84;

  if (name === 'map') {
    state.questIndex = 5; // Wake the Sky-Mirrors: a long gold route across the vale.
    state.talkedTo.add('elder');
    state.bellRung = true;
    state.craftedTonic = true;
    state.inventory = { shards: 7, herbs: 4, crystals: 0, coins: 18, tonics: 2 };
    state.discovered = new Set(['town', 'pinewatch', 'lake', 'causeway', 'marsh', 'dunes']);
    player.x = 760; player.y = 1210; player.angle = -0.5; player.facing = 1;
    state.camera = { x: 760, y: 1180, zoom: 1.02 };
    state.dayFraction = 0.22;
    state.mapOpen = true;
    state.prompt = '';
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
    // Wake sparkles behind the hull.
    for (let i = 0; i < 22; i += 1) {
      state.particles.trail(skiff.x - 60 - i * 9, skiff.y + 26 + Math.sin(i * 1.7) * 16, 'rgba(255,255,255,0.9)', 4.5);
    }
    return;
  }

  if (name === 'boss') {
    state.questIndex = 7; // The Tide Warden.
    state.talkedTo.add('elder');
    state.bellRung = true;
    state.craftedTonic = true;
    state.mirrorsTurned = 3;
    state.gliderUnlocked = true;
    state.inventory = { shards: 9, herbs: 5, crystals: 4, coins: 31, tonics: 3 };
    state.discovered = new Set(['town', 'pinewatch', 'lake', 'causeway', 'observatory', 'marsh', 'dunes', 'cavern', 'snowgate', 'shrine']);
    player.x = 3060; player.y = 580; player.angle = -0.9; player.facing = 1; player.moving = true;
    player.attackSwing = 0.18;
    const warden = state.enemies.find((e) => e.kind === 'warden');
    warden.x = 3220; warden.y = 430; warden.health = Math.round(warden.maxHealth * 0.68); warden.state = 'chase';
    state.projectiles = [
      { x: 3160, y: 470, vx: -160, vy: 90, life: 2 },
      { x: 3110, y: 520, vx: -190, vy: 40, life: 2 },
      { x: 3185, y: 405, vx: -120, vy: 130, life: 2 },
    ];
    for (let i = 0; i < 16; i += 1) {
      state.particles.trail(player.x - i * 8, player.y + 12 + Math.sin(i) * 5, 'rgba(255,201,77,0.95)', 5);
    }
    state.camera = { x: 2920, y: 450, zoom: 0.98 };
    state.dayFraction = 0.52; // violet dusk
    state.prompt = 'Strike the Warden · Space to dash through tide-orbs';
    return;
  }

  // Cover scene: canal town, dock, skiff, lake and landmarks in one frame.
  state.questIndex = 1; // Tideglass for the Lamp.
  state.talkedTo.add('elder');
  state.inventory = { shards: 2, herbs: 1, crystals: 0, coins: 12, tonics: 1 };
  state.discovered = new Set(['town', 'lake', 'pinewatch', 'causeway']);
  player.x = 1040; player.y = 1070; player.angle = 0.35; player.facing = 1; player.moving = true;
  player.walkCycle = 1.2;
  const skiff = state.vehicles[0];
  skiff.x = 1170; skiff.y = 1190; skiff.angle = -0.2; skiff.speed = 0; skiff.rider = false;
  state.camera = { x: 1120, y: 1010, zoom: 1.06 };
  state.dayFraction = 0.1; // golden morning
  state.prompt = 'E — Ride the Wind-Skiff';
}
