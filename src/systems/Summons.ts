import Phaser from 'phaser';
import { DEPTH } from '../config';
import { sfx } from '../core/sfx';
import type { DamageType } from '../core/types';
import type { Enemy } from '../entities/Enemy';
import type { OwnedSkill } from './RunState';
import type { World } from './World';

const LEASH = 300;
const MAX_PATCHES = 70;
const MAX_MINES = 26;
const MAX_TOTEMS = 9;

interface Minion {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  atk: number;
  /** อายุที่เหลือ (ลูกสมุนชั่วคราวจากท่าไม้ตาย) — Infinity = ถาวร */
  life: number;
  target: Enemy | null;
  targetId: number;
  slide: number;
}

interface Familiar {
  img: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  t: number;
}

export interface PatchSpec {
  x: number;
  y: number;
  r: number;
  life: number;
  damage: number;
  dtype: DamageType;
  /** ใช้หาธาตุ/กิ่งกลายพันธุ์ และเป็นกุญแจกันโดนซ้ำ */
  skillId: string;
  color: number;
  /** ช่วงห่างการโดนซ้ำของศัตรูตัวเดียวกัน */
  every: number;
  /** ระเบิดเมื่อมอด (ตัวคูณดาเมจ) */
  burst?: number;
}

interface Patch extends PatchSpec {
  img: Phaser.GameObjects.Image;
  t: number;
  max: number;
}

export interface TotemSpec {
  x: number;
  y: number;
  r: number;
  life: number;
  damage: number;
  dtype: DamageType;
  skillId: string;
  color: number;
  pull: boolean;
  overload: number;
}

interface Totem extends TotemSpec {
  img: Phaser.GameObjects.Image;
  t: number;
}

export interface MineSpec {
  x: number;
  y: number;
  r: number;
  life: number;
  damage: number;
  dtype: DamageType;
  skillId: string;
  color: number;
  cloud: number;
  chain: boolean;
}

interface Mine extends MineSpec {
  img: Phaser.GameObjects.Image;
  arm: number;
  t: number;
}

/**
 * สิ่งที่ผู้เล่นอัญเชิญ/วางไว้ในสนาม: ลูกสมุน ภูต เสา กองไฟ และกับดัก
 * ศัตรูทำร้ายสิ่งเหล่านี้ไม่ได้ — เป็นดาเมจที่ "อยู่กับที่หรือเดินเอง" ผู้เล่นจึงต้องคิดเรื่องตำแหน่งและการล่อ
 */
export class Summons {
  private readonly minions: Minion[] = [];
  private readonly familiars: Familiar[] = [];
  private readonly patches: Patch[] = [];
  private readonly totems: Totem[] = [];
  private readonly mines: Mine[] = [];
  private readonly free: Phaser.GameObjects.Image[] = [];
  private readonly g: Phaser.GameObjects.Graphics;
  private think = 0;
  private minionSkill: OwnedSkill | null = null;
  private readonly pos = { x: 0, y: 0 };

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly w: World,
  ) {
    this.g = scene.add.graphics().setDepth(DEPTH.zone + 1);
  }

  private img(tex: string, depth: number): Phaser.GameObjects.Image {
    const im = this.free.pop() ?? this.scene.add.image(0, 0, tex);
    return im.setTexture(tex).setDepth(depth).setScale(1).setAlpha(1).setTint(0xffffff).setRotation(0).setFlipX(false).setBlendMode(Phaser.BlendModes.NORMAL).setVisible(true);
  }

  private release(im: Phaser.GameObjects.Image): void {
    im.setVisible(false);
    this.free.push(im);
  }

  get minionCount(): number {
    return this.minions.length;
  }

  // ═══════════════════════════ ลูกสมุน ═══════════════════════════
  private addMinion(life: number): void {
    const p = this.w.player;
    const a = Math.random() * Math.PI * 2;
    const img = this.img('mn_servant', DEPTH.ally);
    const m: Minion = { img, x: p.x + Math.cos(a) * 40, y: p.y + Math.sin(a) * 40, atk: Math.random() * 0.5, life, target: null, targetId: 0, slide: Math.random() < 0.5 ? 1 : -1 };
    this.minions.push(m);
    this.w.fx.glow(m.x, m.y, 20, 0x9ff5dd, 0.3);
  }

  /** ให้มีลูกสมุนถาวร n ตัว (SkillSystem เรียกทุกเฟรมขณะถือสกิลศพรับใช้) */
  syncMinions(s: OwnedSkill | null, n: number): void {
    this.minionSkill = s;
    let perm = 0;
    for (const m of this.minions) if (m.life === Infinity) perm++;
    for (; perm < n; perm++) this.addMinion(Infinity);
    for (let i = this.minions.length - 1; i >= 0 && perm > n; i--) {
      if (this.minions[i].life !== Infinity) continue;
      this.release(this.minions[i].img);
      this.minions.splice(i, 1);
      perm--;
    }
  }

  /** ลูกสมุนชั่วคราว (ท่าไม้ตาย ปลุกกองทัพ) */
  raise(n: number, life: number): void {
    for (let i = 0; i < n; i++) this.addMinion(life);
  }

  /** ลูกสมุนทุกตัวระเบิดพร้อมกัน (ท่าไม้ตาย จุดระเบิดซากศพ) — คืนจำนวนที่ระเบิด */
  detonate(damage: number, r: number): number {
    const w = this.w;
    for (const m of this.minions) {
      w.fx.ring(m.x, m.y, r, 0x9ff5dd, 0.35);
      w.fx.burst(m.x, m.y, 0x9ff5dd, 12);
      for (const e of w.inRadius(m.x, m.y, r)) w.damage(e, damage, 'phys', 'ult_legion', 120, m.x, m.y);
      m.atk = 0.8;
    }
    return this.minions.length;
  }

  private updateMinions(dt: number): void {
    const w = this.w;
    const { run, player: p, now } = w;
    const s = this.minionSkill;
    const st = s ? run.skillStats(s) : null;
    // ลูกสมุนชั่วคราวที่ไม่มีสกิลศพรับใช้: ใช้ค่าตามเลเวลของฮีโร่
    const damage = (st ? st.damage : 10 + run.level * 1.5) * (1 + run.fx.minionDmg);
    const every = st ? st.cooldown * run.stats.cooldown : 0.8;
    const speed = st?.speed || 185;
    const size = st ? st.area : 1;
    const dtype: DamageType = s?.def.dmgType ?? 'phys';
    const skillId = s?.def.id ?? 'ult_legion';
    const knock = s?.evolved ? 90 : 30;

    this.think -= dt;
    let targets: Enemy[] | null = null;
    if (this.think <= 0) {
      this.think = 0.22;
      targets = this.minions.length ? w.nearest(p.x, p.y, LEASH, Math.min(12, this.minions.length * 2)) : [];
    }

    for (let i = this.minions.length - 1; i >= 0; i--) {
      const m = this.minions[i];
      if (m.life !== Infinity && (m.life -= dt) <= 0) {
        w.fx.burst(m.x, m.y, 0x9ff5dd, 8);
        this.release(m.img);
        this.minions.splice(i, 1);
        continue;
      }
      if (targets) {
        const tg = targets.length ? targets[i % targets.length] : null;
        m.target = tg;
        m.targetId = tg?.id ?? 0;
      }
      let tg = m.target;
      if (tg && (!tg.alive || tg.id !== m.targetId)) tg = m.target = null;

      // ไม่มีเป้า: กลับมาเดินเป็นวงรอบตัวผู้เล่น
      const a = (i / Math.max(1, this.minions.length)) * Math.PI * 2 + now * 0.4;
      const gx = tg ? tg.x : p.x + Math.cos(a) * 46;
      const gy = tg ? tg.y : p.y + Math.sin(a) * 46;
      const dx = gx - m.x;
      const dy = gy - m.y;
      const d = Math.hypot(dx, dy) || 1;
      const reach = tg ? tg.radius + 14 * size : 4;
      if (d > reach) {
        const step = Math.min(d - reach + 1, speed * (tg ? 1 : 1.25) * dt);
        m.x += (dx / d) * step;
        m.y += (dy / d) * step;
      }
      // หลุดไกลเกิน (ผู้เล่นพุ่ง/วาร์ป/เปลี่ยนด่าน): ย้ายมาข้างตัว
      if ((m.x - p.x) ** 2 + (m.y - p.y) ** 2 > 520 * 520) {
        m.x = p.x + Math.cos(a) * 40;
        m.y = p.y + Math.sin(a) * 40;
      }
      this.pos.x = m.x;
      this.pos.y = m.y;
      if (w.terrain.resolve(this.pos, 9, speed * dt * 0.8 * m.slide)) {
        m.x = this.pos.x;
        m.y = this.pos.y;
      }

      m.atk -= dt;
      if (tg && d <= reach + 6 && m.atk <= 0) {
        m.atk = every;
        w.damage(tg, damage, dtype, skillId, knock, m.x, m.y);
        m.img.setScale(size * 1.25);
      }
      const sc = m.img.scaleX + (size - m.img.scaleX) * Math.min(1, dt * 10);
      m.img
        .setPosition(m.x, m.y + Math.sin(now * 9 + i) * 1.5)
        .setScale(sc)
        .setFlipX(dx < 0)
        .setTint(0x9ff5dd)
        .setAlpha(m.life !== Infinity && m.life < 1.5 ? 0.55 : 0.95);
    }
  }

  // ═══════════════════════════ ภูต ═══════════════════════════
  /** ภูตลอยข้างตัว n ตน ยิงเอง (SkillSystem เรียกทุกเฟรมขณะถือสกิลภูตเหมันต์; n = 0 เพื่อซ่อน) */
  syncFamiliars(s: OwnedSkill | null, n: number, dt: number): void {
    while (this.familiars.length < n) {
      const glow = this.img('glow', DEPTH.ally - 1).setBlendMode(Phaser.BlendModes.ADD);
      this.familiars.push({ img: this.img('pr_wisp', DEPTH.ally), glow, t: 0.3 + Math.random() * 0.5 });
    }
    while (this.familiars.length > n) {
      const f = this.familiars.pop()!;
      this.release(f.img);
      this.release(f.glow);
    }
    if (!s || !n) return;
    const w = this.w;
    const { run, player: p, now } = w;
    const st = run.skillStats(s);
    const area = st.area * run.stats.area;
    for (let i = 0; i < n; i++) {
      const f = this.familiars[i];
      const a = now * 1.1 + (i * Math.PI * 2) / n;
      const x = p.x + Math.cos(a) * 40;
      const y = p.y - 6 + Math.sin(a) * 26;
      f.img.setPosition(x, y).setTint(s.def.color).setScale(1.5);
      f.glow.setPosition(x, y).setTint(s.def.color).setScale(0.6).setAlpha(0.5 + Math.sin(now * 6 + i) * 0.12);
      f.t -= dt;
      if (f.t > 0) continue;
      const tg = w.nearest(x, y, 440, 1)[0];
      if (!tg) {
        f.t = 0.2;
        continue;
      }
      f.t = st.cooldown * run.stats.cooldown;
      w.fire({
        texture: 'pr_bolt', x, y, angle: Math.atan2(tg.y - y, tg.x - x), speed: st.speed, life: st.duration,
        damage: st.damage * (1 + run.fx.minionDmg), dtype: s.def.dmgType, pierce: st.pierce, radius: 7 * area, scale: area, color: s.def.color, skillId: s.def.id, mode: 'straight',
      });
    }
  }

  // ═══════════════════════════ กองไฟ / หมอก ═══════════════════════════
  patch(spec: PatchSpec): void {
    if (this.patches.length >= MAX_PATCHES) {
      const old = this.patches.shift()!;
      this.release(old.img);
    }
    const img = this.img('glow', DEPTH.aura).setBlendMode(Phaser.BlendModes.ADD).setTint(spec.color);
    img.setPosition(spec.x, spec.y).setScale((spec.r * 2.5) / 64);
    this.patches.push({ ...spec, img, t: Math.random() * 0.2, max: spec.life });
  }

  private updatePatches(dt: number): void {
    const w = this.w;
    for (let i = this.patches.length - 1; i >= 0; i--) {
      const pt = this.patches[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        if (pt.burst) {
          w.fx.ring(pt.x, pt.y, pt.r * 1.5, pt.color, 0.3);
          for (const e of w.inRadius(pt.x, pt.y, pt.r * 1.5)) w.damage(e, pt.damage * pt.burst, pt.dtype, pt.skillId, 60, pt.x, pt.y);
        }
        this.release(pt.img);
        this.patches.splice(i, 1);
        continue;
      }
      pt.img.setAlpha(Math.min(0.5, pt.life * 0.6) * (0.8 + Math.sin(w.now * 9 + i) * 0.2));
      pt.t -= dt;
      if (pt.t > 0) continue;
      pt.t = 0.2;
      const key = `pt:${pt.skillId}`;
      for (const e of w.inRadius(pt.x, pt.y, pt.r)) {
        if (w.now < (e.hitCd.get(key) ?? 0)) continue;
        e.hitCd.set(key, w.now + pt.every);
        w.damage(e, pt.damage, pt.dtype, pt.skillId);
      }
    }
  }

  // ═══════════════════════════ เสา ═══════════════════════════
  totem(spec: TotemSpec): void {
    if (this.totems.length >= MAX_TOTEMS) this.endTotem(0, false);
    const img = this.img('mn_totem', DEPTH.ally).setPosition(spec.x, spec.y - 8).setTint(spec.color);
    this.totems.push({ ...spec, img, t: 0.3 });
    this.w.fx.ring(spec.x, spec.y, spec.r, spec.color, 0.3);
  }

  private endTotem(i: number, blast: boolean): void {
    const w = this.w;
    const tm = this.totems[i];
    if (blast && tm.overload > 0) {
      sfx('nova');
      w.fx.ring(tm.x, tm.y, tm.r * 1.4, tm.color, 0.4);
      w.fx.burst(tm.x, tm.y, tm.color, 16);
      for (const e of w.inRadius(tm.x, tm.y, tm.r * 1.4)) w.damage(e, tm.damage * tm.overload, tm.dtype, tm.skillId, 110, tm.x, tm.y);
    }
    this.release(tm.img);
    this.totems.splice(i, 1);
  }

  private updateTotems(dt: number): void {
    const w = this.w;
    const g = this.g;
    for (let i = this.totems.length - 1; i >= 0; i--) {
      const tm = this.totems[i];
      tm.life -= dt;
      if (tm.life <= 0) {
        this.endTotem(i, true);
        continue;
      }
      g.fillStyle(tm.color, 0.07).fillCircle(tm.x, tm.y, tm.r);
      g.lineStyle(2, tm.color, tm.life < 1 ? 0.3 : 0.6).strokeCircle(tm.x, tm.y, tm.r);
      const inside = tm.pull ? w.inRadius(tm.x, tm.y, tm.r * 1.25) : null;
      if (inside) {
        for (const e of inside) {
          if (e.def.kind !== 'normal' || e.affix === 'armored') continue;
          const dx = tm.x - e.x;
          const dy = tm.y - e.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d < 16) continue;
          e.kx += (dx / d) * 520 * dt;
          e.ky += (dy / d) * 520 * dt;
        }
      }
      tm.t -= dt;
      if (tm.t > 0) continue;
      tm.t = 0.7;
      const hit = w.inRadius(tm.x, tm.y, tm.r);
      if (!hit.length) continue;
      sfx('zap');
      const pts = [{ x: tm.x, y: tm.y - 18 }];
      for (let k = 0; k < Math.min(4, hit.length); k++) pts.push({ x: hit[k].x, y: hit[k].y }, { x: tm.x, y: tm.y - 18 });
      w.fx.bolt(pts, tm.color);
      for (const e of hit) w.damage(e, tm.damage, tm.dtype, tm.skillId);
    }
  }

  // ═══════════════════════════ กับดัก ═══════════════════════════
  mine(spec: MineSpec): void {
    if (this.mines.length >= MAX_MINES) {
      this.release(this.mines[0].img);
      this.mines.shift();
    }
    const img = this.img('mn_mine', DEPTH.pickup).setPosition(spec.x, spec.y).setTint(spec.color);
    this.mines.push({ ...spec, img, arm: 0.4, t: Math.random() * 0.15 });
  }

  private explode(mn: Mine): void {
    const w = this.w;
    sfx('nova');
    w.fx.ring(mn.x, mn.y, mn.r, mn.color, 0.3);
    w.fx.burst(mn.x, mn.y, mn.color, 12);
    for (const e of w.inRadius(mn.x, mn.y, mn.r)) w.damage(e, mn.damage, mn.dtype, mn.skillId, 70, mn.x, mn.y);
    if (mn.cloud > 0) {
      this.patch({ x: mn.x, y: mn.y, r: mn.r * 0.85, life: mn.cloud, damage: mn.damage * 0.25, dtype: mn.dtype, skillId: mn.skillId, color: mn.color, every: 0.5 });
    }
    if (mn.chain) {
      for (const o of this.mines) {
        if (o !== mn && (o.x - mn.x) ** 2 + (o.y - mn.y) ** 2 < 150 * 150) o.life = Math.min(o.life, 0.12);
      }
    }
  }

  private updateMines(dt: number): void {
    const w = this.w;
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const mn = this.mines[i];
      mn.life -= dt;
      mn.arm -= dt;
      let boom = mn.life <= 0;
      if (!boom && mn.arm <= 0 && (mn.t -= dt) <= 0) {
        mn.t = 0.15;
        boom = w.inRadius(mn.x, mn.y, 22).some((e) => e.def.kind !== 'prop');
      }
      if (boom) {
        this.release(mn.img);
        this.mines.splice(i, 1);
        this.explode(mn);
        continue;
      }
      mn.img.setAlpha(mn.arm > 0 ? 0.5 : 0.85 + Math.sin(w.now * 8 + i) * 0.15);
    }
  }

  // ═══════════════════════════ วงจร ═══════════════════════════
  update(dt: number): void {
    this.g.clear();
    this.updateMinions(dt);
    this.updatePatches(dt);
    this.updateTotems(dt);
    this.updateMines(dt);
  }

  /** เข้าด่านใหม่: เก็บของที่วางไว้ทั้งหมด (ลูกสมุนและภูตตามผู้เล่นไปด้วย) */
  clearField(): void {
    for (const pt of this.patches) this.release(pt.img);
    for (const tm of this.totems) this.release(tm.img);
    for (const mn of this.mines) this.release(mn.img);
    this.patches.length = this.totems.length = this.mines.length = 0;
  }
}
