import type { L, Stats } from '../core/types';
import type { ItemFx } from './items';

/**
 * ชุดเตรียมก่อนรอบ: ความชำนาญของฮีโร่ปลดล็อก "ทางเลือก" ไม่ใช่ค่าพลังถาวร
 * ทุกตัวเลือกมีข้อแลกเปลี่ยน — ผู้เล่นใหม่กับผู้เล่นเก่ายังแข็งแรงเท่ากัน แต่ผู้เล่นเก่าเลือกวิธีเล่นได้มากกว่า
 */
export type DashId = 'dash' | 'blink' | 'twin';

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
];

export const CHARM_MAP: Record<string, CharmDef> = Object.fromEntries(CHARMS.map((c) => [c.id, c]));

/** ระดับความชำนาญที่ปลดล็อกท่าไม้ตายแบบที่สอง */
export const ULT2_UNLOCK = 4;

export interface Loadout {
  /** 0 = ท่าไม้ตายหลัก, 1 = แบบที่สอง */
  ult: 0 | 1;
  dash: DashId;
  charm: string;
}

export const DEFAULT_LOADOUT: Loadout = { ult: 0, dash: 'dash', charm: 'none' };

/** ตัดตัวเลือกที่ยังไม่ปลดล็อกออก (เซฟเก่า / ด่านประจำวัน) */
export function cleanLoadout(l: Partial<Loadout> | undefined, mastery: number): Loadout {
  const dash = DASH_MAP[l?.dash as DashId];
  const charm = CHARM_MAP[l?.charm ?? ''];
  return {
    ult: l?.ult === 1 && mastery >= ULT2_UNLOCK ? 1 : 0,
    dash: dash && mastery >= dash.unlock ? dash.id : 'dash',
    charm: charm && mastery >= charm.unlock ? charm.id : 'none',
  };
}

/** สิ่งที่ปลดล็อกเมื่อความชำนาญถึงระดับนี้ (แสดงตอนสรุปผล) */
export function unlocksAt(level: number): L[] {
  const out: L[] = [];
  for (const c of CHARMS) if (c.unlock === level && c.id !== 'none') out.push(c.name);
  for (const d of DASHES) if (d.unlock === level && d.id !== 'dash') out.push(d.name);
  return out;
}
