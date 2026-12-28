import Phaser from 'phaser';
import { DEPTH } from '../config';
import { sfx } from '../core/sfx';
import { ENEMIES } from '../data/enemies';
import { GOALS, type GoalId } from '../data/stages';
import type { Enemy } from '../entities/Enemy';
import { t } from '../i18n';
import { STRINGS } from '../i18n/strings';
import type { MapMark } from './FieldMap';
import type { World } from './World';

/** เป้าหมายเริ่มหลังเข้าด่านกี่วินาที */
const START_AT = 8;
const SEAL = { n: 3, r: 85, time: 5, dist: 480 };
/** เกวียน: ระยะที่ต้องอยู่ใกล้, ความเร็ว, ระยะทาง, เลือด, ดาเมจต่อวิต่อศัตรูที่เกาะ (นับไม่เกิน max ตัว), วงแห้งตอนน้ำท่วม */
const CART = { near: 150, speed: 30, dist: 1050, hp: 150, dps: 4, max: 5, radius: 42, dry: 130 };
const HUNT = { n: 3, rest: 4, hpMul: 1.4 };
const GOLD = 0xfeae34;
const TEAL = 0x2ce8f5;
const RED = 0xe84537;

interface Rift {
  x: number;
  y: number;
  f: number;
  done: boolean;
  img: Phaser.GameObjects.Image;
}

interface Cart {
  x: number;
  y: number;
  tx: number;
  ty: number;
  /** ระยะทางทั้งหมด */
  dist: number;
  hp: number;
  img: Phaser.GameObjects.Image;
  flag: Phaser.GameObjects.Image;
}

/**
 * เป้าหมายด่าน (ด่าน 2–3): ปิดผนึก / คุ้มกัน / ล่า — เลือกมาพร้อมเส้นทาง
 * บอสมาตามเวลาเดิมเสมอ ผู้เล่นจึงถึงบอสด้วยบิลด์ระดับเดิม ทำเป้าหมายสำเร็จก่อนนั้น = บอสเลือดน้อยลง + เลือกรางวัล 1 อย่าง
 * ด่านที่มีเป้าหมายจะไม่มีค่าหัว (เป้าหมายแทนที่ค่าหัว รางวัลชุดเดียวกัน)
 */
export class Objectives {
  /** ข้อความสถานะ (HUD) */
  label = '';
  /** ทำเป้าหมายของด่านนี้สำเร็จแล้ว */
  done = false;
  spawnMul = 1;
  /** จุดที่ต้องไป (วงแคบใช้เลือกทิศที่จะเลื่อนไป) */
  target: { x: number; y: number } | null = null;

  private goal: GoalId = 'survive';
  private active = false;
  private started = false;
  private rifts: Rift[] = [];
  private cart: Cart | null = null;
  private slain = 0;
  private sent = 0;
  private nextAt = 0;
  private prey: { e: Enemy; id: number } | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly w: World,
    private readonly onDone: () => void,
  ) {}

  beginStage(goal: GoalId): void {
    this.clear();
    this.goal = goal;
    this.done = this.started = false;
  }

  private clear(): void {
    for (const r of this.rifts) r.img.destroy();
    this.rifts = [];
    this.cart?.img.destroy();
    this.cart?.flag.destroy();
    this.cart = null;
    if (this.prey?.e.alive && this.prey.e.id === this.prey.id) this.prey.e.bounty = false;
    this.prey = null;
    this.slain = this.sent = this.nextAt = 0;
    this.active = false;
    this.label = '';
    this.spawnMul = 1;
    this.target = null;
    if (this.w.rules) this.w.rules.dry = null;
  }

  /** จุดของเป้าหมายด่าน (เรดาร์/แผนที่) */
  marks(): MapMark[] {
    const out: MapMark[] = [];
    const name = GOALS[this.goal].name;
    for (const r of this.rifts) if (!r.done) out.push({ kind: 'goal', x: r.x, y: r.y, name });
    const c = this.cart;
    if (c) out.push({ kind: 'goal', x: c.x, y: c.y, name: STRINGS.mapCart }, { kind: 'goal', x: c.tx, y: c.ty, name: STRINGS.mapCartEnd });
    const m = this.prey;
    if (m && m.e.alive && m.e.id === m.id && m.e.hideT <= 0) out.push({ kind: 'goal', x: m.e.x, y: m.e.y, name: m.e.def.name });
    return out;
  }

  private start(): void {
    this.started = this.active = true;
    const w = this.w;
    const p = w.player;
    const a0 = Math.random() * Math.PI * 2;
    const place = (a: number, d: number, r: number) => {
      const q = w.rules.ground(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d);
      return w.terrain.free(q.x, q.y, r);
    };
    if (this.goal === 'seal') {
      for (let i = 0; i < SEAL.n; i++) {
        const { x, y } = place(a0 + (i / SEAL.n) * Math.PI * 2, SEAL.dist, 34);
        const img = this.scene.add.image(x, y, 'zn_vent').setTint(0xd176d0).setDepth(DEPTH.zone).setScale(1.2);
        this.rifts.push({ x, y, f: 0, done: false, img });
      }
    } else if (this.goal === 'escort') {
      const from = place(a0, 200, 24);
      const to = place(a0, 200 + CART.dist, 30);
      const flag = this.scene.add.image(to.x, to.y, 'casket').setDepth(DEPTH.pickup).setAlpha(0.45);
      const img = this.scene.add.image(from.x, from.y, 'cart').setDepth(DEPTH.solid);
      this.cart = { ...from, tx: to.x, ty: to.y, dist: Math.hypot(to.x - from.x, to.y - from.y) || 1, hp: CART.hp, img, flag };
    }
    sfx('chest');
    w.toast(t('goalStart', { name: t(GOALS[this.goal].name), desc: t(GOALS[this.goal].desc) }), 'item');
  }

  /** paused = กำลังดวลเดี่ยว: ผู้เล่นออกจากวงไม่ได้ เป้าหมายจึงหยุดรอ */
  update(dt: number, cam: Phaser.Cameras.Scene2D.Camera, paused: boolean): void {
    this.spawnMul = 1;
    if (this.goal === 'survive' || this.done) return;
    if (this.w.bossUp) {
      if (this.active) {
        this.clear();
        this.w.toast(t('goalLate'), 'info');
      }
      return;
    }
    if (!this.started) {
      if (this.w.stageTime >= START_AT && !paused) this.start();
      return;
    }
    if (!this.active) return;
    if (this.goal === 'seal') this.updateSeal(dt, cam);
    else if (this.goal === 'escort') this.updateCart(dt, cam, paused);
    else this.updateHunt(dt, cam, paused);
  }

  private finish(ok: boolean): void {
    this.clear();
    if (ok) {
      this.done = true;
      this.w.run.bounties++;
      sfx('evolve');
      this.w.toast(t('goalDone', { name: t(GOALS[this.goal].name) }), 'item');
      this.onDone();
    } else {
      sfx('boss');
      this.w.toast(t('goalFail', { name: t(GOALS[this.goal].name) }), 'info');
    }
  }

  private updateSeal(dt: number, cam: Phaser.Cameras.Scene2D.Camera): void {
    const w = this.w;
    const p = w.player;
    let near: Rift | null = null;
    let bd = Infinity;
    for (const r of this.rifts) {
      if (r.done) continue;
      const d2 = (p.x - r.x) ** 2 + (p.y - r.y) ** 2;
      if (d2 <= SEAL.r * SEAL.r) {
        r.f += dt / SEAL.time;
        this.spawnMul = 1.3;
      }
      w.hazards.circle(r.x, r.y, SEAL.r, r.f, 0xd176d0);
      r.img.setRotation(w.now * 0.8);
      if (r.f >= 1) {
        r.done = true;
        r.img.setTint(0x5a6988).setAlpha(0.5);
        w.fx.ring(r.x, r.y, 170, 0xd176d0, 0.5);
        sfx('chest');
        continue;
      }
      if (d2 < bd) {
        bd = d2;
        near = r;
      }
    }
    const have = this.rifts.filter((r) => r.done).length;
    if (!near) return this.finish(true);
    this.target = near;
    w.hazards.pointer(cam, near.x, near.y, 0xd176d0);
    this.label = `${t(GOALS.seal.name)} ${have}/${SEAL.n}${near.f > 0 ? ` · ${Math.floor(near.f * 100)}%` : ''}`;
  }

  private updateCart(dt: number, cam: Phaser.Cameras.Scene2D.Camera, paused: boolean): void {
    const w = this.w;
    const p = w.player;
    const c = this.cart!;
    const near = (p.x - c.x) ** 2 + (p.y - c.y) ** 2 <= CART.near * CART.near;
    const dx = c.tx - c.x;
    const dy = c.ty - c.y;
    const left = Math.hypot(dx, dy);
    let on = 0;
    if (!paused) {
      if (near && left > 1) {
        const step = Math.min(left, CART.speed * dt);
        c.x += (dx / left) * step;
        c.y += (dy / left) * step;
      }
      for (const e of w.inRadius(c.x, c.y, CART.radius)) if (e.def.kind !== 'prop' && e.damage > 0 && e.hideT <= 0) on++;
      c.hp -= Math.min(on, CART.max) * CART.dps * dt;
    }
    c.img.setPosition(c.x, c.y + (near ? Math.sin(w.now * 12) * 1 : 0)).setFlipX(dx < 0);
    c.img.setTint(on && Math.sin(w.now * 20) > 0 ? 0xff9a8a : 0xffffff);
    w.hazards.circle(c.x, c.y, CART.near, 0, near ? TEAL : GOLD);
    w.hazards.aura(c.x, c.y, CART.radius, on ? RED : TEAL, 0.9);
    w.hazards.pointer(cam, near ? c.tx : c.x, near ? c.ty : c.y, near ? TEAL : GOLD);
    this.target = c;
    w.rules.dry = { x: c.x, y: c.y, r: CART.dry };
    this.label = `${t(GOALS.escort.name)} ${Math.floor(Math.max(0, 1 - left / c.dist) * 100)}% · ${t('cartHp', { n: Math.max(0, Math.ceil((c.hp / CART.hp) * 100)) })}`;
    if (c.hp <= 0) {
      w.fx.burst(c.x, c.y, 0xbd6c4a, 24);
      this.finish(false);
    } else if (left < 20) this.finish(true);
  }

  private updateHunt(dt: number, cam: Phaser.Cameras.Scene2D.Camera, paused: boolean): void {
    const w = this.w;
    const p = w.player;
    if (this.prey && (!this.prey.e.alive || this.prey.e.id !== this.prey.id)) {
      this.prey = null;
      this.slain++;
      this.nextAt = HUNT.rest;
    }
    if (this.slain >= HUNT.n) return this.finish(true);
    if (!this.prey && !paused && (this.nextAt -= dt) <= 0) {
      const ids = w.run.stage >= 2 ? ['brute', 'charger', 'bulwark'] : ['charger', 'skeleton', 'brute'];
      const a = Math.random() * Math.PI * 2;
      const at = w.terrain.free(p.x + Math.cos(a) * 430, p.y + Math.sin(a) * 430, 20);
      const e = w.spawnAt(ENEMIES[ids[this.sent % ids.length]], at.x, at.y, { elite: true, quiet: true, hpMul: HUNT.hpMul });
      if (e) {
        e.bounty = true;
        this.sent++;
        this.prey = { e, id: e.id };
        w.toast(t('huntNext', { n: this.sent, name: t(e.def.name) }), 'warn');
      } else this.nextAt = 1;
    }
    const m = this.prey?.e;
    this.target = m ?? null;
    if (m && m.hideT <= 0) {
      w.hazards.aura(m.x, m.y, m.radius + 9, GOLD, 0.9);
      w.hazards.pointer(cam, m.x, m.y, GOLD);
    }
    this.label = `${t(GOALS.hunt.name)} ${this.slain}/${HUNT.n}`;
  }
}
