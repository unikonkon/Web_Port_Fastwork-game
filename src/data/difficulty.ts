import type { L } from '../core/types';
import type { ThemeId } from './themes';

export interface TierDef {
  tier: number;
  theme: ThemeId;
  hp: number;
  dmg: number;
  spawn: number;
  speed: number;
  /** ผู้คุมวิญญาณออกหลังบอสปรากฏกี่วินาที */
  wardenAfterBoss: number;
  /** ผู้คุมวิญญาณออกตรวจตรากลางรอบ (วินาทีของนาฬิการอบ จูนไว้กับด่านละ 3 นาที) — เฉพาะระดับสูง */
  wardenPatrols: number[];
  reward?: { title?: L; skin?: boolean };
}

export const TIERS: TierDef[] = [
  { tier: 1, theme: 'graveyard', hp: 1.0, dmg: 1.0, spawn: 1.0, speed: 1.0, wardenAfterBoss: 90, wardenPatrols: [] },
  { tier: 2, theme: 'graveyard', hp: 1.35, dmg: 1.15, spawn: 1.15, speed: 1.03, wardenAfterBoss: 75, wardenPatrols: [] },
  {
    tier: 3, theme: 'crypt', hp: 1.8, dmg: 1.3, spawn: 1.3, speed: 1.06, wardenAfterBoss: 60, wardenPatrols: [],
    reward: { title: { th: 'ผู้เดินสุสาน', en: 'Gravewalker' } },
  },
  { tier: 4, theme: 'crypt', hp: 2.4, dmg: 1.5, spawn: 1.45, speed: 1.09, wardenAfterBoss: 50, wardenPatrols: [] },
  {
    tier: 5, theme: 'bone_marsh', hp: 3.2, dmg: 1.75, spawn: 1.6, speed: 1.12, wardenAfterBoss: 40, wardenPatrols: [315],
    reward: { title: { th: 'ผู้หักกระดูกอสูร', en: 'Bonebreaker' } },
  },
  { tier: 6, theme: 'bone_marsh', hp: 4.2, dmg: 2.0, spawn: 1.8, speed: 1.15, wardenAfterBoss: 30, wardenPatrols: [225, 405] },
  {
    tier: 7, theme: 'necropolis', hp: 5.5, dmg: 2.4, spawn: 2.0, speed: 1.2, wardenAfterBoss: 20, wardenPatrols: [135, 270, 405],
    reward: { title: { th: 'ผู้พิทักษ์นิรันดร์', en: 'Eternal Keeper' }, skin: true },
  },
];

/** ผู้คุมวิญญาณที่ออกตรวจตรา จะหายไปหลังกี่วินาที */
export const WARDEN_PATROL_LIFETIME = 22;

export function getTier(n: number): TierDef {
  return TIERS[Math.max(0, Math.min(TIERS.length - 1, n - 1))];
}
