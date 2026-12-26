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
  state.cinematic = null;
  state.hazardRings = [];
  state.floaters = [];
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
    state.vehicles[0].x = 1010; state.vehicles[0].y = 1330; // Wind-Skiff, clear of labels
    state.vehicles[1].x = 1010; state.vehicles[1].y = 560; // Mossback east of Pinewood
    state.vehicles[2].x = 1010; state.vehicles[2].y = 1960; // Marsh Skiff east of marsh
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
    // Free exploration in a second biome: the Hourglass Ruin in the dunes,
    // reached on the Mossback Mount. Dune Compass unlocked, chest open.
    state.questIndex = 5;
    state.talkedTo.add('elder');
    state.bellRung = true;
    state.inventory = { shards: 6, herbs: 3, crystals: 1, coins: 38, tonics: 2 };
    state.discovered = new Set(['town', 'lake', 'causeway', 'marsh', 'dunes', 'observatory']);
    state.discoveriesFound = new Set(['grotto', 'hourglass']);
    state.upgrades.sailBoost = true;
    state.upgrades.duneCompass = true;
    state.routeVisible = false;
    const mount = state.vehicles[1];
    mount.x = 2500; mount.y = 2265; mount.angle = -0.5; mount.speed = 300; mount.rider = true;
    player.vehicle = mount;
    player.x = mount.x; player.y = mount.y; player.angle = mount.angle; player.facing = 1; player.moving = true;
    player.walkCycle = 0.8;
    state.camera = { x: 2590, y: 2175, zoom: 1.18 };
    state.dayFraction = 0.44; // late gold over the dunes
    state.prompt = '';
    state.toastTitle = 'DISCOVERY';
    state.toast = 'Hourglass Ruin · Dune Compass unlocked · +18 coins';
    state.toastTime = 5;
    state.regionEffect = { label: 'Off-route · HIDDEN PLACE FOUND (2/6)', detail: 'The glass turns when the wind drops' };
    for (let i = 0; i < 30; i += 1) {
      state.particles.trail(2680 + Math.sin(i * 2.4) * 110, 2050 + (i % 7) * 20, 'rgba(255,214,120,0.95)', 5);
    }
    for (let i = 0; i < 20; i += 1) {
      state.particles.trail(mount.x - 60 - i * 13, mount.y + 30 + Math.sin(i * 1.7) * 14, 'rgba(255,226,160,0.9)', 4.6);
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
    state.routeVisible = false; // gold line hidden: the fight owns the frame
    // One clear exchange: the player dashes out of the tide ring and lands
    // a sword hit (flash, sparks, damage number) while the Warden, staff
    // raised mid-cast, answers with tide-orbs.
    player.x = 2870; player.y = 665; player.angle = -0.62; player.facing = 1; player.moving = true;
    player.attackSwing = 0.26; // blade sweeping up through the arc
    player.dashTime = 0.14; // mid-dash through the tide ring
    const warden = state.enemies.find((e) => e.kind === 'warden');
    warden.x = 3065; warden.y = 640; warden.health = Math.round(warden.maxHealth * 0.62);
    warden.state = 'chase'; warden.phase = 2; warden.attackPose = 1; warden.hurtFlash = 0.22;
    state.floaters = [{
      x: warden.x - 86, y: warden.y - 118, text: '-34', colour: '#ffe9a8',
      size: 34, life: 0.95, maxLife: 0.95,
    }];
    state.projectiles = [
      { x: 2990, y: 485, vx: -200, vy: 95, life: 2, damage: 13 },
      { x: 2960, y: 530, vx: -230, vy: 40, life: 2, damage: 13 },
      { x: 3020, y: 445, vx: -160, vy: 140, life: 2, damage: 13 },
    ];
    state.hazardRings = [
      { x: 2850, y: 630, radius: 112, timer: 0.42, duration: 0.95, damage: 16, kind: 'tide' },
    ];
    for (let i = 0; i < 20; i += 1) {
      state.particles.trail(player.x - 14 - i * 11, player.y + 16 + Math.sin(i) * 6, 'rgba(255,201,77,0.95)', 5.5);
    }
    state.particles.burst(warden.x - 40, warden.y - 15, '#ffd166', 16, 230, 0.7, 5);
    state.particles.burst(warden.x - 40, warden.y - 15, '#ffffff', 10, 180, 0.6, 4);
    state.camera = { x: 2948, y: 590, zoom: 1.31 }; // ~17% closer, crown clear of the boss bar
    state.dayFraction = 0.56; // deep violet dusk: Warden aura owns the frame
    state.cinematic = 'boss'; // boss bar + one damage number only
    state.prompt = '';
    state.regionEffect = { label: '', detail: '' };
    return;
  }

  // Cover scene: the memory picture. The Wind-Skiff crosses glowing
  // tide-rings toward the giant Sunken Bell, gold trail leading the eye.
  // Cinematic UI: title block and one quest line, no minimap or HUD.
  state.questIndex = 1; // Tideglass for the Lamp.
  state.talkedTo.add('elder');
  state.inventory = { shards: 2, herbs: 1, crystals: 0, coins: 12, tonics: 1 };
  state.discovered = new Set(['town', 'lake', 'causeway']);
  state.routeVisible = false;
  state.cinematic = 'cover';
  const skiff = state.vehicles[0];
  skiff.x = 1005; skiff.y = 1635; skiff.angle = -0.42; skiff.speed = 455; skiff.rider = true;
  state.vehicles.slice(1).forEach((v, i) => { v.x = 300 + i * 140; v.y = 300; });
  player.vehicle = skiff;
  player.x = skiff.x; player.y = skiff.y; player.angle = skiff.angle; player.facing = 1; player.moving = true;
  player.walkCycle = 1.2;
  state.camera = { x: 1148, y: 1512, zoom: 1.49 }; // bell +5%, skiff a touch larger
  state.dayFraction = 0.52; // blue dusk: deep teal world, amber bell
  state.prompt = '';
  state.regionEffect = { label: '', detail: '' };
  // Golden tide trail from the skiff's wake curving to the bell.
  for (let i = 0; i < 44; i += 1) {
    const t = i / 43;
    const tx = skiff.x - 70 + t * 330;
    const ty = skiff.y + 36 - t * 120 + Math.sin(t * 5.2) * 26;
    state.particles.trail(tx, ty, i % 3 ? 'rgba(255,201,77,0.95)' : 'rgba(103,232,249,0.95)', 5.5 - t * 2);
  }
  for (let i = 0; i < 20; i += 1) {
    state.particles.trail(skiff.x - 80 - i * 12, skiff.y + 40 + Math.sin(i * 1.6) * 16, 'rgba(255,255,255,0.92)', 5);
  }
}
