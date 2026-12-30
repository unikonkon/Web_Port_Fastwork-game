import type { L } from '../core/types';
import type { HeroId } from './heroes';
import { SKILL_MAP, type SkillDef } from './skills';

/** ผลของรอบที่ใช้ตัดสินความสำเร็จ */
export interface FeatRun {
  victory: boolean;
  tier: number;
  kills: number;
  reactions: number;
  interrupts: number;
  breaks: number;
  /** หลบเฉียด / โดนตี / บอสที่ล้ม (ครั้ง) */
  perfects: number;
  hits: number;
  bosses: number;
  flawless: number;
  sGrades: number;
  dealt: Record<string, number>;
}

export interface FeatDef {
  /** = id ชุดสี (data/outfits.ts) หรือ `${ฮีโร่}_passive` */
  id: string;
  hero: HeroId;
  desc: L;
  test: (r: FeatRun) => boolean;
}

/** สัดส่วนดาเมจของสกิลที่เข้าเงื่อนไข เทียบกับดาเมจทั้งหมดของรอบ */
function share(r: FeatRun, fn: (d: SkillDef) => boolean): number {
  let hit = 0;
  let all = 0;
  for (const [id, v] of Object.entries(r.dealt)) {
    all += v;
    const d = SKILL_MAP[id];
    if (d && fn(d)) hit += v;
  }
  return all > 0 ? hit / all : 0;
}

const f = (hero: HeroId, key: string, th: string, en: string, test: (r: FeatRun) => boolean): FeatDef => ({ id: `${hero}_${key}`, hero, desc: { th, en }, test });
const sGrade = (hero: HeroId, key: string, name: L) => f(hero, key, `${name.th}ล้มบอสได้เกรด S`, `Beat a boss with grade S as ${name.en}`, (r) => r.sGrades > 0);
const clears = (hero: HeroId, key: string, name: L, tier: number) => f(hero, key, `ชนะระดับ ${tier} ขึ้นไปด้วย${name.th}`, `Win tier ${tier} or higher as ${name.en}`, (r) => r.victory && r.tier >= tier);

const N: Record<HeroId, L> = {
  aster: { th: 'แอสเตอร์', en: 'Aster' },
  morrow: { th: 'มอร์โรว์', en: 'Morrow' },
  vex: { th: 'เว็กซ์', en: 'Vex' },
  sable: { th: 'เซเบิล', en: 'Sable' },
  bram: { th: 'บรัม', en: 'Bram' },
};

/**
 * ความสำเร็จเฉพาะฮีโร่: ทำให้ครบในรอบเดียวด้วยฮีโร่ตัวนั้น
 * ปลดล็อกชุดสี (หน้าตา) และความสามารถติดตัวแบบที่สอง (ทางเลือก ไม่ใช่พลังเพิ่ม)
 */
export const FEATS: FeatDef[] = [
  f('aster', 'passive', 'ล้มบอส 1 ตัว โดยดาเมจ 60% ของรอบมาจากสกิลสายยิง', 'Beat a boss with 60% of the run’s damage from projectile skills', (r) => r.bosses > 0 && share(r, (d) => d.kind === 'projectile') >= 0.6),
  sGrade('aster', 'dawn', N.aster),
  f('aster', 'frost', 'ก่อปฏิกิริยาธาตุ 2,000 ครั้งในรอบเดียว', 'Trigger 2,000 reactions in one run', (r) => r.reactions >= 2000),
  clears('aster', 'grove', N.aster, 2),
  f('morrow', 'passive', 'ล้มบอส 1 ตัว โดยทั้งดาเมจเวทและกายภาพมีอย่างน้อยอย่างละ 25%', 'Beat a boss with at least 25% magic and 25% physical damage', (r) => r.bosses > 0 && share(r, (d) => d.dmgType === 'magic') >= 0.25 && share(r, (d) => d.dmgType === 'phys') >= 0.25),
  sGrade('morrow', 'blood', N.morrow),
  f('morrow', 'moon', 'ขัดจังหวะท่าร่าย 6 ครั้งในรอบเดียว', 'Interrupt 6 casts in one run', (r) => r.interrupts >= 6),
  clears('morrow', 'gold', N.morrow, 3),
  f('vex', 'passive', 'หลบเฉียด 10 ครั้งในรอบเดียว', 'Pull off 10 close calls in one run', (r) => r.perfects >= 10),
  sGrade('vex', 'crimson', N.vex),
  f('vex', 'violet', 'ล้มบอสโดยไม่เสีย HP เลย', 'Beat a boss without losing any HP', (r) => r.flawless > 0),
  clears('vex', 'sand', N.vex, 2),
  f('sable', 'passive', 'ล้มบอส 1 ตัว โดยดาเมจ 50% ของรอบมาจากสกิลสายอัญเชิญ', 'Beat a boss with 50% of the run’s damage from summon skills', (r) => r.bosses > 0 && share(r, (d) => d.kind === 'summon') >= 0.5),
  sGrade('sable', 'ash', N.sable),
  f('sable', 'moss', 'กำจัด 3,000 ตัวในรอบเดียว', 'Slay 3,000 enemies in one run', (r) => r.kills >= 3000),
  clears('sable', 'royal', N.sable, 3),
  f('bram', 'passive', 'โดนตีอย่างน้อย 30 ครั้ง แล้วยังล้มบอสได้ 2 ตัวในรอบเดียว', 'Take at least 30 hits and still beat 2 bosses in one run', (r) => r.hits >= 30 && r.bosses >= 2),
  sGrade('bram', 'gold', N.bram),
  f('bram', 'ember', 'ทำให้บอสเสียหลัก 4 ครั้งในรอบเดียว', 'Stagger bosses 4 times in one run', (r) => r.breaks >= 4),
  clears('bram', 'dusk', N.bram, 3),
];

export const FEAT_MAP: Record<string, FeatDef> = Object.fromEntries(FEATS.map((x) => [x.id, x]));
