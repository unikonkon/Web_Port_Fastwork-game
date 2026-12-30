import Phaser from 'phaser';
import { DEPTH, PACE, STAGE_LEN } from '../config';
import type { Rng } from '../core/rng';
import type { L } from '../core/types';
import { OMEN_TIME, OMENS } from '../data/curses';
import { sfx } from '../core/sfx';
import { BOUNTIES, CASKET, type BountyKind } from '../data/bounties';
import { crowd, CURVE } from '../data/difficulty';
import { ENEMIES } from '../data/enemies';
import type { Enemy } from '../entities/Enemy';
import { t } from '../i18n';
import { STRINGS } from '../i18n/strings';
import type { MapMark } from './FieldMap';
import { SHRINE_BUFFS, SHRINE_TIME } from './Terrain';
import type { World } from './World';

export type EventKind = 'ring' | 'mimic' | 'altar' | 'moon' | 'merchant' | 'pact' | 'gate' | 'duel' | 'spirit' | 'coffin';

const KINDS: EventKind[] = ['ring', 'mimic', 'altar', 'moon', 'merchant', 'pact', 'gate', 'duel', 'spirit', 'coffin'];
/** รอบหนึ่งมี 6 ช่อง (ด่านละ 2): พ่อค้ามาทุกรอบ (ช่อง 2–4) อีก 5 ช่องสุ่มจาก 9 แบบที่เหลือ */
const SLOTS = 6;
/** เวลาของเหตุการณ์ 2 ครั้งในแต่ละด่าน (วินาทีนับจากต้นด่าน ≈ 1/3 และ 2/3 ของด่าน) และเวลาที่ค่าหัวขึ้น — ผูกกับความยาวด่าน */
const EVENT_AT = [Math.round(STAGE_LEN * 0.325), Math.round(STAGE_LEN * 0.675)];
const EVENT_JITTER = STAGE_LEN / 12;
/** ด่านสุดท้าย: พ่อค้าแวะมาอีกรอบก่อนบอสใหญ่กี่วินาที (= เวลาที่แผงตั้งอยู่) — เหรียญที่เก็บมาทั้งรอบจึงมีที่ใช้เสมอ */
const LAST_SHOP = 45;
const BOUNTY_AT = STAGE_LEN / 8;
const BOUNTY_JITTER = STAGE_LEN / 20;
const ALTAR_R = 100;
const ALTAR_TIME = 7;
const ALTAR_LIFE = 50;
/** จันทร์เลือด: EXP ×2 ตลอดช่วง — สั้นลงตามอัตราเร่งของรอบ ไม่ให้กินสัดส่วนของด่านมากขึ้น */
const MOON_TIME = Math.round(25 / PACE);
const MIMIC_LIFE = 25;
const STALL_R = 64;
const STALL_LIFE = LAST_SHOP;
const OBELISK_R = 60;
const OBELISK_LIFE = 45;
const GUARD_R = 210;
const GUARD_WINDOW = 80;
/** ประตูผี: ยืนปิดกี่วิ / เปิดค้างได้กี่วิ / ศัตรูทะลักกี่ตัวถ้าปิดไม่ทัน */
const GATE = { r: 90, time: 5, life: 26, every: 1.2, burst: 18, coins: 15 };
/** ดวลเดี่ยว: วงปิดกั้นผู้เล่นไว้ข้างใน และดันศัตรูตัวอื่นออก */
const DUEL = { r: 270, time: 32, hpMul: 1.5, coins: 30, push: 420 };
/** วิญญาณหลงทาง: เดินตามผู้เล่นเมื่ออยู่ใกล้ ศัตรูที่แตะตัวทำให้จางลง */
const SPIRIT = { near: 120, speed: 140, dist: 680, life: 55, hp: 100, dps: 6 };
const COFFIN = { r: 40, life: 45, coins: 20 };
const GOLD = 0xfeae34;
const TEAL = 0x2ce8f5;
const BLOOD = 0xe84537;
const PURPLE = 0xd176d0;

interface Altar {
  x: number;
  y: number;
  img: Phaser.GameObjects.Image;
  progress: number;
  life: number;
}

interface Stand {
  x: number;
  y: number;
  imgs: Phaser.GameObjects.Image[];
  life: number;
  /** ผู้เล่นต้องเดินออกจากวงก่อน จึงเปิดหน้าต่างได้อีกครั้ง */
  armed: boolean;
}

interface Gate {
  x: number;
  y: number;
  img: Phaser.GameObjects.Image;
  f: number;
  life: number;
  next: number;
}

interface Duel {
  x: number;
  y: number;
  e: Enemy;
  id: number;
  t: number;
}

interface Spirit {
  x: number;
  y: number;
  tx: number;
  ty: number;
  hp: number;
  life: number;
  img: Phaser.GameObjects.Image;
  dest: Phaser.GameObjects.Image;
}

interface Bounty {
  kind: BountyKind;
  need: number;
  have: number;
  /** เวลาที่เหลือ */
  t: number;
  /** ค่าตัวนับของรอบตอนเริ่ม */
  base: number;
  marks: { e: Enemy; id: number }[];
  casket?: { x: number; y: number; hp: number; img: Phaser.GameObjects.Image; window: number };
}

export interface DirectorHooks {
  /** ทำพิธีที่แท่นบูชาสำเร็จ */
  altarDone(x: number, y: number): void;
  /** จันทร์เลือดเริ่ม/จบ */
  moon(active: boolean): void;
  /** เดินเข้าแผงพ่อค้า */
  openShop(): void;
  /** แตะศิลาพันธะ */
  openPact(): void;
  /** ทำค่าหัวสำเร็จ */
  bountyDone(): void;
}

/**
 * ตัวกำกับเหตุการณ์กลางรอบ
 * - เหตุการณ์ 10 แบบ ด่านละ 2 อย่าง: พ่อค้าเร่มาทุกรอบ อีก 5 ช่องสุ่มจาก 9 แบบ แต่ละรอบจึงไม่เหมือนกัน
 * - ค่าหัว: ภารกิจย่อยของด่านที่ไม่มีเป้าหมายด่าน (ด่าน 1 และช่วงไม่สิ้นสุด) สำเร็จแล้วได้เลือกรางวัล
 * ทำให้รอบมีจังหวะขึ้นลงและมีเรื่องให้ตัดสินใจ แทนที่ศัตรูจะหนาขึ้นเรื่อย ๆ อย่างเดียว
 */
export class Director {
  /** ข้อความสถานะเหตุการณ์ (HUD แสดงใต้นาฬิกา) */
  label = '';
  /** ข้อความค่าหัวที่กำลังทำ (HUD) */
  bountyLabel = '';
  spawnMul = 1;
  speedMul = 1;
  xpMul = 1;
  /** หลังบอสใหญ่ (โหมดไม่สิ้นสุด): สุ่มเหตุการณ์ไปเรื่อย ๆ */
  freeRoam = false;

  private readonly order: EventKind[];
  private queue: { at: number; kind: EventKind }[] = [];
  private bountyAt = Infinity;
  /** ด่านนี้มีเป้าหมายแทนค่าหัว (โหมดไม่สิ้นสุดจึงไม่สุ่มค่าหัวเพิ่ม) */
  private noBounty = false;
  private lastShopAt = Infinity;
  private altar: Altar | null = null;
  private mimic: Enemy | null = null;
  private mimicId = 0;
  private moonT = 0;
  private stall: Stand | null = null;
  private obelisk: Stand | null = null;
  private bounty: Bounty | null = null;
  private gate: Gate | null = null;
  private fight: Duel | null = null;
  private spirit: Spirit | null = null;
  private coffin: Stand | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly w: World,
    private readonly rng: Rng,
    private readonly hooks: DirectorHooks,
  ) {
    const pool = KINDS.filter((k) => k !== 'merchant');
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    this.order = pool.slice(0, SLOTS - 1);
    // ไม่มาช่องแรก (ยังไม่มีเหรียญ) และไม่มาด่านสุดท้าย (ด่านนั้นมีพ่อค้าก่อนบอสใหญ่อยู่แล้ว)
    this.order.splice(1 + Math.floor(rng() * (SLOTS - 3)), 0, 'merchant');
  }

  /** กำลังดวลเดี่ยว */
  get dueling(): boolean {
    return !!this.fight;
  }

  /** จุดของเหตุการณ์ที่ผู้เล่นต้องเดินไป */
  get target(): { x: number; y: number } | null {
    const s = this.spirit;
    const p = this.w.player;
    // วิญญาณเดินตามอยู่ = จุดหมายคือศาล
    const lead = s && (s.x - p.x) ** 2 + (s.y - p.y) ** 2 < SPIRIT.near ** 2 ? { x: s.tx, y: s.ty } : s;
    return this.gate ?? this.altar ?? lead ?? this.stall ?? this.obelisk ?? this.coffin ?? this.bounty?.casket ?? null;
  }

  /** จุดของเหตุการณ์และค่าหัวทั้งหมดในสนาม (เรดาร์/แผนที่) */
  marks(): MapMark[] {
    const out: MapMark[] = [];
    const at = (o: { x: number; y: number } | null | undefined, name: L, kind: MapMark['kind'] = 'event') => {
      if (o) out.push({ kind, x: o.x, y: o.y, name });
    };
    at(this.altar, STRINGS.evAltar);
    at(this.gate, STRINGS.evGate);
    at(this.obelisk, STRINGS.evPact);
    at(this.coffin, STRINGS.evCoffin);
    at(this.stall, STRINGS.evMerchant, 'merchant');
    const s = this.spirit;
    if (s) {
      at(s, STRINGS.evSpirit);
      at({ x: s.tx, y: s.ty }, STRINGS.mapSpiritEnd);
    }
    const foe = (o: { e: Enemy; id: number } | null, name: L, kind: MapMark['kind']) => {
      if (o && o.e.alive && o.e.id === o.id && o.e.hideT <= 0) at(o.e, name, kind);
    };
    if (this.mimic) foe({ e: this.mimic, id: this.mimicId }, this.mimic.def.name, 'event');
    foe(this.fight, STRINGS.evDuel, 'event');
    const b = this.bounty;
    if (b) {
      at(b.casket, BOUNTIES[b.kind].name, 'goal');
      for (const m of b.marks) foe(m, BOUNTIES[b.kind].name, 'goal');
    }
    return out;
  }

  /** วงดวลเดี่ยว */
  get duelRing(): { x: number; y: number; r: number } | null {
    return this.fight && { x: this.fight.x, y: this.fight.y, r: DUEL.r };
  }

  /** เข้าด่านใหม่: เก็บของด่านเก่า แล้วจัดคิวเหตุการณ์ 2 อย่าง + ค่าหัว 1 ครั้ง (ด่านที่มีเป้าหมายไม่มีค่าหัว) + พ่อค้าก่อนบอสใหญ่ */
  beginStage(stage: number, bounty: boolean, lastShop = false): void {
    const now = this.w.now;
    this.clearField();
    this.queue = EVENT_AT.map((at, i) => ({ at: now + at + Math.round((this.rng() - 0.5) * EVENT_JITTER), kind: this.order[(stage * 2 + i) % this.order.length] }));
    this.noBounty = !bounty;
    this.bountyAt = bounty ? now + BOUNTY_AT + this.rng() * BOUNTY_JITTER : Infinity;
    this.lastShopAt = lastShop ? now + STAGE_LEN - LAST_SHOP : Infinity;
  }

  /** เก็บของที่วางอยู่ในสนาม (เปลี่ยนด่าน) */
  clearField(): void {
    this.endAltar();
    this.endStand('stall');
    this.endStand('obelisk');
    this.endStand('coffin');
    this.endBounty();
    this.endGate();
    this.endDuel();
    this.endSpirit();
    this.mimic = null;
    if (this.moonT > 0) {
      this.moonT = 0;
      this.hooks.moon(false);
    }
  }

  update(dt: number, cam: Phaser.Cameras.Scene2D.Camera): void {
    const w = this.w;
    const now = w.now;
    const p = w.player;
    // ระหว่างสู้บอส ลานปิดอยู่ เดินไปหาเหตุการณ์ไม่ได้: รอให้จบก่อน
    if (this.queue.length && now >= this.queue[0].at && !w.fight.on) this.start(this.queue.shift()!.kind);
    if (now >= this.lastShopAt && !w.duel) {
      this.lastShopAt = Infinity;
      this.start('merchant', STRINGS.evMerchantLast);
    }
    if (!this.queue.length && this.freeRoam) {
      this.queue.push({ at: now + (70 + this.rng() * 40) / PACE, kind: KINDS[Math.floor(this.rng() * KINDS.length)] });
    }
    if (this.freeRoam && !this.noBounty && this.bountyAt === Infinity) this.bountyAt = now + (100 + this.rng() * 40) / PACE;
    if (now >= this.bountyAt && !w.fight.on) {
      this.bountyAt = this.freeRoam ? now + (100 + this.rng() * 40) / PACE : Infinity;
      this.startBounty();
    }

    this.spawnMul = this.speedMul = this.xpMul = 1;
    this.label = '';

    if (this.moonT > 0) {
      this.moonT -= dt;
      this.spawnMul = 1.8;
      this.speedMul = 1.15;
      this.xpMul = 2;
      this.label = `${t('evMoon')} ${Math.max(0, Math.ceil(this.moonT))}`;
      if (this.moonT <= 0) this.hooks.moon(false);
    }

    const m = this.mimic;
    if (m) {
      if (!m.alive || m.id !== this.mimicId) this.mimic = null;
      else {
        w.hazards.pointer(cam, m.x, m.y, GOLD);
        this.label = `${t(m.def.name)} ${Math.max(0, Math.ceil(m.life))}`;
      }
    }

    const a = this.altar;
    if (a) {
      const inside = (p.x - a.x) ** 2 + (p.y - a.y) ** 2 <= ALTAR_R * ALTAR_R;
      a.life -= dt;
      if (inside) {
        a.progress += dt / ALTAR_TIME;
        this.spawnMul *= 1.5;
      }
      w.hazards.circle(a.x, a.y, ALTAR_R, a.progress, GOLD);
      w.hazards.pointer(cam, a.x, a.y, GOLD);
      this.label = `${t('evAltar')} ${Math.floor(Math.min(1, a.progress) * 100)}%`;
      if (a.progress >= 1) {
        this.endAltar();
        this.hooks.altarDone(a.x, a.y);
      } else if (a.life <= 0) {
        this.endAltar();
        w.toast(t('evAltarGone'), 'info');
      }
    }

    const s = this.stall;
    if (s) {
      s.life -= dt;
      const inside = (p.x - s.x) ** 2 + (p.y - s.y) ** 2 <= STALL_R * STALL_R;
      w.hazards.circle(s.x, s.y, STALL_R, 0, TEAL);
      w.hazards.pointer(cam, s.x, s.y, TEAL);
      s.imgs[1].setY(s.y - 6 + Math.sin(now * 3) * 1.5);
      this.label = `${t('evMerchant')} ${Math.max(0, Math.ceil(s.life))}`;
      if (!inside) s.armed = true;
      else if (s.armed) {
        s.armed = false;
        this.hooks.openShop();
      }
      if (s.life <= 0 && !inside) {
        this.endStand('stall');
        w.toast(t('evMerchantGone'), 'info');
      }
    }

    const o = this.obelisk;
    if (o) {
      o.life -= dt;
      const inside = (p.x - o.x) ** 2 + (p.y - o.y) ** 2 <= OBELISK_R * OBELISK_R;
      w.hazards.circle(o.x, o.y, OBELISK_R, 0, BLOOD);
      w.hazards.pointer(cam, o.x, o.y, BLOOD);
      this.label = `${t('evPact')} ${Math.max(0, Math.ceil(o.life))}`;
      if (inside) {
        // ข้อเสนอมีครั้งเดียว: รับหรือปฏิเสธแล้วศิลาจมหาย
        this.endStand('obelisk');
        this.hooks.openPact();
      } else if (o.life <= 0) {
        this.endStand('obelisk');
        w.toast(t('evPactGone'), 'info');
      }
    }

    const cf = this.coffin;
    if (cf) {
      cf.life -= dt;
      w.hazards.circle(cf.x, cf.y, COFFIN.r, 0, BLOOD);
      w.hazards.pointer(cam, cf.x, cf.y, BLOOD);
      this.label = `${t('evCoffin')} ${Math.max(0, Math.ceil(cf.life))}`;
      if ((p.x - cf.x) ** 2 + (p.y - cf.y) ** 2 <= COFFIN.r * COFFIN.r) {
        this.endStand('coffin');
        const def = OMENS[Math.floor(this.rng() * OMENS.length)];
        w.run.setOmen({ def, t: OMEN_TIME });
        w.fx.ring(cf.x, cf.y, 150, BLOOD, 0.5);
        sfx('boss');
        w.toast(t('evCoffinOpen', { name: t(def.name), fx: t(def.fx), t: OMEN_TIME }), 'danger');
        w.dropChest(cf.x, cf.y);
        w.dropCoins(cf.x, cf.y, COFFIN.coins);
      } else if (cf.life <= 0) {
        this.endStand('coffin');
        w.toast(t('evCoffinGone'), 'info');
      }
    }

    if (this.gate) this.updateGate(this.gate, dt, cam);
    if (this.spirit) this.updateSpirit(this.spirit, dt, cam);
    if (this.fight) this.updateDuel(this.fight, dt);
    this.updateBounty(dt, cam);
  }

  // ═══════════════════════════ ประตูผี ═══════════════════════════
  private updateGate(g: Gate, dt: number, cam: Phaser.Cameras.Scene2D.Camera): void {
    const w = this.w;
    const p = w.player;
    g.life -= dt;
    this.spawnMul *= 0.7; // ศัตรูที่ออกจากประตูแทนที่บางส่วนของคลื่นปกติ
    if ((p.x - g.x) ** 2 + (p.y - g.y) ** 2 <= GATE.r * GATE.r) g.f += dt / GATE.time;
    const id = ['zombie', 'skeleton', 'ghost'][Math.min(2, w.run.stage)];
    const out = (n: number) => {
      for (let i = 0; i < n; i++) w.spawnAt(ENEMIES[id], g.x + (Math.random() - 0.5) * 90, g.y + (Math.random() - 0.5) * 60, { quiet: true });
    };
    if ((g.next -= dt) <= 0) {
      g.next = GATE.every * CURVE.worth[w.run.stage];
      out(2);
      w.fx.ring(g.x, g.y, 44, PURPLE, 0.3);
    }
    w.hazards.circle(g.x, g.y, GATE.r, g.f, PURPLE);
    w.hazards.pointer(cam, g.x, g.y, PURPLE);
    this.label = `${t('evGate')} ${Math.max(0, Math.ceil(g.life))} · ${Math.floor(Math.min(1, g.f) * 100)}%`;
    if (g.f >= 1) {
      this.endGate();
      sfx('evolve');
      // ประตูยุบตัว: ดูดศัตรูรอบ ๆ ไปด้วย
      w.hazards.add({ x: g.x, y: g.y, r: 210, delay: 0.3, dmg: 0, by: STRINGS.evGate, enemyPct: 0.6, color: PURPLE });
      w.dropCoins(g.x, g.y, GATE.coins);
      w.dropVial(g.x, g.y + 20);
      w.toast(t('evGateDone'), 'item');
    } else if (g.life <= 0) {
      this.endGate();
      sfx('boss');
      out(crowd(GATE.burst, w.run.stage));
      w.spawnAt(ENEMIES[id], g.x, g.y, { elite: true, quiet: true });
      w.fx.ring(g.x, g.y, 200, PURPLE, 0.5);
      w.toast(t('evGateFail'), 'danger');
    }
  }

  private endGate(): void {
    this.gate?.img.destroy();
    this.gate = null;
  }

  // ═══════════════════════════ ดวลเดี่ยว ═══════════════════════════
  private updateDuel(d: Duel, dt: number): void {
    const w = this.w;
    const p = w.player;
    d.t -= dt;
    this.spawnMul *= 0.4;
    if (!d.e.alive || d.e.id !== d.id) {
      this.endDuel();
      sfx('evolve');
      w.fx.ring(d.x, d.y, DUEL.r, GOLD, 0.6);
      w.dropCoins(p.x, p.y - 30, DUEL.coins);
      w.run.heal(w.run.stats.maxHp * 0.15);
      w.toast(t('evDuelDone'), 'item');
      return;
    }
    // บอส/ผู้คุมวิญญาณมา หรือหมดเวลา: วงแตก (ห้ามขังผู้เล่นไว้กับตัวที่ต้องหนี)
    if (d.t <= 0 || w.threat) {
      this.endDuel();
      w.toast(t('evDuelGone'), 'info');
      return;
    }
    const clamp = (o: { x: number; y: number }, r: number) => {
      const dx = o.x - d.x;
      const dy = o.y - d.y;
      const k = Math.hypot(dx, dy);
      if (k <= r) return;
      o.x = d.x + (dx / k) * r;
      o.y = d.y + (dy / k) * r;
    };
    clamp(p, DUEL.r - 14);
    clamp(d.e, DUEL.r - d.e.radius);
    for (const e of w.inRadius(d.x, d.y, DUEL.r)) {
      if (e === d.e || e.def.kind !== 'normal') continue;
      const a = Math.atan2(e.y - d.y, e.x - d.x);
      e.x += Math.cos(a) * DUEL.push * dt;
      e.y += Math.sin(a) * DUEL.push * dt;
    }
    w.hazards.aura(d.x, d.y, DUEL.r, GOLD, 0.95);
    w.hazards.aura(d.x, d.y, DUEL.r + 5, BLOOD, 0.6);
    w.hazards.aura(d.e.x, d.e.y, d.e.radius + 9, GOLD, 0.9);
    this.label = `${t('evDuel')} ${Math.ceil(d.t)}`;
  }

  private endDuel(): void {
    const d = this.fight;
    if (d && d.e.alive && d.e.id === d.id) d.e.bounty = false;
    this.fight = null;
  }

  // ═══════════════════════════ วิญญาณหลงทาง ═══════════════════════════
  private updateSpirit(s: Spirit, dt: number, cam: Phaser.Cameras.Scene2D.Camera): void {
    const w = this.w;
    const p = w.player;
    s.life -= dt;
    const dx = p.x - s.x;
    const dy = p.y - s.y;
    const d = Math.hypot(dx, dy) || 1;
    const near = d <= SPIRIT.near;
    if (near && d > 34) {
      s.x += (dx / d) * SPIRIT.speed * dt;
      s.y += (dy / d) * SPIRIT.speed * dt;
    }
    let on = 0;
    for (const e of w.inRadius(s.x, s.y, 16)) if (e.def.kind !== 'prop' && e.damage > 0 && e.hideT <= 0) on++;
    s.hp -= Math.min(on, 4) * SPIRIT.dps * dt;
    s.img.setPosition(s.x, s.y + Math.sin(w.now * 4) * 3).setAlpha(0.35 + 0.5 * (s.hp / SPIRIT.hp)).setFlipX(dx < 0);
    w.hazards.circle(s.x, s.y, SPIRIT.near, 0, near ? TEAL : GOLD);
    w.hazards.circle(s.tx, s.ty, 60, 0, TEAL);
    w.hazards.pointer(cam, near ? s.tx : s.x, near ? s.ty : s.y, near ? TEAL : GOLD);
    this.label = `${t('evSpirit')} ${Math.max(0, Math.ceil(s.life))} · ${Math.max(0, Math.ceil(s.hp))}%`;
    if ((s.x - s.tx) ** 2 + (s.y - s.ty) ** 2 < 60 * 60) {
      this.endSpirit();
      const buff = SHRINE_BUFFS[Math.floor(this.rng() * SHRINE_BUFFS.length)];
      w.run.setBuff({ id: buff.id, mods: buff.mods, t: SHRINE_TIME * 1.6 });
      if (!w.run.cursed('blind')) w.run.rerolls++;
      w.dropCoins(s.tx, s.ty, 20);
      w.fx.ring(s.tx, s.ty, 180, TEAL, 0.6);
      sfx('evolve');
      w.toast(t('evSpiritDone'), 'item');
    } else if (s.hp <= 0 || s.life <= 0) {
      this.endSpirit();
      w.toast(t('evSpiritGone'), 'info');
    }
  }

  private endSpirit(): void {
    this.spirit?.img.destroy();
    this.spirit?.dest.destroy();
    this.spirit = null;
  }

  private endAltar(): void {
    this.altar?.img.destroy();
    this.altar = null;
  }

  private endStand(which: 'stall' | 'obelisk' | 'coffin'): void {
    const s = this[which];
    if (!s) return;
    for (const img of s.imgs) img.destroy();
    this[which] = null;
  }

  /** จุดว่างห่างจากผู้เล่นราว dist ไปทางที่กำลังหัน (ไม่ทับสิ่งกีดขวาง) */
  private spot(dist: number, r: number): { x: number; y: number } {
    const p = this.w.player;
    const a = p.facing + (this.rng() - 0.5) * 1.6;
    const q = this.w.rules.ground(p.x + Math.cos(a) * dist, p.y + Math.sin(a) * dist);
    return this.w.terrain.free(q.x, q.y, r);
  }

  /** ดวลเดี่ยวเริ่มไม่ได้ (บอส ผู้คุมวิญญาณ หรือสนามบังคับให้ย้ายที่) → เปลี่ยนเป็นแบบที่ไม่ได้อยู่ในรอบนี้ */
  private swap(kind: EventKind): EventKind {
    if (kind !== 'duel' || (!this.w.threat && !this.w.duel && this.w.rules.canDuel)) return kind;
    return (['ring', 'mimic', 'moon', 'gate'] as EventKind[]).find((k) => !this.order.includes(k)) ?? 'moon';
  }

  start(want: EventKind, note: L = STRINGS.evMerchantStart): void {
    const w = this.w;
    const p = w.player;
    const kind = this.swap(want);
    switch (kind) {
      case 'ring': {
        const def = ENEMIES[['zombie', 'skeleton', 'ghost'][Math.min(2, w.run.stage)]];
        const n = crowd(24 + w.run.tier.tier * 2, w.run.stage);
        const a0 = this.rng() * Math.PI * 2;
        for (let i = 0; i < n; i++) {
          const a = a0 + (i / n) * Math.PI * 2;
          w.spawnAt(def, p.x + Math.cos(a) * 400, p.y + Math.sin(a) * 400, { quiet: true });
        }
        sfx('boss');
        w.toast(t('evRingStart'), 'warn');
        break;
      }
      case 'mimic': {
        if (this.mimic) break;
        const a = this.rng() * Math.PI * 2;
        const e = w.spawnAt(ENEMIES.mimic, p.x + Math.cos(a) * 330, p.y + Math.sin(a) * 330, { quiet: true });
        if (!e) break;
        e.life = MIMIC_LIFE;
        this.mimic = e;
        this.mimicId = e.id;
        sfx('chest');
        w.toast(t('evMimicStart'), 'item');
        break;
      }
      case 'altar': {
        if (this.altar) break;
        const { x, y } = this.spot(440, 30);
        const img = this.scene.add.image(x, y, 'altar').setDepth(DEPTH.pickup);
        this.altar = { x, y, img, progress: 0, life: ALTAR_LIFE };
        sfx('chest');
        w.toast(t('evAltarStart'), 'item');
        break;
      }
      case 'moon':
        this.moonT = MOON_TIME;
        this.hooks.moon(true);
        sfx('boss');
        w.toast(t('evMoonStart'), 'danger');
        break;
      case 'merchant': {
        if (this.stall) break;
        const { x, y } = this.spot(300, 40);
        w.run.shopRerolls = 0;
        w.run.rollShop();
        const stand = this.scene.add.image(x + 14, y + 4, 'npc_stall').setDepth(DEPTH.pickup);
        const npc = this.scene.add.image(x - 8, y - 6, 'npc_merchant').setDepth(DEPTH.ally);
        this.stall = { x, y, imgs: [stand, npc], life: STALL_LIFE, armed: true };
        sfx('chest');
        w.toast(t(note), 'item');
        break;
      }
      case 'pact': {
        if (this.obelisk || w.run.rollPacts(() => 0).length === 0) break;
        const { x, y } = this.spot(380, 34);
        const img = this.scene.add.image(x, y - 6, 'obelisk').setDepth(DEPTH.solid).setTint(0xffb0a8);
        this.obelisk = { x, y, imgs: [img], life: OBELISK_LIFE, armed: true };
        sfx('boss');
        w.toast(t('evPactStart'), 'danger');
        break;
      }
      case 'gate': {
        if (this.gate) break;
        const { x, y } = this.spot(360, 34);
        const img = this.scene.add.image(x, y - 10, 'gate').setDepth(DEPTH.pickup).setTint(0xe0a8ff);
        this.gate = { x, y, img, f: 0, life: GATE.life, next: GATE.every };
        sfx('boss');
        w.toast(t('evGateStart'), 'danger');
        break;
      }
      case 'duel': {
        if (this.fight) break;
        const id = ['charger', 'brute', 'bulwark'][Math.min(2, w.run.stage)];
        const a = p.facing;
        const e = w.spawnAt(ENEMIES[id], p.x + Math.cos(a) * 200, p.y + Math.sin(a) * 200, { elite: true, quiet: true, hpMul: DUEL.hpMul });
        if (!e) break;
        e.bounty = true;
        this.fight = { x: p.x, y: p.y, e, id: e.id, t: DUEL.time };
        w.fx.ring(p.x, p.y, DUEL.r, GOLD, 0.6);
        sfx('boss');
        w.toast(t('evDuelStart', { name: t(e.def.name) }), 'danger');
        break;
      }
      case 'spirit': {
        if (this.spirit) break;
        const { x, y } = this.spot(260, 20);
        const a = Math.atan2(y - p.y, x - p.x) + (this.rng() - 0.5) * 1.2;
        const q = w.rules.ground(x + Math.cos(a) * SPIRIT.dist, y + Math.sin(a) * SPIRIT.dist);
        const to = w.terrain.free(q.x, q.y, 34);
        const dest = this.scene.add.image(to.x, to.y, 'shrine').setDepth(DEPTH.pickup).setTint(0xa8f0ff);
        const img = this.scene.add.image(x, y, 'en_ghost').setDepth(DEPTH.ally).setTint(0x75e3ff);
        this.spirit = { x, y, tx: to.x, ty: to.y, hp: SPIRIT.hp, life: SPIRIT.life, img, dest };
        sfx('chest');
        w.toast(t('evSpiritStart'), 'item');
        break;
      }
      case 'coffin': {
        if (this.coffin) break;
        const { x, y } = this.spot(320, 30);
        const img = this.scene.add.image(x, y, 'coffin').setDepth(DEPTH.pickup).setTint(0xff8a8a);
        this.coffin = { x, y, imgs: [img], life: COFFIN.life, armed: true };
        sfx('boss');
        w.toast(t('evCoffinStart'), 'danger');
        break;
      }
    }
  }

  // ═══════════════════════════ ค่าหัว ═══════════════════════════
  private bountyKinds(): BountyKind[] {
    const { run } = this.w;
    const out: BountyKind[] = ['kills', 'elites', 'nohit', 'defend'];
    const src = run.elementSources();
    if (Object.values(src).filter((n) => n > 0).length >= 2) out.push('reactions');
    const td = this.w.theme.terrain;
    if (td.propRate >= 1.2 && td.props.some(([id]) => id.startsWith('grave'))) out.push('graves');
    return out;
  }

  startBounty(kind?: BountyKind): void {
    if (this.bounty) return;
    const w = this.w;
    const { run, player: p } = w;
    const kinds = this.bountyKinds();
    const k = kind ?? kinds[Math.floor(this.rng() * kinds.length)];
    const def = BOUNTIES[k];
    const b: Bounty = { kind: k, need: 1, have: 0, t: def.time, base: 0, marks: [] };
    switch (k) {
      case 'kills':
        b.need = crowd(35 + run.stage * 20 + run.tier.tier * 4, run.stage);
        b.base = run.kills;
        break;
      case 'reactions':
        b.need = 6 + run.stage * 2;
        b.base = run.reactions;
        break;
      case 'graves':
        b.need = 5;
        b.base = run.graves;
        break;
      case 'nohit':
        b.base = run.hitsTaken;
        break;
      case 'elites': {
        b.need = 2;
        const ids = ['brute', 'skeleton', 'charger'];
        const a0 = this.rng() * Math.PI * 2;
        for (let i = 0; i < b.need; i++) {
          const a = a0 + i * Math.PI;
          const at = w.terrain.free(p.x + Math.cos(a) * 430, p.y + Math.sin(a) * 430, 20);
          const e = w.spawnAt(ENEMIES[ids[Math.floor(this.rng() * ids.length)]], at.x, at.y, { elite: true, quiet: true });
          if (!e) continue;
          e.bounty = true;
          b.marks.push({ e, id: e.id });
        }
        b.need = b.marks.length;
        if (!b.need) return;
        break;
      }
      case 'defend': {
        const { x, y } = this.spot(150, 30);
        const img = this.scene.add.image(x, y, 'casket').setDepth(DEPTH.solid);
        b.casket = { x, y, hp: CASKET.hp, img, window: GUARD_WINDOW };
        break;
      }
    }
    this.bounty = b;
    sfx('chest');
    w.toast(t('bountyStart', { name: t(def.name), desc: t(def.desc, { n: b.need, t: def.time }) }), 'item');
  }

  private endBounty(): void {
    const b = this.bounty;
    if (!b) return;
    b.casket?.img.destroy();
    for (const m of b.marks) if (m.e.alive && m.e.id === m.id) m.e.bounty = false;
    this.bounty = null;
    this.bountyLabel = '';
  }

  private finishBounty(ok: boolean): void {
    const b = this.bounty;
    if (!b) return;
    const name = t(BOUNTIES[b.kind].name);
    this.endBounty();
    if (ok) {
      this.w.run.bounties++;
      sfx('evolve');
      this.w.toast(t('bountyDone', { name }), 'item');
      this.hooks.bountyDone();
    } else this.w.toast(t('bountyFail', { name }), 'info');
  }

  private updateBounty(dt: number, cam: Phaser.Cameras.Scene2D.Camera): void {
    const b = this.bounty;
    if (!b) {
      this.bountyLabel = '';
      return;
    }
    const w = this.w;
    const { run, player: p } = w;
    const name = t(BOUNTIES[b.kind].name);
    // ดวลเดี่ยวขังผู้เล่นไว้: ค่าหัวหยุดรอ
    if (this.fight) return;
    let ticking = true;
    let progress = '';

    switch (b.kind) {
      case 'kills':
        b.have = run.kills - b.base;
        break;
      case 'reactions':
        b.have = run.reactions - b.base;
        break;
      case 'graves':
        b.have = run.graves - b.base;
        break;
      case 'nohit':
        if (run.hitsTaken > b.base) return this.finishBounty(false);
        break;
      case 'elites': {
        b.have = 0;
        for (const m of b.marks) {
          if (!m.e.alive || m.e.id !== m.id) b.have++;
          else {
            w.hazards.aura(m.e.x, m.e.y, m.e.radius + 9, GOLD, 0.9);
            w.hazards.pointer(cam, m.e.x, m.e.y, GOLD);
          }
        }
        break;
      }
      case 'defend': {
        const c = b.casket!;
        const near = (p.x - c.x) ** 2 + (p.y - c.y) ** 2 <= GUARD_R * GUARD_R;
        ticking = near;
        c.window -= dt;
        let on = 0;
        for (const e of w.inRadius(c.x, c.y, CASKET.radius)) if (e.def.kind !== 'prop' && e.damage > 0) on++;
        c.hp -= Math.min(on, 6) * CASKET.dps * dt;
        w.hazards.circle(c.x, c.y, GUARD_R, 0, near ? TEAL : GOLD);
        w.hazards.aura(c.x, c.y, CASKET.radius, on ? BLOOD : TEAL, 0.9);
        w.hazards.pointer(cam, c.x, c.y, GOLD);
        c.img.setTint(on && Math.sin(w.now * 20) > 0 ? 0xff9a8a : 0xffffff);
        progress = ` ${t('bountyCasket', { n: Math.max(0, Math.ceil((c.hp / CASKET.hp) * 100)) })}`;
        if (c.hp <= 0 || c.window <= 0) return this.finishBounty(false);
        break;
      }
    }

    if (b.kind !== 'nohit' && b.kind !== 'defend') {
      progress = ` ${Math.min(b.have, b.need)}/${b.need}`;
      if (b.have >= b.need) return this.finishBounty(true);
    }
    if (ticking) b.t -= dt;
    if (b.t <= 0) return this.finishBounty(b.kind === 'nohit' || b.kind === 'defend');
    this.bountyLabel = `${name}${progress} · ${Math.ceil(b.t)}`;
  }
}
