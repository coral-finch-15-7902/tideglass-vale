// Interface rendering: HUD, quest tracker, minimap, full route map and screens.

import { VIEW, WORLD, PALETTE, FONT, TITLE_FONT, CONTROLS } from './config.js';
import { LANDMARKS, ROADS } from './world-data.js';
import { currentQuest, questProgressText, routeToQuest, nearestLandmarkName } from './quest-chain-and-route.js';
import { DISCOVERIES, sideQuestText, activeUpgradeLabels } from './discovery-upgrade-region-systems.js';
import { clamp, formatDistance } from './random.js';

function panel(ctx, x, y, w, h, radius = 14) {
  ctx.save();
  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function text(ctx, value, x, y, size = 16, colour = PALETTE.paper, weight = 600, align = 'left', font = FONT) {
  ctx.save();
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 3;
  ctx.fillText(value, x, y);
  ctx.restore();
}

function bar(ctx, x, y, w, h, fraction, colour, label) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,16,24,0.85)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
  ctx.fillStyle = colour;
  const fw = Math.max(0, (w - 4) * clamp(fraction, 0, 1));
  if (fw > 2) {
    ctx.beginPath(); ctx.roundRect(x + 2, y + 2, fw, h - 4, (h - 4) / 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,247,227,0.65)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.stroke();
  text(ctx, label, x + w / 2, y + h - 3.5, 12.5, '#ffffff', 800, 'center');
  ctx.restore();
}

function drawQuestTracker(ctx, state) {
  const quest = currentQuest(state);
  panel(ctx, 16, 74, 348, 118);
  text(ctx, '◆ MAIN QUEST', 32, 98, 13, PALETTE.gold, 900);
  if (!quest) {
    text(ctx, 'The Vale Rings Again', 32, 124, 21, PALETTE.paper, 800);
    text(ctx, 'Free roam: every road is open.', 32, 148, 15, '#cfe8ff', 600);
  } else {
    text(ctx, quest.title, 32, 122, 21, PALETTE.paper, 800);
    const wrapped = wrapText(ctx, questProgressText(state), 316, 14.5);
    wrapped.slice(0, 2).forEach((line, i) => text(ctx, line, 32, 142 + i * 18, 14.5, '#dff3ff', 600));
    const dist = Math.hypot(quest.target.x - state.player.x, quest.target.y - state.player.y);
    text(ctx, `➤ ${quest.target.label} · ${formatDistance(dist)}`, 32, 180, 14, PALETTE.gold, 800);
  }
  // Optional exploration objective, always visible but visually secondary.
  panel(ctx, 16, 200, 348, 38, 12);
  text(ctx, `☆ ${sideQuestText(state)}`, 32, 224, 13.5, '#bff5ec', 800);
}

function wrapText(ctx, value, maxWidth, size) {
  ctx.save();
  ctx.font = `600 ${size}px ${FONT}`;
  const words = value.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  ctx.restore();
  return lines;
}

function drawTitleBadge(ctx, state) {
  if (state.cinematic === 'cover') {
    // Cover information hierarchy: name, quantified promise, world scale,
    // tagline. No quest description here; quests get their own frame.
    panel(ctx, 16, 14, 596, 122, 18);
    text(ctx, 'TIDEGLASS VALE', 34, 50, 31, PALETTE.paper, 900, 'left', TITLE_FONT);
    text(ctx, '10 LANDMARKS · 8 QUEST CHAINS · 3 VEHICLES + GLIDER', 34, 76, 14.5, PALETTE.gold, 900);
    text(ctx, '3,600×2,400 WORLD · 6 HIDDEN DISCOVERIES · 6 NPCs · 1 BOSS', 34, 96, 11.5, '#ffffff', 700);
    text(ctx, 'SAIL THE VALE. AWAKEN THE TIDE.', 34, 118, 13, '#bff5ec', 800);
    return;
  }
  panel(ctx, 16, 14, 348, 52);
  text(ctx, 'TIDEGLASS VALE', 32, 40, 23, PALETTE.paper, 900, 'left', TITLE_FONT);
  const region = nearestLandmarkName(state.player.x, state.player.y) || 'The Open Wilds';
  const clock = state.clockLabel;
  text(ctx, `${region}  ·  ${clock}`, 32, 59, 13.5, '#ffe9a8', 700);
}

function mapTransform(x, y, w, h) {
  const scale = Math.min(w / WORLD.width, h / WORLD.height);
  const ox = x + (w - WORLD.width * scale) / 2;
  const oy = y + (h - WORLD.height * scale) / 2;
  return { scale, ox, oy, toMap: (wx, wy) => ({ x: ox + wx * scale, y: oy + wy * scale }) };
}

function drawMapBase(ctx, state, x, y, w, h, detailed) {
  const { scale, ox, oy, toMap } = mapTransform(x, y, w, h);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.clip();
  // Painted ground as the map itself, so the map always matches the world.
  ctx.drawImage(state.ground, ox, oy, WORLD.width * scale, WORLD.height * scale);
  ctx.fillStyle = 'rgba(10, 30, 44, 0.12)';
  ctx.fillRect(x, y, w, h);
  // Roads.
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.95)';
  ctx.lineWidth = detailed ? 3.6 : 2.6;
  ctx.lineJoin = 'round';
  for (const road of ROADS) {
    ctx.beginPath();
    road.forEach(([wx, wy], i) => {
      const p = toMap(wx, wy);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
  }
  // Quest route.
  const route = routeToQuest(state);
  if (route.length > 1) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = detailed ? 7.5 : 6.5;
    ctx.setLineDash(detailed ? [11, 8] : [13, 8]);
    ctx.lineDashOffset = -state.time * 30;
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 3;
    ctx.beginPath();
    route.forEach(([wx, wy], i) => {
      const p = toMap(wx, wy);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Landmarks: big nodes with a tide-ring halo and typed glyphs, so the
  // connected world reads even at thumbnail size.
  for (const landmark of LANDMARKS) {
    const p = toMap(landmark.x, landmark.y);
    const discovered = state.discovered.has(landmark.id);
    if (detailed) {
      ctx.strokeStyle = 'rgba(103,232,249,0.75)';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(p.x, p.y, 17, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = discovered ? PALETTE.gold : '#cfe8ff';
    ctx.strokeStyle = '#17202b';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, detailed ? 11.5 : 6.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (detailed) {
      const glyph = { town: '⌂', tower: '♜', lake: '≈', bridge: '◉', dome: '☾', reed: '❧', dune: '☀', crystal: '⬣', gate: '∩', shrine: '★' }[landmark.icon] || '●';
      text(ctx, glyph, p.x, p.y + 6, 15, '#17202b', 900, 'center');
      text(ctx, landmark.name, p.x + (landmark.labelDx || 0), p.y - 24 + (landmark.labelDy || 0), 23, '#ffffff', 900, 'center');
    }
  }
  // Vehicles.
  for (const vehicle of state.vehicles) {
    const p = toMap(vehicle.x, vehicle.y);
    ctx.fillStyle = '#19b8a6';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 11); ctx.lineTo(p.x + 9, p.y + 8); ctx.lineTo(p.x - 9, p.y + 8); ctx.closePath();
    ctx.fill(); ctx.stroke();
    if (detailed) text(ctx, vehicle.name, p.x, p.y + 30, 17, '#bff5ec', 850, 'center');
  }
  // Quest target diamond.
  const quest = currentQuest(state);
  if (quest) {
    const p = toMap(quest.target.x, quest.target.y);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#ff5a5a';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    const s = detailed ? 12 : 10.5;
    ctx.fillRect(-s, -s, s * 2, s * 2);
    ctx.strokeRect(-s, -s, s * 2, s * 2);
    ctx.restore();
    if (detailed) text(ctx, `QUEST: ${quest.target.label}`, p.x, p.y + 42, 19, '#ffd7d7', 900, 'center');
  }
  // Hidden discoveries: stars once found, faint question marks with the compass.
  for (const site of DISCOVERIES) {
    const found = state.discoveriesFound.has(site.id);
    if (!found && !state.upgrades.duneCompass && !detailed) continue;
    if (!found && !state.upgrades.duneCompass) continue;
    const p = toMap(site.x, site.y);
    text(ctx, found ? '★' : '?', p.x, p.y + 8, detailed ? 26 : 16, found ? '#ffd166' : '#cfe8ff', 900, 'center');
    if (detailed && found) text(ctx, site.name, p.x, p.y + 32, 17, '#ffe9a8', 850, 'center');
  }
  // Player arrow.
  const pp = toMap(state.player.x, state.player.y);
  ctx.save();
  ctx.translate(pp.x, pp.y);
  ctx.rotate(state.player.angle + Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#0b6e7a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, -17); ctx.lineTo(12, 13); ctx.lineTo(0, 6); ctx.lineTo(-12, 13); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.stroke();
  ctx.restore();
}

function drawMinimap(ctx, state) {
  const w = 420;
  const h = 286;
  const x = VIEW.width - w - 16;
  const y = 14;
  panel(ctx, x - 8, y - 8, w + 16, h + 42);
  text(ctx, 'MAP · GOLD ROUTE', x + 4, y + 4, 15, PALETTE.gold, 900);
  text(ctx, 'M full map', x + w - 4, y + 4, 13.5, '#cfe8ff', 700, 'right');
  drawMapBase(ctx, state, x, y + 14, w, h - 14, false);
  // One-line legend in the panel's bottom strip: route, quest, vehicle.
  const ly = y + h + 23;
  ctx.save();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 4.5;
  ctx.setLineDash([9, 6]);
  ctx.beginPath(); ctx.moveTo(x + 8, ly - 5); ctx.lineTo(x + 44, ly - 5); ctx.stroke();
  ctx.setLineDash([]);
  text(ctx, 'Gold route', x + 52, ly, 13.5, '#ffe9a8', 800);
  ctx.translate(x + 172, ly - 5);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#ff5a5a';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.8;
  ctx.fillRect(-7, -7, 14, 14);
  ctx.strokeRect(-7, -7, 14, 14);
  ctx.restore();
  text(ctx, 'Red quest', x + 190, ly, 13.5, '#ffd7d7', 800);
  ctx.save();
  ctx.fillStyle = '#19b8a6';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x + 302, ly - 14); ctx.lineTo(x + 311, ly + 3); ctx.lineTo(x + 293, ly + 3); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
  text(ctx, 'Teal vehicle', x + 320, ly, 13.5, '#bff5ec', 800);
}

function drawBottomHud(ctx, state) {
  const player = state.player;
  panel(ctx, 16, VIEW.height - 88, 404, 74);
  bar(ctx, 32, VIEW.height - 76, 226, 18, player.health / 100, '#e5484d', `HEALTH ${Math.ceil(player.health)}`);
  bar(ctx, 32, VIEW.height - 52, 226, 15, player.stamina / 100, '#37c978', 'STAMINA');
  const mode = player.vehicle ? `RIDING: ${player.vehicle.name}` : player.gliding ? 'GLIDING' : player.swimming ? 'SWIMMING' : 'ON FOOT';
  text(ctx, mode, 274, VIEW.height - 62, 14.5, PALETTE.gold, 900);
  const upgrades = activeUpgradeLabels(state);
  text(ctx, upgrades.length ? upgrades.slice(0, 2).join(' · ') : (state.gliderUnlocked ? 'G glider ready' : 'Find hidden places ☆'),
    274, VIEW.height - 40, 12, '#bff5ec', 750);
  // Inventory strip.
  const inv = state.inventory;
  panel(ctx, VIEW.width - 486, VIEW.height - 88, 470, 74);
  const slots = [
    ['◆', 'Tideglass', inv.shards, '#67e8f9'],
    ['❧', 'Glow-herbs', inv.herbs, '#a7f3d0'],
    ['⬣', 'Crystals', inv.crystals, '#c4b5fd'],
    ['◉', 'Coins', inv.coins, PALETTE.gold],
    ['⚗', 'Tonics', inv.tonics, '#ffb7d5'],
  ];
  slots.forEach(([icon, label, count, colour], i) => {
    const sx = VIEW.width - 466 + i * 90;
    text(ctx, icon, sx + 34, VIEW.height - 54, 24, colour, 900, 'center');
    text(ctx, String(count), sx + 34, VIEW.height - 32, 18, '#ffffff', 900, 'center');
    text(ctx, label, sx + 34, VIEW.height - 18, 11, '#cfe8ff', 700, 'center');
  });
}

function drawPrompt(ctx, state) {
  if (!state.prompt) return;
  ctx.save();
  ctx.font = `800 19px ${FONT}`;
  const w = ctx.measureText(state.prompt).width + 44;
  const x = (VIEW.width - w) / 2;
  const y = VIEW.height - 168;
  panel(ctx, x, y, w, 46, 23);
  text(ctx, state.prompt, VIEW.width / 2, y + 30, 19, '#ffffff', 850, 'center');
  ctx.restore();
}

function drawDialogue(ctx, state) {
  if (!state.dialogue) return;
  const { npc, line } = state.dialogue;
  panel(ctx, 190, VIEW.height - 252, 900, 118);
  text(ctx, `${npc.name} · ${npc.role}`, 224, VIEW.height - 216, 19, PALETTE.gold, 900);
  wrapText(ctx, npc.lines[line], 820, 19).slice(0, 2)
    .forEach((l, i) => text(ctx, l, 224, VIEW.height - 186 + i * 26, 19, '#ffffff', 600));
  text(ctx, 'E next ▸', 1052, VIEW.height - 150, 15, '#cfe8ff', 800, 'right');
}

function drawRegionChip(ctx, state) {
  const effect = state.regionEffect;
  if (!effect?.label) return;
  ctx.save();
  ctx.font = `850 15px ${FONT}`;
  const label = `${effect.label} — ${effect.detail}`;
  const w = ctx.measureText(label).width + 40;
  panel(ctx, (VIEW.width - w) / 2, VIEW.height - 128, w, 34, 17);
  text(ctx, label, VIEW.width / 2, VIEW.height - 106, 15, '#bff5ec', 850, 'center');
  ctx.restore();
}

function drawToast(ctx, state) {
  if (!state.toast || state.toastTime <= 0) return;
  ctx.save();
  ctx.globalAlpha = clamp(state.toastTime, 0, 1);
  if (state.toastTitle) {
    // Discovery banner: the free-exploration payoff, readable at a glance.
    ctx.font = `850 20px ${FONT}`;
    const w = Math.min(700, Math.max(540, ctx.measureText(state.toast).width + 48));
    panel(ctx, (VIEW.width - w) / 2 - 70, 496, w, 86, 18);
    text(ctx, `★ ${state.toastTitle} ★`, VIEW.width / 2 - 70, 528, 17, PALETTE.gold, 900, 'center');
    text(ctx, state.toast, VIEW.width / 2 - 70, 560, 19, '#ffffff', 850, 'center');
  } else {
    ctx.font = `850 20px ${FONT}`;
    const w = Math.min(920, ctx.measureText(state.toast).width + 56);
    panel(ctx, (VIEW.width - w) / 2, 238, w, 50, 16);
    text(ctx, state.toast, VIEW.width / 2, 270, 20, '#ffe9a8', 850, 'center');
  }
  ctx.restore();
}

function drawBossBar(ctx, state) {
  const warden = state.enemies.find((e) => e.kind === 'warden');
  if (!warden?.alive) return;
  const dist = Math.hypot(warden.x - state.player.x, warden.y - state.player.y);
  if (dist > 780 && state.screen !== 'boss-shot') return;
  panel(ctx, 382, 14, 446, 62);
  text(ctx, 'THE TIDE WARDEN', 605, 40, 19, '#e9d5ff', 900, 'center');
  bar(ctx, 402, 48, 406, 18, warden.health / warden.maxHealth, '#8b5cf6', `${Math.ceil(warden.health)} / ${warden.maxHealth}`);
}

export function drawFullMap(ctx, state) {
  ctx.fillStyle = 'rgba(6, 18, 28, 0.88)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 16, 12, VIEW.width - 32, VIEW.height - 24, 20);
  text(ctx, 'TIDEGLASS VALE — ROUTE MAP', 44, 58, 34, PALETTE.paper, 900, 'left', TITLE_FONT);
  const quest = currentQuest(state);
  text(ctx, quest ? `Gold route → ${quest.target.label}` : 'Every road is open. The vale rings again.',
    VIEW.width - 44, 58, 20, '#ffe9a8', 850, 'right');
  // The map itself fills the frame: no side margins, no control footer.
  drawMapBase(ctx, state, 36, 76, VIEW.width - 72, VIEW.height - 104, true);
  // Compass rose, top-right inside the map.
  ctx.save();
  ctx.translate(VIEW.width - 96, 140);
  ctx.strokeStyle = 'rgba(255,201,77,0.9)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(103,232,249,0.8)';
  ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath(); ctx.moveTo(0, -27); ctx.lineTo(7, 0); ctx.lineTo(-7, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#cfe8ff';
  ctx.beginPath(); ctx.moveTo(0, 27); ctx.lineTo(7, 0); ctx.lineTo(-7, 0); ctx.closePath(); ctx.fill();
  ctx.restore();
  text(ctx, 'N', VIEW.width - 96, 104, 19, PALETTE.gold, 900, 'center');
  // Legend strip along the bottom edge of the map.
  const ly = VIEW.height - 44;
  panel(ctx, 44, ly - 24, 560, 38, 19);
  ctx.save();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 6;
  ctx.setLineDash([12, 8]);
  ctx.beginPath(); ctx.moveTo(66, ly - 5); ctx.lineTo(116, ly - 5); ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  text(ctx, 'Gold route', 126, ly + 2, 17, '#ffe9a8', 850);
  ctx.save();
  ctx.translate(268, ly - 5);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#ff5a5a';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.fillRect(-9, -9, 18, 18);
  ctx.strokeRect(-9, -9, 18, 18);
  ctx.restore();
  text(ctx, 'Red quest', 288, ly + 2, 17, '#ffd7d7', 850);
  ctx.save();
  ctx.fillStyle = '#19b8a6';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(430, ly - 17); ctx.lineTo(442, ly + 6); ctx.lineTo(418, ly + 6); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
  text(ctx, 'Teal vehicle', 452, ly + 2, 17, '#bff5ec', 850);
}

function drawTitleScreen(ctx, state) {
  ctx.fillStyle = 'rgba(8, 22, 34, 0.42)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 290, 92, 700, 520, 24);
  text(ctx, 'TIDEGLASS VALE', VIEW.width / 2, 186, 58, PALETTE.paper, 900, 'center', TITLE_FONT);
  text(ctx, 'SAIL THE VALE. AWAKEN THE TIDE.', VIEW.width / 2, 226, 25, PALETTE.gold, 900, 'center', TITLE_FONT);
  text(ctx, 'AN OPEN-WORLD ADVENTURE', VIEW.width / 2, 254, 16, '#bff5ec', 850, 'center');
  const lines = [
    'The first lantern has gone dark and the glass lake no longer rings.',
    'Cross a living vale on foot, by wind-skiff, mossback mount and glider.',
    'Follow the gold route through canal town, pinewood, marsh, dunes,',
    'observatory and crystal cavern — then face the Tide Warden.',
  ];
  lines.forEach((line, i) => text(ctx, line, VIEW.width / 2, 282 + i * 30, 18.5, '#eaf6ff', 600, 'center'));
  const pulse = 0.72 + Math.sin(state.time * 3) * 0.28;
  ctx.save();
  ctx.globalAlpha = pulse;
  text(ctx, 'Press ENTER or click to begin', VIEW.width / 2, 448, 25, '#ffffff', 900, 'center');
  ctx.restore();
  text(ctx, 'WASD move · Mouse strike · E talk / ride · M route map · H help', VIEW.width / 2, 500, 16.5, '#cfe8ff', 750, 'center');
  text(ctx, '10 landmarks · 8 quests · 6 hidden discoveries · sail, ride, glide', VIEW.width / 2, 540, 17, PALETTE.gold, 850, 'center');
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(8, 20, 30, 0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 340, 86, 600, 548, 20);
  text(ctx, 'HOW TO PLAY', VIEW.width / 2, 140, 32, PALETTE.paper, 900, 'center', TITLE_FONT);
  CONTROLS.forEach(([key, action], i) => {
    text(ctx, key, 420, 190 + i * 38, 18, PALETTE.gold, 900);
    text(ctx, action, 640, 190 + i * 38, 18, '#eaf6ff', 650);
  });
  text(ctx, 'Follow the gold route. Gather, craft, ride, glide — relight the shrine.', VIEW.width / 2, 592, 16.5, '#cfe8ff', 750, 'center');
}

function drawEndScreen(ctx, state, won) {
  ctx.fillStyle = won ? 'rgba(30, 26, 8, 0.45)' : 'rgba(30, 8, 12, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 320, 180, 640, 340, 24);
  text(ctx, won ? 'THE VALE RINGS AGAIN' : 'THE LANTERN GUTTERS…', VIEW.width / 2, 268, 40, PALETTE.paper, 900, 'center', TITLE_FONT);
  const lines = won
    ? ['The first lantern burns over the summit shrine,', 'and Tideglass Lake answers with a clear bell tone.', '', `Quests complete · Coins gathered: ${state.inventory.coins}`]
    : ['You wake at the canal town dock, lantern still lit.', 'The gold route remembers where you were going.'];
  lines.forEach((line, i) => text(ctx, line, VIEW.width / 2, 322 + i * 30, 19, '#eaf6ff', 600, 'center'));
  text(ctx, won ? 'Press ENTER to keep exploring · R to restart' : 'Press ENTER to recover · R to restart',
    VIEW.width / 2, 478, 20, PALETTE.gold, 900, 'center');
}

export function drawInterface(ctx, state) {
  if (state.screen === 'title') {
    drawTitleScreen(ctx, state);
    return;
  }
  if (state.mapOpen) { drawFullMap(ctx, state); return; }
  if (state.cinematic !== 'boss') drawTitleBadge(ctx, state);
  if (!state.cinematic) {
    drawQuestTracker(ctx, state);
    drawMinimap(ctx, state);
    drawBottomHud(ctx, state);
  }
  drawBossBar(ctx, state);
  drawRegionChip(ctx, state);
  drawPrompt(ctx, state);
  drawDialogue(ctx, state);
  drawToast(ctx, state);
  if (state.helpOpen) drawHelp(ctx);
  if (state.paused && !state.mapOpen && !state.helpOpen) {
    ctx.fillStyle = 'rgba(8,20,30,0.45)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text(ctx, 'PAUSED', VIEW.width / 2, VIEW.height / 2, 52, '#ffffff', 900, 'center', TITLE_FONT);
    text(ctx, 'P to resume', VIEW.width / 2, VIEW.height / 2 + 42, 20, '#cfe8ff', 750, 'center');
  }
  if (state.screen === 'won') drawEndScreen(ctx, state, true);
  if (state.screen === 'down') drawEndScreen(ctx, state, false);
}
