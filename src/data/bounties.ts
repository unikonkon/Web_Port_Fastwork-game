import type { L } from '../core/types';

/**
 * ค่าหัว: ภารกิจย่อยในรอบ สุ่มขึ้นด่านละครั้ง ทำสำเร็จได้เลือกรางวัล 1 จาก 3
 * ล้มเหลวไม่เสียอะไร — เป็นเป้าหมายระยะสั้นที่ดึงให้ผู้เล่นเปลี่ยนวิธีเล่นชั่วคราว
 */
export type BountyKind = 'kills' | 'elites' | 'reactions' | 'nohit' | 'graves' | 'defend';

export interface BountyDef {
  id: BountyKind;
  name: L;
  /** {n} = เป้า, {t} = เวลา (วินาที) */
  desc: L;
  time: number;
}

export const BOUNTIES: Record<BountyKind, BountyDef> = {
  kills: { id: 'kills', name: { th: 'กวาดล้าง', en: 'Purge' }, desc: { th: 'กำจัด {n} ตัวใน {t} วิ', en: 'Slay {n} enemies in {t}s' }, time: 40 },
  elites: { id: 'elites', name: { th: 'ล่าหัวหน้า', en: 'Headhunt' }, desc: { th: 'กำจัดอีลิตที่ถูกหมายหัว {n} ตัวใน {t} วิ', en: 'Slay the {n} marked elites in {t}s' }, time: 60 },
  reactions: { id: 'reactions', name: { th: 'เล่นแร่แปรธาตุ', en: 'Alchemy' }, desc: { th: 'ก่อปฏิกิริยาธาตุ {n} ครั้งใน {t} วิ', en: 'Trigger {n} reactions in {t}s' }, time: 60 },
  nohit: { id: 'nohit', name: { th: 'ไร้รอยขีดข่วน', en: 'Untouched' }, desc: { th: 'ไม่โดนตีเลย {t} วิ', en: 'Take no damage for {t}s' }, time: 35 },
  graves: { id: 'graves', name: { th: 'ทุบสุสาน', en: 'Desecrate' }, desc: { th: 'ทำลายหลุมศพ {n} หลุมใน {t} วิ', en: 'Break {n} graves in {t}s' }, time: 70 },
  defend: { id: 'defend', name: { th: 'เฝ้าโลงวิญญาณ', en: 'Vigil' }, desc: { th: 'ปกป้องโลงวิญญาณ {t} วิ อย่าให้ศัตรูรุมจนแตก', en: 'Guard the soul casket for {t}s — keep enemies off it' }, time: 30 },
};

export type BountyRewardId = 'coins' | 'chest' | 'rerolls' | 'heal' | 'card' | 'stamp';

export const BOUNTY_REWARDS: Record<BountyRewardId, { name: L; desc: L; icon: string }> = {
  coins: { name: { th: 'ถุงเหรียญ', en: 'Coin Pouch' }, desc: { th: 'ได้ 70 เหรียญ', en: 'Gain 70 coins' }, icon: 'coin' },
  chest: { name: { th: 'หีบสมบัติ', en: 'Treasure Chest' }, desc: { th: 'ได้ไอเทม 1 ชิ้น (เอียงไปทางชิ้นที่ผสมได้)', en: 'One item, leaning toward your recipes' }, icon: 'chest' },
  rerolls: { name: { th: 'ชะตาใหม่', en: 'New Fate' }, desc: { th: 'สุ่มใหม่ +2 และตัดทิ้ง +1', en: '+2 rerolls and +1 banish' }, icon: 'dice' },
  heal: { name: { th: 'น้ำมนต์', en: 'Holy Water' }, desc: { th: 'ฟื้น HP 50%', en: 'Restore 50% HP' }, icon: 'heal' },
  card: { name: { th: 'พรจากผู้ว่าจ้าง', en: 'Patron’s Boon' }, desc: { th: 'ได้การ์ดเลเวลอัป 1 ใบ', en: 'A free level-up card' }, icon: 'evo' },
  stamp: { name: { th: 'ตราประทับ', en: 'Skill Stamp' }, desc: { th: 'เลือกตราประทับ 1 จาก 3 ดวง แล้วติดสกิลที่ต้องการ', en: 'Pick 1 of 3 stamps and put it on a skill' }, icon: 'stamp' },
};

export const BOUNTY_COINS = 70;
/** โลงวิญญาณ: HP และดาเมจต่อวินาทีต่อศัตรู 1 ตัวที่เกาะอยู่ */
export const CASKET = { hp: 100, dps: 5, radius: 46 };
