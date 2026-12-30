import Phaser from 'phaser';
import { DEPTH } from '../config';
import { iconKey } from '../core/icons';
import { sfx } from '../core/sfx';
import { ENEMIES } from '../data/enemies';
import type { Enemy } from '../entities/Enemy';
import { t } from '../i18n';
import { STRINGS } from '../i18n/strings';
import type { MapMark } from './FieldMap';
import type { World } from './World';

/** กุญแจ: เริ่มวางหลังเข้าด่านกี่วินาที, จำนวน, ระยะจากผู้เล่น, ระยะเก็บ */
const KEYS = { at: 20, n: 3, near: 480, far: 700, pick: 34 };
/** ห้องลับ: ประตูโผล่ห่างเท่าไร, ระยะที่เข้า, รัศมีห้อง, เวลา, เฝ้าโดยอีลิต/ตัวทั่วไปกี่ตัว (+ต่อด่าน), ผลักฝูงข้างนอก, เหรียญ */
const ROOM = { dist: 190, enter: 38, r: 270, time: 40, elites: 2, foes: 8, perStage: 3, push: 420, coins: 20 };
const GOLD = 0xfeae34;
const GUARDS: readonly (readonly string[])[] = [['zombie', 'skeleton'], ['skeleton', 'charger'], ['charger', 'brute']];

interface Key {
  x: number;
  y: number;
  img: Phaser.GameObjects.Image;
}

/**
 * ห้องลับ: เก็บกุญแจครบ 3 ดอกบนแผนที่ → ประตูโผล่ข้างตัว → เดินเข้าไปสู้กับผู้เฝ้าในห้องปิด → ได้ตราประทับ
 * เป็นทางเลือกล้วน ๆ: ไม่มีลูกศรชี้ ไม่กดเวลา บอสมาเมื่อไรห้องก็เปิดปล่อยผู้เล่นออกเสมอ
 */
export class Vault {
  private keys: Key[] = [];
  private placed = false;
  private have = 0;
  private door: Key | null = null;
  private room: { x: number; y: number; t: number; foes: { e: Enemy; id: number }[] } | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly w: World,
  ) {}

  /** กำลังสู้ในห้อง (ออกจากวงไม่ได้) */
  get active(): boolean {
    return !!this.room;
  }

  get label(): string {
    const r = this.room;
    return r ? t('vaultFight', { n: r.foes.length, t: Math.ceil(r.t) }) : '';
  }

  beginStage(): void {
    for (const k of this.keys) k.img.destroy();
    this.door?.img.destroy();
    this.keys = [];
    this.door = null;
    this.room = null;
    this.placed = false;
    this.have = 0;
  }

  marks(): MapMark[] {
    const out: MapMark[] = this.keys.map((k) => ({ kind: 'key', x: k.x, y: k.y, name: STRINGS.vaultKey }));
    if (this.door) out.push({ kind: 'key', x: this.door.x, y: this.door.y, name: STRINGS.vaultDoor });
    return out;
  }

  private spot(a: number, d: number, r: number): { x: number; y: number } {
    const { player: p, rules, terrain } = this.w;
    const q = rules.ground(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d);
    return terrain.free(q.x, q.y, r);
  }

  update(dt: number): void {
    const w = this.w;
    const p = w.player;
    if (this.room) return this.fight(this.room, dt);
    if (w.bossUp) return;
    if (!this.placed) {
      if (w.stageTime < KEYS.at || w.duel) return;
      this.placed = true;
      const a0 = Math.random() * Math.PI * 2;
      for (let i = 0; i < KEYS.n; i++) {
        const { x, y } = this.spot(a0 + (i / KEYS.n) * Math.PI * 2, KEYS.near + Math.random() * (KEYS.far - KEYS.near), 16);
        this.keys.push({ x, y, img: this.scene.add.image(x, y, iconKey('key')).setScale(2).setDepth(DEPTH.pickup) });
      }
      w.toast(t('vaultStart', { n: KEYS.n }), 'item');
    }
    for (let i = this.keys.length - 1; i >= 0; i--) {
      const k = this.keys[i];
      k.img.setY(k.y + Math.sin(w.now * 4 + i) * 3);
      w.hazards.aura(k.x, k.y, 24, GOLD, 0.5);
      if ((k.x - p.x) ** 2 + (k.y - p.y) ** 2 > KEYS.pick ** 2) continue;
      k.img.destroy();
      this.keys.splice(i, 1);
      this.have++;
      sfx('chest');
      w.fx.ring(k.x, k.y, 60, GOLD, 0.35);
      if (this.keys.length) w.toast(t('vaultKeyGot', { n: this.have, max: KEYS.n }), 'item');
      else this.open();
    }
    const d = this.door;
    if (!d) return;
    w.hazards.circle(d.x, d.y, ROOM.enter, 0, GOLD);
    if ((d.x - p.x) ** 2 + (d.y - p.y) ** 2 < ROOM.enter ** 2 && !w.duel && !w.threat && w.rules.canDuel) this.enter(d);
  }

  private open(): void {
    const { x, y } = this.spot(this.w.player.facing, ROOM.dist, 34);
    this.door = { x, y, img: this.scene.add.image(x, y - 10, 'gate').setDepth(DEPTH.pickup).setTint(0xffe0a0) };
    sfx('evolve');
    this.w.fx.ring(x, y, 120, GOLD, 0.5);
    this.w.toast(t('vaultOpen'), 'item');
  }

  private enter(d: Key): void {
    const w = this.w;
    const { x, y } = d;
    const stage = Math.min(2, w.run.stage);
    const foes: { e: Enemy; id: number }[] = [];
    const n = ROOM.foes + ROOM.perStage * stage;
    for (let i = 0; i < ROOM.elites + n; i++) {
      const elite = i < ROOM.elites;
      const a = (i / (ROOM.elites + n)) * Math.PI * 2;
      const e = w.spawnAt(ENEMIES[GUARDS[stage][elite ? 1 : i % 2]], x + Math.cos(a) * ROOM.r * 0.75, y + Math.sin(a) * ROOM.r * 0.75, { quiet: true, elite });
      if (e) foes.push({ e, id: e.id });
    }
    if (!foes.length) return; // ศัตรูเต็มสนาม: ประตูยังอยู่ ลองใหม่เฟรมหน้า
    d.img.destroy();
    this.door = null;
    this.room = { x, y, t: ROOM.time, foes };
    w.fx.ring(x, y, ROOM.r, GOLD, 0.6);
    sfx('boss');
    w.toast(t('vaultEnter'), 'danger');
  }

  private fight(r: NonNullable<Vault['room']>, dt: number): void {
    const w = this.w;
    const p = w.player;
    r.t -= dt;
    r.foes = r.foes.filter((f) => f.e.alive && f.e.id === f.id);
    if (!r.foes.length) {
      this.room = null;
      sfx('evolve');
      w.fx.ring(r.x, r.y, ROOM.r, GOLD, 0.6);
      w.dropCoins(p.x, p.y - 30, ROOM.coins);
      w.dropVial(r.x, r.y);
      w.toast(t('vaultDone'), 'item');
      return w.giveStamp();
    }
    // หมดเวลา หรือบอส/ผู้คุมวิญญาณมา: ห้องเปิด (ห้ามขังผู้เล่นไว้กับตัวที่ต้องหนี)
    if (r.t <= 0 || w.threat) {
      this.room = null;
      return w.toast(t('vaultFail'), 'info');
    }
    const clamp = (o: { x: number; y: number }, max: number) => {
      const [dx, dy] = [o.x - r.x, o.y - r.y];
      const k = Math.hypot(dx, dy);
      if (k <= max) return;
      o.x = r.x + (dx / k) * max;
      o.y = r.y + (dy / k) * max;
    };
    clamp(p, ROOM.r - 14);
    const mine = new Set(r.foes.map((f) => f.e));
    for (const e of mine) clamp(e, ROOM.r - e.radius);
    for (const e of w.inRadius(r.x, r.y, ROOM.r)) {
      if (mine.has(e) || e.def.kind !== 'normal') continue;
      const a = Math.atan2(e.y - r.y, e.x - r.x);
      e.x += Math.cos(a) * ROOM.push * dt;
      e.y += Math.sin(a) * ROOM.push * dt;
    }
    w.hazards.aura(r.x, r.y, ROOM.r, GOLD, 0.95);
    w.hazards.aura(r.x, r.y, ROOM.r + 5, 0x3f2631, 0.8);
  }
}
