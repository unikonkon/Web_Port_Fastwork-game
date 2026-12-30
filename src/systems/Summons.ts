import Phaser from 'phaser';
import { DEPTH } from '../config';
import { iconKey } from '../core/icons';
import { sfx } from '../core/sfx';
import type { DamageType } from '../core/types';
import { COLOSSUS } from '../data/heroes';
import { AIM_RANGE } from '../data/limits';
import { BOMBERS, FIRESTORM, KNIVES } from '../data/pairs';
import { ORDERS } from '../data/stamps';
import type { Enemy } from '../entities/Enemy';
import type { Projectile } from '../entities/Projectile';
import type { OwnedSkill } from './RunState';
import type { World } from './World';

const LEASH = 300;
const MAX_PATCHES = 70;
const MAX_MINES = 26;
const MAX_TOTEMS = 9;
const MAX_BELLS = 6;
const MAX_SHADES = 16;
const MAX_STUCK = 8;
/** ระยะที่การพุ่งโดนของที่วางไว้ (หอก เสา ระฆัง) และความยาวสายฟ้าของเสา: ถึงผู้เล่น / ถึงเสาอื่น */
const DASH_REACH = 48;
const LINK = { me: 320, totem: 460, wide: 16 };
/** ระฆังกลืนวิญญาณ: ช่วงห่างการตี และตัวคูณดาเมจของเสียงสุดท้าย */
const BELL_TICK = 0.4;
export const BELL_FINAL = 4;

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
  /** ศพยักษ์ (เซเบิล): รวมลูกสมุนกี่ตัว (0 = ลูกสมุนปกติ) */
  big: number;
  /** หน่วยพลีชีพ: วางกับดักได้อีกครั้งในกี่วินาที */
  bomb: number;
  /** คำสั่งรุมที่กำลังทำอยู่ (ตราลงมือ / ท่าผสมปลุกกองทัพ) */
  rush: (Order & { x: number; y: number; t: number }) | null;
}

/** คำสั่งรุม: วิ่งไปถึงแล้วฟันเป็นวงหนึ่งครั้ง (เป้าใกล้สุดโดนเต็ม ตัวรอบข้างโดน splash) */
export interface Order {
  damage: number;
  dtype: DamageType;
  skillId: string;
  r: number;
  splash: number;
}
const RUSH = { speed: 640, time: 0.9, reach: 460, spread: 26 };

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
  /** เผากระสุนศัตรูที่ผ่านเข้ามา */
  burnShots?: boolean;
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
  /** สายฟ้าเชื่อมผู้เล่น/เสาอื่น (สัดส่วนดาเมจ), พุ่งผ่านแล้วปล่อยประจุ (ตัวคูณ), ยืนในวงแล้วรับดาเมจลดลง */
  link: number;
  dashPulse: number;
  shelter: number;
}

interface Totem extends TotemSpec {
  img: Phaser.GameObjects.Image;
  t: number;
  /** ปล่อยประจุได้อีกครั้งเมื่อถึงเวลานี้ */
  pulseAt: number;
}

/** หอกที่ปักค้าง (กิ่งหอกปักดิน) */
interface Stuck {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  life: number;
  damage: number;
  scale: number;
  radius: number;
  pierce: number;
  color: number;
  skillId: string;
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

export interface BellSpec {
  x: number;
  y: number;
  r: number;
  life: number;
  /** ดาเมจต่อจังหวะ */
  damage: number;
  dtype: DamageType;
  skillId: string;
  color: number;
  /** ตัวคูณเพิ่มของเสียงสุดท้าย (กิ่ง "บดขยี้") */
  toll: number;
  /** ดูดแรงขึ้นและดูดอีลิตได้ */
  grip: boolean;
  /** เสียงสุดท้ายทำให้หยุดนิ่ง (ร่างปลุกพลัง) */
  stun: boolean;
  /** พุ่งชนแล้วเสียงสุดท้ายดังทันที (ตัวคูณดาเมจ) / ความเร็วลอยเข้าหาฝูง */
  dashToll: number;
  drift: number;
}

interface Bell extends BellSpec {
  img: Phaser.GameObjects.Image;
  t: number;
}

export interface ShadeSpec {
  x: number;
  y: number;
  r: number;
  /** เวลาหน่วงก่อนฟัน */
  arm: number;
  damage: number;
  dtype: DamageType;
  skillId: string;
  color: number;
  /** ฟันสองครั้ง (ร่างปลุกพลัง) */
  twice: boolean;
  texture: string;
  flip: boolean;
}

interface Shade extends ShadeSpec {
  img: Phaser.GameObjects.Image;
  /** จำนวนครั้งที่ยังต้องฟัน */
  left: number;
  fade: number;
}

/** ของที่โยนโค้งไปตกที่จุดหมาย (ลูกเต๋ากระดูก) */
export interface LobSpec {
  x0: number;
  y0: number;
  x: number;
  y: number;
  time: number;
  texture: string;
  scale: number;
  land: () => void;
}

interface Lob extends LobSpec {
  img: Phaser.GameObjects.Image;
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
  private readonly bells: Bell[] = [];
  private readonly shades: Shade[] = [];
  private readonly lobs: Lob[] = [];
  private readonly stuck: Stuck[] = [];
  /** ผู้เล่นยืนในวงเสาคุ้มภัย: รับดาเมจลดลงเท่านี้ */
  shelter = 0;
  /** ภูตจองเวร: เป้าที่ยิงซ้ำอยู่ และยิงไปแล้วกี่นัด / นับนัดของลูกเห็บยักษ์ */
  private focusId = 0;
  private focusN = 0;
  private hailN = 0;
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
    const m: Minion = { img, x: p.x + Math.cos(a) * 40, y: p.y + Math.sin(a) * 40, atk: Math.random() * 0.5, life, target: null, targetId: 0, slide: Math.random() < 0.5 ? 1 : -1, big: 0, bomb: Math.random() * BOMBERS.every, rush: null };
    this.minions.push(m);
    this.w.fx.glow(m.x, m.y, 20, 0x9ff5dd, 0.3);
  }

  /** ให้มีลูกสมุนถาวร n ตัว (SkillSystem เรียกทุกเฟรมขณะถือสกิลศพรับใช้) */
  syncMinions(s: OwnedSkill | null): void {
    this.minionSkill = s;
    const all = s ? this.w.run.cast(s).st.count : 0;
    const giant = this.w.run.passive.id === 'colossus';
    const n = giant ? Math.min(1, all) : all;
    let perm = 0;
    for (const m of this.minions) if (m.life === Infinity) perm++;
    for (; perm < n; perm++) this.addMinion(Infinity);
    for (let i = this.minions.length - 1; i >= 0 && perm > n; i--) {
      if (this.minions[i].life !== Infinity) continue;
      this.release(this.minions[i].img);
      this.minions.splice(i, 1);
      perm--;
    }
    if (giant) for (const m of this.minions) if (m.life === Infinity) m.big = all;
  }

  /** ลูกสมุนชั่วคราว (ท่าไม้ตาย ปลุกกองทัพ) */
  raise(n: number, life: number): void {
    for (let i = 0; i < n; i++) this.addMinion(life);
  }

  /** สั่งลูกสมุนทุกตัววิ่งไปรุมจุดนี้ (ไกลสุด RUSH.reach จากผู้เล่น) */
  order(x: number, y: number, o: Order): void {
    const p = this.w.player;
    const d = Math.hypot(x - p.x, y - p.y);
    const k = d > RUSH.reach ? RUSH.reach / d : 1;
    [x, y] = [p.x + (x - p.x) * k, p.y + (y - p.y) * k];
    this.w.fx.ring(x, y, o.r + RUSH.spread, 0x9ff5dd, 0.35);
    this.minions.forEach((m, i) => {
      const a = (i / this.minions.length) * Math.PI * 2;
      const off = this.minions.length > 1 ? RUSH.spread : 0;
      m.rush = { ...o, damage: o.damage * (m.big ? m.big * COLOSSUS.dmg : 1), x: x + Math.cos(a) * off, y: y + Math.sin(a) * off, t: RUSH.time };
    });
  }

  /** เรียกลูกสมุนทุกตัวมาล้อมจุดนี้ทันที (ท่าผสมจุดระเบิดซากศพ) */
  gather(x: number, y: number): void {
    this.minions.forEach((m, i) => {
      const a = (i / this.minions.length) * Math.PI * 2;
      this.w.fx.glow(m.x, m.y, 16, 0x9ff5dd, 0.25);
      m.x = x + Math.cos(a) * 34;
      m.y = y + Math.sin(a) * 34;
    });
  }

  /** ถึงจุดที่สั่ง: ฟันเป็นวง */
  private strike(m: Minion, o: Order): void {
    const w = this.w;
    const r = o.r * (m.big ? 1.5 : 1);
    w.fx.slash(m.x, m.y, r, 0, Math.PI * 2, 0x9ff5dd);
    const near = w.inRadius(m.x, m.y, r).sort((a, b) => (a.x - m.x) ** 2 + (a.y - m.y) ** 2 - (b.x - m.x) ** 2 - (b.y - m.y) ** 2);
    near.forEach((e, i) => w.damage(e, o.damage * (i ? o.splash : 1), o.dtype, o.skillId, 70, m.x, m.y));
  }

  /** ลูกสมุนทุกตัวระเบิดพร้อมกัน (ท่าไม้ตาย จุดระเบิดซากศพ) — คืนจำนวนที่ระเบิด */
  detonate(damage: number, r: number): number {
    const w = this.w;
    for (const m of this.minions) {
      const rr = m.big ? r * 1.4 : r;
      w.fx.ring(m.x, m.y, rr, 0x9ff5dd, 0.35);
      w.fx.burst(m.x, m.y, 0x9ff5dd, 12);
      for (const e of w.inRadius(m.x, m.y, rr)) w.damage(e, damage * Math.max(1, m.big * 0.7), 'phys', 'ult_legion', 120, m.x, m.y);
      m.atk = 0.8;
    }
    return this.minions.length;
  }

  private updateMinions(dt: number): void {
    const w = this.w;
    const { run, player: p, now } = w;
    const s = this.minionSkill;
    const st = s ? run.cast(s).st : null;
    // ลูกสมุนชั่วคราวที่ไม่มีสกิลศพรับใช้: ใช้ค่าตามเลเวลของฮีโร่
    const damage = (st ? st.damage : 10 + run.level * 1.5) * (1 + run.fx.minionDmg) * (s?.flags.hand ? ORDERS.minion!.auto : 1);
    const every = st ? st.cooldown * run.stats.cooldown : 0.8;
    const speed = st?.speed || 185;
    const size = st ? st.area : 1;
    const dtype: DamageType = s?.def.dmgType ?? 'phys';
    const skillId = s?.def.id ?? 'ult_legion';
    const knock = s?.evolved ? 90 : 30;
    const mineSkill = run.hasPair('bombers') ? run.getSkill('plague_mine') : undefined;

    this.think -= dt;
    let targets: Enemy[] | null = null;
    if (this.think <= 0) {
      this.think = 0.22;
      targets = this.minions.length ? w.targets(LEASH, Math.min(12, this.minions.length * 2)) : [];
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
        const tg = m.big ? this.giantTarget() : targets.length ? targets[i % targets.length] : null;
        m.target = tg;
        m.targetId = tg?.id ?? 0;
      }
      let tg = m.target;
      if (tg && (!tg.alive || tg.id !== m.targetId)) tg = m.target = null;

      // ไม่มีเป้า: กลับมาเดินเป็นวงรอบตัวผู้เล่น
      const a = (i / Math.max(1, this.minions.length)) * Math.PI * 2 + now * 0.4;
      // ศพยักษ์ไม่มีเป้า: ไปยืนรอที่จุดเล็ง
      const at = m.big && !tg ? w.aimPoint : null;
      const go = m.rush;
      const gx = go ? go.x : tg ? tg.x : at ? at.x : p.x + Math.cos(a) * 46;
      const gy = go ? go.y : tg ? tg.y : at ? at.y : p.y + Math.sin(a) * 46;
      const dx = gx - m.x;
      const dy = gy - m.y;
      const d = Math.hypot(dx, dy) || 1;
      const scale = size * (m.big ? COLOSSUS.size : 1);
      const reach = go ? 6 : tg ? tg.radius + 14 * scale : 4;
      if (d > reach) {
        const step = Math.min(d - reach + 1, (go ? RUSH.speed : speed * (tg ? 1 : 1.25)) * dt);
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
      m.bomb -= dt;
      if (go) {
        if (d > 10 && (go.t -= dt) > 0) w.fx.glow(m.x, m.y, 10, 0x9ff5dd, 0.12);
        else {
          m.rush = null;
          m.atk = every;
          m.img.setScale(scale * 1.35);
          this.strike(m, go);
        }
      } else if (tg && d <= reach + 6 && m.atk <= 0) {
        m.atk = every;
        if (m.big) this.cleave(m, tg, damage * m.big * COLOSSUS.dmg, dtype, skillId, size);
        else w.damage(tg, damage, dtype, skillId, knock, m.x, m.y);
        m.img.setScale(scale * 1.25);
        if (mineSkill && m.bomb <= 0) {
          m.bomb = BOMBERS.every;
          this.miniMine(mineSkill, tg.x, tg.y);
        }
      }
      const sc = m.img.scaleX + (scale - m.img.scaleX) * Math.min(1, dt * 10);
      m.img
        .setPosition(m.x, m.y + Math.sin(now * 9 + i) * 1.5)
        .setScale(sc)
        .setFlipX(dx < 0)
        .setTint(0x9ff5dd)
        .setAlpha(m.life !== Infinity && m.life < 1.5 ? 0.55 : 0.95);
    }
  }

  /** หน่วยพลีชีพ: กับดักขนาดเล็กของสกิลกับดักหมอกพิษ */
  private miniMine(s: OwnedSkill, x: number, y: number): void {
    const { st, area } = this.w.run.cast(s);
    this.mine({
      x, y, r: 80 * area * BOMBERS.r, life: BOMBERS.life, damage: st.damage * BOMBERS.dmg, dtype: s.def.dmgType, skillId: s.def.id, color: s.def.color,
      cloud: 0, chain: false,
    });
  }

  /** เป้าของศพยักษ์: ตัวที่ใกล้จุดเล็ง/เป้าที่ล็อกที่สุด นอกนั้นตัวที่ใกล้ผู้เล่นที่สุด */
  private giantTarget(): Enemy | null {
    const w = this.w;
    const at = w.aimPoint;
    const { x, y } = w.player;
    if (at && (at.x - x) ** 2 + (at.y - y) ** 2 <= COLOSSUS.reach ** 2) return w.nearest(at.x, at.y, 90, 1)[0] ?? null;
    return w.targets(LEASH, 1)[0] ?? null;
  }

  /** ศพยักษ์ฟันเป็นวง: เป้าหลักโดนเต็ม ตัวรอบข้างโดนบางส่วน */
  private cleave(m: Minion, tg: Enemy, damage: number, dtype: DamageType, skillId: string, size: number): void {
    const w = this.w;
    const { x, y } = tg;
    const r = COLOSSUS.r * size;
    w.fx.slash(x, y, r, Math.atan2(y - m.y, x - m.x), Math.PI * 2, 0x9ff5dd);
    for (const e of w.inRadius(x, y, r)) if (e !== tg) w.damage(e, damage * COLOSSUS.splash, dtype, skillId, 60, m.x, m.y);
    w.damage(tg, damage, dtype, skillId, 60, m.x, m.y);
  }

  // ═══════════════════════════ ภูต ═══════════════════════════
  /** ภูตลอยข้างตัว n ตน ยิงเอง (SkillSystem เรียกทุกเฟรม; s = null เพื่อซ่อน) */
  syncFamiliars(s: OwnedSkill | null, dt: number): void {
    const cast = s && this.w.run.cast(s);
    const n = cast?.st.count ?? 0;
    while (this.familiars.length < n) {
      const glow = this.img('glow', DEPTH.ally - 1).setBlendMode(Phaser.BlendModes.ADD);
      this.familiars.push({ img: this.img('pr_wisp', DEPTH.ally), glow, t: 0.3 + Math.random() * 0.5 });
    }
    while (this.familiars.length > n) {
      const f = this.familiars.pop()!;
      this.release(f.img);
      this.release(f.glow);
    }
    if (!s || !cast) return;
    const w = this.w;
    const { run, player: p, now } = w;
    const { st, area } = cast;
    for (let i = 0; i < n; i++) {
      const f = this.familiars[i];
      const a = now * 1.1 + (i * Math.PI * 2) / n;
      const x = p.x + Math.cos(a) * 40;
      const y = p.y - 6 + Math.sin(a) * 26;
      f.img.setPosition(x, y).setTint(s.def.color).setScale(1.5);
      f.glow.setPosition(x, y).setTint(s.def.color).setScale(0.6).setAlpha(0.5 + Math.sin(now * 6 + i) * 0.12);
      f.t -= dt;
      if (f.t > 0) continue;
      const tg = w.targets(AIM_RANGE, 1)[0];
      if (!tg) {
        f.t = 0.2;
        continue;
      }
      f.t = st.cooldown * run.stats.cooldown;
      const fl = s.flags;
      this.focusN = tg.id === this.focusId ? Math.min(5, this.focusN + 1) : 0;
      this.focusId = tg.id;
      const hail = !!fl.hail && ++this.hailN % fl.hail === 0;
      const mul = (1 + (fl.focus ?? 0) * this.focusN) * (hail ? 3 : 1);
      const big = hail ? 2.4 : 1;
      w.fire({
        texture: 'pr_bolt', x, y, angle: Math.atan2(tg.y - y, tg.x - x), speed: st.speed, life: st.duration,
        damage: st.damage * (1 + run.fx.minionDmg) * mul, dtype: s.def.dmgType, pierce: st.pierce + (hail ? 3 : 0), radius: 7 * area * big, scale: area * big, color: s.def.color, skillId: s.def.id, mode: 'straight',
        bounces: s.flags.ricochet ?? 0,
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
      if (pt.burnShots) w.cutBullets(pt.x, pt.y, pt.r + 8);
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
    this.totems.push({ ...spec, img, t: 0.3, pulseAt: 0 });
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
    const p = w.player;
    this.shelter = 0;
    for (let i = this.totems.length - 1; i >= 0; i--) {
      const tm = this.totems[i];
      if (tm.shelter > 0 && (p.x - tm.x) ** 2 + (p.y - tm.y) ** 2 < tm.r * tm.r) this.shelter = tm.shelter;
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
      if (tm.link > 0) this.linkTotem(tm, i);
      const hit = w.inRadius(tm.x, tm.y, tm.r);
      if (!hit.length) continue;
      sfx('zap');
      const pts = [{ x: tm.x, y: tm.y - 18 }];
      for (let k = 0; k < Math.min(4, hit.length); k++) pts.push({ x: hit[k].x, y: hit[k].y }, { x: tm.x, y: tm.y - 18 });
      w.fx.bolt(pts, tm.color);
      for (const e of hit) w.damage(e, tm.damage, tm.dtype, tm.skillId);
    }
  }

  /** สายส่งไฟ: สายฟ้าจากเสาถึงผู้เล่นและเสาใบก่อนหน้า ศัตรูที่ขวางสายโดนด้วย */
  private linkTotem(tm: Totem, i: number): void {
    const w = this.w;
    const ends: { x: number; y: number; reach: number }[] = [{ x: w.player.x, y: w.player.y, reach: LINK.me }];
    if (i > 0) ends.push({ x: this.totems[i - 1].x, y: this.totems[i - 1].y, reach: LINK.totem });
    const done = new Set<number>();
    for (const q of ends) {
      const [dx, dy] = [q.x - tm.x, q.y - tm.y];
      const d = Math.hypot(dx, dy);
      if (d > q.reach || d < 20) continue;
      w.fx.bolt([{ x: tm.x, y: tm.y - 14 }, { x: q.x, y: q.y }], tm.color);
      for (const e of w.inRadius(tm.x + dx / 2, tm.y + dy / 2, d / 2)) {
        const k = Math.max(0, Math.min(1, ((e.x - tm.x) * dx + (e.y - tm.y) * dy) / (d * d)));
        const wide = e.radius + LINK.wide;
        if (done.has(e.id) || (e.x - tm.x - dx * k) ** 2 + (e.y - tm.y - dy * k) ** 2 > wide * wide) continue;
        done.add(e.id);
        w.damage(e, tm.damage * tm.link, tm.dtype, tm.skillId);
      }
    }
  }

  // ═══════════════════════════ ของที่ตอบสนองการพุ่ง ═══════════════════════════
  /** หอกหมดทาง: ปักค้างไว้ */
  plant(p: Projectile): void {
    if (this.stuck.length >= MAX_STUCK) this.release(this.stuck.shift()!.img);
    const life = this.w.run.getSkill(p.skillId)?.flags.plant ?? 0;
    const color = p.sprite.tintTopLeft;
    const img = this.img('pr_lance', DEPTH.pickup).setPosition(p.x, p.y).setRotation(Math.PI / 2 + 0.25).setScale(Math.min(1.4, p.sprite.scaleX)).setTint(color).setAlpha(0.85);
    this.stuck.push({ img, x: p.x, y: p.y, life, damage: p.damage, scale: p.sprite.scaleX, radius: p.radius, pierce: Math.max(8, p.pierce), color, skillId: p.skillId });
  }

  /** ผู้เล่นพุ่งผ่านจุดนี้: หอกที่ปักพุ่งต่อ เสาปล่อยประจุ ระฆังลั่น */
  dashAt(x: number, y: number, dx: number, dy: number): void {
    const w = this.w;
    const near = (o: { x: number; y: number }, r = DASH_REACH) => (o.x - x) ** 2 + (o.y - y) ** 2 < r * r;
    for (let i = this.stuck.length - 1; i >= 0; i--) {
      const s = this.stuck[i];
      if (!near(s)) continue;
      this.release(s.img);
      this.stuck.splice(i, 1);
      sfx('dash');
      w.fire({
        texture: 'pr_lance', x: s.x, y: s.y, angle: Math.atan2(dy, dx), speed: 820, life: 0.7, damage: s.damage * 2, dtype: 'magic', pierce: s.pierce,
        radius: s.radius, scale: s.scale, color: s.color, skillId: s.skillId, mode: 'straight', child: true,
      });
    }
    for (const tm of this.totems) {
      if (!tm.dashPulse || w.now < tm.pulseAt || !near(tm)) continue;
      tm.pulseAt = w.now + 1;
      const r = tm.r * 1.25;
      sfx('zap');
      w.fx.ring(tm.x, tm.y, r, tm.color, 0.35);
      w.fx.burst(tm.x, tm.y, tm.color, 14);
      for (const e of w.inRadius(tm.x, tm.y, r)) w.damage(e, tm.damage * tm.dashPulse, tm.dtype, tm.skillId, 90, tm.x, tm.y);
    }
    for (let i = this.bells.length - 1; i >= 0; i--) {
      const b = this.bells[i];
      if (!b.dashToll || !near(b)) continue;
      b.toll *= b.dashToll;
      this.endBell(i, true);
    }
  }

  private updateStuck(dt: number): void {
    for (let i = this.stuck.length - 1; i >= 0; i--) {
      const s = this.stuck[i];
      s.life -= dt;
      if (s.life > 0) {
        if (s.life < 1) s.img.setAlpha(s.life * 0.85);
        continue;
      }
      this.release(s.img);
      this.stuck.splice(i, 1);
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

  // ═══════════════════════════ ระฆัง ═══════════════════════════
  bell(spec: BellSpec): void {
    if (this.bells.length >= MAX_BELLS) this.endBell(0, false);
    const img = this.img(iconKey('hollow_bell'), DEPTH.ally).setPosition(spec.x, spec.y - 20).setScale(2);
    this.bells.push({ ...spec, img, t: 0.25 });
    this.w.fx.ring(spec.x, spec.y, spec.r, spec.color, 0.3);
  }

  private endBell(i: number, blast: boolean): void {
    const w = this.w;
    const b = this.bells[i];
    if (blast) {
      const r = b.r * 1.15;
      sfx('nova');
      w.fx.ring(b.x, b.y, r, b.color, 0.4);
      w.fx.burst(b.x, b.y, b.color, 16);
      for (const e of w.inRadius(b.x, b.y, r)) {
        w.damage(e, b.damage * BELL_FINAL * b.toll, b.dtype, b.skillId);
        if (b.stun && e.alive && e.def.kind !== 'prop') e.stunT = Math.max(e.stunT, e.def.kind === 'normal' ? 1 : 0.25);
      }
    }
    this.release(b.img);
    this.bells.splice(i, 1);
  }

  private updateBells(dt: number): void {
    const w = this.w;
    const g = this.g;
    const storm = this.bells.length > 0 && w.run.hasPair('firestorm');
    for (let i = this.bells.length - 1; i >= 0; i--) {
      const b = this.bells[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.endBell(i, true);
        continue;
      }
      if (b.drift > 0) {
        const to = w.nearest(b.x, b.y, b.r * 2.2, 10);
        if (to.length) {
          const mx = to.reduce((q, e) => q + e.x, 0) / to.length - b.x;
          const my = to.reduce((q, e) => q + e.y, 0) / to.length - b.y;
          const d = Math.hypot(mx, my);
          if (d > 6) {
            b.x += (mx / d) * b.drift * dt;
            b.y += (my / d) * b.drift * dt;
            b.img.setPosition(b.x, b.y - 20);
          }
        }
      }
      // วงนอกคงที่ + วงในหดเข้าหาระฆัง บอกทิศที่ศัตรูถูกดูด
      g.fillStyle(b.color, 0.07).fillCircle(b.x, b.y, b.r);
      g.lineStyle(2, b.color, 0.55).strokeCircle(b.x, b.y, b.r);
      g.lineStyle(2, b.color, 0.35).strokeCircle(b.x, b.y, b.r * (1 - ((w.now * 1.6) % 1) * 0.85));
      b.img.setRotation(Math.sin(w.now * 11) * 0.28);
      const pull = (b.grip ? 830 : 520) * dt;
      const inside = w.inRadius(b.x, b.y, b.r);
      for (const e of inside) {
        if (e.def.kind !== 'normal' || e.affix === 'armored' || (e.elite && !b.grip)) continue;
        const dx = b.x - e.x;
        const dy = b.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 14) continue;
        e.kx += (dx / d) * pull;
        e.ky += (dy / d) * pull;
      }
      b.t -= dt;
      if (b.t > 0) continue;
      b.t = BELL_TICK;
      if (!inside.length) continue;
      w.fx.ring(b.x, b.y, b.r * 0.5, b.color, 0.2);
      for (const e of inside) w.damage(e, b.damage, b.dtype, b.skillId);
      if (storm) this.firestorm(b);
    }
  }

  /** พายุเพลิงวน: มีกองไฟของทางเพลิงอยู่ในวงระฆัง → ทั้งวงลุกเป็นไฟ */
  private firestorm(b: Bell): void {
    const w = this.w;
    const s = w.run.getSkill('ember_trail');
    if (!s || !this.patches.some((q) => q.skillId === s.def.id && (q.x - b.x) ** 2 + (q.y - b.y) ** 2 < (b.r + q.r) ** 2)) return;
    const { st } = w.run.cast(s);
    w.fx.glow(b.x, b.y, b.r, s.def.color, 0.3);
    for (let i = 0; i < 3; i++) {
      const a = w.now * 5 + (i * Math.PI * 2) / 3;
      w.fx.burst(b.x + Math.cos(a) * b.r * 0.6, b.y + Math.sin(a) * b.r * 0.6, s.def.color, 4);
    }
    for (const e of w.inRadius(b.x, b.y, b.r)) w.damage(e, st.damage * FIRESTORM.dmg, s.def.dmgType, s.def.id);
  }

  // ═══════════════════════════ ร่างเงา ═══════════════════════════
  shade(spec: ShadeSpec): void {
    if (this.shades.length >= MAX_SHADES) {
      this.release(this.shades[0].img);
      this.shades.shift();
    }
    const img = this.img(spec.texture, DEPTH.ally - 1).setPosition(spec.x, spec.y).setTint(spec.color).setAlpha(0.6).setFlipX(spec.flip);
    this.shades.push({ ...spec, img, left: spec.twice ? 2 : 1, fade: 0 });
    this.w.fx.glow(spec.x, spec.y, 20, spec.color, 0.25);
  }

  /** ทิ้งร่างเงาของสกิลนี้ไว้ที่จุด (x, y) — เรียกจาก SkillSystem ตามคูลดาวน์ และจาก Actions ตอนพุ่งหลบ */
  shadeFor(s: OwnedSkill, x: number, y: number, mul = 1): void {
    const { run, player } = this.w;
    const { st, area } = run.cast(s);
    this.shade({
      x, y, r: 78 * area, arm: st.duration, damage: st.damage * mul, dtype: s.def.dmgType, skillId: s.def.id, color: s.def.color,
      twice: s.evolved && !!s.def.evoFlags?.doublePulse, texture: this.w.heroTex, flip: Math.cos(player.facing) < 0,
    });
  }

  /** เงามือมีด: ขว้างมีดของสกิลมีดใส่ตัวที่ใกล้ร่างเงาที่สุด */
  private throwKnives(sh: Shade): void {
    const w = this.w;
    const s = w.run.getSkill('daggers')!;
    const { st, area } = w.run.cast(s);
    const to = w.nearest(sh.x, sh.y, KNIVES.reach, KNIVES.n);
    for (let i = 0; to.length && i < KNIVES.n; i++) {
      const e = to[i % to.length];
      w.fire({
        texture: 'pr_dagger', x: sh.x, y: sh.y, angle: Math.atan2(e.y - sh.y, e.x - sh.x) + (i >= to.length ? (i - to.length + 1) * 0.16 : 0), speed: st.speed, life: st.duration,
        damage: st.damage * KNIVES.dmg, dtype: s.def.dmgType, pierce: st.pierce, radius: 7 * area, scale: area, color: s.def.color, skillId: s.def.id, mode: 'straight', child: true,
      });
    }
  }

  private updateShades(dt: number): void {
    const w = this.w;
    const knives = this.shades.length > 0 && w.run.hasPair('knives');
    for (let i = this.shades.length - 1; i >= 0; i--) {
      const sh = this.shades[i];
      if (sh.left > 0) {
        sh.arm -= dt;
        sh.img.setAlpha(0.5 + Math.sin(w.now * 14 + i) * 0.12);
        if (sh.arm > 0) continue;
        sfx('dash');
        w.fx.slash(sh.x, sh.y, sh.r, 0, Math.PI * 2, sh.color);
        for (const e of w.inRadius(sh.x, sh.y, sh.r)) w.damage(e, sh.damage, sh.dtype, sh.skillId, 110, sh.x, sh.y);
        if (knives) this.throwKnives(sh);
        sh.arm = 0.28;
        if (--sh.left <= 0) sh.fade = 0.25;
        continue;
      }
      sh.fade -= dt;
      if (sh.fade <= 0) {
        this.release(sh.img);
        this.shades.splice(i, 1);
      } else sh.img.setAlpha(sh.fade * 2);
    }
  }

  // ═══════════════════════════ ของที่โยนโค้ง ═══════════════════════════
  lob(spec: LobSpec): void {
    const img = this.img(spec.texture, DEPTH.shot).setPosition(spec.x0, spec.y0).setScale(spec.scale);
    this.lobs.push({ ...spec, img, t: 0 });
  }

  private updateLobs(dt: number): void {
    for (let i = this.lobs.length - 1; i >= 0; i--) {
      const l = this.lobs[i];
      l.t += dt;
      const k = Math.min(1, l.t / l.time);
      l.img.setPosition(l.x0 + (l.x - l.x0) * k, l.y0 + (l.y - l.y0) * k - Math.sin(k * Math.PI) * 46).setRotation(l.t * 16);
      if (k < 1) continue;
      this.release(l.img);
      this.lobs.splice(i, 1);
      l.land();
    }
  }

  // ═══════════════════════════ วงจร ═══════════════════════════
  update(dt: number): void {
    this.g.clear();
    this.updateMinions(dt);
    this.updatePatches(dt);
    this.updateTotems(dt);
    this.updateMines(dt);
    this.updateBells(dt);
    this.updateShades(dt);
    this.updateLobs(dt);
    this.updateStuck(dt);
  }

  /** เข้าด่านใหม่: เก็บของที่วางไว้ทั้งหมด (ลูกสมุนและภูตตามผู้เล่นไปด้วย) */
  clearField(): void {
    for (const pt of this.patches) this.release(pt.img);
    for (const tm of this.totems) this.release(tm.img);
    for (const mn of this.mines) this.release(mn.img);
    for (const b of this.bells) this.release(b.img);
    for (const sh of this.shades) this.release(sh.img);
    for (const l of this.lobs) this.release(l.img);
    for (const q of this.stuck) this.release(q.img);
    this.stuck.length = 0;
    this.shelter = 0;
    this.patches.length = this.totems.length = this.mines.length = this.bells.length = this.shades.length = this.lobs.length = 0;
  }
}
