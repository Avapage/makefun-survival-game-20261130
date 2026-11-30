// Crafting: the recipes from config.js, checked against the pack and the
// world, and applied. Crafting never touches the renderer or the keyboard.
import { PLAYER, RECIPES } from './config.js';

/** The recipe with this id, or null. */
export function recipeById(id) {
  return RECIPES.find((r) => r.id === id) ?? null;
}

/** The recipe bound to this number key while the crafting menu is open. */
export function recipeByKey(key) {
  return RECIPES.find((r) => r.key === key) ?? null;
}

/** True when the pack holds the recipe's cost (and a fire, when one is needed). */
export function canCraft(state, recipe) {
  const p = state.player;
  for (const [item, count] of Object.entries(recipe.cost)) {
    if ((p.inv[item] ?? 0) < count) return false;
  }
  if (recipe.needsFire) {
    const near = state.structures.some(
      (s) => s.kind === 'fire' && Math.hypot(s.x - p.x, s.y - p.y) < 170,
    );
    if (!near) return false;
  }
  if (recipe.id === 'fire' && state.structures.some((s) => s.kind === 'fire')) return false;
  if (recipe.id === 'spear' && p.hasSpear) return false;
  return true;
}

/** Why a recipe cannot be crafted right now, for the menu's greyed-out line. */
export function craftBlockReason(state, recipe) {
  const p = state.player;
  if (recipe.id === 'fire' && state.structures.some((s) => s.kind === 'fire')) return 'one fire is enough';
  if (recipe.id === 'spear' && p.hasSpear) return 'already carrying a spear';
  if (recipe.needsFire) {
    const near = state.structures.some(
      (s) => s.kind === 'fire' && Math.hypot(s.x - p.x, s.y - p.y) < 170,
    );
    if (!near) return 'stand by a campfire';
  }
  for (const [item, count] of Object.entries(recipe.cost)) {
    if ((p.inv[item] ?? 0) < count) return `need ${count - (p.inv[item] ?? 0)} more ${item}`;
  }
  return '';
}

/**
 * Pay the cost and apply the recipe. Structures land in front of the player;
 * tools and food go straight into the pack. Returns a short line for the toast.
 */
export function applyCraft(state, recipe) {
  const p = state.player;
  for (const [item, count] of Object.entries(recipe.cost)) p.inv[item] -= count;
  const fx = p.x + Math.cos(p.face) * 64;
  const fy = p.y + Math.sin(p.face) * 64;
  if (recipe.id === 'fire') {
    state.structures.push({ kind: 'fire', x: fx, y: fy, flicker: 0 });
    state.score.built += 1;
    return 'Campfire built — warmth and light!';
  }
  if (recipe.id === 'wall') {
    state.structures.push({ kind: 'wall', x: fx, y: fy, flicker: 0 });
    state.score.built += 1;
    return 'Log wall raised — wolves must go around.';
  }
  if (recipe.id === 'torch') {
    p.inv.torch += 1;
    p.torchLit = true;
    return 'Torch lit — carry the light with you.';
  }
  if (recipe.id === 'spear') {
    p.hasSpear = true;
    p.inv.spear = 1;
    return 'Wooden spear crafted — wolves beware.';
  }
  if (recipe.id === 'meal') {
    p.inv.meal += 1;
    return 'Cooked meal ready — hot food, full belly.';
  }
  if (recipe.id === 'bandage') {
    p.inv.bandage += 1;
    return 'Bandage rolled — press B to use it.';
  }
  return 'Crafted.';
}

/** The reach a swing has right now — longer with a spear in hand. */
export function swingReach(state) {
  return state.player.hasSpear ? PLAYER.spearReach : PLAYER.reach;
}
