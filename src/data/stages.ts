import type { Rng } from '../core/rng';
import type { L } from '../core/types';
import { STAGE_BOSSES, TRAIT_IDS, type BossTrait } from './enemies';
import { THEME_IDS, type ThemeId } from './themes';

/**
 * รอบหนึ่งมี 3 ด่าน — ล้มบอสปิดด่านแล้วเลือกเส้นทางไปด่านถัดไป 1 จาก 3
 * แต่ละเส้นทางบอกล่วงหน้า: ฉาก (กลไกสนาม + บอสใหญ่ของฉากนั้น) ตัวปรับด่าน และรางวัล
 * ตัวปรับที่อันตรายกว่าให้รางวัลดีกว่า
 */
export type TwistId = 'calm' | 'swift' | 'horde' | 'tough' | 'fog' | 'elites' | 'pulse' | 'undying' | 'closing';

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
  /** กติกาพิเศษ: ดูค่าที่ PULSE / UNDYING / CLOSING */
  rule?: 'pulse' | 'undying' | 'closing';
}

export const TWISTS: Record<TwistId, TwistDef> = {
  calm: { id: 'calm', name: { th: 'คืนสงบ', en: 'Quiet Night' }, desc: { th: 'ไม่มีตัวปรับ', en: 'No modifier' }, danger: 0 },
  swift: { id: 'swift', name: { th: 'ศพไว', en: 'Quick Dead' }, desc: { th: 'ศัตรูเร็วขึ้น 15%', en: 'Enemies move 15% faster' }, danger: 1, speed: 1.15 },
  horde: { id: 'horde', name: { th: 'ฝูงใหญ่', en: 'Great Horde' }, desc: { th: 'ศัตรูเกิดเพิ่ม 30%', en: '30% more enemies' }, danger: 1, spawn: 1.3 },
  tough: { id: 'tough', name: { th: 'ศพแกร่ง', en: 'Hardened Dead' }, desc: { th: 'HP ศัตรู +30%', en: 'Enemy HP +30%' }, danger: 1, hp: 1.3 },
  fog: { id: 'fog', name: { th: 'หมอกหนา', en: 'Thick Fog' }, desc: { th: 'มองเห็นได้แคบลงมาก', en: 'You can see far less' }, danger: 2, dark: 0.6 },
  elites: { id: 'elites', name: { th: 'ขบวนอีลิต', en: 'Elite Host' }, desc: { th: 'อีลิตมากขึ้น 3 เท่า', en: 'Three times the elites' }, danger: 2, elite: 3 },
  // ── ตัวปรับที่เปลี่ยนกติกา ไม่ใช่แค่ตัวเลข
  pulse: { id: 'pulse', name: { th: 'คลื่นเป็นจังหวะ', en: 'Tidal Dead' }, desc: { th: 'ศัตรูทะลัก 12 วิ แล้วเงียบ 6 วิ สลับกัน', en: 'Enemies surge for 12s, then fall silent for 6s' }, danger: 1, rule: 'pulse' },
  undying: { id: 'undying', name: { th: 'ศพไม่ยอมตาย', en: 'Restless Dead' }, desc: { th: 'ศัตรูลุกขึ้นอีกครั้ง ถ้าไม่ติดสถานะธาตุตอนตาย', en: 'Enemies rise once more unless an element was on them when they fell' }, danger: 1, rule: 'undying' },
  closing: { id: 'closing', name: { th: 'วงแคบ', en: 'Closing Mist' }, desc: { th: 'หมอกพิษบีบเข้าหาจุดกลางที่ย้ายไปเรื่อย ๆ', en: 'Poison mist closes on a centre that keeps moving' }, danger: 2, rule: 'closing' },
};

/** คลื่นเป็นจังหวะ: ค่าเฉลี่ยทั้งรอบจังหวะ = 1.65 × 12 / 18 = ×1.1 */
export const PULSE = { on: 12, off: 6, mul: 1.65 };
/** ศพไม่ยอมตาย: เวลานอน (วิ) และเลือดตอนลุก */
export const UNDYING = { down: 1.1, hp: 0.4 };
/** วงแคบ: รัศมีเริ่ม → สุด, เวลาบีบ, เวลาย้ายจุด (วิ), ความเร็วที่เลื่อนตามเป้าหมายระหว่างบีบ (เร็วกว่าเกวียนศพ), ดาเมจต่อครึ่งวิ */
export const CLOSING = { r0: 620, r1: 300, shrink: 22, move: 6, drift: 36, dmg: 4 };

/** เป้าหมายด่าน: ด่าน 1 = เอาตัวรอด, ด่าน 2–3 ผู้เล่นเลือกพร้อมเส้นทาง */
export type GoalId = 'survive' | 'seal' | 'escort' | 'hunt';

export interface GoalDef {
  id: GoalId;
  name: L;
  desc: L;
  icon: string;
}

export const GOALS: Record<GoalId, GoalDef> = {
  survive: { id: 'survive', name: { th: 'เอาตัวรอด', en: 'Survive' }, desc: { th: 'รอดจนบอสมา', en: 'Hold out until the boss' }, icon: 'skull' },
  seal: { id: 'seal', name: { th: 'ปิดผนึก', en: 'Seal' }, desc: { th: 'ยืนปิดหลุมวิญญาณ 3 จุด', en: 'Stand on 3 soul rifts to close them' }, icon: 'magic' },
  escort: { id: 'escort', name: { th: 'คุ้มกัน', en: 'Escort' }, desc: { th: 'เดินคู่เกวียนศพไปให้ถึงที่หมาย อย่าให้พัง', en: 'Walk the corpse cart to its rest; keep it whole' }, icon: 'bone_ward' },
  hunt: { id: 'hunt', name: { th: 'ล่า', en: 'Hunt' }, desc: { th: 'กำจัดขุนพล 3 ตัวที่ทยอยออกมา', en: 'Slay 3 warlords as they arrive' }, icon: 'phys' },
};

/** ทำเป้าหมายสำเร็จก่อนบอสมา: บอสของด่านนั้นเลือดเหลือสัดส่วนนี้ (และได้เลือกรางวัลแบบค่าหัว 1 อย่าง) */
export const GOAL_BOSS_HP = 0.85;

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
  goal: GoalId;
  reward: RouteRewardId;
  /** บอสปิดด่านของเส้นทาง (ไม่ระบุ = บอสใหญ่ของฉาก) */
  boss?: string;
  trait?: BossTrait;
}

const pick = <T,>(list: readonly T[], rng: Rng): T => list[Math.floor(rng() * list.length)];

/** สลับลำดับ (Fisher–Yates) */
function shuffle<T>(list: T[], rng: Rng): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/**
 * เส้นทาง 3 ทาง: ฉากอื่นทั้ง 3 ฉาก อันตราย 0 / 1 / 2 เป้าหมาย 3 แบบ และบอสปิดด่าน 3 ตัว อย่างละทาง (สลับลำดับแบบสุ่ม)
 * stage = ด่านที่กำลังจะเข้า (เริ่มจาก 0), allTraits = ทุกเส้นทางบอสมีคุณสมบัติพิเศษ (ระดับสูง)
 */
export function rollRoutes(current: ThemeId, rng: Rng, stage: number, allTraits: boolean): RouteOption[] {
  const pool = STAGE_BOSSES[stage];
  const bosses = pool ? shuffle([...pool], rng) : [];
  const themes = THEME_IDS.filter((id) => id !== current);
  const dangers = shuffle<0 | 1 | 2>([0, 1, 2], rng);
  const goals = shuffle<GoalId>(['seal', 'escort', 'hunt'], rng);
  const twists = Object.values(TWISTS);
  return themes.map((theme, i) => {
    const d = dangers[i];
    return { theme, twist: pick(twists.filter((t) => t.danger === d), rng).id, goal: goals[i], reward: pick(BY_DANGER[d], rng), boss: bosses[i], trait: d > 0 || allTraits ? pick(TRAIT_IDS, rng) : undefined };
  });
}
