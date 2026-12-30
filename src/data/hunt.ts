import type { Rng } from '../core/rng';
import { BOSS_IDS, STAGE_BOSSES } from './enemies';

/**
 * โหมดล่าบอส: สู้บอสครบทั้ง 10 ตัวติดกัน แข่งกับเวลา — ไม่มีฝูงศัตรู ไม่มีเหตุการณ์ ไม่มีผู้คุมวิญญาณ
 * บิลด์มาจากการ์ดและของที่แจกระหว่างพัก (เทียบกับรอบปกติ: เลเวลราว 11 / 23 / 34 ตอนเจอบอสด่าน 1 / 2 / 3)
 * เวลาที่จับ = เฉพาะตอนสู้ เลือกการ์ดหรือเดินร้านนานแค่ไหนก็ไม่เสียเวลา
 */
export const HUNT = {
  /** ของตั้งต้นก่อนบอสตัวแรก */
  start: { cards: 8, chests: 2, rest: 7 },
  /** การ์ดที่ได้หลังล้มบอสตัวที่ n (ตัวสุดท้ายจบรอบ จึงมี 9 ค่า) */
  cards: [4, 4, 4, 4, 4, 4, 3, 3, 3],
  coins: 45,
  /** ฟื้น HP หลังล้มบอส (สัดส่วนของ HP สูงสุด) */
  heal: 0.4,
  /** ล้มบอสตัวที่เท่าไรแล้วได้: ช่องสกิล / พ่อค้า / แก่นวิญญาณ / ตราประทับ / โซ่สกิล */
  vessel: [3, 6],
  shop: [3, 6, 9],
  core: [2, 4, 6, 8],
  stamp: [1, 3, 5, 7],
  chain: [3, 6],
  /** เวลาพักก่อนบอสตัวถัดไป (วิ): ปกติ / มีพ่อค้า / หลังออกจากร้าน */
  rest: 8,
  shopRest: 24,
  shopLeave: 4,
  /** ตัวคูณ HP ของบอสแต่ละตัว (ซ้อนกับตัวคูณด่าน: บอส 1–3 = ด่าน 1, 4–6 = ด่าน 2, 7–10 = ด่าน 3) */
  hp: [0.75, 1, 1.3, 0.45, 0.57, 0.72, 0.7, 0.8, 0.92, 1.05],
  /** ตั้งแต่บอสตัวที่เท่านี้ (นับจาก 0) มีคุณสมบัติพิเศษทุกตัว */
  traitFrom: 6,
} as const;

/** ด่านที่ใช้คิดความแรงของบอสตัวที่ i */
export const huntStage = (i: number): number => (i < 3 ? 0 : i < 6 ? 1 : 2);

const shuffled = (list: readonly string[], rng: Rng): string[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/** ลำดับบอส: มินิบอสด่าน 1 → มินิบอสด่าน 2 → บอสใหญ่ (สลับลำดับในกลุ่ม) */
export function huntOrder(rng: Rng): string[] {
  return [...STAGE_BOSSES.flatMap((g) => shuffled(g, rng)), ...shuffled(BOSS_IDS, rng)];
}

/** จำนวนบอสทั้งหมดของโหมด */
export const HUNT_TOTAL = STAGE_BOSSES.flat().length + BOSS_IDS.length;
