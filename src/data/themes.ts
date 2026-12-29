import type { L } from '../core/types';

export type ThemeId = 'graveyard' | 'crypt' | 'bone_marsh' | 'necropolis';
/** พื้นที่อันตรายประจำฉาก: บ่อพิษ (อยู่ตลอด) / หนามพื้น และปล่องไฟ (ปะทุเป็นจังหวะ มีสัญญาณเตือน) */
export type ZoneKind = 'pool' | 'spikes' | 'vent';

export interface TerrainDef {
  /** สิ่งกีดขวางถาวร (texture key) — กันการเดินและกระสุนศัตรู */
  solids: string[];
  /** โอกาสที่กลุ่มสิ่งกีดขวางจะเป็นแนวรั้วยาว */
  fence: number;
  /** จำนวนกลุ่มสิ่งกีดขวางโดยเฉลี่ยต่อช่องแผนที่ (384×384) */
  solidRate: number;
  /** ของที่ทำลายได้ [id ศัตรูชนิด prop, น้ำหนัก] และจำนวนโดยเฉลี่ยต่อช่อง */
  props: [string, number][];
  propRate: number;
  zone?: ZoneKind;
  zoneRate: number;
  /** ความมืด 0..1 — มองเห็นได้แคบลง */
  dark: number;
}

export interface ThemeDef {
  id: ThemeId;
  name: L;
  /** กลไกเฉพาะฉาก (แสดงตอนเลือกเส้นทาง) */
  mechanic: L;
  bg: number;
  ground: [number, number];
  speck: number;
  decor: number;
  decorKinds: string[]; // texture keys ของประดับที่เดินทับได้
  enemyTint: number;
  vignette: number;
  /** ศัตรูประจำฉาก: share = สัดส่วนที่แทนที่ศัตรูทั่วไป (อัตราเกิดรวมไม่เพิ่ม) */
  foe: { id: string; share: number };
  /** ตัวคูณน้ำหนักของตารางคลื่น (data/waves.ts) — แต่ละฉากจึงเจอศัตรูคนละสัดส่วน */
  bias: Record<string, number>;
  /** สนามเปลี่ยนสภาพกลางด่าน (systems/StageRules.ts) — แสดงตอนเลือกเส้นทาง */
  shift: L;
  terrain: TerrainDef;
}

/** ธีมเริ่มต้นมาจากระดับความยาก — ด่านถัดไปผู้เล่นเลือกเส้นทางเอง (data/stages.ts) */
export const THEMES: Record<ThemeId, ThemeDef> = {
  graveyard: {
    id: 'graveyard',
    name: { th: 'สุสานร้าง', en: 'Forsaken Graveyard' },
    mechanic: { th: 'หลุมศพเต็มสนาม ทำลายได้เหรียญ แต่บางหลุมมีผีดิบผุด', en: 'Graves everywhere: break them for coins, though some hide ghouls' },
    bg: 0x1b2418,
    ground: [0x243020, 0x2a3725],
    speck: 0x3b4a2f,
    decor: 0x7d8288,
    decorKinds: ['deco_grass', 'deco_stones', 'deco_bones', 'deco_grass'],
    enemyTint: 0xffffff,
    vignette: 0x030604,
    foe: { id: 'burrower', share: 0.08 },
    bias: { zombie: 1.5, splitter: 1.4, mender: 1.2, ghost: 0.7, charger: 0.8 },
    shift: { th: 'กลางด่าน: หลุมศพทยอยเปิด ทุบก่อนผีดิบจะลุก', en: 'Mid-stage: graves open one by one; break them before ghouls rise' },
    terrain: { solids: ['sd_cross', 'sd_rock'], fence: 0.5, solidRate: 0.75, props: [['grave', 3], ['grave_old', 2], ['barrel_ash', 1]], propRate: 1.8, zoneRate: 0, dark: 0 },
  },
  crypt: {
    id: 'crypt',
    name: { th: 'สุสานใต้ดิน', en: 'Sunken Crypt' },
    mechanic: { th: 'มืด มองเห็นได้แคบ มีเสาหินบังทางและหนามพื้นที่โผล่เป็นจังหวะ', en: 'Dark with short sight, stone pillars and floor spikes that rise on a rhythm' },
    bg: 0x1d1a22,
    ground: [0x29252f, 0x2f2a36],
    speck: 0x463f50,
    decor: 0x9a8f78,
    decorKinds: ['deco_bones', 'deco_skull', 'deco_stones', 'deco_bones'],
    enemyTint: 0xe8deff,
    vignette: 0x06040a,
    foe: { id: 'lantern', share: 0.03 },
    bias: { skeleton: 1.4, bat: 1.3, bulwark: 1.4, charger: 1.2, zombie: 0.6 },
    shift: { th: 'กลางด่าน: ไฟดับ ล่าผู้ถือตะเกียงเพื่อหาแสง', en: 'Mid-stage: the lights go out; hunt lantern bearers for light' },
    terrain: { solids: ['sd_pillar', 'sd_pillar', 'sd_rock'], fence: 0.15, solidRate: 1.1, props: [['grave', 2], ['barrel', 2]], propRate: 0.7, zone: 'spikes', zoneRate: 0.55, dark: 0.55 },
  },
  bone_marsh: {
    id: 'bone_marsh',
    name: { th: 'บึงกระดูก', en: 'Bone Marsh' },
    mechanic: { th: 'บ่อพิษกระจายทั่วสนาม ยืนในบ่อจะโดนกัดและเดินช้า แต่ศัตรูที่เดินผ่านก็ติดพิษ', en: 'Poison pools: standing in one hurts and slows you, but enemies wading through are poisoned too' },
    bg: 0x172224,
    ground: [0x1f2e2a, 0x243630],
    speck: 0x4f6544,
    decor: 0xd8d0b4,
    decorKinds: ['deco_bones', 'deco_skull', 'deco_grass', 'deco_bones'],
    enemyTint: 0xd6ffd6,
    vignette: 0x010604,
    foe: { id: 'leech', share: 0.07 },
    bias: { bloater: 1.6, splitter: 1.3, spitter: 1.2, brute: 0.85, charger: 0.6 },
    shift: { th: 'กลางด่าน: น้ำพิษท่วม เหลือแต่เกาะให้ยืน', en: 'Mid-stage: poison floods the marsh; only islands stay dry' },
    terrain: { solids: ['sd_rock', 'sd_stump'], fence: 0, solidRate: 0.5, props: [['grave_old', 1], ['barrel_toxin', 1]], propRate: 0.8, zone: 'pool', zoneRate: 0.85, dark: 0 },
  },
  necropolis: {
    id: 'necropolis',
    name: { th: 'นครแห่งความตาย', en: 'Crimson Necropolis' },
    mechanic: { th: 'ปล่องไฟใต้ดินปะทุเป็นจังหวะ และมีถังน้ำมันที่ระเบิดได้ ใช้ล่อศัตรูเข้าไปได้', en: 'Fire vents erupt on a rhythm and oil barrels explode — lure enemies into both' },
    bg: 0x200f14,
    ground: [0x2c1318, 0x34171d],
    speck: 0x5c2430,
    decor: 0xa8434e,
    decorKinds: ['deco_skull', 'deco_stones', 'deco_bones', 'deco_skull'],
    enemyTint: 0xffd2d2,
    vignette: 0x0a0103,
    foe: { id: 'firebrand', share: 0.07 },
    bias: { charger: 1.4, spitter: 1.3, witch: 1.3, drummer: 1.2, zombie: 0.6 },
    shift: { th: 'กลางด่าน: ไฟใต้ดินปะทุไล่เป็นแนว', en: 'Mid-stage: eruptions sweep across the field in lines' },
    terrain: { solids: ['sd_pillar', 'sd_cross'], fence: 0.3, solidRate: 0.85, props: [['barrel', 3], ['grave', 1]], propRate: 0.9, zone: 'vent', zoneRate: 0.6, dark: 0.15 },
  },
};

export const THEME_IDS = Object.keys(THEMES) as ThemeId[];
