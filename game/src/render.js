// Everything drawn on the canvas: the arena, the two fighters (drawn
// procedurally — no image assets), the HUD, banners and menu screens.
// Fighters are drawn facing right; P2 is flipped with a scale transform.

import { GROUND_Y, VIEW_H, VIEW_W } from './config.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.help = false;
  }

  draw(game, t) {
    const ctx = this.ctx;
    ctx.save();
    // Screen shake.
    if (game.shake > 0) {
      ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
    }
    this.drawStage(ctx, t);
    for (const p of game.projectiles) p.draw(ctx);
    if (game.p1) this.drawFighter(ctx, game.p1, t);
    if (game.p2) this.drawFighter(ctx, game.p2, t);
    game.particles.draw(ctx);
    ctx.restore();
    if (game.p1) this.drawHUD(ctx, game);
    this.drawBanners(ctx, game);
    if (game.phase === 'title') this.drawTitle(ctx, game, t);
    if (game.phase === 'matchEnd') this.drawMatchEnd(ctx, game, t);
    if (this.help) this.drawHelp(ctx);
  }

  // --- arena ---
  drawStage(ctx, t) {
    // Dusk sky.
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, '#1b0f3b');
    sky.addColorStop(0.45, '#7a2d5e');
    sky.addColorStop(0.75, '#e2603f');
    sky.addColorStop(1, '#ffb347');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_W, GROUND_Y + 4);
    // Low sun.
    ctx.save();
    ctx.shadowColor = '#ff9a3d';
    ctx.shadowBlur = 60;
    ctx.fillStyle = '#ffd9a0';
    ctx.beginPath();
    ctx.arc(640, 470, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Mountains.
    ctx.fillStyle = '#3a1c4d';
    ctx.beginPath();
    ctx.moveTo(0, 520);
    ctx.lineTo(180, 380); ctx.lineTo(340, 500); ctx.lineTo(520, 360);
    ctx.lineTo(700, 510); ctx.lineTo(880, 390); ctx.lineTo(1060, 505);
    ctx.lineTo(1220, 400); ctx.lineTo(1280, 470); ctx.lineTo(1280, 560);
    ctx.lineTo(0, 560);
    ctx.closePath();
    ctx.fill();
    // Arena pillars.
    for (const px of [90, 1190]) {
      ctx.fillStyle = '#2c1440';
      ctx.fillRect(px - 26, 300, 52, 320);
      ctx.fillStyle = '#4a2566';
      ctx.fillRect(px - 34, 288, 68, 22);
      ctx.fillRect(px - 34, 600, 68, 20);
    }
    // Torches with living flames.
    for (const px of [150, 1130]) {
      const flame = Math.sin(t * 9 + px) * 4;
      ctx.fillStyle = '#3a2410';
      ctx.fillRect(px - 5, 520, 10, 100);
      ctx.save();
      ctx.shadowColor = '#ff7a1f';
      ctx.shadowBlur = 26;
      ctx.fillStyle = '#ff9a1f';
      ctx.beginPath();
      ctx.moveTo(px, 478 + flame);
      ctx.quadraticCurveTo(px + 16, 500, px + 4, 522);
      ctx.quadraticCurveTo(px - 2, 510, px - 8, 522);
      ctx.quadraticCurveTo(px - 16, 500, px, 478 + flame);
      ctx.fill();
      ctx.restore();
    }
    // Stone floor.
    const floor = ctx.createLinearGradient(0, GROUND_Y, 0, VIEW_H);
    floor.addColorStop(0, '#5c3a5e');
    floor.addColorStop(1, '#241028');
    ctx.fillStyle = floor;
    ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      const y = GROUND_Y + 12 + i * 13;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(VIEW_W, y);
      ctx.stroke();
    }
    // Centre emblem on the floor.
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(640, GROUND_Y + 52, 46, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(640, GROUND_Y + 12);
    ctx.lineTo(640, GROUND_Y + 92);
    ctx.moveTo(600, GROUND_Y + 52);
    ctx.lineTo(680, GROUND_Y + 52);
    ctx.stroke();
    ctx.restore();
  }

  // --- fighters ---
  drawFighter(ctx, f, t) {
    const def = f.def;
    const bob = Math.sin(f.animTime * 4) * 2;
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(f.facing, 1);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 52, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    if (f.state === 'ko') {
      this.drawKo(ctx, f, def);
      ctx.restore();
      return;
    }

    const crouch = (f.state === 'crouch' || f.state === 'block') ? 1 : 0;
    const lean = f.state === 'dash' ? 0.28 : f.state === 'walk' ? 0.08 : 0.04;
    const hipY = -96 + crouch * 26 - (f.state === 'jump' ? 0 : 0);
    const airLift = f.onGround ? 0 : -26;
    const hip = { x: -lean * 60, y: hipY + airLift + bob * 0.3 };
    const shoulder = { x: hip.x + 6 + lean * 70, y: hip.y - 58 + crouch * 12 };
    const head = { x: shoulder.x + 4, y: shoulder.y - 26 };

    // Legs.
    const step = f.state === 'walk' ? Math.sin(f.animTime * 11) * 18 : 0;
    const spread = f.state === 'kick' ? 0 : 16;
    if (f.state === 'kick') {
      // Rear leg planted, front leg extended.
      limb(ctx, hip.x - 6, hip.y, -26, 0, 13, def.dark);
      limb(ctx, hip.x + 6, hip.y, 108, -72, 14, def.primary);
      ctx.save();
      ctx.shadowColor = def.glow;
      ctx.shadowBlur = 14;
      ctx.fillStyle = def.secondary;
      ctx.beginPath();
      ctx.arc(112, -74, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (f.state === 'jump') {
      limb(ctx, hip.x - 6, hip.y, -22, -18, 13, def.dark);
      limb(ctx, hip.x + 6, hip.y, 26, -22, 13, def.primary);
    } else {
      limb(ctx, hip.x - 6, hip.y, -14 - step, 0, 13, def.dark);
      limb(ctx, hip.x + 6, hip.y, 18 + step, 0, 13, def.primary);
    }

    // Torso.
    ctx.save();
    ctx.translate(hip.x, hip.y);
    ctx.rotate(lean * 0.4);
    ctx.fillStyle = def.primary;
    rr(ctx, -24, -62, 52, 64, 14);
    ctx.fill();
    ctx.fillStyle = def.secondary;
    rr(ctx, -24, -62, 52, 18, 14);
    ctx.fill();
    // Belt.
    ctx.fillStyle = def.dark;
    ctx.fillRect(-24, -8, 52, 10);
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(2, -8, 12, 10);
    ctx.restore();

    // Back arm.
    const backHand = this.handPos(f, 'back', shoulder, hip);
    limb(ctx, shoulder.x - 4, shoulder.y + 4, backHand.x, backHand.y, 11, def.dark);

    // Head + crest.
    ctx.save();
    ctx.translate(head.x, head.y);
    ctx.fillStyle = def.skin;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();
    // Eyes: determined glare forward.
    ctx.fillStyle = '#14100c';
    ctx.beginPath();
    ctx.arc(7, -2, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(8, -3, 1.2, 0, Math.PI * 2);
    ctx.fill();
    if (def.accent === 'flame') {
      // Flame crest.
      ctx.fillStyle = def.primary;
      ctx.beginPath();
      ctx.moveTo(-14, -8);
      ctx.quadraticCurveTo(-20, -30, -6, -26);
      ctx.quadraticCurveTo(-4, -40 - Math.sin(t * 7) * 3, 4, -28);
      ctx.quadraticCurveTo(14, -34, 12, -12);
      ctx.quadraticCurveTo(6, -20, 0, -12);
      ctx.closePath();
      ctx.fill();
    } else {
      // Ice crown.
      ctx.fillStyle = '#b8f1ff';
      ctx.beginPath();
      ctx.moveTo(-14, -10);
      ctx.lineTo(-10, -30); ctx.lineTo(-4, -14);
      ctx.lineTo(0, -34); ctx.lineTo(5, -14);
      ctx.lineTo(12, -28); ctx.lineTo(14, -8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Front arm + fist (glows while attacking).
    const frontHand = this.handPos(f, 'front', shoulder, hip);
    const attacking = ['jab', 'kick', 'fireball', 'uppercut', 'dash'].includes(f.state);
    limb(ctx, shoulder.x + 6, shoulder.y + 6, frontHand.x, frontHand.y, 12, def.primary);
    ctx.save();
    if (attacking && f.isActive()) {
      ctx.shadowColor = def.glow;
      ctx.shadowBlur = 20;
    }
    ctx.fillStyle = def.secondary;
    ctx.beginPath();
    ctx.arc(frontHand.x, frontHand.y, attacking ? 13 : 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Block guard shimmer.
    if (f.state === 'block' || f.state === 'blockstun') {
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = '#9fd8ff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(38, -80, 42, -Math.PI / 2.4, Math.PI / 2.4);
      ctx.stroke();
      ctx.restore();
    }
    // Hit flash.
    if (f.state === 'hit') {
      ctx.save();
      ctx.globalAlpha = 0.35 + Math.sin(f.stateTime * 40) * 0.15;
      ctx.fillStyle = '#ffffff';
      rr(ctx, -26, -168, 56, 170, 16);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  handPos(f, which, shoulder, hip) {
    const s = f.state;
    const reach = {
      jab: 78, kick: 60, fireball: 66, uppercut: 30, dash: 70,
    }[s] || 0;
    const active = f.isActive && f.isActive();
    const ext = s === 'jab' || s === 'fireball' || s === 'dash'
      ? (active ? reach : reach * 0.5)
      : 0;
    if (which === 'back') {
      if (s === 'block' || s === 'blockstun') return { x: shoulder.x + 26, y: shoulder.y + 2 };
      if (s === 'fireball') return { x: shoulder.x + 40, y: shoulder.y - 6 };
      return { x: shoulder.x - 6, y: shoulder.y + 26 };
    }
    // Front hand.
    if (s === 'uppercut') {
      const up = active ? 62 : 30;
      return { x: shoulder.x + 16, y: shoulder.y - up };
    }
    if (s === 'crouch' || s === 'block' || s === 'blockstun') {
      return { x: shoulder.x + 30, y: shoulder.y + 6 };
    }
    if (s === 'win') {
      return { x: shoulder.x + 14, y: shoulder.y - 66 };
    }
    if (s === 'hit') {
      return { x: shoulder.x - 14, y: shoulder.y - 8 };
    }
    return { x: shoulder.x + 30 + ext, y: shoulder.y + 10 - (s === 'jab' ? 14 : 0) };
  }

  drawKo(ctx, f, def) {
    // Lying flat, stars circling.
    ctx.save();
    ctx.translate(0, -14);
    ctx.rotate(f.facing > 0 ? 0.12 : -0.12);
    ctx.fillStyle = def.primary;
    rr(ctx, -58, -18, 116, 34, 14);
    ctx.fill();
    ctx.fillStyle = def.skin;
    ctx.beginPath();
    ctx.arc(66, -6, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14100c';
    ctx.beginPath();
    ctx.arc(70, -10, 2.5, 0, Math.PI * 2);
    ctx.arc(76, -8, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Dizzy stars.
    ctx.fillStyle = '#ffd23f';
    for (let i = 0; i < 3; i++) {
      const a = f.animTime * 2 + (i * Math.PI * 2) / 3;
      const sx = 60 + Math.cos(a) * 26;
      const sy = -52 + Math.sin(a) * 8;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(a);
      ctx.fillRect(-5, -1.5, 10, 3);
      ctx.fillRect(-1.5, -5, 3, 10);
      ctx.restore();
    }
  }

  // --- HUD ---
  drawHUD(ctx, game) {
    const { p1, p2 } = game;
    ctx.save();
    this.healthBar(ctx, 40, 24, 520, 28, p1, false);
    this.healthBar(ctx, VIEW_W - 40 - 520, 24, 520, 28, p2, true);
    // Names.
    ctx.font = 'bold 22px "Arial Black", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = p1.def.secondary;
    ctx.fillText(p1.name, 44, 96);
    ctx.textAlign = 'right';
    ctx.fillStyle = p2.def.secondary;
    ctx.fillText(p2.name, VIEW_W - 44, 96);
    // Round pips.
    for (let i = 0; i < 2; i++) {
      ctx.fillStyle = i < p1.roundsWon ? '#ffd23f' : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(52 + i * 26, 114, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i < p2.roundsWon ? '#ffd23f' : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(VIEW_W - 52 - i * 26, 114, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    // Timer.
    ctx.fillStyle = 'rgba(20,8,32,0.85)';
    ctx.beginPath();
    ctx.arc(640, 50, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px "Arial Black", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.max(0, Math.ceil(game.timer))), 640, 60);
    // Meter bars (the label sits beside each bar, clear of the names).
    this.meterBar(ctx, 40, 58, 300, 10, p1);
    this.meterBar(ctx, VIEW_W - 40 - 300, 58, 300, 10, p2);
    ctx.font = 'bold 11px Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.textAlign = 'left';
    ctx.fillText('METER', 348, 67);
    ctx.textAlign = 'right';
    ctx.fillText('METER', VIEW_W - 348, 67);
    // Controls hint.
    if (game.phase === 'fight' || game.phase === 'intro') {
      ctx.font = '13px Arial, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.textAlign = 'center';
      ctx.fillText('P1  WASD move · F jab · G kick · ↓+F fireball · ↑+F uppercut · →+G dash — hold A to block', 640, VIEW_H - 20);
      ctx.fillText('P2  Arrows move · K jab · L kick · ↓+K shard · ↑+K uppercut · →+L dash — hold ← to block', 640, VIEW_H - 38);
    }
    ctx.restore();
  }

  healthBar(ctx, x, y, w, h, f, flip) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, x - 3, y - 3, w + 6, h + 6, 6);
    ctx.fill();
    const ratio = Math.max(0, f.health / 100);
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    if (ratio > 0.5) { grad.addColorStop(0, '#37e08b'); grad.addColorStop(1, '#a8ffce'); }
    else if (ratio > 0.25) { grad.addColorStop(0, '#ffb347'); grad.addColorStop(1, '#ffd23f'); }
    else { grad.addColorStop(0, '#ff3b30'); grad.addColorStop(1, '#ff7a59'); }
    const bw = w * ratio;
    ctx.fillStyle = grad;
    if (flip) rr(ctx, x + w - bw, y, bw, h, 5);
    else rr(ctx, x, y, bw, h, 5);
    ctx.fill();
    // Segment ticks.
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 10; i++) {
      const sx = x + (w / 10) * i;
      ctx.beginPath();
      ctx.moveTo(sx, y);
      ctx.lineTo(sx, y + h);
      ctx.stroke();
    }
    ctx.restore();
  }

  meterBar(ctx, x, y, w, h, f) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, x - 2, y - 2, w + 4, h + 4, 4);
    ctx.fill();
    const ratio = f.meter / 100;
    ctx.fillStyle = f.def.primary;
    if (ratio > 0) rr(ctx, x, y, Math.max(6, w * ratio), h, 3);
    ctx.fill();
    // Special-ready glow.
    if (f.meter >= 30) {
      ctx.globalAlpha = 0.5 + Math.sin(f.animTime * 6) * 0.3;
      ctx.strokeStyle = f.def.glow;
      ctx.lineWidth = 2;
      rr(ctx, x - 2, y - 2, w + 4, h + 4, 4);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  // --- banners & screens ---
  bannerText(ctx, text, y, size, color, scale) {
    ctx.save();
    ctx.translate(640, y);
    ctx.scale(scale, scale);
    ctx.font = `bold ${size}px "Arial Black", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#1a0a2e';
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = color;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  drawBanners(ctx, game) {
    const pop = Math.min(1, game.phaseTime * 5);
    const scale = 1 + (1 - pop) * 0.6;
    if (game.phase === 'intro') {
      this.bannerText(ctx, game.banner, 300, 84, '#ffd23f', scale);
      if (game.bannerSub) {
        ctx.font = 'bold 22px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(game.bannerSub, 640, 350);
      }
    } else if (game.phase === 'fight' && game.phaseTime < 0.9) {
      this.bannerText(ctx, 'FIGHT!', 300, 96, '#ff5a1f', scale);
    } else if (game.phase === 'roundEnd') {
      this.bannerText(ctx, game.banner, 300, 96, '#ff3b30', scale);
      ctx.font = 'bold 24px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(game.bannerSub, 640, 352);
    }
  }

  drawTitle(ctx, game, t) {
    ctx.save();
    ctx.fillStyle = 'rgba(16,6,32,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    // Logo.
    const pulse = 1 + Math.sin(t * 2.4) * 0.02;
    ctx.save();
    ctx.translate(640, 190);
    ctx.scale(pulse, pulse);
    ctx.font = 'bold 96px "Arial Black", Arial, sans-serif';
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#1a0a2e';
    ctx.strokeText('EMBER CLASH', 0, 0);
    const grad = ctx.createLinearGradient(-260, 0, 260, 0);
    grad.addColorStop(0, '#ff5a1f');
    grad.addColorStop(0.5, '#ffd23f');
    grad.addColorStop(1, '#2fd4ff');
    ctx.fillStyle = grad;
    ctx.fillText('EMBER CLASH', 0, 0);
    ctx.restore();
    ctx.font = 'bold 24px Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('A TWO-PLAYER FIGHTING GAME — FIRE MEETS FROST', 640, 236);
    // Versus card.
    ctx.font = 'bold 30px "Arial Black", Arial, sans-serif';
    ctx.fillStyle = '#ff8c42';
    ctx.fillText('EMBER', 470, 320);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('VS', 640, 320);
    ctx.fillStyle = '#7fe7ff';
    ctx.fillText('FROST', 810, 320);
    ctx.font = '16px Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText('The Living Furnace', 470, 346);
    ctx.fillText('The Winter Oath', 810, 346);
    // Controls.
    ctx.font = 'bold 18px Arial, sans-serif';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText('P1 — WASD move · F jab · G kick · ↓+F fireball · ↑+F uppercut · →+G dash · hold A block', 640, 420);
    ctx.fillText('P2 — ARROWS move · K jab · L kick · ↓+K shard · ↑+K uppercut · →+L dash · hold ← block', 640, 448);
    ctx.font = '15px Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText('Best of 3 rounds · 60 seconds · First to 2 round wins · M mute · H help', 640, 486);
    // Start prompt.
    if (Math.floor(t * 2) % 2 === 0) {
      ctx.font = 'bold 30px "Arial Black", Arial, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('PRESS ENTER OR CLICK TO FIGHT', 640, 560);
    }
    ctx.restore();
  }

  drawMatchEnd(ctx, game, t) {
    ctx.save();
    ctx.fillStyle = 'rgba(16,6,32,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    this.bannerText(ctx, game.banner, 300, 84, game.matchWinner.def.secondary, 1);
    ctx.font = 'bold 24px Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${game.p1.name} ${game.p1.roundsWon} — ${game.p2.roundsWon} ${game.p2.name}`, 640, 360);
    if (Math.floor(t * 2) % 2 === 0) {
      ctx.font = 'bold 26px "Arial Black", Arial, sans-serif';
      ctx.fillStyle = '#ffd23f';
      ctx.fillText('PRESS R TO REMATCH', 640, 430);
    }
    ctx.restore();
  }

  drawHelp(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(10,4,20,0.88)';
    rr(ctx, 290, 130, 700, 460, 16);
    ctx.fill();
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 2;
    rr(ctx, 290, 130, 700, 460, 16);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 26px "Arial Black", Arial, sans-serif';
    ctx.fillText('HOW TO PLAY', 330, 180);
    ctx.fillStyle = '#ffffff';
    ctx.font = '18px Arial, sans-serif';
    const lines = [
      'P1 EMBER — move WASD · jab F · kick G',
      'P2 FROST — move ARROW KEYS · jab K · kick L',
      '',
      'SPECIALS (need meter):',
      '  Down + Light — Fireball / Ice Shard (30 meter)',
      '  Up + Light — Rising Uppercut, launches (25 meter)',
      '  Forward + Heavy — Lunging Dash Strike (20 meter)',
      '',
      'Hold Away from your opponent to block.',
      'Meter builds when you land hits and take them.',
      'First to win 2 rounds takes the match.',
      '',
      'Enter start · R rematch · M mute · H close this card · Esc pause',
    ];
    lines.forEach((line, i) => ctx.fillText(line, 330, 216 + i * 28));
    ctx.restore();
  }
}
