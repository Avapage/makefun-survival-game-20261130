// The screenshot scenes behind ?shot=day|night|build|gather. Each one resets
// a seeded world and then stages it with the game's own state — a campfire
// built, a wolf at the treeline, a pack half full — so the frame is what a
// real game looks like at that moment, and the same seed always gives the
// same frame. Nothing here draws; the renderer paints the staged state.
import { DAY_LENGTH, WOLF } from './config.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Put a wolf at a fixed spot, facing the player, ready to chase. */
function placeWolf(state, x, y) {
  state.wolves.push({
    x, y, vx: 0, vy: 0, hp: WOLF.hp, maxHp: WOLF.hp,
    mode: 'chase', biteTimer: 0, wanderAngle: 0, wanderTimer: 0,
    hurtFlash: 0, howlTimer: 0,
  });
}

function buildCamp(state, cx, cy) {
  state.structures.push({ kind: 'fire', x: cx, y: cy, flicker: 0.4 });
  state.structures.push({ kind: 'wall', x: cx - 90, y: cy + 110, flicker: 0 });
  state.structures.push({ kind: 'wall', x: cx + 90, y: cy + 110, flicker: 0 });
  state.structures.push({ kind: 'wall', x: cx - 90, y: cy - 110, flicker: 0 });
  state.score.built = 4;
}

/**
 * Set `world` to the named scene (day, night, build or gather; anything else
 * is the title scene) and return the screen to draw over it and the best
 * score to show.
 */
export function stageShot(name, world) {
  const state = world.state;
  world.reset(7);
  const p = state.player;
  const campX = 1200, campY = 800;
  if (name === 'night') {
    state.time = DAY_LENGTH + 10;
    state.day = 2;
    p.x = campX + 40; p.y = campY + 70;
    p.face = -Math.PI / 2;
    p.inv.wood = 11; p.inv.stone = 6; p.inv.berries = 5; p.inv.meat = 2; p.inv.hide = 3;
    p.inv.meal = 1; p.inv.bandage = 1; p.inv.torch = 1; p.inv.spear = 1;
    p.hasSpear = true; p.torchLit = true;
    p.hunger = 62; p.warmth = 88; p.hp = 84;
    buildCamp(state, campX, campY);
    placeWolf(state, campX - 210, campY - 130);
    placeWolf(state, campX + 235, campY + 90);
    state.wolves[1].hp = 18;
    state.score.wolvesSlain = 1;
    state.score.chopped = 14;
    state.score.gathered = 9;
    return { screen: SCREEN_PLAY, best: 212 };
  }
  if (name === 'build') {
    state.time = 74; // golden hour: long shadows, fire already lit
    p.x = campX + 70; p.y = campY + 40;
    p.face = Math.PI;
    p.inv.wood = 14; p.inv.stone = 7; p.inv.berries = 6; p.inv.meat = 3; p.inv.hide = 2;
    p.inv.meal = 2; p.inv.bandage = 1; p.inv.torch = 1; p.inv.spear = 1;
    p.hasSpear = true;
    p.hunger = 78; p.warmth = 96; p.hp = 100;
    buildCamp(state, campX, campY);
    state.structures.push({ kind: 'wall', x: campX + 90, y: campY - 110, flicker: 0 });
    state.menuOpen = true;
    state.score.chopped = 22;
    state.score.gathered = 12;
    return { screen: SCREEN_PLAY, best: 212 };
  }
  if (name === 'gather') {
    state.time = 42; // late morning, sun high
    // Stand the player by a berry bush with the axe mid-swing.
    const bush = state.nodes.find((n) => n.kind === 'bush' && n.berries > 0);
    if (bush) {
      p.x = bush.x + 60; p.y = bush.y + 30;
      p.face = Math.atan2(bush.y - p.y, bush.x - p.x);
    }
    p.swingAnim = 0.2;
    p.inv.wood = 8; p.inv.stone = 4; p.inv.berries = 6; p.inv.meat = 1; p.inv.hide = 1;
    p.hunger = 71; p.warmth = 100; p.hp = 100;
    state.score.chopped = 9;
    state.score.gathered = 7;
    return { screen: SCREEN_PLAY, best: 212 };
  }
  if (name === 'day') {
    state.time = 26; // bright morning
    // Stand the player by a tree, axe mid-swing: gathering in progress.
    const tree = state.nodes.find((n) => n.kind === 'tree');
    if (tree) {
      p.x = tree.x + 70; p.y = tree.y + 24;
      p.face = Math.atan2(tree.y - p.y, tree.x - p.x);
      tree.hp = 2;
    } else {
      p.x = campX - 30; p.y = campY - 60;
      p.face = -0.6;
    }
    p.swingAnim = 0.2;
    p.inv.wood = 6; p.inv.stone = 3; p.inv.berries = 4;
    p.hunger = 88; p.warmth = 100; p.hp = 100;
    state.score.chopped = 6;
    state.score.gathered = 4;
    return { screen: SCREEN_PLAY, best: 212 };
  }
  // Anything else: the title screen over a fresh dawn world.
  state.time = 6;
  return { screen: SCREEN_TITLE, best: 212 };
}
