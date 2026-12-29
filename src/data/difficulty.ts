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
  { tier: 1, theme: 'graveyard', hp: 1.0, dmg: 1.0, spawn: 1.0, speed: 1.0, wardenAfterBoss: 150, wardenPatrols: [] },
  { tier: 2, theme: 'graveyard', hp: 1.35, dmg: 1.15, spawn: 1.15, speed: 1.03, wardenAfterBoss: 140, wardenPatrols: [] },
  {
    tier: 3, theme: 'crypt', hp: 1.8, dmg: 1.3, spawn: 1.3, speed: 1.06, wardenAfterBoss: 130, wardenPatrols: [],
    reward: { title: { th: 'ผู้เดินสุสาน', en: 'Gravewalker' } },
  },
  { tier: 4, theme: 'crypt', hp: 2.4, dmg: 1.5, spawn: 1.45, speed: 1.09, wardenAfterBoss: 120, wardenPatrols: [] },
  {
    tier: 5, theme: 'bone_marsh', hp: 3.2, dmg: 1.75, spawn: 1.6, speed: 1.12, wardenAfterBoss: 110, wardenPatrols: [315],
    reward: { title: { th: 'ผู้หักกระดูกอสูร', en: 'Bonebreaker' } },
  },
  { tier: 6, theme: 'bone_marsh', hp: 4.2, dmg: 2.0, spawn: 1.8, speed: 1.15, wardenAfterBoss: 100, wardenPatrols: [225, 405] },
  {
    tier: 7, theme: 'necropolis', hp: 5.5, dmg: 2.4, spawn: 2.0, speed: 1.2, wardenAfterBoss: 90, wardenPatrols: [135, 270, 405],
    reward: { title: { th: 'ผู้พิทักษ์นิรันดร์', en: 'Eternal Keeper' }, skin: true },
  },
];

/**
 * เส้นโค้งความยากตามด่าน (ด่าน 1 / 2 / 3)
 * ผู้เล่นได้สกิลและไอเทมทบกันจนแรงขึ้นหลายเท่าตั้งแต่ด่าน 2 — ศัตรูจึงต้องโตตามด่าน ไม่ใช่ตามเวลาอย่างเดียว
 * tier = เลขยกกำลังของตัวคูณระดับ: ด่าน 1 ของระดับสูงเบาลง (ยังไม่มีบิลด์) ด่าน 3 หนักขึ้น
 */
export const CURVE = {
  tier: [0.45, 1, 1],
  hp: [1, 2.1, 5],
  dmg: [1.3, 1.35, 2.2],
  bossHp: [1.2, 2.55, 2.1],
  bossDmg: [0.8, 1.15, 1.4],
  xp: [1, 0.72, 0.5],
  /**
   * ศัตรูหนึ่งตัวมีค่าเท่ากี่ตัวของสมดุลเดิม (= 1 / สัดส่วนที่ลดจำนวนลงใน data/waves.ts)
   * คูณ EXP โอกาสดรอปเหรียญ/ขวดเลือด โอกาสเกิดอีลิต และการฟื้น HP ต่อการกำจัด — ศัตรูน้อยลงแต่ของที่ได้ต่อนาทีเท่าเดิม
   * (อีลิตเกิดเท่าจำนวนเดิมแล้ว EXP ของมันจึงไม่คูณซ้ำ)
   */
  worth: [1.25, 1.54, 1.82],
  /** โอกาสที่ศัตรูผุดจากดินใกล้ผู้เล่นแทนการเดินมาจากขอบจอ */
  rise: [0, 0.08, 0.28],
  /** โอกาสที่ศัตรูเกิดด้านหน้าของทิศที่ผู้เล่นเดิน (ไม่ใช่รอบตัวเท่ากันทุกทิศ) */
  ahead: [0, 0.3, 0.45],
} as const;

/** ตัวคูณของระดับ (hp / dmg / spawn / speed) หลังปรับตามด่าน */
export function tierMul(v: number, stage: number): number {
  return Math.pow(v, CURVE.tier[Math.min(stage, CURVE.tier.length - 1)]);
}

/** จำนวนศัตรูของเหตุการณ์/ภารกิจที่เขียนไว้ตามสมดุลเดิม → จำนวนจริงหลังลดความหนาแน่น */
export function crowd(n: number, stage: number): number {
  return Math.max(1, Math.round(n / CURVE.worth[Math.min(stage, CURVE.worth.length - 1)]));
}

/** ผู้คุมวิญญาณที่ออกตรวจตรา จะหายไปหลังกี่วินาที */
export const WARDEN_PATROL_LIFETIME = 22;

export function getTier(n: number): TierDef {
  return TIERS[Math.max(0, Math.min(TIERS.length - 1, n - 1))];
}
