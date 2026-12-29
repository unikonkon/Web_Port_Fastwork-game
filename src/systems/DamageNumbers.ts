import Phaser from 'phaser';
import { DEPTH } from '../config';
import { settings } from '../core/settings';

interface Num {
  text: Phaser.GameObjects.Text;
  t: number;
  vy: number;
  /** ดาเมจรวมที่กำลังแสดง (0 = ข้อความอื่น) */
  sum: number;
  crit: boolean;
}

const MAX = 48;
const LIFE = 0.6;
/** ดาเมจที่เกิดห่างกันไม่เกิน px / วินาทีนี้ รวมเป็นเลขเดียว */
const MERGE = { r: 28, t: 0.25 };

/** ตัวเลขดาเมจลอยขึ้น (pool จำกัดจำนวน เพื่อไม่ให้กินเฟรม) */
export class DamageNumbers {
  private readonly pool: Num[] = [];
  private cursor = 0;

  constructor(scene: Phaser.Scene) {
    for (let i = 0; i < MAX; i++) {
      const text = scene.add
        .text(0, 0, '', { fontFamily: 'Kanit, sans-serif', fontSize: '14px', fontStyle: '600', color: '#ffffff', stroke: '#000000', strokeThickness: 3 })
        .setOrigin(0.5)
        .setDepth(DEPTH.dmgText)
        .setVisible(false);
      this.pool.push({ text, t: 0, vy: 0, sum: 0, crit: false });
    }
  }

  spawn(x: number, y: number, amount: number, crit: boolean): void {
    if (!settings.dmgNumbers) return;
    const near = this.pool.find((o) => o.sum > 0 && o.t > LIFE - MERGE.t && Math.abs(o.text.x - x) < MERGE.r && Math.abs(o.text.y + 10 - y) < MERGE.r);
    if (near) {
      near.sum += amount;
      near.crit ||= crit;
      near.text.setText(String(Math.round(near.sum))).setColor(near.crit ? '#ffd24a' : '#ffffff').setFontSize(near.crit ? 18 : 13);
      return;
    }
    const n = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % MAX;
    n.sum = amount;
    n.crit = crit;
    n.t = LIFE;
    n.vy = crit ? -70 : -50;
    n.text
      .setText(String(Math.round(amount)))
      .setPosition(x + (Math.random() - 0.5) * 10, y - 10)
      .setColor(crit ? '#ffd24a' : '#ffffff')
      .setFontSize(crit ? 18 : 13)
      .setAlpha(1)
      .setVisible(true);
  }

  /** ข้อความลอยที่ไม่ใช่ดาเมจ (แต้มลูกเต๋า) — แสดงเสมอแม้ปิดตัวเลขดาเมจ */
  label(x: number, y: number, text: string, color: number): void {
    const n = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % MAX;
    n.sum = 0;
    n.t = LIFE * 1.4;
    n.vy = -42;
    n.text
      .setText(text)
      .setPosition(x, y - 10)
      .setColor(`#${color.toString(16).padStart(6, '0')}`)
      .setFontSize(22)
      .setAlpha(1)
      .setVisible(true);
  }

  update(dt: number): void {
    for (const n of this.pool) {
      if (n.t <= 0) continue;
      n.t -= dt;
      n.text.y += n.vy * dt;
      n.text.setAlpha(Math.min(1, Math.max(0, n.t / LIFE)));
      if (n.t <= 0) n.text.setVisible(false);
    }
  }
}
