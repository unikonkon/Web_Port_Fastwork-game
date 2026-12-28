import type { L, Stats } from '../core/types';

export type HeroId = 'aster' | 'morrow' | 'vex' | 'sable';
export type Passive = 'multishot' | 'hex' | 'mark' | 'legion';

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
  /** 0 = เล่นได้ทันที, n = ต้องผ่านระดับ n ก่อน */
  unlockTier: number;
  /** ท่าไม้ตายที่กดใช้เอง (ปุ่ม E / ปุ่มบนจอ) */
  ability: AbilityDef;
  /** ท่าไม้ตายแบบที่สอง — ปลดล็อกด้วยความชำนาญ แล้วเลือกในชุดเตรียมก่อนเริ่มรอบ (data/loadout.ts) */
  ability2: AbilityDef;
}

export type AbilityId = 'starfall' | 'hexsnare' | 'shadowform' | 'legion' | 'comet' | 'souldrain' | 'bladestorm' | 'detonate';

export interface AbilityDef {
  id: AbilityId;
  name: L;
  desc: L;
  /** วินาที */
  cooldown: number;
}

/** พุ่งหลบ (ทุกฮีโร่): ปุ่ม Space / ปุ่มบนจอ */
export const DASH = { cooldown: 2.4, time: 0.16, speed: 640, iframes: 0.3 };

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
    unlockTier: 0,
    ability: {
      id: 'starfall',
      name: { th: 'ฝนดาวตก', en: 'Starfall' },
      desc: { th: 'ดาวตก 12 ลูกถล่มศัตรูบนจอ ระเบิดเป็นวงและติดเผาไหม้', en: 'Twelve meteors crash onto on-screen enemies, exploding and burning' },
      cooldown: 26,
    },
    ability2: {
      id: 'comet',
      name: { th: 'ดาวหางผ่าฟ้า', en: 'Comet Lance' },
      desc: { th: 'ดาวหางลูกเดียวพุ่งไปทางที่หัน ทะลุทุกอย่างและระเบิดไปตลอดทาง', en: 'One comet tears forward where you face, piercing everything and exploding along its path' },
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
    unlockTier: 1,
    ability: {
      id: 'hexsnare',
      name: { th: 'ตรึงคำสาป', en: 'Hex Snare' },
      desc: { th: 'ศัตรูรอบตัวหยุดนิ่ง 2.2 วิ ติดคำสาปเต็มสแตกและหนาวสั่น', en: 'Nearby enemies are frozen for 2.2s, fully hexed and chilled' },
      cooldown: 24,
    },
    ability2: {
      id: 'souldrain',
      name: { th: 'สูบวิญญาณ', en: 'Soul Drain' },
      desc: { th: '3 วิ: สูบเลือดศัตรูรอบตัวต่อเนื่อง ฟื้น HP ตามจำนวนที่โดน', en: '3s: drain nearby enemies continuously, healing for each one hit' },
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
    unlockTier: 0,
    ability: {
      id: 'shadowform',
      name: { th: 'ร่างเงา', en: 'Shadow Form' },
      desc: { th: '2.5 วิ: ไม่รับดาเมจ เร็ว +50% และติดตราศัตรูรอบตัวทั้งหมด', en: '2.5s: take no damage, +50% speed, and mark every nearby enemy' },
      cooldown: 22,
    },
    ability2: {
      id: 'bladestorm',
      name: { th: 'พายุใบมีด', en: 'Blade Storm' },
      desc: { th: 'ขว้างมีดรอบทิศ 3 ระลอก ทุกเล่มทะลุศัตรู', en: 'Three rings of piercing knives in every direction' },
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
    unlockTier: 2,
    ability: {
      id: 'legion',
      name: { th: 'ปลุกกองทัพ', en: 'Raise the Legion' },
      desc: { th: 'ปลุกศพรับใช้ชั่วคราว 6 ตัว อยู่ 10 วิ', en: 'Raise six temporary servants for 10s' },
      cooldown: 30,
    },
    ability2: {
      id: 'detonate',
      name: { th: 'จุดระเบิดซากศพ', en: 'Corpse Detonation' },
      desc: { th: 'ลูกสมุนทุกตัวระเบิดเป็นวงกว้างพร้อมกัน แล้วลุกขึ้นมาใหม่', en: 'Every minion explodes in a wide blast at once, then rises again' },
      cooldown: 20,
    },
  },
];

export const HERO_MAP: Record<HeroId, HeroDef> = Object.fromEntries(HEROES.map((h) => [h.id, h])) as Record<HeroId, HeroDef>;
