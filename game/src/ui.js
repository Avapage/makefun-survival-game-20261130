// The HUD: health, hunger and warmth bars, the day dial, the objective line,
// the inventory hotbar, the crafting menu, toasts and hints. It draws over
// the world the renderer painted; it never changes state.
import {
  CYCLE, DAY_LENGTH, FONT, INV_LABEL, INV_ORDER, PALETTE, PLAYER, RECIPES, VIEW,
} from './config.js';
import { canCraft, craftBlockReason } from './craft.js';
import { interactHint, packCount } from './player.js';

/** Small vector icons for the hotbar, drawn in canvas: emoji fonts are not
 * guaranteed in the screenshot environment, so every item gets its own mark. */
function drawItemIcon(ctx, key, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  if (key === 'wood') {
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(-11, -4, 22, 9);
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath();
    ctx.arc(11, 0, 4.5, 0, 6.283);
    ctx.fill();
    ctx.strokeStyle = '#5d3d20';
    ctx.lineWidth = 1;
    ctx.strokeRect(-11, -4, 22, 9);
  } else if (key === 'stone') {
    ctx.fillStyle = '#8a8d94';
    ctx.beginPath();
    ctx.arc(0, 1, 10, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath();
    ctx.arc(-3, -3, 3.5, 0, 6.283);
    ctx.fill();
  } else if (key === 'berries') {
    ctx.fillStyle = '#c94f6d';
    ctx.beginPath();
    ctx.arc(-6, 3, 5, 0, 6.283);
    ctx.arc(5, 4, 5, 0, 6.283);
    ctx.arc(0, -5, 5, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = '#ff8fb0';
    ctx.beginPath();
    ctx.arc(-7, 1, 1.6, 0, 6.283);
    ctx.arc(4, 2, 1.6, 0, 6.283);
    ctx.fill();
  } else if (key === 'meat') {
    ctx.fillStyle = '#b03a2e';
    ctx.beginPath();
    ctx.ellipse(0, 1, 11, 7, -0.3, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = '#e8e8e8';
    ctx.beginPath();
    ctx.arc(9, -5, 3, 0, 6.283);
    ctx.fill();
    ctx.strokeStyle = '#e8e8e8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(9, -5); ctx.lineTo(12, -8);
    ctx.stroke();
  } else if (key === 'hide') {
    ctx.fillStyle = '#d9c08a';
    ctx.beginPath();
    ctx.moveTo(-10, -8); ctx.lineTo(10, -8); ctx.lineTo(7, 8); ctx.lineTo(-7, 8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#a8874f';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-6, -2); ctx.lineTo(6, -2);
    ctx.moveTo(-5, 3); ctx.lineTo(5, 3);
    ctx.stroke();
  } else if (key === 'meal') {
    ctx.fillStyle = '#8a5a2e';
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e8a13c';
    ctx.fillRect(-10, -1, 20, 4);
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-4, -4); ctx.quadraticCurveTo(-6, -9, -4, -12);
    ctx.moveTo(3, -4); ctx.quadraticCurveTo(1, -9, 3, -12);
    ctx.stroke();
  } else if (key === 'bandage') {
    ctx.fillStyle = '#f2ead8';
    ctx.beginPath();
    ctx.roundRect(-11, -5, 22, 10, 4);
    ctx.fill();
    ctx.fillStyle = '#d94f3d';
    ctx.fillRect(-1.5, -3.5, 3, 7);
    ctx.fillRect(-4, -1.5, 8, 3);
  } else if (key === 'torch') {
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(-2, 0, 4, 11);
    ctx.fillStyle = '#ff8c2e';
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.quadraticCurveTo(7, -4, 4, 1);
    ctx.quadraticCurveTo(0, 4, -4, 1);
    ctx.quadraticCurveTo(-7, -4, 0, -12);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(0, -2, 3, 0, 6.283);
    ctx.fill();
  } else if (key === 'spear') {
    ctx.strokeStyle = '#8a6a3a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-9, 10); ctx.lineTo(6, -7);
    ctx.stroke();
    ctx.fillStyle = '#cfd2d8';
    ctx.beginPath();
    ctx.moveTo(12, -12); ctx.lineTo(4, -4); ctx.lineTo(11, -3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** "Day 3 — Night" style phase name for the dial. */
export function phaseName(state) {
  const night = state.time >= DAY_LENGTH;
  const u = night ? (state.time - DAY_LENGTH) / (CYCLE - DAY_LENGTH) : state.time / DAY_LENGTH;
  if (!night) return u < 0.25 ? 'Morning' : u < 0.7 ? 'Afternoon' : 'Dusk';
  return u < 0.5 ? 'Night' : 'Deep night';
}

function bar(ctx, x, y, w, h, frac, color, label, value) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y + 1, (w - 2) * Math.max(0, Math.min(1, frac)), h - 2);
  ctx.strokeStyle = 'rgba(242,234,216,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText(`${label} ${value}`, x + 7, y + h - 5);
}

export function drawHud(ctx, state, t) {
  const p = state.player;
  // Top-left: the three survival bars.
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.fillRect(14, 12, 300, 96);
  bar(ctx, 24, 22, 280, 20, p.hp / PLAYER.maxHp, PALETTE.barHp, '❤ HP', Math.ceil(p.hp));
  bar(ctx, 24, 48, 280, 20, p.hunger / PLAYER.maxHunger, PALETTE.barHunger, '🍖 Hunger', Math.ceil(p.hunger));
  bar(ctx, 24, 74, 280, 20, p.warmth / PLAYER.maxWarmth, PALETTE.barWarmth, '🌡 Warmth', Math.ceil(p.warmth));
  // Top-centre: day dial + objective.
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.fillRect(VIEW.width / 2 - 250, 12, 500, 66);
  const cx = VIEW.width / 2 - 214;
  const cy = 45;
  ctx.fillStyle = '#1c2438';
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, 6.283);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,234,216,0.5)';
  ctx.stroke();
  const ang = (state.time / CYCLE) * 6.283 - Math.PI / 2;
  const sunX = cx + Math.cos(ang) * 24;
  const sunY = cy + Math.sin(ang) * 24;
  ctx.fillStyle = state.time < DAY_LENGTH ? '#ffd23e' : '#cdd7ff';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 8, 0, 6.283);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 19px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText(`Day ${state.day} — ${phaseName(state)}`, cx + 38, 40);
  ctx.font = '15px ' + FONT;
  ctx.fillStyle = state.time >= DAY_LENGTH ? '#ffb08a' : PALETTE.hudMuted;
  ctx.fillText(state.raining ? '🌧 Raining — find warmth' : (state.time >= DAY_LENGTH ? '🌙 Night — stay by the fire' : '☀️ Daylight — gather while you can'), cx + 38, 62);
  // Top-right: score + pack.
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.fillRect(VIEW.width - 224, 12, 210, 66);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 18px ' + FONT;
  ctx.textAlign = 'right';
  const s = state.score;
  const score = (state.day - 1) * 100 + s.wolvesSlain * 25 + s.chopped * 2 + s.gathered * 2 + s.built * 15;
  ctx.fillText(`Score ${score}`, VIEW.width - 28, 38);
  ctx.font = '14px ' + FONT;
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.fillText(`🐺 ${s.wolvesSlain}   🔥 ${s.built} built   🎒 ${packCount(state)} items`, VIEW.width - 28, 62);
  // Objective line under the top bar.
  ctx.textAlign = 'center';
  ctx.font = '16px ' + FONT;
  const obj = state.__objective ?? '';
  const ow = ctx.measureText(obj).width + 28;
  ctx.fillStyle = 'rgba(10,14,10,0.6)';
  ctx.fillRect(VIEW.width / 2 - ow / 2, 86, ow, 28);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(`➤ ${obj}`, VIEW.width / 2, 105);
  // Bottom: inventory hotbar.
  const slot = 62;
  const bw = INV_ORDER.length * slot + 12;
  const bx = (VIEW.width - bw) / 2;
  const by = VIEW.height - 84;
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.fillRect(bx, by, bw, 72);
  INV_ORDER.forEach((key, i) => {
    const x = bx + 6 + i * slot;
    const selected = p.selected === key;
    ctx.fillStyle = selected ? 'rgba(255, 210, 62, 0.28)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(x, by + 6, 56, 60);
    ctx.strokeStyle = selected ? '#ffd23e' : 'rgba(242,234,216,0.25)';
    ctx.lineWidth = selected ? 2 : 1;
    ctx.strokeRect(x + 0.5, by + 6.5, 55, 59);
    drawItemIcon(ctx, key, x + 28, by + 24);
    ctx.font = 'bold 15px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillStyle = p.inv[key] > 0 ? PALETTE.hudText : PALETTE.hudMuted;
    ctx.fillText(String(p.inv[key]), x + 28, by + 52);
    ctx.font = '10px ' + FONT;
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.fillText(INV_LABEL[key], x + 28, by + 63);
    if (key === 'spear' && !p.hasSpear) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(x, by + 6, 56, 60);
    }
  });
  // Crafting menu.
  if (state.menuOpen) drawCraftMenu(ctx, state);
  // Toasts, bottom-left above the hotbar.
  ctx.textAlign = 'left';
  state.toasts.forEach((toast, i) => {
    ctx.globalAlpha = Math.min(1, toast.life);
    ctx.font = '15px ' + FONT;
    const w = ctx.measureText(toast.text).width + 20;
    ctx.fillStyle = 'rgba(10,14,10,0.7)';
    ctx.fillRect(14, VIEW.height - 150 - i * 30, w, 24);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(toast.text, 24, VIEW.height - 133 - i * 30);
    ctx.globalAlpha = 1;
  });
  // Context hint + centre message.
  const hint = interactHint(state);
  if (hint && !state.menuOpen) {
    ctx.textAlign = 'center';
    ctx.font = '15px ' + FONT;
    ctx.fillStyle = 'rgba(10,14,10,0.65)';
    const w = ctx.measureText(hint).width + 24;
    ctx.fillRect(VIEW.width / 2 - w / 2, VIEW.height - 118, w, 26);
    ctx.fillStyle = PALETTE.hudText;
    ctx.fillText(hint, VIEW.width / 2, VIEW.height - 100);
  }
  if (state.message) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 20px ' + FONT;
    ctx.fillStyle = '#ffd23e';
    ctx.fillText(state.message, VIEW.width / 2, 150);
  }
  // Low-stat warnings, flashing.
  if ((p.hp < 30 || p.hunger <= 0 || p.warmth <= 0) && Math.floor(t * 2) % 2 === 0) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 18px ' + FONT;
    ctx.fillStyle = '#ff6b5e';
    const warn = p.hunger <= 0 ? '⚠ STARVING — eat something!' : p.warmth <= 0 ? '⚠ FREEZING — get to a fire!' : '⚠ LOW HEALTH — bandage or eat!';
    ctx.fillText(warn, VIEW.width / 2, 132);
  }
}

function drawCraftMenu(ctx, state) {
  const w = 460;
  const h = 44 + RECIPES.length * 46;
  const x = VIEW.width - w - 14;
  const y = 120;
  ctx.fillStyle = 'rgba(10, 14, 10, 0.85)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 17px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('🔨 CRAFTING  —  press 1-6, C to close', x + 14, y + 26);
  RECIPES.forEach((r, i) => {
    const ry = y + 44 + i * 46;
    const ok = canCraft(state, r);
    const cost = Object.entries(r.cost).map(([k, v]) => `${v} ${INV_LABEL[k]}`).join(' + ');
    ctx.fillStyle = ok ? PALETTE.hudText : PALETTE.hudMuted;
    ctx.font = 'bold 15px ' + FONT;
    ctx.fillText(`[${r.key}] ${r.name}`, x + 14, ry + 14);
    ctx.font = '13px ' + FONT;
    ctx.fillStyle = ok ? '#9fe08a' : '#ff9d8a';
    ctx.fillText(ok ? cost : `${cost}  —  ${craftBlockReason(state, r)}`, x + 14, ry + 33);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '13px ' + FONT;
    ctx.fillText(r.blurb, x + w - 14, ry + 14);
    ctx.textAlign = 'left';
  });
}
