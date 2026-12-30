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
  /** พุ่งจบแล้วศัตรูธรรมดารอบจุดที่ถึงหยุดนิ่งกี่วินาที */
  dashStun: number;
  /** เดินเร็วขึ้นหลังพุ่ง (บวกเพิ่ม เช่น 0.3 = +30%) */
  dashHaste: number;
  /** ตัวคูณคูลดาวน์ท่าไม้ตาย (บวกเพิ่ม เช่น -0.25) */
  ultCd: number;
  /** จำนวนลูกสมุนเพิ่ม (สกิลสายอัญเชิญทุกสกิล) */
  minions: number;
  /** ดาเมจของลูกสมุนเพิ่ม (บวกเพิ่ม เช่น 0.3 = +30%) */
  minionDmg: number;
  /** เหรียญที่เก็บได้เพิ่ม (บวกเพิ่ม) */
  coinGain: number;
  /** ส่วนลดร้านพ่อค้า (0..1) */
  discount: number;
  /** ขวดเลือดและยาฟื้นมากขึ้น (บวกเพิ่ม) */
  potion: number;
  /** ส่วนที่ฟื้นเกิน HP เต็มจากขวดและยา กลายเป็นโล่เลือด: เพดานเป็นสัดส่วนของ HP สูงสุด */
  overheal: number;
  /** เพดานดาเมจที่ได้จากเหรียญที่ถือ (+1% ต่อ HOARD_PER เหรียญ) */
  hoard: number;
  // ── ขึ้นกับการเล่น (ค่า = ดาเมจที่เพิ่ม, จังหวะอยู่ใน TEMPO)
  /** ลมหายใจนิ่ง: เพดานดาเมจที่สะสมได้ตอนไม่เสีย HP */
  flow: number;
  /** คมแรก: ดาเมจช่วงสั้น ๆ หลังพุ่ง */
  edge: number;
  /** รากไม้: ดาเมจตอนยืนนิ่ง */
  root: number;
}

/**
 * จังหวะของไอเทมที่ขึ้นกับการเล่น
 * flowStep ต่อ flowEvery วิ / edgeTime วิหลังพุ่ง ทำงานถี่สุดทุก edgeEvery / ยืนนิ่ง rootAfter วิ (ขยับแล้วค้างอีก rootLinger ให้นัดที่ยิงไปแล้วยังนับ)
 * cap = โบนัสรวมสูงสุดเมื่อถือหลายชิ้น
 */
export const TEMPO = { flowStep: 0.08, flowEvery: 10, edgeTime: 1, edgeEvery: 2, rootAfter: 0.5, rootLinger: 0.3, cap: 0.85 };

/** ระฆังคนเรือ: ถือกี่เหรียญต่อดาเมจ +1% */
export const HOARD_PER = 15;

export const NO_FX: ItemFx = {
  venom: 0, siphon: 0, corpseBlast: 0, plague: 0, ward: 0, dashCd: 0, dashDmg: 0, dashStun: 0, dashHaste: 0, ultCd: 0, minions: 0, minionDmg: 0, coinGain: 0, discount: 0, potion: 0, overheal: 0, hoard: 0,
  flow: 0, edge: 0, root: 0,
};

export interface ItemDef {
  id: string;
  name: L;
  /** 1 = พื้นฐาน, 2 = ผสมจากพื้นฐาน 2 ชิ้น, 3 = วัตถุโบราณ ผสมจากขั้น 2 สองชิ้น */
  tier: 1 | 2 | 3;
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

/** ไอเทมพื้นฐาน (tier 1) — ได้จากการ์ดเลเวลอัป หีบสมบัติ และร้านพ่อค้า */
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
    desc: { th: 'ฟื้น HP 0.4 ทุกครั้งที่กำจัดศัตรู (ไม่เกิน 0.8% ของ HP ต่อวิ)', en: 'Restore 0.4 HP per kill (up to 0.8% of max HP a second)' },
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
  // ── สายอัญเชิญ
  {
    id: 'grave_bell', name: { th: 'กระดิ่งปลุกศพ', en: 'Grave Bell' }, tier: 1, mods: {}, fx: { minions: 1 },
    desc: { th: 'สกิลสายอัญเชิญทุกสกิลได้ลูกสมุน +1', en: '+1 minion on every summon skill' },
  },
  {
    id: 'marrow_charm', name: { th: 'เครื่องรางไขกระดูก', en: 'Marrow Charm' }, tier: 1, mods: {}, fx: { minionDmg: 0.3 },
    desc: { th: 'ลูกสมุนทำดาเมจ +30%', en: 'Minions deal +30% damage' },
  },
  // ── สายเหรียญ
  {
    id: 'coin_purse', name: { th: 'ถุงเหรียญเก่า', en: 'Old Coin Purse' }, tier: 1, mods: {}, fx: { coinGain: 0.4 },
    desc: { th: 'เก็บเหรียญได้ +40%', en: '+40% coins collected' },
  },
  {
    id: 'lucky_die', name: { th: 'ลูกเต๋านำโชค', en: 'Lucky Die' }, tier: 1, mods: { critChance: 0.04 }, fx: { discount: 0.15 }, quest: 'shopper',
    desc: { th: 'ของในร้านพ่อค้าถูกลง 15%', en: 'Merchant prices −15%' },
  },
  // ── สายขวดเลือด (ไม่มีสูตรผสม)
  {
    id: 'grave_flask', name: { th: 'ขวดพกพา', en: 'Hip Flask' }, tier: 1, mods: {}, fx: { potion: 0.35, overheal: 0.25 },
    desc: { th: 'ขวดเลือดและยาฟื้นมากขึ้น 35% ส่วนที่เกิน HP เต็มกลายเป็นโล่เลือด (สูงสุด 25% ของ HP)', en: 'Vials and draughts heal 35% more; healing past full HP becomes a blood shield (up to 25% of max HP)' },
  },
  // ── ขึ้นกับการเล่น: แรงกว่าไอเทมค่าพลัง แต่ต้องเล่นให้เข้าเงื่อนไข (ไม่มีสูตรผสม)
  {
    id: 'still_breath', name: { th: 'ลมหายใจนิ่ง', en: 'Steady Breath' }, tier: 1, mods: {}, fx: { flow: 0.32 },
    desc: { th: 'ไม่เสีย HP: ดาเมจ +8% ทุก 10 วิ สูงสุด +32% — โดนตีแล้วเริ่มใหม่', en: 'While unhurt: +8% damage every 10s, up to +32%. Resets when you lose HP' },
  },
  {
    id: 'first_edge', name: { th: 'คมแรก', en: 'First Edge' }, tier: 1, mods: {}, fx: { edge: 0.5 },
    desc: { th: 'พุ่งหลบแล้วดาเมจ +50% นาน 1 วิ (ถี่สุดทุก 2 วิ)', en: 'Dashing grants +50% damage for 1s (at most every 2s)' },
  },
  {
    id: 'taproot', name: { th: 'รากไม้', en: 'Taproot' }, tier: 1, mods: {}, fx: { root: 0.4 },
    desc: { th: 'ยืนนิ่งครบ 0.5 วิ: ดาเมจ +40% จนกว่าจะขยับ', en: 'Stand still for 0.5s: +40% damage until you move' },
  },
];

/** ไอเทมขั้น 2 — ผสมอัตโนมัติเมื่อมีวัตถุดิบครบ */
export const COMBINED_ITEMS: ItemDef[] = [
  { id: 'reapers_edge', name: { th: 'คมเคียวมรณะ', en: 'Reaper’s Edge' }, tier: 2, mods: { physDmg: 0.3, critChance: 0.15, critMult: 0.5 } },
  { id: 'astral_prism', name: { th: 'ปริซึมดวงดาว', en: 'Astral Prism' }, tier: 2, mods: { magicDmg: 0.3, cooldown: -0.15 } },
  { id: 'barrow_heart', name: { th: 'หัวใจเนินศพ', en: 'Barrow Heart' }, tier: 2, mods: { maxHp: 60, regen: 1.3 } },
  {
    id: 'wanderer_cloak', name: { th: 'ผ้าคลุมผู้พเนจร', en: 'Wanderer’s Cloak' }, tier: 2, mods: { speed: 0.22, pickup: 0.9, xpGain: 0.1 }, fx: { dashHaste: 0.3 },
    desc: { th: 'พุ่งหลบแล้วเดินเร็วขึ้น 30% นาน 1.2 วิ', en: 'Dashing grants +30% move speed for 1.2s' },
  },
  { id: 'bulwark_sigil', name: { th: 'ตราปราการ', en: 'Bulwark Sigil' }, tier: 2, mods: { armor: 5, area: 0.25 } },
  {
    id: 'plague_censer', name: { th: 'กระถางโรคระบาด', en: 'Plague Censer' }, tier: 2, mods: {}, fx: { venom: 1, corpseBlast: 0.25, plague: 1 },
    desc: { th: 'กายภาพติดพิษ ศัตรูระเบิด 25% และตัวที่ตายขณะติดพิษจะแพร่พิษต่อ', en: 'Physical hits poison, 25% corpse blast, and poisoned kills spread poison' },
  },
  {
    id: 'ghoul_mantle', name: { th: 'ผ้าคลุมผีดิบ', en: 'Ghoul Mantle' }, tier: 2, mods: { maxHp: 30 }, fx: { siphon: 0.8, ward: 9 },
    desc: { th: 'ฟื้น HP 0.8 ต่อการกำจัด (ไม่เกิน 0.8%/วิ) และโล่กันดาเมจชาร์จทุก 9 วิ', en: 'Restore 0.8 HP per kill (max 0.8%/s); ward recharges every 9s' },
  },
  {
    id: 'phantom_chime', name: { th: 'กระดิ่งมายา', en: 'Phantom Chime' }, tier: 2, mods: {}, fx: { dashCd: -0.45, dashDmg: 70, dashStun: 0.5, ultCd: -0.4 },
    desc: { th: 'พุ่งหลบ −45% ท่าไม้ตาย −40% พุ่งผ่านแรงขึ้นมาก และพุ่งจบแล้วศัตรูรอบตัวหยุดนิ่ง 0.5 วิ', en: 'Dash −45%, ability −40%, a much stronger dash strike, and landing stuns nearby enemies for 0.5s' },
  },
  {
    id: 'lich_crown', name: { th: 'มงกุฎลิช', en: 'Lich Crown' }, tier: 2, mods: {}, fx: { minions: 2, minionDmg: 0.6 },
    desc: { th: 'ลูกสมุน +2 และลูกสมุนทำดาเมจ +60%', en: '+2 minions and minions deal +60% damage' },
  },
  {
    id: 'merchant_seal', name: { th: 'ตราพ่อค้าเร่', en: 'Peddler’s Seal' }, tier: 2, mods: { critChance: 0.08 }, fx: { coinGain: 0.9, discount: 0.3 },
    desc: { th: 'เก็บเหรียญได้ +90% และของในร้านถูกลง 30%', en: '+90% coins and merchant prices −30%' },
  },
];

/** วัตถุโบราณ (ขั้น 3) — ผสมจากไอเทมขั้น 2 สองชิ้น: ของ 4 ชิ้นยุบเหลือช่องเดียว */
export const RELIC_ITEMS: ItemDef[] = [
  {
    id: 'nightreaver', name: { th: 'ดาบราตรีกาล', en: 'Nightreaver' }, tier: 3, mods: { physDmg: 0.5, critChance: 0.22, critMult: 0.8, maxHp: 40 }, fx: { siphon: 1.2, ward: 7 },
    desc: { th: 'ฟื้น HP 1.2 ต่อการกำจัด (ไม่เกิน 0.8%/วิ) และโล่กันดาเมจชาร์จทุก 7 วิ', en: 'Restore 1.2 HP per kill (max 0.8%/s); ward recharges every 7s' },
  },
  { id: 'starforged_aegis', name: { th: 'โล่หลอมดาว', en: 'Starforged Aegis' }, tier: 3, mods: { magicDmg: 0.5, cooldown: -0.22, armor: 7, area: 0.4 } },
  {
    id: 'pilgrim_soul', name: { th: 'วิญญาณผู้จาริก', en: 'Pilgrim Soul' }, tier: 3, mods: { maxHp: 90, regen: 1.9, speed: 0.28, pickup: 1.2, xpGain: 0.2 }, fx: { dashHaste: 0.4 },
    desc: { th: 'พุ่งหลบแล้วเดินเร็วขึ้น 40% นาน 1.2 วิ', en: 'Dashing grants +40% move speed for 1.2s' },
  },
  {
    id: 'pestilent_throne', name: { th: 'บัลลังก์โรคร้าย', en: 'Pestilent Throne' }, tier: 3, mods: {}, fx: { venom: 1, corpseBlast: 0.35, plague: 1, minions: 3, minionDmg: 0.9 },
    desc: { th: 'กายภาพติดพิษ ศัตรูระเบิด 35% พิษแพร่ต่อ ลูกสมุน +3 และแรงขึ้น 90%', en: 'Physical hits poison, 35% corpse blast, contagion, +3 minions dealing +90%' },
  },
  {
    id: 'ferryman_bell', name: { th: 'ระฆังคนเรือ', en: 'Ferryman’s Bell' }, tier: 3, mods: { critChance: 0.12 }, fx: { dashCd: -0.55, dashDmg: 120, dashStun: 0.5, ultCd: -0.5, coinGain: 1.2, discount: 0.4, hoard: 0.4 },
    desc: { th: 'ดาเมจ +1% ต่อ 15 เหรียญที่ถือ (สูงสุด +40%) พุ่งหลบ −55% ท่าไม้ตาย −50% พุ่งผ่านแรงมากและพุ่งจบแล้วศัตรูรอบตัวหยุดนิ่ง 0.5 วิ เหรียญ +120% ร้านถูกลง 40%', en: '+1% damage per 15 coins held (max +40%). Dash −55%, ability −50%, heavy dash strike that stuns on landing, +120% coins, prices −40%' },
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
  { a: 'grave_bell', b: 'marrow_charm', result: 'lich_crown' },
  { a: 'coin_purse', b: 'lucky_die', result: 'merchant_seal' },
  // ── วัตถุโบราณ
  { a: 'reapers_edge', b: 'ghoul_mantle', result: 'nightreaver' },
  { a: 'astral_prism', b: 'bulwark_sigil', result: 'starforged_aegis' },
  { a: 'barrow_heart', b: 'wanderer_cloak', result: 'pilgrim_soul' },
  { a: 'plague_censer', b: 'lich_crown', result: 'pestilent_throne' },
  { a: 'phantom_chime', b: 'merchant_seal', result: 'ferryman_bell' },
];

export const ITEM_MAP: Record<string, ItemDef> = Object.fromEntries([...BASE_ITEMS, ...COMBINED_ITEMS, ...RELIC_ITEMS].map((i) => [i.id, i]));

/** สูตรที่ใช้ไอเทมนี้เป็นวัตถุดิบ (ไอเทมหนึ่งชิ้นเป็นวัตถุดิบได้สูตรเดียว — เส้นทางผสมจึงเป็นสายเดียว) */
export function recipeFor(itemId: string): Recipe | undefined {
  return RECIPES.find((r) => r.a === itemId || r.b === itemId);
}

/** สูตรที่ผสมออกมาเป็นไอเทมนี้ */
export function recipeOf(itemId: string): Recipe | undefined {
  return RECIPES.find((r) => r.result === itemId);
}

/** ไอเทมพื้นฐานทั้งหมดที่ถูกผสมอยู่ในไอเทมนี้ (ไอเทมพื้นฐาน = ตัวมันเอง) */
export function baseParts(itemId: string): string[] {
  const r = recipeOf(itemId);
  return r ? [...baseParts(r.a), ...baseParts(r.b)] : [itemId];
}

/** ไอเทมที่ถืออยู่ "มี" วัตถุดิบนี้หรือไม่ (นับร่างผสมทุกขั้นที่ใช้มันด้วย) — ใช้กับไอเทมคู่ปลุกพลังและเส้นทางผสม */
export function holdsItem(items: readonly string[], id: string): boolean {
  return items.some((it) => it === id || baseParts(it).includes(id));
}

/** เส้นทางผสมจากไอเทมนี้ขึ้นไปจนสุดสาย เช่น หินลับคม → คมเคียวมรณะ → ดาบราตรีกาล */
export function buildPath(itemId: string): Recipe[] {
  const out: Recipe[] = [];
  let cur = recipeFor(itemId);
  while (cur) {
    out.push(cur);
    cur = recipeFor(cur.result);
  }
  return out;
}

/** ราคาขายคืนให้พ่อค้า */
export const SELL_PRICE: Record<1 | 2 | 3, number> = { 1: 25, 2: 60, 3: 140 };
