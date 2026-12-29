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
  | 'smite' // ฟ้าผ่าจุดสุ่ม
  | 'minion' // ลูกสมุนเดินไล่ตีศัตรูใกล้ตัว
  | 'familiar' // ภูตลอยข้างตัว ยิงศัตรูเอง
  | 'totem' // ปักเสาที่ยืนอยู่ ปล่อยคลื่นรอบเสา
  | 'trail' // ทิ้งทางเพลิงตามรอยเท้า
  | 'sweep' // ฟันเป็นวงโค้งด้านหน้า
  | 'mine' // วางกับดัก ระเบิดเมื่อศัตรูเข้าใกล้
  | 'vortex' // ระฆังลอยกลางฝูง ดูดศัตรูเข้าหาแล้วระเบิดปิดท้าย
  | 'echo' // ทิ้งร่างเงาไว้ตรงที่ยืน (และตอนพุ่งหลบ) เงาฟันเป็นวงหลังหน่วงครู่หนึ่ง
  | 'toss' // ดีดเหรียญเด้งต่อระหว่างศัตรู แรงขึ้นตามเหรียญที่ถือ
  | 'dice'; // ทอยลูกเต๋าไประเบิดกลางฝูง แต้มกำหนดดาเมจ ธาตุสุ่มทุกครั้ง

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
  /** projectile = ได้กระสุนเพิ่มจากค่าพลัง, summon = ได้ลูกสมุนเพิ่มจากไอเทมสายอัญเชิญ */
  kind: 'projectile' | 'other' | 'summon';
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
    desc: { th: 'ฟ้าผ่าใส่ศัตรูรอบตัวแบบสุ่ม', en: 'Lightning strikes random nearby enemies' },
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
  // ───────────── สายอัญเชิญ (summon) ─────────────
  {
    id: 'bone_servant',
    catalyst: 'grave_bell',
    name: { th: 'ศพรับใช้', en: 'Bone Servants' },
    desc: { th: 'ปลุกศพรับใช้เดินไล่ฟันศัตรูรอบตัว', en: 'Raises servants that hunt enemies near you' },
    evoName: { th: 'กองพันสุสาน', en: 'Grave Legion' },
    evoDesc: { th: 'ศพรับใช้ตัวใหญ่จำนวนมาก ตีแรงและผลักศัตรู', en: 'A legion of large servants that hit hard and knock back' },
    color: 0x9ff5dd,
    dmgType: 'phys',
    kind: 'summon',
    behaviour: 'minion',
    // count = จำนวนลูกสมุน, cooldown = ช่วงห่างการฟัน, speed = ความเร็วเดิน
    ...lv(S(9, 0.9, 2, 1, 0, 185, 0), [{ damage: 12 }, { count: 3 }, { damage: 15, cooldown: 0.8 }, { count: 4, damage: 18 }], {
      damage: 26,
      count: 6,
      area: 1.35,
      cooldown: 0.65,
    }),
  },
  {
    id: 'frost_sprite',
    element: 'frost',
    catalyst: 'marrow_charm',
    name: { th: 'ภูตเหมันต์', en: 'Frost Sprites' },
    desc: { th: 'ภูตน้ำแข็งลอยข้างตัว ยิงศัตรูที่ใกล้ที่สุดเอง', en: 'Ice sprites float beside you and shoot the nearest enemy' },
    evoName: { th: 'ราชสำนักเหมันต์', en: 'Winter Court' },
    evoDesc: { th: 'ภูต 4 ตน ยิงถี่และทะลุศัตรู', en: 'Four sprites firing fast, piercing shots' },
    color: 0x9fe8ff,
    dmgType: 'magic',
    kind: 'summon',
    behaviour: 'familiar',
    ...lv(S(11, 1.5, 1, 1, 0, 420, 1.4), [{ damage: 14 }, { count: 2 }, { damage: 17, cooldown: 1.3 }, { damage: 21, pierce: 1 }], {
      damage: 28,
      count: 4,
      cooldown: 0.9,
      pierce: 2,
    }),
  },
  {
    id: 'storm_totem',
    element: 'shock',
    catalyst: 'bone_ward',
    name: { th: 'เสาอสนี', en: 'Storm Totem' },
    desc: { th: 'ปักเสาไว้ตรงที่ยืน เสาช็อตศัตรูรอบตัวมันเป็นจังหวะ', en: 'Plants a totem where you stand that shocks enemies around it' },
    evoName: { th: 'ป่าเสาพายุ', en: 'Thunder Grove' },
    evoDesc: { th: 'ปักทีละ 3 เสา วงกว้างและอยู่นานขึ้น', en: 'Three totems at once, wider and longer-lasting' },
    color: 0xfff27a,
    dmgType: 'magic',
    kind: 'summon',
    behaviour: 'totem',
    // cooldown = ช่วงห่างการปัก, duration = อายุเสา, count = จำนวนเสาต่อครั้ง
    ...lv(S(9, 6.5, 1, 1, 0, 0, 5), [{ damage: 12 }, { area: 1.2, duration: 6 }, { damage: 15, cooldown: 5.8 }, { count: 2, damage: 18 }], {
      damage: 24,
      count: 3,
      area: 1.5,
      duration: 8,
      cooldown: 5,
    }),
  },
  // ───────────── สายพื้นที่ (other) ─────────────
  {
    id: 'ember_trail',
    element: 'fire',
    catalyst: 'blood_vial',
    name: { th: 'ทางเพลิง', en: 'Ember Trail' },
    desc: { th: 'เดินแล้วทิ้งกองไฟไว้ตามรอยเท้า เผาศัตรูที่เดินตาม', en: 'Leaves burning ground behind you as you move' },
    evoName: { th: 'ทางนรก', en: 'Hellpath' },
    evoDesc: { th: 'กองไฟใหญ่ อยู่นาน และระเบิดเมื่อมอด', en: 'Huge, long-lasting fires that burst when they die out' },
    color: 0xff8a3c,
    dmgType: 'magic',
    kind: 'other',
    behaviour: 'trail',
    // cooldown = ช่วงห่างการโดนซ้ำ, duration = อายุกองไฟ
    ...lv(S(6, 0.5, 1, 1, 0, 0, 2.2), [{ damage: 8 }, { duration: 2.8, area: 1.15 }, { damage: 11 }, { damage: 14, duration: 3.4, area: 1.3 }], {
      damage: 20,
      area: 1.6,
      duration: 4.5,
    }),
  },
  {
    id: 'grave_cleaver',
    catalyst: 'venom_vial',
    name: { th: 'มีดสับสุสาน', en: 'Grave Cleaver' },
    desc: { th: 'ฟันเป็นวงโค้งกว้างไปทางที่หัน ผลักศัตรูถอย', en: 'A wide cleaving arc where you face that knocks enemies back' },
    evoName: { th: 'พายุมีดสับ', en: 'Butcher’s Whirl' },
    evoDesc: { th: 'หมุนฟันรอบตัว 2 รอบ วงกว้างมาก', en: 'Two full spins with a huge reach' },
    color: 0xe8e0c8,
    dmgType: 'phys',
    kind: 'other',
    behaviour: 'sweep',
    ...lv(S(20, 1.7, 1, 1, 0, 0, 0), [{ damage: 26 }, { area: 1.2 }, { damage: 32, cooldown: 1.5 }, { damage: 40, area: 1.35 }], {
      damage: 52,
      area: 1.7,
      cooldown: 1.2,
    }),
    evoFlags: { doublePulse: true },
  },
  {
    id: 'plague_mine',
    element: 'poison',
    catalyst: 'corpse_fuse',
    name: { th: 'กับดักหมอกพิษ', en: 'Plague Mines' },
    desc: { th: 'วางกับดักรอบตัว ระเบิดพิษเมื่อศัตรูเข้าใกล้', en: 'Drops mines around you that burst into poison when enemies approach' },
    evoName: { th: 'ทุ่งกับดักมรณะ', en: 'Killing Field' },
    evoDesc: { th: 'วางทีละ 5 ลูก ระเบิดวงกว้าง', en: 'Five mines at a time with a wide blast' },
    color: 0x9be36b,
    dmgType: 'magic',
    kind: 'other',
    behaviour: 'mine',
    // duration = อายุกับดัก
    ...lv(S(26, 3.2, 2, 1, 0, 0, 9), [{ damage: 32 }, { count: 3 }, { damage: 40, area: 1.2 }, { damage: 48, cooldown: 2.8 }], {
      damage: 62,
      count: 5,
      area: 1.5,
      cooldown: 2.3,
    }),
  },
  // ───────────── ชุดที่ 4: ควบคุมฝูง / ผูกกับการพุ่ง / เหรียญ / เสี่ยงดวง ─────────────
  {
    id: 'hollow_bell',
    catalyst: 'echo_bell',
    name: { th: 'ระฆังกลืนวิญญาณ', en: 'Hollow Bell' },
    desc: { th: 'ระฆังลอยกลางฝูง ดูดศัตรูเข้าหาและตีเป็นจังหวะ แล้วระเบิดเสียงสุดท้าย 4 เท่า', en: 'A bell hangs over the pack, dragging enemies in and tolling, then ends with a 4× final toll' },
    evoName: { th: 'ระฆังสิ้นเสียง', en: 'Last Knell' },
    evoDesc: { th: 'ระฆังหลายใบ วงกว้างขึ้นมาก เสียงสุดท้ายทำให้หยุดนิ่ง 1 วิ', en: 'More and far wider bells; the final toll stuns for 1s' },
    color: 0xc9a3ff,
    dmgType: 'magic',
    kind: 'other',
    behaviour: 'vortex',
    // damage = ต่อจังหวะ (ทุก 0.4 วิ), duration = อายุระฆัง, count = จำนวนระฆังต่อครั้ง
    ...lv(S(6, 6.5, 1, 1, 0, 0, 2.2), [{ damage: 8 }, { area: 1.2, duration: 2.6 }, { damage: 11, cooldown: 5.8 }, { count: 2, damage: 13 }], {
      damage: 15,
      count: 3,
      area: 1.5,
      duration: 3,
      cooldown: 4.8,
    }),
  },
  {
    id: 'afterimage',
    catalyst: 'shade_feather',
    name: { th: 'ร่างเงา', en: 'Afterimage' },
    desc: { th: 'ทิ้งร่างเงาไว้ตรงที่ยืน เงาฟันเป็นวงหลังครู่หนึ่ง — พุ่งหลบทุกครั้งทิ้งเงาเพิ่มอีก 1 ร่าง', en: 'Leaves a shade where you stand that slashes around itself a moment later — every dash leaves one more' },
    evoName: { th: 'เงาซ้อนเงา', en: 'Shadow Host' },
    evoDesc: { th: 'เงาหลายร่าง วงฟันกว้างขึ้น และฟันสองครั้ง', en: 'More shades with a wider reach that slash twice' },
    color: 0xa78bfa,
    dmgType: 'phys',
    kind: 'other',
    behaviour: 'echo',
    // duration = เวลาหน่วงก่อนเงาฟัน, count = จำนวนเงาต่อครั้ง (ทิ้งห่างกัน 0.22 วิ ตามทางที่เดิน)
    ...lv(S(18, 2.6, 1, 1, 0, 0, 0.7), [{ damage: 23 }, { count: 2 }, { damage: 29, area: 1.2 }, { damage: 36, cooldown: 2.0 }], {
      damage: 48,
      count: 3,
      area: 1.5,
      cooldown: 1.6,
    }),
    evoFlags: { doublePulse: true },
  },
  {
    id: 'soul_toll',
    catalyst: 'coin_purse',
    name: { th: 'เหรียญส่งวิญญาณ', en: 'Soul Toll' },
    desc: { th: 'ดีดเหรียญเด้งต่อระหว่างศัตรู ดาเมจ +1% ต่อเหรียญที่ถือ 8 เหรียญ (สูงสุด +60%) กำจัดแล้วมีโอกาส 3% ดรอปเหรียญ', en: 'Flicks coins that bounce between enemies. +1% damage per 8 coins held (up to +60%); kills have a 3% chance to drop a coin' },
    evoName: { th: 'บรรณาการมรณะ', en: 'Death\'s Due' },
    evoDesc: { th: 'เหรียญมากขึ้น เด้งมากขึ้น โอกาสดรอปเหรียญเป็น 6%', en: 'More coins and bounces; the coin drop chance becomes 6%' },
    color: 0xfee761,
    dmgType: 'phys',
    kind: 'projectile',
    behaviour: 'toss',
    // pierce = จำนวนครั้งที่เด้ง
    ...lv(S(10, 1.5, 1, 1, 2, 400, 1.2), [{ damage: 13 }, { count: 2 }, { damage: 15, pierce: 3 }, { damage: 18, cooldown: 1.25 }], {
      damage: 23,
      count: 4,
      pierce: 5,
      cooldown: 1.0,
    }),
  },
  {
    id: 'bone_dice',
    catalyst: 'lucky_die',
    name: { th: 'ลูกเต๋ากระดูก', en: 'Bone Dice' },
    desc: { th: 'ทอยลูกเต๋าไประเบิดกลางฝูง แต้ม 1–6 ให้ดาเมจ 75–200% ออก 6 ทำให้หยุดนิ่ง 1 วิ ธาตุสุ่มใหม่ทุกครั้งที่ทอย', en: 'Throws a die that bursts among enemies. A roll of 1–6 deals 75–200% damage, a 6 stuns for 1s, and every throw rolls a random element' },
    evoName: { th: 'ลูกเต๋าต้องสาป', en: 'Fated Dice' },
    evoDesc: { th: 'ลูกเต๋ามากขึ้น วงกว้างขึ้น ทอยสองครั้งแล้วใช้แต้มที่สูงกว่า', en: 'More dice and wider blasts; rolls twice and keeps the higher' },
    color: 0xf2e6cf,
    dmgType: 'magic',
    kind: 'projectile',
    behaviour: 'dice',
    ...lv(S(16, 2.4, 1, 1, 0, 0, 0), [{ damage: 20 }, { area: 1.2 }, { count: 2 }, { damage: 26, cooldown: 2.0 }], {
      damage: 34,
      count: 3,
      area: 1.5,
      cooldown: 1.6,
    }),
  },
];

export const SKILL_MAP: Record<string, SkillDef> = Object.fromEntries(SKILLS.map((s) => [s.id, s]));

/** อธิบายวิธีเล็ง/การทำงานของแต่ละแบบ (หน้าเลือกฮีโร่) */
export const BEHAVIOUR_INFO: Record<SkillBehaviour, L> = {
  bolt: {
    th: 'เล็งศัตรูที่ใกล้ที่สุดอัตโนมัติ (ระยะ 340) ถ้ามีหลายนัดจะแยกยิงหลายเป้า',
    en: 'Auto-aims at the nearest enemies (range 340); extra bolts pick extra targets',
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
    th: 'ฟ้าผ่าลงศัตรูแบบสุ่มในระยะ 340 แล้วระเบิดเป็นวงเล็ก',
    en: 'Lightning strikes random enemies within range 340 with a small blast',
  },
  minion: {
    th: 'ลูกสมุนเดินตามตัว ไล่ฟันศัตรูที่เข้ามาในระยะ ศัตรูทำร้ายลูกสมุนไม่ได้ (คูลดาวน์ = ช่วงห่างการฟัน)',
    en: 'Minions follow you and attack enemies in range; they cannot be hurt (cooldown = time between strikes)',
  },
  familiar: {
    th: 'ภูตลอยตามตัว เล็งและยิงศัตรูที่ใกล้ที่สุดเอง ไม่ได้กระสุนเพิ่มจากค่าพลัง แต่ได้จากไอเทมสายอัญเชิญ',
    en: 'Sprites hover beside you and auto-fire; they gain from summon items, not from bonus projectiles',
  },
  totem: {
    th: 'เสาอยู่กับที่ ช็อตทุกตัวในวงรอบเสาเป็นจังหวะ — ปักแล้วล่อศัตรูเข้ามา',
    en: 'A stationary totem that shocks everything around it — plant it, then lure enemies in',
  },
  trail: {
    th: 'กองไฟเกิดเฉพาะตอนเดิน ต้องเดินวนให้ศัตรูเหยียบ (คูลดาวน์ = ช่วงห่างการโดนซ้ำ)',
    en: 'Fires only appear while you move — kite enemies through them (cooldown = re-hit delay)',
  },
  sweep: {
    th: 'ฟันระยะประชิดเป็นวงโค้งไปทางที่ฮีโร่หัน โดนทุกตัวในวง',
    en: 'A close-range arc toward where you face that hits everything inside',
  },
  mine: {
    th: 'กับดักวางรอบตัวและรอจนศัตรูเข้ามาใกล้จึงระเบิดเป็นวง',
    en: 'Mines land around you and wait for enemies to come close before bursting',
  },
  vortex: {
    th: 'ระฆังไปลอยตรงจุดที่ศัตรูหนาแน่นที่สุดในระยะ ดูดตัวธรรมดาเข้าหา (อีลิตและบอสไม่ถูกดูด) ใช้รวมฝูงให้สกิลพื้นที่',
    en: 'The bell hangs over the densest group in range and drags normal enemies in (not elites or bosses) — bunch them up for your area skills',
  },
  echo: {
    th: 'เงาเกิดตรงที่ฮีโร่ยืนตอนนั้น แล้วฟันรอบตัวมันเอง — เดินนำให้ศัตรูที่ไล่ตามวิ่งเข้าวง และพุ่งหลบเพื่อทิ้งเงาเพิ่ม',
    en: 'Shades appear where you stand and slash around themselves — lead chasers through them and dash to leave more',
  },
  toss: {
    th: 'เล็งศัตรูที่ใกล้ที่สุด โดนแล้วเด้งไปหาตัวถัดไป (ค่าทะลุ = จำนวนครั้งที่เด้ง) ยิ่งเก็บเหรียญไว้ไม่ใช้ยิ่งแรง',
    en: 'Aims at the nearest enemies and bounces onward on hit (pierce = number of bounces); the more coins you keep, the harder it hits',
  },
  dice: {
    th: 'โยนโค้งไปตกที่ศัตรูใกล้ตัว ใช้เวลาลอย 0.4 วิ แล้วระเบิดเป็นวง ธาตุที่สุ่มได้ไม่นับเป็นแหล่งธาตุของบิลด์',
    en: 'Lobbed at nearby enemies, landing after 0.4s and bursting in an area; its random element does not count as an element source',
  },
};

/** ป้ายประเภทสกิล (key ใน i18n/strings.ts) */
export const KIND_KEY = { projectile: 'projectileKind', other: 'otherKind', summon: 'summonKind' } as const;
