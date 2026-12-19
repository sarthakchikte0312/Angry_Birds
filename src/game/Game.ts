import { HandTracker } from '../hand/HandTracker';
import { HAND_CONNECTIONS, INDEX_TIP, PINCH_OFF, PINCH_ON, THUMB_TIP, analyzePinch } from '../hand/gesture';
import { sfx } from './audio';
import { GRAB_RADIUS, GROUND_Y, H, LAUNCH_K, MAX_PULL, MIN_PULL, SLING, STEP, W } from './constants';
import { LEVELS } from './levels';
import { BIRD_STATS, PhysicsWorld, predictPath, type Entity, type PhysicsEvents } from './physics';
import {
  drawBird, drawBlock, drawGround, drawHand, drawParticles, drawPig, drawPopups, drawSky,
  drawSlingBack, drawSlingFront, drawTrajectory, drawVideo, type Particle, type Popup,
} from './renderer';
import { loadProgress, saveProgress, type Progress } from './storage';
import type { BirdKind, Pt } from './types';

export type Status = 'menu' | 'playing' | 'paused' | 'won' | 'lost';
export type CameraState = 'off' | 'loading' | 'ready' | 'error';
export type HandStatus = 'off' | 'loading' | 'searching' | 'tracking' | 'pinching';
type Phase = 'ready' | 'aiming' | 'flying' | 'settling' | 'reload';

export interface Snapshot {
  status: Status;
  level: number;
  levelName: string;
  levelHint: string;
  totalLevels: number;
  score: number;
  queue: BirdKind[];
  pigsLeft: number;
  pigsTotal: number;
  stars: number;
  bonus: number;
  progress: Progress;
  camera: CameraState;
  cameraError: string;
  hand: HandStatus;
  muted: boolean;
  showVideo: boolean;
  hasNext: boolean;
}

const DEBRIS: Record<string, string[]> = {
  wood: ['#c98a4b', '#a56a2f', '#e0a96a'],
  glass: ['#bfefff', '#8fd8ff', '#ffffff'],
  stone: ['#9aa3ad', '#7b848e', '#c1c8cf'],
};

export class Game {
  private ctx: CanvasRenderingContext2D;
  private raf = 0;
  private last = 0;
  private acc = 0;
  private time = 0;
  private destroyed = false;

  private physics!: PhysicsWorld;
  private status: Status = 'menu';
  private phase: Phase = 'ready';
  private levelIndex = 0;
  private queue: BirdKind[] = [];
  private score = 0;
  private stars = 0;
  private bonus = 0;
  private shots = 0;
  private pigsTotal = 0;
  private winTimer = 0;
  private settleTimer = 0;
  private reloadTimer = 0;
  private shake = 0;
  private particles: Particle[] = [];
  private popups: Popup[] = [];
  private pull: Pt = { ...SLING };
  private progress: Progress = loadProgress(LEVELS.length);
  private muted = false;
  private showVideo = true;

  // input
  private mouse = { x: 0, y: 0, down: false };
  private canGrab = true;
  private prevDown = false;
  private grabSource: 'mouse' | 'hand' | null = null;
  private hand = {
    present: false, pinching: false, pt: { x: 0, y: 0 } as Pt, pts: [] as Pt[], lastSeen: 0, ratio: 1,
  };

  // camera & tracking
  private camera: CameraState = 'off';
  private cameraError = '';
  private camToken = 0;
  private video: HTMLVideoElement | null = null;
  private stream: MediaStream | null = null;
  private tracker: HandTracker | null = null;
  private lastVideoTime = -1;

  private lastKey = '';

  constructor(private canvas: HTMLCanvasElement, private onChange: (s: Snapshot) => void) {
    canvas.width = W;
    canvas.height = H;
    this.ctx = canvas.getContext('2d')!;
    this.loadLevel(0);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointercancel', this.onPointerUp);
    window.addEventListener('keydown', this.onKey);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerUp);
    window.removeEventListener('keydown', this.onKey);
    document.removeEventListener('visibilitychange', this.onVisibility);
    // Tear down media without emitting a React state update during unmount.
    this.camToken++;
    this.releaseCamera();
  }

  /* ------------------------------------------------------------ public API */
  startLevel(i: number) {
    sfx.unlock();
    this.loadLevel(i);
    this.status = 'playing';
    this.emit();
  }
  restart() { sfx.click(); this.startLevel(this.levelIndex); }
  nextLevel() { if (this.levelIndex + 1 < LEVELS.length) this.startLevel(this.levelIndex + 1); }
  toMenu() { sfx.click(); this.loadLevel(this.levelIndex); this.status = 'menu'; this.emit(); }
  pause() { if (this.status === 'playing') { this.status = 'paused'; this.cancelAim(); this.emit(); } }
  resume() { if (this.status === 'paused') { this.status = 'playing'; this.emit(); } }
  togglePause() { sfx.click(); this.status === 'paused' ? this.resume() : this.pause(); }
  toggleMute() { this.muted = !this.muted; sfx.setMuted(this.muted); this.emit(); }
  toggleVideo() { this.showVideo = !this.showVideo; this.emit(); }

  async enableCamera() {
    if (this.camera === 'loading' || this.camera === 'ready') return;
    const token = ++this.camToken;
    this.camera = 'loading';
    this.cameraError = '';
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera API unavailable. Use localhost or https.');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }, audio: false,
      });
      if (token !== this.camToken || this.destroyed) { stream.getTracks().forEach((t) => t.stop()); return; }
      const v = document.createElement('video');
      v.playsInline = true;
      v.muted = true;
      v.autoplay = true;
      v.srcObject = stream;
      v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none';
      // Store the stream before awaiting play(), so every failure path can stop
      // the camera tracks through releaseCamera().
      this.stream = stream;
      this.video = v;
      document.body.appendChild(v);
      await v.play();
      if (token !== this.camToken || this.destroyed) {
        stream.getTracks().forEach((t) => t.stop());
        v.pause();
        v.remove();
        if (this.stream === stream) this.stream = null;
        if (this.video === v) this.video = null;
        return;
      }
      const tracker = await HandTracker.create();
      if (token !== this.camToken || this.destroyed) { tracker.close(); return; }
      this.tracker = tracker;
      this.camera = 'ready';
    } catch (err) {
      if (token !== this.camToken) return;
      this.releaseCamera();
      this.camera = 'error';
      const name = (err as DOMException)?.name;
      this.cameraError =
        name === 'NotAllowedError' ? 'Camera permission was denied. Allow camera access, or play with the mouse.'
        : name === 'NotFoundError' ? 'No camera found. Playing with the mouse instead.'
        : `Hand tracking failed to start: ${(err as Error)?.message ?? err}. Mouse controls still work.`;
      console.error(err);
    }
    this.emit();
  }

  disableCamera() {
    this.camToken++;
    this.releaseCamera();
    this.camera = 'off';
    this.cameraError = '';
    this.hand.present = false;
    this.hand.pinching = false;
    this.emit();
  }

  toggleCamera() {
    sfx.click();
    this.camera === 'off' || this.camera === 'error' ? void this.enableCamera() : this.disableCamera();
  }

  private releaseCamera() {
    this.tracker?.close();
    this.tracker = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video?.pause();
    this.video?.remove();
    this.video = null;
    this.lastVideoTime = -1;
    this.hand.present = false;
    this.hand.pinching = false;
    this.hand.pts = [];
    this.hand.lastSeen = 0;
  }

  /* ----------------------------------------------------------- level state */
  private events(): PhysicsEvents {
    return {
      onImpact: (kind, strength, pos) => {
        sfx.impact(kind, strength);
        if (strength > 0.55) this.shake = Math.max(this.shake, strength * 5);
        if (strength > 0.3 && kind !== 'pig') this.burst('spark', pos.x, pos.y, 3, ['#fff3b0'], 3, 4);
      },
      onBreak: (e) => this.onBreak(e),
      onExplode: (x, y, r) => {
        sfx.boom();
        this.shake = 14;
        this.burst('smoke', x, y, 22, ['#555', '#888', '#bbb'], 4, 22);
        this.burst('spark', x, y, 40, ['#ffd23f', '#ff8a1f', '#fff'], 9, 7);
        this.popups.push({ x, y: y - r * 0.4, text: 'BOOM!', life: 50 });
      },
      onBirdGone: (e, reason) => {
        if (reason === 'stopped') this.burst('smoke', e.body.position.x, e.body.position.y, 6, ['#fff'], 1.5, 10);
      },
      onAbility: (kind, pos) => {
        sfx.ability();
        this.burst('spark', pos.x, pos.y, 14, kind === 'blue' ? ['#8fd6ff', '#fff'] : ['#fff08a', '#fff'], 5, 5);
      },
    };
  }

  private onBreak(e: Entity) {
    const { x, y } = e.body.position;
    this.score += e.score;
    this.popups.push({ x, y: y - 18, text: `+${e.score}`, life: 55 });
    if (e.kind === 'pig') {
      sfx.pig();
      this.burst('smoke', x, y, 10, ['#d8ffd0', '#ffffff'], 3, 16);
      this.burst('star', x, y, 8, ['#ffe25a', '#ffffff'], 6, 9);
      this.burst('shard', x, y, 8, ['#7fd34a', '#5bb83a'], 6, 8);
      this.shake = Math.max(this.shake, 5);
    } else {
      this.burst('shard', x, y, 14, DEBRIS[e.material!], 7, e.material === 'glass' ? 8 : 10);
      if (e.material === 'stone') this.burst('smoke', x, y, 6, ['#999'], 2, 14);
      this.shake = Math.max(this.shake, e.material === 'stone' ? 6 : 3);
    }
  }

  private burst(kind: Particle['kind'], x: number, y: number, n: number, colors: string[], speed: number, size: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random());
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (kind === 'smoke' ? 0.8 : 1.5), life: 40 + Math.random() * 30, max: 70,
        size: size * (0.5 + Math.random() * 0.8), rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
        color: colors[(Math.random() * colors.length) | 0], g: kind === 'smoke' ? -0.01 : kind === 'spark' ? 0.08 : 0.25, kind,
      });
    }
  }

  private loadLevel(i: number) {
    this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, i));
    const def = LEVELS[this.levelIndex];
    this.physics = new PhysicsWorld(this.events());
    this.physics.load(def.build());
    this.pigsTotal = this.physics.pigCount();
    this.queue = [...def.birds];
    this.score = 0;
    this.stars = 0;
    this.bonus = 0;
    this.shots = 0;
    this.winTimer = 0;
    this.particles = [];
    this.popups = [];
    this.phase = 'ready';
    this.pull = { ...SLING };
    this.canGrab = true;
    this.grabSource = null;
  }

  private win() {
    this.status = 'won';
    this.bonus = this.queue.length * 1000;
    this.score += this.bonus;
    const ratio = this.score / this.physics.maxScore;
    this.stars = 1 + (ratio >= 0.85 ? 1 : 0) + (ratio >= 1.2 ? 1 : 0);
    const p = this.progress, i = this.levelIndex;
    p.stars[i] = Math.max(p.stars[i], this.stars);
    p.best[i] = Math.max(p.best[i], this.score);
    p.unlocked = Math.max(p.unlocked, Math.min(LEVELS.length - 1, i + 1));
    saveProgress(p);
    sfx.win();
    for (let k = 0; k < 90; k++) {
      this.particles.push({
        x: Math.random() * W, y: -20 - Math.random() * 200, vx: (Math.random() - 0.5) * 2, vy: 1 + Math.random() * 3,
        life: 160, max: 160, size: 10 + Math.random() * 8, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
        color: ['#ff5a5a', '#ffd23f', '#4cc3ff', '#7ee265', '#ff8ad8'][k % 5], g: 0.03, kind: 'confetti',
      });
    }
    this.emit();
  }

  private lose() {
    this.status = 'lost';
    sfx.lose();
    this.emit();
  }

  /* ------------------------------------------------------------------ loop */
  private frame = (now: number) => {
    if (this.destroyed) return;
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(100, now - (this.last || now));
    this.last = now;
    this.pollHand(now);
    this.handleInput(dt);
    if (this.status !== 'paused') {
      this.acc += dt;
      while (this.acc >= STEP) { this.tick(); this.acc -= STEP; }
    }
    this.render();
    this.emit();
  };

  private tick() {
    this.time += STEP;
    if (this.status === 'playing') {
      this.physics.step();
      this.updatePhase();
    }
    for (const p of this.particles) { p.x += p.vx; p.y += p.vy; p.vy += p.g; p.rot += p.vr; p.life--; }
    this.particles = this.particles.filter((p) => p.life > 0 && p.y < H + 40);
    for (const p of this.popups) { p.y -= 0.9; p.life--; }
    this.popups = this.popups.filter((p) => p.life > 0);
    this.shake *= 0.9;
  }

  private updatePhase() {
    const ph = this.physics;
    if (ph.pigsAlive() === 0) {
      if (++this.winTimer > 80) this.win();
      return;
    }
    if (this.phase === 'flying') {
      if (ph.birds().length === 0) { this.phase = 'settling'; this.settleTimer = 0; }
    } else if (this.phase === 'settling') {
      this.settleTimer++;
      if ((this.settleTimer > 40 && ph.isCalm()) || this.settleTimer > 420) {
        if (this.queue.length > 0) { this.phase = 'reload'; this.reloadTimer = 0; }
        else this.lose();
      }
    } else if (this.phase === 'reload') {
      if (++this.reloadTimer > 28) this.phase = 'ready';
    }
  }

  /* ----------------------------------------------------------------- input */
  private rect() { return this.canvas.getBoundingClientRect(); }
  private setMouse(e: PointerEvent) {
    const r = this.rect();
    this.mouse.x = ((e.clientX - r.left) / r.width) * W;
    this.mouse.y = ((e.clientY - r.top) / r.height) * H;
  }
  private onPointerDown = (e: PointerEvent) => {
    sfx.unlock();
    this.setMouse(e);
    this.mouse.down = true;
    try { this.canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  };
  private onPointerMove = (e: PointerEvent) => this.setMouse(e);
  private onPointerUp = () => { this.mouse.down = false; };
  private onKey = (e: KeyboardEvent) => {
    if (e.code === 'Space') { e.preventDefault(); this.activate(); }
    else if (e.code === 'KeyP' || e.code === 'Escape') { if (this.status === 'playing' || this.status === 'paused') this.togglePause(); }
    else if (e.code === 'KeyR' && (this.status === 'playing' || this.status === 'paused')) this.restart();
  };
  private onVisibility = () => { if (document.hidden) this.pause(); };

  private birdRest(): Pt {
    if (this.phase === 'reload') {
      const t = Math.min(1, this.reloadTimer / 28), e = t * t * (3 - 2 * t);
      const from = this.queueSlot(0);
      return { x: from.x + (SLING.x - from.x) * e, y: from.y + (SLING.y - from.y) * e - Math.sin(t * Math.PI) * 70 };
    }
    return SLING;
  }
  private queueSlot(i: number): Pt {
    const kind = this.queue[i];
    return { x: Math.max(40, SLING.x - 80 - i * 46), y: GROUND_Y - BIRD_STATS[kind].r };
  }

  private pollHand(now: number) {
    const v = this.video, tr = this.tracker, h = this.hand;
    if (!v || !tr || v.readyState < 2 || !v.videoWidth) return;
    if (v.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = v.currentTime;
      let lm: Pt[] | null = null;
      try { lm = tr.detect(v, now); } catch (err) { console.warn('detect failed', err); }
      if (lm) {
        const g = analyzePinch(lm, v.videoWidth, v.videoHeight);
        const target = this.toGame(g.point);
        h.pt = h.present ? { x: h.pt.x + (target.x - h.pt.x) * 0.65, y: h.pt.y + (target.y - h.pt.y) * 0.65 } : target;
        h.pts = lm.map((p) => this.toGame(p));
        h.ratio = g.ratio;
        h.lastSeen = now;
        h.present = true;
        if (!h.pinching && g.ratio < PINCH_ON) h.pinching = true;
        else if (h.pinching && g.ratio > PINCH_OFF) h.pinching = false;
      }
    }
    const lost = now - h.lastSeen;
    if (h.present && lost > 250) h.pinching = false; // short dropouts keep a held bird
    if (h.present && lost > 500) h.present = false;
  }

  /** Normalised video coords -> game coords (mirrored, matches drawVideo's "cover" crop). */
  private toGame(p: Pt): Pt {
    const v = this.video!;
    const vw = v.videoWidth, vh = v.videoHeight;
    const s = Math.max(W / vw, H / vh);
    const ox = (W - vw * s) / 2, oy = (H - vh * s) / 2;
    return { x: W - (ox + p.x * vw * s), y: oy + p.y * vh * s };
  }

  private cancelAim() {
    if (this.phase === 'aiming') this.phase = 'ready';
    this.pull = { ...SLING };
    this.grabSource = null;
  }

  private handleInput(dt: number) {
    void dt;
    let ptr: { x: number; y: number; down: boolean; source: 'mouse' | 'hand' } | null = null;
    if (this.mouse.down) ptr = { x: this.mouse.x, y: this.mouse.y, down: true, source: 'mouse' };
    else if (this.hand.present && this.hand.pinching) ptr = { ...this.hand.pt, down: true, source: 'hand' };
    const down = !!ptr;
    const rising = down && !this.prevDown;
    this.prevDown = down;
    if (this.status !== 'playing') return;
    if (!down) this.canGrab = true;

    if (this.phase === 'ready') {
      const rest = SLING;
      if (ptr && this.canGrab && Math.hypot(ptr.x - rest.x, ptr.y - rest.y) < GRAB_RADIUS) {
        this.phase = 'aiming';
        this.grabSource = ptr.source;
        sfx.stretch();
      }
    }
    if (this.phase === 'aiming') {
      if (ptr && ptr.source === this.grabSource) {
        let dx = ptr.x - SLING.x, dy = ptr.y - SLING.y;
        const len = Math.hypot(dx, dy);
        if (len > MAX_PULL) { dx = (dx / len) * MAX_PULL; dy = (dy / len) * MAX_PULL; }
        const r = BIRD_STATS[this.queue[0]].r;
        this.pull = { x: SLING.x + dx, y: Math.min(SLING.y + dy, GROUND_Y - r - 2) };
      } else {
        this.release();
      }
      return;
    }
    if (this.phase === 'flying' && rising) this.activate();
  }

  private release() {
    const dx = SLING.x - this.pull.x, dy = SLING.y - this.pull.y;
    const len = Math.hypot(dx, dy);
    this.grabSource = null;
    this.canGrab = false;
    if (len < MIN_PULL) { this.cancelAim(); return; }
    const kind = this.queue.shift()!;
    this.physics.launchBird(kind, this.pull.x, this.pull.y, dx * LAUNCH_K, dy * LAUNCH_K);
    sfx.launch();
    this.burst('smoke', this.pull.x, this.pull.y, 4, ['#fff'], 1.5, 8);
    this.shots++;
    this.pull = { ...SLING };
    this.phase = 'flying';
  }

  private activate() {
    if (this.status === 'playing' && this.phase === 'flying') {
      if (this.physics.activate()) this.canGrab = false;
    }
  }

  /* ---------------------------------------------------------------- render */
  private handStatus(): HandStatus {
    if (this.camera === 'off' || this.camera === 'error') return 'off';
    if (this.camera === 'loading') return 'loading';
    if (!this.hand.present) return 'searching';
    return this.hand.pinching ? 'pinching' : 'tracking';
  }

  private render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    if (this.shake > 0.3) ctx.translate((Math.random() - 0.5) * this.shake * 2, (Math.random() - 0.5) * this.shake * 2);

    if (this.video && this.showVideo && this.video.readyState >= 2) drawVideo(ctx, this.video);
    else drawSky(ctx, this.time);
    drawGround(ctx);

    const aiming = this.phase === 'aiming';
    const slingBird = this.phase === 'ready' || aiming || this.phase === 'reload';
    const pouch: Pt = aiming ? this.pull : this.phase === 'reload' ? SLING : { x: SLING.x, y: SLING.y + 2 };

    drawSlingBack(ctx, pouch);

    // waiting birds
    this.queue.forEach((kind, i) => {
      if (i === 0 && slingBird) return;
      const s = this.queueSlot(i);
      drawBird(ctx, kind, s.x, s.y, BIRD_STATS[kind].r);
    });
    if (slingBird && this.queue.length) {
      const k = this.queue[0], r = BIRD_STATS[k].r;
      if (aiming) {
        const ang = Math.atan2(SLING.y - this.pull.y, SLING.x - this.pull.x);
        drawBird(ctx, k, this.pull.x, this.pull.y, r, ang * 0.5);
      } else {
        const p = this.birdRest();
        drawBird(ctx, k, p.x, p.y, r);
      }
    }
    drawSlingFront(ctx, pouch);

    // tutorial ring
    if (this.phase === 'ready' && this.shots < 2 && this.status === 'playing') {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 0.006);
      ctx.strokeStyle = `rgba(255,255,255,${0.4 + pulse * 0.5})`;
      ctx.lineWidth = 4; ctx.setLineDash([10, 8]);
      ctx.beginPath(); ctx.arc(SLING.x, SLING.y, 56 + pulse * 8, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '800 22px "Trebuchet MS", system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.lineWidth = 5; ctx.strokeStyle = '#1a2a4a'; ctx.strokeText('Pinch here, pull back', SLING.x, SLING.y - 90);
      ctx.fillStyle = '#fff'; ctx.fillText('Pinch here, pull back', SLING.x, SLING.y - 90);
    }

    // trajectory
    if (aiming) {
      const v = { x: (SLING.x - this.pull.x) * LAUNCH_K, y: (SLING.y - this.pull.y) * LAUNCH_K };
      drawTrajectory(ctx, predictPath(this.pull.x, this.pull.y, v.x, v.y, this.physics.gravityStep));
    }

    // world bodies
    for (const e of this.physics.entities.values()) {
      if (e.kind === 'block') drawBlock(ctx, e);
    }
    for (const e of this.physics.entities.values()) {
      if (e.kind === 'pig') drawPig(ctx, e, this.time);
      else if (e.kind === 'bird') drawBird(ctx, e.birdKind!, e.body.position.x, e.body.position.y, e.r, e.body.angle);
    }

    drawParticles(ctx, this.particles);
    drawPopups(ctx, this.popups);
    ctx.restore();

    if (this.hand.present && this.camera === 'ready') {
      drawHand(ctx, this.hand.pts, HAND_CONNECTIONS, this.hand.pinching, this.hand.pt, THUMB_TIP, INDEX_TIP);
    }
  }

  /* -------------------------------------------------------------- snapshot */
  private snapshot(): Snapshot {
    const def = LEVELS[this.levelIndex];
    return {
      status: this.status,
      level: this.levelIndex,
      levelName: def.name,
      levelHint: def.hint,
      totalLevels: LEVELS.length,
      score: this.score,
      queue: [...this.queue],
      pigsLeft: this.physics.pigsAlive(),
      pigsTotal: this.pigsTotal,
      stars: this.stars,
      bonus: this.bonus,
      progress: { unlocked: this.progress.unlocked, stars: [...this.progress.stars], best: [...this.progress.best] },
      camera: this.camera,
      cameraError: this.cameraError,
      hand: this.handStatus(),
      muted: this.muted,
      showVideo: this.showVideo,
      hasNext: this.levelIndex + 1 < LEVELS.length,
    };
  }

  private emit() {
    const s = this.snapshot();
    const key = JSON.stringify(s);
    if (key !== this.lastKey) { this.lastKey = key; this.onChange(s); }
  }
}
