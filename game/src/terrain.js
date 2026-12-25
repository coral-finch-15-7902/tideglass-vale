// Terrain: biomes, water, height cues and the painted ground layer.

import { WORLD, PALETTE } from './config.js';
import { makeNoise, clamp } from './random.js';
import { ROADS, POISON_POOLS, SAFE_STONES } from './world-data.js';

const noise = makeNoise('tideglass-terrain');
const detail = makeNoise('tideglass-detail');

const LAKE = { x: 1780, y: 1080, rx: 660, ry: 400 };

function ellipseDistance(x, y, e) {
  const dx = (x - e.x) / e.rx;
  const dy = (y - e.y) / e.ry;
  return Math.sqrt(dx * dx + dy * dy);
}

/** The canal winds from the town dock south into the marsh. */
export function canalDistance(x, y) {
  const cx = 880 + Math.sin(y * 0.004) * 130 + Math.max(0, y - 1500) * -0.22;
  return Math.abs(x - cx);
}

export function biomeAt(x, y) {
  // Wobbling borders, so regions melt into each other instead of ending
  // in straight rectangles on the ground and the map.
  const wobble = (noise(x, y, 0.0011) - 0.5) * 340;
  const wobbleY = (detail(x, y, 0.0013) - 0.5) * 300;
  if (ellipseDistance(x, y, LAKE) < 1 + (noise(x, y, 0.002) - 0.5) * 0.05) return 'lake';
  if (y > 980 && y < 2150 && canalDistance(x, y) < 46) return 'canal';
  if (x + wobble > 2350 && y + wobbleY < 760) return 'snow';
  if (x + wobble > 2750 && y > 850 + wobbleY && y < 1550 + wobbleY) return 'crystal';
  if (x + wobble > 2400 && y + wobbleY > 1600) return 'dunes';
  if (x + wobble < 1250 && y + wobbleY > 1620) return 'marsh';
  if (x + wobble < 1350 && y + wobbleY < 820) return 'pinewood';
  if (y + wobbleY < 620 && x > 1350) return 'highland';
  return 'meadow';
}

export function inPoisonPool(x, y) {
  return POISON_POOLS.some((pool) => {
    const dx = (x - pool.x) / pool.rx;
    const dy = (y - pool.y) / pool.ry;
    return dx * dx + dy * dy < 1;
  });
}

export function onSafeStone(x, y) {
  return SAFE_STONES.some(([sx, sy]) => Math.hypot(x - sx, y - sy) < 58);
}

export function isWater(x, y) {
  const b = biomeAt(x, y);
  return b === 'lake' || b === 'canal';
}

/** The Bell Causeway is dry stone even where it crosses the lake. */
export function onCauseway(x, y) {
  return Math.abs(y - 760) < 34 && x > 1250 && x < 2320;
}

export function isSwimmable(x, y) {
  return isWater(x, y) && !onCauseway(x, y);
}

export function heightAt(x, y) {
  const biome = biomeAt(x, y);
  let h = noise(x, y, 0.0016) * 0.55;
  if (biome === 'snow') h += 0.75;
  else if (biome === 'highland') h += 0.45;
  else if (biome === 'pinewood') h += 0.25;
  else if (biome === 'dunes') h += Math.abs(Math.sin(x * 0.006 + y * 0.002)) * 0.3;
  else if (biome === 'lake' || biome === 'canal') h = -0.4;
  else if (biome === 'marsh') h *= 0.3;
  return h;
}

function segmentDistance(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1);
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

export function roadDistance(x, y) {
  let best = Infinity;
  for (const road of ROADS) {
    for (let i = 0; i < road.length - 1; i += 1) {
      const d = segmentDistance(x, y, road[i][0], road[i][1], road[i + 1][0], road[i + 1][1]);
      if (d < best) best = d;
    }
  }
  return best;
}

// v4 palette: deep emerald land against a dark teal-glass lake, so the
// vale reads as its own place at thumbnail size instead of pastel green.
const BIOME_COLOURS = {
  meadow: ['#4f9e57', '#5fb368', '#3f8a4c'],
  pinewood: ['#2f6e4e', '#3a7f5a', '#265c42'],
  marsh: ['#4c8a6d', '#5a9a7a', '#3f7a5e'],
  dunes: ['#e8bd74', '#f0cd8a', '#d9a95f'],
  snow: ['#dbeafe', '#eef6ff', '#c3d9f5'],
  highland: ['#6f9a5e', '#80ab6d', '#5e8752'],
  crystal: ['#7a6fae', '#8b7fbc', '#685c9c'],
  lake: ['#0e7d9e', '#1493b3', '#0a6a8a'],
  canal: ['#0d84a3', '#1298b5', '#0a7290'],
};

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(((n >> 16) & 255) + amount, 0, 255);
  const g = clamp(((n >> 8) & 255) + amount, 0, 255);
  const b = clamp((n & 255) + amount, 0, 255);
  return `rgb(${r},${g},${b})`;
}

/**
 * Paint the whole vale once into an offscreen canvas at half scale:
 * biome fields, lake sparkle, canal, causeway, roads and contour shading.
 */
export function paintGroundLayer() {
  const scale = 0.5;
  const canvas = document.createElement('canvas');
  canvas.width = WORLD.width * scale;
  canvas.height = WORLD.height * scale;
  const ctx = canvas.getContext('2d');
  const cell = 14;
  for (let y = 0; y < WORLD.height; y += cell) {
    for (let x = 0; x < WORLD.width; x += cell) {
      const biome = biomeAt(x + cell / 2, y + cell / 2);
      const colours = BIOME_COLOURS[biome];
      const pick = Math.floor(detail(x, y, 0.01) * colours.length) % colours.length;
      let colour = colours[pick];
      const h = heightAt(x, y);
      if (biome !== 'lake' && biome !== 'canal') {
        colour = shade(colour, Math.round((h - 0.45) * 34));
      }
      ctx.fillStyle = colour;
      ctx.fillRect(x * scale, y * scale, cell * scale + 1, cell * scale + 1);
    }
  }
  // Lake depth rings and sparkle.
  ctx.save();
  ctx.translate(LAKE.x * scale, LAKE.y * scale);
  for (const [rx, ry, alpha] of [[660, 400, 0.10], [540, 320, 0.12], [400, 230, 0.14], [250, 140, 0.16]]) {
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * scale, ry * scale, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(10, 90, 130, ${alpha})`;
    ctx.fill();
  }
  ctx.restore();
  // Sandy shore around the lake.
  ctx.beginPath();
  ctx.ellipse(LAKE.x * scale, LAKE.y * scale, (LAKE.rx + 16) * scale, (LAKE.ry + 16) * scale, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(238, 214, 160, 0.85)';
  ctx.lineWidth = 15 * scale;
  ctx.stroke();
  // Bell Causeway stone deck.
  ctx.fillStyle = '#c9b18c';
  ctx.fillRect(1250 * scale, (760 - 34) * scale, (2320 - 1250) * scale, 68 * scale);
  ctx.fillStyle = 'rgba(120, 96, 64, 0.55)';
  for (let x = 1270; x < 2310; x += 64) ctx.fillRect(x * scale, (760 - 34) * scale, 3, 68 * scale);
  // Roads: pale packed earth with a darker edge.
  for (const road of ROADS) {
    for (const [width, style] of [[30, 'rgba(146, 116, 74, 0.75)'], [21, '#e6cf9e']]) {
      ctx.beginPath();
      road.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x * scale, y * scale) : ctx.lineTo(x * scale, y * scale)));
      ctx.strokeStyle = style;
      ctx.lineWidth = width * scale;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }
  // Marsh poison pools and the pale safe-stone path across them.
  for (const pool of POISON_POOLS) {
    ctx.beginPath();
    ctx.ellipse(pool.x * scale, pool.y * scale, pool.rx * scale, pool.ry * scale, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(74, 222, 128, 0.5)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(22, 101, 52, 0.65)';
    ctx.lineWidth = 4 * scale;
    ctx.stroke();
  }
  for (const [sx, sy] of SAFE_STONES) {
    ctx.beginPath();
    ctx.ellipse(sx * scale, sy * scale, 34 * scale, 20 * scale, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#e7e5d8';
    ctx.fill();
    ctx.strokeStyle = 'rgba(90, 90, 70, 0.6)';
    ctx.stroke();
  }
  // Town plaza and dock.
  ctx.fillStyle = '#e8d5a8';
  ctx.beginPath();
  ctx.ellipse(650 * scale, 1180 * scale, 250 * scale, 190 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.wood;
  ctx.fillRect(905 * scale, 1196 * scale, 150 * scale, 34 * scale);
  ctx.fillStyle = 'rgba(70, 44, 22, 0.6)';
  for (let x = 915; x < 1050; x += 26) ctx.fillRect(x * scale, 1196 * scale, 3, 34 * scale);
  return canvas;
}

export const GROUND_SCALE = 0.5;
