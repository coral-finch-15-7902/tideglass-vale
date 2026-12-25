// Interface rendering: HUD, quest tracker, minimap, full route map and screens.

import { VIEW, WORLD, PALETTE, FONT, TITLE_FONT, CONTROLS } from './config.js';
import { LANDMARKS, ROADS } from './world-data.js';
import { currentQuest, questProgressText, routeToQuest, nearestLandmarkName } from './quests.js';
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
  panel(ctx, 18, 86, 392, 130);
  text(ctx, '◆ MAIN QUEST', 36, 114, 14, PALETTE.gold, 900);
  if (!quest) {
    text(ctx, 'The Vale Rings Again', 36, 142, 23, PALETTE.paper, 800);
    text(ctx, 'Free roam: every road is open.', 36, 168, 16, '#cfe8ff', 600);
    return;
  }
  text(ctx, quest.title, 36, 142, 23, PALETTE.paper, 800);
  const wrapped = wrapText(ctx, questProgressText(state), 356, 15.5);
  wrapped.slice(0, 2).forEach((line, i) => text(ctx, line, 36, 164 + i * 20, 15.5, '#dff3ff', 600));
  const dist = Math.hypot(quest.target.x - state.player.x, quest.target.y - state.player.y);
  text(ctx, `➤ ${quest.target.label} · ${formatDistance(dist)}`, 36, 206, 14.5, PALETTE.gold, 800);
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
  panel(ctx, 18, 16, 392, 60);
  text(ctx, 'TIDEGLASS VALE', 36, 44, 25, PALETTE.paper, 900, 'left', TITLE_FONT);
  const region = nearestLandmarkName(state.player.x, state.player.y) || 'The Open Wilds';
  const clock = state.clockLabel;
  text(ctx, `${region}  ·  ${clock}`, 36, 67, 14.5, '#ffe9a8', 700);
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
  ctx.lineWidth = detailed ? 3.4 : 2.2;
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
    ctx.lineWidth = detailed ? 5 : 3.4;
    ctx.setLineDash([10, 8]);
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
  // Landmarks.
  for (const landmark of LANDMARKS) {
    const p = toMap(landmark.x, landmark.y);
    const discovered = state.discovered.has(landmark.id);
    ctx.fillStyle = discovered ? PALETTE.gold : '#cfe8ff';
    ctx.strokeStyle = '#17202b';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(p.x, p.y, detailed ? 7 : 4.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (detailed) {
      text(ctx, landmark.name, p.x, p.y - 13, 16.5, '#ffffff', 900, 'center');
    }
  }
  // Vehicles.
  for (const vehicle of state.vehicles) {
    const p = toMap(vehicle.x, vehicle.y);
    ctx.fillStyle = '#19b8a6';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 8); ctx.lineTo(p.x + 7, p.y + 6); ctx.lineTo(p.x - 7, p.y + 6); ctx.closePath();
    ctx.fill(); ctx.stroke();
    if (detailed) text(ctx, vehicle.name, p.x, p.y + 24, 13.5, '#bff5ec', 800, 'center');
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
    const s = detailed ? 12 : 8;
    ctx.fillRect(-s, -s, s * 2, s * 2);
    ctx.strokeRect(-s, -s, s * 2, s * 2);
    ctx.restore();
    if (detailed) text(ctx, `QUEST: ${quest.target.label}`, p.x, p.y + 34, 15, '#ffd7d7', 900, 'center');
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
  ctx.moveTo(0, -13); ctx.lineTo(9, 10); ctx.lineTo(0, 5); ctx.lineTo(-9, 10); ctx.closePath();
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
  const w = 300;
  const h = 204;
  const x = VIEW.width - w - 18;
  const y = 16;
  panel(ctx, x - 8, y - 8, w + 16, h + 44);
  text(ctx, 'MAP · ROUTE', x + 4, y + 2, 13.5, PALETTE.gold, 900);
  text(ctx, 'M full map', x + w - 4, y + 2, 13, '#cfe8ff', 700, 'right');
  drawMapBase(ctx, state, x, y + 12, w, h - 12, false);
}

function drawBottomHud(ctx, state) {
  const player = state.player;
  panel(ctx, 18, VIEW.height - 104, 430, 88);
  bar(ctx, 36, VIEW.height - 90, 250, 19, player.health / 100, '#e5484d', `HEALTH ${Math.ceil(player.health)}`);
  bar(ctx, 36, VIEW.height - 64, 250, 16, player.stamina / 100, '#37c978', 'STAMINA');
  const mode = player.vehicle ? `RIDING: ${player.vehicle.name}` : player.gliding ? 'GLIDING' : player.swimming ? 'SWIMMING' : 'ON FOOT';
  text(ctx, mode, 302, VIEW.height - 74, 15, PALETTE.gold, 900);
  text(ctx, state.gliderUnlocked ? 'G glider ready' : 'Mirrors unlock glider', 302, VIEW.height - 52, 13, '#cfe8ff', 650);
  // Inventory strip.
  const inv = state.inventory;
  panel(ctx, VIEW.width - 560, VIEW.height - 104, 542, 88);
  const slots = [
    ['◆', 'Tideglass', inv.shards, '#67e8f9'],
    ['❧', 'Glow-herbs', inv.herbs, '#a7f3d0'],
    ['⬣', 'Crystals', inv.crystals, '#c4b5fd'],
    ['◉', 'Coins', inv.coins, PALETTE.gold],
    ['⚗', 'Tonics', inv.tonics, '#ffb7d5'],
  ];
  slots.forEach(([icon, label, count, colour], i) => {
    const sx = VIEW.width - 536 + i * 104;
    text(ctx, icon, sx + 34, VIEW.height - 62, 27, colour, 900, 'center');
    text(ctx, String(count), sx + 34, VIEW.height - 38, 19, '#ffffff', 900, 'center');
    text(ctx, label, sx + 34, VIEW.height - 22, 11.5, '#cfe8ff', 700, 'center');
  });
  text(ctx, 'WASD move · Click strike · E ride/talk · M map · H help', VIEW.width / 2, VIEW.height - 114, 14.5, 'rgba(255,247,227,0.92)', 750, 'center');
}

function drawPrompt(ctx, state) {
  if (!state.prompt) return;
  ctx.save();
  ctx.font = `800 19px ${FONT}`;
  const w = ctx.measureText(state.prompt).width + 44;
  const x = (VIEW.width - w) / 2;
  const y = VIEW.height - 196;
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

function drawToast(ctx, state) {
  if (!state.toast || state.toastTime <= 0) return;
  ctx.save();
  ctx.globalAlpha = clamp(state.toastTime, 0, 1);
  ctx.font = `850 21px ${FONT}`;
  const w = Math.min(920, ctx.measureText(state.toast).width + 56);
  panel(ctx, (VIEW.width - w) / 2, 128, w, 52, 16);
  text(ctx, state.toast, VIEW.width / 2, 162, 21, '#ffe9a8', 850, 'center');
  ctx.restore();
}

function drawBossBar(ctx, state) {
  const warden = state.enemies.find((e) => e.kind === 'warden');
  if (!warden?.alive) return;
  const dist = Math.hypot(warden.x - state.player.x, warden.y - state.player.y);
  if (dist > 780 && state.screen !== 'boss-shot') return;
  panel(ctx, 330, 16, 620, 64);
  text(ctx, 'THE TIDE WARDEN · Keeper of the First Lantern', VIEW.width / 2, 42, 18, '#e9d5ff', 900, 'center');
  bar(ctx, 356, 50, 568, 18, warden.health / warden.maxHealth, '#8b5cf6', `${Math.ceil(warden.health)} / ${warden.maxHealth}`);
}

export function drawFullMap(ctx, state) {
  ctx.fillStyle = 'rgba(8, 20, 30, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 54, 34, VIEW.width - 108, VIEW.height - 68, 20);
  text(ctx, 'TIDEGLASS VALE — ROUTE MAP', VIEW.width / 2, 78, 30, PALETTE.paper, 900, 'center', TITLE_FONT);
  const quest = currentQuest(state);
  text(ctx, quest ? `Gold route → ${quest.target.label} · red diamond is the quest target · teal sails are vehicles`
    : 'Every road is open. The vale rings again.', VIEW.width / 2, 106, 16.5, '#ffe9a8', 750, 'center');
  drawMapBase(ctx, state, 84, 122, VIEW.width - 168, VIEW.height - 216, true);
  text(ctx, 'M / Tab / Esc — close map      WASD move      E ride skiff or mossback      Cross the whole vale on foot, sail, mount or glider',
    VIEW.width / 2, VIEW.height - 58, 16, '#dff3ff', 800, 'center');
}

function drawTitleScreen(ctx, state) {
  ctx.fillStyle = 'rgba(8, 22, 34, 0.42)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 290, 92, 700, 520, 24);
  text(ctx, 'TIDEGLASS VALE', VIEW.width / 2, 190, 58, PALETTE.paper, 900, 'center', TITLE_FONT);
  text(ctx, 'Lanterns Across the Open Wilds', VIEW.width / 2, 230, 24, PALETTE.gold, 800, 'center', TITLE_FONT);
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
  text(ctx, '8 quests · 10 landmarks · 3 ways to travel · 1 Warden', VIEW.width / 2, 540, 17, PALETTE.gold, 850, 'center');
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
  drawTitleBadge(ctx, state);
  drawQuestTracker(ctx, state);
  drawMinimap(ctx, state);
  drawBottomHud(ctx, state);
  drawBossBar(ctx, state);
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
