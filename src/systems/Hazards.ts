import Phaser from 'phaser';
import { DEPTH, PLAYER_RADIUS } from '../config';
import type { L } from '../core/types';
import { BLAST, CLASH, type Clash } from '../data/prowess';
import { t } from '../i18n';
import type { Enemy } from '../entities/Enemy';
import type { World } from './World';

export interface HazardSpec {
  x: number;
  y: number;
  r: number;
  /** เวลาเตือนก่อนระเบิด (วินาที) */
  delay: number;
  /** ดาเมจต่อผู้เล่น (0 = ไม่โดนผู้เล่น) */
  dmg: number;
  /** ชื่อสิ่งที่ทำให้เกิด (หน้าสรุปผลบอกว่าล้มเพราะอะไร) */
  by: L;
  /** ดาเมจต่อศัตรูในวง (เช่นซากพองพิษระเบิดใส่พวกเดียวกัน) */
  enemyDmg?: number;
  /** ดาเมจต่อศัตรูเป็นสัดส่วนของ HP สูงสุด (กับดักในฉาก — บอสโดนเพียง 5% ของค่านี้) */
  enemyPct?: number;
  /** ท่าของศัตรูที่โดนพวกเดียวกันด้วย (ล่อศัตรูตีกันเอง) */
  clash?: Clash;
  color?: number;
  /** ถัง: ผลเพิ่มต่อศัตรูในวง, นับเกจเสียหลักถ้าโดนบอส */
  boom?: 'ash' | 'toxin';
  tub?: boolean;
  /** แหล่งดาเมจของผู้เล่น (ถังที่เตะเอง) — ไม่ระบุ = ของสนาม ไม่นับในสรุปผล */
  src?: string;
}

interface Hazard extends HazardSpec {
  t: number;
}

const WARN = 0xe84537;
const INK = 0x3f2631;
const TEAL = 0x2ce8f5;

/**
 * สัญญาณเตือนการโจมตี: วงบนพื้นที่ค่อย ๆ เต็มแล้วระเบิด และเส้นทางพุ่งชน
 * วาดใหม่ทุกเฟรมสองชั้น: พื้นสีอยู่ใต้ตัวละคร ส่วนเส้นขอบของท่าที่ทำให้เจ็บอยู่เหนือฝูง (ศัตรูแน่นจอก็ยังเห็นว่าวงอยู่ตรงไหน)
 * ทุกการโจมตีหนักของศัตรูต้องผ่านที่นี่ ผู้เล่นจึงอ่านและหลบได้เสมอ
 */
export class Hazards {
  private readonly g: Phaser.GameObjects.Graphics;
  /** เส้นขอบเหนือฝูงศัตรู แต่ใต้ผู้เล่น */
  private readonly top: Phaser.GameObjects.Graphics;
  private readonly list: Hazard[] = [];

  constructor(
    scene: Phaser.Scene,
    private readonly w: World,
  ) {
    this.g = scene.add.graphics().setDepth(DEPTH.decor + 1);
    this.top = scene.add.graphics().setDepth(DEPTH.ally + 1);
  }

  /** เรียกต้นเฟรม ก่อนระบบอื่นจะวาดสัญญาณเตือนของตัวเอง */
  begin(): void {
    this.g.clear();
    this.top.clear();
  }

  /** ยกสัญญาณเตือนขึ้นเหนือความมืด (บอสดับไฟ: มืดแต่ยังอ่านท่าได้) */
  over(on: boolean): void {
    this.g.setDepth(on ? DEPTH.fog + 0.5 : DEPTH.decor + 1);
    this.top.setDepth(on ? DEPTH.fog + 0.6 : DEPTH.ally + 1);
  }

  /** เส้นโยงบาง ๆ (บอส ↔ ผู้คุ้มกัน) */
  link(x1: number, y1: number, x2: number, y2: number, color: number): void {
    this.g.lineStyle(2, color, 0.45).lineBetween(x1, y1, x2, y2);
  }

  add(spec: HazardSpec): void {
    this.list.push({ ...spec, t: 0 });
  }

  /** เส้นทางพุ่งชน (f = ความคืบหน้าการตั้งท่า 0..1) */
  line(x1: number, y1: number, x2: number, y2: number, width: number, f: number): void {
    const g = this.g;
    g.lineStyle(width, WARN, 0.16);
    g.lineBetween(x1, y1, x2, y2);
    g.lineStyle(Math.max(2, width * f), WARN, 0.32);
    g.lineBetween(x1, y1, x2, y2);
    // ขอบสองข้างของทางพุ่ง เหนือฝูง
    const d = Math.hypot(x2 - x1, y2 - y1) || 1;
    const nx = (-(y2 - y1) / d) * (width / 2);
    const ny = ((x2 - x1) / d) * (width / 2);
    for (const [w, col, a] of [[5, INK, 0.6], [2, WARN, 1]] as const) {
      this.top.lineStyle(w, col, a);
      this.top.lineBetween(x1 + nx, y1 + ny, x2 + nx, y2 + ny);
      this.top.lineBetween(x1 - nx, y1 - ny, x2 - nx, y2 - ny);
    }
  }

  /** วงบนพื้น (ใช้กับแท่นบูชาด้วย): ขอบ + พื้นจาง + ส่วนที่เติมแล้ว — danger = ท่าที่ทำให้เจ็บ: วาดขอบซ้ำเหนือฝูง */
  circle(x: number, y: number, r: number, f: number, color = WARN, danger = false): void {
    const g = this.g;
    g.fillStyle(color, 0.1).fillCircle(x, y, r);
    if (f > 0) g.fillStyle(color, 0.24).fillCircle(x, y, r * Math.min(1, f));
    g.lineStyle(2, color, 0.85).strokeCircle(x, y, r);
    if (!danger) return;
    const top = this.top;
    top.lineStyle(6, INK, 0.6).strokeCircle(x, y, r);
    top.lineStyle(3, color, 1).strokeCircle(x, y, r);
    // วงในขยายไปชนขอบ = จังหวะที่จะโดน (ใช้จับจังหวะหลบเฉียด)
    if (f > 0) top.lineStyle(2, color, 0.8).strokeCircle(x, y, r * Math.min(1, f));
  }

  /** คลื่นระฆังของบอส: เส้นโค้งเหนือฝูง */
  arc(x: number, y: number, r: number, a0: number, a1: number): void {
    this.top.lineStyle(8, INK, 0.6).beginPath().arc(x, y, r, a0, a1).strokePath();
    this.top.lineStyle(4, 0xffd0d4, 1).beginPath().arc(x, y, r, a0, a1).strokePath();
  }

  /** วงชาร์จรอบตัวผู้เล่น (เส้นวาดตามเข็มจากด้านบน f = 0..1) */
  gauge(x: number, y: number, r: number, f: number, color: number, width: number): void {
    const a0 = -Math.PI / 2;
    this.top.lineStyle(width + 4, INK, 0.7).strokeCircle(x, y, r);
    if (f > 0) this.top.lineStyle(width, color, 1).beginPath().arc(x, y, r, a0, a0 + Math.PI * 2 * f).strokePath();
  }

  /** กรอบเล็งสี่มุมสีเดียวกับตัวชี้ของเมนู: เป้าที่ล็อกไว้ / จุดที่เมาส์เล็ง */
  reticle(x: number, y: number, r: number): void {
    const k = Math.max(5, r * 0.45);
    for (const [w, col] of [[6, INK], [3, TEAL]] as const) {
      this.top.lineStyle(w, col, 1);
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          this.top.beginPath().moveTo(x + sx * (r - k), y + sy * r).lineTo(x + sx * r, y + sy * r).lineTo(x + sx * r, y + sy * (r - k)).strokePath();
        }
      }
    }
  }

  /** ขีดบอกทิศที่เล็ง ออกจากตัวผู้เล่น */
  aimLine(x: number, y: number, angle: number): void {
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    for (const [w, col] of [[6, INK], [2, TEAL]] as const) this.top.lineStyle(w, col, 0.9).lineBetween(x + c * 28, y + s * 28, x + c * 72, y + s * 72);
  }

  /** ลูกศรบอกทางเดิน (เดินด้วยเมาส์): หัวลูกศรซ้อนกันไล่ออกจากตัว ไม่เลยจุดที่ชี้ */
  walkArrow(x: number, y: number, dx: number, dy: number, reach: number, stuck: boolean, now: number): void {
    const col = stuck ? 0x8b9bb4 : TEAL;
    const head = (d: number, k: number, w: number, c: number, a: number) => {
      const [tx, ty] = [x + dx * d, y + dy * d];
      this.top.lineStyle(w, c, a);
      this.top.beginPath().moveTo(tx - dx * k - dy * k, ty - dy * k + dx * k).lineTo(tx, ty).lineTo(tx - dx * k + dy * k, ty - dy * k - dx * k).strokePath();
    };
    for (let i = 0; i < 3; i++) {
      const d = 40 + i * 13;
      if (i && d > reach) break;
      const lit = now ? (Math.floor(now * 8) % 4 === i ? 1 : 0.6) : 0.9;
      head(d, 8, 7, INK, 0.75);
      head(d, 8, 3, col, stuck ? 0.6 : lit);
    }
  }

  /** จุดนี้กำลังจะโดนวงระเบิดภายใน sec วินาที */
  looms(x: number, y: number, sec: number): boolean {
    return this.list.some((h) => h.dmg > 0 && h.delay - h.t <= sec && Math.hypot(x - h.x, y - h.y) <= h.r + PLAYER_RADIUS * 0.5);
  }

  /** โล่ด้านหน้าของทหารโล่: เส้นโค้งหันไปทาง angle */
  shield(x: number, y: number, r: number, angle: number): void {
    const g = this.g;
    g.lineStyle(4, 0x3f2631, 1).beginPath().arc(x, y, r + 5, angle - 1.05, angle + 1.05).strokePath();
    g.lineStyle(2, 0xc0cbdc, 1).beginPath().arc(x, y, r + 5, angle - 1.0, angle + 1.0).strokePath();
  }

  /** วงออร่าของศัตรู (ตัวฮีล / ตัวบัฟ) และม่านกั้นของอีลิต */
  aura(x: number, y: number, r: number, color: number, alpha = 0.5): void {
    this.g.lineStyle(2, color, alpha).strokeCircle(x, y, r);
  }

  /** ลูกศรชี้เป้าที่อยู่นอกจอ (แท่นบูชา / หีบเดินได้) */
  pointer(cam: Phaser.Cameras.Scene2D.Camera, tx: number, ty: number, color: number): void {
    const v = cam.worldView;
    if (v.contains(tx, ty)) return;
    const cx = v.centerX;
    const cy = v.centerY;
    const a = Math.atan2(ty - cy, tx - cx);
    const hw = v.width / 2 - 40;
    const hh = v.height / 2 - 40;
    const k = Math.min(hw / Math.abs(Math.cos(a) || 1e-6), hh / Math.abs(Math.sin(a) || 1e-6));
    const x = cx + Math.cos(a) * k;
    const y = cy + Math.sin(a) * k;
    const g = this.g;
    const tri = (len: number, wide: number, col: number) => {
      g.fillStyle(col, 1);
      g.fillTriangle(
        x + Math.cos(a) * len, y + Math.sin(a) * len,
        x + Math.cos(a + 2.4) * wide, y + Math.sin(a + 2.4) * wide,
        x + Math.cos(a - 2.4) * wide, y + Math.sin(a - 2.4) * wide,
      );
    };
    tri(20, 17, 0x3f2631);
    tri(14, 11, color);
  }

  update(dt: number): void {
    const { player: p } = this.w;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const h = this.list[i];
      h.t += dt;
      const color = h.color ?? WARN;
      if (h.t < h.delay) {
        // ไม่นับวงที่โดนแต่ศัตรู (ประตูผีปิดแล้วระเบิดใส่ฝูง)
        this.circle(h.x, h.y, h.r, h.t / h.delay, color, h.dmg > 0 || !h.enemyPct);
        continue;
      }
      this.list.splice(i, 1);
      if (h.dmg > 0) this.w.fx.impact(h.x, h.y, h.r, color);
      else this.w.fx.ring(h.x, h.y, h.r, color, 0.3);
      this.w.fx.burst(h.x, h.y, color, 14);
      if (h.dmg > 0) {
        const rr = h.r + PLAYER_RADIUS * 0.5;
        if ((p.x - h.x) ** 2 + (p.y - h.y) ** 2 <= rr * rr) this.w.hurtPlayer(h.dmg, h.by, true);
      }
      if (h.clash) {
        let n = 0;
        for (const e of this.w.inRadius(h.x, h.y, h.r)) if (this.w.clash(e, h.x, h.y, h.clash)) n++;
        if (n >= CLASH.shout) this.w.popText(h.x, h.y - 20, t('clash'), 0xfeae34);
      }
      if (h.enemyDmg) for (const e of this.w.inRadius(h.x, h.y, h.r)) this.w.rawDamage(e, h.enemyDmg);
      if (h.enemyPct) {
        for (const e of this.w.inRadius(h.x, h.y, h.r)) {
          this.w.rawDamage(e, e.maxHp * h.enemyPct * (e.def.kind === 'normal' || e.def.kind === 'prop' ? 1 : 0.05), h.src);
          if (h.tub && e.alive) this.tubHit(h, e);
        }
      }
    }
  }

  /** ผลของถังต่อศัตรูที่รอดจากแรงระเบิด */
  private tubHit(h: Hazard, e: Enemy): void {
    const w = this.w;
    if (e.def.kind === 'prop') return;
    if (h.src) w.interrupt(e, true);
    if (h.boom === 'ash' && e.def.kind === 'normal') e.stunT = Math.max(e.stunT, BLAST.ashStun);
    if (h.boom === 'toxin') for (let i = 0; i < BLAST.toxinStacks; i++) w.afflict(e, 'poison', Math.max(2, e.maxHp * 0.03));
    if (w.fight.isBoss(e)) w.fight.rattle('blast');
  }

  clear(): void {
    this.list.length = 0;
    this.g.clear();
    this.top.clear();
  }
}
