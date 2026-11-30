// Emberwild's world: a seeded forest with trees, rocks, berry bushes, a pond
// and clearings, plus the survival simulation that runs on it — the day/night
// clock, hunger, warmth and health, wolf spawning, weather, and win/lose.
// It knows nothing about drawing, sound or the keyboard.
import {
  CYCLE, DAY_LENGTH, INV_ORDER, NEEDS, NIGHT_LENGTH, NODE, PLAYER,
  WIN_DAYS, WOLF, WORLD,
} from './config.js';

/** A small deterministic RNG (mulberry32) so a seed always grows the same forest. */
export function createRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const EVENT_CHOP = 1;
export const EVENT_PICKUP = 2;
export const EVENT_HURT = 4;
export const EVENT_WOLF_DIED = 8;
export const EVENT_OVER = 16;
export const EVENT_WON = 32;
export const EVENT_CRAFT = 64;
export const EVENT_EAT = 128;

function dist(ax, ay, bx, by) {
  const dx = ax - bx, dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

function makeNode(kind, x, y, random) {
  const base = { kind, x, y, shake: 0, id: Math.floor(random() * 1e9) };
  if (kind === 'tree') return { ...base, hp: NODE.treeHp, maxHp: NODE.treeHp, sway: random() * 6.28 };
  if (kind === 'rock') return { ...base, hp: NODE.rockHp, maxHp: NODE.rockHp, sway: random() * 6.28 };
  return { ...base, berries: NODE.bushBerries, regrow: 0, sway: random() * 6.28 };
}

export function createWorld(random) {
  const state = {
    seed: 0,
    time: 0, // seconds into the current day/night cycle
    day: 1,
    elapsed: 0,
    raining: false,
    rainTimer: 26,
    player: null,
    nodes: [],
    wolves: [],
    structures: [],
    particles: [],
    floats: [],
    toasts: [],
    score: { chopped: 0, gathered: 0, built: 0, wolvesSlain: 0 },
    over: false,
    won: false,
    paused: false,
    menuOpen: false,
    muted: false,
    message: '',
    messageTimer: 0,
  };

  function freshPlayer() {
    const inv = {};
    for (const key of INV_ORDER) inv[key] = 0;
    return {
      x: WORLD.width / 2, y: WORLD.height / 2, vx: 0, vy: 0,
      face: 0, moving: false, swing: 0, swingAnim: 0,
      hp: PLAYER.maxHp, hunger: PLAYER.maxHunger, warmth: PLAYER.maxWarmth,
      inv, selected: 'wood', torchLit: false, hasSpear: false,
      hurtFlash: 0, steps: 0,
    };
  }

  function scatter(count, kind, minGap) {
    const placed = [];
    let guard = 0;
    while (placed.length < count && guard < count * 40) {
      guard += 1;
      const x = 90 + random() * (WORLD.width - 180);
      const y = 90 + random() * (WORLD.height - 180);
      if (dist(x, y, WORLD.width / 2, WORLD.height / 2) < 190) continue;
      if (dist(x, y, 480, 420) < 210) continue; // keep the pond clear
      let ok = true;
      for (const p of placed) if (dist(x, y, p.x, p.y) < minGap) { ok = false; break; }
      if (ok) placed.push(makeNode(kind, x, y, random));
    }
    return placed;
  }

  function reset(seed) {
    state.seed = seed;
    state.time = 8; // morning of day 1, sun already up
    state.day = 1;
    state.elapsed = 0;
    state.raining = false;
    state.rainTimer = 26;
    state.player = freshPlayer();
    state.nodes = [
      ...scatter(46, 'tree', 74),
      ...scatter(20, 'rock', 90),
      ...scatter(16, 'bush', 110),
    ];
    state.wolves = [];
    state.structures = [];
    state.particles = [];
    state.floats = [];
    state.toasts = [];
    state.score = { chopped: 0, gathered: 0, built: 0, wolvesSlain: 0 };
    state.over = false;
    state.won = false;
    state.paused = false;
    state.menuOpen = false;
    state.message = '';
    state.messageTimer = 0;
  }

  /** Daylight factor 0 (deep night) to 1 (noon), smooth at dawn and dusk. */
  function daylight() {
    const t = state.time;
    if (t < DAY_LENGTH) {
      const u = t / DAY_LENGTH;
      return 0.55 + 0.45 * Math.sin(u * Math.PI);
    }
    const u = (t - DAY_LENGTH) / NIGHT_LENGTH;
    return 0.12 + 0.1 * Math.sin(u * Math.PI);
  }

  function isNight() {
    return state.time >= DAY_LENGTH;
  }

  function nearestFire(x, y, range) {
    let best = Infinity;
    for (const s of state.structures) {
      if (s.kind !== 'fire') continue;
      best = Math.min(best, dist(x, y, s.x, s.y));
    }
    return best <= range ? best : null;
  }

  function addFloat(x, y, text, color) {
    state.floats.push({ x, y, text, color, life: 1.1 });
  }

  function burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i += 1) {
      const a = random() * 6.283;
      const v = speed * (0.4 + random() * 0.8);
      state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + random() * 0.4, color });
    }
  }

  function toast(text) {
    state.toasts.push({ text, life: 3.2 });
    if (state.toasts.length > 3) state.toasts.shift();
  }

  function spawnWolf() {
    const p = state.player;
    const angle = random() * 6.283;
    const r = 520 + random() * 160;
    const x = Math.max(60, Math.min(WORLD.width - 60, p.x + Math.cos(angle) * r));
    const y = Math.max(60, Math.min(WORLD.height - 60, p.y + Math.sin(angle) * r));
    state.wolves.push({
      x, y, vx: 0, vy: 0, hp: WOLF.hp, maxHp: WOLF.hp,
      mode: 'chase', biteTimer: 0, wanderAngle: random() * 6.283,
      wanderTimer: 0, hurtFlash: 0, howlTimer: 0,
    });
  }

  function maybeSpawnWolves(dt) {
    if (!isNight()) return;
    const want = Math.min(2 + state.day, 6);
    if (state.wolves.length < want && random() < dt * 0.35) spawnWolf();
  }

  function stepNeeds(dt) {
    const p = state.player;
    p.hunger = Math.max(0, p.hunger - NEEDS.hungerDrain * dt);
    const nearFire = nearestFire(p.x, p.y, 300);
    let warmDelta = 0;
    if (isNight()) {
      if (nearFire !== null) warmDelta = NEEDS.fireWarmth;
      else if (p.torchLit) warmDelta = -NEEDS.nightChill * 0.35;
      else warmDelta = -NEEDS.nightChill;
    } else if (nearFire !== null) warmDelta = NEEDS.fireWarmth * 0.5;
    if (state.raining) warmDelta -= NEEDS.rainChill;
    p.warmth = Math.max(0, Math.min(PLAYER.maxWarmth, p.warmth + warmDelta * dt));
    if (p.hunger <= 0) p.hp -= NEEDS.starveDamage * dt;
    if (p.warmth <= 0) p.hp -= NEEDS.freezeDamage * dt;
    if (p.hunger > 50 && p.warmth > 50 && p.hp < PLAYER.maxHp) {
      p.hp = Math.min(PLAYER.maxHp, p.hp + NEEDS.regen * dt);
    }
    if (p.hp <= 0) {
      p.hp = 0;
      state.over = true;
      return EVENT_OVER;
    }
    return 0;
  }

  function stepWolves(dt) {
    const p = state.player;
    let events = 0;
    for (const w of state.wolves) {
      if (w.hp <= 0) continue;
      const d = dist(w.x, w.y, p.x, p.y);
      w.biteTimer = Math.max(0, w.biteTimer - dt);
      w.hurtFlash = Math.max(0, w.hurtFlash - dt);
      // A log wall between wolf and player blocks the chase line.
      let blocked = false;
      for (const s of state.structures) {
        if (s.kind !== 'wall') continue;
        if (dist(w.x, w.y, s.x, s.y) < 46 && d > 60) { blocked = true; break; }
      }
      if (d > WOLF.leash) {
        w.mode = 'wander';
      } else if (d < 420 && !blocked) {
        w.mode = 'chase';
      }
      let tx = w.x, ty = w.y;
      let speed = 0;
      if (w.mode === 'chase') {
        tx = p.x; ty = p.y; speed = WOLF.chaseSpeed;
      } else {
        w.wanderTimer -= dt;
        if (w.wanderTimer <= 0) {
          w.wanderAngle = random() * 6.283;
          w.wanderTimer = 1.5 + random() * 2;
        }
        tx = w.x + Math.cos(w.wanderAngle) * 100;
        ty = w.y + Math.sin(w.wanderAngle) * 100;
        speed = WOLF.wanderSpeed;
      }
      const dx = tx - w.x, dy = ty - w.y;
      const len = Math.sqrt(dx * dx + dy * dy) || 1;
      w.vx = (dx / len) * speed;
      w.vy = (dy / len) * speed;
      w.x = Math.max(30, Math.min(WORLD.width - 30, w.x + w.vx * dt));
      w.y = Math.max(30, Math.min(WORLD.height - 30, w.y + w.vy * dt));
      if (d < WOLF.biteRange && w.biteTimer <= 0 && !state.over) {
        p.hp -= WOLF.biteDamage;
        p.hurtFlash = 0.5;
        w.biteTimer = WOLF.biteCooldown;
        burst(p.x, p.y, '#d94f3d', 8, 120);
        addFloat(p.x, p.y - 26, `-${WOLF.biteDamage}`, '#ff6b5e');
        events |= EVENT_HURT;
        if (p.hp <= 0) {
          p.hp = 0;
          state.over = true;
          events |= EVENT_OVER;
        }
      }
    }
    state.wolves = state.wolves.filter((w) => w.hp > 0);
    return events;
  }

  function stepWeather(dt) {
    state.rainTimer -= dt;
    if (state.rainTimer <= 0) {
      state.raining = !state.raining;
      state.rainTimer = state.raining ? 12 + random() * 14 : 24 + random() * 30;
      if (state.raining) toast('Rain moves in — stay warm!');
    }
  }

  /** Advance the simulation one fixed step. `move` is {x, y} -1..1, `swing` wants an action. */
  function step(dt, move, swing) {
    if (state.over || state.won || state.paused) return 0;
    let events = 0;
    state.elapsed += dt;
    state.time += dt;
    if (state.time >= CYCLE) {
      state.time -= CYCLE;
      state.day += 1;
      toast(`Day ${state.day} dawns — you survived the night.`);
      if (state.day > WIN_DAYS) {
        state.won = true;
        return EVENT_WON;
      }
    }
    const p = state.player;
    const len = Math.sqrt(move.x * move.x + move.y * move.y) || 1;
    const mx = len > 1 ? move.x / len : move.x;
    const my = len > 1 ? move.y / len : move.y;
    p.moving = mx !== 0 || my !== 0;
    if (p.moving) {
      p.face = Math.atan2(my, mx);
      p.steps += dt * 9;
    }
    let nx = p.x + mx * PLAYER.speed * dt;
    let ny = p.y + my * PLAYER.speed * dt;
    // The pond blocks wading: slide around its edge instead.
    const pondD = dist(nx, ny, 480, 420);
    if (pondD < 175) {
      const a = Math.atan2(ny - 420, nx - 480);
      nx = 480 + Math.cos(a) * 175;
      ny = 420 + Math.sin(a) * 175;
    }
    nx = Math.max(26, Math.min(WORLD.width - 26, nx));
    ny = Math.max(26, Math.min(WORLD.height - 26, ny));
    // Trees, rocks and walls are solid.
    for (const n of state.nodes) {
      if (n.kind === 'bush') continue;
      if (dist(nx, ny, n.x, n.y) < 34) {
        const a = Math.atan2(ny - n.y, nx - n.x);
        nx = n.x + Math.cos(a) * 34;
        ny = n.y + Math.sin(a) * 34;
      }
    }
    for (const s of state.structures) {
      if (s.kind === 'wall' && dist(nx, ny, s.x, s.y) < 34) {
        const a = Math.atan2(ny - s.y, nx - s.x);
        nx = s.x + Math.cos(a) * 34;
        ny = s.y + Math.sin(a) * 34;
      }
    }
    p.x = nx; p.y = ny;
    p.swing = Math.max(0, p.swing - dt);
    p.swingAnim = Math.max(0, p.swingAnim - dt);
    p.hurtFlash = Math.max(0, p.hurtFlash - dt);
    if (swing && p.swing <= 0) events |= doSwing();
    for (const n of state.nodes) {
      n.shake = Math.max(0, n.shake - dt * 3);
      if (n.kind === 'bush' && n.berries < NODE.bushBerries) {
        n.regrow -= dt;
        if (n.regrow <= 0) n.berries = NODE.bushBerries;
      }
    }
    for (const s of state.structures) {
      if (s.kind === 'fire') s.flicker = random();
    }
    for (const pt of state.particles) {
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);
    for (const f of state.floats) { f.y -= 26 * dt; f.life -= dt; }
    state.floats = state.floats.filter((f) => f.life > 0);
    for (const t of state.toasts) t.life -= dt;
    state.toasts = state.toasts.filter((t) => t.life > 0);
    if (state.messageTimer > 0) {
      state.messageTimer -= dt;
      if (state.messageTimer <= 0) state.message = '';
    }
    maybeSpawnWolves(dt);
    stepWeather(dt);
    events |= stepWolves(dt);
    events |= stepNeeds(dt);
    return events;
  }

  /** Swing the axe / spear at whatever is in front of the player. Returns event flags. */
  function doSwing() {
    const p = state.player;
    p.swing = PLAYER.swingCooldown;
    p.swingAnim = 0.28;
    const reach = p.hasSpear ? PLAYER.spearReach : PLAYER.reach;
    const fx = p.x + Math.cos(p.face) * reach * 0.6;
    const fy = p.y + Math.sin(p.face) * reach * 0.6;
    // Wolves first — a threat in range is always the target.
    let wolf = null;
    let wolfD = Infinity;
    for (const w of state.wolves) {
      const d = dist(fx, fy, w.x, w.y);
      if (d < reach * 0.75 && d < wolfD) { wolf = w; wolfD = d; }
    }
    if (wolf) {
      const dmg = p.hasSpear ? PLAYER.spearDamage : PLAYER.handDamage;
      wolf.hp -= dmg;
      wolf.hurtFlash = 0.3;
      wolf.x += Math.cos(p.face) * 14;
      wolf.y += Math.sin(p.face) * 14;
      burst(wolf.x, wolf.y, '#ff6b5e', 7, 110);
      addFloat(wolf.x, wolf.y - 24, `-${dmg}`, '#ffd23e');
      if (wolf.hp <= 0) {
        p.inv.meat += 1;
        p.inv.hide += 1;
        state.score.wolvesSlain += 1;
        addFloat(wolf.x, wolf.y - 40, '+1 meat  +1 hide', '#9fe08a');
        toast('Wolf down! +1 raw meat, +1 hide.');
        return EVENT_WOLF_DIED;
      }
      return EVENT_CHOP;
    }
    // Then the nearest harvestable node in reach.
    let node = null;
    let nodeD = Infinity;
    for (const n of state.nodes) {
      const d = dist(p.x, p.y, n.x, n.y);
      if (d < reach + 26 && d < nodeD) { node = n; nodeD = d; }
    }
    if (!node) return 0;
    node.shake = 1;
    if (node.kind === 'tree') {
      node.hp -= 1;
      p.inv.wood += 1;
      state.score.chopped += 1;
      burst(node.x, node.y - 10, '#8a6a3a', 6, 90);
      addFloat(node.x, node.y - 40, '+1 wood', '#e8c98a');
      if (node.hp <= 0) {
        state.nodes = state.nodes.filter((n) => n !== node);
        p.inv.wood += 2;
        addFloat(node.x, node.y - 58, 'Tree felled! +2 wood', '#ffd23e');
      }
      return EVENT_CHOP;
    }
    if (node.kind === 'rock') {
      node.hp -= 1;
      p.inv.stone += 1;
      state.score.gathered += 1;
      burst(node.x, node.y - 8, '#9a9da4', 6, 90);
      addFloat(node.x, node.y - 36, '+1 stone', '#cfd2d8');
      if (node.hp <= 0) {
        state.nodes = state.nodes.filter((n) => n !== node);
        p.inv.stone += 2;
        addFloat(node.x, node.y - 54, 'Rock broken! +2 stone', '#ffd23e');
      }
      return EVENT_CHOP;
    }
    if (node.berries > 0) {
      node.berries -= 1;
      node.regrow = NODE.bushRegrow;
      p.inv.berries += 2;
      state.score.gathered += 1;
      burst(node.x, node.y - 6, '#c94f6d', 5, 80);
      addFloat(node.x, node.y - 30, '+2 berries', '#ff8fb0');
      return EVENT_PICKUP;
    }
    return 0;
  }

  /** The current survival objective, in plain words, for the HUD. */
  function objective() {
    const p = state.player;
    if (state.over) return 'You did not survive the wild.';
    if (state.won) return 'You survived the Long Night!';
    const hasFire = state.structures.some((s) => s.kind === 'fire');
    if (!hasFire) {
      if (p.inv.wood < 5) return `Gather wood (${p.inv.wood}/5) — build a campfire before nightfall`;
      if (p.inv.stone < 3) return `Gather stone (${p.inv.stone}/3) — a campfire needs stone`;
      return 'Press C, then 1 — build your campfire before dark';
    }
    if (isNight()) {
      if (state.wolves.length > 0) return 'Wolves! Keep the fire between you and them — spear helps';
      return 'Night: stay near the fire, keep warm, watch the treeline';
    }
    if (p.inv.berries < 2 && p.hunger < 70) return 'Hunger is falling — harvest berries from bushes';
    if (!p.hasSpear && p.inv.wood >= 3 && p.inv.stone >= 2) return 'Craft a spear (C, then 3) — tonight the wolves come';
    return `Day ${state.day} — stock up: wood, stone, food. Night falls soon`;
  }

  function scoreTotal() {
    const s = state.score;
    return (state.day - 1) * 100 + s.wolvesSlain * 25 + s.chopped * 2 + s.gathered * 2 + s.built * 15;
  }

  reset(1337);
  return {
    state, reset, step, daylight, isNight, nearestFire, addFloat, burst, toast,
    objective, scoreTotal, spawnWolf, createRandom,
  };
}
