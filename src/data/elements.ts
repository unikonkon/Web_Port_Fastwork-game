import type { Element, L } from '../core/types';

/**
 * ธาตุและสถานะ
 *  ไฟ   → เผาไหม้: ดาเมจต่อเนื่อง
 *  เยือก → หนาวสั่น: เดินช้าลง
 *  สายฟ้า → ช็อต: รับดาเมจทุกชนิดเพิ่ม
 *  พิษ  → พิษสะสม: ดาเมจต่อเนื่องแบบซ้อนชั้น
 *
 * ปฏิกิริยา (ตีธาตุหนึ่งใส่ศัตรูที่ติดสถานะอีกธาตุ):
 *  ไฟ + เยือก  = แตกร้าว  (ดาเมจครั้งนั้น ×2)
 *  ไฟ + พิษ    = ระเบิดพิษ (ระเบิดวงกว้างตามจำนวนชั้นพิษ)
 *  สายฟ้า + เยือก = ตรึงแข็ง (ศัตรูหยุดนิ่ง)
 *  สายฟ้า + พิษ  = ลามพิษ  (พิษกระจายไปตัวรอบข้าง)
 *
 * สั่นพ้อง: มีแหล่งธาตุเดียวกัน 2 อย่างขึ้นไป สถานะของธาตุนั้นแรงขึ้น
 */
export interface ElementDef {
  id: Element;
  name: L;
  status: L;
  effect: L;
  resonance: L;
  color: number;
}

export const BURN_DUR = 3;
/** ดาเมจเผาไหม้ต่อวินาที = สัดส่วนของดาเมจครั้งที่ติด */
export const BURN_RATE = 0.3;
export const CHILL_DUR = 2.5;
export const CHILL_SLOW = 0.3;
export const SHOCK_DUR = 3;
export const SHOCK_AMP = 0.15;
export const POISON_DUR = 4;
export const POISON_MAX = 5;
/** ดาเมจพิษต่อวินาทีต่อชั้น = สัดส่วนของดาเมจครั้งที่ติด */
export const POISON_RATE = 0.1;
export const FREEZE_DUR = 1.5;
export const BLAST_RADIUS = 85;
export const SPREAD_RADIUS = 95;
/** หน่วงระหว่างปฏิกิริยาของศัตรูตัวเดียวกัน (วินาที) */
export const REACT_CD = 0.6;

/** จุดอ่อน/ต้านทานธาตุของศัตรู (data/enemies.ts → weak / resist): ตัวคูณดาเมจของการโจมตีธาตุนั้น */
export const WEAK_MULT = 1.5;
export const RESIST_MULT = 0.5;

/** โบนัสสั่นพ้อง */
export const RESO = { burnRate: 1.5, chillSlow: 0.45, shockAmp: 0.25, poisonMax: 8 };
export const RESO_NEED = 2;

export const ELEMENTS: Record<Element, ElementDef> = {
  fire: {
    id: 'fire',
    name: { th: 'ไฟ', en: 'Fire' },
    status: { th: 'เผาไหม้', en: 'Burn' },
    effect: { th: 'ติดเผาไหม้: ดาเมจต่อเนื่อง 3 วิ', en: 'Burns: damage over 3s' },
    resonance: { th: 'เผาไหม้แรงขึ้น 50%', en: 'Burn deals 50% more' },
    color: 0xff8a3c,
  },
  frost: {
    id: 'frost',
    name: { th: 'เยือก', en: 'Frost' },
    status: { th: 'หนาวสั่น', en: 'Chill' },
    effect: { th: 'ติดหนาวสั่น: ศัตรูช้าลง 30%', en: 'Chills: enemies 30% slower' },
    resonance: { th: 'ศัตรูช้าลง 45%', en: 'Chill slows by 45%' },
    color: 0x75e3ff,
  },
  shock: {
    id: 'shock',
    name: { th: 'สายฟ้า', en: 'Shock' },
    status: { th: 'ช็อต', en: 'Shock' },
    effect: { th: 'ติดช็อต: ศัตรูรับดาเมจเพิ่ม 15%', en: 'Shocks: enemies take 15% more damage' },
    resonance: { th: 'ศัตรูรับดาเมจเพิ่ม 25%', en: 'Shocked enemies take 25% more' },
    color: 0xfee761,
  },
  poison: {
    id: 'poison',
    name: { th: 'พิษ', en: 'Poison' },
    status: { th: 'พิษสะสม', en: 'Poison' },
    effect: { th: 'ติดพิษสะสมสูงสุด 5 ชั้น', en: 'Poisons: stacks up to 5 times' },
    resonance: { th: 'พิษสะสมได้ 8 ชั้น', en: 'Poison stacks up to 8' },
    color: 0x8be36b,
  },
};

export const ELEMENT_IDS = Object.keys(ELEMENTS) as Element[];

export type ReactionId = 'shatter' | 'blast' | 'freeze' | 'spread';

export const REACTIONS: Record<ReactionId, { name: L; desc: L; pair: [Element, Element]; color: number }> = {
  shatter: {
    name: { th: 'แตกร้าว', en: 'Shatter' },
    desc: { th: 'ดาเมจครั้งนั้น ×2', en: 'That hit deals double damage' },
    pair: ['fire', 'frost'],
    color: 0xffffff,
  },
  blast: {
    name: { th: 'ระเบิดพิษ', en: 'Blight Blast' },
    desc: { th: 'ระเบิดวงกว้าง แรงตามชั้นพิษ', en: 'Area blast scaled by poison stacks' },
    pair: ['fire', 'poison'],
    color: 0xc8ff6b,
  },
  freeze: {
    name: { th: 'ตรึงแข็ง', en: 'Freeze' },
    desc: { th: 'ศัตรูหยุดนิ่ง 1.5 วิ', en: 'Enemy is frozen for 1.5s' },
    pair: ['shock', 'frost'],
    color: 0xbfefff,
  },
  spread: {
    name: { th: 'ลามพิษ', en: 'Contagion' },
    desc: { th: 'พิษกระจายไปศัตรูรอบข้าง', en: 'Poison spreads to nearby enemies' },
    pair: ['shock', 'poison'],
    color: 0x8be36b,
  },
};

/** หาปฏิกิริยาระหว่างธาตุที่ตี กับสถานะที่ศัตรูติดอยู่ */
export function reactionOf(hit: Element, has: Element): ReactionId | null {
  for (const id of Object.keys(REACTIONS) as ReactionId[]) {
    const [a, b] = REACTIONS[id].pair;
    if ((a === hit && b === has) || (b === hit && a === has)) return id;
  }
  return null;
}
