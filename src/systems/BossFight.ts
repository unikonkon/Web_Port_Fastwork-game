import Phaser from 'phaser';
import { DEPTH, PLAYER_RADIUS } from '../config';
import { sfx } from '../core/sfx';
import { VIAL } from '../data/healing';
import { ENEMIES } from '../data/enemies';
import { gradeOf, parTime, POISE, type BossReport, type PoiseGain } from '../data/prowess';
import type { Enemy } from '../entities/Enemy';
import { t } from '../i18n';
import type { World } from './World';

/** ลานสู้บอส: รัศมี, เวลาที่วงปิดเข้ามา (วิ) และรัศมีตอนเริ่มปิด */
const ARENA = { r: 440, close: 1.4, from: 760 };
/** บอสพุ่งชนขอบลาน: มึนกี่วิ และรับดาเมจเพิ่มเท่าไร */
const CRASH = { stun: 1.6, vuln: 0.3 };
const WAVE_W = 16;
const RED = 0xe84537;
const BONE = 0xc0cbdc;
const VIOLET = 0xd176d0;

export type PatchKind = 'web' | 'toxin' | 'ember';
const PATCH: Record<PatchKind, { r: number; life: number; color: number; dmg: number; slow: number }> = {
  web: { r: 88, life: 9, color: 0xc0cbdc, dmg: 0, slow: 0.45 },
  toxin: { r: 80, life: 10, color: 0x8be36b, dmg: 6, slow: 0.15 },
  ember: { r: 34, life: 4, color: 0xff8a3c, dmg: 6, slow: 0 },
};
/** พื้นที่อันตรายที่บอสทิ้งไว้พร้อมกันได้มากสุด (เกินแล้วอันเก่าสุดหาย) */
const MAX_PATCHES = 26;

interface Patch {
  kind: PatchKind;
  x: number;
  y: number;
  t: number;
}

interface Wave {
  x: number;
  y: number;
  r: number;
  speed: number;
  /** ช่องว่างของวง: ทิศ และครึ่งความกว้าง (เรเดียน) */
  gap: number;
  half: number;
  dmg: number;
  hit: boolean;
}

interface Shade {
  x: number;
  y: number;
  img: Phaser.GameObjects.Image;
}

/**
 * สนามของการสู้บอส
 * - ลานปิด: วิ่งหนีบอสไปเรื่อย ๆ ไม่ได้ ต้องอ่านท่าและใช้พื้นที่ บอสพุ่งชนขอบลานแล้วมึน (จังหวะสวน)
 *   ผู้คุมวิญญาณมาเมื่อไร ลานจะเปิดทันที (มันฆ่าในทีเดียว จึงต้องหนีได้)
 * - พื้นที่ที่ท่าของบอสทิ้งไว้: ใย แอ่งพิษ รอยไฟ
 * - คลื่นระฆัง: วงที่แผ่ออกและมีช่องว่างให้ผ่าน
 */
export class BossFight {
  /** ผู้เล่นยืนบนใย/แอ่งพิษ: เดินช้าลงเท่านี้ */
  playerSlow = 0;
  /** สถานะด่านกั้นของบอส (HUD แสดงข้างชื่อบอส) */
  label = '';

  private readonly g: Phaser.GameObjects.Graphics;
  private boss: Enemy | null = null;
  private bossId = 0;
  private ring: { x: number; y: number; t: number } | null = null;
  private readonly patches: Patch[] = [];
  private readonly waves: Wave[] = [];
  private readonly shades: Shade[] = [];
  private tick = 0;
  /** เกจเสียหลัก: แต้มที่มี / ที่ต้องใช้ / เวลาที่บอสยังล้มอยู่ / เวลาที่ได้แต้มล่าสุด */
  private poise = 0;
  private need = POISE.need;
  private downT = 0;
  private poiseAt = -99;
  /** ทิ้งขวดเลือดไปแล้ว */
  private bled = false;
  /** ตัวนับตอนเริ่มสู้ (คิดเกรดจากส่วนต่าง) */
  private from = { t: 0, hits: 0, dodges: 0, breaks: 0 };

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly w: World,
  ) {
    this.g = scene.add.graphics().setDepth(DEPTH.decor + 1.5);
  }

  /** จุดเกิดบอส: ในลาน ห่างผู้เล่นพอให้ตั้งตัว */
  spot(): { x: number; y: number } {
    const p = this.w.player;
    const a = Math.random() * Math.PI * 2;
    return { x: p.x + Math.cos(a) * 400, y: p.y + Math.sin(a) * 400 };
  }

  begin(boss: Enemy): void {
    this.end();
    this.boss = boss;
    this.bossId = boss.id;
    this.bled = false;
    const { run, now } = this.w;
    this.from = { t: now, hits: run.hitsTaken, dodges: run.perfects, breaks: run.breaks };
    this.raise();
  }

  isBoss(e: Enemy): boolean {
    return e === this.boss && e.id === this.bossId;
  }

  /** บอสเพิ่งบาดเจ็บถึงครึ่งหลอด: ทิ้งขวดเลือด (ครั้งเดียวต่อการสู้) */
  bleeds(e: Enemy): boolean {
    if (this.bled || !this.isBoss(e) || e.hp <= 0 || e.hp > e.maxHp * VIAL.boss) return false;
    return (this.bled = true);
  }

  /** บอสเสียหลักอยู่: หยุดทุกท่า และแตะตัวแล้วไม่เจ็บ */
  isDown(e: Enemy): boolean {
    return this.downT > 0 && this.isBoss(e);
  }

  /** เกจเสียหลักสำหรับ HUD: สัดส่วนที่เต็ม, กำลังล้มอยู่, เพิ่งได้แต้ม */
  get gauge(): { f: number; down: boolean; fresh: boolean } {
    const down = this.downT > 0;
    return { f: down ? this.downT / POISE.down : this.poise / this.need, down, fresh: this.w.now - this.poiseAt < 0.3 };
  }

  /** เล่นดีใส่บอส: เกจขึ้น (ระหว่างที่บอสล้มอยู่ไม่นับ) */
  rattle(by: PoiseGain): void {
    if (!this.boss || this.downT > 0) return;
    this.poise = Math.min(this.need, this.poise + POISE.gain[by]);
    this.poiseAt = this.w.now;
  }

  /** เกจเต็ม: รอให้พ้นด่านกั้น การมุดดิน และการมึนเดิมก่อน จังหวะสวนจะได้ไม่ซ้อนกันเปล่า ๆ */
  private topple(b: Enemy): void {
    if (this.poise < this.need || b.gate || b.hideT > 0 || b.stunT > 0.5) return;
    const w = this.w;
    this.poise = 0;
    this.need += POISE.step;
    this.downT = POISE.down;
    b.state = b.combo = 0;
    b.castKind = '';
    b.stunT = POISE.down;
    b.vuln = Math.max(b.vuln, POISE.vuln);
    b.vulnT = POISE.down;
    b.attackT = POISE.down + 0.8;
    w.run.breaks++;
    w.fx.ring(b.x, b.y, 180, 0xfee761, 0.5);
    w.fx.burst(b.x, b.y, 0xfee761, 26);
    w.popText(b.x, b.y - b.radius - 16, t('staggered'), 0xfee761);
    sfx('evolve');
  }

  /** ผลงานของการสู้ครั้งนี้ (เรียกตอนบอสล้ม ก่อน end) */
  report(id: string, maxHp: number): BossReport {
    const { run, now } = this.w;
    const f = this.from;
    const r = { id, time: now - f.t, hits: run.hitsTaken - f.hits, dodges: run.perfects - f.dodges, breaks: run.breaks - f.breaks };
    return { ...r, grade: gradeOf(r, parTime(ENEMIES[id], maxHp)) };
  }

  private raise(): void {
    const p = this.w.player;
    const b = this.boss!;
    const a = Math.atan2(b.y - p.y, b.x - p.x);
    const d = Math.min(190, Math.hypot(b.x - p.x, b.y - p.y) / 2);
    this.ring = { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, t: 0 };
  }

  end(): void {
    this.boss = this.ring = null;
    this.patches.length = this.waves.length = 0;
    for (const s of this.shades) s.img.destroy();
    this.shades.length = 0;
    this.playerSlow = this.poise = this.downT = 0;
    this.need = POISE.need;
    this.poiseAt = -99;
    this.label = '';
    this.g.clear();
  }

  /** ลานปิดอยู่ (ผู้เล่นออกไม่ได้) */
  get closed(): boolean {
    return !!this.ring;
  }

  /** วงลาน (เรดาร์เปลี่ยนเป็นแผนที่ลาน) */
  get arena(): { x: number; y: number; r: number } | null {
    return this.ring ? { x: this.ring.x, y: this.ring.y, r: this.radius } : null;
  }

  /** พื้นที่ที่บอสทิ้งไว้ (ไม่รวมคลื่นและวงเตือน — ต้องอ่านจากสนามเอง) */
  get pools(): { kind: PatchKind; x: number; y: number; r: number }[] {
    return this.patches.map((o) => ({ kind: o.kind, x: o.x, y: o.y, r: PATCH[o.kind].r }));
  }

  /** กำลังสู้บอส */
  get on(): boolean {
    return !!this.boss;
  }

  private get radius(): number {
    const f = Math.min(1, this.ring!.t / ARENA.close);
    return ARENA.from + (ARENA.r - ARENA.from) * f * (2 - f);
  }

  /** กันจุดไม่ให้ออกนอกลาน — คืน true ถ้าชนขอบ */
  confine(o: { x: number; y: number }, pad: number): boolean {
    const z = this.ring;
    if (!z) return false;
    const r = this.radius - pad;
    const dx = o.x - z.x;
    const dy = o.y - z.y;
    const d = Math.hypot(dx, dy);
    if (d <= r) return false;
    o.x = z.x + (dx / d) * r;
    o.y = z.y + (dy / d) * r;
    return true;
  }

  /** คลื่นระฆังกำลังจะกวาดผ่านจุดนี้ภายใน sec วินาที (ไม่นับช่องว่าง) */
  looms(x: number, y: number, sec: number): boolean {
    return this.waves.some((o) => {
      const left = Math.hypot(x - o.x, y - o.y) - o.r;
      const pad = WAVE_W / 2 + PLAYER_RADIUS * 0.5;
      if (o.hit || left < -pad || left - pad > o.speed * sec) return false;
      return Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(y - o.y, x - o.x) - o.gap)) >= o.half;
    });
  }

  addPatch(kind: PatchKind, x: number, y: number): void {
    if (this.patches.length >= MAX_PATCHES) this.patches.shift();
    this.patches.push({ kind, x, y, t: 0 });
  }

  /** คลื่นวงแผ่ออก: gap = ทิศของช่องว่าง */
  addWave(x: number, y: number, dmg: number, gap: number, speed = 205, half = 0.44): void {
    this.waves.push({ x, y, r: 26, speed, gap, half, dmg, hit: false });
  }

  /** ร่างเงาชั่วคราวของบอส — คืนตำแหน่งที่วางจริง */
  addShade(e: Enemy, x: number, y: number, life: number): Shade {
    const at = { x, y };
    this.confine(at, e.radius);
    const img = this.scene.add.image(at.x, at.y, e.def.texture).setTint(VIOLET).setAlpha(0.6).setDepth(DEPTH.enemy + 1).setFlipX(this.w.player.x < at.x);
    const s: Shade = { ...at, img };
    this.shades.push(s);
    this.w.fx.ring(at.x, at.y, 60, VIOLET, 0.3);
    this.w.delay(life, () => {
      const i = this.shades.indexOf(s);
      if (i < 0) return;
      this.shades.splice(i, 1);
      this.w.fx.burst(s.x, s.y, VIOLET, 10);
      img.destroy();
    });
    return s;
  }

  update(dt: number): void {
    const w = this.w;
    const g = this.g;
    g.clear();
    this.playerSlow = 0;
    const b = this.boss;
    if (!b) return;
    if (!b.alive || b.id !== this.bossId) return this.end();

    const z = this.ring;
    if (w.warden) {
      if (z) {
        this.ring = null;
        w.toast(t('arenaBroken'), 'danger');
      }
    } else if (!z) this.raise();
    else {
      z.t += dt;
      // บอสพุ่งชนขอบ: มึน — รางวัลของการล่อให้พุ่ง
      if (b.hideT <= 0 && this.confine(b, b.radius * 0.6) && b.state === 2) {
        b.state = b.combo = 0;
        b.attackT = Math.max(b.attackT, CRASH.stun + 0.6);
        b.stunT = Math.max(b.stunT, CRASH.stun);
        b.vuln = Math.max(b.vuln, CRASH.vuln);
        b.vulnT = CRASH.stun;
        w.fx.burst(b.x, b.y, BONE, 22);
        w.popText(b.x, b.y - b.radius - 14, t('bossCrash'), 0xfee761);
        sfx('block');
        this.rattle('crash');
      }
      this.drawRing(z);
    }
    if (this.downT > 0) this.downT -= dt;
    else this.topple(b);

    this.tick -= dt;
    const tick = this.tick <= 0;
    if (tick) this.tick = 0.5;
    this.updatePatches(dt, tick);
    this.updateWaves(dt);
    for (const s of this.shades) s.img.setAlpha(0.5 + Math.sin(w.now * 14) * 0.15);
  }

  private drawRing(z: { x: number; y: number }): void {
    const g = this.g;
    const r = this.radius;
    g.lineStyle(10, 0x3f2631, 0.9).strokeCircle(z.x, z.y, r + 4);
    g.lineStyle(3, RED, 0.9).strokeCircle(z.x, z.y, r);
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const x = Math.round(z.x + Math.cos(a) * (r + 4));
      const y = Math.round(z.y + Math.sin(a) * (r + 4));
      g.fillStyle(0x3f2631).fillRect(x - 5, y - 16, 10, 20);
      g.fillStyle(BONE).fillRect(x - 3, y - 14, 6, 16);
    }
  }

  private updatePatches(dt: number, tick: boolean): void {
    const w = this.w;
    const p = w.player;
    const g = this.g;
    for (let i = this.patches.length - 1; i >= 0; i--) {
      const o = this.patches[i];
      const k = PATCH[o.kind];
      o.t += dt;
      if (o.t >= k.life) {
        this.patches.splice(i, 1);
        continue;
      }
      const a = Math.min(1, (k.life - o.t) / 1.2);
      g.fillStyle(k.color, 0.26 * a).fillCircle(o.x, o.y, k.r);
      g.lineStyle(2, k.color, 0.8 * a);
      if (o.kind === 'web') {
        for (let n = 0; n < 4; n++) {
          const c = (n / 4) * Math.PI + o.x;
          g.lineBetween(o.x - Math.cos(c) * k.r, o.y - Math.sin(c) * k.r, o.x + Math.cos(c) * k.r, o.y + Math.sin(c) * k.r);
        }
        g.strokeCircle(o.x, o.y, k.r * 0.5);
      }
      g.strokeCircle(o.x, o.y, k.r);
      if ((p.x - o.x) ** 2 + (p.y - o.y) ** 2 > k.r * k.r) continue;
      this.playerSlow = Math.max(this.playerSlow, k.slow);
      if (tick && k.dmg) w.hurtPlayer(k.dmg * w.dmgScale, this.boss!.def.name);
    }
  }

  private updateWaves(dt: number): void {
    const w = this.w;
    const p = w.player;
    const g = this.g;
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const o = this.waves[i];
      o.r += o.speed * dt;
      if (o.r > ARENA.r * 2) {
        this.waves.splice(i, 1);
        continue;
      }
      const a0 = o.gap + o.half;
      const a1 = o.gap - o.half + Math.PI * 2;
      g.lineStyle(WAVE_W, RED, 0.3).beginPath().arc(o.x, o.y, o.r, a0, a1).strokePath();
      w.hazards.arc(o.x, o.y, o.r, a0, a1);
      if (o.hit) continue;
      const d = Math.hypot(p.x - o.x, p.y - o.y);
      if (Math.abs(d - o.r) > WAVE_W / 2 + PLAYER_RADIUS * 0.5) continue;
      if (Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(p.y - o.y, p.x - o.x) - o.gap)) < o.half) continue;
      if (w.untouchable) {
        w.evaded(); // พุ่งหลบผ่านวงได้
        continue;
      }
      o.hit = true;
      w.hurtPlayer(o.dmg, this.boss!.def.name);
    }
  }
}
