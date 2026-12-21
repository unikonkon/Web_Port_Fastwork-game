import Phaser from 'phaser';
import { DEPTH, RUN_DURATION } from '../config';
import type { Rng } from '../core/rng';
import { sfx } from '../core/sfx';
import { ENEMIES } from '../data/enemies';
import type { Enemy } from '../entities/Enemy';
import { t } from '../i18n';
import type { World } from './World';

export type EventKind = 'ring' | 'mimic' | 'altar' | 'moon';

const KINDS: EventKind[] = ['ring', 'mimic', 'altar', 'moon'];
/** เวลาโดยประมาณของเหตุการณ์ (วินาที) — เว้นช่วงมินิบอส 4:00 และ 8:00 */
const SLOTS = [95, 200, 325, 430, 545];
const ALTAR_R = 100;
const ALTAR_TIME = 7;
const ALTAR_LIFE = 50;
const MOON_TIME = 25;
const MIMIC_LIFE = 25;
const GOLD = 0xfeae34;

interface Altar {
  x: number;
  y: number;
  img: Phaser.GameObjects.Image;
  progress: number;
  life: number;
}

export interface DirectorHooks {
  /** ทำพิธีที่แท่นบูชาสำเร็จ */
  altarDone(x: number, y: number): void;
  /** จันทร์เลือดเริ่ม/จบ */
  moon(active: boolean): void;
}

/**
 * ตัวกำกับเหตุการณ์กลางรอบ: ฝูงล้อม / หีบเดินได้ / แท่นบูชา / จันทร์เลือด
 * ทำให้รอบมีจังหวะขึ้นลง แทนที่ศัตรูจะหนาขึ้นเรื่อย ๆ อย่างเดียว
 */
export class Director {
  /** ข้อความสถานะเหตุการณ์ (HUD แสดงใต้นาฬิกา) */
  label = '';
  spawnMul = 1;
  speedMul = 1;
  xpMul = 1;

  private queue: { at: number; kind: EventKind }[] = [];
  private altar: Altar | null = null;
  private mimic: Enemy | null = null;
  private mimicId = 0;
  private moonT = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly w: World,
    private readonly rng: Rng,
    private readonly endless: boolean,
    private readonly hooks: DirectorHooks,
  ) {
    // สุ่มลำดับ 4 แบบให้ครบก่อน แล้วเติมอีก 1 แบบ
    const order = [...KINDS];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    order.push(KINDS[Math.floor(rng() * KINDS.length)]);
    this.queue = SLOTS.map((at, i) => ({ at: at + Math.round((rng() - 0.5) * 24), kind: order[i] }));
  }

  update(dt: number, cam: Phaser.Cameras.Scene2D.Camera): void {
    const w = this.w;
    const now = w.now;
    if (this.queue.length && now >= this.queue[0].at) this.start(this.queue.shift()!.kind);
    if (!this.queue.length && this.endless && now > RUN_DURATION) {
      this.queue.push({ at: now + 70 + this.rng() * 40, kind: KINDS[Math.floor(this.rng() * KINDS.length)] });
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
      const p = w.player;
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
  }

  private endAltar(): void {
    this.altar?.img.destroy();
    this.altar = null;
  }

  private start(kind: EventKind): void {
    const w = this.w;
    const p = w.player;
    switch (kind) {
      case 'ring': {
        const def = ENEMIES[w.now < 240 ? 'zombie' : w.now < 420 ? 'skeleton' : 'ghost'];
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
        const a = p.facing + (this.rng() - 0.5) * 1.6;
        const x = p.x + Math.cos(a) * 440;
        const y = p.y + Math.sin(a) * 440;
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
    }
  }
}
