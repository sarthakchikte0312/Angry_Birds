import Matter from 'matter-js';
import { GROUND_Y, H, STEP, W } from './constants';
import type { BirdKind, Material, Pt, Spec } from './types';

const { Engine, Composite, Bodies, Body, Events, Vector } = Matter;

export const MATERIALS: Record<Material, { density: number; hp: number; friction: number; restitution: number; score: number }> = {
  wood: { density: 0.0016, hp: 60, friction: 0.6, restitution: 0.12, score: 100 },
  glass: { density: 0.0011, hp: 24, friction: 0.3, restitution: 0.08, score: 75 },
  stone: { density: 0.004, hp: 180, friction: 0.7, restitution: 0.05, score: 200 },
};

export const BIRD_STATS: Record<BirdKind, { r: number; density: number }> = {
  red: { r: 19, density: 0.004 },
  blue: { r: 13, density: 0.004 },
  yellow: { r: 17, density: 0.004 },
  bomb: { r: 23, density: 0.0055 },
};

export const PIG_SCORE = 1000;
const STATIC_MASS = 5; // effective mass of the ground when computing impact damage
const MASS_CAP = 9;
const DMG_THRESHOLD = 3.5;
const DMG_FACTOR = 2.8;
const BLAST_RADIUS = 150;

export type EntityKind = 'block' | 'pig' | 'bird';
export interface Entity {
  id: number;
  kind: EntityKind;
  body: Matter.Body;
  hp: number;
  maxHp: number;
  w: number;
  h: number;
  r: number;
  score: number;
  material?: Material;
  birdKind?: BirdKind;
  age: number;
  still: number;
  used: boolean; // special ability already used
  fuse: number; // bomb timer, -1 = not armed
  flash: number;
  dead: boolean;
}

export type ImpactKind = Material | 'pig' | 'bird';
export interface PhysicsEvents {
  onImpact?(kind: ImpactKind, strength: number, pos: Pt): void;
  onBreak?(e: Entity): void;
  onExplode?(x: number, y: number, r: number): void;
  onBirdGone?(e: Entity, reason: 'stopped' | 'out' | 'exploded'): void;
  onAbility?(kind: BirdKind, pos: Pt): void;
}

/** Trajectory preview using the same integration Matter uses (v += g; p += v per step). */
export function predictPath(x: number, y: number, vx: number, vy: number, g: number, maxPts = 36, every = 3): Pt[] {
  const pts: Pt[] = [];
  let px = x, py = y, svy = vy;
  for (let i = 1; i <= maxPts * every; i++) {
    svy += g;
    px += vx;
    py += svy;
    if (i % every === 0) pts.push({ x: px, y: py });
    if (py > GROUND_Y - 4 || px > W + 50) break;
  }
  return pts;
}

export class PhysicsWorld {
  engine = Engine.create({ positionIterations: 10, velocityIterations: 8, constraintIterations: 2 });
  entities = new Map<number, Entity>();
  damageOn = false;
  maxScore = 0;
  readonly gravityStep: number;
  private dying: Entity[] = [];

  constructor(private ev: PhysicsEvents = {}) {
    this.engine.gravity.y = 1;
    this.gravityStep = this.engine.gravity.y * this.engine.gravity.scale * STEP * STEP;
    const ground = Bodies.rectangle(W / 2, GROUND_Y + 100, 6000, 200, {
      isStatic: true, friction: 1, restitution: 0.05, label: 'ground',
    });
    Composite.add(this.engine.world, ground);
    Events.on(this.engine, 'collisionStart', (e) => {
      for (const p of e.pairs) this.onPair(p.bodyA, p.bodyB);
    });
  }

  /** Build the level, let it settle without damage, then arm damage. */
  load(specs: Spec[]) {
    for (const s of specs) {
      if (s.type === 'block') {
        const m = MATERIALS[s.material];
        const body = Bodies.rectangle(s.x, s.y, s.w, s.h, {
          density: m.density, friction: m.friction, frictionStatic: 0.9, restitution: m.restitution,
        });
        this.register({ kind: 'block', body, hp: m.hp, w: s.w, h: s.h, r: 0, score: m.score, material: s.material });
        this.maxScore += m.score;
      } else {
        const body = Bodies.circle(s.x, s.y, s.r, { density: 0.0012, friction: 0.6, restitution: 0.15 });
        this.register({ kind: 'pig', body, hp: s.hp, w: s.r * 2, h: s.r * 2, r: s.r, score: PIG_SCORE });
        this.maxScore += PIG_SCORE;
      }
    }
    for (let i = 0; i < 120; i++) Engine.update(this.engine, STEP);
    for (const e of this.entities.values()) {
      Body.setVelocity(e.body, { x: 0, y: 0 });
      Body.setAngularVelocity(e.body, 0);
    }
    this.damageOn = true;
  }

  private register(p: Partial<Entity> & Pick<Entity, 'kind' | 'body' | 'hp' | 'w' | 'h' | 'r' | 'score'>): Entity {
    const e: Entity = {
      id: p.body.id, maxHp: p.hp, age: 0, still: 0, used: false, fuse: -1, flash: 0, dead: false, ...p,
    };
    this.entities.set(e.id, e);
    Composite.add(this.engine.world, e.body);
    return e;
  }

  pigCount() { let n = 0; for (const e of this.entities.values()) if (e.kind === 'pig') n++; return n; }
  pigsAlive() { let n = 0; for (const e of this.entities.values()) if (e.kind === 'pig' && !e.dead) n++; return n; }
  birds() { return [...this.entities.values()].filter((e) => e.kind === 'bird'); }

  /** True when no structure body is moving noticeably. */
  isCalm() {
    for (const e of this.entities.values()) {
      if (e.kind !== 'bird' && Vector.magnitude(e.body.velocity) > 0.5) return false;
    }
    return true;
  }

  launchBird(kind: BirdKind, x: number, y: number, vx: number, vy: number) {
    return this.addBird(kind, x, y, vx, vy);
  }

  private addBird(kind: BirdKind, x: number, y: number, vx: number, vy: number, radius?: number) {
    const st = BIRD_STATS[kind];
    const r = radius ?? st.r;
    const body = Bodies.circle(x, y, r, {
      density: st.density, restitution: 0.3, friction: 0.8, frictionAir: 0,
      collisionFilter: { group: -1 }, // birds never collide with each other
    });
    Body.setVelocity(body, { x: vx, y: vy });
    return this.register({ kind: 'bird', body, hp: 1, w: r * 2, h: r * 2, r, score: 0, birdKind: kind });
  }

  /** Trigger the special ability of every in-flight bird. Returns true if anything happened. */
  activate(): boolean {
    let any = false;
    for (const e of this.birds()) {
      if (e.used || e.dead) continue;
      e.used = true;
      any = true;
      const b = e.body;
      const pos = { x: b.position.x, y: b.position.y };
      this.ev.onAbility?.(e.birdKind!, pos);
      if (e.birdKind === 'yellow') {
        Body.setVelocity(b, Vector.mult(b.velocity, 1.9));
      } else if (e.birdKind === 'blue') {
        const sp = Vector.magnitude(b.velocity);
        const ang = Math.atan2(b.velocity.y, b.velocity.x);
        for (const d of [-0.22, 0.22]) {
          const c = this.addBird('blue', pos.x, pos.y + d * 40, Math.cos(ang + d) * sp, Math.sin(ang + d) * sp, 11);
          c.used = true;
        }
      } else if (e.birdKind === 'bomb') {
        this.explode(e);
      }
    }
    return any;
  }

  private explode(e: Entity) {
    const { x, y } = e.body.position;
    for (const o of this.entities.values()) {
      if (o === e || o.kind === 'bird' || o.dead) continue;
      const dx = o.body.position.x - x, dy = o.body.position.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > BLAST_RADIUS) continue;
      const f = 1 - d / BLAST_RADIUS;
      o.hp -= 260 * f;
      o.flash = 8;
      if (o.hp <= 0) { o.dead = true; this.dying.push(o); }
      else Body.setVelocity(o.body, Vector.add(o.body.velocity, { x: (dx / d) * f * 14, y: (dy / d) * f * 14 - 2 }));
    }
    this.removeBird(e, 'exploded');
    this.ev.onExplode?.(x, y, BLAST_RADIUS);
  }

  private onPair(a: Matter.Body, b: Matter.Body) {
    if (!this.damageOn) return;
    const ea = this.entities.get(a.id), eb = this.entities.get(b.id);
    if (!ea && !eb) return;
    const rel = Vector.magnitude(Vector.sub(a.velocity, b.velocity));
    if (rel < 1) return;
    const ma = a.isStatic ? STATIC_MASS : Math.min(a.mass, MASS_CAP);
    const mb = b.isStatic ? STATIC_MASS : Math.min(b.mass, MASS_CAP);
    if (ea) this.hurt(ea, rel, mb);
    if (eb) this.hurt(eb, rel, ma);
    for (const e of [ea, eb]) if (e && e.birdKind === 'bomb' && e.fuse < 0 && rel > 2.5) e.fuse = 40;
    const loud = [ea, eb].find((e) => e && e.kind !== 'bird') ?? ea ?? eb!;
    const kind: ImpactKind = loud.kind === 'block' ? loud.material! : loud.kind === 'pig' ? 'pig' : 'bird';
    this.ev.onImpact?.(kind, Math.min(1, rel / 16), { x: a.position.x, y: a.position.y });
  }

  private hurt(e: Entity, rel: number, otherMass: number) {
    if (e.kind === 'bird' || e.dead) return;
    const d = Math.max(0, rel - DMG_THRESHOLD) * otherMass * DMG_FACTOR * (e.kind === 'pig' ? 1.6 : 1);
    if (d < 1) return;
    e.hp -= d;
    e.flash = 8;
    if (e.hp <= 0) { e.dead = true; this.dying.push(e); }
  }

  step() {
    Engine.update(this.engine, STEP);
    for (const e of Array.from(this.entities.values())) {
      if (e.dead) continue;
      const p = e.body.position;
      if (e.kind === 'bird') this.updateBird(e);
      else if (p.y > H + 120 || p.x > W + 300 || p.x < -300) {
        if (e.kind === 'pig') { e.dead = true; this.dying.push(e); }
        else this.drop(e);
      }
      if (e.flash > 0) e.flash--;
    }
    const d = this.dying;
    this.dying = [];
    for (const e of d) { this.drop(e); this.ev.onBreak?.(e); }
  }

  private updateBird(e: Entity) {
    e.age++;
    const b = e.body;
    const sp = Vector.magnitude(b.velocity);
    if (b.position.y + e.r >= GROUND_Y - 2) {
      Body.setVelocity(b, { x: b.velocity.x * 0.985, y: b.velocity.y });
      Body.setAngularVelocity(b, b.angularVelocity * 0.96);
    }
    if (e.fuse > 0 && --e.fuse === 0) { this.explode(e); return; }
    e.still = sp < 0.4 ? e.still + 1 : 0;
    const out = b.position.x > W + 150 || b.position.x < -150 || b.position.y > H + 150;
    if (out) this.removeBird(e, 'out');
    else if ((e.still > 50 && e.age > 30) || e.age > 840) {
      if (e.birdKind === 'bomb') this.explode(e);
      else this.removeBird(e, 'stopped');
    }
  }

  private removeBird(e: Entity, reason: 'stopped' | 'out' | 'exploded') {
    if (!this.entities.has(e.id)) return;
    this.drop(e);
    this.ev.onBirdGone?.(e, reason);
  }

  private drop(e: Entity) {
    Composite.remove(this.engine.world, e.body);
    this.entities.delete(e.id);
  }
}
