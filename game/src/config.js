// Emberwild — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical view; the renderer scales it to
// the window and a camera follows the player across a larger seeded world.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2400, height: 1600 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Day/night: a full day is 135 s (90 s of daylight, 45 s of night). */
export const DAY_LENGTH = 90;
export const NIGHT_LENGTH = 45;
export const CYCLE = DAY_LENGTH + NIGHT_LENGTH;
/** Survive this many dawns to win. */
export const WIN_DAYS = 5;

export const PLAYER = {
  radius: 16,
  speed: 230,
  maxHp: 100,
  maxHunger: 100,
  maxWarmth: 100,
  /** Seconds between swings of the axe / spear. */
  swingCooldown: 0.38,
  /** Reach of a chop, harvest or strike, in pixels. */
  reach: 96,
  spearReach: 132,
  /** Damage of a bare-handed swing vs a spear thrust. */
  handDamage: 8,
  spearDamage: 22,
};

export const WOLF = {
  radius: 15,
  hp: 30,
  chaseSpeed: 168,
  wanderSpeed: 55,
  /** Damage per bite and seconds between bites. */
  biteDamage: 9,
  biteCooldown: 1.0,
  /** How close a wolf gets before it bites. */
  biteRange: 46,
  /** Wolves give up the chase beyond this distance from the player. */
  leash: 700,
};

export const NODE = {
  treeHp: 3,
  rockHp: 3,
  bushBerries: 3,
  /** Seconds before a picked bush grows berries again. */
  bushRegrow: 40,
};

export const NEEDS = {
  /** Hunger points lost per second. */
  hungerDrain: 0.34,
  /** Health lost per second while starving. */
  starveDamage: 2.2,
  /** Warmth lost per second at night, away from any fire. */
  nightChill: 1.15,
  /** Warmth lost per second in the rain, on top of the rest. */
  rainChill: 0.8,
  /** Warmth regained per second beside a campfire. */
  fireWarmth: 9,
  /** Health lost per second while freezing. */
  freezeDamage: 1.6,
  /** Health regained per second while fed and warm. */
  regen: 0.9,
  berryFood: 26,
  mealFood: 70,
  mealWarmth: 12,
  bandageHeal: 35,
};

export const RECIPES = [
  { key: '1', id: 'fire', name: 'Campfire', cost: { wood: 5, stone: 3 }, blurb: 'Warmth, light, cooks meat' },
  { key: '2', id: 'torch', name: 'Torch', cost: { wood: 2 }, blurb: 'Portable light at night' },
  { key: '3', id: 'spear', name: 'Wooden Spear', cost: { wood: 3, stone: 2 }, blurb: '+damage, +reach vs wolves' },
  { key: '4', id: 'wall', name: 'Log Wall', cost: { wood: 8 }, blurb: 'Blocks wolves — build a ring' },
  { key: '5', id: 'meal', name: 'Cooked Meal', cost: { meat: 1 }, needsFire: true, blurb: 'Needs a campfire nearby' },
  { key: '6', id: 'bandage', name: 'Bandage', cost: { hide: 2 }, blurb: 'Restores 35 health' },
];

/** Inventory slots shown in the hotbar, in order. */
export const INV_ORDER = ['wood', 'stone', 'berries', 'meat', 'hide', 'meal', 'bandage', 'torch', 'spear'];
export const INV_LABEL = {
  wood: 'Wood', stone: 'Stone', berries: 'Berries', meat: 'Raw Meat',
  hide: 'Hide', meal: 'Cooked Meal', bandage: 'Bandage', torch: 'Torch', spear: 'Spear',
};

export const PALETTE = {
  grassA: '#4a7c3a',
  grassB: '#3f6d33',
  clearing: '#7a6a44',
  dirt: '#6b5433',
  pond: '#2f6f8f',
  pondDeep: '#245a75',
  treeTrunk: '#5d4126',
  treeLeaf: '#2c5a24',
  treeLeafB: '#3a7030',
  rock: '#8a8d94',
  rockDark: '#6e7178',
  berry: '#c94f6d',
  playerCloak: '#b3541e',
  playerHood: '#8a3d16',
  playerSkin: '#e8b98a',
  wolf: '#7d838e',
  wolfDark: '#5b6068',
  fireCore: '#ffd23e',
  fireMid: '#ff8c2e',
  fireEdge: '#e2481f',
  wallLog: '#7a5230',
  hudPanel: 'rgba(12, 16, 12, 0.72)',
  hudText: '#f2ead8',
  hudMuted: '#b8ac8e',
  barHp: '#d94f3d',
  barHunger: '#e8a13c',
  barWarmth: '#4fb3d9',
  title: '#ffd98a',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberwild.best.v1';
