// World rendering: painted ground, props, buildings, people, vehicles and foes.

import { VIEW, PALETTE } from './config.js';
import { GROUND_SCALE } from './terrain.js';
import { LANDMARKS } from './world-data.js';
import { currentQuest } from './quests.js';
import { clamp } from './random.js';

export function worldToScreen(state, x, y) {
  const cam = state.camera;
  return {
    x: (x - cam.x) * cam.zoom + VIEW.width / 2,
    y: (y - cam.y) * cam.zoom + VIEW.height / 2,
  };
}

function visible(state, x, y, margin = 160) {
  const p = worldToScreen(state, x, y);
  return p.x > -margin && p.x < VIEW.width + margin && p.y > -margin && p.y < VIEW.height + margin;
}

function ellipse(ctx, x, y, rx, ry, colour) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = colour;
  ctx.fill();
}

function shadow(ctx, x, y, rx) {
  ellipse(ctx, x, y, rx, rx * 0.32, 'rgba(20, 40, 30, 0.28)');
}

function drawGround(ctx, state) {
  const cam = state.camera;
  const viewW = VIEW.width / cam.zoom;
  const viewH = VIEW.height / cam.zoom;
  const sx = (cam.x - viewW / 2) * GROUND_SCALE;
  const sy = (cam.y - viewH / 2) * GROUND_SCALE;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(state.ground, sx, sy, viewW * GROUND_SCALE, viewH * GROUND_SCALE, 0, 0, VIEW.width, VIEW.height);
  // Animated sparkle on the lake.
  const t = state.time;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 26; i += 1) {
    const wx = 1250 + ((i * 173 + Math.sin(t * 0.7 + i) * 30) % 1080);
    const wy = 760 + ((i * 97) % 640);
    if (!visible(state, wx, wy, 40)) continue;
    const p = worldToScreen(state, wx, wy);
    const w = (14 + (i % 4) * 7) * cam.zoom;
    ctx.beginPath();
    ctx.moveTo(p.x - w / 2, p.y);
    ctx.quadraticCurveTo(p.x, p.y - 3, p.x + w / 2, p.y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRouteInWorld(ctx, state) {
  const quest = currentQuest(state);
  if (!quest || state.screen !== 'play') return;
  const points = [[state.player.x, state.player.y], ...quest.route, [quest.target.x, quest.target.y]];
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 201, 77, 0.95)';
  ctx.lineWidth = 5;
  ctx.setLineDash([16, 14]);
  ctx.lineDashOffset = -state.time * 46;
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 4;
  ctx.beginPath();
  points.forEach(([x, y], i) => {
    const p = worldToScreen(state, x, y);
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  // Objective beacon: a column of light and a bouncing marker.
  const target = worldToScreen(state, quest.target.x, quest.target.y);
  const grad = ctx.createLinearGradient(target.x, target.y - 260, target.x, target.y);
  grad.addColorStop(0, 'rgba(255,201,77,0)');
  grad.addColorStop(1, 'rgba(255,201,77,0.5)');
  ctx.fillStyle = grad;
  ctx.fillRect(target.x - 13, target.y - 260, 26, 260);
  const bob = Math.sin(state.time * 3.2) * 8;
  ctx.translate(target.x, target.y - 92 + bob);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = PALETTE.gold;
  ctx.strokeStyle = '#7a4b00';
  ctx.lineWidth = 3;
  ctx.fillRect(-15, -15, 30, 30);
  ctx.strokeRect(-15, -15, 30, 30);
  ctx.restore();
}

function drawProp(ctx, state, prop) {
  const p = worldToScreen(state, prop.x, prop.y);
  const z = state.camera.zoom * prop.s;
  const sway = Math.sin(state.time * 1.4 + prop.sway) * 2.2;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(z, z);
  switch (prop.kind) {
    case 'pine': case 'snowpine': {
      shadow(ctx, 0, 4, 26);
      ctx.fillStyle = '#6b4423';
      ctx.fillRect(-4, -16, 8, 20);
      const greens = prop.kind === 'snowpine' ? ['#2e6b57', '#3a8266', '#eef6ff'] : ['#1d5c46', '#2e7d5b', '#3f9a6b'];
      greens.forEach((colour, i) => {
        ctx.beginPath();
        const w = 34 - i * 8;
        const top = -78 + i * 22;
        ctx.moveTo(sway * (i + 1) * 0.4, top);
        ctx.lineTo(-w / 2, top + 38);
        ctx.lineTo(w / 2, top + 38);
        ctx.closePath();
        ctx.fillStyle = colour;
        ctx.fill();
      });
      break;
    }
    case 'tree': case 'willow': {
      shadow(ctx, 0, 4, 30);
      ctx.strokeStyle = '#6b4423';
      ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(sway, -34); ctx.stroke();
      const canopy = prop.kind === 'willow' ? ['#5f9e7a', '#79b98f', '#4a8564'] : ['#3f9a4f', '#57b95e', '#2e7d46'];
      canopy.forEach((colour, i) => {
        ellipse(ctx, sway + (i - 1) * 17, -52 - (i % 2) * 13, 27 - i * 3, 23 - i * 2, colour);
      });
      if (prop.kind === 'willow') {
        ctx.strokeStyle = 'rgba(95,158,122,0.75)';
        ctx.lineWidth = 3;
        for (let i = -2; i <= 2; i += 1) {
          ctx.beginPath(); ctx.moveTo(i * 13, -58); ctx.quadraticCurveTo(i * 16 + sway, -30, i * 12, -6); ctx.stroke();
        }
      }
      break;
    }
    case 'rock': {
      shadow(ctx, 0, 3, 22);
      ctx.fillStyle = prop.tone > 0.5 ? '#8d99ae' : '#77839a';
      ctx.beginPath();
      ctx.moveTo(-22, 2); ctx.lineTo(-12, -18); ctx.lineTo(4, -26); ctx.lineTo(20, -10); ctx.lineTo(23, 2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.moveTo(-12, -18); ctx.lineTo(4, -26); ctx.lineTo(10, -12); ctx.lineTo(-4, -8); ctx.closePath(); ctx.fill();
      break;
    }
    case 'reed': {
      ctx.strokeStyle = '#3f8a5f';
      ctx.lineWidth = 3.4;
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath(); ctx.moveTo(i * 6, 2);
        ctx.quadraticCurveTo(i * 7 + sway, -24, i * 9 + sway * 1.6, -42 - Math.abs(i) * -4); ctx.stroke();
      }
      ctx.fillStyle = '#8a5a35';
      ctx.fillRect(-3, -48, 6, 15);
      break;
    }
    case 'cactus': {
      shadow(ctx, 0, 3, 16);
      ctx.fillStyle = '#3f9a6b';
      ctx.beginPath(); ctx.roundRect(-7, -46, 14, 48, 7); ctx.fill();
      ctx.beginPath(); ctx.roundRect(-20, -34, 9, 22, 5); ctx.fill();
      ctx.beginPath(); ctx.roundRect(11, -40, 9, 26, 5); ctx.fill();
      ellipse(ctx, 0, -49, 5, 5, '#ff7eb6');
      break;
    }
    case 'crystal': {
      shadow(ctx, 0, 3, 18);
      const shards = [[-12, 26, '#7c4dff'], [0, 42, '#a78bfa'], [12, 30, '#8b5cf6']];
      for (const [ox, h, colour] of shards) {
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.moveTo(ox - 8, 2); ctx.lineTo(ox, -h); ctx.lineTo(ox + 8, 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath(); ctx.moveTo(ox, -h); ctx.lineTo(ox + 8, 2); ctx.lineTo(ox + 1, 2); ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'lamp': {
      ctx.fillStyle = '#4a3520';
      ctx.fillRect(-2.5, -52, 5, 54);
      const glow = ctx.createRadialGradient(0, -58, 2, 0, -58, 34);
      glow.addColorStop(0, 'rgba(255, 214, 120, 0.95)');
      glow.addColorStop(1, 'rgba(255, 180, 60, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, -58, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.roundRect(-8, -68, 16, 20, 4); ctx.fill();
      ctx.strokeStyle = '#7a4b00'; ctx.lineWidth = 2; ctx.stroke();
      break;
    }
    case 'flower': {
      const colours = ['#ff7eb6', '#ffc94d', '#ffffff', '#a78bfa'];
      for (let i = 0; i < 5; i += 1) {
        ellipse(ctx, (i - 2) * 8, -4 - (i % 2) * 5, 4.4, 4.4, colours[(i + Math.floor(prop.tone * 4)) % 4]);
      }
      break;
    }
    case 'tuft': {
      ctx.strokeStyle = '#4d9a52';
      ctx.lineWidth = 2.6;
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath(); ctx.moveTo(i * 4, 1); ctx.quadraticCurveTo(i * 5 + sway, -10, i * 7 + sway, -17); ctx.stroke();
      }
      break;
    }
    case 'bush': {
      shadow(ctx, 0, 3, 22);
      ellipse(ctx, -11, -12, 16, 13, '#3f8a52');
      ellipse(ctx, 10, -14, 17, 14, '#4d9a5f');
      ellipse(ctx, 0, -22, 15, 12, '#5cab6d');
      break;
    }
    case 'lily': {
      ellipse(ctx, 0, 0, 15, 6, '#3f9a6b');
      ellipse(ctx, 5, -3, 5, 4, '#ffb7d5');
      break;
    }
    default: break;
  }
  ctx.restore();
}

function drawBuilding(ctx, state, b) {
  const p = worldToScreen(state, b.x, b.y);
  const z = state.camera.zoom;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(z, z);
  shadow(ctx, 0, b.h * 0.28, b.w * 0.55);
  if (b.kind === 'house' || b.kind === 'tent') {
    ctx.fillStyle = b.kind === 'tent' ? '#f2e2c4' : '#fff3d6';
    ctx.fillRect(-b.w / 2, -b.h * 0.32, b.w, b.h * 0.62);
    ctx.strokeStyle = 'rgba(90,60,30,0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(-b.w / 2, -b.h * 0.32, b.w, b.h * 0.62);
    // Pitched roof with a lighter ridge face.
    ctx.fillStyle = b.roof;
    ctx.beginPath();
    ctx.moveTo(-b.w / 2 - 10, -b.h * 0.3);
    ctx.lineTo(0, -b.h * 0.86);
    ctx.lineTo(b.w / 2 + 10, -b.h * 0.3);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(0, -b.h * 0.86); ctx.lineTo(b.w / 2 + 10, -b.h * 0.3); ctx.lineTo(0, -b.h * 0.3); ctx.closePath(); ctx.fill();
    // Door and glowing windows.
    ctx.fillStyle = '#6b4423';
    ctx.beginPath(); ctx.roundRect(-11, -b.h * 0.05, 22, b.h * 0.35, 8); ctx.fill();
    for (const ox of [-b.w * 0.3, b.w * 0.3]) {
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(ox - 10, -b.h * 0.18, 20, 18);
      ctx.strokeStyle = '#7a4b00'; ctx.lineWidth = 2; ctx.strokeRect(ox - 10, -b.h * 0.18, 20, 18);
    }
  } else if (b.kind === 'tower') {
    ctx.fillStyle = '#a9805a';
    ctx.fillRect(-26, -b.h * 0.72, 52, b.h * 0.95);
    ctx.fillStyle = '#8a5a35';
    for (let i = 0; i < 4; i += 1) ctx.fillRect(-26, -b.h * 0.72 + i * 34, 52, 5);
    ctx.fillStyle = b.roof;
    ctx.beginPath(); ctx.moveTo(-48, -b.h * 0.7); ctx.lineTo(0, -b.h * 1.12); ctx.lineTo(48, -b.h * 0.7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(-9, -b.h * 0.62, 18, 22);
    ctx.fillStyle = '#c84b4b';
    ctx.beginPath(); ctx.moveTo(0, -b.h * 1.12); ctx.lineTo(34, -b.h * 1.04); ctx.lineTo(0, -b.h * 0.97); ctx.closePath(); ctx.fill();
  } else if (b.kind === 'dome') {
    ctx.fillStyle = '#d8cfc0';
    ctx.fillRect(-b.w / 2, -b.h * 0.3, b.w, b.h * 0.6);
    ctx.fillStyle = b.roof;
    ctx.beginPath(); ctx.arc(0, -b.h * 0.3, b.w * 0.42, Math.PI, 0); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath(); ctx.arc(-b.w * 0.14, -b.h * 0.52, b.w * 0.2, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#5a4a35'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(10, -b.h * 0.72); ctx.lineTo(86, -b.h * 1.05); ctx.stroke();
    ctx.fillStyle = '#ffd166';
    for (const ox of [-60, -20, 24, 64]) ctx.fillRect(ox - 8, -b.h * 0.12, 16, 24);
    ctx.fillStyle = '#4a3520';
    ctx.beginPath(); ctx.roundRect(-14, -b.h * 0.02, 28, b.h * 0.32, 10); ctx.fill();
  } else if (b.kind === 'gate' || b.kind === 'arch') {
    ctx.fillStyle = '#b8a888';
    ctx.fillRect(-b.w / 2, -b.h * 0.75, 30, b.h * 0.95);
    ctx.fillRect(b.w / 2 - 30, -b.h * 0.75, 30, b.h * 0.95);
    ctx.beginPath();
    ctx.arc(0, -b.h * 0.72, b.w / 2, Math.PI, 0);
    ctx.lineTo(b.w / 2 - 30, -b.h * 0.72);
    ctx.arc(0, -b.h * 0.72, b.w / 2 - 30, 0, Math.PI, true);
    ctx.closePath();
    ctx.fillStyle = b.roof; ctx.fill();
    if (b.kind === 'arch') {
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath(); ctx.arc(0, -b.h * 0.52, 17, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7a4b00'; ctx.lineWidth = 3; ctx.stroke();
    } else {
      ctx.fillStyle = '#eef6ff';
      ctx.beginPath(); ctx.arc(0, -b.h * 0.72, b.w / 2, Math.PI, 0); ctx.lineTo(-b.w / 2, -b.h * 0.62); ctx.closePath(); ctx.fill();
    }
  } else if (b.kind === 'shrine') {
    // Stepped shrine platform, torii-like gate and the great first lantern.
    ctx.fillStyle = '#cfc4ae';
    ctx.fillRect(-b.w / 2, -6, b.w, 26);
    ctx.fillRect(-b.w / 2 + 22, -30, b.w - 44, 26);
    ctx.fillStyle = '#c84b4b';
    ctx.fillRect(-78, -128, 16, 104);
    ctx.fillRect(62, -128, 16, 104);
    ctx.beginPath(); ctx.roundRect(-104, -146, 208, 20, 8); ctx.fill();
    ctx.fillRect(-84, -112, 168, 12);
    const lit = state.wardenDefeated;
    const glow = ctx.createRadialGradient(0, -78, 4, 0, -78, 86);
    glow.addColorStop(0, lit ? 'rgba(255,220,130,0.95)' : 'rgba(150,170,200,0.35)');
    glow.addColorStop(1, 'rgba(255,190,70,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, -78, 86, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = lit ? '#ffd166' : '#9fb4c8';
    ctx.beginPath(); ctx.roundRect(-27, -106, 54, 58, 12); ctx.fill();
    ctx.strokeStyle = '#7a4b00'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#7a4b00';
    ctx.fillRect(-32, -116, 64, 10);
    ctx.fillRect(-32, -50, 64, 10);
  }
  ctx.restore();
  if (b.label && (b.kind === 'house' || b.kind === 'tent') && visible(state, b.x, b.y, 60)) {
    drawNameplate(ctx, p.x, p.y - b.h * state.camera.zoom * 0.98 - 14, b.label, 15);
  }
}

export function drawNameplate(ctx, x, y, text, size = 15, colour = '#fff7e3') {
  ctx.save();
  ctx.font = `700 ${size}px system-ui, sans-serif`;
  const w = ctx.measureText(text).width + 18;
  ctx.fillStyle = 'rgba(14, 26, 36, 0.78)';
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - size * 0.85, w, size * 1.55, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(255,201,77,0.75)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = colour;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y - size * 0.08);
  ctx.restore();
}

function drawCollectible(ctx, state, item) {
  if (item.taken) return;
  const p = worldToScreen(state, item.x, item.y);
  const bob = Math.sin(state.time * 2.6 + item.bob) * 4;
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  ctx.scale(state.camera.zoom, state.camera.zoom);
  shadow(ctx, 0, 12 - bob, 13);
  if (item.kind === 'shards') {
    ctx.fillStyle = '#67e8f9';
    ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(11, 4); ctx.lineTo(0, 14); ctx.lineTo(-11, 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(11, 4); ctx.lineTo(0, 4); ctx.closePath(); ctx.fill();
  } else if (item.kind === 'herbs') {
    ctx.strokeStyle = '#2e7d5b'; ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath(); ctx.moveTo(0, 10); ctx.quadraticCurveTo(i * 9, -4, i * 13, -16); ctx.stroke();
      ellipse(ctx, i * 13, -18, 6, 6, '#a7f3d0');
    }
  } else if (item.kind === 'crystals') {
    ctx.fillStyle = '#a78bfa';
    ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(12, 10); ctx.lineTo(-12, 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(12, 10); ctx.lineTo(0, 10); ctx.closePath(); ctx.fill();
  } else if (item.kind === 'coins') {
    ellipse(ctx, 0, 0, 10, 10, PALETTE.gold);
    ctx.strokeStyle = '#b97e00'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#b97e00';
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('◉', 0, 1);
  } else if (item.kind === 'mirror') {
    ctx.fillStyle = '#8a5a35';
    ctx.fillRect(-4, -6, 8, 30);
    const turned = state.mirrorsTurned > 0;
    ctx.save();
    ctx.rotate(turned ? 0.5 : -0.25);
    ellipse(ctx, 0, -24, 25, 25, turned ? '#ffe9a8' : '#bcd6ea');
    ctx.strokeStyle = '#7a4b00'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, -24, 25, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  } else if (item.kind === 'bell') {
    ellipse(ctx, 0, 14, 24, 7, 'rgba(255,255,255,0.55)');
    ctx.fillStyle = '#c84b4b';
    ctx.beginPath(); ctx.roundRect(-16, -2, 32, 16, 5); ctx.fill();
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath(); ctx.arc(0, -18, 14, Math.PI, 0); ctx.lineTo(16, -2); ctx.lineTo(-16, -2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7a4b00'; ctx.lineWidth = 2.6; ctx.stroke();
  }
  ctx.restore();
}

function drawPerson(ctx, state, x, y, colour, name, role, isPlayer = false) {
  const p = worldToScreen(state, x, y);
  const z = state.camera.zoom;
  const player = state.player;
  const bob = isPlayer && player.moving ? Math.abs(Math.sin(player.walkCycle)) * 4 : Math.sin(state.time * 2 + x * 0.01) * 1.6;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(z * (isPlayer ? 1.28 : 1.08), z * (isPlayer ? 1.28 : 1.08));
  shadow(ctx, 0, 16, 19);
  const facing = isPlayer ? player.facing : 1;
  ctx.scale(facing, 1);
  // Cloak body.
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(0, -34 - bob);
  ctx.quadraticCurveTo(17, -26 - bob, 15, 12);
  ctx.quadraticCurveTo(0, 18, -15, 12);
  ctx.quadraticCurveTo(-17, -26 - bob, 0, -34 - bob);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.beginPath();
  ctx.moveTo(0, -34 - bob); ctx.quadraticCurveTo(17, -26 - bob, 15, 12); ctx.lineTo(2, 14); ctx.closePath(); ctx.fill();
  // Belt and satchel.
  ctx.fillStyle = '#5a3a1a';
  ctx.fillRect(-13, -6 - bob * 0.4, 26, 6);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(-3, -6 - bob * 0.4, 7, 6);
  // Head, hood and hair.
  ellipse(ctx, 0, -42 - bob, 12.5, 13.5, '#f2c79b');
  ctx.fillStyle = isPlayer ? '#0b6e7a' : colour;
  ctx.beginPath(); ctx.arc(0, -46 - bob, 14.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-14, -46 - bob); ctx.lineTo(0, -64 - bob); ctx.lineTo(14, -46 - bob); ctx.closePath(); ctx.fill();
  ellipse(ctx, 4.5, -42 - bob, 2, 2.6, '#17202b');
  // Scarf.
  ctx.fillStyle = isPlayer ? PALETTE.gold : '#fff7e3';
  ctx.beginPath(); ctx.roundRect(-11, -33 - bob, 22, 7, 3); ctx.fill();
  if (isPlayer) {
    // Lantern in the off hand, sword in the main hand.
    const glow = ctx.createRadialGradient(-24, -8 - bob, 2, -24, -8 - bob, 42);
    glow.addColorStop(0, 'rgba(255,214,120,0.9)');
    glow.addColorStop(1, 'rgba(255,180,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(-24, -8 - bob, 42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.roundRect(-31, -18 - bob, 14, 18, 3); ctx.fill();
    ctx.strokeStyle = '#7a4b00'; ctx.lineWidth = 2; ctx.stroke();
    const swing = player.attackSwing > 0 ? (0.34 - player.attackSwing) / 0.34 : 0;
    const swordAngle = -0.7 + swing * 2.1;
    ctx.save();
    ctx.translate(15, -14 - bob);
    ctx.rotate(swordAngle);
    ctx.fillStyle = '#dbeafe';
    ctx.beginPath(); ctx.moveTo(0, -3); ctx.lineTo(38, 0); ctx.lineTo(0, 3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7a4b00';
    ctx.fillRect(-7, -2.4, 8, 4.8);
    ctx.restore();
    if (player.hurtFlash > 0) {
      ctx.fillStyle = `rgba(255,80,80,${player.hurtFlash * 0.55})`;
      ctx.beginPath(); ctx.arc(0, -24 - bob, 27, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
  if (name) drawNameplate(ctx, p.x, p.y - 92 * z, role ? `${name} · ${role}` : name, isPlayer ? 16 : 14.5);
}

function drawVehicle(ctx, state, vehicle) {
  const p = worldToScreen(state, vehicle.x, vehicle.y);
  const z = state.camera.zoom;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(z, z);
  if (vehicle.kind === 'skiff') {
    shadow(ctx, 0, 18, 54);
    ctx.rotate(vehicle.angle);
    // Wake.
    if (Math.abs(vehicle.speed) > 40) {
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 4;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-48, side * 12);
        ctx.quadraticCurveTo(-96, side * 30, -150, side * 44);
        ctx.stroke();
      }
    }
    // Hull.
    ctx.fillStyle = '#8a5a35';
    ctx.beginPath();
    ctx.moveTo(62, 0); ctx.quadraticCurveTo(30, 24, -34, 20); ctx.lineTo(-56, 8);
    ctx.lineTo(-56, -8); ctx.lineTo(-34, -20); ctx.quadraticCurveTo(30, -24, 62, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c98d54';
    ctx.beginPath();
    ctx.moveTo(52, 0); ctx.quadraticCurveTo(24, 15, -30, 13); ctx.lineTo(-46, 5);
    ctx.lineTo(-46, -5); ctx.lineTo(-30, -13); ctx.quadraticCurveTo(24, -15, 52, 0);
    ctx.closePath(); ctx.fill();
    // Mast and big striped sail, kept upright against the hull's heading.
    ctx.rotate(-vehicle.angle);
    ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(2, -92); ctx.stroke();
    const billow = Math.sin(state.time * 2.2) * 5;
    ctx.fillStyle = '#fff7e3';
    ctx.beginPath();
    ctx.moveTo(4, -90);
    ctx.quadraticCurveTo(92 + billow, -58, 14, -10);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#19b8a6';
    ctx.beginPath();
    ctx.moveTo(4, -72);
    ctx.quadraticCurveTo(62 + billow, -54, 12, -28);
    ctx.lineTo(5, -44);
    ctx.quadraticCurveTo(44 + billow * 0.6, -56, 4, -60);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c84b4b';
    ctx.beginPath(); ctx.moveTo(2, -92); ctx.lineTo(34, -84); ctx.lineTo(2, -76); ctx.closePath(); ctx.fill();
    // Lantern at the prow.
    ellipse(ctx, 56, -8, 7, 8, '#ffd166');
  } else {
    // Mossback: a gentle turtle-deer mount.
    shadow(ctx, 0, 20, 48);
    ctx.rotate(vehicle.angle);
    const step = Math.abs(vehicle.speed) > 20 ? Math.sin(state.time * 9) * 6 : 0;
    ctx.fillStyle = '#5c7a4a';
    for (const [lx, ly, ph] of [[-28, 16, 0], [28, 16, 1], [-28, -16, 1], [28, -16, 0]]) {
      ctx.fillRect(lx - 6 + (ph ? step : -step) * 0.5, ly - 4, 12, 20);
    }
    ellipse(ctx, 0, 0, 52, 30, '#6f9a58');
    ellipse(ctx, -4, -4, 40, 23, '#87b96d');
    // Moss, flowers and saddle on its back.
    ellipse(ctx, -18, -14, 15, 9, '#4d8a52');
    ellipse(ctx, 12, -16, 13, 8, '#5cab6d');
    ellipse(ctx, -8, -20, 4.5, 4.5, '#ff7eb6');
    ellipse(ctx, 16, -10, 4, 4, '#ffc94d');
    ctx.fillStyle = '#8a5a35';
    ctx.beginPath(); ctx.roundRect(-14, -13, 30, 22, 6); ctx.fill();
    ctx.fillStyle = '#c84b4b';
    ctx.beginPath(); ctx.roundRect(-10, -10, 22, 16, 5); ctx.fill();
    // Head and antlers.
    ellipse(ctx, 58, -6, 17, 13, '#87b96d');
    ellipse(ctx, 70, -3, 7, 6, '#a8cf92');
    ellipse(ctx, 60, -10, 2.6, 3.2, '#17202b');
    ctx.strokeStyle = '#8a6a45'; ctx.lineWidth = 4;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(50, -16 + side * 4);
      ctx.quadraticCurveTo(42, -38 + side * 8, 30, -46 + side * 12);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(42, -34 + side * 7);
      ctx.lineTo(34, -30 + side * 16);
      ctx.stroke();
    }
  }
  ctx.restore();
  drawNameplate(ctx, p.x, p.y - (vehicle.kind === 'skiff' ? 128 : 92) * z, vehicle.name, 15);
}

function drawEnemy(ctx, state, enemy) {
  if (!enemy.alive) return;
  const p = worldToScreen(state, enemy.x, enemy.y);
  const z = state.camera.zoom;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(z, z);
  const flash = enemy.hurtFlash > 0;
  if (enemy.kind === 'sprite') {
    shadow(ctx, 0, 14, 17);
    const hover = Math.sin(state.time * 4 + enemy.wander) * 5;
    const glow = ctx.createRadialGradient(0, -18 + hover, 2, 0, -18 + hover, 36);
    glow.addColorStop(0, 'rgba(167,243,208,0.85)');
    glow.addColorStop(1, 'rgba(95,158,122,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, -18 + hover, 36, 0, Math.PI * 2); ctx.fill();
    ellipse(ctx, 0, -18 + hover, 17, 19, flash ? '#ffffff' : '#5f9e7a');
    ellipse(ctx, -6, -22 + hover, 3, 4, '#17202b');
    ellipse(ctx, 6, -22 + hover, 3, 4, '#17202b');
    ctx.strokeStyle = '#2e5c46'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, -12 + hover, 6, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.fillStyle = 'rgba(220,255,235,0.8)';
    ellipse(ctx, -20, -26 + hover, 12, 6, 'rgba(220,255,235,0.8)');
    ellipse(ctx, 20, -26 + hover, 12, 6, 'rgba(220,255,235,0.8)');
  } else if (enemy.kind === 'wolf') {
    shadow(ctx, 0, 14, 30);
    ctx.rotate(enemy.angle);
    const run = enemy.state === 'chase' ? Math.sin(state.time * 13 + enemy.wander) * 7 : 0;
    ctx.fillStyle = flash ? '#ffffff' : '#5a6478';
    for (const [lx, ly, ph] of [[-18, 12, 0], [18, 12, 1], [-18, -12, 1], [18, -12, 0]]) {
      ctx.fillRect(lx - 4 + (ph ? run : -run) * 0.6, ly - 3, 8, 17);
    }
    ellipse(ctx, 0, 0, 34, 17, flash ? '#ffffff' : '#6b7690');
    ellipse(ctx, 36, -4, 15, 11, flash ? '#ffffff' : '#7d89a3');
    ctx.fillStyle = flash ? '#fff' : '#5a6478';
    ctx.beginPath(); ctx.moveTo(28, -14); ctx.lineTo(34, -26); ctx.lineTo(40, -13); ctx.closePath(); ctx.fill();
    ellipse(ctx, 48, -2, 5, 4, '#2b3242');
    ellipse(ctx, 40, -8, 2.4, 2.8, '#ffb020');
    ctx.strokeStyle = '#5a6478'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(-32, 0); ctx.quadraticCurveTo(-50, -8, -56, 4); ctx.stroke();
  } else if (enemy.kind === 'golem') {
    shadow(ctx, 0, 22, 36);
    const stomp = enemy.state === 'chase' ? Math.abs(Math.sin(state.time * 5 + enemy.wander)) * 4 : 0;
    ctx.fillStyle = flash ? '#ffffff' : '#7d7468';
    ctx.beginPath(); ctx.roundRect(-30, -58 - stomp, 60, 62, 14); ctx.fill();
    ctx.fillStyle = flash ? '#fff' : '#948a7a';
    ctx.beginPath(); ctx.roundRect(-20, -88 - stomp, 40, 36, 10); ctx.fill();
    ellipse(ctx, -8, -72 - stomp, 4, 5, '#a78bfa');
    ellipse(ctx, 9, -72 - stomp, 4, 5, '#a78bfa');
    ctx.fillStyle = '#a78bfa';
    ctx.beginPath(); ctx.moveTo(0, -118 - stomp); ctx.lineTo(10, -88 - stomp); ctx.lineTo(-10, -88 - stomp); ctx.closePath(); ctx.fill();
    ctx.fillStyle = flash ? '#fff' : '#6b6257';
    ctx.beginPath(); ctx.roundRect(-48, -50 - stomp, 17, 48, 8); ctx.fill();
    ctx.beginPath(); ctx.roundRect(31, -50 - stomp, 17, 48, 8); ctx.fill();
  } else if (enemy.kind === 'warden') {
    shadow(ctx, 0, 34, 62);
    const hover = Math.sin(state.time * 1.8) * 7;
    const aura = ctx.createRadialGradient(0, -70 + hover, 8, 0, -70 + hover, 130);
    aura.addColorStop(0, 'rgba(139,92,246,0.5)');
    aura.addColorStop(1, 'rgba(139,92,246,0)');
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(0, -70 + hover, 130, 0, Math.PI * 2); ctx.fill();
    // Robed body.
    ctx.fillStyle = flash ? '#ffffff' : '#2c2a4a';
    ctx.beginPath();
    ctx.moveTo(0, -148 + hover);
    ctx.quadraticCurveTo(46, -120 + hover, 40, 22);
    ctx.quadraticCurveTo(18, 8, 0, 24);
    ctx.quadraticCurveTo(-18, 8, -40, 22);
    ctx.quadraticCurveTo(-46, -120 + hover, 0, -148 + hover);
    ctx.fill();
    ctx.fillStyle = 'rgba(167,139,250,0.35)';
    ctx.beginPath();
    ctx.moveTo(0, -148 + hover); ctx.quadraticCurveTo(46, -120 + hover, 40, 22); ctx.lineTo(8, 20); ctx.closePath(); ctx.fill();
    // Mask face and tide crown.
    ellipse(ctx, 0, -128 + hover, 24, 28, flash ? '#fff' : '#e8e2f5');
    ellipse(ctx, -9, -132 + hover, 4, 6, '#19b8a6');
    ellipse(ctx, 9, -132 + hover, 4, 6, '#19b8a6');
    ctx.strokeStyle = '#2c2a4a'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(0, -112 + hover, 9, 1.15 * Math.PI, 1.85 * Math.PI); ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * 13 - 6, -152 + hover);
      ctx.lineTo(i * 13, -178 - (2 - Math.abs(i)) * 8 + hover);
      ctx.lineTo(i * 13 + 6, -152 + hover);
      ctx.closePath(); ctx.fill();
    }
    // Staff with a caged tide orb.
    ctx.strokeStyle = '#4a3520'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(52, 16); ctx.lineTo(66, -150 + hover); ctx.stroke();
    const orb = ctx.createRadialGradient(68, -166 + hover, 2, 68, -166 + hover, 42);
    orb.addColorStop(0, 'rgba(103,232,249,0.95)');
    orb.addColorStop(1, 'rgba(25,184,166,0)');
    ctx.fillStyle = orb;
    ctx.beginPath(); ctx.arc(68, -166 + hover, 42, 0, Math.PI * 2); ctx.fill();
    ellipse(ctx, 68, -166 + hover, 15, 15, '#67e8f9');
    ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(68, -166 + hover, 20, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
  if (enemy.kind !== 'warden' && enemy.health < enemy.maxHealth) {
    const w = 52 * z;
    ctx.fillStyle = 'rgba(10,20,28,0.75)';
    ctx.fillRect(p.x - w / 2, p.y - 74 * z, w, 7);
    ctx.fillStyle = PALETTE.danger;
    ctx.fillRect(p.x - w / 2 + 1, p.y - 74 * z + 1, (w - 2) * clamp(enemy.health / enemy.maxHealth, 0, 1), 5);
  }
}

function drawLandmarkLabels(ctx, state) {
  for (const landmark of LANDMARKS) {
    if (!visible(state, landmark.x, landmark.y, 40)) continue;
    const p = worldToScreen(state, landmark.x, landmark.y);
    const discovered = state.discovered.has(landmark.id);
    drawNameplate(ctx, p.x, p.y - 118 * state.camera.zoom, discovered ? landmark.name : `? ${landmark.name}`, 16,
      discovered ? '#ffe9a8' : '#cfe8ff');
  }
}

function drawCloudsAndWeather(ctx, state) {
  const t = state.time;
  ctx.save();
  for (let i = 0; i < 7; i += 1) {
    const wx = ((i * 613 + t * 26) % 4200) - 300;
    const wy = (i * 389) % 2400;
    if (!visible(state, wx, wy, 320)) continue;
    const p = worldToScreen(state, wx, wy);
    ellipse(ctx, p.x, p.y, 190, 44, 'rgba(24, 48, 44, 0.13)');
    ellipse(ctx, p.x + 90, p.y + 16, 130, 34, 'rgba(24, 48, 44, 0.10)');
  }
  // Drifting pollen / fireflies / snow motes, seeded by index for stable frames.
  for (let i = 0; i < 70; i += 1) {
    const wx = state.camera.x + (((i * 197 + t * (14 + (i % 5) * 4)) % 1500) - 750);
    const wy = state.camera.y + (((i * 149 + Math.sin(t + i) * 26) % 900) - 450);
    const p = worldToScreen(state, wx, wy);
    if (p.x < 0 || p.x > VIEW.width || p.y < 0 || p.y > VIEW.height) continue;
    const night = state.nightFactor;
    ctx.fillStyle = night > 0.45 ? 'rgba(190,242,100,0.85)' : 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, night > 0.45 ? 2.6 : 1.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawWorld(ctx, state) {
  drawGround(ctx, state);
  drawRouteInWorld(ctx, state);
  // One depth-sorted pass for everything standing on the ground.
  const drawables = [];
  for (const prop of state.props) if (visible(state, prop.x, prop.y)) drawables.push({ y: prop.y, draw: () => drawProp(ctx, state, prop) });
  for (const b of state.buildings) if (visible(state, b.x, b.y, 260)) drawables.push({ y: b.y + b.h * 0.3, draw: () => drawBuilding(ctx, state, b) });
  for (const item of state.collectibles) if (!item.taken && visible(state, item.x, item.y)) drawables.push({ y: item.y, draw: () => drawCollectible(ctx, state, item) });
  for (const npc of state.npcs) if (visible(state, npc.x, npc.y)) drawables.push({ y: npc.y, draw: () => drawPerson(ctx, state, npc.x, npc.y, npc.color, npc.name, npc.role) });
  for (const vehicle of state.vehicles) if (visible(state, vehicle.x, vehicle.y, 240)) drawables.push({ y: vehicle.y, draw: () => drawVehicle(ctx, state, vehicle) });
  for (const enemy of state.enemies) if (enemy.alive && visible(state, enemy.x, enemy.y, 260)) drawables.push({ y: enemy.y, draw: () => drawEnemy(ctx, state, enemy) });
  const player = state.player;
  if (!player.vehicle) {
    drawables.push({ y: player.y + 2, draw: () => drawPerson(ctx, state, player.x, player.y, '#0b6e7a', 'You · Lantern Bearer', '', true) });
  } else {
    // Rider sits on the vehicle, drawn just after it.
    drawables.push({ y: player.y + 6, draw: () => drawPerson(ctx, state, player.x, player.y - 26, '#0b6e7a', 'You · Lantern Bearer', '', true) });
  }
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();
  // Projectiles.
  for (const shot of state.projectiles) {
    const p = worldToScreen(state, shot.x, shot.y);
    const glow = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, 26);
    glow.addColorStop(0, 'rgba(167,139,250,0.95)');
    glow.addColorStop(1, 'rgba(139,92,246,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(p.x, p.y, 26, 0, Math.PI * 2); ctx.fill();
    ellipse(ctx, p.x, p.y, 8, 8, '#c4b5fd');
  }
  // Particles.
  for (const particle of state.particles.particles) {
    const p = worldToScreen(state, particle.x, particle.y);
    ctx.globalAlpha = clamp(particle.life / particle.maxLife, 0, 1);
    ellipse(ctx, p.x, p.y, particle.size, particle.size, particle.colour);
  }
  ctx.globalAlpha = 1;
  drawLandmarkLabels(ctx, state);
  drawCloudsAndWeather(ctx, state);
  // Day-cycle tint.
  if (state.nightFactor > 0.02) {
    ctx.fillStyle = `rgba(18, 24, 64, ${state.nightFactor * 0.34})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  if (state.duskFactor > 0.02) {
    ctx.fillStyle = `rgba(255, 130, 60, ${state.duskFactor * 0.13})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  // Vignette for the miniature-diorama feel.
  const vignette = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42, VIEW.width / 2, VIEW.height / 2, VIEW.width * 0.72);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(8, 18, 26, 0.34)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}
