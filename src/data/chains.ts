import type { L } from '../core/types';

/**
 * โซ่สกิล: "เมื่อ X → สกิล Y ออกเอง" ได้หลังล้มบอสปิดด่าน เลือก 1 จาก 3
 * การร่ายจากโซ่ไม่แตะคูลดาวน์เดิมของสกิล และโซ่แต่ละเส้นรออย่างน้อยเท่าคูลดาวน์ของสกิลปลายทาง — เส้นหนึ่งจึงเพิ่มการร่ายได้ไม่เกินเท่าตัว และวนเรียกกันเองไม่ได้
 */
export type ChainOn = 'crit' | 'hurt' | 'kills' | 'dodge';

export interface ChainOnDef {
  name: L;
  /** {skill} = สกิลปลายทาง */
  desc: L;
  icon: string;
  /** รออย่างน้อยกี่วินาที */
  cd: number;
  /** ตัวคูณดาเมจ: ยิ่งทำยากยิ่งแรง */
  mul: number;
}

export const CHAIN_KILLS = 10;
export const CHAIN_MAX = 2;
export const CHAIN_PICKS = 3;

export const CHAIN_ON: Record<ChainOn, ChainOnDef> = {
  crit: { name: { th: 'เมื่อติดคริ', en: 'On crit' }, desc: { th: 'ติดคริแล้ว {skill} ออกเอง ดาเมจ 70% (รออย่างน้อย 3 วิ)', en: 'A critical hit fires {skill} for 70% damage (at most every 3s)' }, icon: 'keen_eye', cd: 3, mul: 0.7 },
  kills: { name: { th: 'ทุก 10 ศพ', en: 'Every 10 kills' }, desc: { th: 'กำจัดครบ 10 ตัวแล้ว {skill} ออกเอง ดาเมจ 70% (รออย่างน้อย 2 วิ)', en: 'Every 10 kills fires {skill} for 70% damage (at most every 2s)' }, icon: 'skull', cd: 2, mul: 0.7 },
  hurt: { name: { th: 'เมื่อโดนตี', en: 'When hit' }, desc: { th: 'โดนตีแล้ว {skill} สวนกลับ ดาเมจ 150% (รออย่างน้อย 5 วิ)', en: 'Taking a hit fires {skill} back for 150% damage (at most every 5s)' }, icon: 'bone_ward', cd: 5, mul: 1.5 },
  dodge: { name: { th: 'เมื่อหลบเฉียด', en: 'On close call' }, desc: { th: 'หลบเฉียดแล้ว {skill} ออกเอง ดาเมจ 200% (รออย่างน้อย 3 วิ)', en: 'A close call fires {skill} for 200% damage (at most every 3s)' }, icon: 'dash_dash', cd: 3, mul: 2 },
};
export const CHAIN_IDS = Object.keys(CHAIN_ON) as ChainOn[];

export interface Chain {
  on: ChainOn;
  /** id ของสกิลปลายทาง */
  skill: string;
}
