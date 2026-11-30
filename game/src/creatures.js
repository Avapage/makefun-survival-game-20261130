// Wolves: the night's threat. Spawning and the chase live in world.js;
// this file is the wolf's own behaviour — what it does when it reaches the
// player, how it circles a campfire, and the howl that warns the player.
import { WOLF } from './config.js';

/** A wolf will not cross a campfire's glow: it circles at this range instead. */
export const FIRE_KEEPOUT = 150;

/**
 * Where a chasing wolf actually heads: straight at the player, unless a lit
 * campfire sits between them, in which case it skirts the fire's glow.
 * Returns the point to steer toward, or null to chase directly.
 */
export function wolfSteerPoint(state, wolf) {
  const p = state.player;
  for (const s of state.structures) {
    if (s.kind !== 'fire') continue;
    const dFire = Math.hypot(s.x - p.x, s.y - p.y);
    const dWolf = Math.hypot(s.x - wolf.x, s.y - wolf.y);
    if (dFire < 320 && dWolf < FIRE_KEEPOUT + 60) {
      // Circle the fire: aim at a point on its keep-out ring, on the wolf's side.
      const a = Math.atan2(wolf.y - s.y, wolf.x - s.x) + 0.9;
      return { x: s.x + Math.cos(a) * FIRE_KEEPOUT, y: s.y + Math.sin(a) * FIRE_KEEPOUT };
    }
  }
  return null;
}

/** Seconds a wolf waits between howls; a howl is the night's warning bell. */
export function nextHowlIn(wolf) {
  return 7 + (wolf.howlTimer % 5);
}

/** Damage a bite deals, so the HUD and the death screen agree on the number. */
export function biteDamage() {
  return WOLF.biteDamage;
}

/** How many wolves the night can hold at once on this day. */
export function nightWolfCap(day) {
  return Math.min(2 + day, 6);
}
