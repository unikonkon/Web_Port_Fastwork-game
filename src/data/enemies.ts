import type { L } from '../core/types';
import type { ThemeId } from './themes';

export type EnemyKind = 'normal' | 'miniboss' | 'boss' | 'warden';
export type EnemyMove = 'chase' | 'zigzag' | 'wobble';
/** พฤติกรรมพิเศษ (ไม่ระบุ = เดินเข้าหาผู้เล่น) */
export type EnemyAi = 'shooter' | 'charger' | 'summoner' | 'flee';
/** ท่าโจมตีของบอส — ทุกท่ามีสัญญาณเตือนก่อนโดน ยกเว้นกระสุนที่มองเห็นและหลบได้ */
export type BossAttack = 'ring' | 'fan' | 'spiral' | 'slam' | 'multislam' | 'charge' | 'summon';
/** คุณสมบัติสุ่มของอีลิต */
export type Affix = 'swift' | 'armored' | 'volatile';

export interface BossPhase {
  /** เฟสนี้เริ่มเมื่อ HP เหลือไม่เกินสัดส่วนนี้ (1 = ตั้งแต่ต้น) */
  below: number;
  /** ช่วงห่างระหว่างท่า (วินาที) */
  every: number;
  /** วนใช้ตามลำดับ */
  attacks: BossAttack[];
  /** ตัวคูณความเร็วเดินในเฟสนี้ */
  speed?: number;
}

export interface ChargeDef {
  range: number;
  windup: number;
  speed: number;
  time: number;
  rest: number;
}

export interface EnemyDef {
  id: string;
  name: L;
  texture: string;
  kind: EnemyKind;
  hp: number;
  speed: number;
  damage: number;
  xp: number;
  radius: number;
  move: EnemyMove;
  ai?: EnemyAi;
  /** ระยะที่ตัวยิงไกล/ตัวเรียกพวกพยายามรักษาไว้ */
  range?: number;
  shot?: { every: number; speed: number };
  charge?: ChargeDef;
  summon?: { id: string; count: number; every: number };
  death?: { explode?: { radius: number; delay: number }; split?: { id: string; count: number } };
  /** บอส: เฟสเรียงจาก HP มากไปน้อย */
  phases?: BossPhase[];
  /** บอส: ลูกน้องที่เรียกด้วยท่า summon */
  minion?: string;
  /** ย้อมสีเฉพาะตัว (แทนสีของธีม) */
  tint?: number;
  /** คำแนะนำในสมุดบันทึกศัตรู */
  tip: L;
}

const BOSS_CHARGE: ChargeDef = { range: 9999, windup: 0.85, speed: 540, time: 0.6, rest: 0.5 };

export const ENEMIES: Record<string, EnemyDef> = {
  zombie: {
    id: 'zombie', name: { th: 'ผีดิบเขียว', en: 'Ghoul' }, texture: 'en_zombie', kind: 'normal', hp: 12, speed: 42, damage: 8, xp: 1, radius: 11, move: 'chase',
    tip: { th: 'เดินตรงเข้าหา มาเป็นฝูง', en: 'Walks straight at you, in numbers' },
  },
  bat: {
    id: 'bat', name: { th: 'ค้างคาวผี', en: 'Ghoul Bat' }, texture: 'en_bat', kind: 'normal', hp: 7, speed: 92, damage: 6, xp: 1, radius: 9, move: 'zigzag',
    tip: { th: 'เร็วและบินซิกแซก เลือดน้อย', en: 'Fast and erratic, but fragile' },
  },
  skeleton: {
    id: 'skeleton', name: { th: 'แมงมุมสุสาน', en: 'Grave Spider' }, texture: 'en_skeleton', kind: 'normal', hp: 18, speed: 58, damage: 10, xp: 2, radius: 11, move: 'chase',
    tip: { th: 'เร็วกว่าผีดิบและทนกว่า', en: 'Quicker and tougher than a ghoul' },
  },
  ghost: {
    id: 'ghost', name: { th: 'วิญญาณเร่ร่อน', en: 'Wraith' }, texture: 'en_ghost', kind: 'normal', hp: 28, speed: 54, damage: 12, xp: 3, radius: 12, move: 'wobble',
    tip: { th: 'ลอยส่ายไปมา คาดทางยาก', en: 'Drifts side to side; hard to predict' },
  },
  brute: {
    id: 'brute', name: { th: 'ยักษ์ตาเดียว', en: 'One-Eyed Brute' }, texture: 'en_brute', kind: 'normal', hp: 110, speed: 38, damage: 18, xp: 8, radius: 17, move: 'chase',
    tip: { th: 'ช้าแต่เลือดหนาและตีแรง', en: 'Slow, very tough, hits hard' },
  },
  // ── ศัตรูที่มีพฤติกรรมพิเศษ
  spitter: {
    id: 'spitter', name: { th: 'สาวกเพลิงผี', en: 'Wisp Acolyte' }, texture: 'en_spitter', kind: 'normal', hp: 14, speed: 52, damage: 9, xp: 3, radius: 11, move: 'chase',
    ai: 'shooter', range: 250, shot: { every: 2.6, speed: 150 }, tint: 0xc9b8ff,
    tip: { th: 'ยืนห่างแล้วยิงลูกไฟใส่ ควรกำจัดก่อน', en: 'Keeps its distance and shoots — kill it first' },
  },
  charger: {
    id: 'charger', name: { th: 'อัศวินคลั่ง', en: 'Mad Knight' }, texture: 'en_charger', kind: 'normal', hp: 40, speed: 50, damage: 15, xp: 4, radius: 12, move: 'chase',
    ai: 'charger', charge: { range: 230, windup: 0.7, speed: 430, time: 0.55, rest: 1.0 },
    tip: { th: 'หยุดตั้งท่าแล้วพุ่งชนตามเส้นแดง เดินออกข้างเพื่อหลบ', en: 'Winds up, then charges along the red line — sidestep it' },
  },
  bloater: {
    id: 'bloater', name: { th: 'ซากพองพิษ', en: 'Bloated Corpse' }, texture: 'en_bloater', kind: 'normal', hp: 60, speed: 34, damage: 10, xp: 5, radius: 16, move: 'chase',
    death: { explode: { radius: 85, delay: 0.7 } }, tint: 0xffc070,
    tip: { th: 'ตายแล้วระเบิดเป็นวง โดนทั้งคุณและศัตรูรอบข้าง', en: 'Explodes on death, hurting you and nearby enemies alike' },
  },
  splitter: {
    id: 'splitter', name: { th: 'รังหนูสุสาน', en: 'Rat King' }, texture: 'en_splitter', kind: 'normal', hp: 70, speed: 44, damage: 12, xp: 4, radius: 16, move: 'chase',
    death: { split: { id: 'mite', count: 3 } },
    tip: { th: 'ตายแล้วแตกเป็นหนูตัวเล็ก 3 ตัว', en: 'Splits into three rats when it dies' },
  },
  mite: {
    id: 'mite', name: { th: 'หนูสุสาน', en: 'Grave Rat' }, texture: 'en_mite', kind: 'normal', hp: 6, speed: 105, damage: 5, xp: 1, radius: 8, move: 'zigzag',
    tip: { th: 'ตัวเล็กและเร็วมาก', en: 'Tiny and very fast' },
  },
  witch: {
    id: 'witch', name: { th: 'แม่มดปลุกศพ', en: 'Grave Witch' }, texture: 'en_witch', kind: 'normal', hp: 55, speed: 46, damage: 10, xp: 8, radius: 12, move: 'chase',
    ai: 'summoner', range: 300, summon: { id: 'zombie', count: 3, every: 5 },
    tip: { th: 'ยืนห่างและปลุกผีดิบขึ้นมาเรื่อย ๆ จนกว่าจะถูกกำจัด', en: 'Hangs back and keeps raising ghouls until slain' },
  },
  mimic: {
    id: 'mimic', name: { th: 'หีบเดินได้', en: 'Runaway Mimic' }, texture: 'en_mimic', kind: 'normal', hp: 260, speed: 112, damage: 0, xp: 40, radius: 13, move: 'zigzag',
    ai: 'flee', tint: 0xffffff,
    tip: { th: 'วิ่งหนีและหายไปใน 25 วิ ล่าทันจะได้หีบสมบัติ', en: 'Runs away and vanishes after 25s — catch it for a chest' },
  },

  // ── มินิบอส
  grave_golem: {
    id: 'grave_golem', name: { th: 'ปีศาจก้ามแดง', en: 'Crimson Fiend' }, texture: 'en_golem', kind: 'miniboss',
    hp: 2600, speed: 48, damage: 25, xp: 60, radius: 30, move: 'chase', charge: BOSS_CHARGE,
    phases: [
      { below: 1, every: 3.0, attacks: ['ring', 'slam'] },
      { below: 0.5, every: 2.3, attacks: ['ring', 'charge', 'slam'], speed: 1.15 },
    ],
    tip: { th: 'ทุบพื้นตรงจุดที่คุณยืน และพุ่งชนเมื่อเลือดต่ำกว่าครึ่ง', en: 'Slams where you stand; starts charging below half health' },
  },
  banshee: {
    id: 'banshee', name: { th: 'แม่นางโหยหวน', en: 'Wailing Matron' }, texture: 'en_banshee', kind: 'miniboss',
    hp: 6500, speed: 66, damage: 30, xp: 120, radius: 28, move: 'wobble', minion: 'ghost',
    phases: [
      { below: 1, every: 2.6, attacks: ['fan', 'ring', 'summon'] },
      { below: 0.5, every: 2.0, attacks: ['spiral', 'fan', 'summon'], speed: 1.1 },
    ],
    tip: { th: 'ยิงกระสุนเป็นพัดและเกลียว พร้อมเรียกวิญญาณมาช่วย', en: 'Fires fans and spirals of shots and calls wraiths' },
  },

  // ── บอสใหญ่ (ตัวละฉาก)
  sexton: {
    id: 'sexton', name: { th: 'สัปเหร่อคลั่ง', en: 'The Mad Sexton' }, texture: 'en_sexton', kind: 'boss',
    hp: 24000, speed: 50, damage: 38, xp: 0, radius: 38, move: 'chase', charge: BOSS_CHARGE, minion: 'zombie',
    phases: [
      { below: 1, every: 2.8, attacks: ['slam', 'ring', 'summon'] },
      { below: 0.6, every: 2.3, attacks: ['charge', 'slam', 'ring', 'summon'], speed: 1.1 },
      { below: 0.3, every: 1.9, attacks: ['multislam', 'charge', 'ring'], speed: 1.2 },
    ],
    tip: { th: 'ทุบพื้น เรียกผีดิบ และพุ่งชน ยิ่งเลือดน้อยยิ่งถี่', en: 'Slams, raises ghouls and charges — faster as it weakens' },
  },
  knight: {
    id: 'knight', name: { th: 'อัศวินสิ้นนาม', en: 'The Nameless Knight' }, texture: 'en_knight', kind: 'boss',
    hp: 26000, speed: 54, damage: 40, xp: 0, radius: 38, move: 'chase', charge: BOSS_CHARGE, minion: 'charger',
    phases: [
      { below: 1, every: 2.6, attacks: ['charge', 'fan'] },
      { below: 0.6, every: 2.2, attacks: ['charge', 'fan', 'slam'], speed: 1.1 },
      { below: 0.3, every: 1.7, attacks: ['charge', 'charge', 'spiral', 'summon'], speed: 1.2 },
    ],
    tip: { th: 'พุ่งชนถี่มาก อ่านเส้นแดงแล้วพุ่งหลบออกข้าง', en: 'Charges relentlessly — read the red line and dash aside' },
  },
  queen: {
    id: 'queen', name: { th: 'ราชินีแมงมุม', en: 'The Brood Queen' }, texture: 'en_queen', kind: 'boss',
    hp: 28000, speed: 50, damage: 40, xp: 0, radius: 40, move: 'chase', minion: 'skeleton',
    phases: [
      { below: 1, every: 2.8, attacks: ['summon', 'ring', 'slam'] },
      { below: 0.6, every: 2.3, attacks: ['summon', 'spiral', 'multislam'], speed: 1.1 },
      { below: 0.3, every: 1.9, attacks: ['summon', 'spiral', 'multislam', 'fan'], speed: 1.2 },
    ],
    tip: { th: 'ฟักลูกแมงมุมไม่หยุด ต้องมีสกิลกวาดฝูง', en: 'Hatches spiders nonstop — bring area damage' },
  },
  sovereign: {
    id: 'sovereign', name: { th: 'ราชันย์กลวง', en: 'The Hollow Sovereign' }, texture: 'en_sovereign', kind: 'boss',
    hp: 30000, speed: 52, damage: 40, xp: 0, radius: 40, move: 'chase', charge: BOSS_CHARGE, minion: 'ghost',
    phases: [
      { below: 1, every: 2.4, attacks: ['ring', 'slam', 'fan'] },
      { below: 0.66, every: 2.0, attacks: ['spiral', 'charge', 'summon', 'multislam'], speed: 1.1 },
      { below: 0.33, every: 1.6, attacks: ['spiral', 'multislam', 'charge', 'ring', 'summon'], speed: 1.25 },
    ],
    tip: { th: 'ใช้ทุกท่า มี 3 เฟส เฟสสุดท้ายถี่และเร็วที่สุด', en: 'Uses every attack across three phases; the last is relentless' },
  },
  warden: {
    id: 'warden', name: { th: 'ผู้คุมวิญญาณ', en: 'The Pale Warden' }, texture: 'en_warden', kind: 'warden',
    hp: 1e9, speed: 235, damage: 9999, xp: 0, radius: 22, move: 'chase',
    tip: { th: 'ฆ่าไม่ได้ โดนแล้วตายทันที ต้องหนีอย่างเดียว', en: 'Cannot be killed and kills on touch — just run' },
  },
};

export const MINIBOSS_ORDER = ['grave_golem', 'banshee'] as const;
export const WARDEN_ID = 'warden';
/** บอสใหญ่ของแต่ละฉาก */
export const BOSS_BY_THEME: Record<ThemeId, string> = {
  graveyard: 'sexton',
  crypt: 'knight',
  bone_marsh: 'queen',
  necropolis: 'sovereign',
};
export const BOSS_IDS = Object.values(BOSS_BY_THEME);

/** ลำดับในสมุดบันทึกศัตรู */
export const BESTIARY_ORDER = [
  'zombie', 'bat', 'skeleton', 'ghost', 'brute', 'spitter', 'charger', 'bloater', 'splitter', 'mite', 'witch', 'mimic',
  'grave_golem', 'banshee', 'sexton', 'knight', 'queen', 'sovereign', 'warden',
];

export const AFFIXES: Record<Affix, { name: L; tint: number }> = {
  swift: { name: { th: 'ว่องไว', en: 'Swift' }, tint: 0x7dffc4 },
  armored: { name: { th: 'เกราะหนา', en: 'Armored' }, tint: 0x9fb4d8 },
  volatile: { name: { th: 'ระเบิดได้', en: 'Volatile' }, tint: 0xff8a5a },
};
export const AFFIX_IDS = Object.keys(AFFIXES) as Affix[];
