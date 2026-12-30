import type { L } from '../core/types';

/**
 * สัญลักษณ์บนเรดาร์และแผนที่ (ใช้ชุดเดียวกันทั้งสองที่ และในคำอธิบายสัญลักษณ์)
 * ทุกชนิดต่างกันที่ "รูปทรง" ด้วย ไม่ใช่แค่สี — อ่านออกแม้แยกสีไม่ได้
 */
export type MarkKind = 'you' | 'goal' | 'event' | 'merchant' | 'shrine' | 'chest' | 'vial' | 'core' | 'key' | 'elite' | 'boss' | 'warden' | 'start';

/** สีจากพาเลตต์ใน styles.css */
export const MAP_COLORS = {
  out: '#3f2631',
  deep: '#181425',
  navy: '#262b44',
  win: '#3a4466',
  slate: '#5a6988',
  winHi: '#8b9bb4',
  pale: '#c0cbdc',
  ink: '#f4efe6',
  teal: '#43e1b3',
  green: '#25956a',
  red: '#e84537',
  redHi: '#ff706d',
  maroon: '#763b36',
  sand: '#eaa56c',
  gold: '#feae34',
  purpleHi: '#d176d0',
} as const;

interface MarkDef {
  name: L;
  color: string;
  /** '#' = สีของชนิดนั้น, 'o' = เส้นขอบเข้ม, '.' = ว่าง */
  px: string[];
}

export const MARKS: Record<MarkKind, MarkDef> = {
  you: {
    name: { th: 'ตัวเรา (หัวลูกศร = ทิศที่หัน)', en: 'You (arrow = facing)' },
    color: MAP_COLORS.ink,
    // หันขวา — ทิศอื่นหมุนจากแบบนี้และแบบทแยง (YOU_DIAG)
    px: ['ooo......', 'o##oo....', 'o####oo..', '.o#####oo', '.o######o', '.o#####oo', 'o####oo..', 'o##oo....', 'ooo......'],
  },
  goal: {
    name: { th: 'เป้าหมาย / ค่าหัว', en: 'Goal / bounty' },
    color: MAP_COLORS.gold,
    px: ['...o...', '..o#o..', '.o###o.', 'o##o##o', '.o###o.', '..o#o..', '...o...'],
  },
  event: {
    name: { th: 'เหตุการณ์', en: 'Event' },
    color: MAP_COLORS.teal,
    px: ['ooooo', 'o###o', 'o###o', 'oo#oo', 'ooooo', 'oo#oo', 'ooooo'],
  },
  merchant: {
    name: { th: 'พ่อค้าเร่', en: 'Merchant' },
    color: MAP_COLORS.teal,
    px: ['ooooooooo', 'o#######o', 'o##o#o##o', 'oo#o#o#oo', '.o#ooo#o.', '.o#####o.', '.ooooooo.'],
  },
  shrine: {
    name: { th: 'ศาลเจ้า', en: 'Shrine' },
    color: MAP_COLORS.pale,
    px: ['.ooo.', 'oo#oo', 'o###o', 'oo#oo', '.o#o.', '.ooo.'],
  },
  chest: {
    name: { th: 'หีบ', en: 'Chest' },
    color: MAP_COLORS.sand,
    px: ['oooooo', 'o####o', 'oooooo', 'o####o', 'oooooo'],
  },
  vial: {
    name: { th: 'ขวดเลือด', en: 'Blood vial' },
    color: MAP_COLORS.redHi,
    px: ['.ooo.', '.o#o.', '.o#o.', 'oo#oo', 'o###o', 'ooooo'],
  },
  core: {
    name: { th: 'แก่น / ภาชนะ / ตราประทับ', en: 'Core / vessel / stamp' },
    color: MAP_COLORS.purpleHi,
    px: ['.ooo.', 'oo#oo', 'o###o', 'oo#oo', '.ooo.'],
  },
  key: {
    name: { th: 'กุญแจ / ห้องลับ', en: 'Key / vault' },
    color: MAP_COLORS.gold,
    px: ['.ooooo...', 'oo###oooo', 'o##o#####', 'oo###o#o#', '.ooooo#o#', '.....oooo'],
  },
  elite: {
    name: { th: 'อีลิต / องครักษ์บอส', en: 'Elite / boss guard' },
    color: MAP_COLORS.redHi,
    px: ['oooo', 'o##o', 'o##o', 'oooo'],
  },
  boss: {
    name: { th: 'บอส', en: 'Boss' },
    color: MAP_COLORS.purpleHi,
    px: ['.ooooooo.', 'oo#####oo', 'o#######o', 'o#oo#oo#o', 'o#oo#oo#o', 'oo#####oo', '.o#o#o#o.', '.ooooooo.'],
  },
  warden: {
    name: { th: 'ผู้คุมวิญญาณ — หนี!', en: 'Soul Warden — run!' },
    color: MAP_COLORS.red,
    px: ['ooo...ooo', 'o##o.o##o', 'o###o###o', '.o#####o.', '..o###o..', '.o#####o.', 'o###o###o', 'o##o.o##o', 'ooo...ooo'],
  },
  start: {
    name: { th: 'จุดเริ่มด่าน', en: 'Stage start' },
    color: MAP_COLORS.winHi,
    px: ['oooooo.', 'o#####o', 'o####o.', 'o#####o', 'o#oooo.', 'o#o....', 'ooo....'],
  },
};

/** ลูกศรของผู้เล่นทิศทแยง (หันขวาล่าง) */
export const YOU_DIAG = ['....oo...', '...o##o..', '..o###o..', '.o####o..', 'o#####oo.', 'o######o.', '.oo####o.', '...oo###o', '.....oooo'];

/** ลำดับในคำอธิบายสัญลักษณ์ของแผนที่ใหญ่ */
export const LEGEND: MarkKind[] = ['you', 'goal', 'event', 'merchant', 'boss', 'warden', 'elite', 'shrine', 'chest', 'vial', 'core', 'key', 'start'];

/** เรดาร์เห็นไกลเท่านี้จากผู้เล่น (px ของสนาม) — เท่ากับระยะที่ภูมิประเทศถูกโหลดไว้ */
export const RADAR_RANGE = 1150;
/** ลานสู้บอส: เผื่อขอบรอบวงเท่านี้ */
export const ARENA_PAD = 1.1;
/** ช่อง (384×384) ที่ศูนย์กลางห่างผู้เล่นไม่เกินนี้ = สำรวจแล้ว (ราวขอบจอ) และในที่มืด */
export const REVEAL = { x: 560, y: 380, dark: 290 };
/** ศัตรูทั่วไปบอกแค่ความหนาแน่น 16 ทิศ: จำนวนที่ทำให้ขีดขอบหนาขึ้น 1 / 2 / 3 ขั้น */
export const CROWD = { dirs: 16, steps: [3, 9, 20] };
/** แผนที่ใหญ่: px ของสนามต่อ 1 ช่องพิกเซลของแผนที่ (ใกล้สุด / ไกลสุด) */
export const MAP_SCALE = { min: 10, max: 40 };
