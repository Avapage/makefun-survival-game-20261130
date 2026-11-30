// The survivor: eating, healing, and what the player carries.
// Movement and swinging live in world.js; this file is the player's own
// verbs — eat, use a bandage, light a torch — and inventory helpers.
import { NEEDS, PLAYER } from './config.js';

/** Eat one item from the pack. Returns true when something was eaten. */
export function eat(state, item) {
  const p = state.player;
  if (item === 'berries' && p.inv.berries > 0) {
    p.inv.berries -= 1;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + NEEDS.berryFood);
    return true;
  }
  if (item === 'meal' && p.inv.meal > 0) {
    p.inv.meal -= 1;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + NEEDS.mealFood);
    p.warmth = Math.min(PLAYER.maxWarmth, p.warmth + NEEDS.mealWarmth);
    return true;
  }
  return false;
}

/** Use a bandage from the pack. Returns true when one was used. */
export function useBandage(state) {
  const p = state.player;
  if (p.inv.bandage <= 0 || p.hp >= PLAYER.maxHp) return false;
  p.inv.bandage -= 1;
  p.hp = Math.min(PLAYER.maxHp, p.hp + NEEDS.bandageHeal);
  return true;
}

/** Light or snuff the carried torch. Needs a torch in the pack to light. */
export function toggleTorch(state) {
  const p = state.player;
  if (!p.torchLit && p.inv.torch <= 0) return false;
  p.torchLit = !p.torchLit;
  return true;
}

/** How much of the pack is full, for the HUD's carry line. */
export function packCount(state) {
  const p = state.player;
  let total = 0;
  for (const key of Object.keys(p.inv)) total += p.inv[key];
  return total;
}

/** The nearest thing the player can interact with, for the E key's hint. */
export function interactHint(state) {
  const p = state.player;
  const fireNear = state.structures.some(
    (s) => s.kind === 'fire' && Math.hypot(s.x - p.x, s.y - p.y) < 150,
  );
  if (fireNear && p.inv.meat > 0) return 'E — cook meat at the fire';
  if (p.inv.berries > 0 && p.hunger < 85) return 'Q — eat berries';
  if (p.inv.meal > 0 && p.hunger < 85) return 'Q — eat a cooked meal';
  if (p.inv.bandage > 0 && p.hp < PLAYER.maxHp - 10) return 'B — use a bandage';
  return '';
}
