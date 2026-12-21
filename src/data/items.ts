import type { L, Stats } from '../core/types';

/** ผลพิเศษของไอเทม (นอกเหนือจากค่าพลัง) — รวมค่าจากทุกชิ้นใน RunState.fx */
export interface ItemFx {
  /** การโจมตีกายภาพติดพิษ */
  venom: number;
  /** ฟื้น HP ต่อการกำจัด 1 ตัว */
  siphon: number;
  /** โอกาสที่ศัตรูระเบิดเมื่อตาย (0..1) */
  corpseBlast: number;
  /** ศัตรูที่ตายขณะติดพิษ แพร่พิษให้ตัวรอบข้าง */
  plague: number;
  /** โล่กันดาเมจ 1 ครั้ง ชาร์จใหม่ทุกกี่วินาที (0 = ไม่มี) */
  ward: number;
  /** ตัวคูณคูลดาวน์พุ่งหลบ (บวกเพิ่ม เช่น -0.3) */
  dashCd: number;
  /** ดาเมจกายภาพที่ทำกับศัตรูที่พุ่งผ่าน */
  dashDmg: number;
  /** ตัวคูณคูลดาวน์ท่าไม้ตาย (บวกเพิ่ม เช่น -0.25) */
  ultCd: number;
}

export const NO_FX: ItemFx = { venom: 0, siphon: 0, corpseBlast: 0, plague: 0, ward: 0, dashCd: 0, dashDmg: 0, ultCd: 0 };

export interface ItemDef {
  id: string;
  name: L;
  tier: 1 | 2;
  mods: Partial<Stats>; // บวกเพิ่มเข้าไปในค่าพลัง
  fx?: Partial<ItemFx>;
  /** คำอธิบายผลพิเศษ (แสดงบนการ์ด) */
  desc?: L;
  /** ต้องทำภารกิจนี้สำเร็จก่อน จึงจะสุ่มเจอ (data/quests.ts) */
  quest?: string;
}

export interface Recipe {
  a: string;
  b: string;
  result: string;
}

/** ไอเทมพื้นฐาน (tier 1) — ได้จากการ์ดเลเวลอัปและหีบสมบัติ */
export const BASE_ITEMS: ItemDef[] = [
  { id: 'whetstone', name: { th: 'หินลับคม', en: 'Whetstone' }, tier: 1, mods: { physDmg: 0.12 } },
  { id: 'focus_gem', name: { th: 'อัญมณีสมาธิ', en: 'Focus Gem' }, tier: 1, mods: { magicDmg: 0.12 } },
  { id: 'swift_boots', name: { th: 'รองเท้าลมพัด', en: 'Swift Boots' }, tier: 1, mods: { speed: 0.12 } },
  { id: 'vital_charm', name: { th: 'เครื่องรางชีวิต', en: 'Vital Charm' }, tier: 1, mods: { maxHp: 25 } },
  { id: 'hourglass', name: { th: 'นาฬิกาทราย', en: 'Hourglass' }, tier: 1, mods: { cooldown: -0.08 } },
  { id: 'lodestone', name: { th: 'หินดูดวิญญาณ', en: 'Lodestone' }, tier: 1, mods: { pickup: 0.4 } },
  { id: 'keen_eye', name: { th: 'ตาเหยี่ยว', en: 'Keen Eye' }, tier: 1, mods: { critChance: 0.08 } },
  { id: 'ward_stone', name: { th: 'หินคุ้มกัน', en: 'Ward Stone' }, tier: 1, mods: { armor: 2 } },
  { id: 'grave_moss', name: { th: 'ตะไคร่หลุมศพ', en: 'Grave Moss' }, tier: 1, mods: { regen: 0.6 } },
  { id: 'old_tome', name: { th: 'ตำราโบราณ', en: 'Old Tome' }, tier: 1, mods: { area: 0.12 } },
  // ── ไอเทมที่มีผลพิเศษ
  {
    id: 'venom_vial', name: { th: 'ขวดพิษงู', en: 'Venom Vial' }, tier: 1, mods: {}, fx: { venom: 1 },
    desc: { th: 'การโจมตีกายภาพติดพิษสะสม (นับเป็นแหล่งธาตุพิษ)', en: 'Physical hits apply Poison (counts as a Poison source)' },
  },
  {
    id: 'blood_vial', name: { th: 'ขวดโลหิต', en: 'Blood Vial' }, tier: 1, mods: {}, fx: { siphon: 0.4 },
    desc: { th: 'ฟื้น HP 0.4 ทุกครั้งที่กำจัดศัตรู', en: 'Restore 0.4 HP per kill' },
  },
  {
    id: 'bone_ward', name: { th: 'โล่กระดูก', en: 'Bone Ward' }, tier: 1, mods: {}, fx: { ward: 14 },
    desc: { th: 'กันดาเมจ 1 ครั้ง ชาร์จใหม่ทุก 14 วิ', en: 'Blocks one hit; recharges every 14s' },
  },
  {
    id: 'corpse_fuse', name: { th: 'ชนวนซากศพ', en: 'Corpse Fuse' }, tier: 1, mods: {}, fx: { corpseBlast: 0.15 }, quest: 'slayer',
    desc: { th: 'ศัตรูที่ตายมีโอกาส 15% ระเบิดใส่ตัวรอบข้าง', en: '15% chance for slain enemies to explode' },
  },
  {
    id: 'shade_feather', name: { th: 'ขนนกเงา', en: 'Shade Feather' }, tier: 1, mods: {}, fx: { dashCd: -0.3, dashDmg: 30 }, quest: 'dasher',
    desc: { th: 'พุ่งหลบคูลดาวน์ −30% และทำดาเมจศัตรูที่พุ่งผ่าน', en: 'Dash cooldown −30%; dashing damages enemies you pass' },
  },
  {
    id: 'echo_bell', name: { th: 'ระฆังสะท้อน', en: 'Echo Bell' }, tier: 1, mods: {}, fx: { ultCd: -0.25 }, quest: 'caster',
    desc: { th: 'ท่าไม้ตายคูลดาวน์ −25%', en: 'Ability cooldown −25%' },
  },
];

/** ไอเทมขั้นสูง (tier 2) — ผสมอัตโนมัติเมื่อมีวัตถุดิบครบ */
export const COMBINED_ITEMS: ItemDef[] = [
  { id: 'reapers_edge', name: { th: 'คมเคียวมรณะ', en: 'Reaper’s Edge' }, tier: 2, mods: { physDmg: 0.3, critChance: 0.15, critMult: 0.5 } },
  { id: 'astral_prism', name: { th: 'ปริซึมดวงดาว', en: 'Astral Prism' }, tier: 2, mods: { magicDmg: 0.3, cooldown: -0.15 } },
  { id: 'barrow_heart', name: { th: 'หัวใจเนินศพ', en: 'Barrow Heart' }, tier: 2, mods: { maxHp: 80, regen: 2 } },
  { id: 'wanderer_cloak', name: { th: 'ผ้าคลุมผู้พเนจร', en: 'Wanderer’s Cloak' }, tier: 2, mods: { speed: 0.22, pickup: 0.9, xpGain: 0.1 } },
  { id: 'bulwark_sigil', name: { th: 'ตราปราการ', en: 'Bulwark Sigil' }, tier: 2, mods: { armor: 5, area: 0.25 } },
  {
    id: 'plague_censer', name: { th: 'กระถางโรคระบาด', en: 'Plague Censer' }, tier: 2, mods: {}, fx: { venom: 1, corpseBlast: 0.25, plague: 1 },
    desc: { th: 'กายภาพติดพิษ ศัตรูระเบิด 25% และตัวที่ตายขณะติดพิษจะแพร่พิษต่อ', en: 'Physical hits poison, 25% corpse blast, and poisoned kills spread poison' },
  },
  {
    id: 'ghoul_mantle', name: { th: 'ผ้าคลุมผีดิบ', en: 'Ghoul Mantle' }, tier: 2, mods: { maxHp: 30 }, fx: { siphon: 0.8, ward: 9 },
    desc: { th: 'ฟื้น HP 0.8 ต่อการกำจัด และโล่กันดาเมจชาร์จทุก 9 วิ', en: 'Restore 0.8 HP per kill; ward recharges every 9s' },
  },
  {
    id: 'phantom_chime', name: { th: 'กระดิ่งมายา', en: 'Phantom Chime' }, tier: 2, mods: {}, fx: { dashCd: -0.45, dashDmg: 70, ultCd: -0.4 },
    desc: { th: 'พุ่งหลบ −45% ท่าไม้ตาย −40% และพุ่งผ่านแรงขึ้นมาก', en: 'Dash −45%, ability −40%, and a much stronger dash strike' },
  },
];

export const RECIPES: Recipe[] = [
  { a: 'whetstone', b: 'keen_eye', result: 'reapers_edge' },
  { a: 'focus_gem', b: 'hourglass', result: 'astral_prism' },
  { a: 'vital_charm', b: 'grave_moss', result: 'barrow_heart' },
  { a: 'swift_boots', b: 'lodestone', result: 'wanderer_cloak' },
  { a: 'ward_stone', b: 'old_tome', result: 'bulwark_sigil' },
  { a: 'venom_vial', b: 'corpse_fuse', result: 'plague_censer' },
  { a: 'blood_vial', b: 'bone_ward', result: 'ghoul_mantle' },
  { a: 'shade_feather', b: 'echo_bell', result: 'phantom_chime' },
];

export const ITEM_MAP: Record<string, ItemDef> = Object.fromEntries([...BASE_ITEMS, ...COMBINED_ITEMS].map((i) => [i.id, i]));

export function recipeFor(itemId: string): Recipe | undefined {
  return RECIPES.find((r) => r.a === itemId || r.b === itemId);
}

/** ไอเทมที่ถืออยู่ "มี" วัตถุดิบนี้หรือไม่ (นับร่างผสมที่ใช้มันด้วย) — ใช้กับไอเทมคู่ปลุกพลัง */
export function holdsItem(items: readonly string[], id: string): boolean {
  if (items.includes(id)) return true;
  const r = recipeFor(id);
  return !!r && items.includes(r.result);
}
