import type { L, Stats } from '../core/types';

export interface ItemDef {
  id: string;
  name: L;
  emoji: string;
  tier: 1 | 2;
  mods: Partial<Stats>; // บวกเพิ่มเข้าไปในค่าพลัง
}

export interface Recipe {
  a: string;
  b: string;
  result: string;
}

/** ไอเทมพื้นฐาน (tier 1) — ได้จากการ์ดเลเวลอัปและหีบสมบัติ */
export const BASE_ITEMS: ItemDef[] = [
  { id: 'whetstone', name: { th: 'หินลับคม', en: 'Whetstone' }, emoji: '🪨', tier: 1, mods: { physDmg: 0.12 } },
  { id: 'focus_gem', name: { th: 'อัญมณีสมาธิ', en: 'Focus Gem' }, emoji: '🔮', tier: 1, mods: { magicDmg: 0.12 } },
  { id: 'swift_boots', name: { th: 'รองเท้าลมพัด', en: 'Swift Boots' }, emoji: '👢', tier: 1, mods: { speed: 0.12 } },
  { id: 'vital_charm', name: { th: 'เครื่องรางชีวิต', en: 'Vital Charm' }, emoji: '❤', tier: 1, mods: { maxHp: 25 } },
  { id: 'hourglass', name: { th: 'นาฬิกาทราย', en: 'Hourglass' }, emoji: '⌛', tier: 1, mods: { cooldown: -0.08 } },
  { id: 'lodestone', name: { th: 'หินดูดวิญญาณ', en: 'Lodestone' }, emoji: '🧲', tier: 1, mods: { pickup: 0.4 } },
  { id: 'keen_eye', name: { th: 'ตาเหยี่ยว', en: 'Keen Eye' }, emoji: '👁', tier: 1, mods: { critChance: 0.08 } },
  { id: 'ward_stone', name: { th: 'หินคุ้มกัน', en: 'Ward Stone' }, emoji: '🛡', tier: 1, mods: { armor: 2 } },
  { id: 'grave_moss', name: { th: 'ตะไคร่หลุมศพ', en: 'Grave Moss' }, emoji: '🌿', tier: 1, mods: { regen: 0.6 } },
  { id: 'old_tome', name: { th: 'ตำราโบราณ', en: 'Old Tome' }, emoji: '📖', tier: 1, mods: { area: 0.12 } },
];

/** ไอเทมขั้นสูง (tier 2) — ผสมอัตโนมัติเมื่อมีวัตถุดิบครบ */
export const COMBINED_ITEMS: ItemDef[] = [
  { id: 'reapers_edge', name: { th: 'คมเคียวมรณะ', en: 'Reaper’s Edge' }, emoji: '⚔', tier: 2, mods: { physDmg: 0.3, critChance: 0.15, critMult: 0.5 } },
  { id: 'astral_prism', name: { th: 'ปริซึมดวงดาว', en: 'Astral Prism' }, emoji: '💠', tier: 2, mods: { magicDmg: 0.3, cooldown: -0.15 } },
  { id: 'barrow_heart', name: { th: 'หัวใจเนินศพ', en: 'Barrow Heart' }, emoji: '🫀', tier: 2, mods: { maxHp: 80, regen: 2 } },
  { id: 'wanderer_cloak', name: { th: 'ผ้าคลุมผู้พเนจร', en: 'Wanderer’s Cloak' }, emoji: '🧥', tier: 2, mods: { speed: 0.22, pickup: 0.9, xpGain: 0.1 } },
  { id: 'bulwark_sigil', name: { th: 'ตราปราการ', en: 'Bulwark Sigil' }, emoji: '🔰', tier: 2, mods: { armor: 5, area: 0.25 } },
];

export const RECIPES: Recipe[] = [
  { a: 'whetstone', b: 'keen_eye', result: 'reapers_edge' },
  { a: 'focus_gem', b: 'hourglass', result: 'astral_prism' },
  { a: 'vital_charm', b: 'grave_moss', result: 'barrow_heart' },
  { a: 'swift_boots', b: 'lodestone', result: 'wanderer_cloak' },
  { a: 'ward_stone', b: 'old_tome', result: 'bulwark_sigil' },
];

export const ITEM_MAP: Record<string, ItemDef> = Object.fromEntries([...BASE_ITEMS, ...COMBINED_ITEMS].map((i) => [i.id, i]));

export function recipeFor(itemId: string): Recipe | undefined {
  return RECIPES.find((r) => r.a === itemId || r.b === itemId);
}
