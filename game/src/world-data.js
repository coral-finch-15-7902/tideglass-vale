// The vale itself: landmarks, roads, people, buildings and scattered props.

import { SeededRandom } from './random.js';
import { biomeAt, isWater } from './terrain.js';

export const LANDMARKS = [
  { id: 'town', name: 'Lantern Canal Town', x: 620, y: 1180, icon: 'town', labelDx: -18, labelDy: -16, blurb: 'Canal houses, market stalls and the skiff dock.' },
  { id: 'pinewatch', name: 'Pinewood Watch', x: 760, y: 430, icon: 'tower', labelDx: -34, labelDy: -16, blurb: 'A timber watchtower over the mossback trails.' },
  { id: 'lake', name: 'Tideglass Lake', x: 1780, y: 1080, icon: 'lake', blurb: 'A glassy lake that rings like a bell at dawn.' },
  { id: 'causeway', name: 'Bell Causeway', x: 1780, y: 760, icon: 'bridge', blurb: 'An arched stone causeway across the north lake.' },
  { id: 'observatory', name: 'Ruined Observatory', x: 1850, y: 330, icon: 'dome', labelDx: -28, labelDy: -18, blurb: 'Broken mirrors still track the wandering moon.' },
  { id: 'marsh', name: 'Reedwhisper Marsh', x: 700, y: 1960, icon: 'reed', labelDx: -30, labelDy: -16, blurb: 'Fireflies, herbs and mischievous marsh sprites.' },
  { id: 'dunes', name: 'Sunspill Dunes', x: 2920, y: 1960, icon: 'dune', blurb: 'Warm dunes hiding tideglass shards.' },
  { id: 'cavern', name: 'Crystal Cavern Mouth', x: 3060, y: 1180, icon: 'crystal', labelDx: -44, labelDy: -16, blurb: 'Violet crystals hum beside a dark cave mouth.' },
  { id: 'snowgate', name: 'Snowgate Pass', x: 2620, y: 520, icon: 'gate', labelDx: 42, labelDy: 30, blurb: 'A wind-cut gate into the high snowfields.' },
  { id: 'shrine', name: 'Summit Tide Shrine', x: 3220, y: 300, icon: 'shrine', labelDx: -52, labelDy: -18, blurb: 'Where the Tide Warden guards the first lantern.' },
];

export const POISON_POOLS = [
  { x: 560, y: 2050, rx: 130, ry: 62 }, { x: 850, y: 1980, rx: 150, ry: 70 },
  { x: 760, y: 2220, rx: 170, ry: 66 }, { x: 1080, y: 2070, rx: 120, ry: 58 },
];
export const SAFE_STONES = [
  [620, 1960], [700, 2020], [790, 2070], [880, 2110], [980, 2140],
];

export const landmarkById = (id) => LANDMARKS.find((l) => l.id === id);

/** Road polylines joining the landmarks; the quest route follows these. */
export const ROADS = [
  [[620, 1180], [900, 1080], [1180, 980], [1450, 900], [1780, 760]],
  [[620, 1180], [660, 860], [720, 620], [760, 430]],
  [[760, 430], [1150, 380], [1500, 350], [1850, 330]],
  [[1850, 330], [2220, 400], [2620, 520]],
  [[2620, 520], [2920, 430], [3220, 300]],
  [[1780, 760], [2100, 760], [2480, 900], [2820, 1040], [3060, 1180]],
  [[620, 1180], [640, 1520], [680, 1760], [700, 1960]],
  [[700, 1960], [1250, 2050], [1850, 2020], [2400, 1990], [2920, 1960]],
  [[2920, 1960], [3000, 1580], [3060, 1180]],
  [[1180, 1480], [1450, 1240], [1780, 1080]],
  [[620, 1180], [950, 1320], [1180, 1480]],
];

export const NPCS = [
  { id: 'elder', name: 'Elder Maren', role: 'Lantern Keeper', x: 700, y: 1110, color: '#7c4dff',
    lines: ['The first lantern went dark, and the lake stopped ringing.', 'Gather tideglass, wake the observatory mirrors, then climb to the shrine.', 'Take my wind-skiff at the dock. She crosses water and meadow alike.'] },
  { id: 'fisher', name: 'Pell the Fisher', role: 'Skiffwright', x: 1010, y: 1230, color: '#0b6e7a',
    lines: ['Press E by the skiff to sail. She is faster than any horse on the lake.', 'Shards wash up along the shore after windy nights.'] },
  { id: 'ranger', name: 'Ranger Sova', role: 'Pinewood Ranger', x: 820, y: 500, color: '#2e7d5b',
    lines: ['Mossbacks graze below the watchtower. Ride one with E.', 'Wolves hunt the north road. Dash through, or stand and fight.'] },
  { id: 'herbalist', name: 'Old Tam', role: 'Marsh Herbalist', x: 760, y: 1890, color: '#5f9e7a',
    lines: ['Three glow-herbs brew a tonic. Press Q to craft, T to drink.', 'The sprites stole my lantern oil again. Shoo them off, would you?'] },
  { id: 'astronomer', name: 'Ilya Starhand', role: 'Observatory Keeper', x: 1780, y: 430, color: '#3867a8',
    lines: ['Turn the three sky-mirrors and the shrine path will light itself.', 'From the dome you can glide. Press G once the mirrors sing.'] },
  { id: 'miner', name: 'Bram Crystalborn', role: 'Cavern Miner', x: 2980, y: 1270, color: '#8b5cf6',
    lines: ['Violet crystals store the tide-song. The Warden fears their chime.', 'Golems guard the cavern mouth. Hit, dash, hit again.'] },
];

/** Hand-placed buildings: canal houses, stalls, towers, ruins and the shrine. */
export function buildBuildings() {
  const buildings = [];
  const house = (x, y, w, h, roof, label = '') => buildings.push({ kind: 'house', x, y, w, h, roof, label });
  // Lantern Canal Town, two rows along the canal.
  house(470, 1060, 120, 92, '#c84b4b', 'Bakery');
  house(620, 1040, 132, 98, '#3867a8', 'Lantern Shop');
  house(780, 1065, 112, 88, '#e07b39', 'Inn');
  house(480, 1280, 116, 90, '#2e8b74', 'Tea House');
  house(640, 1300, 128, 96, '#8b5cf6', 'Map Maker');
  house(800, 1275, 108, 86, '#c84b4b', 'Smithy');
  house(560, 1160, 96, 78, '#3867a8', '');
  // Pinewood Watch tower and cabins.
  buildings.push({ kind: 'tower', x: 760, y: 430, w: 84, h: 150, roof: '#2e7d5b', label: 'Pinewood Watch' });
  house(600, 540, 96, 76, '#8a5a35', 'Ranger Hut');
  house(930, 520, 92, 72, '#5c7a3a', '');
  // Observatory dome and broken wings.
  buildings.push({ kind: 'dome', x: 1850, y: 330, w: 190, h: 150, roof: '#3867a8', label: 'Ruined Observatory' });
  house(1660, 430, 100, 74, '#7a6a55', '');
  house(2040, 430, 100, 74, '#7a6a55', '');
  // Marsh huts on stilts.
  house(590, 1880, 98, 76, '#5f9e7a', 'Herb Hut');
  house(830, 2020, 92, 72, '#4a7a5c', '');
  // Dune tents and cavern camp.
  buildings.push({ kind: 'tent', x: 2820, y: 1880, w: 104, h: 78, roof: '#e07b39', label: 'Dune Camp' });
  buildings.push({ kind: 'tent', x: 3000, y: 2060, w: 92, h: 70, roof: '#c84b4b', label: '' });
  house(2960, 1330, 100, 78, '#8b5cf6', 'Miner Camp');
  // Snowgate and summit shrine.
  buildings.push({ kind: 'gate', x: 2620, y: 520, w: 150, h: 130, roof: '#8d99ae', label: 'Snowgate Pass' });
  buildings.push({ kind: 'shrine', x: 3220, y: 300, w: 220, h: 180, roof: '#ffc94d', label: 'Summit Tide Shrine' });
  // Unique landmark silhouettes, readable from far away.
  buildings.push({ kind: 'bellTower', x: 650, y: 1015, w: 92, h: 210, roof: '#0b6e7a', label: '' });
  buildings.push({ kind: 'treehouse', x: 430, y: 650, w: 170, h: 220, roof: '#2e7d5b', label: '' });
  buildings.push({ kind: 'hourglass', x: 2680, y: 2180, w: 150, h: 190, roof: '#d9a95f', label: '' });
  buildings.push({ kind: 'crystalSpires', x: 3060, y: 1110, w: 230, h: 210, roof: '#8b5cf6', label: '' });
  buildings.push({ kind: 'grotto', x: 1320, y: 1495, w: 250, h: 170, roof: '#5a6b7a', label: '' });
  // Causeway bell arch.
  buildings.push({ kind: 'arch', x: 1780, y: 760, w: 170, h: 110, roof: '#d9a95f', label: 'Bell Causeway' });
  return buildings;
}

/** Deterministic scatter: trees, rocks, reeds, crystals, lamps, flowers, ruins. */
export function scatterProps(seed) {
  const rng = new SeededRandom(`${seed}-props`);
  const props = [];
  let guard = 0;
  while (props.length < 1150 && guard < 9000) {
    guard += 1;
    const x = rng.range(60, 3540);
    const y = rng.range(60, 2340);
    const biome = biomeAt(x, y);
    const roll = rng.next();
    let kind = null;
    if (biome === 'lake' || biome === 'canal') {
      if (roll < 0.16) kind = 'lily';
      else continue;
    } else if (biome === 'pinewood') kind = roll < 0.82 ? 'pine' : 'rock';
    else if (biome === 'marsh') kind = roll < 0.42 ? 'reed' : roll < 0.62 ? 'glowplant' : roll < 0.84 ? 'willow' : 'rock';
    else if (biome === 'dunes') kind = roll < 0.3 ? 'cactus' : roll < 0.62 ? 'rock' : 'tuft';
    else if (biome === 'snow') kind = roll < 0.55 ? 'snowpine' : 'rock';
    else if (biome === 'crystal') kind = roll < 0.5 ? 'crystal' : 'rock';
    else kind = roll < 0.34 ? 'tree' : roll < 0.55 ? 'flower' : roll < 0.72 ? 'tuft' : roll < 0.88 ? 'rock' : 'bush';
    if (!kind) continue;
    if (kind !== 'lily' && isWater(x, y)) continue;
    props.push({ kind, x, y, s: rng.range(0.75, 1.35), tone: rng.next(), sway: rng.range(0, Math.PI * 2) });
  }
  // Lantern posts along every road, so routes glow at dusk.
  for (const road of ROADS) {
    for (let i = 0; i < road.length - 1; i += 1) {
      const [ax, ay] = road[i];
      const [bx, by] = road[i + 1];
      const steps = Math.floor(Math.hypot(bx - ax, by - ay) / 210);
      for (let s = 1; s <= steps; s += 1) {
        const t = s / (steps + 1);
        props.push({ kind: 'lamp', x: ax + (bx - ax) * t + 26, y: ay + (by - ay) * t + 18, s: 1, tone: 0.5, sway: 0 });
      }
    }
  }
  props.sort((a, b) => a.y - b.y);
  return props;
}
