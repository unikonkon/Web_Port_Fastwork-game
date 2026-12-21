import type { Rng } from '../core/rng';
import type { L } from '../core/types';
import { THEME_IDS, type ThemeId } from './themes';

/**
 * รอบหนึ่งมี 3 ด่าน — ล้มบอสปิดด่านแล้วเลือกเส้นทางไปด่านถัดไป 1 จาก 3
 * แต่ละเส้นทางบอกล่วงหน้า: ฉาก (กลไกสนาม + บอสใหญ่ของฉากนั้น) ตัวปรับด่าน และรางวัล
 * ตัวปรับที่อันตรายกว่าให้รางวัลดีกว่า
 */
export type TwistId = 'calm' | 'swift' | 'horde' | 'tough' | 'fog' | 'elites';

export interface TwistDef {
  id: TwistId;
  name: L;
  desc: L;
  /** ระดับอันตราย 0–2 — ใช้จับคู่กับรางวัล */
  danger: 0 | 1 | 2;
  spawn?: number;
  speed?: number;
  hp?: number;
  elite?: number;
  /** ความมืดเพิ่ม 0..1 */
  dark?: number;
}

export const TWISTS: Record<TwistId, TwistDef> = {
  calm: { id: 'calm', name: { th: 'คืนสงบ', en: 'Quiet Night' }, desc: { th: 'ไม่มีตัวปรับ', en: 'No modifier' }, danger: 0 },
  swift: { id: 'swift', name: { th: 'ศพไว', en: 'Quick Dead' }, desc: { th: 'ศัตรูเร็วขึ้น 15%', en: 'Enemies move 15% faster' }, danger: 1, speed: 1.15 },
  horde: { id: 'horde', name: { th: 'ฝูงใหญ่', en: 'Great Horde' }, desc: { th: 'ศัตรูเกิดเพิ่ม 30%', en: '30% more enemies' }, danger: 1, spawn: 1.3 },
  tough: { id: 'tough', name: { th: 'ศพแกร่ง', en: 'Hardened Dead' }, desc: { th: 'HP ศัตรู +30%', en: 'Enemy HP +30%' }, danger: 1, hp: 1.3 },
  fog: { id: 'fog', name: { th: 'หมอกหนา', en: 'Thick Fog' }, desc: { th: 'มองเห็นได้แคบลงมาก', en: 'You can see far less' }, danger: 2, dark: 0.6 },
  elites: { id: 'elites', name: { th: 'ขบวนอีลิต', en: 'Elite Host' }, desc: { th: 'อีลิตมากขึ้น 3 เท่า', en: 'Three times the elites' }, danger: 2, elite: 3 },
};

export type RouteRewardId = 'coins' | 'heal' | 'chest' | 'rerolls' | 'merchant' | 'card' | 'core';

export interface RouteRewardDef {
  id: RouteRewardId;
  name: L;
  icon: string;
}

export const ROUTE_REWARDS: Record<RouteRewardId, RouteRewardDef> = {
  coins: { id: 'coins', name: { th: 'เหรียญ 60', en: '60 coins' }, icon: 'coin' },
  heal: { id: 'heal', name: { th: 'ฟื้น HP เต็ม', en: 'Full heal' }, icon: 'heal' },
  chest: { id: 'chest', name: { th: 'หีบสมบัติ 1 ใบ', en: 'A treasure chest' }, icon: 'chest' },
  rerolls: { id: 'rerolls', name: { th: 'สุ่มใหม่ +2 ตัดทิ้ง +1', en: '+2 rerolls, +1 banish' }, icon: 'dice' },
  merchant: { id: 'merchant', name: { th: 'พ่อค้าเร่รออยู่ต้นด่าน', en: 'A merchant waits at the start' }, icon: 'merchant' },
  card: { id: 'card', name: { th: 'การ์ดเลเวลอัป 1 ใบ', en: 'A free level-up card' }, icon: 'evo' },
  core: { id: 'core', name: { th: 'แก่นวิญญาณ 1 ดวง', en: 'A Soul Core' }, icon: 'core' },
};

export const ROUTE_COINS = 60;

const BY_DANGER: Record<0 | 1 | 2, RouteRewardId[]> = {
  0: ['coins', 'heal'],
  1: ['chest', 'rerolls', 'merchant', 'card'],
  2: ['core', 'chest'],
};

export interface RouteOption {
  theme: ThemeId;
  twist: TwistId;
  reward: RouteRewardId;
}

const pick = <T,>(list: readonly T[], rng: Rng): T => list[Math.floor(rng() * list.length)];

/** เส้นทาง 3 ทาง: ฉากอื่นทั้ง 3 ฉาก อันตราย 0 / 1 / 2 อย่างละทาง (สลับลำดับแบบสุ่ม) */
export function rollRoutes(current: ThemeId, rng: Rng): RouteOption[] {
  const themes = THEME_IDS.filter((id) => id !== current);
  const dangers: (0 | 1 | 2)[] = [0, 1, 2];
  for (let i = dangers.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [dangers[i], dangers[j]] = [dangers[j], dangers[i]];
  }
  const twists = Object.values(TWISTS);
  return themes.map((theme, i) => {
    const d = dangers[i];
    return { theme, twist: pick(twists.filter((t) => t.danger === d), rng).id, reward: pick(BY_DANGER[d], rng) };
  });
}
