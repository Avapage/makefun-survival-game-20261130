// The painter: terrain, trees, rocks, pond, wolves, the survivor, campfires
// and walls, then night darkness with pools of firelight, rain, and the
// title / pause / end screens. It reads state and draws it; it never changes it.
import { DAY_LENGTH, FONT, PALETTE, VIEW, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  // Night darkness is painted on this offscreen canvas first: its light
  // holes erase only the darkness, never the world beneath it.
  const lightCanvas = document.createElement('canvas');
  lightCanvas.width = VIEW.width;
  lightCanvas.height = VIEW.height;
  const lightCtx = lightCanvas.getContext('2d');

  function fitCanvas() {
    const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
    canvas.width = VIEW.width;
    canvas.height = VIEW.height;
    canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
    canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
  }
  fitCanvas();
  window.addEventListener('resize', fitCanvas);

  function camera(state) {
    const p = state.player;
    return {
      x: Math.max(0, Math.min(WORLD.width - VIEW.width, p.x - VIEW.width / 2)),
      y: Math.max(0, Math.min(WORLD.height - VIEW.height, p.y - VIEW.height / 2)),
    };
  }

  // Soft two-tone grass: deterministic pseudo-random patches, so the forest
  // floor looks grown, not tiled, and never moves between frames.
  function hash(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  }
  function drawGround(state, cam) {
    ctx.fillStyle = PALETTE.grassA;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    for (let i = 0; i < 420; i += 1) {
      const px = hash(i) * WORLD.width;
      const py = hash(i + 1000) * WORLD.height;
      if (px < cam.x - 120 || px > cam.x + VIEW.width + 120) continue;
      if (py < cam.y - 120 || py > cam.y + VIEW.height + 120) continue;
      ctx.fillStyle = hash(i + 2000) < 0.5 ? 'rgba(56, 99, 45, 0.55)' : 'rgba(88, 128, 58, 0.4)';
      ctx.beginPath();
      ctx.ellipse(px - cam.x, py - cam.y, 40 + hash(i + 3000) * 60, 24 + hash(i + 4000) * 36, hash(i + 5000) * 3.14, 0, 6.283);
      ctx.fill();
    }
    // Dirt clearings: the camp at the centre and a few bare patches.
    ctx.fillStyle = PALETTE.clearing;
    ctx.beginPath();
    ctx.ellipse(WORLD.width / 2 - cam.x, WORLD.height / 2 - cam.y, 170, 120, 0, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = PALETTE.dirt;
    ctx.beginPath();
    ctx.ellipse(1500 - cam.x, 300 - cam.y, 120, 80, 0.4, 0, 6.283);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(700 - cam.x, 1250 - cam.y, 130, 84, -0.3, 0, 6.283);
    ctx.fill();
    // The pond, north-west of camp.
    ctx.fillStyle = PALETTE.pondDeep;
    ctx.beginPath();
    ctx.ellipse(480 - cam.x, 420 - cam.y, 185, 140, 0.2, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = PALETTE.pond;
    ctx.beginPath();
    ctx.ellipse(480 - cam.x, 420 - cam.y, 165, 122, 0.2, 0, 6.283);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(450 - cam.x, 400 - cam.y, 90, 52, 0.2, 0.4, 2.2);
    ctx.stroke();
  }

  function drawTree(n, cam, t) {
    const x = n.x - cam.x + Math.sin(t * 0.8 + n.sway) * 2 * n.shake;
    const y = n.y - cam.y;
    ctx.fillStyle = PALETTE.treeTrunk;
    ctx.fillRect(x - 5, y - 18, 10, 26);
    const leaf = n.hp <= 1 ? PALETTE.treeLeafB : PALETTE.treeLeaf;
    ctx.fillStyle = leaf;
    ctx.beginPath();
    ctx.arc(x, y - 34, 30, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = PALETTE.treeLeafB;
    ctx.beginPath();
    ctx.arc(x - 16, y - 20, 18, 0, 6.283);
    ctx.arc(x + 16, y - 20, 18, 0, 6.283);
    ctx.fill();
    // Sunlit rim so the canopy reads as a round crown, not a flat disc.
    ctx.strokeStyle = 'rgba(180, 220, 140, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y - 34, 29, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    if (n.hp < n.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(x - 14, y - 66, 28, 5);
      ctx.fillStyle = '#ffd23e';
      ctx.fillRect(x - 14, y - 66, 28 * (n.hp / n.maxHp), 5);
    }
  }

  function drawRock(n, cam) {
    const x = n.x - cam.x;
    const y = n.y - cam.y;
    ctx.fillStyle = PALETTE.rockDark;
    ctx.beginPath();
    ctx.arc(x, y - 4, 24, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = PALETTE.rock;
    ctx.beginPath();
    ctx.arc(x - 4, y - 10, 19, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(x - 10, y - 16, 7, 0, 6.283);
    ctx.fill();
    if (n.hp < n.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(x - 14, y - 38, 28, 5);
      ctx.fillStyle = '#ffd23e';
      ctx.fillRect(x - 14, y - 38, 28 * (n.hp / n.maxHp), 5);
    }
  }

  function drawBush(n, cam, t) {
    const x = n.x - cam.x;
    const y = n.y - cam.y;
    ctx.fillStyle = '#2a4d22';
    ctx.beginPath();
    ctx.arc(x - 12, y - 8, 15, 0, 6.283);
    ctx.arc(x + 12, y - 8, 15, 0, 6.283);
    ctx.arc(x, y - 16, 17, 0, 6.283);
    ctx.fill();
    if (n.berries > 0) {
      ctx.fillStyle = PALETTE.berry;
      for (let i = 0; i < n.berries; i += 1) {
        const bx = x - 12 + i * 11 + Math.sin(t + i) * 1.5;
        const by = y - 18 + (i % 2) * 9;
        ctx.beginPath();
        ctx.arc(bx, by, 4.5, 0, 6.283);
        ctx.fill();
      }
    }
  }

  function drawFire(s, cam, t) {
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    ctx.fillStyle = '#4a3421';
    ctx.beginPath();
    ctx.arc(x, y + 4, 26, 0, 6.283);
    ctx.fill();
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 16, y + 8); ctx.lineTo(x + 16, y - 4);
    ctx.moveTo(x + 16, y + 8); ctx.lineTo(x - 16, y - 4);
    ctx.stroke();
    const fl = 1 + Math.sin(t * 11 + s.flicker * 9) * 0.14;
    ctx.fillStyle = PALETTE.fireEdge;
    ctx.beginPath();
    ctx.moveTo(x - 14 * fl, y);
    ctx.quadraticCurveTo(x - 8 * fl, y - 34 * fl, x, y - 42 * fl);
    ctx.quadraticCurveTo(x + 8 * fl, y - 34 * fl, x + 14 * fl, y);
    ctx.fill();
    ctx.fillStyle = PALETTE.fireMid;
    ctx.beginPath();
    ctx.moveTo(x - 9 * fl, y);
    ctx.quadraticCurveTo(x - 5 * fl, y - 22 * fl, x, y - 30 * fl);
    ctx.quadraticCurveTo(x + 5 * fl, y - 22 * fl, x + 9 * fl, y);
    ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.arc(x, y - 6, 6 * fl, 0, 6.283);
    ctx.fill();
  }

  function drawWall(s, cam) {
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    // Two stacked logs with rounded ends and lashing, big enough to read as a barricade.
    ctx.fillStyle = '#5d3d20';
    ctx.fillRect(x - 36, y - 30, 72, 34);
    ctx.fillStyle = PALETTE.wallLog;
    ctx.beginPath();
    ctx.roundRect(x - 36, y - 30, 72, 15, 7);
    ctx.fill();
    ctx.fillStyle = '#8f653c';
    ctx.beginPath();
    ctx.roundRect(x - 36, y - 14, 72, 15, 7);
    ctx.fill();
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath();
    ctx.arc(x - 34, y - 22, 7, 0, 6.283);
    ctx.arc(x - 34, y - 6, 7, 0, 6.283);
    ctx.fill();
    ctx.strokeStyle = '#3a2712';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - 10, y - 30); ctx.lineTo(x - 10, y + 2);
    ctx.moveTo(x + 12, y - 30); ctx.lineTo(x + 12, y + 2);
    ctx.stroke();
  }

  function drawWolf(w, cam, t) {
    const x = w.x - cam.x;
    const y = w.y - cam.y;
    const run = w.mode === 'chase' ? Math.sin(t * 14) * 3 : Math.sin(t * 5) * 1.5;
    const dir = w.vx >= 0 ? 1 : -1;
    const body = w.hurtFlash > 0 ? '#c9cdd4' : PALETTE.wolf;
    const dark = PALETTE.wolfDark;
    ctx.fillStyle = dark;
    // Legs, mid-stride.
    ctx.fillRect(x - 16, y + 6 + run * 0.4, 5, 12);
    ctx.fillRect(x - 4, y + 6 - run * 0.4, 5, 12);
    ctx.fillRect(x + 8, y + 6 + run * 0.4, 5, 12);
    ctx.fillRect(x + 16, y + 6 - run * 0.4, 5, 12);
    // Tail, raised when chasing.
    ctx.strokeStyle = dark;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x - dir * 24, y - 2);
    ctx.lineTo(x - dir * 38, y - 14 - (w.mode === 'chase' ? 8 : 0) + run * 0.5);
    ctx.stroke();
    // Body.
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(x, y, 26, 14, 0, 0, 6.283);
    ctx.fill();
    // Head with snout, ears and a pale chest.
    ctx.beginPath();
    ctx.arc(x + dir * 26, y - 8 + run * 0.3, 12, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(x + dir * 18, y - 16); ctx.lineTo(x + dir * 21, y - 28); ctx.lineTo(x + dir * 26, y - 17);
    ctx.moveTo(x + dir * 28, y - 18); ctx.lineTo(x + dir * 32, y - 28); ctx.lineTo(x + dir * 34, y - 16);
    ctx.fill();
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(x + dir * 36, y - 4 + run * 0.3, 8, 5, 0, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = '#1c1c22';
    ctx.beginPath();
    ctx.arc(x + dir * 42, y - 4 + run * 0.3, 2.6, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = w.mode === 'chase' ? '#ff5a3c' : '#ffd23e';
    ctx.beginPath();
    ctx.arc(x + dir * 29, y - 11 + run * 0.3, 2.6, 0, 6.283);
    ctx.fill();
    if (w.hp < w.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(x - 20, y - 40, 40, 5);
      ctx.fillStyle = '#ff5a3c';
      ctx.fillRect(x - 20, y - 40, 40 * (w.hp / w.maxHp), 5);
    }
  }

  function drawPlayer(state, cam, t) {
    const p = state.player;
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    const bob = p.moving ? Math.sin(p.steps) * 2.5 : Math.sin(t * 2) * 1;
    const flash = p.hurtFlash > 0 && Math.floor(t * 12) % 2 === 0;
    ctx.save();
    ctx.translate(x, y + bob * 0.4);
    ctx.scale(1.3, 1.3); // the survivor must read at a glance, even shrunk
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 16, 6, 0, 0, 6.283);
    ctx.fill();
    // Cloak body.
    ctx.fillStyle = flash ? '#e8e8e8' : PALETTE.playerCloak;
    ctx.beginPath();
    ctx.moveTo(-13, 12);
    ctx.quadraticCurveTo(-15, -6, 0, -10);
    ctx.quadraticCurveTo(15, -6, 13, 12);
    ctx.closePath();
    ctx.fill();
    // Hood + face.
    ctx.fillStyle = flash ? '#e8e8e8' : PALETTE.playerHood;
    ctx.beginPath();
    ctx.arc(0, -16, 10, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = PALETTE.playerSkin;
    const fx = Math.cos(p.face) * 3;
    const fy = Math.sin(p.face) * 2;
    ctx.beginPath();
    ctx.arc(fx, -16 + fy, 6.5, 0, 6.283);
    ctx.fill();
    // Axe or spear, swung in front.
    const swing = p.swingAnim > 0 ? Math.sin((0.28 - p.swingAnim) / 0.28 * Math.PI) * 0.9 : 0;
    const armA = p.face - 0.6 + swing;
    const hx = Math.cos(armA) * 20;
    const hy = Math.sin(armA) * 20 - 4;
    ctx.strokeStyle = p.hasSpear ? '#8a6a3a' : '#6b4a26';
    ctx.lineWidth = p.hasSpear ? 3 : 5;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    if (p.hasSpear) {
      ctx.fillStyle = '#cfd2d8';
      ctx.beginPath();
      ctx.moveTo(hx + Math.cos(armA) * 12, hy + Math.sin(armA) * 12);
      ctx.lineTo(hx + Math.cos(armA + 2.6) * 6, hy + Math.sin(armA + 2.6) * 6);
      ctx.lineTo(hx + Math.cos(armA - 2.6) * 6, hy + Math.sin(armA - 2.6) * 6);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = '#9aa0a8';
      ctx.beginPath();
      ctx.arc(hx, hy, 6, 0, 6.283);
      ctx.fill();
    }
    // Torch glow in hand when lit.
    if (p.torchLit) {
      ctx.fillStyle = PALETTE.fireCore;
      ctx.beginPath();
      ctx.arc(-Math.cos(p.face) * 14, -6 - Math.sin(p.face) * 10, 4 + Math.sin(t * 13) * 1.2, 0, 6.283);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawParticles(state, cam) {
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life * 1.6);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - cam.x - 2, pt.y - cam.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
    for (const f of state.floats) {
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.font = 'bold 15px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawLighting(state, cam, daylight) {
    // Dusk tint, then night darkness with radial holes around every light.
    const dark = 1 - daylight;
    if (dark <= 0.03) return;
    lightCtx.clearRect(0, 0, VIEW.width, VIEW.height);
    lightCtx.fillStyle = `rgba(8, 10, 34, ${dark * 0.62})`;
    lightCtx.fillRect(0, 0, VIEW.width, VIEW.height);
    lightCtx.globalCompositeOperation = 'destination-out';
    const holes = [];
    for (const s of state.structures) {
      if (s.kind === 'fire') holes.push({ x: s.x - cam.x, y: s.y - cam.y, r: 230 + Math.sin(performance.now() / 130) * 12 });
    }
    const p = state.player;
    if (p.torchLit) holes.push({ x: p.x - cam.x, y: p.y - cam.y, r: 170 });
    holes.push({ x: p.x - cam.x, y: p.y - cam.y, r: 95 });
    for (const h of holes) {
      const g = lightCtx.createRadialGradient(h.x, h.y, 10, h.x, h.y, h.r);
      g.addColorStop(0, 'rgba(0,0,0,0.95)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.55)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = g;
      lightCtx.beginPath();
      lightCtx.arc(h.x, h.y, h.r, 0, 6.283);
      lightCtx.fill();
    }
    lightCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(lightCanvas, 0, 0);
    // Warm fire glow drawn additively over the dark.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const s of state.structures) {
      if (s.kind !== 'fire') continue;
      const x = s.x - cam.x, y = s.y - cam.y;
      const g = ctx.createRadialGradient(x, y, 6, x, y, 150);
      g.addColorStop(0, `rgba(255, 150, 40, ${0.22 * dark + 0.06})`);
      g.addColorStop(1, 'rgba(255, 150, 40, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, 150, 0, 6.283);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawRain(state) {
    if (!state.raining) return;
    ctx.strokeStyle = 'rgba(180, 200, 230, 0.35)';
    ctx.lineWidth = 1.5;
    const t = performance.now() / 16;
    ctx.beginPath();
    for (let i = 0; i < 70; i += 1) {
      const x = ((i * 173 + t * 9) % 1400) - 60;
      const y = ((i * 97 + t * 22) % 800) - 40;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 5, y + 16);
    }
    ctx.stroke();
  }

  function drawWorld(state, t, daylight) {
    const cam = camera(state);
    drawGround(state, cam);
    const drawables = [];
    for (const n of state.nodes) drawables.push({ y: n.y, fn: () => {
      if (n.kind === 'tree') drawTree(n, cam, t);
      else if (n.kind === 'rock') drawRock(n, cam);
      else drawBush(n, cam, t);
    } });
    for (const s of state.structures) drawables.push({ y: s.y, fn: () => {
      if (s.kind === 'fire') drawFire(s, cam, t);
      else drawWall(s, cam);
    } });
    for (const w of state.wolves) drawables.push({ y: w.y, fn: () => drawWolf(w, cam, t) });
    drawables.push({ y: state.player.y, fn: () => drawPlayer(state, cam, t) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.fn();
    drawParticles(state, cam);
    drawLighting(state, cam, daylight);
    drawRain(state);
    // Hurt vignette.
    if (state.player.hurtFlash > 0) {
      ctx.fillStyle = `rgba(200, 30, 20, ${state.player.hurtFlash * 0.25})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(10, 14, 10, 0.66)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(242, 234, 216, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }

  function drawScreen(state, screen, best, t) {
    ctx.fillStyle = '#0b0f0b';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    if (screen === SCREEN_TITLE) {
      drawWorld(state, t, 0.95);
      ctx.fillStyle = 'rgba(6, 10, 6, 0.55)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.title;
      ctx.font = 'bold 84px ' + FONT;
      ctx.fillText('EMBERWILD', VIEW.width / 2, 210);
      ctx.fillStyle = PALETTE.hudText;
      ctx.font = '28px ' + FONT;
      ctx.fillText('Survive the Long Night — five days in the wild', VIEW.width / 2, 262);
      ctx.font = '19px ' + FONT;
      ctx.fillStyle = PALETTE.hudMuted;
      ctx.fillText('Chop wood · Mine stone · Pick berries · Build a campfire · Cook · Fight the wolves', VIEW.width / 2, 306);
      panel(VIEW.width / 2 - 330, 350, 660, 150);
      ctx.fillStyle = PALETTE.hudText;
      ctx.font = '18px ' + FONT;
      ctx.fillText('WASD / arrows — move      Space / click — chop · mine · harvest · strike', VIEW.width / 2, 386);
      ctx.fillText('E — cook at the fire      Q — eat      B — bandage      C — crafting', VIEW.width / 2, 416);
      ctx.fillText('T — torch      M — mute      P — pause', VIEW.width / 2, 446);
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 24px ' + FONT;
      ctx.fillText('Press ENTER or click to play', VIEW.width / 2, 556);
      if (best > 0) {
        ctx.fillStyle = PALETTE.hudMuted;
        ctx.font = '17px ' + FONT;
        ctx.fillText(`Best score: ${best}`, VIEW.width / 2, 592);
      }
      return;
    }
    if (screen === SCREEN_PAUSED) {
      drawWorld(state, t, 0.8);
      ctx.fillStyle = 'rgba(6, 10, 6, 0.6)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.hudText;
      ctx.font = 'bold 56px ' + FONT;
      ctx.fillText('PAUSED', VIEW.width / 2, 340);
      ctx.font = '20px ' + FONT;
      ctx.fillText('Press P or Enter to keep surviving', VIEW.width / 2, 386);
      return;
    }
    // Game over / win share the world behind a dark veil and a score card.
    drawWorld(state, t, screen === SCREEN_WIN ? 0.95 : 0.25);
    ctx.fillStyle = 'rgba(6, 8, 6, 0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const won = screen === SCREEN_WIN;
    ctx.textAlign = 'center';
    ctx.fillStyle = won ? '#9fe08a' : '#ff6b5e';
    ctx.font = 'bold 64px ' + FONT;
    ctx.fillText(won ? 'YOU SURVIVED!' : 'THE WILD CLAIMS YOU', VIEW.width / 2, 200);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '22px ' + FONT;
    ctx.fillText(
      won ? `Five dawns. The Long Night is behind you.` : `You fell on day ${state.day}. The fire burns on without you.`,
      VIEW.width / 2, 248,
    );
    const s = state.score;
    panel(VIEW.width / 2 - 260, 290, 520, 190);
    ctx.font = '19px ' + FONT;
    ctx.fillText(`Days survived: ${state.day - (won ? 1 : 0)}      Wolves defeated: ${s.wolvesSlain}`, VIEW.width / 2, 330);
    ctx.fillText(`Wood chopped: ${s.chopped}      Gathered: ${s.gathered}      Built: ${s.built}`, VIEW.width / 2, 362);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 30px ' + FONT;
    ctx.fillText(`Score: ${Math.round(scoreOf(state))}   ·   Best: ${best}`, VIEW.width / 2, 420);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '20px ' + FONT;
    ctx.fillText('Press R to play again', VIEW.width / 2, 540);
  }

  function scoreOf(state) {
    const s = state.score;
    return (state.day - 1) * 100 + s.wolvesSlain * 25 + s.chopped * 2 + s.gathered * 2 + s.built * 15;
  }

  return { drawWorld, drawScreen, fitCanvas, camera, scoreOf };
}
