// Depth systems: hidden discoveries, upgrades, side quest and region rules.
// These are the off-route systems that reward leaving the gold quest line.

export const DISCOVERIES = [
  { id: 'grotto', name: 'Sunken Bell Grotto', x: 1320, y: 1545, icon: 'grotto',
    reward: 'sailBoost', rewardLabel: 'Sail Boost', clue: 'Light the resonance lanterns: Wave → Bell → Star.' },
  { id: 'pine-hollow', name: 'Giant Pine Hollow', x: 430, y: 650, icon: 'pine',
    reward: 'lanternRange', rewardLabel: 'Wide Lantern', clue: 'A hollow giant older than the watchtower.' },
  { id: 'marsh-circle', name: 'Lantern Circle', x: 980, y: 2140, icon: 'circle',
    reward: 'tonicMastery', rewardLabel: 'Tonic Mastery', clue: 'Cross the safe stones; poison pools bite.' },
  { id: 'hourglass', name: 'Hourglass Ruin', x: 2680, y: 2180, icon: 'hourglass',
    reward: 'duneCompass', rewardLabel: 'Dune Compass', clue: 'Turn the glass when the dune wind drops.' },
  { id: 'resonance-shrine', name: 'Resonance Shrine', x: 3260, y: 920, icon: 'crystal',
    reward: 'crystalEdge', rewardLabel: 'Crystal Edge', clue: 'Offer 2 violet crystals to tune your blade.' },
  { id: 'snow-cache', name: 'Hermit Snow Cache', x: 2860, y: 250, icon: 'cache',
    reward: 'snowBoots', rewardLabel: 'Snow Boots', clue: 'Someone crossed the white waste before you.' },
];

export const discoveryById = (id) => DISCOVERIES.find((d) => d.id === id);

/** The grotto puzzle: three resonance lanterns lit in the carved order. */
export const PUZZLE_SEQUENCE = ['wave', 'bell', 'star'];
export const PUZZLE_LANTERNS = [
  { symbol: 'wave', label: 'Wave lantern', x: 1215, y: 1605 },
  { symbol: 'bell', label: 'Bell lantern', x: 1320, y: 1665 },
  { symbol: 'star', label: 'Star lantern', x: 1425, y: 1605 },
];

export const UPGRADE_LABELS = {
  sailBoost: 'Sail Boost',
  lanternRange: 'Wide Lantern',
  tonicMastery: 'Tonic Mastery',
  duneCompass: 'Dune Compass',
  crystalEdge: 'Crystal Edge',
  snowBoots: 'Snow Boots',
};

export function createDiscoveryState() {
  return {
    discoveriesFound: new Set(),
    upgrades: {
      sailBoost: false, lanternRange: false, tonicMastery: false,
      duneCompass: false, crystalEdge: false, snowBoots: false,
    },
    puzzleStep: 0,
    puzzleLit: new Set(),
    sideQuest: { title: 'Lost Lanterns', goal: 3, done: false },
    hazardRings: [],
    regionEffect: { label: '', detail: '' },
    windAngle: -0.35,
    windFactor: 0,
    gustFactor: 0,
    hazardCooldown: 0,
    routeVisible: true,
    toastTitle: '',
  };
}

export function sideQuestText(state) {
  const found = state.discoveriesFound.size;
  if (state.sideQuest.done) return 'Optional · Lost Lanterns complete';
  return `Optional · Lost Lanterns: find hidden places (${Math.min(found, state.sideQuest.goal)}/${state.sideQuest.goal})`;
}

export function activeUpgradeLabels(state) {
  return Object.entries(state.upgrades)
    .filter(([, owned]) => owned)
    .map(([id]) => UPGRADE_LABELS[id]);
}

/**
 * Region rules that change how a place plays, not just its colour:
 * lake wind, marsh poison, dune gusts, snow cold and crystal resonance.
 */
export function describeRegionEffect(state, biome) {
  const player = state.player;
  if (player.vehicle?.kind === 'skiff' && (biome === 'lake' || biome === 'canal')) {
    if (state.windFactor > 0.25) return { label: 'Lake wind · TAILWIND', detail: 'Sail speed up' };
    if (state.windFactor < -0.25) return { label: 'Lake wind · HEADWIND', detail: 'Tack across the wind' };
    return { label: 'Lake wind · CROSSWIND', detail: 'Watch the sail' };
  }
  if (biome === 'marsh') return { label: 'Reedwhisper Marsh · POISON POOLS', detail: 'Use the pale safe stones' };
  if (biome === 'dunes' && state.gustFactor > 0.45) return { label: 'Sunspill Dunes · SAND GUST', detail: 'Visibility drops, speed falls' };
  if (biome === 'snow') return { label: state.upgrades.snowBoots ? 'Snowfields · SNOW BOOTS' : 'Snowfields · BITTER COLD', detail: state.upgrades.snowBoots ? 'No snow slow' : 'Stamina drains faster' };
  if (biome === 'crystal') return { label: 'Crystal Cavern · RESONANCE', detail: 'Blade damage rises here' };
  if (biome === 'pinewood') return { label: 'Pinewood · CANOPY SHADE', detail: 'Stamina returns faster' };
  return { label: '', detail: '' };
}
