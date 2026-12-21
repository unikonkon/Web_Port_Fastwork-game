import type { L, Stats } from '../core/types';
import type { ItemFx } from './items';

/**
 * พันธสัญญา: ข้อเสนอกลางรอบที่ศิลาพันธะ — รับผลเสียถาวรตลอดรอบแลกกับพลังแรง
 * ปฏิเสธได้เสมอ และรับซ้ำชิ้นเดิมไม่ได้
 */
export interface PactDef {
  id: string;
  name: L;
  boon: L;
  cost: L;
  mods?: Partial<Stats>;
  hpMul?: number;
  fx?: Partial<ItemFx>;
  /** ตัวคูณของโลก: ศัตรูเกิด / ความเร็วศัตรู / ดาเมจที่ผู้เล่นรับ / โอกาสอีลิต */
  spawn?: number;
  enemySpeed?: number;
  taken?: number;
  elite?: number;
}

export const PACTS: PactDef[] = [
  {
    id: 'blood', name: { th: 'พันธะโลหิต', en: 'Blood Pact' }, mods: { physDmg: 0.35, magicDmg: 0.35 }, hpMul: 0.7,
    boon: { th: 'ดาเมจทุกประเภท +35%', en: '+35% all damage' }, cost: { th: 'HP สูงสุด −30%', en: '−30% max HP' },
  },
  {
    id: 'glass', name: { th: 'พันธะแก้ว', en: 'Glass Pact' }, mods: { cooldown: -0.2 }, taken: 1.4,
    boon: { th: 'คูลดาวน์สกิล −20%', en: '−20% skill cooldown' }, cost: { th: 'รับดาเมจ +40%', en: 'Take 40% more damage' },
  },
  {
    id: 'glutton', name: { th: 'พันธะตะกละ', en: 'Glutton Pact' }, mods: { xpGain: 0.4 }, spawn: 1.25,
    boon: { th: 'EXP +40%', en: '+40% XP' }, cost: { th: 'ศัตรูเกิดเพิ่ม 25%', en: '25% more enemies' },
  },
  {
    id: 'edge', name: { th: 'พันธะคมมีด', en: 'Razor Pact' }, mods: { critChance: 0.2, critMult: 0.5, armor: -3 },
    boon: { th: 'โอกาสคริ +20% ดาเมจคริ +50%', en: '+20% crit chance, +50% crit damage' }, cost: { th: 'เกราะ −3', en: '−3 armor' },
  },
  {
    id: 'hunted', name: { th: 'พันธะผู้ถูกล่า', en: 'Hunted Pact' }, mods: { speed: 0.2 }, fx: { dashCd: -0.3 }, enemySpeed: 1.15,
    boon: { th: 'เดินเร็ว +20% พุ่งหลบคูลดาวน์ −30%', en: '+20% move speed, −30% dash cooldown' }, cost: { th: 'ศัตรูเร็วขึ้น 15%', en: 'Enemies move 15% faster' },
  },
  {
    id: 'greed', name: { th: 'พันธะละโมบ', en: 'Greed Pact' }, fx: { coinGain: 1 }, elite: 2,
    boon: { th: 'เหรียญ +100%', en: '+100% coins' }, cost: { th: 'อีลิตมากขึ้น 2 เท่า', en: 'Twice as many elites' },
  },
  {
    id: 'grave', name: { th: 'พันธะสุสาน', en: 'Grave Pact' }, fx: { minions: 2, minionDmg: 0.3 }, hpMul: 0.8,
    boon: { th: 'ลูกสมุน +2 และแรงขึ้น 30%', en: '+2 minions dealing +30% damage' }, cost: { th: 'HP สูงสุด −20%', en: '−20% max HP' },
  },
];

export const PACT_MAP: Record<string, PactDef> = Object.fromEntries(PACTS.map((p) => [p.id, p]));
