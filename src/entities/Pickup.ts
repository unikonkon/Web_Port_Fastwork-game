import Phaser from 'phaser';
import { DEPTH } from '../config';

export type PickupKind = 'xp' | 'chest' | 'core' | 'heal' | 'coin' | 'vessel' | 'stamp';

/** ของที่ตกบนพื้น: EXP, หีบ, แก่นวิญญาณ, ขวดเลือด, เหรียญ, ภาชนะวิญญาณ (+1 ช่องสกิล), ตราประทับ */
export class Pickup {
  readonly sprite: Phaser.GameObjects.Image;
  alive = false;
  kind: PickupKind = 'xp';
  value = 0;
  x = 0;
  y = 0;
  magnet = false;
  vel = 0;
  bob = 0;

  constructor(scene: Phaser.Scene) {
    this.sprite = scene.add.image(0, 0, 'gem_s').setVisible(false).setDepth(DEPTH.pickup);
  }

  spawn(kind: PickupKind, x: number, y: number, value: number): void {
    this.alive = true;
    this.kind = kind;
    this.value = value;
    this.x = x;
    this.y = y;
    this.magnet = false;
    this.vel = 0;
    this.bob = Math.random() * 6;
    this.sprite.setTexture(this.textureFor()).setPosition(x, y).setScale(1).setAlpha(1).setVisible(true);
  }

  /** รวม EXP เข้าเม็ดเดิม (ลดจำนวนวัตถุเมื่อมีเม็ดเยอะ) */
  addValue(v: number): void {
    this.value += v;
    this.sprite.setTexture(this.textureFor());
  }

  private textureFor(): string {
    if (this.kind !== 'xp') return this.kind; // ชื่อ texture ตรงกับชนิด: chest / core / heal / coin / vessel / stamp
    return this.value >= 20 ? 'gem_l' : this.value >= 5 ? 'gem_m' : 'gem_s';
  }

  kill(): void {
    this.alive = false;
    this.sprite.setVisible(false);
  }
}
