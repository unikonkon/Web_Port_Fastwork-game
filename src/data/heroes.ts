import type { L, Stats } from '../core/types';

export type HeroId = 'aster' | 'morrow' | 'vex' | 'sable' | 'bram';
export type Passive = 'multishot' | 'hex' | 'mark' | 'legion' | 'hide' | 'bigstar' | 'contagion' | 'backstab' | 'colossus' | 'grudge';

/** ความสามารถติดตัวแบบที่สอง: ใช้แทนแบบแรก ปลดล็อกด้วยความสำเร็จเฉพาะฮีโร่ (data/feats.ts) */
export interface PassiveDef {
  id: Passive;
  name: L;
  desc: L;
  /** ค่าพลังที่ต่างจากแบบแรก (บวกเพิ่ม) */
  mods?: Partial<Stats>;
}

export interface HeroDef {
  id: HeroId;
  name: L;
  role: L;
  passiveName: L;
  passiveDesc: L;
  /** วิธีเล่น/จุดเด่น (หน้าเลือกฮีโร่) */
  playstyle: L;
  color: number;
  accent: number;
  stats: Partial<Stats>; // ค่าที่ต่างจากค่าพื้นฐาน
  startSkill: string;
  passive: Passive;
  passive2: PassiveDef;
  /** 0 = เล่นได้ทันที, n = ต้องผ่านระดับ n ก่อน */
  unlockTier: number;
  /** ท่าไม้ตายที่กดใช้เอง (ปุ่ม E / ปุ่มบนจอ) */
  ability: AbilityDef;
  /** ท่าไม้ตายแบบที่สอง — ปลดล็อกด้วยความชำนาญ แล้วเลือกในชุดเตรียมก่อนเริ่มรอบ (data/loadout.ts) */
  ability2: AbilityDef;
}

export type AbilityId = 'starfall' | 'hexsnare' | 'shadowform' | 'legion' | 'comet' | 'souldrain' | 'bladestorm' | 'detonate' | 'quake' | 'miasma';

export interface AbilityDef {
  id: AbilityId;
  name: L;
  desc: L;
  /** ท่าผสม: กดท่าไม้ตายระหว่างพุ่งหรือภายใน COMBO.time วินาทีหลังพุ่งจบ ได้แบบนี้แทน (คูลดาวน์เท่าเดิม) */
  combo: L;
  /** วินาที */
  cooldown: number;
}

/** พุ่งหลบ (ทุกฮีโร่): ปุ่ม Space / ปุ่มบนจอ */
export const DASH = { cooldown: 2.2, time: 0.16, speed: 640, iframes: 0.3, buffer: 0.15 };
/**
 * พุ่งต่อจังหวะ: พุ่งต่อได้อีก max ครั้ง — window[n] = ความกว้างของจังหวะครั้งที่ n (เปิดก่อนพุ่งจบ lead วินาที)
 * อมตะของครั้งที่ต่อสั้นกว่าเวลาพุ่ง จึงมีช่วงโดนตีได้คั่นทุกครั้ง และไม่ทำให้ผลที่ผูกกับการพุ่งออกซ้ำ (ตราพุ่ง คมแรก รองเท้า)
 */
export const RHYTHM = { max: 3, lead: 0.05, window: [0.26, 0.19, 0.13], iframes: 0.12, cooldown: 0.3 };
/** ท่าผสมพุ่ง + ท่าไม้ตาย: ช่วงเวลาหลังพุ่งจบที่ยังนับ */
export const COMBO = { time: 0.4 };
/**
 * หลบเฉียด: พุ่งตอนที่ท่าหนักกำลังจะโดนใน window วินาที — ลดคูลดาวน์ท่าไม้ตาย และคริแน่นอนชั่วครู่
 * มีแต่รางวัล ไม่มีโทษ: พลาดจังหวะก็ยังเป็นการพุ่งหลบธรรมดา (every = ได้รางวัลถี่สุดกี่วินาทีต่อครั้ง)
 */
export const DODGE = { window: 0.25, ult: 3, crit: 1.5, every: 4 };

export const BASE_STATS: Stats = {
  maxHp: 100,
  regen: 0,
  armor: 0,
  speed: 1,
  physDmg: 1,
  magicDmg: 1,
  cooldown: 1,
  area: 1,
  projectiles: 0,
  critChance: 0.05,
  critMult: 1.75,
  pickup: 1,
  xpGain: 1,
};

/** Hex (Morrow): ดาเมจเวทเพิ่มสแตก ทำให้ศัตรูรับดาเมจกายภาพเพิ่ม 6%/สแตก สูงสุด 5 สแตก (30%) */
export const HEX_PER_STACK = 0.06;
export const HEX_MAX_STACKS = 5;
export const HEX_DURATION = 4;
/** Mark (Vex): โอกาส 15% ติดเครื่องหมาย — การโจมตีครั้งถัดไปคริติคอลแน่นอน + ดาเมจคริ +50% */
export const MARK_CHANCE = 0.15;
export const MARK_CRIT_BONUS = 0.5;
/** Legion (Sable): สกิลสายอัญเชิญได้ลูกสมุน +1 และลูกสมุนแรงขึ้น 20% */
export const LEGION_MINIONS = 1;
export const LEGION_DMG = 0.2;
/** Venomous Hide (Bram): สกิลสายอื่น (ไม่ใช่สายยิง/อัญเชิญ) แรงขึ้น 20% และโดนตีแล้วพิษกระเซ็นใส่ศัตรูรอบตัว */
export const HIDE_DMG = 0.2;
export const HIDE = { radius: 120, stacks: 2, dps: 3, perLevel: 0.4 };
// ── ความสามารถติดตัวแบบที่สอง
/** ดาวยักษ์ (แอสเตอร์): ทุกการร่ายครั้งที่ every ของสกิลสายยิงใหญ่และแรงขึ้น */
export const BIGSTAR = { every: 3, dmg: 2, area: 1.5, pierce: 1 };
/** คำสาปลาม (มอร์โรว์): คำสาปอ่อนลงต่อสแตก แต่ตัวที่ติดเต็มตายแล้วลามให้ตัวรอบข้างเต็มทันที */
export const CONTAGION = { perStack: 0.04, r: 140 };
/** แทงหลัง (เว็กซ์): คริแน่นอนเมื่อโดนจากด้านหลัง หรือภายใน time วินาทีหลังพุ่งผ่านตัวมัน */
export const BACKSTAB = { bonus: 0.5, time: 1.5, r: 46 };
/** ศพยักษ์ (เซเบิล): รวมศพรับใช้ทุกตัวเป็นตัวเดียว ฟันเป็นวง (ตัวรอบข้างโดน splash) */
export const COLOSSUS = { dmg: 1.25, size: 1.8, r: 70, splash: 0.12, reach: 380 };
/** ความแค้น (บรัม): สะสมดาเมจที่ได้รับ (ก่อนหักเกราะ) พุ่งแล้วระเบิดใส่ศัตรูรอบตัว */
export const GRUDGE = { cap: 90, min: 8, base: 2, perLevel: 0.22, r: 165 };
/** ทุบธรณี: ลดดาเมจที่ได้รับ และอยู่กี่วินาที */
export const QUAKE_GUARD = { cut: 0.5, time: 4 };

export const HEROES: HeroDef[] = [
  {
    id: 'aster',
    name: { th: 'แอสเตอร์', en: 'Aster' },
    role: { th: 'จอมเวทพายุดาว', en: 'Starcaller' },
    passiveName: { th: 'ดาวพหุคูณ', en: 'Multicast' },
    passiveDesc: {
      th: 'สกิลสายยิงทุกสกิลได้กระสุน +1 นัด แต่ HP สูงสุดลดลง 10%',
      en: '+1 projectile on all projectile skills, but −10% max HP',
    },
    playstyle: {
      th: 'สายยิงระยะไกล กระสุนเยอะที่สุดแต่เลือดน้อย ต้องเดินรักษาระยะ เหมาะกับการเก็บสกิลสายยิง',
      en: 'Long-range caster with the most projectiles but low HP — keep your distance and stack projectile skills',
    },
    color: 0x8a3fb0,
    accent: 0xe0a8ff,
    stats: { maxHp: 90, projectiles: 1 },
    startSkill: 'arcane_bolt',
    passive: 'multishot',
    passive2: {
      id: 'bigstar',
      name: { th: 'ดาวยักษ์', en: 'Giant Star' },
      desc: {
        th: 'ไม่ได้กระสุนเพิ่ม แต่ทุกการร่ายครั้งที่ 3 ของสกิลสายยิงเป็นลูกยักษ์: ดาเมจ ×2 ใหญ่ขึ้น 50% ทะลุ +1 — HP สูงสุดยังลดลง 10%',
        en: 'No extra projectile, but every 3rd cast of a projectile skill is giant: ×2 damage, 50% larger, +1 pierce — still −10% max HP',
      },
      mods: { projectiles: -1 },
    },
    unlockTier: 0,
    ability: {
      id: 'starfall',
      name: { th: 'ฝนดาวตก', en: 'Starfall' },
      desc: { th: 'ดาวตก 12 ลูกถล่มศัตรูบนจอ ระเบิดเป็นวงและติดเผาไหม้ — เล็งหรือล็อกเป้าไว้ ดาวตกตามจุดนั้น', en: 'Twelve meteors crash onto on-screen enemies, exploding and burning — aim or lock on and they follow that spot' },
      combo: { th: 'ดาวตกทั้ง 12 ลูกเรียงเป็นแนวตามทางที่พุ่ง และลงเร็วขึ้น', en: 'All twelve meteors fall in a line along your dash, and faster' },
      cooldown: 26,
    },
    ability2: {
      id: 'comet',
      name: { th: 'ดาวหางผ่าฟ้า', en: 'Comet Lance' },
      desc: { th: 'ดาวหางลูกเดียวพุ่งไปทางที่หันหรือเล็ง ทะลุทุกอย่างและระเบิดไปตลอดทาง', en: 'One comet tears forward where you face or aim, piercing everything and exploding along its path' },
      combo: { th: 'แยกเป็นดาวหาง 2 ลูกเฉียงซ้ายขวาของทางที่พุ่ง ลูกละ 70%', en: 'Splits into two comets angled off your dash, 70% each' },
      cooldown: 20,
    },
  },
  {
    id: 'morrow',
    name: { th: 'มอร์โรว์', en: 'Morrow' },
    role: { th: 'ผู้ทอคำสาป', en: 'Hexweaver' },
    passiveName: { th: 'คำสาปเปราะบาง', en: 'Brittle Hex' },
    passiveDesc: {
      th: 'ดาเมจเวทติดคำสาปให้ศัตรู ทำให้รับดาเมจกายภาพเพิ่ม 6% ต่อสแตก (สูงสุด 30%)',
      en: 'Magic hits hex enemies: +6% physical damage taken per stack (max 30%)',
    },
    playstyle: {
      th: 'หอกเวททะลุเป็นแนวยาว คำสาปจากดาเมจเวททำให้สกิลกายภาพ (มีด เคียว กะโหลก) แรงขึ้น — เก็บสกิลผสมทั้งสองสาย',
      en: 'Piercing magic lances; hexes boost physical skills (knives, scythe, skulls) — mix both damage types',
    },
    color: 0xa0407a,
    accent: 0xff9ad0,
    stats: { maxHp: 100 },
    startSkill: 'spirit_lance',
    passive: 'hex',
    passive2: {
      id: 'contagion',
      name: { th: 'คำสาปลาม', en: 'Contagion' },
      desc: {
        th: 'คำสาปแรงแค่ 4% ต่อสแตก (สูงสุด 20%) แต่ศัตรูที่ติดคำสาปเต็มตายแล้วลามคำสาปเต็มสแตกให้ทุกตัวรอบข้าง',
        en: 'Hexes are only 4% per stack (max 20%), but a fully hexed enemy spreads full stacks to everything nearby when it dies',
      },
    },
    unlockTier: 1,
    ability: {
      id: 'hexsnare',
      name: { th: 'ตรึงคำสาป', en: 'Hex Snare' },
      desc: { th: 'ศัตรูรอบตัวหยุดนิ่ง 2.2 วิ ติดคำสาปเต็มสแตกและหนาวสั่น — เล็งหรือล็อกเป้าไว้ วงไปลงที่นั่น', en: 'Nearby enemies are frozen for 2.2s, fully hexed and chilled — aim or lock on to cast it there instead' },
      combo: { th: 'วางบ่วงไว้ตรงจุดที่พุ่งออกมา ดูดศัตรูเข้ากลางแล้วตรึง', en: 'Leaves the snare where you dashed from, dragging enemies in before freezing them' },
      cooldown: 24,
    },
    ability2: {
      id: 'souldrain',
      name: { th: 'สูบวิญญาณ', en: 'Soul Drain' },
      desc: { th: '3 วิ: สูบเลือดศัตรูรอบตัวต่อเนื่อง ฟื้น HP ตามจำนวนที่โดน', en: '3s: drain nearby enemies continuously, healing for each one hit' },
      combo: { th: 'สูบครั้งเดียวทันที แรงเท่า 6 จังหวะ และฟื้น HP ทันที', en: "Drains once, instantly, for six ticks' worth and heals at once" },
      cooldown: 28,
    },
  },
  {
    id: 'vex',
    name: { th: 'เว็กซ์', en: 'Vex' },
    role: { th: 'นักล่าเงา', en: 'Shadehunter' },
    passiveName: { th: 'ตราล่าสังหาร', en: 'Hunter’s Mark' },
    passiveDesc: {
      th: 'เคลื่อนที่เร็ว +25% และมีโอกาส 15% ติดตราให้ศัตรู — การโจมตีครั้งถัดไปติดคริติคอลแรงขึ้น',
      en: '+25% move speed; 15% chance to mark — next hit is a stronger critical',
    },
    playstyle: {
      th: 'เร็วที่สุด ขว้างมีดไปทางที่เดิน ต้องหันหน้าเข้าหาฝูงศัตรู ติดคริติคอลบ่อยจากตราล่าสังหาร',
      en: 'Fastest hero; knives fly where you walk, so face the horde — frequent crits from Hunter’s Mark',
    },
    color: 0x2f5d4a,
    accent: 0x7dffc4,
    stats: { speed: 1.25, maxHp: 90 },
    startSkill: 'daggers',
    passive: 'mark',
    passive2: {
      id: 'backstab',
      name: { th: 'แทงหลัง', en: 'Backstab' },
      desc: {
        th: 'ยังเร็ว +25% แต่ไม่ติดตราเอง: คริแรงแน่นอนเมื่อโดนจากด้านหลัง หรือภายใน 1.5 วิ หลังคุณพุ่งผ่านตัวมัน',
        en: 'Still +25% speed, but no random marks: strong guaranteed crits on hits from behind, or within 1.5s after you dash past an enemy',
      },
    },
    unlockTier: 0,
    ability: {
      id: 'shadowform',
      name: { th: 'ร่างเงา', en: 'Shadow Form' },
      desc: { th: '2.5 วิ: ไม่รับดาเมจ เร็ว +50% และติดตราศัตรูรอบตัวทั้งหมด', en: '2.5s: take no damage, +50% speed, and mark every nearby enemy' },
      combo: { th: 'ร่างเงาสั้นลงเหลือ 1.2 วิ แต่ได้การพุ่งคืนทันที', en: 'Shadow Form lasts only 1.2s, but your dash is ready again at once' },
      cooldown: 22,
    },
    ability2: {
      id: 'bladestorm',
      name: { th: 'พายุใบมีด', en: 'Blade Storm' },
      desc: { th: 'ขว้างมีดรอบทิศ 3 ระลอก ทุกเล่มทะลุศัตรู — เล็งหรือล็อกเป้าไว้ มีดรวมเป็นพัดไปทางนั้น', en: 'Three rings of piercing knives in every direction — aim or lock on to throw them as a fan' },
      combo: { th: 'มีดพุ่งออกสองข้างตลอดแนวที่พุ่ง', en: 'Knives burst out to both sides all along your dash' },
      cooldown: 18,
    },
  },
  {
    id: 'sable',
    name: { th: 'เซเบิล', en: 'Sable' },
    role: { th: 'ผู้ปลุกศพ', en: 'Gravecaller' },
    passiveName: { th: 'กองทัพไม่หลับ', en: 'Sleepless Legion' },
    passiveDesc: {
      th: 'สกิลสายอัญเชิญได้ลูกสมุน +1 และลูกสมุนแรงขึ้น 20% แต่ HP สูงสุดลดลง 10%',
      en: '+1 minion on summon skills and minions deal +20% damage, but −10% max HP',
    },
    playstyle: {
      th: 'ให้ลูกสมุนสู้แทน ตัวเองเดินนำฝูงศัตรูเข้าหาศพรับใช้ เก็บสกิลสายอัญเชิญและไอเทมเสริมลูกสมุน',
      en: 'Let the dead fight for you — lead the horde into your servants and stack summon skills and minion items',
    },
    color: 0x3f6f6a,
    accent: 0x9ff5dd,
    stats: { maxHp: 90 },
    startSkill: 'bone_servant',
    passive: 'legion',
    passive2: {
      id: 'colossus',
      name: { th: 'ศพยักษ์', en: 'Bone Colossus' },
      desc: {
        th: 'ศพรับใช้ทุกตัวรวมเป็นยักษ์ตัวเดียว ฟันเป็นวงกว้าง และไปตีจุดที่คุณเล็งหรือล็อกเป้า — ไม่ได้ลูกสมุนเพิ่มและโบนัส 20%',
        en: 'All servants merge into one giant that cleaves an area and strikes where you aim or lock on — no extra minion or +20% bonus',
      },
    },
    unlockTier: 2,
    ability: {
      id: 'legion',
      name: { th: 'ปลุกกองทัพ', en: 'Raise the Legion' },
      desc: { th: 'ปลุกศพรับใช้ชั่วคราว 6 ตัว อยู่ 10 วิ', en: 'Raise six temporary servants for 10s' },
      combo: { th: 'ศพ 6 ตัววิ่งไปรุมข้างหน้าทันที แต่อยู่แค่ 7 วิ', en: 'The six servants charge ahead at once, but last only 7s' },
      cooldown: 30,
    },
    ability2: {
      id: 'detonate',
      name: { th: 'จุดระเบิดซากศพ', en: 'Corpse Detonation' },
      desc: { th: 'ลูกสมุนทุกตัวระเบิดเป็นวงกว้างพร้อมกัน แล้วลุกขึ้นมาใหม่', en: 'Every minion explodes in a wide blast at once, then rises again' },
      combo: { th: 'เรียกลูกสมุนทุกตัวมาที่ตัวคุณก่อน แล้วค่อยระเบิดพร้อมกัน', en: 'Pulls every minion to you first, then detonates them together' },
      cooldown: 20,
    },
  },
  {
    id: 'bram',
    name: { th: 'บรัม', en: 'Bram' },
    role: { th: 'คนเฝ้าป่าช้า', en: 'Gravekeeper' },
    passiveName: { th: 'หนังพิษ', en: 'Venomous Hide' },
    passiveDesc: {
      th: 'สกิลสายอื่น (ไม่ใช่สายยิงหรือสายอัญเชิญ) แรงขึ้น 20% และเมื่อโดนตี พิษกระเซ็นใส่ศัตรูรอบตัว — HP และเกราะสูง แต่เดินช้าลง 10%',
      en: 'Utility skills (not projectile or summon) deal +20% damage, and being hit splashes poison onto nearby enemies — high HP and armor, but −10% move speed',
    },
    playstyle: {
      th: 'อึดที่สุดแต่ช้า ยืนกลางฝูงให้ไอพิษทำงาน โดนตีแล้วสวนด้วยพิษ เก็บสกิลรอบตัวและไอเทมเกราะ',
      en: 'The toughest but slowest hero — stand in the crowd, let the miasma work and answer hits with poison; stack close-range skills and armor',
    },
    color: 0x25956a,
    accent: 0x69ffd4,
    stats: { maxHp: 130, armor: 3, speed: 0.9 },
    startSkill: 'blight_aura',
    passive: 'hide',
    passive2: {
      id: 'grudge',
      name: { th: 'ความแค้น', en: 'Grudge' },
      desc: {
        th: 'สะสมดาเมจที่ได้รับไว้ แล้วพุ่งเพื่อระเบิดใส่ศัตรูรอบตัว — ไม่ได้โบนัส 20% และพิษกระเซ็น',
        en: 'Stores the damage you take; dash to release it as a blast around you — no +20% bonus or poison splash',
      },
    },
    unlockTier: 3,
    ability: {
      id: 'quake',
      name: { th: 'ทุบธรณี', en: 'Gravequake' },
      desc: { th: 'ทุบพื้นเป็นวงกว้าง ศัตรูกระเด็นและมึน 1.4 วิ แล้วรับดาเมจลดลงครึ่งหนึ่งนาน 4 วิ', en: 'Slam the ground: enemies are thrown back and stunned for 1.4s, then you take half damage for 4s' },
      combo: { th: 'พื้นแตกเป็นแนวยาวไปทางที่พุ่งแทนวงรอบตัว', en: 'The ground splits in a long line along your dash instead of a circle' },
      cooldown: 22,
    },
    ability2: {
      id: 'miasma',
      name: { th: 'หมอกป่าช้า', en: 'Graveyard Miasma' },
      desc: { th: '5 วิ: หมอกพิษวงกว้างเดินตามตัว ทำดาเมจและสะสมพิษให้ทุกตัวในหมอก', en: '5s: a wide poison fog follows you, damaging and stacking poison on everything inside' },
      combo: { th: 'หมอกไม่เดินตาม แต่ค้างเป็น 3 กลุ่มตามแนวที่พุ่ง', en: 'The fog stays put as three clouds along your dash' },
      cooldown: 24,
    },
  },
];

export const HERO_MAP: Record<HeroId, HeroDef> = Object.fromEntries(HEROES.map((h) => [h.id, h])) as Record<HeroId, HeroDef>;
