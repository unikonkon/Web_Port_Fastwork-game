import type { SkillBehaviour, SkillStats } from './skills';

/**
 * เพดานของสิ่งที่สกิลวาดลงสนาม — ให้ปลายรอบยังอ่านจอออก
 * จำนวน ขนาด และระยะมีเพดาน ส่วนที่เกินไม่หายไป แต่กลายเป็นดาเมจ: ไอเทมและกิ่งที่เพิ่มจำนวนนัดจึงคุ้มเสมอ
 * สนาม การ์ด ค่าประมาณดาเมจ/วิ และจอจำลอง ใช้ limitCast() ตัวเดียวกัน ตัวเลขจึงตรงกันทุกที่
 */

/** จำนวนสูงสุดต่อการใช้หนึ่งครั้ง (มีด: ต่อทิศ, เงา/ระฆัง/เสา/กับดัก: ต่อการวางหนึ่งครั้ง) */
const COUNT_CAP: Partial<Record<SkillBehaviour, number>> = {
  bolt: 4,
  fan: 4,
  lance: 2,
  boomerang: 3,
  homing: 4,
  chain: 2,
  orbit: 5,
  smite: 4,
  minion: 5,
  familiar: 3,
  totem: 2,
  mine: 3,
  vortex: 2,
  echo: 2,
  toss: 3,
  dice: 2,
};

/** ขนาด: ถึง KNEE ได้เต็ม เกินนั้นโตช้าลงเรื่อย ๆ จนไม่เกิน MAX และส่วนที่เกินเป็นดาเมจ × TO_DAMAGE */
const AREA_KNEE = 1.3;
const AREA_MAX = 1.7;
const AREA_TO_DAMAGE = 0.1;

/** ระยะเล็งอัตโนมัติไกลสุด (px) — ศัตรูต้องเข้ามาใกล้พอให้ต้องหลบก่อนจึงโดนยิง */
export const AIM_RANGE = 340;

/** ขนาดจริงในสนามจากตัวคูณขนาดรวม */
export function softArea(a: number): number {
  if (a <= AREA_KNEE) return a;
  const room = AREA_MAX - AREA_KNEE;
  return AREA_KNEE + room * (1 - Math.exp(-(a - AREA_KNEE) / room));
}

export interface Cast {
  /** ค่าสกิลที่ใช้จริง: จำนวนหลังชนเพดาน และดาเมจที่รวมส่วนเกินแล้ว (area ยังเป็นของสกิลล้วน) */
  st: SkillStats;
  /** ขนาดจริง รวมค่าพลังของผู้เล่น */
  area: number;
  /** จำนวนชนเพดานแล้ว: ที่เพิ่มต่อจากนี้เป็นดาเมจ */
  full: boolean;
}

/**
 * ค่าที่สกิลใช้จริงหนึ่งครั้ง
 * bonus = จำนวนที่ได้เพิ่มจากค่าพลัง/ไอเทม, areaMul = ค่าพลังขนาดของผู้เล่น, volley = กิ่งยิงซ้ำ (0.5 = พลังยิงรวม +50%)
 */
export function limitCast(b: SkillBehaviour, base: SkillStats, bonus = 0, areaMul = 1, volley = 0): Cast {
  const total = Math.max(1, base.count + bonus) * (1 + volley);
  const cap = COUNT_CAP[b] ?? Infinity;
  const count = Math.min(cap, Math.floor(total));
  const raw = base.area * areaMul;
  const area = softArea(raw);
  const mul = (total / count) * (1 + (raw - area) * AREA_TO_DAMAGE);
  const damage = mul === 1 ? base.damage : Math.round(base.damage * mul * 10) / 10;
  return { st: { ...base, count, damage }, area, full: total >= cap };
}
