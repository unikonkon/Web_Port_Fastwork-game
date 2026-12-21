import Phaser from 'phaser';
import { DEPTH, PACE, STAGE_LEN } from '../config';
import type { Rng } from '../core/rng';
import { sfx } from '../core/sfx';
import { BOUNTIES, CASKET, type BountyKind } from '../data/bounties';
import { ENEMIES } from '../data/enemies';
import type { Enemy } from '../entities/Enemy';
import { t } from '../i18n';
import type { World } from './World';

export type EventKind = 'ring' | 'mimic' | 'altar' | 'moon' | 'merchant' | 'pact';

const KINDS: EventKind[] = ['ring', 'mimic', 'altar', 'moon', 'merchant', 'pact'];
/** เวลาของเหตุการณ์ 2 ครั้งในแต่ละด่าน (วินาทีนับจากต้นด่าน ≈ 1/3 และ 2/3 ของด่าน) และเวลาที่ค่าหัวขึ้น — ผูกกับความยาวด่าน */
const EVENT_AT = [Math.round(STAGE_LEN * 0.325), Math.round(STAGE_LEN * 0.675)];
const EVENT_JITTER = STAGE_LEN / 12;
const BOUNTY_AT = STAGE_LEN / 8;
const BOUNTY_JITTER = STAGE_LEN / 20;
const ALTAR_R = 100;
const ALTAR_TIME = 7;
const ALTAR_LIFE = 50;
/** จันทร์เลือด: EXP ×2 ตลอดช่วง — สั้นลงตามอัตราเร่งของรอบ ไม่ให้กินสัดส่วนของด่านมากขึ้น */
const MOON_TIME = Math.round(25 / PACE);
const MIMIC_LIFE = 25;
const STALL_R = 64;
const STALL_LIFE = 45;
const OBELISK_R = 60;
const OBELISK_LIFE = 45;
const GUARD_R = 210;
const GUARD_WINDOW = 80;
const GOLD = 0xfeae34;
const TEAL = 0x2ce8f5;
const BLOOD = 0xe84537;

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
 * - เหตุการณ์: ฝูงล้อม / หีบเดินได้ / แท่นบูชา / จันทร์เลือด / พ่อค้าเร่ / ศิลาพันธะ — ด่านละ 2 อย่าง ครบ 6 อย่างในหนึ่งรอบ
 * - ค่าหัว: ภารกิจย่อยด่านละครั้ง สำเร็จแล้วได้เลือกรางวัล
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
  private altar: Altar | null = null;
  private mimic: Enemy | null = null;
  private mimicId = 0;
  private moonT = 0;
  private stall: Stand | null = null;
  private obelisk: Stand | null = null;
  private bounty: Bounty | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly w: World,
    private readonly rng: Rng,
    private readonly hooks: DirectorHooks,
  ) {
    this.order = [...KINDS];
    for (let i = this.order.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [this.order[i], this.order[j]] = [this.order[j], this.order[i]];
    }
  }

  /** เข้าด่านใหม่: เก็บของด่านเก่า แล้วจัดคิวเหตุการณ์ 2 อย่าง + ค่าหัว 1 ครั้ง */
  beginStage(stage: number): void {
    const now = this.w.now;
    this.clearField();
    this.queue = EVENT_AT.map((at, i) => ({ at: now + at + Math.round((this.rng() - 0.5) * EVENT_JITTER), kind: this.order[(stage * 2 + i) % this.order.length] }));
    this.bountyAt = now + BOUNTY_AT + this.rng() * BOUNTY_JITTER;
  }

  /** เก็บของที่วางอยู่ในสนาม (เปลี่ยนด่าน) */
  private clearField(): void {
    this.endAltar();
    this.endStand('stall');
    this.endStand('obelisk');
    this.endBounty();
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
    if (this.queue.length && now >= this.queue[0].at) this.start(this.queue.shift()!.kind);
    if (!this.queue.length && this.freeRoam) {
      this.queue.push({ at: now + (70 + this.rng() * 40) / PACE, kind: KINDS[Math.floor(this.rng() * KINDS.length)] });
    }
    if (now >= this.bountyAt) {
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

    this.updateBounty(dt, cam);
  }

  private endAltar(): void {
    this.altar?.img.destroy();
    this.altar = null;
  }

  private endStand(which: 'stall' | 'obelisk'): void {
    const s = this[which];
    if (!s) return;
    for (const img of s.imgs) img.destroy();
    this[which] = null;
  }

  /** จุดว่างห่างจากผู้เล่นราว dist ไปทางที่กำลังหัน (ไม่ทับสิ่งกีดขวาง) */
  private spot(dist: number, r: number): { x: number; y: number } {
    const p = this.w.player;
    const a = p.facing + (this.rng() - 0.5) * 1.6;
    return this.w.terrain.free(p.x + Math.cos(a) * dist, p.y + Math.sin(a) * dist, r);
  }

  start(kind: EventKind): void {
    const w = this.w;
    const p = w.player;
    switch (kind) {
      case 'ring': {
        const def = ENEMIES[['zombie', 'skeleton', 'ghost'][Math.min(2, w.run.stage)]];
        const n = 24 + w.run.tier.tier * 2;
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
        w.toast(t('evMerchantStart'), 'item');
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
        b.need = 35 + run.stage * 20 + run.tier.tier * 4;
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
