import type { L } from '../core/types';

/**
 * สกิลคู่: ปลุกพลังครบทั้งสองสกิลแล้วทำงานร่วมกันเอง (ไม่กินช่อง ไม่ต้องเลือกการ์ดเพิ่ม)
 * ผลอยู่ใน systems/Summons.ts — ดาเมจนับให้สกิลที่เป็นเจ้าของการโจมตีนั้น
 */
export type PairId = 'firestorm' | 'knives' | 'bombers';

export interface PairDef {
  id: PairId;
  a: string;
  b: string;
  name: L;
  desc: L;
}

/** ดาเมจเทียบกับสกิลเจ้าของ และจังหวะ (วินาที) */
export const FIRESTORM = { dmg: 0.6 };
export const KNIVES = { n: 4, dmg: 0.7, reach: 340 };
export const BOMBERS = { every: 4, dmg: 0.7, r: 0.75, life: 5 };

export const PAIRS: PairDef[] = [
  {
    id: 'firestorm', a: 'hollow_bell', b: 'ember_trail', name: { th: 'พายุเพลิงวน', en: 'Fire Vortex' },
    desc: { th: 'วางระฆังทับทางเพลิง ทั้งวงดูดลุกเป็นไฟ เผาทุกตัวที่ถูกดูดเข้ามา', en: 'A bell over your ember trail sets its whole pull on fire' },
  },
  {
    id: 'knives', a: 'afterimage', b: 'daggers', name: { th: 'เงามือมีด', en: 'Knife Shades' },
    desc: { th: 'ร่างเงาขว้างมีด 4 เล่มใส่ศัตรูที่ใกล้ที่สุดทุกครั้งที่ฟัน', en: 'Every slash of a shade also throws 4 daggers at the nearest enemies' },
  },
  {
    id: 'bombers', a: 'bone_servant', b: 'plague_mine', name: { th: 'หน่วยพลีชีพ', en: 'Bomb Squad' },
    desc: { th: 'ศพรับใช้วางกับดักเล็กใส่เป้าทุก 4 วิ', en: 'Servants drop a small mine on their target every 4s' },
  },
];
