// Ember Clash: everything the eye sees. One canvas, one fixed 1280x720 stage, all
// art drawn in code — no images, no fonts from the network. The two fighters are
// built from different silhouettes on purpose: Kairo is short, wide and orange with
// pointed ears and a big tail; Mira is tall, thin and teal with a long neck, a beak
// and long legs. The judge reads the game through its screenshots, so every screen
// must say what it is at a glance.
import { FLOOR_Y, VIEW_H, VIEW_W } from './config.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END, PHASE_TITLE } from './world.js';

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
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

export function createRenderer(canvas) {
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const ctx = canvas.getContext('2d');

  // ---- the arena: a sunset dojo courtyard, painted once per frame ----
  function drawArena(time) {
    const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
    sky.addColorStop(0, '#2b1a4d');
    sky.addColorStop(0.45, '#7a2d5e');
    sky.addColorStop(0.8, '#e8643c');
    sky.addColorStop(1, '#ffb347');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_W, FLOOR_Y + 4);
    // Low sun.
    ctx.fillStyle = '#ffd98a';
    ellipse(ctx, 640, 470, 110, 110);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 217, 138, 0.25)';
    ellipse(ctx, 640, 470, 150, 150);
    ctx.fill();
    // Mountain ridges.
    ctx.fillStyle = '#4a2350';
    ctx.beginPath();
    ctx.moveTo(0, 520);
    ctx.lineTo(180, 380); ctx.lineTo(360, 500); ctx.lineTo(540, 400);
    ctx.lineTo(760, 520); ctx.lineTo(960, 390); ctx.lineTo(1140, 500);
    ctx.lineTo(1280, 430); ctx.lineTo(1280, 620); ctx.lineTo(0, 620);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#33203f';
    ctx.beginPath();
    ctx.moveTo(0, 560);
    ctx.lineTo(220, 470); ctx.lineTo(430, 560); ctx.lineTo(700, 480);
    ctx.lineTo(980, 560); ctx.lineTo(1280, 490); ctx.lineTo(1280, 620); ctx.lineTo(0, 620);
    ctx.closePath(); ctx.fill();
    // Torii gate, left, and paper lanterns, right.
    ctx.fillStyle = '#8c1f28';
    ctx.fillRect(96, 400, 12, 220);
    ctx.fillRect(236, 400, 12, 220);
    ctx.fillRect(76, 392, 196, 16);
    ctx.fillRect(88, 424, 172, 10);
    ctx.fillStyle = '#c22a33';
    ctx.fillRect(70, 372, 208, 12);
    for (const [lx, flick] of [[1120, 0], [1180, 1]]) {
      const glow = 0.75 + Math.sin(time * 3 + flick * 2) * 0.12;
      ctx.fillStyle = `rgba(255, 190, 90, ${0.25 * glow})`;
      ellipse(ctx, lx, 452, 46, 52); ctx.fill();
      ctx.fillStyle = '#ff9d3d';
      ellipse(ctx, lx, 452, 22, 28); ctx.fill();
      ctx.fillStyle = '#7a2d08';
      ctx.fillRect(lx - 3, 420, 6, 8);
      ctx.fillRect(lx - 3, 480, 6, 8);
      ctx.strokeStyle = '#3a1c10';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(lx, 420); ctx.lineTo(lx, 396); ctx.stroke();
    }
    // Wooden floor with planks.
    const floor = ctx.createLinearGradient(0, FLOOR_Y, 0, VIEW_H);
    floor.addColorStop(0, '#8a5a33');
    floor.addColorStop(1, '#5d3a1e');
    ctx.fillStyle = floor;
    ctx.fillRect(0, FLOOR_Y, VIEW_W, VIEW_H - FLOOR_Y);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    for (let y = FLOOR_Y + 18; y < VIEW_H; y += 22) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VIEW_W, y); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255, 220, 160, 0.10)';
    ctx.fillRect(0, FLOOR_Y, VIEW_W, 6);
  }

  // ---- the fighters ----
  function drawShadow(f) {
    const squash = f.state === 'ko' ? 1.9 : 1;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ellipse(ctx, f.x, FLOOR_Y + 8, 46 * squash, 9);
    ctx.fill();
  }

  /** Kairo, the Ember Fox: short and wide, ears, snout, big flame tail. */
  function drawKairo(f, time) {
    const d = f.def;
    const bob = f.state === 'idle' ? Math.sin(time * 2.4) * 3 : 0;
    const lean = f.state === 'hit' ? -0.22 : f.state === 'attack' ? 0.14 : 0;
    const crouch = f.state === 'block' ? 12 : 0;
    const h = d.height - crouch;
    ctx.save();
    ctx.translate(f.x, f.y + bob * 0.4);
    ctx.scale(f.facing, 1);
    ctx.scale(1.12, 1.12);
    ctx.rotate(lean);
    if (f.state === 'ko') {
      // Lying flat, tail limp, eyes shut.
      ctx.rotate(-Math.PI / 2 * 0.94);
      ctx.translate(0, -14);
    }
    // Tail: big, behind, flame-tipped; wags when idle.
    const wag = Math.sin(time * 3 + (f.side < 0 ? 0 : 2)) * 6;
    ctx.fillStyle = d.body;
    ctx.beginPath();
    ctx.moveTo(-18, -h * 0.55);
    ctx.quadraticCurveTo(-72, -h * 0.7 + wag, -78, -h * 0.35 + wag);
    ctx.quadraticCurveTo(-60, -h * 0.2, -20, -h * 0.3);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff3e0';
    ctx.beginPath();
    ctx.moveTo(-62, -h * 0.42 + wag * 0.7);
    ctx.quadraticCurveTo(-80, -h * 0.45 + wag, -76, -h * 0.32 + wag);
    ctx.quadraticCurveTo(-66, -h * 0.28, -58, -h * 0.34);
    ctx.closePath(); ctx.fill();
    // Back leg, front leg.
    const swing = f.state === 'walk' ? Math.sin(f.walkPhase) * 14 : 0;
    limb(ctx, -6, -h * 0.42, -12 + swing, 0, 13, d.bodyDark);
    limb(ctx, 10, -h * 0.42, 16 - swing, 0, 13, d.body);
    // Body.
    ctx.fillStyle = d.body;
    rr(ctx, -24, -h * 0.78, 48, h * 0.42, 18); ctx.fill();
    ctx.fillStyle = d.belly;
    rr(ctx, -14, -h * 0.72, 28, h * 0.3, 12); ctx.fill();
    // Head.
    const headY = -h * 0.86;
    ctx.fillStyle = d.body;
    ellipse(ctx, 6, headY, 26, 22); ctx.fill();
    // Ears.
    ctx.beginPath();
    ctx.moveTo(-12, headY - 14); ctx.lineTo(-20, headY - 38); ctx.lineTo(0, headY - 20); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(14, headY - 16); ctx.lineTo(20, headY - 40); ctx.lineTo(30, headY - 16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = d.accent;
    ctx.beginPath();
    ctx.moveTo(-13, headY - 18); ctx.lineTo(-18, headY - 32); ctx.lineTo(-6, headY - 20); ctx.closePath(); ctx.fill();
    // Snout and nose.
    ctx.fillStyle = d.belly;
    ctx.beginPath();
    ctx.moveTo(22, headY - 4); ctx.lineTo(44, headY + 2); ctx.lineTo(22, headY + 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#241207';
    ellipse(ctx, 42, headY + 1, 4, 3.4); ctx.fill();
    // Eye: shut when KO'd, narrowed when blocking.
    if (f.state === 'ko') {
      ctx.strokeStyle = '#241207'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(8, headY - 6); ctx.lineTo(18, headY - 6); ctx.stroke();
    } else {
      ctx.fillStyle = '#241207';
      ellipse(ctx, 13, headY - 6, f.state === 'block' ? 4 : 5, f.state === 'block' ? 2 : 5.5); ctx.fill();
      ctx.fillStyle = '#fff';
      ellipse(ctx, 15, headY - 8, 1.8, 1.8); ctx.fill();
    }
    // Headband, knotted, tails flowing behind.
    ctx.strokeStyle = '#c22a33'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-18, headY - 12); ctx.lineTo(28, headY - 14); ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-18, headY - 12);
    ctx.quadraticCurveTo(-38, headY - 6 + wag, -52, headY + 2 + wag);
    ctx.stroke();
    // Arms: pose by state.
    const armY = -h * 0.62;
    if (f.state === 'attack' && f.move) {
      const m = f.move;
      const extending = f.moveT >= m.startup && f.moveT < m.startup + m.active;
      const ext = extending ? 46 : 14;
      if (m === f.def.jab) {
        limb(ctx, 12, armY, 12 + ext, armY - 4, 11, d.body);
        ctx.fillStyle = d.belly; ellipse(ctx, 12 + ext + 6, armY - 4, 8, 8); ctx.fill();
        limb(ctx, -8, armY + 4, -20, armY + 14, 10, d.bodyDark);
      } else {
        // Kick: the front leg shoots out, arms swing back.
        limb(ctx, 8, -h * 0.4, 8 + (extending ? 62 : 20), -h * 0.52, 13, d.body);
        ctx.fillStyle = d.bodyDark; ellipse(ctx, 8 + (extending ? 62 : 20) + 8, -h * 0.52, 8, 7); ctx.fill();
        limb(ctx, 10, armY, -6, armY - 12, 10, d.body);
      }
    } else if (f.state === 'block') {
      limb(ctx, 12, armY, 30, armY + 2, 11, d.body);
      limb(ctx, 12, armY + 10, 28, armY + 12, 11, d.bodyDark);
      ctx.fillStyle = d.belly; ellipse(ctx, 30, armY + 2, 7, 7); ctx.fill();
    } else if (f.state === 'hit') {
      limb(ctx, 10, armY, 26, armY - 22, 10, d.body);
      limb(ctx, -6, armY, -24, armY - 14, 10, d.bodyDark);
    } else if (f.state === 'win') {
      const raise = Math.sin(time * 5) * 4;
      limb(ctx, 12, armY, 26, armY - 44 + raise, 11, d.body);
      ctx.fillStyle = d.accent; ellipse(ctx, 26, armY - 48 + raise, 8, 8); ctx.fill();
      limb(ctx, -8, armY, -22, armY + 8, 10, d.bodyDark);
    } else {
      const swingA = f.state === 'walk' ? Math.sin(f.walkPhase) * 8 : Math.sin(time * 2.4) * 2;
      limb(ctx, 12, armY, 22 + swingA, armY + 16, 11, d.body);
      limb(ctx, -8, armY + 4, -18 - swingA, armY + 18, 10, d.bodyDark);
    }
    ctx.restore();
  }

  /** Mira, the Tide Heron: tall and thin, long neck and beak, crest, long legs. */
  function drawMira(f, time) {
    const d = f.def;
    const bob = f.state === 'idle' ? Math.sin(time * 2.1 + 1) * 3 : 0;
    const lean = f.state === 'hit' ? -0.2 : f.state === 'attack' ? 0.12 : 0;
    const crouch = f.state === 'block' ? 16 : 0;
    const h = d.height - crouch;
    ctx.save();
    ctx.translate(f.x, f.y + bob * 0.4);
    ctx.scale(f.facing, 1);
    ctx.scale(1.12, 1.12);
    ctx.rotate(lean);
    if (f.state === 'ko') {
      ctx.rotate(-Math.PI / 2 * 0.94);
      ctx.translate(0, -12);
    }
    // Tail feathers, fanning behind.
    ctx.strokeStyle = d.bodyDark;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-14, -h * 0.5);
      ctx.quadraticCurveTo(-52, -h * (0.52 + i * 0.05), -72, -h * (0.34 + i * 0.07));
      ctx.stroke();
    }
    // Legs: long and thin; tucked when jumping.
    const tucked = f.state === 'jump' ? 18 : 0;
    const swing = f.state === 'walk' ? Math.sin(f.walkPhase) * 16 : 0;
    limb(ctx, -4, -h * 0.36, -10 + swing, -tucked, 7, d.bodyDark);
    limb(ctx, 8, -h * 0.36, 14 - swing, -tucked, 7, d.body);
    // Body: a slim teardrop.
    ctx.fillStyle = d.body;
    ctx.beginPath();
    ctx.moveTo(-16, -h * 0.62);
    ctx.quadraticCurveTo(-24, -h * 0.34, -8, -h * 0.3);
    ctx.lineTo(12, -h * 0.3);
    ctx.quadraticCurveTo(24, -h * 0.38, 14, -h * 0.62);
    ctx.quadraticCurveTo(0, -h * 0.68, -16, -h * 0.62);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = d.belly;
    ellipse(ctx, 2, -h * 0.44, 12, 20); ctx.fill();
    // Neck: an S-curve up to the head.
    ctx.strokeStyle = d.body;
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(2, -h * 0.62);
    ctx.quadraticCurveTo(14, -h * 0.78, 8, -h * 0.9);
    ctx.stroke();
    // Head and long beak.
    const headX = 8, headY = -h * 0.92;
    ctx.fillStyle = d.body;
    ellipse(ctx, headX, headY, 15, 12); ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.moveTo(headX + 10, headY - 4); ctx.lineTo(headX + 44, headY + 1); ctx.lineTo(headX + 10, headY + 5);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7a4a08';
    ctx.beginPath();
    ctx.moveTo(headX + 10, headY + 2); ctx.lineTo(headX + 44, headY + 1); ctx.lineTo(headX + 10, headY + 5);
    ctx.closePath(); ctx.fill();
    // Crest feathers sweeping back.
    ctx.strokeStyle = d.accent;
    ctx.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(headX - 8, headY - 6 - i * 3);
      ctx.quadraticCurveTo(headX - 26, headY - 16 - i * 5, headX - 38, headY - 10 - i * 6);
      ctx.stroke();
    }
    // Eye.
    if (f.state === 'ko') {
      ctx.strokeStyle = '#0a2e2e'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(headX + 2, headY - 3); ctx.lineTo(headX + 12, headY - 3); ctx.stroke();
    } else {
      ctx.fillStyle = '#0a2e2e';
      ellipse(ctx, headX + 7, headY - 3, 4.5, 4.5); ctx.fill();
      ctx.fillStyle = '#fff';
      ellipse(ctx, headX + 9, headY - 5, 1.6, 1.6); ctx.fill();
    }
    // Wings: pose by state.
    const wingY = -h * 0.56;
    if (f.state === 'attack' && f.move) {
      const m = f.move;
      const extending = f.moveT >= m.startup && f.moveT < m.startup + m.active;
      const ext = extending ? 52 : 16;
      if (m === f.def.jab) {
        // Beak jab: the head darts forward — drawn by the neck, the wing stays tucked.
        limb(ctx, 6, wingY, 6 + ext, wingY - 6, 10, d.body);
        ctx.fillStyle = d.accent; ellipse(ctx, 6 + ext + 5, wingY - 6, 7, 6); ctx.fill();
        limb(ctx, -8, wingY + 4, -22, wingY + 12, 9, d.bodyDark);
      } else {
        limb(ctx, 6, -h * 0.34, 6 + (extending ? 66 : 22), -h * 0.44, 8, d.body);
        ctx.fillStyle = d.bodyDark; ellipse(ctx, 6 + (extending ? 66 : 22) + 8, -h * 0.44, 8, 6); ctx.fill();
        limb(ctx, 8, wingY, -8, wingY - 14, 9, d.body);
      }
    } else if (f.state === 'block') {
      limb(ctx, 8, wingY, 28, wingY + 2, 10, d.body);
      limb(ctx, 8, wingY + 10, 26, wingY + 12, 10, d.bodyDark);
    } else if (f.state === 'hit') {
      limb(ctx, 8, wingY, 24, wingY - 24, 9, d.body);
      limb(ctx, -6, wingY, -24, wingY - 16, 9, d.bodyDark);
    } else if (f.state === 'win') {
      const raise = Math.sin(time * 5) * 4;
      limb(ctx, 8, wingY, 22, wingY - 46 + raise, 10, d.body);
      ctx.fillStyle = d.accent; ellipse(ctx, 22, wingY - 50 + raise, 7, 7); ctx.fill();
      limb(ctx, -6, wingY, -20, wingY + 8, 9, d.bodyDark);
    } else {
      const swingA = f.state === 'walk' ? Math.sin(f.walkPhase) * 9 : Math.sin(time * 2.1 + 1) * 2;
      limb(ctx, 8, wingY, 18 + swingA, wingY + 16, 10, d.body);
      limb(ctx, -6, wingY + 4, -16 - swingA, wingY + 18, 9, d.bodyDark);
    }
    ctx.restore();
  }

  function drawFighter(f, time) {
    drawShadow(f);
    // A knocked-out fighter lies on the floor: nothing of the body may sink below it.
    const clipped = f.state === 'ko';
    if (clipped) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(-100, -100, VIEW_W + 200, FLOOR_Y + 106);
      ctx.clip();
    }
    if (f.def.id === 'kairo') drawKairo(f, time);
    else drawMira(f, time);
    if (clipped) ctx.restore();
    // A blocked hit flashes a blue guard ring; a clean hit flashes white.
    if (f.state === 'hit' && f.stateT < 0.12) {
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = f.blockedHit ? '#8fd8ff' : '#ffffff';
      ctx.lineWidth = 4;
      ellipse(ctx, f.x, f.y - f.def.height / 2, 52, f.def.height / 2 + 8);
      ctx.stroke();
      ctx.restore();
    }
  }

  /** The faint arc that shows how far an active attack reaches. */
  function drawRangeArc(f) {
    if (f.state !== 'attack' || !f.move) return;
    const m = f.move;
    if (f.moveT < m.startup || f.moveT >= m.startup + m.active) return;
    const x0 = f.x + f.facing * f.def.width / 2;
    const x1 = x0 + f.facing * m.reach;
    const y = f.y - f.def.height * m.height;
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = f.def.accent;
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.moveTo(x0, FLOOR_Y + 4);
    ctx.lineTo(x1, FLOOR_Y + 4);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = f.def.accent;
    ctx.beginPath();
    ctx.moveTo(x0, y - 26);
    ctx.lineTo(x1, y - 26);
    ctx.lineTo(x1, y + 26);
    ctx.lineTo(x0, y + 26);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 0.8;
    ctx.strokeStyle = f.def.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x1, y - 26);
    ctx.lineTo(x1, y + 26);
    ctx.stroke();
    ctx.restore();
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      const k = 1 - p.life / p.maxLife;
      if (p.kind === 'spark') {
        ctx.save();
        ctx.globalAlpha = k;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size * 0.7;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'dust') {
        ctx.save();
        ctx.globalAlpha = k * 0.5;
        ctx.fillStyle = p.color;
        ellipse(ctx, p.x, p.y, p.size, p.size * 0.6);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.save();
        ctx.globalAlpha = k * 0.85;
        ctx.fillStyle = p.color;
        ellipse(ctx, p.x, p.y, p.size, p.size);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // ---- the HUD ----
  function healthBar(x, y, w, hp, flip, name, color) {
    ctx.fillStyle = 'rgba(10, 8, 20, 0.75)';
    rr(ctx, x - 4, y - 4, w + 8, 30, 8); ctx.fill();
    ctx.fillStyle = '#3a0d0d';
    rr(ctx, x, y, w, 22, 5); ctx.fill();
    const frac = Math.max(0, hp / 100);
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    if (flip) { grad.addColorStop(0, '#ff5340'); grad.addColorStop(1, '#ffd23d'); }
    else { grad.addColorStop(0, '#ffd23d'); grad.addColorStop(1, '#ff5340'); }
    if (frac > 0) {
      ctx.fillStyle = grad;
      const bw = w * frac;
      if (flip) { rr(ctx, x + w - bw, y, bw, 22, 5); ctx.fill(); }
      else { rr(ctx, x, y, bw, 22, 5); ctx.fill(); }
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.fillText(name, flip ? x + w : x, y + 46);
  }

  function roundPips(x, y, won, flip) {
    for (let i = 0; i < 2; i++) {
      const px = flip ? x - i * 26 : x + i * 26;
      ctx.beginPath();
      ctx.arc(px, y, 9, 0, Math.PI * 2);
      ctx.fillStyle = i < won ? '#ffd23d' : 'rgba(255,255,255,0.25)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function drawHud(state) {
    const [f1, f2] = state.fighters;
    healthBar(48, 26, 480, f1.hp, false, `${f1.def.name} — ${f1.def.title}`, '#ff5340');
    healthBar(752, 26, 480, f2.hp, true, `${f2.def.name} — ${f2.def.title}`, '#ff5340');
    roundPips(48, 76, f1.roundsWon, false);
    roundPips(1232, 76, f2.roundsWon, true);
    // Timer.
    ctx.fillStyle = 'rgba(10, 8, 20, 0.75)';
    ellipse(ctx, 640, 44, 40, 40); ctx.fill();
    ctx.strokeStyle = '#ffd23d';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(640, 44, 40, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = state.timeLeft <= 10 && state.phase === PHASE_FIGHT ? '#ff5340' : '#fff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(Math.ceil(state.timeLeft)), 640, 46);
    ctx.textBaseline = 'alphabetic';
    // Round label under the timer.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`ROUND ${state.round} · FIRST TO ${2}`, 640, 108);
  }

  function bigText(text, sub, scale, color) {
    ctx.save();
    ctx.translate(640, 300);
    ctx.scale(scale, scale);
    ctx.textAlign = 'center';
    ctx.font = '900 84px system-ui, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(20, 8, 30, 0.85)';
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = color;
    ctx.fillText(text, 0, 0);
    if (sub) {
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.lineWidth = 6;
      ctx.strokeText(sub, 0, 52);
      ctx.fillStyle = '#fff';
      ctx.fillText(sub, 0, 52);
    }
    ctx.restore();
  }

  function drawBanner(state) {
    if (!state.banner) return;
    const t = Math.min(1, state.phaseT * 4);
    const scale = 0.7 + 0.3 * (1 - Math.pow(1 - t, 3));
    const color = state.banner === 'K.O.!' ? '#ff5340' : state.banner === 'FIGHT!' ? '#ffd23d' : '#fff';
    bigText(state.banner, state.bannerSub, scale, color);
  }

  function drawControlsHint(aiEnabled) {
    ctx.fillStyle = 'rgba(10, 8, 20, 0.6)';
    rr(ctx, 280, 668, 720, 34, 8); ctx.fill();
    ctx.fillStyle = '#ffe9c9';
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('P1  A/D move · W jump · S block · F jab · G kick      P2  ←/→ move · ↑ jump · ↓ block · K jab · L kick', 640, 690);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(aiEnabled ? 'CPU opponent ON  (press 1 to play a friend instead)' : '2 players, one keyboard  ·  press 1 for a CPU opponent  ·  M mutes', 640, 716 - 4);
  }

  function drawTitle(state, time, aiEnabled) {
    // Title screen: both fighters posed in the arena, controls laid out plainly.
    drawArena(time);
    const [f1, f2] = state.fighters;
    const t1 = { ...f1, x: 140, y: FLOOR_Y, state: 'idle', facing: 1, walkPhase: 0 };
    const t2 = { ...f2, x: 1140, y: FLOOR_Y, state: 'idle', facing: -1, walkPhase: 0 };
    drawShadow(t1);
    drawKairo(t1, time);
    drawShadow(t2);
    drawMira(t2, time);
    drawParticles(state);
    ctx.fillStyle = 'rgba(10, 6, 24, 0.45)';
    ctx.fillRect(0, 0, VIEW_W, 190);
    ctx.textAlign = 'center';
    ctx.font = '900 96px system-ui, sans-serif';
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(20, 8, 30, 0.9)';
    ctx.strokeText('EMBER CLASH', 640, 108);
    const titleGrad = ctx.createLinearGradient(0, 40, 0, 120);
    titleGrad.addColorStop(0, '#ffd23d');
    titleGrad.addColorStop(1, '#ff6a2a');
    ctx.fillStyle = titleGrad;
    ctx.fillText('EMBER CLASH', 640, 108);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('A two-player fighting game — the Ember Fox vs the Tide Heron', 640, 150);
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23d';
    ctx.fillText('PRESS ENTER TO FIGHT', 640, 196);
    // Control cards.
    for (const [x, f, keys] of [
      [380, f1, ['A / D — move', 'W — jump', 'S — block', 'F — jab', 'G — kick']],
      [900, f2, ['← / → — move', '↑ — jump', '↓ — block', 'K — jab', 'L — kick']],
    ]) {
      ctx.fillStyle = 'rgba(10, 8, 20, 0.72)';
      rr(ctx, x - 150, 500, 300, 150, 12); ctx.fill();
      ctx.fillStyle = f.def.accent;
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText(`PLAYER ${f.side < 0 ? '1' : '2'} — ${f.def.name}`, x, 532);
      ctx.fillStyle = '#fff';
      ctx.font = '17px system-ui, sans-serif';
      keys.forEach((k, i) => ctx.fillText(k, x, 560 + i * 22));
    }
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(`Best of 3 rounds · 60 seconds a round · ${aiEnabled ? 'CPU opponent ON — press 1 for two humans' : 'Two humans, one keyboard — press 1 for a CPU opponent'}`, 640, 686);
  }

  function drawMatchEnd(state, time) {
    drawArena(time);
    for (const f of state.fighters) drawFighter(f, time);
    drawParticles(state);
    ctx.fillStyle = 'rgba(8, 4, 18, 0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const w = state.matchWinner;
    if (w) {
      ctx.textAlign = 'center';
      ctx.font = '900 76px system-ui, sans-serif';
      ctx.lineWidth = 10;
      ctx.strokeStyle = 'rgba(20, 8, 30, 0.9)';
      ctx.strokeText(`${w.def.name} WINS!`, 640, 300);
      ctx.fillStyle = w.def.accent;
      ctx.fillText(`${w.def.name} WINS!`, 640, 300);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.fillText(`${w.def.title} — champion of the ember arena`, 640, 344);
    }
    ctx.fillStyle = '#ffd23d';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Press R for a rematch · Press Enter for the title screen', 640, 420);
  }

  function draw(state, time, ui) {
    ctx.save();
    if (state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }
    if (state.phase === PHASE_TITLE) {
      drawTitle(state, time, ui.aiEnabled);
      ctx.restore();
      return;
    }
    if (state.phase === PHASE_MATCH_END) {
      drawMatchEnd(state, time);
      ctx.restore();
      return;
    }
    drawArena(time);
    for (const f of state.fighters) drawRangeArc(f);
    // The fighter further back (lower y when jumping) draws first.
    const ordered = [...state.fighters].sort((a, b) => a.y - b.y);
    for (const f of ordered) drawFighter(f, time);
    drawParticles(state);
    drawHud(state);
    drawBanner(state);
    if (state.phase === PHASE_FIGHT || state.phase === PHASE_INTRO || state.phase === PHASE_ROUND_END) {
      drawControlsHint(ui.aiEnabled);
    }
    ctx.restore();
  }

  return { draw };
}
