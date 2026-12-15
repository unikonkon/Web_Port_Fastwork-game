import Phaser from 'phaser';
import { DEPTH } from '../config';
import type { EnemyDef } from '../data/enemies';

let nextId = 1;

/** ศัตรู 1 ตัว — ถูกนำกลับมาใช้ซ้ำผ่าน pool (ไม่ new/destroy ระหว่างเล่น) */
export class Enemy {
  id = 0;
  /** ตำแหน่งใน array ศัตรูที่ยังมีชีวิต (ใช้ลบแบบ O(1)) */
  idx = 0;
  readonly sprite: Phaser.GameObjects.Image;
  def!: EnemyDef;
  alive = false;
  x = 0;
  y = 0;
  hp = 0;
  maxHp = 0;
  speed = 0;
  damage = 0;
  radius = 0;
  elite = false;
  /** แรงผลักถอยหลัง */
  kx = 0;
  ky = 0;
  flash = 0;
  hex = 0;
  hexT = 0;
  marked = false;
  slow = 0;
  slowT = 0;
  attackT = 0;
  /** อายุ (วินาที) -1 = ไม่จำกัด */
  life = -1;
  phase = 0;
  baseTint = 0xffffff;
  tintKey = -1;
  /** skillId → เวลาที่โดนซ้ำได้ (สำหรับ orbit/aura/boomerang) */
  readonly hitCd = new Map<string, number>();

  constructor(scene: Phaser.Scene) {
    this.sprite = scene.add.image(0, 0, 'dot').setVisible(false).setActive(false).setDepth(DEPTH.enemy);
  }

  spawn(def: EnemyDef, x: number, y: number, hp: number, damage: number, speed: number, elite: boolean, tint: number): void {
    this.id = nextId++;
    this.def = def;
    this.alive = true;
    this.x = x;
    this.y = y;
    this.hp = this.maxHp = hp;
    this.damage = damage;
    this.speed = speed;
    this.elite = elite;
    this.radius = def.radius * (elite ? 1.4 : 1);
    this.kx = this.ky = 0;
    this.flash = 0;
    this.hex = this.hexT = 0;
    this.marked = false;
    this.slow = this.slowT = 0;
    this.attackT = def.burst ? def.burst.every : 0;
    this.life = -1;
    this.phase = Math.random() * Math.PI * 2;
    this.baseTint = elite ? 0xffd36b : tint;
    this.tintKey = -1;
    this.hitCd.clear();
    this.sprite
      .setTexture(def.texture)
      .setPosition(x, y)
      .setScale(elite ? 1.4 : 1)
      .setAlpha(1)
      .setVisible(true)
      .setActive(true)
      .setDepth(def.kind === 'normal' ? DEPTH.enemy : DEPTH.enemy + 1);
  }

  kill(): void {
    this.alive = false;
    this.sprite.setVisible(false).setActive(false);
  }
}
