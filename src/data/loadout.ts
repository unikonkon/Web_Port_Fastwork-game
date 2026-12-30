import type { L, Stats } from '../core/types';
import { RHYTHM } from './heroes';
import type { ItemFx } from './items';

/**
 * ชุดเตรียมก่อนรอบ: ความชำนาญของฮีโร่ปลดล็อก "ทางเลือก" ไม่ใช่ค่าพลังถาวร
 * ทุกตัวเลือกมีข้อแลกเปลี่ยน — ผู้เล่นใหม่กับผู้เล่นเก่ายังแข็งแรงเท่ากัน แต่ผู้เล่นเก่าเลือกวิธีเล่นได้มากกว่า
 */
export type DashId = 'dash' | 'blink' | 'twin' | 'rhythm';

export interface DashDef {
  id: DashId;
  name: L;
  desc: L;
  /** ระดับความชำนาญของฮีโร่ที่ต้องมี */
  unlock: number;
  /** ตัวคูณคูลดาวน์เทียบกับพุ่งหลบปกติ */
  cdMul: number;
  charges: number;
}

export const DASHES: DashDef[] = [
  {
    id: 'dash', name: { th: 'พุ่งหลบ', en: 'Dash' }, unlock: 1, cdMul: 1, charges: 1,
    desc: { th: 'พุ่งไปทางที่เดิน อมตะชั่วครู่', en: 'Burst toward your move direction with brief invulnerability' },
  },
  {
    id: 'blink', name: { th: 'ก้าวเงา', en: 'Blink' }, unlock: 3, cdMul: 1.3, charges: 1,
    desc: { th: 'วาร์ปทันทีไกลกว่าเดิมและข้ามสิ่งกีดขวางได้ แต่คูลดาวน์นานขึ้น 30%', en: 'Teleport farther and through obstacles instantly, but with 30% longer cooldown' },
  },
  {
    id: 'twin', name: { th: 'พุ่งสองจังหวะ', en: 'Twin Step' }, unlock: 5, cdMul: 1.35, charges: 2,
    desc: { th: 'เก็บการพุ่งได้ 2 ครั้ง แต่ละครั้งสั้นลง และชาร์จช้าลง 35%', en: 'Holds two shorter dashes; each recharges 35% slower' },
  },
  {
    id: 'rhythm', name: { th: 'พุ่งต่อจังหวะ', en: 'Rhythm Dash' }, unlock: 2, cdMul: 1.25, charges: 1,
    desc: {
      th: `กดซ้ำตรงจังหวะที่พุ่งจบ (วงทอง) เพื่อพุ่งต่อทันที สูงสุด ${RHYTHM.max} ครั้ง จังหวะแคบลงทุกครั้ง กดเร็วไปคือขาด — คูลดาวน์นานขึ้น 25%`,
      en: `Press again as the dash ends (gold ring) to dash again at once, up to ${RHYTHM.max} more times. The window narrows each time and an early press breaks it — 25% longer cooldown`,
    },
  },
];

export const DASH_MAP = Object.fromEntries(DASHES.map((d) => [d.id, d])) as Record<DashId, DashDef>;

export interface CharmDef {
  id: string;
  name: L;
  desc: L;
  unlock: number;
  mods?: Partial<Stats>;
  /** ตัวคูณ HP สูงสุด */
  hpMul?: number;
  fx?: Partial<ItemFx>;
  rerolls?: number;
  banishes?: number;
  /** ผ้าคลุมทอง: ดาเมจโตตามจำนวนที่กำจัดติดต่อกันโดยไม่โดนตี แต่รับดาเมจแรงขึ้น */
  cloak?: { perKill: number; cap: number; taken: number };
  /** ช่องสกิลที่เพิ่ม และจำนวนช่องไอเทม (แทนค่าปกติ) */
  slots?: { skill: number; items: number };
}

/** เครื่องรางเริ่มต้น: เลือกได้ 1 ชิ้นต่อรอบ ทุกชิ้นได้อย่างเสียอย่าง */
export const CHARMS: CharmDef[] = [
  { id: 'none', name: { th: 'ไม่ใช้เครื่องราง', en: 'No charm' }, desc: { th: 'เริ่มรอบแบบปกติ', en: 'Start the run as normal' }, unlock: 1 },
  {
    id: 'glass', name: { th: 'รูปเคารพแก้ว', en: 'Glass Idol' }, unlock: 2, mods: { physDmg: 0.15, magicDmg: 0.15 }, hpMul: 0.85,
    desc: { th: 'ดาเมจ +15% แต่ HP สูงสุด −15%', en: '+15% damage, −15% max HP' },
  },
  {
    id: 'iron', name: { th: 'รูปเคารพเหล็ก', en: 'Iron Idol' }, unlock: 2, mods: { armor: 2, speed: -0.08 },
    desc: { th: 'เกราะ +2 แต่เดินช้าลง 8%', en: '+2 armor, −8% move speed' },
  },
  {
    id: 'greedy', name: { th: 'รูปเคารพละโมบ', en: 'Greedy Idol' }, unlock: 3, mods: { xpGain: -0.1 }, fx: { coinGain: 0.5 },
    desc: { th: 'เหรียญ +50% แต่ EXP −10%', en: '+50% coins, −10% XP' },
  },
  {
    id: 'scholar', name: { th: 'รูปเคารพนักปราชญ์', en: 'Scholar Idol' }, unlock: 3, mods: { xpGain: 0.12, physDmg: -0.08, magicDmg: -0.08 },
    desc: { th: 'EXP +12% แต่ดาเมจ −8%', en: '+12% XP, −8% damage' },
  },
  {
    id: 'gambler', name: { th: 'รูปเคารพนักพนัน', en: 'Gambler Idol' }, unlock: 5, rerolls: 3, banishes: -2,
    desc: { th: 'สุ่มใหม่ +3 ครั้ง แต่ตัดทิ้งไม่ได้', en: '+3 rerolls, but no banishes' },
  },
  {
    id: 'cloak', name: { th: 'ผ้าคลุมทอง', en: 'Golden Cloak' }, unlock: 4, cloak: { perKill: 0.005, cap: 0.6, taken: 2 },
    desc: { th: 'ทุกตัวที่กำจัดโดยไม่โดนตี ดาเมจ +0.5% (สูงสุด 60%) โดนตีแล้วเริ่มใหม่ และรับดาเมจ 2 เท่า', en: '+0.5% damage per kill without being hit (up to 60%); a hit resets it. You take 2× damage' },
  },
  {
    id: 'shroud', name: { th: 'ผ้าห่อศพ', en: 'Burial Shroud' }, unlock: 5, slots: { skill: 1, items: 3 },
    desc: { th: 'ช่องสกิล +1 (สูงสุด 7) แต่ถือไอเทมได้แค่ 3 ช่อง', en: '+1 skill slot (up to 7), but only 3 item slots' },
  },
];

export const CHARM_MAP: Record<string, CharmDef> = Object.fromEntries(CHARMS.map((c) => [c.id, c]));

/** ระดับความชำนาญที่ปลดล็อกท่าไม้ตายแบบที่สอง */
export const ULT2_UNLOCK = 4;

export interface Loadout {
  /** 0 = ความสามารถติดตัวหลัก, 1 = แบบที่สอง */
  passive: 0 | 1;
  /** 0 = ท่าไม้ตายหลัก, 1 = แบบที่สอง */
  ult: 0 | 1;
  dash: DashId;
  charm: string;
  /** เริ่มรอบด้วยตราลงมือบนสกิลเริ่ม (กดร่ายเอง) */
  hand: boolean;
}

export const DEFAULT_LOADOUT: Loadout = { passive: 0, ult: 0, dash: 'dash', charm: 'none', hand: false };

/** ตัดตัวเลือกที่ยังไม่ปลดล็อกออก (เซฟเก่า / ด่านประจำวัน) */
export function cleanLoadout(l: Partial<Loadout> | undefined, mastery: number, passive2 = false): Loadout {
  const dash = DASH_MAP[l?.dash as DashId];
  const charm = CHARM_MAP[l?.charm ?? ''];
  return {
    passive: l?.passive === 1 && passive2 ? 1 : 0,
    ult: l?.ult === 1 && mastery >= ULT2_UNLOCK ? 1 : 0,
    dash: dash && mastery >= dash.unlock ? dash.id : 'dash',
    charm: charm && mastery >= charm.unlock ? charm.id : 'none',
    hand: l?.hand === true,
  };
}

/** สิ่งที่ปลดล็อกเมื่อความชำนาญถึงระดับนี้ (แสดงตอนสรุปผล) */
export function unlocksAt(level: number): L[] {
  const out: L[] = [];
  for (const c of CHARMS) if (c.unlock === level && c.id !== 'none') out.push(c.name);
  for (const d of DASHES) if (d.unlock === level && d.id !== 'dash') out.push(d.name);
  return out;
}
