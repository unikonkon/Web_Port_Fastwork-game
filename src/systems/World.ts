import type { DamageType } from '../core/types';
import type { EnemyDef } from '../data/enemies';
import type { Enemy } from '../entities/Enemy';
import type { ProjectileSpec } from '../entities/Projectile';
import type { Effects } from './Effects';
import type { Hazards } from './Hazards';
import type { RunState } from './RunState';

export interface SpawnOpts {
  elite?: boolean;
  /** ตัวคูณ HP เพิ่มเติม */
  hpMul?: number;
  /** ไม่มีเสียง/จอสั่นแบบบอส */
  quiet?: boolean;
}

/** API ของ GameScene ที่ระบบย่อยเรียกใช้ (แยกไว้เพื่อลดการผูกกันของโค้ด) */
export interface World {
  readonly run: RunState;
  readonly player: { x: number; y: number; facing: number };
  readonly fx: Effects;
  readonly hazards: Hazards;
  /** เวลาในรอบ (วินาที) */
  readonly now: number;
  readonly enemyCount: number;
  /** ศัตรูที่ใกล้ที่สุด n ตัวในรัศมี r */
  nearest(x: number, y: number, r: number, n: number): Enemy[];
  /** ศัตรูที่ทับวงกลม (คืน array ใหม่) */
  inRadius(x: number, y: number, r: number): Enemy[];
  /** สุ่มศัตรูที่อยู่บนจอ */
  randomVisible(n: number): Enemy[];
  fire(spec: ProjectileSpec): void;
  damage(e: Enemy, base: number, dtype: DamageType, skillId: string, knock?: number, fromX?: number, fromY?: number): void;
  /** ดาเมจตรง ๆ ไม่คิดคริ/ธาตุ (ดาเมจต่อเนื่อง ระเบิดจากปฏิกิริยา) */
  rawDamage(e: Enemy, amount: number): void;
  delay(sec: number, fn: () => void): void;
  /** กระสุนของศัตรู */
  shoot(x: number, y: number, angle: number, speed: number, damage: number): void;
  /** เกิดศัตรูที่ตำแหน่งที่กำหนด (คืน null ถ้าศัตรูเต็มจอ) */
  spawnAt(def: EnemyDef, x: number, y: number, opts?: SpawnOpts): Enemy | null;
  hurtPlayer(amount: number): void;
  toast(msg: string, kind?: string): void;
}
