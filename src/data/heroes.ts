import type { L, Stats } from '../core/types';

export type HeroId = 'aster' | 'morrow' | 'vex';
export type Passive = 'multishot' | 'hex' | 'mark';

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
}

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

export const HEROES: HeroDef[] = [
  {
    id: 'aster',
    name: { th: 'แอสเตอร์', en: 'Aster' },
    role: { th: 'จอมเวทพายุดาว', en: 'Starcaller' },
    passiveName: { th: 'ดาวพหุคูณ', en: 'Multicast' },
    passiveDesc: {
      th: 'สกิลสายยิงทุกสกิลได้กระสุน +1 นัด แต่ HP สูงสุดลดลง 20%',
      en: '+1 projectile on all projectile skills, but −20% max HP',
    },
    playstyle: {
      th: 'สายยิงระยะไกล กระสุนเยอะที่สุดแต่เลือดน้อย ต้องเดินรักษาระยะ เหมาะกับการเก็บสกิลสายยิง',
      en: 'Long-range caster with the most projectiles but low HP — keep your distance and stack projectile skills',
    },
    color: 0x8a3fb0,
    accent: 0xe0a8ff,
    stats: { maxHp: 80, projectiles: 1 },
    startSkill: 'arcane_bolt',
    passive: 'multishot',
    unlockTier: 0,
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
  },
];

export const HERO_MAP: Record<HeroId, HeroDef> = Object.fromEntries(HEROES.map((h) => [h.id, h])) as Record<HeroId, HeroDef>;
