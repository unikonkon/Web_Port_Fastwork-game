import type { L } from '../core/types';

export type EnemyKind = 'normal' | 'miniboss' | 'boss' | 'warden';
export type EnemyMove = 'chase' | 'zigzag' | 'wobble';

export interface EnemyDef {
  id: string;
  name: L;
  texture: string;
  kind: EnemyKind;
  hp: number;
  speed: number;
  damage: number;
  xp: number;
  radius: number;
  move: EnemyMove;
  /** ยิงกระสุนวงกลม: จำนวนนัด, ช่วงเวลา (วินาที) */
  burst?: { count: number; every: number; speed: number };
}

export const ENEMIES: Record<string, EnemyDef> = {
  zombie: { id: 'zombie', name: { th: 'ผีดิบเขียว', en: 'Ghoul' }, texture: 'en_zombie', kind: 'normal', hp: 12, speed: 42, damage: 8, xp: 1, radius: 11, move: 'chase' },
  bat: { id: 'bat', name: { th: 'ค้างคาวผี', en: 'Ghoul Bat' }, texture: 'en_bat', kind: 'normal', hp: 7, speed: 92, damage: 6, xp: 1, radius: 9, move: 'zigzag' },
  skeleton: { id: 'skeleton', name: { th: 'แมงมุมสุสาน', en: 'Grave Spider' }, texture: 'en_skeleton', kind: 'normal', hp: 18, speed: 58, damage: 10, xp: 2, radius: 11, move: 'chase' },
  ghost: { id: 'ghost', name: { th: 'วิญญาณเร่ร่อน', en: 'Wraith' }, texture: 'en_ghost', kind: 'normal', hp: 28, speed: 54, damage: 12, xp: 3, radius: 12, move: 'wobble' },
  brute: { id: 'brute', name: { th: 'ยักษ์ตาเดียว', en: 'One-Eyed Brute' }, texture: 'en_brute', kind: 'normal', hp: 110, speed: 38, damage: 18, xp: 8, radius: 17, move: 'chase' },

  grave_golem: {
    id: 'grave_golem', name: { th: 'ปีศาจก้ามแดง', en: 'Crimson Fiend' }, texture: 'en_golem', kind: 'miniboss',
    hp: 2600, speed: 48, damage: 25, xp: 60, radius: 30, move: 'chase', burst: { count: 10, every: 3.2, speed: 150 },
  },
  banshee: {
    id: 'banshee', name: { th: 'แม่นางโหยหวน', en: 'Wailing Matron' }, texture: 'en_banshee', kind: 'miniboss',
    hp: 6500, speed: 66, damage: 30, xp: 120, radius: 28, move: 'wobble', burst: { count: 14, every: 2.6, speed: 170 },
  },
  sovereign: {
    id: 'sovereign', name: { th: 'ราชันย์กลวง', en: 'The Hollow Sovereign' }, texture: 'en_sovereign', kind: 'boss',
    hp: 26000, speed: 52, damage: 40, xp: 0, radius: 40, move: 'chase', burst: { count: 18, every: 2.0, speed: 175 },
  },
  warden: {
    id: 'warden', name: { th: 'ผู้คุมวิญญาณ', en: 'The Pale Warden' }, texture: 'en_warden', kind: 'warden',
    hp: 1e9, speed: 235, damage: 9999, xp: 0, radius: 22, move: 'chase',
  },
};

export const MINIBOSS_ORDER = ['grave_golem', 'banshee'] as const;
export const BOSS_ID = 'sovereign';
export const WARDEN_ID = 'warden';
