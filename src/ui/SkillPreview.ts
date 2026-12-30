import type Phaser from 'phaser';
import type { Stats } from '../core/types';
import {
  BASE_STATS,
  HEX_DURATION,
  HIDE_DMG,
  HEX_MAX_STACKS,
  HEX_PER_STACK,
  LEGION_DMG,
  LEGION_MINIONS,
  MARK_CHANCE,
  MARK_CRIT_BONUS,
  type HeroDef,
  type PassiveDef,
} from '../data/heroes';
import { AIM_RANGE, limitCast, type Cast } from '../data/limits';
import type { SkillDef, SkillStats } from '../data/skills';
import { t } from '../i18n';

/**
 * จอตัวอย่างการโจมตีในหน้าเลือกฮีโร่ — จำลองสกิลจริงบน canvas 2D ขนาดเล็ก
 * ใช้ texture เดียวกับในเกม และกติกาดาเมจ/คริ/คำสาป/ตรา เหมือน GameScene
 * (โค้ดเล็งเป้าเลียนแบบ SkillSystem แบบย่อ ไม่ได้ใช้ Phaser เพื่อไม่ต้องสร้างซีนที่สอง)
 */

export interface PreviewConfig {
  hero: HeroDef;
  /** ความสามารถติดตัวและ texture ที่ผู้เล่นเลือกไว้ */
  passive: PassiveDef;
  heroTex: string;
  skill: SkillDef;
  /** 1..5 = เลเวล, 6 = ร่างปลุกพลัง */
  level: number;
  /** บิลด์จริงกลางรอบ (หน้าต่างเลเวลอัป): ใช้แทนตารางเลเวลและค่าพลังตั้งต้นของฮีโร่ */
  build?: PreviewBuild;
  /** สัดส่วนสูง/กว้างของจอ (ค่าเริ่มต้น 0.6) */
  aspect?: number;
}

export interface PreviewBuild {
  /** ค่าที่ใช้จริงในสนาม — รวมกิ่งที่เลือกไว้ โบนัสจำนวน และเพดาน */
  cast: Cast;
  evolved: boolean;
  /** ค่าพลังของผู้เล่น — รวมไอเทมและพร */
  stats: Stats;
  /** ตัวคูณดาเมจของสิ่งที่อัญเชิญ */
  summonMul: number;
}

const VIEW_W = 520; // ความกว้างโลกที่มองเห็น (หน่วยเดียวกับในเกม)
const ASPECT = 0.6;
const ENEMY_N = 9;
const ENEMY_HP = 60;
const ENEMY_SPEED = 34;
const ENEMY_TEX = ['en_zombie', 'en_bat', 'en_skeleton', 'en_ghost', 'en_zombie'];
const PROJ_TEX: Record<string, string> = {
  bolt: 'pr_bolt',
  fan: 'pr_dagger',
  lance: 'pr_lance',
  boomerang: 'pr_scythe',
  homing: 'pr_wisp',
  familiar: 'pr_bolt',
  toss: 'coin',
};

/** ของที่สกิลสายอัญเชิญ/วางกับดักทิ้งไว้ในสนาม */
interface PMinion {
  x: number;
  y: number;
  atk: number;
  punch: number;
  left: boolean;
}
interface PTotem {
  x: number;
  y: number;
  r: number;
  life: number;
  t: number;
}
interface PPatch {
  x: number;
  y: number;
  r: number;
  life: number;
  max: number;
}
interface PMine {
  x: number;
  y: number;
  r: number;
  life: number;
  arm: number;
}
interface PBell {
  x: number;
  y: number;
  r: number;
  life: number;
  t: number;
}
interface PShade {
  x: number;
  y: number;
  r: number;
  arm: number;
  left: number;
  fade: number;
}
interface PLob {
  x0: number;
  y0: number;
  x: number;
  y: number;
  t: number;
  time: number;
  land: () => void;
}

interface PEnemy {
  id: number;
  alive: boolean;
  respawn: number;
  x: number;
  y: number;
  kx: number;
  ky: number;
  hp: number;
  tex: string;
  flash: number;
  hex: number;
  hexT: number;
  marked: boolean;
  slowT: number;
  hitCd: Map<string, number>;
}

interface PProj {
  tex: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
  life: number;
  pierce: number;
  radius: number;
  scale: number;
  mode: 'straight' | 'boomerang' | 'homing';
  spin: number;
  rot: number;
  dist: number;
  maxDist: number;
  returning: boolean;
  target: PEnemy | null;
  hit: Set<number>;
  /** เด้งไปหาศัตรูตัวถัดไปได้อีกกี่ครั้ง (เหรียญส่งวิญญาณ) */
  bounces: number;
}

type PFx =
  | { kind: 'ring'; x: number; y: number; r: number; t: number; life: number }
  | { kind: 'bolt'; pts: { x: number; y: number }[]; t: number; life: number }
  | { kind: 'beam'; x: number; y: number; t: number; life: number }
  | { kind: 'glow'; x: number; y: number; r: number; t: number; life: number }
  | { kind: 'slash'; x: number; y: number; r: number; dir: number; span: number; t: number; life: number }
  | { kind: 'spark'; x: number; y: number; vx: number; vy: number; t: number; life: number; color: string };

interface PNum {
  x: number;
  y: number;
  t: number;
  text: string;
  crit: boolean;
}

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class SkillPreview {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private raf = 0;
  private last = 0;
  private cfg!: PreviewConfig;
  private readonly imgs = new Map<string, HTMLImageElement>();
  private readonly tinted = new Map<string, HTMLCanvasElement>();

  // สถานะจำลอง
  private now = 0;
  private stats: Stats = { ...BASE_STATS };
  private st!: SkillStats;
  /** ขนาดจริง (รวมค่าพลังของฮีโร่และเพดาน) */
  private area = 1;
  private evolved = false;
  private facing = 0;
  private punch = 0;
  private timer = 0.3;
  private nextId = 1;
  private kills = 0;
  private enemies: PEnemy[] = [];
  private projs: PProj[] = [];
  private fx: PFx[] = [];
  private nums: PNum[] = [];
  private dmgLog: { t: number; d: number }[] = [];
  private delays: { t: number; fn: () => void }[] = [];
  private auraTick = 0;
  /** ตำแหน่งฮีโร่: อยู่กลางจอเสมอ ยกเว้นสกิลทางเพลิงที่ต้องเดินจึงจะทำงาน (เดินวนเป็นวง) */
  private hx = 0;
  private hy = 0;
  private minions: PMinion[] = [];
  private famT: number[] = [];
  private totems: PTotem[] = [];
  private patches: PPatch[] = [];
  private mines: PMine[] = [];
  private bells: PBell[] = [];
  private shades: PShade[] = [];
  private lobs: PLob[] = [];
  private trailX = 0;
  private trailY = 0;
  private aspect = ASPECT;
  private halfW = VIEW_W / 2;
  private halfH = (VIEW_W * ASPECT) / 2;

  constructor(private readonly game: Phaser.Game) {}

  mount(canvas: HTMLCanvasElement, cfg: PreviewConfig): void {
    this.stop();
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.cfg = cfg;
    this.aspect = cfg.aspect ?? ASPECT;
    this.halfH = (VIEW_W * this.aspect) / 2;
    const cssW = canvas.clientWidth || 440;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssW * this.aspect * dpr);
    this.reset();
    this.last = performance.now();
    const loop = (ts: number) => {
      if (!this.canvas?.isConnected) return this.stop();
      const dt = Math.min(0.05, Math.max(0, ts - this.last) / 1000);
      this.last = ts;
      this.step(dt);
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop(): void {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.canvas = null;
    this.ctx = null;
  }

  // ═══════════════════════════ setup ═══════════════════════════
  private reset(): void {
    const { hero, passive, skill, level, build } = this.cfg;
    this.stats = build ? build.stats : { ...BASE_STATS, ...hero.stats };
    if (!build) this.stats.projectiles += passive.mods?.projectiles ?? 0;
    this.evolved = build ? build.evolved : level > 5;
    const bonus = skill.kind === 'summon' ? (passive.id === 'legion' ? LEGION_MINIONS : 0) : skill.kind === 'projectile' ? this.stats.projectiles : 0;
    const cast = build?.cast ?? limitCast(skill.behaviour, this.evolved ? skill.evolved : skill.levels[Math.max(0, Math.min(4, level - 1))], bonus, this.stats.area);
    this.st = cast.st;
    this.area = cast.area;
    this.now = 0;
    this.facing = 0;
    this.punch = 0;
    this.timer = 0.4;
    this.kills = 0;
    this.enemies = [];
    this.projs = [];
    this.fx = [];
    this.nums = [];
    this.dmgLog = [];
    this.delays = [];
    this.auraTick = 0.2;
    this.hx = this.hy = this.trailX = this.trailY = 0;
    this.minions = [];
    this.famT = [];
    this.totems = [];
    this.patches = [];
    this.mines = [];
    this.bells = [];
    this.shades = [];
    this.lobs = [];
    for (let i = 0; i < ENEMY_N; i++) {
      const e = this.makeEnemy();
      // เริ่มแบบกระจายระยะ ให้เห็นการยิงตั้งแต่วินาทีแรก
      const a = (i / ENEMY_N) * Math.PI * 2 + Math.random() * 0.4;
      const d = 110 + Math.random() * 150;
      e.x = Math.cos(a) * d;
      e.y = Math.sin(a) * d * 0.75;
      this.enemies.push(e);
    }
  }

  private makeEnemy(): PEnemy {
    const e: PEnemy = {
      id: this.nextId++,
      alive: true,
      respawn: 0,
      x: 0,
      y: 0,
      kx: 0,
      ky: 0,
      hp: ENEMY_HP,
      tex: ENEMY_TEX[Math.floor(Math.random() * ENEMY_TEX.length)],
      flash: 0,
      hex: 0,
      hexT: 0,
      marked: false,
      slowT: 0,
      hitCd: new Map(),
    };
    this.placeAtEdge(e);
    return e;
  }

  private placeAtEdge(e: PEnemy): void {
    const a = Math.random() * Math.PI * 2;
    const k = 1 / Math.max(Math.abs(Math.cos(a)) / (this.halfW + 24), Math.abs(Math.sin(a)) / (this.halfH + 24));
    e.x = Math.cos(a) * k;
    e.y = Math.sin(a) * k;
  }

  // ═══════════════════════════ simulation ═══════════════════════════
  private step(dt: number): void {
    this.now += dt;
    const now = this.now;

    for (let i = this.delays.length - 1; i >= 0; i--) {
      if (now >= this.delays[i].t) {
        const fn = this.delays[i].fn;
        this.delays.splice(i, 1);
        fn();
      }
    }

    // ศัตรูเดินเข้าหา (หยุดห่างฮีโร่เล็กน้อย — จอตัวอย่างฮีโร่ไม่โดนตี)
    for (const e of this.enemies) {
      if (!e.alive) {
        e.respawn -= dt;
        if (e.respawn <= 0) {
          Object.assign(e, this.makeEnemy(), { id: e.id });
        }
        continue;
      }
      const ex = e.x - this.hx;
      const ey = e.y - this.hy;
      const d = Math.hypot(ex, ey) || 1;
      const slow = e.slowT > 0 ? 0.6 : 1;
      if (d > 34) {
        e.x -= (ex / d) * ENEMY_SPEED * slow * dt;
        e.y -= (ey / d) * ENEMY_SPEED * slow * dt;
      }
      e.x += e.kx * dt * 8;
      e.y += e.ky * dt * 8;
      e.kx *= 1 - Math.min(1, dt * 8);
      e.ky *= 1 - Math.min(1, dt * 8);
      e.flash -= dt;
      e.slowT -= dt;
      if (e.hexT > 0 && (e.hexT -= dt) <= 0) e.hex = 0;
    }
    // ดันกันไม่ให้ซ้อน
    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < this.enemies.length; j++) {
        const b = this.enemies[j];
        if (!b.alive) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0 && d2 < 26 * 26) {
          const d = Math.sqrt(d2);
          const push = ((26 - d) / d) * 0.5;
          a.x -= dx * push;
          a.y -= dy * push;
          b.x += dx * push;
          b.y += dy * push;
        }
      }
    }

    // หันหน้าเข้าหาศัตรูที่ใกล้ที่สุด (แทนการเดินของผู้เล่น)
    const near = this.nearest(0, 0, 9999, 1)[0];
    if (near) {
      const want = Math.atan2(near.y, near.x);
      const diff = wrap(want - this.facing);
      this.facing += Math.max(-5 * dt, Math.min(5 * dt, diff));
    }
    this.punch = Math.max(0, this.punch - dt * 4);

    // สกิล
    const b = this.cfg.skill.behaviour;
    if (b === 'orbit') this.updateOrbit();
    else if (b === 'aura') this.updateAura(dt);
    else if (b === 'minion') this.updateMinions(dt);
    else if (b === 'familiar') this.updateFamiliars(dt);
    else if (b === 'trail') this.updateTrail();
    else {
      this.timer -= dt;
      if (this.timer <= 0) {
        const fired = this.fire();
        this.timer = fired ? this.st.cooldown * this.stats.cooldown : 0.25;
        if (fired) this.punch = 1;
      }
    }

    this.updateProjectiles(dt);
    this.updateField(dt);

    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i];
      f.t += dt;
      if (f.kind === 'spark') {
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.vx *= 0.9;
        f.vy *= 0.9;
      }
      if (f.t >= f.life) this.fx.splice(i, 1);
    }
    for (let i = this.nums.length - 1; i >= 0; i--) {
      const n = this.nums[i];
      n.t += dt;
      n.y -= 28 * dt;
      if (n.t > 0.7) this.nums.splice(i, 1);
    }
    while (this.dmgLog.length && now - this.dmgLog[0].t > 4) this.dmgLog.shift();
  }

  private get count(): number {
    return this.st.count;
  }

  /** ตัวคูณดาเมจของสิ่งที่อัญเชิญ (พรสวรรค์ของฮีโร่สายอัญเชิญ) */
  private get summonMul(): number {
    if (this.cfg.build) return this.cfg.build.summonMul;
    return this.cfg.passive.id === 'legion' ? 1 + LEGION_DMG : 1;
  }

  private nearest(x: number, y: number, r: number, n: number): PEnemy[] {
    return this.enemies
      .filter((e) => e.alive && (e.x - x) ** 2 + (e.y - y) ** 2 <= r * r)
      .sort((a, b) => (a.x - x) ** 2 + (a.y - y) ** 2 - ((b.x - x) ** 2 + (b.y - y) ** 2))
      .slice(0, n);
  }

  private inRadius(x: number, y: number, r: number): PEnemy[] {
    return this.enemies.filter((e) => e.alive && (e.x - x) ** 2 + (e.y - y) ** 2 <= (r + 10) ** 2);
  }

  private shoot(angle: number, extra: Partial<PProj> = {}): void {
    const st = this.st;
    const area = this.area;
    this.projs.push({
      tex: PROJ_TEX[this.cfg.skill.behaviour],
      x: 0,
      y: 0,
      vx: Math.cos(angle) * st.speed,
      vy: Math.sin(angle) * st.speed,
      speed: st.speed,
      life: st.duration,
      pierce: st.pierce,
      radius: 7 * area,
      scale: area,
      mode: 'straight',
      spin: 0,
      rot: angle,
      dist: 0,
      maxDist: 0,
      returning: false,
      target: null,
      hit: new Set(),
      bounces: 0,
      ...extra,
    });
  }

  private fire(): boolean {
    const d = this.cfg.skill;
    const st = this.st;
    const n = this.count;
    const area = this.area;
    switch (d.behaviour) {
      case 'bolt': {
        const targets = this.nearest(0, 0, AIM_RANGE, n);
        if (!targets.length) return false;
        for (let i = 0; i < n; i++) {
          const tg = targets[i % targets.length];
          const spread = i >= targets.length ? (i - targets.length + 1) * 0.18 : 0;
          this.shoot(Math.atan2(tg.y, tg.x) + spread);
        }
        return true;
      }
      case 'fan': {
        const dirs = this.evolved && d.evoFlags?.backFan ? [this.facing, this.facing + Math.PI] : [this.facing];
        for (const dir of dirs) for (let i = 0; i < n; i++) this.shoot(dir + (i - (n - 1) / 2) * 0.16);
        return true;
      }
      case 'lance': {
        const tg = this.nearest(0, 0, AIM_RANGE, 1)[0];
        if (!tg) return false;
        const a0 = Math.atan2(tg.y, tg.x);
        for (let i = 0; i < n; i++) this.shoot(a0 + (i - (n - 1) / 2) * 0.22, { radius: 10 * area });
        return true;
      }
      case 'boomerang': {
        const tg = this.nearest(0, 0, AIM_RANGE, 1)[0];
        const a0 = tg ? Math.atan2(tg.y, tg.x) : this.facing;
        for (let i = 0; i < n; i++) {
          this.shoot(a0 + (i * Math.PI * 2) / n, { mode: 'boomerang', spin: 14, maxDist: 230 * area, radius: 15 * area, life: 5 });
        }
        return true;
      }
      case 'homing': {
        const targets = this.nearest(0, 0, AIM_RANGE, n);
        if (!targets.length) return false;
        for (let i = 0; i < n; i++) {
          this.shoot((i / n) * Math.PI * 2 + Math.random() * 0.5, { mode: 'homing', target: targets[i % targets.length] });
        }
        return true;
      }
      case 'chain': {
        const starts = this.nearest(0, 0, AIM_RANGE, n);
        if (!starts.length) return false;
        for (const start of starts) {
          const hit = new Set<number>();
          const pts = [{ x: 0, y: 0 }];
          let cur: PEnemy | undefined = start;
          for (let j = 0; j <= st.pierce && cur; j++) {
            hit.add(cur.id);
            pts.push({ x: cur.x, y: cur.y });
            const cx: number = cur.x;
            const cy: number = cur.y;
            this.damage(cur, st.damage);
            cur = this.nearest(cx, cy, 170 * area, 99).find((e) => !hit.has(e.id));
          }
          this.fx.push({ kind: 'bolt', pts: this.zigzag(pts), t: 0, life: 0.22 });
        }
        return true;
      }
      case 'nova': {
        const r = 150 * area;
        const pulse = () => {
          this.fx.push({ kind: 'ring', x: 0, y: 0, r, t: 0, life: 0.35 });
          for (const e of this.inRadius(0, 0, r)) this.damage(e, st.damage, 120, 0, 0);
        };
        pulse();
        if (this.evolved && d.evoFlags?.doublePulse) this.delays.push({ t: this.now + 0.35, fn: pulse });
        return true;
      }
      case 'smite': {
        const vis = this.enemies.filter((e) => e.alive && Math.abs(e.x) < this.halfW && Math.abs(e.y) < this.halfH);
        if (!vis.length) return false;
        const r = 55 * area;
        for (let i = 0; i < n && vis.length; i++) {
          const tg = vis.splice(Math.floor(Math.random() * vis.length), 1)[0];
          const x = tg.x;
          const y = tg.y;
          this.fx.push({ kind: 'beam', x, y, t: 0, life: 0.25 });
          this.delays.push({
            t: this.now + 0.12,
            fn: () => {
              this.fx.push({ kind: 'glow', x, y, r, t: 0, life: 0.3 });
              this.sparks(x, y, hex(d.color), 8);
              for (const e of this.inRadius(x, y, r)) this.damage(e, st.damage, 60, x, y);
            },
          });
        }
        return true;
      }
      case 'totem': {
        // ในเกมเสาปักตรงที่ยืน — ฮีโร่ในจอตัวอย่างไม่เดิน จึงปักเยื้องไปทางศัตรูให้เห็นวงของเสา
        const r = 95 * area;
        for (let i = 0; i < n; i++) {
          const a = this.facing + (i * Math.PI * 2) / n;
          const off = i === 0 ? 60 : 84;
          const x = Math.cos(a) * off;
          const y = Math.sin(a) * off * 0.8;
          if (this.totems.length >= 4) this.totems.shift();
          this.totems.push({ x, y, r, life: st.duration, t: 0.3 });
          this.fx.push({ kind: 'ring', x, y, r, t: 0, life: 0.3 });
        }
        return true;
      }
      case 'sweep': {
        if (!this.nearest(0, 0, 150 * area, 1).length) return false;
        const r = 100 * area;
        const cut = (dir: number, span: number) => {
          this.fx.push({ kind: 'slash', x: 0, y: 0, r, dir, span, t: 0, life: 0.2 });
          for (const e of this.inRadius(0, 0, r)) {
            if (e.x * e.x + e.y * e.y > 26 * 26 && Math.abs(wrap(Math.atan2(e.y, e.x) - dir)) > span / 2) continue;
            this.damage(e, st.damage, 150, 0, 0);
          }
        };
        if (this.evolved && d.evoFlags?.doublePulse) {
          cut(this.facing, Math.PI * 2);
          this.delays.push({ t: this.now + 0.22, fn: () => cut(this.facing, Math.PI * 2) });
        } else cut(this.facing, 2.3);
        return true;
      }
      case 'mine': {
        const r = 80 * area;
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2;
          const dist = 46 + Math.random() * 70;
          if (this.mines.length >= 10) this.mines.shift();
          this.mines.push({ x: Math.cos(a) * dist, y: Math.sin(a) * dist * 0.8, r, life: st.duration, arm: 0.4 });
        }
        return true;
      }
      case 'vortex': {
        const r = 110 * area;
        const cands = this.nearest(0, 0, AIM_RANGE, 8);
        if (!cands.length) return false;
        const scored = cands.map((e) => ({ x: e.x, y: e.y, n: this.inRadius(e.x, e.y, r).length })).sort((a, b2) => b2.n - a.n);
        const spots: { x: number; y: number }[] = [];
        for (const c of scored) {
          if (spots.length >= n) break;
          if (spots.every((q) => (q.x - c.x) ** 2 + (q.y - c.y) ** 2 > (r * 0.9) ** 2)) spots.push(c);
        }
        for (const q of spots) {
          if (this.bells.length >= 4) this.bells.shift();
          this.bells.push({ x: q.x, y: q.y, r, life: st.duration, t: 0.25 });
          this.fx.push({ kind: 'ring', x: q.x, y: q.y, r, t: 0, life: 0.3 });
        }
        return true;
      }
      case 'echo': {
        if (!this.nearest(0, 0, AIM_RANGE, 1).length) return false;
        // ในเกมเงาเกิดตรงที่ยืน — ฮีโร่ในจอตัวอย่างไม่เดิน จึงวางเงาเยื้องไปทางศัตรูให้เห็นวงฟัน
        const twice = this.evolved && !!d.evoFlags?.doublePulse;
        for (let i = 0; i < n; i++) {
          const a = this.facing + (i - (n - 1) / 2) * 1.1;
          const x = Math.cos(a) * 52;
          const y = Math.sin(a) * 52 * 0.8;
          this.delays.push({ t: this.now + i * 0.22, fn: () => this.shades.push({ x, y, r: 78 * area, arm: st.duration, left: twice ? 2 : 1, fade: 0 }) });
        }
        return true;
      }
      case 'toss': {
        const targets = this.nearest(0, 0, AIM_RANGE, n);
        if (!targets.length) return false;
        for (let i = 0; i < n; i++) {
          const tg = targets[i % targets.length];
          const spread = i >= targets.length ? (i - targets.length + 1) * 0.2 : 0;
          this.shoot(Math.atan2(tg.y, tg.x) + spread, { spin: 16, pierce: 0, bounces: st.pierce, scale: 1.2 * area });
        }
        return true;
      }
      case 'dice': {
        const targets = this.nearest(0, 0, AIM_RANGE, n);
        if (!targets.length) return false;
        const r = 70 * area;
        for (let i = 0; i < n; i++) {
          const tg = targets[i % targets.length];
          const jit = i >= targets.length ? 80 : 0;
          const x = tg.x + (Math.random() - 0.5) * jit;
          const y = tg.y + (Math.random() - 0.5) * jit;
          this.lobs.push({
            x0: 0, y0: 0, x, y, t: 0, time: 0.42,
            land: () => {
              const roll = () => 1 + Math.floor(Math.random() * 6);
              const face = this.evolved ? Math.max(roll(), roll()) : roll();
              this.fx.push({ kind: 'ring', x, y, r, t: 0, life: 0.3 }, { kind: 'glow', x, y, r, t: 0, life: 0.3 });
              this.sparks(x, y, hex(d.color), 4 + face * 2);
              this.nums.push({ x, y: y - 30, t: 0, text: `[${face}]`, crit: face === 6 });
              for (const e of this.inRadius(x, y, r)) {
                this.damage(e, st.damage * (0.5 + 0.25 * face), 70, x, y);
                if (face === 6) e.slowT = 1;
              }
            },
          });
        }
        return true;
      }
      default:
        return false;
    }
  }

  /** ลูกสมุน: เดินเข้าหาศัตรูที่ใกล้ฮีโร่ที่สุด (คนละตัว) แล้วฟันเป็นจังหวะ ไม่มีเป้าก็เดินวนรอบฮีโร่ */
  private updateMinions(dt: number): void {
    const n = this.count;
    while (this.minions.length < n) {
      const a = Math.random() * Math.PI * 2;
      this.minions.push({ x: Math.cos(a) * 40, y: Math.sin(a) * 40, atk: 0.3, punch: 0, left: false });
    }
    this.minions.length = n;
    const st = this.st;
    const size = st.area;
    const targets = this.nearest(0, 0, 300, n);
    this.minions.forEach((m, i) => {
      const tg = targets.length ? targets[i % targets.length] : null;
      const a = (i / n) * Math.PI * 2 + this.now * 0.4;
      const dx = (tg ? tg.x : Math.cos(a) * 46) - m.x;
      const dy = (tg ? tg.y : Math.sin(a) * 46) - m.y;
      const d = Math.hypot(dx, dy) || 1;
      const reach = tg ? 12 + 14 * size : 4;
      if (d > reach) {
        const step = Math.min(d - reach + 1, (st.speed || 185) * dt);
        m.x += (dx / d) * step;
        m.y += (dy / d) * step;
      }
      m.left = dx < 0;
      m.atk -= dt;
      m.punch = Math.max(0, m.punch - dt * 5);
      if (tg && d <= reach + 6 && m.atk <= 0) {
        m.atk = st.cooldown * this.stats.cooldown;
        m.punch = 1;
        this.damage(tg, st.damage * this.summonMul, this.evolved ? 90 : 30, m.x, m.y);
      }
    });
  }

  /** ตำแหน่งของภูตตนที่ i (ลอยวนข้างตัวฮีโร่) */
  private familiarPos(i: number, n: number): { x: number; y: number } {
    const a = this.now * 1.1 + (i * Math.PI * 2) / n;
    return { x: Math.cos(a) * 40, y: -6 + Math.sin(a) * 26 };
  }

  private updateFamiliars(dt: number): void {
    const n = this.count;
    while (this.famT.length < n) this.famT.push(0.3 + Math.random() * 0.5);
    this.famT.length = n;
    for (let i = 0; i < n; i++) {
      this.famT[i] -= dt;
      if (this.famT[i] > 0) continue;
      const { x, y } = this.familiarPos(i, n);
      const tg = this.nearest(x, y, AIM_RANGE, 1)[0];
      if (!tg) {
        this.famT[i] = 0.2;
        continue;
      }
      this.famT[i] = this.st.cooldown * this.stats.cooldown;
      this.shoot(Math.atan2(tg.y - y, tg.x - x), { x, y });
    }
  }

  /** ทางเพลิง: ฮีโร่เดินวนเป็นวง ทิ้งกองไฟไว้ตามรอยเท้า */
  private updateTrail(): void {
    const a = this.now * 1.15;
    this.hx = Math.cos(a) * 78;
    this.hy = Math.sin(a) * 52;
    this.facing = a + Math.PI / 2;
    const area = this.area;
    const gap = 26 * area;
    if ((this.hx - this.trailX) ** 2 + (this.hy - this.trailY) ** 2 >= gap * gap) {
      this.patches.push({ x: this.trailX, y: this.trailY, r: 24 * area, life: this.st.duration, max: this.st.duration });
      this.trailX = this.hx;
      this.trailY = this.hy;
    }
  }

  /** เสา / กองไฟ / กับดัก / ระฆัง / ร่างเงา / ของที่โยน ที่วางไว้ในสนาม */
  private updateField(dt: number): void {
    const st = this.st;
    for (let i = this.bells.length - 1; i >= 0; i--) {
      const b = this.bells[i];
      const inside = this.inRadius(b.x, b.y, b.r);
      if ((b.life -= dt) <= 0) {
        this.bells.splice(i, 1);
        this.fx.push({ kind: 'ring', x: b.x, y: b.y, r: b.r * 1.15, t: 0, life: 0.4 }, { kind: 'glow', x: b.x, y: b.y, r: b.r, t: 0, life: 0.3 });
        this.sparks(b.x, b.y, hex(this.cfg.skill.color), 10);
        for (const e of this.inRadius(b.x, b.y, b.r * 1.15)) {
          this.damage(e, st.damage * 4);
          if (this.evolved) e.slowT = 1;
        }
        continue;
      }
      for (const e of inside) {
        const dx = b.x - e.x;
        const dy = b.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 14) continue;
        e.x += (dx / d) * 70 * dt;
        e.y += (dy / d) * 70 * dt;
      }
      if ((b.t -= dt) > 0) continue;
      b.t = 0.4;
      for (const e of inside) this.damage(e, st.damage);
    }
    for (let i = this.shades.length - 1; i >= 0; i--) {
      const sh = this.shades[i];
      if (sh.left > 0) {
        if ((sh.arm -= dt) > 0) continue;
        this.fx.push({ kind: 'slash', x: sh.x, y: sh.y, r: sh.r, dir: 0, span: Math.PI * 2, t: 0, life: 0.2 });
        for (const e of this.inRadius(sh.x, sh.y, sh.r)) this.damage(e, st.damage, 110, sh.x, sh.y);
        sh.arm = 0.28;
        if (--sh.left <= 0) sh.fade = 0.25;
      } else if ((sh.fade -= dt) <= 0) this.shades.splice(i, 1);
    }
    for (let i = this.lobs.length - 1; i >= 0; i--) {
      const l = this.lobs[i];
      if ((l.t += dt) < l.time) continue;
      this.lobs.splice(i, 1);
      l.land();
    }
    for (let i = this.totems.length - 1; i >= 0; i--) {
      const tm = this.totems[i];
      if ((tm.life -= dt) <= 0) {
        this.totems.splice(i, 1);
        continue;
      }
      if ((tm.t -= dt) > 0) continue;
      tm.t = 0.7;
      const hit = this.inRadius(tm.x, tm.y, tm.r);
      for (const e of hit) {
        this.fx.push({ kind: 'bolt', pts: this.zigzag([{ x: tm.x, y: tm.y - 18 }, { x: e.x, y: e.y }]), t: 0, life: 0.18 });
        this.damage(e, st.damage * this.summonMul);
      }
    }
    for (let i = this.patches.length - 1; i >= 0; i--) {
      const pt = this.patches[i];
      if ((pt.life -= dt) <= 0) {
        this.patches.splice(i, 1);
        continue;
      }
      for (const e of this.inRadius(pt.x, pt.y, pt.r)) {
        if (this.now < (e.hitCd.get('patch') ?? 0)) continue;
        e.hitCd.set('patch', this.now + st.cooldown);
        this.damage(e, st.damage);
      }
    }
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const mn = this.mines[i];
      mn.life -= dt;
      mn.arm -= dt;
      if (mn.life > 0 && !(mn.arm <= 0 && this.inRadius(mn.x, mn.y, 12).length)) continue;
      this.mines.splice(i, 1);
      this.fx.push({ kind: 'ring', x: mn.x, y: mn.y, r: mn.r, t: 0, life: 0.3 }, { kind: 'glow', x: mn.x, y: mn.y, r: mn.r, t: 0, life: 0.3 });
      this.sparks(mn.x, mn.y, hex(this.cfg.skill.color), 8);
      for (const e of this.inRadius(mn.x, mn.y, mn.r)) this.damage(e, st.damage, 80, mn.x, mn.y);
    }
  }

  private updateOrbit(): void {
    const area = this.area;
    const n = this.count;
    const R = 72 * area;
    for (let i = 0; i < n; i++) {
      const a = this.now * this.st.speed + (i * Math.PI * 2) / n;
      const x = Math.cos(a) * R;
      const y = Math.sin(a) * R;
      for (const e of this.inRadius(x, y, 10 * area)) {
        if (this.now < (e.hitCd.get('orbit') ?? 0)) continue;
        e.hitCd.set('orbit', this.now + this.st.cooldown);
        this.damage(e, this.st.damage, 90, 0, 0);
      }
    }
  }

  private updateAura(dt: number): void {
    this.auraTick -= dt;
    if (this.auraTick > 0) return;
    this.auraTick = this.st.cooldown * this.stats.cooldown;
    const slow = this.evolved ? (this.cfg.skill.evoFlags?.slow ?? 0) : 0;
    for (const e of this.inRadius(0, 0, 75 * this.area)) {
      this.damage(e, this.st.damage);
      if (slow > 0) e.slowT = 0.6;
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const p = this.projs[i];
      p.life -= dt;
      let dead = p.life <= 0;
      if (!dead) {
        if (p.mode === 'homing') {
          if (!p.target?.alive) p.target = this.nearest(p.x, p.y, AIM_RANGE, 1)[0] ?? null;
          if (p.target) {
            const cur = Math.atan2(p.vy, p.vx);
            const diff = wrap(Math.atan2(p.target.y - p.y, p.target.x - p.x) - cur);
            const a = cur + Math.max(-7 * dt, Math.min(7 * dt, diff));
            p.vx = Math.cos(a) * p.speed;
            p.vy = Math.sin(a) * p.speed;
          }
        } else if (p.mode === 'boomerang') {
          if (!p.returning) {
            p.dist += p.speed * dt;
            if (p.dist >= p.maxDist) p.returning = true;
          } else {
            const d = Math.hypot(p.x, p.y) || 1;
            if (d < 18) dead = true;
            p.vx = (-p.x / d) * p.speed * 1.25;
            p.vy = (-p.y / d) * p.speed * 1.25;
          }
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot = p.spin ? p.rot + p.spin * dt : Math.atan2(p.vy, p.vx);
        if (Math.abs(p.x) > this.halfW + 200 || Math.abs(p.y) > this.halfH + 200) dead = true;
        for (const e of this.enemies) {
          if (dead) break;
          if (!e.alive) continue;
          const rr = p.radius + 12;
          if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 > rr * rr) continue;
          if (p.mode === 'boomerang') {
            if (this.now < (e.hitCd.get('boomerang') ?? 0)) continue;
            e.hitCd.set('boomerang', this.now + 0.35);
          } else {
            if (p.hit.has(e.id)) continue;
            p.hit.add(e.id);
          }
          // กระสุนของวิญญาณรับใช้นับเป็นดาเมจลูกสมุน (เหมือน SkillSystem)
          this.damage(e, this.st.damage * (this.cfg.skill.behaviour === 'familiar' ? this.summonMul : 1), 45, p.x - p.vx, p.y - p.vy);
          if (p.mode !== 'boomerang' && --p.pierce < 0) {
            // เด้งไปหาศัตรูตัวถัดไปที่ยังไม่โดน (เหมือน GameScene.ricochet)
            const next = p.bounces > 0 ? this.nearest(p.x, p.y, 260, 6).find((o) => !p.hit.has(o.id)) : undefined;
            if (!next) dead = true;
            else {
              p.bounces--;
              p.pierce = 0;
              p.life = Math.max(p.life, 0.6);
              const a = Math.atan2(next.y - p.y, next.x - p.x);
              p.vx = Math.cos(a) * p.speed;
              p.vy = Math.sin(a) * p.speed;
            }
          }
        }
      }
      if (dead) this.projs.splice(i, 1);
    }
  }

  /** กติกาเดียวกับ GameScene.damage */
  private damage(e: PEnemy, base: number, knock = 0, fromX?: number, fromY?: number): void {
    if (!e.alive) return;
    const st = this.stats;
    const dtype = this.cfg.skill.dmgType;
    const passive = this.cfg.passive.id;
    let dmg = base * (dtype === 'phys' ? st.physDmg : st.magicDmg);
    // กลางรอบ ค่าสกิลที่ส่งมารวมโบนัสนี้แล้ว (RunState.statsWith)
    if (passive === 'hide' && !this.cfg.build && this.cfg.skill.kind === 'other') dmg *= 1 + HIDE_DMG;
    if (dtype === 'phys' && e.hex > 0) dmg *= 1 + HEX_PER_STACK * e.hex;
    let crit = Math.random() < st.critChance;
    let critMult = st.critMult;
    if (e.marked) {
      crit = true;
      critMult += MARK_CRIT_BONUS;
      e.marked = false;
    } else if (passive === 'mark' && Math.random() < MARK_CHANCE) {
      e.marked = true;
    }
    if (crit) dmg *= critMult;
    if (passive === 'hex' && dtype === 'magic') {
      e.hex = Math.min(HEX_MAX_STACKS, e.hex + 1);
      e.hexT = HEX_DURATION;
    }
    e.hp -= dmg;
    e.flash = 0.08;
    this.dmgLog.push({ t: this.now, d: dmg });
    this.nums.push({ x: e.x + (Math.random() - 0.5) * 8, y: e.y - 16, t: 0, text: `${Math.round(dmg)}${crit ? '!' : ''}`, crit });
    if (knock > 0 && fromX !== undefined && fromY !== undefined) {
      const a = Math.atan2(e.y - fromY, e.x - fromX);
      e.kx += Math.cos(a) * knock * 0.25;
      e.ky += Math.sin(a) * knock * 0.25;
    }
    if (e.hp <= 0) {
      e.alive = false;
      e.respawn = 0.6;
      this.kills++;
      this.sparks(e.x, e.y, '#b9f27a', 7);
    }
  }

  private sparks(x: number, y: number, color: string, n: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 60 + Math.random() * 110;
      this.fx.push({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, life: 0.35 + Math.random() * 0.2, color });
    }
  }

  private zigzag(pts: { x: number; y: number }[]): { x: number; y: number }[] {
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const nx = -(b.y - a.y);
      const ny = b.x - a.x;
      const len = Math.hypot(nx, ny) || 1;
      for (let k = 1; k < 4; k++) {
        const j = (Math.random() - 0.5) * 16;
        out.push({ x: a.x + ((b.x - a.x) * k) / 4 + (nx / len) * j, y: a.y + ((b.y - a.y) * k) / 4 + (ny / len) * j });
      }
      out.push(b);
    }
    return out;
  }

  // ═══════════════════════════ textures ═══════════════════════════
  private img(key: string): HTMLImageElement | null {
    let im = this.imgs.get(key);
    if (!im) {
      if (!this.game.textures.exists(key)) return null;
      im = new Image();
      im.src = this.game.textures.getBase64(key) as string;
      this.imgs.set(key, im);
    }
    return im.complete && im.naturalWidth ? im : null;
  }

  /** mode 'multiply' = ย้อมสีแบบ setTint, 'fill' = เงาสีทึบ (ใช้กะพริบตอนโดนตี) */
  private tint(key: string, color: number, mode: 'multiply' | 'fill' = 'multiply'): CanvasImageSource | null {
    const k = `${key}|${color}|${mode}`;
    const hit = this.tinted.get(k);
    if (hit) return hit;
    const im = this.img(key);
    if (!im) return null;
    const c = document.createElement('canvas');
    c.width = im.naturalWidth;
    c.height = im.naturalHeight;
    const x = c.getContext('2d')!;
    x.drawImage(im, 0, 0);
    x.globalCompositeOperation = mode === 'multiply' ? 'multiply' : 'source-in';
    x.fillStyle = hex(color);
    x.fillRect(0, 0, c.width, c.height);
    if (mode === 'multiply') {
      x.globalCompositeOperation = 'destination-in';
      x.drawImage(im, 0, 0);
    }
    this.tinted.set(k, c);
    return c;
  }

  // ═══════════════════════════ render ═══════════════════════════
  private draw(): void {
    const c = this.canvas;
    const ctx = this.ctx;
    if (!c || !ctx) return;
    const skill = this.cfg.skill;
    const color = hex(skill.color);
    const s = c.width / VIEW_W;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    // พื้น
    const ground = this.img('ground_graveyard');
    if (ground) {
      ctx.save();
      ctx.scale(s, s);
      ctx.fillStyle = ctx.createPattern(ground, 'repeat') ?? '#1a1f1a';
      ctx.fillRect(0, 0, VIEW_W, VIEW_W * this.aspect);
      ctx.restore();
    } else {
      ctx.fillStyle = '#1a1f1a';
      ctx.fillRect(0, 0, c.width, c.height);
    }

    ctx.setTransform(s, 0, 0, s, c.width / 2, c.height / 2);

    // ขอบเขตพื้นที่ของสกิลรอบตัว
    const b = skill.behaviour;
    const areaR = b === 'aura' ? 75 * this.area : b === 'orbit' ? 72 * this.area : b === 'nova' ? 150 * this.area : 0;
    if (b === 'aura') {
      const pulse = 1 + Math.sin(this.now * 4) * 0.04;
      this.glow(ctx, 0, 0, areaR * 1.2 * pulse, color, 0.45);
    }
    if (areaR) {
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = `${color}66`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, areaR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // ของที่วางไว้บนพื้น: วงของเสา / กองไฟ / กับดัก
    for (const tm of this.totems) {
      ctx.fillStyle = `${color}14`;
      ctx.strokeStyle = `${color}${tm.life < 1 ? '4d' : '99'}`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(tm.x, tm.y, tm.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    for (const pt of this.patches) this.glow(ctx, pt.x, pt.y, pt.r * 1.25, color, 0.75 * Math.min(1, pt.life / 0.5) * (0.85 + Math.sin(this.now * 9 + pt.x) * 0.15));
    const mineTex = this.mines.length ? this.img('mn_mine') : null;
    for (const mn of this.mines) {
      ctx.globalAlpha = mn.arm > 0 ? 0.5 : 0.85 + Math.sin(this.now * 8 + mn.x) * 0.15;
      this.glow(ctx, mn.x, mn.y, 14, color, 0.5);
      if (mineTex) this.sprite(ctx, mineTex, mn.x, mn.y, 20, false);
      ctx.globalAlpha = 1;
    }

    // วงของระฆัง (วงในหดเข้าหาระฆัง บอกทิศที่ศัตรูถูกดูด)
    for (const bl of this.bells) {
      ctx.fillStyle = `${color}14`;
      ctx.strokeStyle = `${color}99`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(bl.x, bl.y, bl.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = `${color}59`;
      ctx.beginPath();
      ctx.arc(bl.x, bl.y, bl.r * (1 - ((this.now * 1.6) % 1) * 0.85), 0, Math.PI * 2);
      ctx.stroke();
    }

    // วงแสงใต้ฮีโร่
    const hero = this.cfg.hero;
    ctx.save();
    ctx.scale(1, 0.5);
    this.glow(ctx, this.hx, this.hy * 2 + 24, 26, hex(hero.accent), 0.5);
    ctx.restore();

    // ศัตรู (เรียงตาม y)
    const alive = this.enemies.filter((e) => e.alive).sort((a, b2) => a.y - b2.y);
    for (const e of alive) {
      const im = this.img(e.tex);
      const flip = e.x > 0;
      if (im) this.sprite(ctx, im, e.x, e.y, 32, flip);
      if (e.flash > 0) {
        const w = this.tint(e.tex, 0xffffff, 'fill');
        if (w) {
          ctx.globalAlpha = 0.75;
          this.sprite(ctx, w, e.x, e.y, 32, flip);
          ctx.globalAlpha = 1;
        }
      }
      if (e.slowT > 0) {
        ctx.fillStyle = '#9be36b55';
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 13, 12, 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // แถบเลือด
      ctx.fillStyle = '#000a';
      ctx.fillRect(e.x - 12, e.y - 22, 24, 3);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(e.x - 12, e.y - 22, 24 * Math.max(0, e.hp / ENEMY_HP), 3);
      // สแตกคำสาป
      for (let k = 0; k < e.hex; k++) {
        ctx.fillStyle = '#ff9ad0';
        ctx.fillRect(e.x - 12 + k * 5, e.y - 27, 3, 3);
      }
      if (e.marked) {
        ctx.strokeStyle = '#ffd24a';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(e.x, e.y, 17 + Math.sin(this.now * 10) * 1.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // ฮีโร่ (ยืดเล็กน้อยตอนยิง)
    const him = this.img(this.cfg.heroTex);
    if (him) {
      const sc = 1 + this.punch * 0.18;
      const bob = Math.sin(this.now * 6) * 1;
      this.sprite(ctx, him, this.hx, this.hy + bob, 32 * sc, Math.cos(this.facing) < 0);
    }
    if (this.punch > 0) this.glow(ctx, this.hx + Math.cos(this.facing) * 14, this.hy + Math.sin(this.facing) * 14, 16, color, this.punch * 0.8);

    // ร่างเงา ระฆัง และลูกเต๋าที่กำลังลอย
    const shadeTex = this.shades.length ? this.tint(this.cfg.heroTex, skill.color) : null;
    for (const sh of this.shades) {
      if (!shadeTex) break;
      ctx.globalAlpha = sh.left > 0 ? 0.5 + Math.sin(this.now * 14) * 0.12 : Math.max(0, sh.fade * 2);
      this.sprite(ctx, shadeTex, sh.x, sh.y, 32, sh.x < 0);
      ctx.globalAlpha = 1;
    }
    const bellTex = this.bells.length ? this.img('ic_hollow_bell') : null;
    for (const bl of this.bells) if (bellTex) this.sprite(ctx, bellTex, bl.x, bl.y - 20, 30, false, Math.sin(this.now * 11) * 0.28);
    const dieTex = this.lobs.length ? this.img('ic_bone_dice') : null;
    for (const l of this.lobs) {
      const k = Math.min(1, l.t / l.time);
      if (dieTex) this.sprite(ctx, dieTex, l.x0 + (l.x - l.x0) * k, l.y0 + (l.y - l.y0) * k - Math.sin(k * Math.PI) * 46, 22, false, l.t * 16);
    }

    // เสา ลูกสมุน และภูต
    const totemTex = this.totems.length ? this.tint('mn_totem', skill.color) : null;
    for (const tm of this.totems) if (totemTex) this.sprite(ctx, totemTex, tm.x, tm.y - 8, 28, false);
    const servant = this.minions.length ? this.tint('mn_servant', 0x9ff5dd) : null;
    this.minions.forEach((m, i) => {
      if (servant) this.sprite(ctx, servant, m.x, m.y + Math.sin(this.now * 9 + i) * 1.5, 26 * this.st.area * (1 + m.punch * 0.25), m.left);
    });
    if (b === 'familiar') {
      const wisp = this.tint('pr_wisp', skill.color);
      const n = this.count;
      for (let i = 0; i < n; i++) {
        const { x, y } = this.familiarPos(i, n);
        this.glow(ctx, x, y, 15, color, 0.5 + Math.sin(this.now * 6 + i) * 0.12);
        if (wisp) this.sprite(ctx, wisp, x, y, 18, false);
      }
    }

    // กะโหลกวนรอบ
    if (b === 'orbit') {
      const tex = this.tint('pr_skull', skill.color);
      const n = this.count;
      for (let i = 0; i < n; i++) {
        const a = this.now * this.st.speed + (i * Math.PI * 2) / n;
        const x = Math.cos(a) * 72 * this.area;
        const y = Math.sin(a) * 72 * this.area;
        this.glow(ctx, x, y, 16 * this.area, color, 0.5);
        if (tex) this.sprite(ctx, tex, x, y, 18 * this.area, false, a);
      }
    }

    // กระสุน
    for (const p of this.projs) {
      this.glow(ctx, p.x, p.y, p.radius * 1.6, color, 0.55);
      const tex = this.tint(p.tex, skill.color);
      const im = this.img(p.tex);
      if (tex && im) this.sprite(ctx, tex, p.x, p.y, im.naturalWidth * p.scale, false, p.rot, im.naturalHeight * p.scale);
    }

    // เอฟเฟกต์
    ctx.globalCompositeOperation = 'lighter';
    for (const f of this.fx) {
      const k = 1 - f.t / f.life;
      switch (f.kind) {
        case 'ring': {
          const r = f.r * (0.3 + 0.7 * (f.t / f.life));
          ctx.strokeStyle = color;
          ctx.globalAlpha = k * 0.9;
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
          ctx.stroke();
          break;
        }
        case 'bolt':
          ctx.globalAlpha = k;
          for (const [w, col] of [
            [6, color],
            [2, '#ffffff'],
          ] as const) {
            ctx.strokeStyle = col;
            ctx.lineWidth = w;
            ctx.beginPath();
            f.pts.forEach((pt, i) => (i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y)));
            ctx.stroke();
          }
          break;
        case 'beam':
          ctx.globalAlpha = k * 0.9;
          ctx.fillStyle = color;
          ctx.fillRect(f.x - 6, f.y - 400, 12, 400);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(f.x - 2, f.y - 400, 4, 400);
          break;
        case 'glow':
          ctx.globalAlpha = 1;
          this.glow(ctx, f.x, f.y, f.r * 1.3, color, k);
          break;
        case 'slash': {
          // วงโค้งของดาบ: กวาดจากขอบหนึ่งไปอีกขอบ แล้วจางหาย
          const p0 = f.dir - f.span / 2;
          ctx.globalAlpha = k * 0.9;
          ctx.lineCap = 'butt';
          for (const [w, col, rr] of [
            [f.r * 0.34, color, f.r * 0.8],
            [3, '#ffffff', f.r * 0.96],
          ] as const) {
            ctx.strokeStyle = col;
            ctx.lineWidth = w;
            ctx.beginPath();
            ctx.arc(f.x, f.y, rr, p0, p0 + f.span * Math.min(1, (f.t / f.life) * 2.2));
            ctx.stroke();
          }
          break;
        }
        case 'spark':
          ctx.globalAlpha = k;
          ctx.fillStyle = f.color;
          ctx.fillRect(f.x - 2, f.y - 2, 4, 4);
          break;
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    // ตัวเลขดาเมจ
    ctx.textAlign = 'center';
    for (const n of this.nums) {
      ctx.globalAlpha = Math.min(1, (0.7 - n.t) * 4);
      ctx.font = `800 ${n.crit ? 15 : 11}px Kanit, sans-serif`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#000';
      ctx.strokeText(n.text, n.x, n.y);
      ctx.fillStyle = n.crit ? '#ffd24a' : '#ffffff';
      ctx.fillText(n.text, n.x, n.y);
    }
    ctx.globalAlpha = 1;

    // ขอบมืด + ตัวนับ
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const vg = ctx.createRadialGradient(c.width / 2, c.height / 2, c.height * 0.35, c.width / 2, c.height / 2, c.width * 0.62);
    vg.addColorStop(0, '#0000');
    vg.addColorStop(1, '#000a');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, c.width, c.height);

    const fs = Math.max(11, Math.round(c.width / 38));
    ctx.font = `600 ${fs}px Kanit, sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffffcc';
    const pad = fs * 0.8;
    const span = Math.max(1, Math.min(4, this.now));
    const dps = this.dmgLog.reduce((a, x) => a + x.d, 0) / span;
    ctx.fillText(t('pvKills', { n: this.kills }), pad, c.height - pad);
    ctx.textAlign = 'right';
    ctx.fillText(t('pvDps', { n: Math.round(dps) }), c.width - pad, c.height - pad);
  }

  private sprite(
    ctx: CanvasRenderingContext2D,
    im: CanvasImageSource,
    x: number,
    y: number,
    w: number,
    flip: boolean,
    rot = 0,
    h = w,
  ): void {
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(im, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  private glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number): void {
    if (r <= 0 || alpha <= 0) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const a = Math.round(Math.min(1, alpha) * 255)
      .toString(16)
      .padStart(2, '0');
    g.addColorStop(0, `${color}${a}`);
    g.addColorStop(1, `${color}00`);
    const prev = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = prev;
  }
}
