import Phaser from 'phaser';
import { DEPTH, PLAYER_RADIUS } from '../config';
import type { L } from '../core/types';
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
  color?: number;
}

interface Hazard extends HazardSpec {
  t: number;
}

const WARN = 0xe84537;

/**
 * สัญญาณเตือนการโจมตี: วงบนพื้นที่ค่อย ๆ เต็มแล้วระเบิด และเส้นทางพุ่งชน
 * วาดใหม่ทุกเฟรมบน Graphics แผ่นเดียวใต้ตัวละคร — ทุกการโจมตีหนักของศัตรูต้องผ่านที่นี่ ผู้เล่นจึงอ่านและหลบได้เสมอ
 */
export class Hazards {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly list: Hazard[] = [];

  constructor(
    scene: Phaser.Scene,
    private readonly w: World,
  ) {
    this.g = scene.add.graphics().setDepth(DEPTH.decor + 1);
  }

  /** เรียกต้นเฟรม ก่อนระบบอื่นจะวาดสัญญาณเตือนของตัวเอง */
  begin(): void {
    this.g.clear();
  }

  /** ยกสัญญาณเตือนขึ้นเหนือความมืด (บอสดับไฟ: มืดแต่ยังอ่านท่าได้) */
  over(on: boolean): void {
    this.g.setDepth(on ? DEPTH.fog + 0.5 : DEPTH.decor + 1);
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
  }

  /** วงบนพื้น (ใช้กับแท่นบูชาด้วย): ขอบ + พื้นจาง + ส่วนที่เติมแล้ว */
  circle(x: number, y: number, r: number, f: number, color = WARN): void {
    const g = this.g;
    g.fillStyle(color, 0.1).fillCircle(x, y, r);
    if (f > 0) g.fillStyle(color, 0.24).fillCircle(x, y, r * Math.min(1, f));
    g.lineStyle(2, color, 0.85).strokeCircle(x, y, r);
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
        this.circle(h.x, h.y, h.r, h.t / h.delay, color);
        continue;
      }
      this.list.splice(i, 1);
      this.w.fx.ring(h.x, h.y, h.r, color, 0.3);
      this.w.fx.burst(h.x, h.y, color, 14);
      if (h.dmg > 0) {
        const rr = h.r + PLAYER_RADIUS * 0.5;
        if ((p.x - h.x) ** 2 + (p.y - h.y) ** 2 <= rr * rr) this.w.hurtPlayer(h.dmg, h.by);
      }
      if (h.enemyDmg) for (const e of this.w.inRadius(h.x, h.y, h.r)) this.w.rawDamage(e, h.enemyDmg);
      if (h.enemyPct) {
        for (const e of this.w.inRadius(h.x, h.y, h.r)) this.w.rawDamage(e, e.maxHp * h.enemyPct * (e.def.kind === 'normal' || e.def.kind === 'prop' ? 1 : 0.05));
      }
    }
  }

  clear(): void {
    this.list.length = 0;
    this.g.clear();
  }
}
