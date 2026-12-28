import Phaser from 'phaser';
import { DEPTH } from '../config';
import type { DamageType, L } from '../core/types';
import type { Enemy } from './Enemy';

export type ProjectileMode = 'straight' | 'boomerang' | 'homing';

export interface ProjectileSpec {
  texture: string;
  x: number;
  y: number;
  angle: number;
  speed: number;
  life: number;
  damage: number;
  dtype: DamageType;
  pierce: number;
  radius: number;
  scale: number;
  color: number;
  skillId: string;
  mode: ProjectileMode;
  spin?: number;
  maxDist?: number;
  target?: Enemy | null;
  /** เศษที่แตกออกมา: ไม่แตกซ้ำ */
  child?: boolean;
  /** จำนวนครั้งที่เด้งไปหาศัตรูตัวถัดไป */
  bounces?: number;
  /** boomerang: หมุนค้างที่ปลายทาง (วินาที) */
  linger?: number;
}

/** กระสุนของผู้เล่น (pool) */
export class Projectile {
  readonly sprite: Phaser.GameObjects.Image;
  readonly glow: Phaser.GameObjects.Image;
  alive = false;
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  speed = 0;
  life = 0;
  damage = 0;
  dtype: DamageType = 'phys';
  pierce = 0;
  radius = 0;
  skillId = '';
  mode: ProjectileMode = 'straight';
  spin = 0;
  dist = 0;
  maxDist = 0;
  returning = false;
  target: Enemy | null = null;
  targetId = 0;
  child = false;
  bounces = 0;
  linger = 0;
  readonly hit = new Set<number>();

  constructor(scene: Phaser.Scene) {
    this.glow = scene.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD).setVisible(false).setDepth(DEPTH.projectile - 1);
    this.sprite = scene.add.image(0, 0, 'dot').setVisible(false).setDepth(DEPTH.projectile);
  }

  fire(s: ProjectileSpec): void {
    this.alive = true;
    this.x = s.x;
    this.y = s.y;
    this.speed = s.speed;
    this.vx = Math.cos(s.angle) * s.speed;
    this.vy = Math.sin(s.angle) * s.speed;
    this.life = s.life;
    this.damage = s.damage;
    this.dtype = s.dtype;
    this.pierce = s.pierce;
    this.radius = s.radius;
    this.skillId = s.skillId;
    this.mode = s.mode;
    this.spin = s.spin ?? 0;
    this.dist = 0;
    this.maxDist = s.maxDist ?? 0;
    this.returning = false;
    this.target = s.target ?? null;
    this.targetId = s.target?.id ?? 0;
    this.child = !!s.child;
    this.bounces = s.bounces ?? 0;
    this.linger = s.linger ?? 0;
    this.hit.clear();
    this.sprite.setTexture(s.texture).setPosition(s.x, s.y).setRotation(s.angle).setScale(s.scale).setTint(s.color).setVisible(true);
    this.glow
      .setPosition(s.x, s.y)
      .setScale((s.radius * 3.2) / 64)
      .setTint(s.color)
      .setAlpha(0.55)
      .setVisible(true);
  }

  kill(): void {
    this.alive = false;
    this.sprite.setVisible(false);
    this.glow.setVisible(false);
  }
}

/** กระสุนของบอส (pool) */
export class EnemyBullet {
  readonly sprite: Phaser.GameObjects.Image;
  alive = false;
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  life = 0;
  damage = 0;
  /** ชื่อผู้ยิง (หน้าสรุปผลบอกว่าล้มเพราะใคร) */
  by!: L;

  constructor(scene: Phaser.Scene) {
    this.sprite = scene.add.image(0, 0, 'pr_enemy').setVisible(false).setDepth(DEPTH.projectile);
  }

  fire(x: number, y: number, angle: number, speed: number, damage: number, by: L): void {
    this.alive = true;
    this.by = by;
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.life = 5;
    this.damage = damage;
    this.sprite.setPosition(x, y).setVisible(true);
  }

  kill(): void {
    this.alive = false;
    this.sprite.setVisible(false);
  }
}
