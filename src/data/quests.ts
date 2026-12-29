import type { L } from '../core/types';
import { BOSS_IDS } from './enemies';
import { HUNT_TOTAL } from './hunt';

/** ตัวเลขสะสมข้ามรอบที่ภารกิจใช้ตรวจ (เก็บใน SaveData.stats) */
export interface SaveStats {
  dashes: number;
  ults: number;
  reactions: number;
  altars: number;
  mimics: number;
  /** จำนวนสกิลที่ปลุกพลังได้มากที่สุดในรอบเดียว */
  bestEvos: number;
  /** จำนวนคำสาปมากที่สุดที่ชนะได้ */
  bestCurseWin: number;
  /** เวลารอดนานที่สุดในโหมดไม่สิ้นสุด (วินาที) */
  endlessBest: number;
  /** จำนวนวันที่เล่นด่านประจำวัน */
  dailyDays: number;
  /** ซื้อของจากพ่อค้า / ค่าหัวที่สำเร็จ / พันธสัญญาที่รับ / การกลายพันธุ์ที่เลือก (สะสม) */
  buys: number;
  bounties: number;
  pacts: number;
  mutations: number;
  /** จำนวนบอสที่ล้มได้มากที่สุดในโหมดล่าบอสรอบเดียว */
  huntBest: number;
  /** ผลงานจากการกดเอง (สะสม): ขัดจังหวะ / ทำให้บอสเสียหลัก / ล้มบอสโดยไม่เสีย HP / ล้มบอสได้เกรด S */
  interrupts: number;
  breaks: number;
  flawless: number;
  sGrades: number;
}

export interface QuestView {
  totalKills: number;
  stats: SaveStats;
  bestiary: Record<string, number>;
  masteryTop: number;
}

export interface QuestDef {
  id: string;
  name: L;
  desc: L;
  goal: number;
  value: (s: QuestView) => number;
  /** รางวัล: ปลดล็อกไอเทมเข้ากองสุ่ม หรือฉายา */
  item?: string;
  title?: L;
}

/**
 * ภารกิจ: เป้าหมายข้ามรอบ รางวัลเป็นของใหม่ในกองสุ่มและฉายา (ไม่มีการอัปค่าพลังถาวร)
 */
export const QUESTS: QuestDef[] = [
  {
    id: 'slayer', name: { th: 'มือสังหารสุสาน', en: 'Grave Slayer' }, desc: { th: 'กำจัดศัตรูรวม 1,500 ตัว', en: 'Slay 1,500 enemies in total' },
    goal: 1500, value: (s) => s.totalKills, item: 'corpse_fuse',
  },
  {
    id: 'dasher', name: { th: 'เงาที่จับไม่ได้', en: 'Untouchable Shade' }, desc: { th: 'พุ่งหลบรวม 80 ครั้ง', en: 'Dash 80 times in total' },
    goal: 80, value: (s) => s.stats.dashes, item: 'shade_feather',
  },
  {
    id: 'caster', name: { th: 'เสียงก้องในสุสาน', en: 'Echo in the Crypt' }, desc: { th: 'ใช้ท่าไม้ตายรวม 25 ครั้ง', en: 'Use your ability 25 times in total' },
    goal: 25, value: (s) => s.stats.ults, item: 'echo_bell',
  },
  {
    id: 'alchemist', name: { th: 'นักเล่นแร่', en: 'Alchemist' }, desc: { th: 'ก่อปฏิกิริยาธาตุรวม 400 ครั้ง', en: 'Trigger 400 elemental reactions' },
    goal: 400, value: (s) => s.stats.reactions, title: { th: 'นักเล่นแร่แปรธาตุ', en: 'Alchemist' },
  },
  {
    id: 'pilgrim', name: { th: 'ผู้แสวงบุญ', en: 'Pilgrim' }, desc: { th: 'ทำพิธีที่แท่นบูชาสำเร็จ 5 ครั้ง', en: 'Complete 5 altar rites' },
    goal: 5, value: (s) => s.stats.altars, title: { th: 'ผู้แสวงบุญยามวิกาล', en: 'Night Pilgrim' },
  },
  {
    id: 'hunter', name: { th: 'นักล่าหีบ', en: 'Mimic Hunter' }, desc: { th: 'ล่าหีบเดินได้ 5 ตัว', en: 'Catch 5 runaway mimics' },
    goal: 5, value: (s) => s.stats.mimics, title: { th: 'นักล่าหีบ', en: 'Mimic Hunter' },
  },
  {
    id: 'awakener', name: { th: 'ผู้ปลุกพลัง', en: 'Awakener' }, desc: { th: 'ปลุกพลังสกิล 3 สกิลในรอบเดียว', en: 'Awaken 3 skills in a single run' },
    goal: 3, value: (s) => s.stats.bestEvos, title: { th: 'ผู้ปลุกพลัง', en: 'Awakener' },
  },
  {
    id: 'cursed', name: { th: 'ผู้ท้าคำสาป', en: 'Cursebearer' }, desc: { th: 'ชนะโดยเปิดคำสาป 2 อย่างขึ้นไป', en: 'Win a run with 2 or more curses' },
    goal: 2, value: (s) => s.stats.bestCurseWin, title: { th: 'ผู้ท้าคำสาป', en: 'Cursebearer' },
  },
  {
    id: 'endless', name: { th: 'คืนที่ไม่จบ', en: 'Night Without End' }, desc: { th: 'รอด 12 นาทีในโหมดไม่สิ้นสุด', en: 'Survive 12 minutes in Endless' },
    goal: 720, value: (s) => s.stats.endlessBest, title: { th: 'ผู้ไม่ยอมหลับ', en: 'The Sleepless' },
  },
  {
    id: 'kingslayer', name: { th: 'ผู้ล้มราชันย์', en: 'Kingslayer' }, desc: { th: 'ล้มบอสใหญ่ครบทั้ง 4 ตัว', en: 'Defeat all 4 great bosses' },
    goal: BOSS_IDS.length, value: (s) => BOSS_IDS.filter((id) => (s.bestiary[id] ?? 0) > 0).length, title: { th: 'ผู้ล้มราชันย์', en: 'Kingslayer' },
  },
  {
    id: 'adept', name: { th: 'ชำนาญศึก', en: 'Adept' }, desc: { th: 'ความชำนาญของฮีโร่ตัวใดก็ได้ถึงระดับ 3', en: 'Reach mastery 3 with any hero' },
    goal: 3, value: (s) => s.masteryTop, title: { th: 'ผู้ชำนาญศึก', en: 'Adept' },
  },
  {
    id: 'regular', name: { th: 'ขาประจำ', en: 'Regular' }, desc: { th: 'เล่นด่านประจำวันครบ 3 วัน', en: 'Play the Daily on 3 different days' },
    goal: 3, value: (s) => s.stats.dailyDays, title: { th: 'ขาประจำสุสาน', en: 'Graveyard Regular' },
  },
  {
    id: 'shopper', name: { th: 'ลูกค้าประจำ', en: 'Good Customer' }, desc: { th: 'ซื้อของจากพ่อค้าเร่รวม 6 ครั้ง', en: 'Buy from the merchant 6 times in total' },
    goal: 6, value: (s) => s.stats.buys, item: 'lucky_die',
  },
  {
    id: 'bounty', name: { th: 'นักล่าค่าหัว', en: 'Bounty Hunter' }, desc: { th: 'ทำค่าหัวหรือเป้าหมายด่านสำเร็จ 6 ครั้ง', en: 'Complete 6 bounties or stage goals' },
    goal: 6, value: (s) => s.stats.bounties, title: { th: 'นักล่าค่าหัว', en: 'Bounty Hunter' },
  },
  {
    id: 'pactbound', name: { th: 'ผู้ผูกพันธะ', en: 'Pactbound' }, desc: { th: 'รับพันธสัญญารวม 4 ครั้ง', en: 'Accept 4 pacts in total' },
    goal: 4, value: (s) => s.stats.pacts, title: { th: 'ผู้ผูกพันธะ', en: 'Pactbound' },
  },
  {
    id: 'mutant', name: { th: 'ช่างดัดแปลง', en: 'Tinkerer' }, desc: { th: 'เลือกการกลายพันธุ์ของสกิลรวม 40 ครั้ง', en: 'Choose 40 skill mutations in total' },
    goal: 40, value: (s) => s.stats.mutations, title: { th: 'ช่างดัดแปลงวิญญาณ', en: 'Soul Tinkerer' },
  },
  {
    id: 'bosshunt', name: { th: 'สิบศพในคืนเดียว', en: 'Ten in One Night' }, desc: { th: 'ล้มบอสครบทุกตัวในโหมดล่าบอส', en: 'Fell every boss in Boss Hunt' },
    goal: HUNT_TOTAL, value: (s) => s.stats.huntBest, title: { th: 'พรานล่าบอส', en: 'Bossbane' },
  },
  // ── วัดฝีมือการกด: ให้ฉายาเท่านั้น
  {
    id: 'silencer', name: { th: 'เงียบเดี๋ยวนี้', en: 'Not Another Word' }, desc: { th: 'ขัดจังหวะศัตรูที่กำลังร่ายด้วยการพุ่งชน ท่าไม้ตาย หรือถัง รวม 25 ครั้ง', en: 'Interrupt 25 casts with a dash, your ability or a barrel' },
    goal: 25, value: (s) => s.stats.interrupts, title: { th: 'ผู้ปิดปากคนตาย', en: 'Silencer of the Dead' },
  },
  {
    id: 'breaker', name: { th: 'ล้มยักษ์', en: 'Off Balance' }, desc: { th: 'ทำให้บอสเสียหลักรวม 10 ครั้ง', en: 'Stagger bosses 10 times in total' },
    goal: 10, value: (s) => s.stats.breaks, title: { th: 'ผู้โค่นยักษ์', en: 'Giantbreaker' },
  },
  {
    id: 'flawless', name: { th: 'ไร้รอยแผล', en: 'Untouched' }, desc: { th: 'ล้มบอสโดยไม่เสีย HP เลย 1 ครั้ง', en: 'Defeat a boss without losing any HP' },
    goal: 1, value: (s) => s.stats.flawless, title: { th: 'ผู้ไร้รอยแผล', en: 'The Unscarred' },
  },
  {
    id: 'virtuoso', name: { th: 'เพลงดาบสุสาน', en: 'Grave Virtuoso' }, desc: { th: 'ล้มบอสได้เกรด S รวม 8 ครั้ง', en: 'Earn 8 S grades against bosses' },
    goal: 8, value: (s) => s.stats.sGrades, title: { th: 'ปรมาจารย์แห่งคืนสุสาน', en: 'Virtuoso of the Grave Night' },
  },
];

export const QUEST_MAP: Record<string, QuestDef> = Object.fromEntries(QUESTS.map((q) => [q.id, q]));
