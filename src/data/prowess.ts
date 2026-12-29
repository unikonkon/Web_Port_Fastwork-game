import type { EnemyDef } from './enemies';

/**
 * ค่าของระบบที่ให้ผลตามฝีมือการกด: ขัดจังหวะ เกจเสียหลักของบอส ถังที่เตะได้ และเกรดหลังล้มบอส
 * ทุกอย่างเป็นรางวัลล้วน ไม่มีโทษ และไม่ให้ค่าพลังข้ามรอบ
 */

/** ท่าร่ายที่ขัดจังหวะได้: heal = หมอผีสมานศพ, summon = แม่มดปลุกศพ, call = อีลิตเรียกพวก, boss = บอสเรียกลูกน้อง */
export type CastKind = 'heal' | 'summon' | 'call' | 'boss';
export const CAST = {
  time: { heal: 0.8, summon: 0.8, call: 0.8, boss: 1 } satisfies Record<CastKind, number>,
  color: { heal: 0x8be36b, summon: 0xd176d0, call: 0xd176d0, boss: 0xd176d0 } satisfies Record<CastKind, number>,
  /** ถูกขัดแล้ว: มึนกี่วิ (บอสสั้นกว่า) และรับดาเมจเพิ่มเท่าไร นานกี่วิ */
  stun: 1,
  bossStun: 0.6,
  vuln: 0.4,
  open: 2.5,
};

/**
 * เกจเสียหลักของบอส: ขึ้นจากการเล่นดีเท่านั้น ดาเมจไม่นับ
 * crash = ล่อให้พุ่งชนขอบลาน, blast = โดนถังระเบิด — เต็มแล้วบอสล้มมึน และครั้งต่อไปต้องใช้แต้มมากขึ้น (step)
 */
export type PoiseGain = 'dodge' | 'interrupt' | 'crash' | 'blast';
export const POISE = {
  gain: { dodge: 25, interrupt: 25, crash: 35, blast: 25 } satisfies Record<PoiseGain, number>,
  need: 100,
  step: 25,
  down: 2.6,
  vuln: 0.4,
};

/** พุ่งชนถัง: ถังไถลไปทางที่พุ่งแล้วระเบิดเมื่อชนศัตรู สิ่งกีดขวาง หรือหมดระยะ (ระเบิดนี้ไม่ทำร้ายผู้เล่น) */
export const KICK = { speed: 620, time: 0.5, fuse: 0.06 };
/** ถังเถ้าวิญญาณ: ศัตรูธรรมดาหยุดนิ่งกี่วิ / ถังหมักพิษ: ติดพิษกี่ชั้น */
export const BLAST = { ashStun: 1.2, toxinStacks: 4 };

export type Grade = 'S' | 'A' | 'B' | 'C';
/** ผลงานของการสู้บอสหนึ่งตัว */
export interface BossReport {
  id: string;
  /** วินาทีที่ใช้ / จำนวนครั้งที่เสีย HP / หลบเฉียด / ทำให้เสียหลัก */
  time: number;
  hits: number;
  dodges: number;
  breaks: number;
  grade: Grade;
}

/** เวลาที่ถือว่าเร็ว: ตามรากของ HP บอส (ระดับสูงใช้เวลานานขึ้น) ไม่เกินเวลาที่ผู้คุมวิญญาณจะมา */
export const parTime = (def: EnemyDef, maxHp: number): number => Math.min(85, 50 * Math.sqrt(maxHp / def.hp));

/** เกรด: โดนตีน้อยเป็นหลัก (0–3 แต้ม) บวกอีกอย่างละแต้มจากการสวน (หลบเฉียด 2 ครั้งหรือทำให้เสียหลัก) และความเร็ว */
export function gradeOf(r: Omit<BossReport, 'grade'>, par: number): Grade {
  const clean = r.hits === 0 ? 3 : r.hits <= 2 ? 2 : r.hits <= 5 ? 1 : 0;
  const score = clean + (r.dodges >= 2 || r.breaks > 0 ? 1 : 0) + (r.time <= par ? 1 : 0);
  return score >= 4 ? 'S' : score === 3 ? 'A' : score === 2 ? 'B' : 'C';
}
