import { GROUND_Y, H, SLING, W } from './constants';
import type { Entity } from './physics';
import type { BirdKind, Pt } from './types';

export interface Particle {
  x: number; y: number; vx: number; vy: number; life: number; max: number;
  size: number; rot: number; vr: number; color: string; g: number;
  kind: 'shard' | 'smoke' | 'feather' | 'star' | 'spark' | 'confetti';
}
export interface Popup { x: number; y: number; text: string; life: number }

const seeded = (seed: number, i: number) => {
  const s = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return s - Math.floor(s);
};

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const k = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.arcTo(x + w, y, x + w, y + h, k);
  ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k);
  ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
}

/* ---------------------------------------------------------------- background */
export function drawSky(ctx: CanvasRenderingContext2D, t: number) {
  const g = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  g.addColorStop(0, '#4cc3ff');
  g.addColorStop(1, '#d6f3ff');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const sun = ctx.createRadialGradient(1090, 110, 10, 1090, 110, 150);
  sun.addColorStop(0, 'rgba(255,244,170,1)');
  sun.addColorStop(0.25, 'rgba(255,230,120,0.9)');
  sun.addColorStop(1, 'rgba(255,230,120,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(900, 0, 380, 300);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < 5; i++) {
    const x = ((i * 310 + t * 0.012 * (1 + (i % 3) * 0.4)) % (W + 300)) - 150;
    const y = 90 + ((i * 97) % 220);
    for (const [dx, dy, r] of [[0, 0, 34], [38, 8, 28], [-36, 10, 26], [12, -16, 26]]) {
      ctx.beginPath(); ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  const hill = (base: number, amp: number, f: number, col: string, ph: number) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    for (let x = 0; x <= W; x += 20) ctx.lineTo(x, base + Math.sin(x * f + ph) * amp);
    ctx.lineTo(W, GROUND_Y);
    ctx.fill();
  };
  hill(520, 40, 0.004, '#8fdc8a', 1);
  hill(570, 28, 0.007, '#62c46a', 3);
}

export function drawVideo(ctx: CanvasRenderingContext2D, v: HTMLVideoElement) {
  const vw = v.videoWidth, vh = v.videoHeight;
  if (!vw || !vh) return;
  const s = Math.max(W / vw, H / vh);
  const dw = vw * s, dh = vh * s;
  ctx.save();
  ctx.translate(W, 0);
  ctx.scale(-1, 1); // mirror, like a mirror
  ctx.drawImage(v, (W - dw) / 2, (H - dh) / 2, dw, dh);
  ctx.restore();
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(60,150,255,0.22)');
  g.addColorStop(1, 'rgba(10,20,60,0.25)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

export function drawGround(ctx: CanvasRenderingContext2D) {
  const g = ctx.createLinearGradient(0, GROUND_Y, 0, H);
  g.addColorStop(0, '#8a5a2c');
  g.addColorStop(1, '#4e3118');
  ctx.fillStyle = g;
  ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
  ctx.fillStyle = '#5ccf4a';
  ctx.fillRect(0, GROUND_Y - 4, W, 22);
  ctx.fillStyle = '#3fa63a';
  ctx.fillRect(0, GROUND_Y + 14, W, 5);
  ctx.fillStyle = '#7ee265';
  for (let x = 0; x < W; x += 18) {
    ctx.beginPath(); ctx.moveTo(x, GROUND_Y - 4); ctx.lineTo(x + 5, GROUND_Y - 12 - (x % 5)); ctx.lineTo(x + 10, GROUND_Y - 4); ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let i = 0; i < 40; i++) {
    ctx.beginPath(); ctx.ellipse((i * 137) % W, GROUND_Y + 34 + ((i * 53) % 36), 10, 4, 0, 0, Math.PI * 2); ctx.fill();
  }
}

/* ---------------------------------------------------------------- structures */
export function drawBlock(ctx: CanvasRenderingContext2D, e: Entity) {
  const { x, y } = e.body.position;
  const w = e.w, h = e.h, horiz = w >= h;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(e.body.angle);
  const ratio = e.hp / e.maxHp;
  if (e.material === 'wood') {
    const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    g.addColorStop(0, '#e0a96a'); g.addColorStop(1, '#b97a3a');
    ctx.fillStyle = g; rr(ctx, -w / 2, -h / 2, w, h, 3); ctx.fill();
    ctx.strokeStyle = 'rgba(110,60,20,0.45)'; ctx.lineWidth = 1.2;
    const n = Math.max(2, Math.floor((horiz ? h : w) / 5));
    for (let i = 1; i < n; i++) {
      const o = (i / n - 0.5) * (horiz ? h : w);
      ctx.beginPath();
      if (horiz) { ctx.moveTo(-w / 2 + 3, o); ctx.lineTo(w / 2 - 3, o + seeded(e.id, i) * 2 - 1); }
      else { ctx.moveTo(o, -h / 2 + 3); ctx.lineTo(o + seeded(e.id, i) * 2 - 1, h / 2 - 3); }
      ctx.stroke();
    }
    ctx.strokeStyle = '#6e3c14'; ctx.lineWidth = 2; rr(ctx, -w / 2, -h / 2, w, h, 3); ctx.stroke();
  } else if (e.material === 'stone') {
    const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
    g.addColorStop(0, '#c4ccd4'); g.addColorStop(1, '#8a939d');
    ctx.fillStyle = g; rr(ctx, -w / 2, -h / 2, w, h, 5); ctx.fill();
    ctx.fillStyle = 'rgba(60,70,80,0.25)';
    for (let i = 0; i < 9; i++) {
      ctx.beginPath(); ctx.arc((seeded(e.id, i) - 0.5) * (w - 8), (seeded(e.id, i + 20) - 0.5) * (h - 8), 1.6 + seeded(e.id, i + 40) * 2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#4d5660'; ctx.lineWidth = 2.5; rr(ctx, -w / 2, -h / 2, w, h, 5); ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(170,232,255,0.55)'; rr(ctx, -w / 2, -h / 2, w, h, 3); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath();
    if (horiz) { ctx.moveTo(-w / 2 + 8, -h / 2 + 3); ctx.lineTo(-w / 2 + 22, h / 2 - 3); }
    else { ctx.moveTo(-w / 2 + 3, -h / 2 + 8); ctx.lineTo(w / 2 - 3, -h / 2 + 22); }
    ctx.stroke();
  }
  if (ratio < 0.72) {
    ctx.strokeStyle = 'rgba(20,10,0,0.65)'; ctx.lineWidth = 1.5;
    const cracks = ratio < 0.35 ? 6 : 3;
    for (let i = 0; i < cracks; i++) {
      let cx = (seeded(e.id, i + 60) - 0.5) * w * 0.6, cy = (seeded(e.id, i + 70) - 0.5) * h * 0.6;
      ctx.beginPath(); ctx.moveTo(cx, cy);
      for (let k = 0; k < 3; k++) { cx += (seeded(e.id, i * 7 + k) - 0.5) * 16; cy += (seeded(e.id, i * 9 + k + 3) - 0.5) * 16; ctx.lineTo(cx, cy); }
      ctx.stroke();
    }
  }
  if (e.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${e.flash / 16})`; rr(ctx, -w / 2, -h / 2, w, h, 3); ctx.fill(); }
  ctx.restore();
}

export function drawPig(ctx: CanvasRenderingContext2D, e: Entity, t: number) {
  const { x, y } = e.body.position;
  const r = e.r, hurt = e.hp / e.maxHp < 0.55;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(e.body.angle * 0.6);
  ctx.fillStyle = '#7fd34a';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * r * 0.62, -r * 0.82, r * 0.28, 0, Math.PI * 2); ctx.fill(); }
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r);
  g.addColorStop(0, '#b4f27a'); g.addColorStop(1, '#5bb83a');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#3f8f28'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#9be866'; ctx.strokeStyle = '#3f8f28'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, r * 0.28, r * 0.42, r * 0.3, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#3f8f28';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * r * 0.15, r * 0.28, r * 0.07, r * 0.11, 0, 0, Math.PI * 2); ctx.fill(); }
  for (const s of [-1, 1]) {
    const ex = s * r * 0.36, ey = -r * 0.22;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex, ey, r * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3f8f28'; ctx.lineWidth = 1.5; ctx.stroke();
    if (hurt) {
      ctx.strokeStyle = '#222'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(ex - 4, ey - 4); ctx.lineTo(ex + 4, ey + 4); ctx.moveTo(ex + 4, ey - 4); ctx.lineTo(ex - 4, ey + 4); ctx.stroke();
    } else {
      const blink = Math.sin(t * 0.0015 + e.id) > 0.985;
      ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(ex, ey, blink ? 0 : r * 0.09, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (e.r > 24) { // king crown
    ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-r * 0.5, -r * 0.85); ctx.lineTo(-r * 0.5, -r * 1.3); ctx.lineTo(-r * 0.25, -r * 1.05);
    ctx.lineTo(0, -r * 1.4); ctx.lineTo(r * 0.25, -r * 1.05); ctx.lineTo(r * 0.5, -r * 1.3); ctx.lineTo(r * 0.5, -r * 0.85); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  if (e.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${e.flash / 16})`; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

/* --------------------------------------------------------------------- birds */
const PALETTE: Record<BirdKind, [string, string, string]> = {
  red: ['#ff7a6b', '#d62f2f', '#7a1010'],
  blue: ['#8fd6ff', '#2f8fe0', '#14508a'],
  yellow: ['#fff08a', '#ffc61a', '#a8780a'],
  bomb: ['#6a6f78', '#262a31', '#000'],
};

export function drawBird(ctx: CanvasRenderingContext2D, kind: BirdKind, x: number, y: number, r: number, angle = 0) {
  const [c1, c2, edge] = PALETTE[kind];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = edge; // tail feathers
  for (const a of [-0.5, 0, 0.5]) { ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(-r * 1.05, 0, r * 0.4, r * 0.16, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.1);
  g.addColorStop(0, c1); g.addColorStop(1, c2);
  ctx.fillStyle = g; ctx.strokeStyle = edge; ctx.lineWidth = 2.5;
  ctx.beginPath();
  if (kind === 'yellow') {
    ctx.moveTo(r * 1.05, r * 0.45); ctx.lineTo(-r * 0.9, r * 0.9); ctx.lineTo(-r * 0.5, -r * 0.1); ctx.lineTo(-r * 0.4, -r * 1.0); ctx.closePath();
    ctx.lineJoin = 'round';
  } else ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  if (kind === 'red' || kind === 'blue') {
    ctx.fillStyle = kind === 'red' ? '#ffd9c4' : '#d8f0ff';
    ctx.beginPath(); ctx.ellipse(0, r * 0.45, r * 0.62, r * 0.4, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = c2; ctx.strokeStyle = edge; ctx.lineWidth = 1.5;
    for (const a of [-0.35, 0, 0.35]) { ctx.save(); ctx.rotate(a - 0.1); ctx.beginPath(); ctx.ellipse(0, -r * 1.05, r * 0.12, r * 0.3, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  }
  if (kind === 'bomb') {
    ctx.strokeStyle = '#a58b5b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * 0.3, -r * 1.4, r * 0.6, -r * 1.3); ctx.stroke();
    ctx.fillStyle = '#ffb400'; ctx.beginPath(); ctx.arc(r * 0.6, -r * 1.3, r * 0.17, 0, Math.PI * 2); ctx.fill();
  }
  const ey = -r * 0.18;
  for (const [ex, er] of [[r * 0.2, r * 0.27], [r * 0.58, r * 0.23]]) {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex, ey, er, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(ex + er * 0.25, ey, er * 0.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = '#111'; ctx.lineWidth = Math.max(2.5, r * 0.15); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-r * 0.05, -r * 0.62); ctx.lineTo(r * 0.45, -r * 0.35); ctx.lineTo(r * 0.85, -r * 0.5); ctx.stroke();
  ctx.fillStyle = '#ffb02e'; ctx.strokeStyle = '#a86a00'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(r * 0.55, r * 0.02); ctx.lineTo(r * 1.15, r * 0.2); ctx.lineTo(r * 0.55, r * 0.4); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

/* ------------------------------------------------------------------ slingshot */
const FORK_BACK: Pt = { x: SLING.x + 16, y: SLING.y - 4 };
const FORK_FRONT: Pt = { x: SLING.x - 16, y: SLING.y - 2 };

export function drawSlingBack(ctx: CanvasRenderingContext2D, pouch: Pt) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#6b3a14'; ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(SLING.x, GROUND_Y); ctx.lineTo(SLING.x, SLING.y + 58); ctx.stroke();
  ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(SLING.x, SLING.y + 58); ctx.lineTo(FORK_BACK.x, FORK_BACK.y); ctx.stroke();
  ctx.strokeStyle = '#2d1608'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(FORK_BACK.x, FORK_BACK.y); ctx.lineTo(pouch.x, pouch.y); ctx.stroke();
}

export function drawSlingFront(ctx: CanvasRenderingContext2D, pouch: Pt) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#8b4d1c'; ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(SLING.x, SLING.y + 58); ctx.lineTo(FORK_FRONT.x, FORK_FRONT.y); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,200,140,0.5)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(SLING.x - 3, GROUND_Y - 4); ctx.lineTo(SLING.x - 3, SLING.y + 62); ctx.stroke();
  ctx.strokeStyle = '#3b1f0e'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(FORK_FRONT.x, FORK_FRONT.y); ctx.lineTo(pouch.x, pouch.y); ctx.stroke();
}

export function drawTrajectory(ctx: CanvasRenderingContext2D, pts: Pt[]) {
  pts.forEach((p, i) => {
    const a = 1 - i / pts.length;
    ctx.fillStyle = `rgba(255,255,255,${0.35 + a * 0.6})`;
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, 3 + a * 3.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  });
}

/* ------------------------------------------------------------- hands & effects */
export function drawHand(ctx: CanvasRenderingContext2D, pts: Pt[], conns: [number, number][], pinching: boolean, pinchPt: Pt, thumb: number, index: number) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.shadowColor = pinching ? '#6bff95' : '#33e0ff';
  ctx.shadowBlur = 14;
  ctx.strokeStyle = pinching ? 'rgba(120,255,160,0.95)' : 'rgba(80,225,255,0.95)';
  ctx.lineWidth = 4;
  for (const [a, b] of conns) { ctx.beginPath(); ctx.moveTo(pts[a].x, pts[a].y); ctx.lineTo(pts[b].x, pts[b].y); ctx.stroke(); }
  ctx.shadowBlur = 0;
  pts.forEach((p, i) => {
    const tip = i === thumb || i === index;
    ctx.fillStyle = tip ? '#ffb02e' : '#fff';
    ctx.strokeStyle = '#0a2a44'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, tip ? 8 : 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  });
  ctx.strokeStyle = pinching ? '#6bff95' : '#fff'; ctx.lineWidth = 3;
  ctx.setLineDash(pinching ? [] : [6, 5]);
  ctx.beginPath(); ctx.arc(pinchPt.x, pinchPt.y, pinching ? 15 : 24, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

export function drawParticles(ctx: CanvasRenderingContext2D, ps: Particle[]) {
  for (const p of ps) {
    const a = Math.max(0, p.life / p.max);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = p.kind === 'smoke' ? a * 0.6 : Math.min(1, a * 1.6);
    ctx.fillStyle = p.color;
    if (p.kind === 'shard' || p.kind === 'confetti') ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    else if (p.kind === 'smoke') { ctx.beginPath(); ctx.arc(0, 0, p.size * (1.6 - a * 0.6), 0, Math.PI * 2); ctx.fill(); }
    else if (p.kind === 'feather') { ctx.beginPath(); ctx.ellipse(0, 0, p.size, p.size * 0.35, 0, 0, Math.PI * 2); ctx.fill(); }
    else if (p.kind === 'spark') { ctx.beginPath(); ctx.arc(0, 0, p.size * a, 0, Math.PI * 2); ctx.fill(); }
    else { // star
      ctx.beginPath();
      for (let i = 0; i < 10; i++) { const rad = i % 2 ? p.size * 0.45 : p.size; const ang = (i / 10) * Math.PI * 2; ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad); }
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}

export function drawPopups(ctx: CanvasRenderingContext2D, ps: Popup[]) {
  ctx.textAlign = 'center';
  ctx.font = '800 26px "Trebuchet MS", system-ui, sans-serif';
  for (const p of ps) {
    ctx.globalAlpha = Math.min(1, p.life / 25);
    ctx.lineWidth = 6; ctx.strokeStyle = '#1a2a4a'; ctx.strokeText(p.text, p.x, p.y);
    ctx.fillStyle = '#fff4a8'; ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;
}
