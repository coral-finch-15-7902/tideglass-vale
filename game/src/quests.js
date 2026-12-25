// The lantern quest chain: eight tasks that tour the whole vale.

import { landmarkById } from './world-data.js';

export const QUESTS = [
  { id: 'elder', title: 'The Dark Lantern', giver: 'Elder Maren',
    text: 'Speak with Elder Maren in Lantern Canal Town.',
    target: { x: 700, y: 1110, label: 'Elder Maren' }, route: [[620, 1180], [700, 1110]] },
  { id: 'shards', title: 'Tideglass for the Lamp', giver: 'Elder Maren',
    text: 'Gather 5 tideglass shards along the lake shore and dunes.',
    target: { x: 1450, y: 900, label: 'Lake shore shards' }, route: [[900, 1080], [1180, 980], [1450, 900]], need: { item: 'shards', count: 5 } },
  { id: 'skiff', title: 'Sail the Bell Causeway', giver: 'Pell the Fisher',
    text: 'Ride the wind-skiff (E at the dock) and ring the causeway bell buoy.',
    target: { x: 1780, y: 820, label: 'Bell buoy' }, route: [[1180, 980], [1450, 900], [1650, 830], [1780, 820]] },
  { id: 'sprites', title: 'Sprites in the Reeds', giver: 'Old Tam',
    text: 'Drive off 4 marsh sprites in Reedwhisper Marsh.',
    target: { x: 700, y: 1960, label: 'Reedwhisper Marsh' }, route: [[900, 1400], [760, 1700], [700, 1960]], need: { kills: 'sprite', count: 4 } },
  { id: 'herbs', title: 'A Tonic for the Climb', giver: 'Old Tam',
    text: 'Gather 3 glow-herbs, then craft a tonic with Q.',
    target: { x: 820, y: 2050, label: 'Glow-herb beds' }, route: [[700, 1960], [820, 2050]], need: { item: 'herbs', count: 3 } },
  { id: 'mirrors', title: 'Wake the Sky-Mirrors', giver: 'Ilya Starhand',
    text: 'Turn the 3 sky-mirrors at the Ruined Observatory (E).',
    target: { x: 1850, y: 330, label: 'Ruined Observatory' }, route: [[1180, 980], [1450, 760], [1700, 520], [1850, 330]], need: { mirrors: 3 } },
  { id: 'crystals', title: 'Song of the Cavern', giver: 'Bram Crystalborn',
    text: 'Mine 3 violet crystals at the Crystal Cavern Mouth.',
    target: { x: 3060, y: 1180, label: 'Crystal Cavern Mouth' }, route: [[2100, 760], [2480, 900], [2820, 1040], [3060, 1180]], need: { item: 'crystals', count: 3 } },
  { id: 'warden', title: 'The Tide Warden', giver: 'Elder Maren',
    text: 'Climb through Snowgate Pass and relight the Summit Tide Shrine.',
    target: { x: 3220, y: 300, label: 'Summit Tide Shrine' }, route: [[2620, 520], [2920, 430], [3220, 300]] },
];

export function currentQuest(state) {
  return QUESTS[state.questIndex] || null;
}

export function questProgressText(state) {
  const quest = currentQuest(state);
  if (!quest) return 'The vale rings again. Free roam!';
  if (quest.need?.item) {
    const have = Math.min(state.inventory[quest.need.item], quest.need.count);
    return `${quest.text} (${have}/${quest.need.count})`;
  }
  if (quest.need?.kills) {
    const have = Math.min(state.questKills, quest.need.count);
    return `${quest.text} (${have}/${quest.need.count})`;
  }
  if (quest.need?.mirrors) {
    return `${quest.text} (${state.mirrorsTurned}/${quest.need.mirrors})`;
  }
  return quest.text;
}

/** Advance the chain when the current task's condition is met. Returns true on advance. */
export function checkQuestAdvance(state, announce) {
  const quest = currentQuest(state);
  if (!quest) return false;
  let done = false;
  if (quest.id === 'elder') done = state.talkedTo.has('elder');
  else if (quest.id === 'skiff') done = state.bellRung;
  else if (quest.id === 'herbs') done = state.craftedTonic;
  else if (quest.id === 'warden') done = state.wardenDefeated;
  else if (quest.need?.item) done = state.inventory[quest.need.item] >= quest.need.count;
  else if (quest.need?.kills) done = state.questKills >= quest.need.count;
  else if (quest.need?.mirrors) done = state.mirrorsTurned >= quest.need.mirrors;
  if (!done) return false;
  state.questIndex += 1;
  state.questKills = 0;
  const next = currentQuest(state);
  if (next) announce(`Quest complete: ${quest.title}. Next: ${next.title}`);
  else announce('The first lantern burns again. Tideglass Vale is saved!');
  if (quest.id === 'mirrors') state.gliderUnlocked = true;
  return true;
}

export function routeToQuest(state) {
  const quest = currentQuest(state);
  if (!quest) return [];
  const points = [[state.player.x, state.player.y], ...quest.route, [quest.target.x, quest.target.y]];
  return points;
}

export function nearestLandmarkName(x, y) {
  let best = null;
  let bestDistance = Infinity;
  for (const id of ['town', 'pinewatch', 'lake', 'causeway', 'observatory', 'marsh', 'dunes', 'cavern', 'snowgate', 'shrine']) {
    const l = landmarkById(id);
    const d = Math.hypot(l.x - x, l.y - y);
    if (d < bestDistance) { bestDistance = d; best = l; }
  }
  return bestDistance < 520 ? best.name : null;
}
