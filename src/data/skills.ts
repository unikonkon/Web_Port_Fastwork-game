import type { DamageType, Element, L } from '../core/types';

/**
 * สกิลทั้งหมดของเกม (data-driven) — เพิ่มสกิลใหม่ได้โดยเพิ่ม entry
 * ถ้าใช้ behaviour ที่มีอยู่แล้ว ไม่ต้องแก้โค้ดเลย
 */
export type SkillBehaviour =
  | 'bolt' // ยิงเข้าหาศัตรูที่ใกล้ที่สุด
  | 'fan' // ยิงกระจายตามทิศที่หัน
  | 'lance' // หอกทะลุ
  | 'boomerang' // ออกไปแล้วกลับมา
  | 'homing' // ไล่ตามเป้า
  | 'chain' // สายฟ้ากระโดด
  | 'orbit' // หมุนรอบตัว
  | 'aura' // ดาเมจรอบตัวต่อเนื่อง
  | 'nova' // คลื่นระเบิดรอบตัว
  | 'smite'; // ฟ้าผ่าจุดสุ่ม

export interface SkillStats {
  damage: number;
  cooldown: number; // วินาที (orbit/aura = ช่วงห่างการโดนซ้ำ)
  count: number;
  area: number; // ตัวคูณขนาด
  pierce: number; // จำนวนทะลุ / จำนวนกระโดด (chain)
  speed: number; // px/s หรือ rad/s (orbit)
  duration: number; // อายุกระสุน (วินาที)
}

export interface SkillEvoFlags {
  backFan?: boolean; // fan: ยิงด้านหลังด้วย
  slow?: number; // aura: ทำให้ช้า (0..1)
  doublePulse?: boolean; // nova: ระเบิด 2 ครั้ง
}

export interface SkillDef {
  id: string;
  name: L;
  desc: L;
  evoName: L;
  evoDesc: L;
  color: number;
  dmgType: DamageType;
  kind: 'projectile' | 'other';
  behaviour: SkillBehaviour;
  /** ธาตุ (ไม่มี = กายภาพล้วน ไม่ติดสถานะ) */
  element?: Element;
  /** ไอเทมคู่: ถือไอเทมนี้ (หรือร่างผสมของมัน) แล้วสกิลถึงเลเวลเต็ม จะปลุกพลังเองโดยไม่ใช้แก่นวิญญาณ */
  catalyst: string;
  levels: SkillStats[]; // 5 เลเวล
  evolved: SkillStats;
  evoFlags?: SkillEvoFlags;
}

/** สร้างตาราง 5 เลเวลจากค่าเริ่มต้น + ส่วนต่างแต่ละเลเวล (สะสม) */
function lv(base: SkillStats, diffs: Partial<SkillStats>[], evo: Partial<SkillStats>) {
  const levels: SkillStats[] = [base];
  for (const d of diffs) levels.push({ ...levels[levels.length - 1], ...d });
  return { levels, evolved: { ...levels[levels.length - 1], ...evo } };
}

const S = (
  damage: number,
  cooldown: number,
  count: number,
  area: number,
  pierce: number,
  speed: number,
  duration: number,
): SkillStats => ({ damage, cooldown, count, area, pierce, speed, duration });

export const SKILLS: SkillDef[] = [
  // ───────────── สายยิง (projectile) ─────────────
  {
    id: 'arcane_bolt',
    element: 'fire',
    catalyst: 'focus_gem',
    name: { th: 'ลูกไฟดวงดาว', en: 'Star Bolt' },
    desc: { th: 'ยิงลูกพลังเวทใส่ศัตรูที่ใกล้ที่สุด', en: 'Fires a magic bolt at the nearest enemy' },
    evoName: { th: 'ห่าฝนดาวตก', en: 'Starfall Barrage' },
    evoDesc: { th: 'ยิงรัวลูกดาวจำนวนมาก ทะลุศัตรู', en: 'A barrage of piercing star bolts' },
    color: 0x7fd8ff,
    dmgType: 'magic',
    kind: 'projectile',
    behaviour: 'bolt',
    ...lv(S(10, 1.1, 1, 1, 0, 430, 1.6), [{ damage: 12, cooldown: 1.0 }, { damage: 14, count: 2 }, { damage: 16, cooldown: 0.9, pierce: 1 }, { damage: 20, count: 3, cooldown: 0.85 }], {
      damage: 26,
      count: 5,
      cooldown: 0.7,
      pierce: 2,
      area: 1.3,
    }),
  },
  {
    id: 'daggers',
    catalyst: 'keen_eye',
    name: { th: 'มีดบินเงา', en: 'Shadow Knives' },
    desc: { th: 'ขว้างมีดกระจายไปทางที่หัน', en: 'Throws a fan of knives where you face' },
    evoName: { th: 'พันคมมีด', en: 'Thousand Cuts' },
    evoDesc: { th: 'มีดพุ่งทั้งด้านหน้าและหลัง ทะลุศัตรู', en: 'Knives fly both ways and pierce' },
    color: 0xd9dde3,
    dmgType: 'phys',
    kind: 'projectile',
    behaviour: 'fan',
    ...lv(S(7, 0.9, 2, 1, 0, 560, 0.8), [{ count: 3 }, { damage: 9 }, { count: 4, pierce: 1 }, { damage: 12, cooldown: 0.75 }], {
      damage: 14,
      count: 6,
      cooldown: 0.55,
      pierce: 2,
    }),
    evoFlags: { backFan: true },
  },
  {
    id: 'spirit_lance',
    element: 'frost',
    catalyst: 'old_tome',
    name: { th: 'หอกวิญญาณ', en: 'Spirit Lance' },
    desc: { th: 'พุ่งหอกเวททะลุศัตรูเป็นแนวยาว', en: 'Hurls a piercing lance of spirit energy' },
    evoName: { th: 'หอกปีศาจไร้ขอบเขต', en: 'Wraith Spear' },
    evoDesc: { th: 'ทะลุไม่จำกัด หอกใหญ่ขึ้นมาก', en: 'Unlimited pierce, huge lances' },
    color: 0xc38bff,
    dmgType: 'magic',
    kind: 'projectile',
    behaviour: 'lance',
    ...lv(S(22, 2.2, 1, 1, 4, 700, 0.9), [{ damage: 28 }, { count: 2 }, { damage: 34, pierce: 8 }, { count: 3, cooldown: 1.8 }], {
      damage: 50,
      pierce: 999,
      area: 1.8,
      cooldown: 1.5,
    }),
  },
  {
    id: 'bone_scythe',
    catalyst: 'whetstone',
    name: { th: 'เคียวกระดูก', en: 'Bone Scythe' },
    desc: { th: 'เหวี่ยงเคียวออกไปแล้วหมุนกลับมา', en: 'A scythe that flies out and returns' },
    evoName: { th: 'เก็บเกี่ยววิญญาณ', en: 'Grim Harvest' },
    evoDesc: { th: 'เคียวยักษ์หลายเล่มกวาดรอบทิศ', en: 'Many giant scythes sweep all around' },
    color: 0xe8e0c8,
    dmgType: 'phys',
    kind: 'projectile',
    behaviour: 'boomerang',
    ...lv(S(16, 2.4, 1, 1, 999, 380, 1.4), [{ damage: 20 }, { count: 2 }, { damage: 24, area: 1.25 }, { count: 3, cooldown: 2.0 }], {
      damage: 32,
      count: 5,
      area: 1.6,
      cooldown: 1.6,
    }),
  },
  {
    id: 'grave_wisps',
    element: 'fire',
    catalyst: 'lodestone',
    name: { th: 'ดวงไฟผี', en: 'Grave Wisps' },
    desc: { th: 'ปล่อยดวงไฟที่ไล่ตามศัตรูเอง', en: 'Releases wisps that seek enemies' },
    evoName: { th: 'กองทัพดวงไฟ', en: 'Wisp Legion' },
    evoDesc: { th: 'ดวงไฟจำนวนมาก ทะลุได้ 1 ครั้ง', en: 'A swarm of wisps that pierce once' },
    color: 0x8dff9a,
    dmgType: 'magic',
    kind: 'projectile',
    behaviour: 'homing',
    ...lv(S(9, 1.6, 2, 1, 0, 260, 3), [{ count: 3 }, { damage: 12 }, { count: 4, cooldown: 1.4 }, { damage: 15, count: 5 }], {
      damage: 18,
      count: 8,
      pierce: 1,
      cooldown: 1.1,
    }),
  },
  {
    id: 'storm_chain',
    element: 'shock',
    catalyst: 'hourglass',
    name: { th: 'สายฟ้าโซ่', en: 'Chain Storm' },
    desc: { th: 'สายฟ้ากระโดดไปหาศัตรูหลายตัว', en: 'Lightning that jumps between enemies' },
    evoName: { th: 'ใยพายุ', en: 'Tempest Web' },
    evoDesc: { th: 'สายฟ้าหลายสายกระโดดไม่หยุด', en: 'Many bolts that keep jumping' },
    color: 0xfff27a,
    dmgType: 'magic',
    kind: 'projectile',
    behaviour: 'chain',
    ...lv(S(14, 1.8, 1, 1, 3, 0, 0), [{ pierce: 4 }, { damage: 18 }, { count: 2 }, { damage: 22, pierce: 6, cooldown: 1.5 }], {
      damage: 28,
      count: 3,
      pierce: 10,
      cooldown: 1.2,
    }),
  },
  // ───────────── สายอื่น (other) ─────────────
  {
    id: 'skull_orbit',
    catalyst: 'ward_stone',
    name: { th: 'หัวกะโหลกวนรอบ', en: 'Orbiting Skulls' },
    desc: { th: 'หัวกะโหลกหมุนรอบตัวชนศัตรู', en: 'Skulls circle you and strike foes' },
    evoName: { th: 'วงแหวนกระดูก', en: 'Ossuary Halo' },
    evoDesc: { th: 'กะโหลก 6 ลูก วงกว้างและแรงขึ้น', en: 'Six skulls in a wide, deadly ring' },
    color: 0xf2ead2,
    dmgType: 'phys',
    kind: 'other',
    behaviour: 'orbit',
    ...lv(S(8, 0.5, 2, 1, 0, 3.2, 0), [{ count: 3 }, { damage: 11, area: 1.15 }, { count: 4 }, { damage: 14, speed: 4 }], {
      damage: 20,
      count: 6,
      area: 1.4,
    }),
  },
  {
    id: 'blight_aura',
    element: 'poison',
    catalyst: 'grave_moss',
    name: { th: 'ไอพิษสุสาน', en: 'Blight Aura' },
    desc: { th: 'ไอพิษรอบตัวทำดาเมจต่อเนื่อง', en: 'A toxic aura that damages nearby foes' },
    evoName: { th: 'ทุ่งโรคระบาด', en: 'Plague Field' },
    evoDesc: { th: 'วงพิษกว้างมาก และทำให้ศัตรูช้าลง', en: 'A vast aura that also slows' },
    color: 0x9be36b,
    dmgType: 'magic',
    kind: 'other',
    behaviour: 'aura',
    ...lv(S(5, 0.5, 1, 1, 0, 0, 0), [{ area: 1.15 }, { damage: 7 }, { area: 1.3 }, { damage: 10, cooldown: 0.4 }], {
      damage: 14,
      area: 1.7,
    }),
    evoFlags: { slow: 0.4 },
  },
  {
    id: 'soul_nova',
    element: 'frost',
    catalyst: 'vital_charm',
    name: { th: 'คลื่นวิญญาณ', en: 'Soul Nova' },
    desc: { th: 'ปล่อยคลื่นระเบิดรอบตัวเป็นระยะ', en: 'Periodically releases a ring blast' },
    evoName: { th: 'บทเพลงส่งวิญญาณ', en: 'Requiem Pulse' },
    evoDesc: { th: 'ระเบิดซ้อน 2 ชั้น กว้างและแรงมาก', en: 'Double blast with huge radius' },
    color: 0x6fb6ff,
    dmgType: 'magic',
    kind: 'other',
    behaviour: 'nova',
    ...lv(S(20, 3.5, 1, 1, 0, 0, 0), [{ damage: 26 }, { area: 1.2 }, { damage: 32, cooldown: 3.0 }, { damage: 40, area: 1.4 }], {
      damage: 55,
      area: 1.7,
      cooldown: 2.4,
    }),
    evoFlags: { doublePulse: true },
  },
  {
    id: 'holy_smite',
    element: 'shock',
    catalyst: 'swift_boots',
    name: { th: 'อสนีพิพากษา', en: 'Holy Smite' },
    desc: { th: 'ฟ้าผ่าลงใส่ศัตรูแบบสุ่มบนจอ', en: 'Lightning strikes random enemies' },
    evoName: { th: 'วันพิพากษา', en: 'Judgement' },
    evoDesc: { th: 'ฟ้าผ่าพร้อมกัน 6 จุด', en: 'Six strikes at once' },
    color: 0xfff6c0,
    dmgType: 'magic',
    kind: 'other',
    behaviour: 'smite',
    ...lv(S(24, 2.6, 1, 1, 0, 0, 0), [{ count: 2 }, { damage: 32 }, { count: 3, area: 1.2 }, { damage: 40, cooldown: 2.2 }], {
      damage: 55,
      count: 6,
      area: 1.5,
      cooldown: 1.8,
    }),
  },
];

export const SKILL_MAP: Record<string, SkillDef> = Object.fromEntries(SKILLS.map((s) => [s.id, s]));

/** อธิบายวิธีเล็ง/การทำงานของแต่ละแบบ (หน้าเลือกฮีโร่) */
export const BEHAVIOUR_INFO: Record<SkillBehaviour, L> = {
  bolt: {
    th: 'เล็งศัตรูที่ใกล้ที่สุดอัตโนมัติ (ระยะ 460) ถ้ามีหลายนัดจะแยกยิงหลายเป้า',
    en: 'Auto-aims at the nearest enemies (range 460); extra bolts pick extra targets',
  },
  fan: {
    th: 'กระจายเป็นรูปพัดไปทางที่ฮีโร่หัน/เดิน จึงต้องหันหน้าเข้าหาศัตรู',
    en: 'Throws a fan toward where you face/walk — point yourself at the enemies',
  },
  lance: {
    th: 'พุ่งใส่ตัวที่ใกล้ที่สุด ทะลุศัตรูที่เรียงเป็นแนวยาว',
    en: 'Fires at the nearest enemy and pierces everything in a line',
  },
  boomerang: {
    th: 'เหวี่ยงออกไปแล้วหมุนกลับหาฮีโร่ โดนได้ทั้งขาไปและขากลับ ทะลุไม่จำกัด',
    en: 'Flies out and spins back to you, hitting on the way out and back; unlimited pierce',
  },
  homing: {
    th: 'ปล่อยออกรอบตัวแล้วเลี้ยวไล่ตามเป้าเอง ไม่ต้องเล็ง',
    en: 'Released around you, then steers into enemies on its own',
  },
  chain: {
    th: 'ฟาดตัวที่ใกล้ที่สุดทันที แล้วกระโดดต่อไปตัวถัดไป (ค่าทะลุ = จำนวนครั้งที่กระโดด)',
    en: 'Instantly strikes the nearest enemy, then jumps onward (pierce = number of jumps)',
  },
  orbit: {
    th: 'หมุนวนรอบตัวตลอดเวลา ชนศัตรูที่เข้าใกล้ (คูลดาวน์ = ช่วงห่างการโดนตัวเดิมซ้ำ)',
    en: 'Constantly circles you, striking enemies that get close (cooldown = re-hit delay)',
  },
  aura: {
    th: 'วงพิษรอบตัว ทำดาเมจทุกตัวที่อยู่ในวงเป็นจังหวะ',
    en: 'A toxic ring around you that damages everything inside on each tick',
  },
  nova: {
    th: 'ระเบิดเป็นวงรอบตัวเป็นระยะ และผลักศัตรูถอยออกไป',
    en: 'Periodically blasts a ring around you and knocks enemies back',
  },
  smite: {
    th: 'ฟ้าผ่าลงศัตรูแบบสุ่มบนจอ แล้วระเบิดเป็นวงเล็ก',
    en: 'Lightning strikes random on-screen enemies with a small blast',
  },
};
