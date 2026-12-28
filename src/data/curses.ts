import type { L, Stats } from '../core/types';

/**
 * คำสาป: ตัวปรับรอบที่เลือกก่อนเริ่ม ทำให้ยากขึ้นแลกกับความชำนาญ (และคะแนนด่านประจำวัน) ที่มากขึ้น
 * ปลดล็อกเมื่อผ่านระดับ 1
 */
export type CurseId = 'frail' | 'swarm' | 'haste' | 'famine' | 'blind' | 'elites';

export interface CurseDef {
  id: CurseId;
  name: L;
  desc: L;
  /** โบนัสความชำนาญ/คะแนน (บวกเพิ่ม) */
  bonus: number;
}

export const CURSES: CurseDef[] = [
  { id: 'frail', name: { th: 'ร่างเปราะ', en: 'Frail' }, desc: { th: 'HP สูงสุด −30%', en: 'Max HP −30%' }, bonus: 0.25 },
  { id: 'swarm', name: { th: 'ฝูงมหึมา', en: 'Swarm' }, desc: { th: 'ศัตรูเกิดเพิ่ม 35%', en: '35% more enemies' }, bonus: 0.25 },
  { id: 'haste', name: { th: 'ฝีเท้าคนตาย', en: 'Dead Sprint' }, desc: { th: 'ศัตรูเร็วขึ้น 18%', en: 'Enemies move 18% faster' }, bonus: 0.25 },
  { id: 'famine', name: { th: 'แผ่นดินแล้ง', en: 'Famine' }, desc: { th: 'ฟื้น HP ไม่ได้ทุกทาง', en: 'No healing of any kind' }, bonus: 0.4 },
  { id: 'blind', name: { th: 'ชะตามืด', en: 'Blind Fate' }, desc: { th: 'สุ่มใหม่และตัดทิ้งไม่ได้', en: 'No rerolls or banishes' }, bonus: 0.2 },
  { id: 'elites', name: { th: 'คืนอีลิต', en: 'Elite Night' }, desc: { th: 'อีลิตมากขึ้น 3 เท่า และมีคุณสมบัติพิเศษทุกตัว', en: 'Three times the elites, each with an affix' }, bonus: 0.3 },
];

export const CURSE_MAP = Object.fromEntries(CURSES.map((c) => [c.id, c])) as Record<CurseId, CurseDef>;

export function curseBonus(ids: readonly string[]): number {
  return ids.reduce((a, id) => a + (CURSE_MAP[id as CurseId]?.bonus ?? 0), 0);
}

/** คำสาปชั่วคราวจากเหตุการณ์ "โลงต้องสาป" — คนละอย่างกับคำสาปที่เปิดก่อนรอบ */
export interface OmenDef {
  id: string;
  name: L;
  fx: L;
  mods?: Partial<Stats>;
  /** ตัวคูณดาเมจที่ผู้เล่นรับ */
  taken?: number;
}

export const OMEN_TIME = 30;
export const OMENS: OmenDef[] = [
  { id: 'brittle', name: { th: 'กระดูกเปราะ', en: 'Brittle Bones' }, fx: { th: 'รับดาเมจ +40%', en: '+40% damage taken' }, taken: 1.4 },
  { id: 'leaden', name: { th: 'เท้าตะกั่ว', en: 'Leaden Feet' }, fx: { th: 'เดินช้าลง 20%', en: '−20% move speed' }, mods: { speed: -0.2 } },
  { id: 'numb', name: { th: 'มือชา', en: 'Numb Hands' }, fx: { th: 'คูลดาวน์ +25%', en: '+25% cooldown' }, mods: { cooldown: 0.25 } },
];
