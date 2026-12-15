import type { DamageType } from '../core/types';
import type { Enemy } from '../entities/Enemy';
import type { ProjectileSpec } from '../entities/Projectile';
import type { Effects } from './Effects';
import type { RunState } from './RunState';

/** API ของ GameScene ที่ระบบย่อยเรียกใช้ (แยกไว้เพื่อลดการผูกกันของโค้ด) */
export interface World {
  readonly run: RunState;
  readonly player: { x: number; y: number; facing: number };
  readonly fx: Effects;
  /** เวลาในรอบ (วินาที) */
  readonly now: number;
  /** ศัตรูที่ใกล้ที่สุด n ตัวในรัศมี r */
  nearest(x: number, y: number, r: number, n: number): Enemy[];
  /** ศัตรูที่ทับวงกลม (คืน array ใหม่) */
  inRadius(x: number, y: number, r: number): Enemy[];
  /** สุ่มศัตรูที่อยู่บนจอ */
  randomVisible(n: number): Enemy[];
  fire(spec: ProjectileSpec): void;
  damage(e: Enemy, base: number, dtype: DamageType, skillId: string, knock?: number, fromX?: number, fromY?: number): void;
  delay(sec: number, fn: () => void): void;
}
