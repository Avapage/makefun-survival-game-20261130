// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between five screens: title,
// play, paused, game over and win.
//
// ?shot=day|night|build|gather (with &seed=N) stages that scene instead of
// running the loop, paints it twice and sets window.__shotReady for a
// screenshot. ?seed=N fixes the world's random forest.
import { BEST_KEY, INV_ORDER, STEP } from './config.js';
import { createRandom, createWorld, EVENT_CHOP, EVENT_CRAFT, EVENT_EAT, EVENT_HURT, EVENT_OVER, EVENT_PICKUP, EVENT_WOLF_DIED, EVENT_WON } from './world.js';
import { createAudio } from './audio.js';
import { createInput, ACTION_BANDAGE, ACTION_CONFIRM, ACTION_CRAFT_MENU, ACTION_EAT, ACTION_INTERACT, ACTION_PAUSE, ACTION_RESTART, ACTION_SWING, ACTION_TORCH } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { drawHud } from './ui.js';
import { applyCraft, canCraft, recipeByKey } from './craft.js';
import { eat, useBandage, toggleTorch } from './player.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  world.state.__objective = world.objective();
  let painted = 0;
  function paint() {
    const daylight = world.daylight();
    renderer.drawWorld(world.state, performance.now() / 1000, daylight);
    if (scene.screen === SCREEN_PLAY) {
      const ctx = canvas.getContext('2d');
      drawHud(ctx, world.state, performance.now() / 1000);
    }
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else {
      window.__shotReady = true;
      window.__emberwild = { state: world.state, screen: scene.screen };
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let wolvesSeen = 0;
  let muteLatch = false;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset(seed);
    accumulator = 0;
    wolvesSeen = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather wood and stone, build a campfire before nightfall.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    const score = renderer.scoreOf(world.state);
    if (score > best) {
      best = score;
      saveBest(best);
    }
    audio.stopCrackle();
    if (won) audio.win();
    else audio.lose();
    announce(won ? `You survived! Score ${score}.` : `Game over. Score ${score}. Best ${best}.`);
  }

  function cookAtFire() {
    const p = world.state.player;
    const near = world.state.structures.some(
      (s) => s.kind === 'fire' && Math.hypot(s.x - p.x, s.y - p.y) < 170,
    );
    if (!near) return false;
    if (p.inv.meat <= 0) return false;
    p.inv.meat -= 1;
    p.inv.meal += 1;
    world.toast('Meat sizzles on the fire — +1 cooked meal.');
    audio.craft();
    return true;
  }

  function handleEvents(events) {
    if (events & EVENT_CHOP) audio.chop();
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_HURT) audio.hurt();
    if (events & EVENT_WOLF_DIED) audio.wolfDie();
    if (events & EVENT_EAT) audio.eat();
    if (events & EVENT_CRAFT) audio.craft();
    if (events & EVENT_WON) endGame(true);
    else if (events & EVENT_OVER) endGame(false);
  }

  function handleActions() {
    const actions = input.takeActions();
    const digit = input.takeDigit();
    // Mute is a held-key latch, read here so it works on every screen.
    if (input.held('KeyM') && !muteLatch) {
      muteLatch = true;
      audio.setMuted(!audio.isMuted());
      world.toast(audio.isMuted() ? 'Sound muted (M to unmute).' : 'Sound on.');
    } else if (!input.held('KeyM')) {
      muteLatch = false;
    }
    if (actions & ACTION_RESTART && (screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      startGame();
      return;
    }
    if (actions & ACTION_CONFIRM && screen === SCREEN_TITLE) {
      audio.unlock();
      startGame();
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      world.state.paused = true;
      announce('Paused.');
      return;
    }
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      world.state.paused = false;
      announce('Playing.');
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    // In play, every pressed key is handled on its own: two keys landing in
    // the same frame must not eat each other (a C-then-E in one frame used to
    // drop the E entirely).
    const state = world.state;
    const p = state.player;
    if (actions & ACTION_CRAFT_MENU) state.menuOpen = !state.menuOpen;
    if (digit !== null) {
      if (state.menuOpen) {
        const recipe = recipeByKey(digit);
        if (recipe && canCraft(state, recipe)) {
          world.toast(applyCraft(state, recipe));
          audio.craft();
        } else if (recipe) {
          world.toast(`Can't craft ${recipe.name} yet.`);
        }
      } else {
        const key = INV_ORDER[Number.parseInt(digit, 10) - 1];
        if (key) p.selected = key;
      }
    }
    if (actions & ACTION_EAT) {
      const hadMeal = p.inv.meal > 0;
      const ate = eat(state, hadMeal ? 'meal' : 'berries');
      if (ate) {
        audio.eat();
        world.toast(hadMeal ? 'Ate a hot cooked meal. Hunger way up.' : 'Ate berries. Hunger up.');
      } else {
        world.toast('Nothing to eat — harvest berries from bushes.');
      }
    }
    if (actions & ACTION_BANDAGE) {
      if (useBandage(state)) {
        audio.eat();
        world.toast('Bandage applied. Health up.');
      }
    }
    if (actions & ACTION_TORCH) {
      if (toggleTorch(state)) world.toast(p.torchLit ? 'Torch lit.' : 'Torch snuffed.');
      else world.toast('No torch — craft one first (C, then 2).');
    }
    if (actions & ACTION_INTERACT) {
      if (!cookAtFire()) {
        // E with nothing to cook: eat if hungry, otherwise say so.
        if (p.hunger < 85 && eat(state, p.inv.meal > 0 ? 'meal' : 'berries')) {
          audio.eat();
        } else {
          world.toast('Nothing to cook here — stand by a campfire with raw meat.');
        }
      }
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // Attract mode: the dawn world drifts on behind the title. If the
      // unattended survivor starves, restart the scene instead of dying.
      world.step(STEP, { x: 0, y: 0 }, false);
      if (world.state.over || world.state.won) world.reset(seed);
      return;
    }
    // Mouse aim: the survivor faces the cursor once it has moved or clicked.
    const p = world.state.player;
    if (input.isMouseDown() || input.mouseMoved()) {
      const m = input.mouse();
      const rect = canvas.getBoundingClientRect();
      const scaleX = 1280 / Math.max(1, rect.width);
      const cam = renderer.camera(world.state);
      const wx = cam.x + m.x * scaleX;
      const wy = cam.y + m.y * scaleX;
      p.face = Math.atan2(wy - p.y, wx - p.x);
    }
    const swingHeld = input.isMouseDown() || input.held('Space');
    const events = world.step(STEP, input.direction(), swingHeld);
    // A new wolf at night gets a growl.
    if (world.state.wolves.length > wolvesSeen) {
      audio.growl();
      if (world.isNight()) world.toast('🐺 A wolf howls in the dark…');
    }
    wolvesSeen = world.state.wolves.length;
    // Fire crackle while standing near a campfire.
    const nearFire = world.nearestFire(p.x, p.y, 320) !== null;
    if (nearFire) audio.startCrackle();
    else audio.stopCrackle();
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const t = now / 1000;
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      world.state.__objective = world.objective();
      renderer.drawWorld(world.state, t, world.daylight());
      const ctx = canvas.getContext('2d');
      drawHud(ctx, world.state, t);
      if (screen === SCREEN_PAUSED) {
        ctx.fillStyle = 'rgba(6, 10, 6, 0.6)';
        ctx.fillRect(0, 0, 1280, 720);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f2ead8';
        ctx.font = 'bold 56px "Trebuchet MS", sans-serif';
        ctx.fillText('PAUSED', 640, 340);
        ctx.font = '20px "Trebuchet MS", sans-serif';
        ctx.fillText('Press P or Enter to keep surviving', 640, 386);
      }
    } else {
      renderer.drawScreen(world.state, screen, best, t);
    }
    window.__emberwild = { state: world.state, screen };
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      world.state.paused = true;
      announce('Paused.');
    }
  });

  announce('Emberwild. Press Enter or click to play.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
