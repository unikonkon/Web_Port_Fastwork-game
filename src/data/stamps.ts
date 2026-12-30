import type { L } from '../core/types';
import type { Extra } from './mutations';
import type { SkillBehaviour, SkillDef } from './skills';

/**
 * ตราประทับ: ของติดสกิลที่ได้จากอีลิต ค่าหัว และห้องลับ สกิลละไม่เกิน STAMP_SLOTS ดวง ย้ายระหว่างสกิลได้ฟรีจากหน้าหยุดเกม
 * ใช้ mul/add/flags ชุดเดียวกับกิ่งกลายพันธุ์ (คิดต่อท้ายกิ่ง) ตัวเลขบนการ์ดจึงตรงกับในสนามเหมือนกัน
 * ต่างจากกิ่ง: ตราเปลี่ยน "วิธีใช้" ของสกิล ไม่ใช่แค่ความแรง และทุกดวงมีข้อแลกหรือเงื่อนไข
 */
export type StampId = 'flame' | 'rime' | 'dash' | 'burst' | 'hand' | 'echo' | 'near' | 'soul';

export interface StampDef extends Extra {
  id: StampId;
  name: L;
  desc: L;
  /** ติดได้เฉพาะสกิลที่ออกตามคูลดาวน์ (สกิลที่ทำงานตลอดเวลาไม่มีจังหวะให้สั่ง) */
  timed?: boolean;
  /** อยู่บนสกิลเดียวกันไม่ได้ */
  clash?: StampId;
}

export const STAMP_SLOTS = 2;

/** สกิลที่ทำงานตลอดเวลา ไม่ได้ออกตามคูลดาวน์ */
export const CONTINUOUS: ReadonlySet<SkillBehaviour> = new Set<SkillBehaviour>(['orbit', 'aura', 'trail', 'minion', 'familiar']);
export const isTimed = (d: SkillDef): boolean => !CONTINUOUS.has(d.behaviour);

/**
 * ตราลงมือบนสกิลที่ทำงานตลอดเวลา: สกิลยังทำงานเองด้วยแรง auto ส่วนที่หายไปย้ายไปอยู่ที่ "คำสั่ง" ซึ่งกดได้ทุก cd วินาที
 * ศพรับใช้ = ทุกตัววิ่งไปรุมจุดที่เล็ง, ไอพิษ = หมอกปะทุเป็นวง — ดาเมจรวมเมื่อแตะทุกครั้งจึงใกล้เคียงแบบออกเอง
 */
export interface OrderDef {
  cd: number;
  auto: number;
  /** รัศมีของคำสั่ง และสัดส่วนดาเมจต่อตัวรอบข้าง (ไอพิษ = ทุกตัวในวง) */
  r: number;
  splash: number;
  desc: L;
}
export const ORDERS: Partial<Record<SkillBehaviour, OrderDef>> = {
  minion: {
    cd: 1.8, auto: 0.5, r: 44, splash: 0.35,
    desc: { th: 'ศพรับใช้ฟันเองเบาลงครึ่งหนึ่ง แต่กดสั่งให้ทุกตัววิ่งไปรุมจุดที่เล็งได้', en: 'Servants hit half as hard on their own, but you can order them all to rush the spot you aim at' },
  },
  aura: {
    cd: 2.2, auto: 0.5, r: 115, splash: 0.75,
    desc: { th: 'ไอพิษเบาลงครึ่งหนึ่ง แต่กดให้หมอกปะทุเป็นวงกว้างรอบตัวได้', en: 'The aura is half as strong, but you can make it burst in a wide ring around you' },
  },
};

/** คูลดาวน์ของการกดร่ายเอง (ก่อนคูณค่าพลัง) */
export const handCd = (d: SkillDef, cooldown: number): number => ORDERS[d.behaviour]?.cd ?? cooldown;
/** ตราลงมือติดสกิลนี้ได้ไหม */
export const canHand = (d: SkillDef): boolean => isTimed(d) || !!ORDERS[d.behaviour];

/** ตราระเบิด: รัศมี สัดส่วนดาเมจ และโควตาระเบิดต่อวินาทีต่อสกิล (สกิลที่โดนถี่ ๆ จึงไม่ระเบิดทุกครั้ง) */
export const BLAST_STAMP = { r: 55, dmg: 0.4, bank: 4, perSec: 8 };
/** ตราประชิด: ใกล้กว่านี้แรงขึ้น ไกลกว่านี้เบาลง */
export const NEAR_STAMP = { r: 120, far: 0.15 };
/** ตราเก็บวิญญาณ: ลดคูลดาวน์ท่าไม้ตายต่อการกำจัด และสูงสุดต่อวินาที */
export const SOUL_STAMP = { perKill: 0.1, perSec: 0.3 };
/** ตราพุ่ง: พุ่งแล้วออกทันทีเมื่อคูลดาวน์เหลือไม่เกิน ready (สกิลคูลดาวน์ยาวจึงไม่ออกทุกการพุ่ง) ครั้งนั้นแรง ×mul */
export const DASH_STAMP = { ready: 0.35, mul: 1.5 };
/** ตราสะท้อน: ร่ายซ้ำทุกกี่ครั้ง และหน่วงเท่าไร */
export const ECHO_STAMP = { every: 4, delay: 0.2 };

/**
 * ตราลงมือ: ตัวคูณดาเมจตามจังหวะที่ปล่อย
 * tap = แตะแล้วปล่อย, near = ชาร์จเกือบถึงจังหวะทอง, gold = ปล่อยตรงจังหวะ, over = ค้างเลยจังหวะ (ค้างรอไว้ได้ ไม่เสียการร่าย)
 */
export const HAND = {
  tap: 1.3, near: 1.8, gold: 2.5, over: 1.7,
  /** เวลาชาร์จจนถึงจังหวะทอง = คูลดาวน์ × rate (ไม่เกินช่วง min–max วินาที) */
  rate: 0.45, min: 0.35, max: 0.9,
  /** ความกว้างของจังหวะทอง (วินาที) */
  window: 0.26,
  /** ความเร็วเดินระหว่างชาร์จ */
  walk: 0.6,
  /** กดก่อนสกิลพร้อมได้กี่วินาที */
  buffer: 0.25,
};

/** เวลาชาร์จของสกิลที่คูลดาวน์เท่านี้ */
export const handCharge = (cd: number): number => Math.min(HAND.max, Math.max(HAND.min, cd * HAND.rate));

/** ตัวคูณดาเมจถ้าปล่อยตอนชาร์จมา t วินาที (need = เวลาถึงจังหวะทอง) */
export function handMul(t: number, need: number): number {
  if (t < need) return HAND.tap + (HAND.near - HAND.tap) * (t / need);
  return t <= need + HAND.window ? HAND.gold : HAND.over;
}

const pct = (v: number): number => Math.round(v * 100);

export const STAMPS: StampDef[] = [
  {
    id: 'hand', timed: true, clash: 'dash', flags: { hand: true },
    name: { th: 'ตราลงมือ', en: 'Stamp of the Hand' },
    desc: {
      th: `ไม่ออกเอง ต้องกดร่าย: แตะ = แรง ×${HAND.tap}, กดค้างแล้วปล่อยตรงจังหวะทอง = ×${HAND.gold} (เดินช้าลงระหว่างชาร์จ)`,
      en: `No longer fires by itself — you cast it: tap for ×${HAND.tap}, or hold and release on the gold flash for ×${HAND.gold} (you walk slower while charging)`,
    },
  },
  {
    id: 'dash', timed: true, clash: 'hand', mul: { cooldown: 1.15 }, flags: { dashReady: DASH_STAMP.ready },
    name: { th: 'ตราพุ่ง', en: 'Stamp of the Dash' },
    desc: { th: `พุ่งหลบแล้วสกิลออกทันที แรง ×${DASH_STAMP.mul} ถ้าคูลดาวน์เหลือไม่เกิน ${pct(DASH_STAMP.ready)}% — คูลดาวน์ปกติ +15%`, en: `Dashing casts it at once for ×${DASH_STAMP.mul} if ${pct(DASH_STAMP.ready)}% or less of its cooldown is left — normal cooldown +15%` },
  },
  {
    id: 'echo', timed: true, flags: { recast: ECHO_STAMP.every },
    name: { th: 'ตราสะท้อน', en: 'Stamp of Echoes' },
    desc: { th: `ทุกการร่ายครั้งที่ ${ECHO_STAMP.every} ออกซ้ำอีกครั้งฟรี`, en: `Every ${ECHO_STAMP.every}th cast fires a second time for free` },
  },
  {
    id: 'burst', mul: { damage: 0.75 }, flags: { blast: BLAST_STAMP.r },
    name: { th: 'ตราระเบิด', en: 'Stamp of Bursting' },
    desc: {
      th: `โดนแล้วระเบิดใส่ตัวรอบข้าง ${pct(BLAST_STAMP.dmg)}% แต่ดาเมจตรง −25% (ระเบิดได้ไม่เกิน ${BLAST_STAMP.perSec} ครั้ง/วิ)`,
      en: `Hits burst for ${pct(BLAST_STAMP.dmg)}% around the target, but direct damage is −25% (at most ${BLAST_STAMP.perSec} bursts per second)`,
    },
  },
  {
    id: 'near', flags: { near: 0.4 },
    name: { th: 'ตราประชิด', en: 'Stamp of Close Quarters' },
    desc: { th: `แรงขึ้น 40% กับศัตรูที่อยู่ใกล้ตัวคุณ แต่เบาลง ${pct(NEAR_STAMP.far)}% กับตัวที่ไกลกว่านั้น`, en: `+40% damage to enemies near you, −${pct(NEAR_STAMP.far)}% to those farther away` },
  },
  {
    id: 'soul', flags: { soul: SOUL_STAMP.perKill },
    name: { th: 'ตราเก็บวิญญาณ', en: 'Stamp of Souls' },
    desc: { th: `กำจัดด้วยสกิลนี้ลดคูลดาวน์ท่าไม้ตาย ${SOUL_STAMP.perKill} วิ (ไม่เกิน ${SOUL_STAMP.perSec} วิ ต่อวินาที)`, en: `Kills with it cut your ultimate's cooldown by ${SOUL_STAMP.perKill}s (up to ${SOUL_STAMP.perSec}s per second)` },
  },
  {
    id: 'flame', clash: 'rime', mul: { damage: 0.9 }, flags: { element: 'fire', dot: 0.6 },
    name: { th: 'ตราเพลิง', en: 'Stamp of Flame' },
    desc: { th: 'เปลี่ยนเป็นธาตุไฟ เผาไหม้ต่อเนื่อง (ธาตุเดิมหายไป) ดาเมจตรง −10%', en: 'Becomes Fire and burns (its own element is lost), −10% direct damage' },
  },
  {
    id: 'rime', clash: 'flame', mul: { damage: 1.2 }, flags: { element: 'frost' },
    name: { th: 'ตราเหมันต์', en: 'Stamp of Rime' },
    desc: { th: 'เปลี่ยนเป็นธาตุน้ำแข็ง ทำให้ช้าลง (ธาตุเดิมหายไป) ดาเมจ +20%', en: 'Becomes Frost and slows (its own element is lost), +20% damage' },
  },
];

export const STAMP_MAP: Record<string, StampDef> = Object.fromEntries(STAMPS.map((s) => [s.id, s]));
