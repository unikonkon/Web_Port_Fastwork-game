import type { Element, L } from '../core/types';
import type { ThemeId } from './themes';

/** prop = ของในฉากที่ทำลายได้ (หลุมศพ ถังระเบิด): ไม่เดิน ไม่ตี ไม่นับเป็นการกำจัด */
export type EnemyKind = 'normal' | 'miniboss' | 'boss' | 'warden' | 'prop';
export type EnemyMove = 'chase' | 'zigzag' | 'wobble';
/** พฤติกรรมพิเศษ (ไม่ระบุ = เดินเข้าหาผู้เล่น) */
export type EnemyAi = 'shooter' | 'charger' | 'summoner' | 'flee' | 'healer' | 'buffer' | 'stalker' | 'egg' | ThemeAiKind;
/** พฤติกรรมของศัตรูประจำฉาก (systems/ThemeAI.ts) */
export type ThemeAiKind = 'burrow' | 'lantern' | 'leech' | 'burner';
/** ท่าโจมตีของบอส — ทุกท่ามีสัญญาณเตือนก่อนโดน ยกเว้นกระสุนที่มองเห็นและหลบได้ */
export type BossAttack =
  | 'ring' | 'fan' | 'spiral' | 'slam' | 'multislam' | 'charge' | 'summon'
  // ท่าประจำตัว (systems/BossAI.ts)
  | 'lunge' | 'toll' | 'firelines' | 'toxin' | 'graves' | 'dig' | 'dusk' | 'web' | 'eggs' | 'shades';
/** ด่านกั้นตอนเข้าเฟส: ward = ม่านที่ต้องตีให้แตก, adds = ไม่รับดาเมจจนกว่าผู้คุ้มกันจะหมด */
export type BossGate = 'ward' | 'adds';
/** คุณสมบัติสุ่มของบอส */
export type BossTrait = 'frenzied' | 'embers' | 'echo' | 'veiled';
/** คุณสมบัติสุ่มของอีลิต */
export type Affix = 'swift' | 'armored' | 'volatile' | 'regen' | 'splitting' | 'frostbound' | 'warded' | 'caller';

export interface BossPhase {
  /** เฟสนี้เริ่มเมื่อ HP เหลือไม่เกินสัดส่วนนี้ (1 = ตั้งแต่ต้น) */
  below: number;
  /** ช่วงห่างระหว่างท่า (วินาที) */
  every: number;
  /** วนใช้ตามลำดับ */
  attacks: BossAttack[];
  /** ตัวคูณความเร็วเดินในเฟสนี้ */
  speed?: number;
  /** ต้องผ่านด่านกั้นก่อนเฟสนี้จะเริ่ม */
  gate?: BossGate;
}

export interface ChargeDef {
  range: number;
  windup: number;
  speed: number;
  time: number;
  rest: number;
  /** พุ่งโดนพวกเดียวกันด้วย (ล่อศัตรูตีกันเอง) */
  ram?: boolean;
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
  /** ขว้างข้ามฝูง: วงเตือนตรงจุดที่ผู้เล่นกำลังจะไป */
  lob?: { every: number; r: number; delay: number };
  charge?: ChargeDef;
  summon?: { id: string; count: number; every: number };
  death?: { explode?: { radius: number; delay: number }; split?: { id: string; count: number } };
  /** บอส: เฟสเรียงจาก HP มากไปน้อย */
  phases?: BossPhase[];
  /** บอส: ลูกน้องที่เรียกด้วยท่า summon */
  minion?: string;
  /** บอส: ผู้คุ้มกันของด่านกั้นแบบ adds */
  guardian?: string;
  /** ย้อมสีเฉพาะตัว (แทนสีของธีม) */
  tint?: number;
  /** ธาตุที่แพ้ (รับดาเมจ ×1.5) / ธาตุที่ต้าน (รับดาเมจ ×0.5) — ดาเมจกายภาพไม่มีธาตุจึงเท่าเดิมเสมอ */
  weak?: Element;
  resist?: Element;
  /** บิน/ทะลุกำแพง: ไม่ชนสิ่งกีดขวาง */
  fly?: boolean;
  /** ถือโล่: สกิลสายยิงที่มาจากด้านหน้าทำดาเมจเหลือ 25% (ตีจากด้านหลังหรือใช้สกิลพื้นที่เพื่อเลี่ยง) */
  guard?: boolean;
  /** ตัวฮีล: ฟื้น HP ให้พวกในวงเป็นจังหวะ (pct = สัดส่วนของ HP สูงสุด) */
  heal?: { every: number; radius: number; pct: number };
  /** ตัวบัฟ: พวกในวงเดินเร็วและตีแรงขึ้น */
  aura?: { radius: number; speed: number; dmg: number };
  /** ตายแล้วทิ้งแสงไว้: บริเวณนั้นสว่างชั่วคราว (ผู้ถือตะเกียง) */
  light?: boolean;
  /** แช่บ่อพิษแล้วโต — บ่อจึงไม่ทำร้ายมัน */
  soak?: boolean;
  /** ของในฉาก: ระเบิดเมื่อพัง / มีโอกาสปล่อยศัตรูออกมา */
  prop?: {
    /** รัศมีระเบิด / ดาเมจต่อศัตรูเป็นสัดส่วนของ HP สูงสุด (ไม่ระบุ = 0.6) / ผลเพิ่มต่อศัตรูในวง */
    explode?: number;
    blast?: number;
    boom?: 'ash' | 'toxin';
    hatch?: string;
    coins: [number, number];
  };
  /** คำแนะนำในสมุดบันทึกศัตรู */
  tip: L;
}

const BOSS_CHARGE: ChargeDef = { range: 9999, windup: 0.85, speed: 540, time: 0.6, rest: 0.5 };

export const ENEMIES: Record<string, EnemyDef> = {
  zombie: {
    id: 'zombie', name: { th: 'ผีดิบเขียว', en: 'Ghoul' }, texture: 'en_zombie', kind: 'normal', hp: 12, speed: 42, damage: 8, xp: 1, radius: 11, move: 'chase',
    weak: 'fire', resist: 'poison',
    tip: { th: 'เดินตรงเข้าหา มาเป็นฝูง', en: 'Walks straight at you, in numbers' },
  },
  bat: {
    id: 'bat', name: { th: 'ค้างคาวผี', en: 'Ghoul Bat' }, texture: 'en_bat', kind: 'normal', hp: 7, speed: 92, damage: 6, xp: 1, radius: 9, move: 'zigzag',
    weak: 'shock', fly: true,
    tip: { th: 'เร็วและบินซิกแซก เลือดน้อย', en: 'Fast and erratic, but fragile' },
  },
  skeleton: {
    id: 'skeleton', name: { th: 'แมงมุมสุสาน', en: 'Grave Spider' }, texture: 'en_skeleton', kind: 'normal', hp: 18, speed: 58, damage: 10, xp: 2, radius: 11, move: 'chase',
    weak: 'frost', resist: 'poison',
    tip: { th: 'เร็วกว่าผีดิบและทนกว่า', en: 'Quicker and tougher than a ghoul' },
  },
  ghost: {
    id: 'ghost', name: { th: 'วิญญาณเร่ร่อน', en: 'Wraith' }, texture: 'en_ghost', kind: 'normal', hp: 28, speed: 54, damage: 12, xp: 3, radius: 12, move: 'wobble',
    weak: 'shock', resist: 'frost', fly: true,
    tip: { th: 'ลอยส่ายไปมา คาดทางยาก', en: 'Drifts side to side; hard to predict' },
  },
  brute: {
    id: 'brute', name: { th: 'ยักษ์ตาเดียว', en: 'One-Eyed Brute' }, texture: 'en_brute', kind: 'normal', hp: 110, speed: 38, damage: 18, xp: 8, radius: 17, move: 'chase',
    weak: 'poison', resist: 'shock',
    tip: { th: 'ช้าแต่เลือดหนาและตีแรง', en: 'Slow, very tough, hits hard' },
  },
  // ── ศัตรูที่มีพฤติกรรมพิเศษ
  spitter: {
    id: 'spitter', name: { th: 'สาวกเพลิงผี', en: 'Wisp Acolyte' }, texture: 'en_spitter', kind: 'normal', hp: 14, speed: 52, damage: 9, xp: 3, radius: 11, move: 'chase',
    ai: 'shooter', range: 250, shot: { every: 2.6, speed: 150 }, tint: 0xc9b8ff,
    weak: 'frost', resist: 'fire',
    tip: { th: 'ยืนห่างแล้วยิงลูกไฟใส่ ควรกำจัดก่อน', en: 'Keeps its distance and shoots — kill it first' },
  },
  charger: {
    id: 'charger', name: { th: 'อัศวินคลั่ง', en: 'Mad Knight' }, texture: 'en_charger', kind: 'normal', hp: 40, speed: 50, damage: 15, xp: 4, radius: 12, move: 'chase',
    ai: 'charger', charge: { range: 230, windup: 0.7, speed: 430, time: 0.55, rest: 1.0, ram: true },
    weak: 'shock', resist: 'frost',
    tip: { th: 'หยุดตั้งท่าแล้วพุ่งชนตามเส้นแดง เดินออกข้างเพื่อหลบ — ล่อให้พุ่งผ่านฝูงได้ มันชนพวกเดียวกันด้วย', en: 'Winds up, then charges along the red line — sidestep it, and bait it through the horde: it hits its own side too' },
  },
  bloater: {
    id: 'bloater', name: { th: 'ซากพองพิษ', en: 'Bloated Corpse' }, texture: 'en_bloater', kind: 'normal', hp: 60, speed: 34, damage: 10, xp: 5, radius: 16, move: 'chase',
    death: { explode: { radius: 85, delay: 0.7 } }, tint: 0xffc070,
    weak: 'fire', resist: 'poison',
    tip: { th: 'ตายแล้วระเบิดเป็นวง โดนทั้งคุณและศัตรูรอบข้าง', en: 'Explodes on death, hurting you and nearby enemies alike' },
  },
  splitter: {
    id: 'splitter', name: { th: 'รังหนูสุสาน', en: 'Rat King' }, texture: 'en_splitter', kind: 'normal', hp: 70, speed: 44, damage: 12, xp: 4, radius: 16, move: 'chase',
    death: { split: { id: 'mite', count: 3 } },
    weak: 'fire',
    tip: { th: 'ตายแล้วแตกเป็นหนูตัวเล็ก 3 ตัว', en: 'Splits into three rats when it dies' },
  },
  mite: {
    id: 'mite', name: { th: 'หนูสุสาน', en: 'Grave Rat' }, texture: 'en_mite', kind: 'normal', hp: 6, speed: 105, damage: 5, xp: 1, radius: 8, move: 'zigzag',
    weak: 'poison',
    tip: { th: 'ตัวเล็กและเร็วมาก', en: 'Tiny and very fast' },
  },
  witch: {
    id: 'witch', name: { th: 'แม่มดปลุกศพ', en: 'Grave Witch' }, texture: 'en_witch', kind: 'normal', hp: 55, speed: 46, damage: 10, xp: 8, radius: 12, move: 'chase',
    ai: 'summoner', range: 300, summon: { id: 'zombie', count: 3, every: 5 },
    weak: 'fire', resist: 'shock',
    tip: { th: 'ยืนห่างและร่ายปลุกผีดิบเรื่อย ๆ พุ่งชนหรือทำให้หยุดนิ่งตอนวงม่วงขึ้นเพื่อขัดจังหวะ', en: 'Hangs back and keeps raising ghouls — dash into it or stun it during the violet ring to interrupt' },
  },
  // ── ตัวที่เข้าถึงผู้เล่นได้ (ด่าน 2–3): ฝูงที่เดินช้าตายก่อนถึงตัว ตัวเหล่านี้บังคับให้ต้องขยับ
  hound: {
    id: 'hound', name: { th: 'หนูล่าเนื้อ', en: 'Dire Rat' }, texture: 'en_hound', kind: 'normal', hp: 34, speed: 128, damage: 11, xp: 3, radius: 12, move: 'zigzag',
    ai: 'charger', charge: { range: 260, windup: 0.5, speed: 480, time: 0.55, rest: 0.9 }, tint: 0xff9a8a,
    weak: 'frost',
    tip: { th: 'วิ่งเร็วแล้วกระโจนดักทางที่คุณกำลังเดินไป เห็นเส้นแดงให้เปลี่ยนทิศ', en: 'Runs you down and pounces where you are heading — change direction when the red line shows' },
  },
  lobber: {
    id: 'lobber', name: { th: 'ยักษ์ขว้างกระดูก', en: 'Bone Lobber' }, texture: 'en_lobber', kind: 'normal', hp: 80, speed: 44, damage: 14, xp: 6, radius: 12, move: 'chase',
    ai: 'shooter', range: 400, lob: { every: 3.6, r: 66, delay: 1.05 }, tint: 0xc0cbdc,
    weak: 'poison', resist: 'shock',
    tip: { th: 'ขว้างข้ามฝูงไปดักหน้าคุณ อย่าเดินทางเดิมเมื่อเห็นวงแดง — กระดูกโดนพวกเดียวกันด้วย ล่อให้ลงกลางฝูงได้', en: 'Throws over the horde to where you are going — do not keep walking into the red ring. Bones hurt its own side too, so bait them into the crowd' },
  },
  stalker: {
    id: 'stalker', name: { th: 'เงาตามล่า', en: 'Shade Stalker' }, texture: 'en_stalker', kind: 'normal', hp: 55, speed: 62, damage: 14, xp: 6, radius: 12, move: 'chase',
    ai: 'stalker', tint: 0xa58bff,
    weak: 'fire', resist: 'poison',
    tip: { th: 'หายตัวแล้วโผล่ใกล้คุณตรงวงสีม่วง ออกจากวงแล้วสวนกลับตอนมันเพิ่งโผล่', en: 'Vanishes and strikes from the violet ring beside you — step out, then hit it as it appears' },
  },
  egg: {
    id: 'egg', name: { th: 'ไข่แมงมุม', en: 'Brood Egg' }, texture: 'en_egg', kind: 'normal', hp: 60, speed: 0, damage: 0, xp: 2, radius: 14, move: 'chase',
    ai: 'egg', summon: { id: 'skeleton', count: 4, every: 5 }, tint: 0xffffff,
    weak: 'fire', resist: 'poison',
    tip: { th: 'ฟักเป็นแมงมุม 4 ตัวใน 5 วิ ทุบก่อนฟัก', en: 'Hatches four spiders after 5s — crush it first' },
  },
  // ── ศัตรูที่ทำงานเป็นทีม
  bulwark: {
    id: 'bulwark', name: { th: 'ทหารโล่สุสาน', en: 'Crypt Bulwark' }, texture: 'en_bulwark', kind: 'normal', hp: 85, speed: 40, damage: 14, xp: 6, radius: 13, move: 'chase',
    guard: true, tint: 0x9fb4d8, weak: 'shock', resist: 'frost',
    tip: { th: 'โล่ด้านหน้ากันสกิลสายยิงเกือบหมดและบังตัวข้างหลัง ใช้สกิลพื้นที่ ลูกสมุน หรือให้เคียวตีขากลับ', en: 'Its shield stops most projectiles from the front and screens the back line — use area skills, minions or a returning scythe' },
  },
  mender: {
    id: 'mender', name: { th: 'หมอผีสมานศพ', en: 'Corpse Mender' }, texture: 'en_mender', kind: 'normal', hp: 45, speed: 48, damage: 8, xp: 7, radius: 12, move: 'chase',
    ai: 'healer', range: 290, heal: { every: 3.5, radius: 170, pct: 0.14 }, tint: 0x8be36b, weak: 'fire', resist: 'poison',
    tip: { th: 'ยืนหลังฝูงแล้วร่ายฟื้นเลือดให้พวกในวงเขียว กำจัดก่อนตัวอื่น หรือพุ่งชนตอนมันร่ายเพื่อขัดจังหวะ', en: 'Hangs back and heals everything in its green ring — kill it first, or dash into it mid-cast to interrupt' },
  },
  drummer: {
    id: 'drummer', name: { th: 'มือกลองศึก', en: 'War Drummer' }, texture: 'en_drummer', kind: 'normal', hp: 80, speed: 46, damage: 10, xp: 7, radius: 12, move: 'chase',
    ai: 'buffer', range: 210, aura: { radius: 180, speed: 1.3, dmg: 1.3 }, tint: 0xff9a5a, weak: 'poison', resist: 'shock',
    tip: { th: 'ศัตรูในวงส้มเดินเร็วและตีแรงขึ้น 30% ล้มมันแล้วฝูงจะอ่อนลงทันที', en: 'Enemies in its orange ring move and hit 30% harder — drop it and the pack weakens at once' },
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
      { below: 1, every: 2.9, attacks: ['ring', 'slam', 'charge'] },
      { below: 0.5, every: 2.2, attacks: ['ring', 'charge', 'slam'], speed: 1.15, gate: 'ward' },
    ],
    weak: 'frost', resist: 'fire',
    tip: { th: 'ทุบพื้นดักทางที่คุณเดินไป ล่อให้พุ่งชนขอบลานแล้วมันจะมึน', en: 'Slams where you are heading. Bait its charge into the arena wall to stun it' },
  },
  banshee: {
    id: 'banshee', name: { th: 'แม่นางโหยหวน', en: 'Wailing Matron' }, texture: 'en_banshee', kind: 'miniboss',
    hp: 9000, speed: 66, damage: 30, xp: 120, radius: 28, move: 'wobble', minion: 'ghost',
    phases: [
      { below: 1, every: 2.6, attacks: ['fan', 'ring', 'summon'] },
      { below: 0.5, every: 2.0, attacks: ['spiral', 'fan', 'summon'], speed: 1.1, gate: 'ward' },
    ],
    weak: 'shock', resist: 'frost', fly: true,
    tip: { th: 'ยิงกระสุนเป็นพัดและเกลียว พร้อมเรียกวิญญาณมาช่วย', en: 'Fires fans and spirals of shots and calls wraiths' },
  },

  toller: {
    id: 'toller', name: { th: 'คนตีระฆังศพ', en: 'The Toller' }, texture: 'en_toller', kind: 'miniboss',
    hp: 2500, speed: 40, damage: 24, xp: 60, radius: 30, move: 'chase', tint: 0xfee761,
    phases: [
      { below: 1, every: 3.0, attacks: ['toll', 'slam', 'ring'] },
      { below: 0.5, every: 2.5, attacks: ['toll', 'multislam', 'toll', 'ring'], speed: 1.1, gate: 'ward' },
    ],
    weak: 'shock', resist: 'poison',
    tip: { th: 'คลื่นระฆังแผ่ออกเป็นวง วิ่งไปที่ช่องว่างหรือพุ่งหลบผ่าน', en: 'Its toll spreads in a ring — reach the gap or dash through' },
  },
  baron: {
    id: 'baron', name: { th: 'พญาหนูสุสาน', en: 'The Rat Baron' }, texture: 'en_baron', kind: 'miniboss',
    hp: 2300, speed: 62, damage: 22, xp: 60, radius: 28, move: 'chase', minion: 'mite', tint: 0xffb0a0,
    charge: { range: 9999, windup: 0.6, speed: 560, time: 0.5, rest: 0.45 },
    phases: [
      { below: 1, every: 3.2, attacks: ['lunge', 'summon'] },
      { below: 0.5, every: 2.5, attacks: ['lunge', 'fan', 'lunge', 'summon'], speed: 1.15, gate: 'ward' },
    ],
    weak: 'fire', resist: 'shock',
    tip: { th: 'กระโจนติดกันสามครั้ง ดักทางทุกครั้ง ต้องเปลี่ยนทิศทุกเส้น', en: 'Pounces three times in a row, leading you each time — turn on every line' },
  },
  templar: {
    id: 'templar', name: { th: 'อัศวินเตาเผา', en: 'The Furnace Templar' }, texture: 'en_templar', kind: 'miniboss',
    hp: 9500, speed: 50, damage: 30, xp: 120, radius: 30, move: 'chase', charge: BOSS_CHARGE, minion: 'firebrand', tint: 0xff9a5a,
    phases: [
      { below: 1, every: 2.7, attacks: ['firelines', 'charge', 'fan'] },
      { below: 0.5, every: 2.1, attacks: ['firelines', 'charge', 'slam', 'summon'], speed: 1.1, gate: 'ward' },
    ],
    weak: 'frost', resist: 'fire',
    tip: { th: 'ไฟปะทุเป็นแนวตัดหน้าคุณ ยืนในช่องระหว่างแนว', en: 'Lines of fire cut across your path — stand between them' },
  },
  plaguedoc: {
    id: 'plaguedoc', name: { th: 'หมอโรคห่า', en: 'The Plague Doctor' }, texture: 'en_plaguedoc', kind: 'miniboss',
    hp: 11000, speed: 52, damage: 28, xp: 120, radius: 28, move: 'wobble', minion: 'bloater', tint: 0x9be36b,
    phases: [
      { below: 1, every: 2.6, attacks: ['toxin', 'fan', 'summon'] },
      { below: 0.5, every: 2.1, attacks: ['toxin', 'spiral', 'toxin', 'summon'], speed: 1.1, gate: 'ward' },
    ],
    weak: 'fire', resist: 'poison',
    tip: { th: 'ขว้างแอ่งพิษให้พื้นที่ยืนเหลือน้อยลงเรื่อย ๆ อย่าใช้พื้นที่เปลือง', en: 'Its toxin pools eat up the arena — do not waste the ground you have' },
  },

  // ── บอสใหญ่ (ตัวละฉาก)
  sexton: {
    id: 'sexton', name: { th: 'สัปเหร่อคลั่ง', en: 'The Mad Sexton' }, texture: 'en_sexton', kind: 'boss',
    hp: 30000, speed: 50, damage: 38, xp: 0, radius: 38, move: 'chase', charge: BOSS_CHARGE, minion: 'zombie', guardian: 'brute',
    phases: [
      { below: 1, every: 2.7, attacks: ['graves', 'slam', 'ring'] },
      { below: 0.66, every: 2.3, attacks: ['dig', 'graves', 'slam', 'ring'], speed: 1.1, gate: 'adds' },
      { below: 0.33, every: 1.9, attacks: ['dig', 'multislam', 'graves', 'charge', 'ring'], speed: 1.2, gate: 'ward' },
    ],
    weak: 'fire', resist: 'poison',
    tip: { th: 'เปิดหลุมศพล้อมคุณโดยเว้นช่องไว้หนึ่งช่อง และมุดดินไปโผล่ใต้เท้า', en: 'Opens graves around you with a single gap, and digs up beneath your feet' },
  },
  knight: {
    id: 'knight', name: { th: 'อัศวินสิ้นนาม', en: 'The Nameless Knight' }, texture: 'en_knight', kind: 'boss',
    hp: 32500, speed: 54, damage: 40, xp: 0, radius: 38, move: 'chase', charge: BOSS_CHARGE, minion: 'charger', guardian: 'bulwark',
    phases: [
      { below: 1, every: 2.5, attacks: ['charge', 'fan', 'slam'] },
      { below: 0.66, every: 2.2, attacks: ['dusk', 'fan', 'charge', 'slam'], speed: 1.1, gate: 'adds' },
      { below: 0.33, every: 1.8, attacks: ['dusk', 'spiral', 'charge', 'summon'], speed: 1.2, gate: 'ward' },
    ],
    weak: 'shock', resist: 'frost',
    tip: { th: 'ดับไฟแล้วพุ่งจากความมืดสามครั้งติดกัน อ่านเส้นแดง ล่อให้ชนขอบลานแล้วมันจะมึน', en: 'Snuffs the light and charges three times from the dark — read the lines, and bait it into the wall' },
  },
  queen: {
    id: 'queen', name: { th: 'ราชินีแมงมุม', en: 'The Brood Queen' }, texture: 'en_queen', kind: 'boss',
    hp: 35000, speed: 50, damage: 40, xp: 0, radius: 40, move: 'chase', minion: 'skeleton', guardian: 'splitter',
    phases: [
      { below: 1, every: 2.7, attacks: ['web', 'slam', 'ring', 'summon'] },
      { below: 0.66, every: 2.3, attacks: ['eggs', 'web', 'spiral', 'multislam'], speed: 1.1, gate: 'adds' },
      { below: 0.33, every: 1.9, attacks: ['eggs', 'web', 'multislam', 'fan', 'spiral'], speed: 1.2, gate: 'ward' },
    ],
    weak: 'frost', resist: 'poison',
    tip: { th: 'พ่นใยให้คุณช้าลง และวางไข่ที่ต้องทุบก่อนฟักใน 5 วิ', en: 'Slows you with webs and lays eggs you must crush within 5s' },
  },
  sovereign: {
    id: 'sovereign', name: { th: 'ราชันย์กลวง', en: 'The Hollow Sovereign' }, texture: 'en_sovereign', kind: 'boss',
    hp: 37500, speed: 52, damage: 40, xp: 0, radius: 40, move: 'chase', charge: BOSS_CHARGE, minion: 'ghost', guardian: 'stalker',
    phases: [
      { below: 1, every: 2.4, attacks: ['shades', 'slam', 'ring', 'fan'] },
      { below: 0.66, every: 2.1, attacks: ['shades', 'charge', 'toll', 'multislam'], speed: 1.1, gate: 'adds' },
      { below: 0.33, every: 1.7, attacks: ['shades', 'toll', 'charge', 'multislam', 'spiral'], speed: 1.25, gate: 'ward' },
    ],
    weak: 'poison', resist: 'shock',
    tip: { th: 'แยกร่างเงามาล้อมยิงพร้อมกันจากสามทาง แล้วสลับที่กับเงา', en: 'Splits into shades that fire from three sides at once, then trades places with one' },
  },
  warden: {
    id: 'warden', name: { th: 'ผู้คุมวิญญาณ', en: 'The Pale Warden' }, texture: 'en_warden', kind: 'warden',
    hp: 1e9, speed: 235, damage: 9999, xp: 0, radius: 22, move: 'chase',
    tip: { th: 'ฆ่าไม่ได้ โดนแล้วตายทันที ต้องหนีอย่างเดียว', en: 'Cannot be killed and kills on touch — just run' },
  },

  // ── ศัตรูประจำฉาก: เล่นกับกลไกของฉากนั้น (themes.ts → foe, พฤติกรรมอยู่ใน systems/ThemeAI.ts)
  burrower: {
    id: 'burrower', name: { th: 'ผีขุดดิน', en: 'Grave Digger' }, texture: 'en_burrower', kind: 'normal', hp: 34, speed: 52, damage: 12, xp: 4, radius: 12, move: 'chase',
    ai: 'burrow', tint: 0xd8a878,
    weak: 'frost', resist: 'poison',
    tip: { th: 'มุดดินแล้วโผล่จากหลุมศพใกล้คุณ ทุบหลุมที่มีวงเตือนทันจะทำให้มันมึนและรับดาเมจเพิ่ม', en: 'Burrows, then bursts from a grave near you. Break the marked grave in time to leave it stunned and exposed' },
  },
  lantern: {
    id: 'lantern', name: { th: 'ผู้ถือตะเกียง', en: 'Lantern Bearer' }, texture: 'en_lantern', kind: 'normal', hp: 60, speed: 48, damage: 10, xp: 7, radius: 12, move: 'chase',
    ai: 'lantern', range: 230, light: true, tint: 0xffe08a,
    weak: 'shock', resist: 'fire',
    tip: { th: 'ยืนห่างและเดินหนี กำจัดแล้วบริเวณนั้นสว่าง 14 วิ ศัตรูที่อยู่ในแสงรับดาเมจเพิ่ม 20%', en: 'Keeps away. Slay it and the spot stays lit for 14s; foes in the light take 20% more damage' },
  },
  leech: {
    id: 'leech', name: { th: 'ปลิงดูดพิษ', en: 'Mire Leech' }, texture: 'en_leech', kind: 'normal', hp: 46, speed: 50, damage: 10, xp: 5, radius: 12, move: 'chase',
    ai: 'leech', soak: true, tint: 0xd176ff,
    weak: 'fire', resist: 'poison',
    tip: { th: 'แช่บ่อพิษแล้วตัวโต เลือดหนา และตีแรงขึ้น เข้าใกล้เพื่อล่อออกมา พ้นบ่อแล้วมันจะหดลง', en: 'Soaks in poison pools to grow bigger and tougher. Step close to lure it out; it shrinks on dry ground' },
  },
  firebrand: {
    id: 'firebrand', name: { th: 'ผีเพลิง', en: 'Firebrand' }, texture: 'en_firebrand', kind: 'normal', hp: 30, speed: 74, damage: 12, xp: 4, radius: 11, move: 'chase',
    ai: 'burner', tint: 0xff8a3c,
    weak: 'frost', resist: 'fire',
    tip: { th: 'วิ่งไปจุดถังน้ำมันที่อยู่ใกล้คุณ ยืนห่างจากถัง แล้วล่อฝูงศัตรูเข้าไปแทน', en: 'Runs to light oil barrels near you. Stay clear of barrels and let the horde take the blast' },
  },

  // ── ของในฉากที่ทำลายได้ (ระบบภูมิประเทศเป็นคนวาง)
  grave: {
    id: 'grave', name: { th: 'หลุมศพ', en: 'Gravestone' }, texture: 'pp_grave', kind: 'prop', hp: 24, speed: 0, damage: 0, xp: 0, radius: 13, move: 'chase',
    prop: { coins: [1, 3] }, tint: 0xffffff,
    tip: { th: 'ทำลายแล้วได้เหรียญ', en: 'Break it for coins' },
  },
  grave_old: {
    id: 'grave_old', name: { th: 'หลุมศพเก่า', en: 'Old Grave' }, texture: 'pp_grave', kind: 'prop', hp: 24, speed: 0, damage: 0, xp: 0, radius: 13, move: 'chase',
    prop: { coins: [1, 3], hatch: 'zombie' }, tint: 0xb8d8a8,
    tip: { th: 'ทำลายแล้วได้เหรียญ แต่อาจมีผีดิบผุดขึ้นมา', en: 'Coins inside — and sometimes a ghoul' },
  },
  barrel: {
    id: 'barrel', name: { th: 'ถังน้ำมันตะเกียง', en: 'Lamp-oil Barrel' }, texture: 'pp_barrel', kind: 'prop', hp: 14, speed: 0, damage: 22, xp: 0, radius: 13, move: 'chase',
    prop: { coins: [0, 1], explode: 95 }, tint: 0xffb061,
    tip: { th: 'พังแล้วระเบิดเป็นวง โดนทั้งคุณและศัตรู พุ่งชนเพื่อเตะใส่ฝูงได้', en: 'Explodes when broken, hurting you and enemies alike — dash into it to kick it at the horde' },
  },
  barrel_ash: {
    id: 'barrel_ash', name: { th: 'ถังเถ้าวิญญาณ', en: 'Soul-ash Barrel' }, texture: 'pp_barrel_ash', kind: 'prop', hp: 14, speed: 0, damage: 14, xp: 0, radius: 13, move: 'chase',
    prop: { coins: [0, 1], explode: 100, blast: 0.35, boom: 'ash' }, tint: 0xffffff,
    tip: { th: 'ระเบิดแล้วศัตรูในวงหยุดนิ่งชั่วครู่', en: 'Its blast freezes enemies in place for a moment' },
  },
  barrel_toxin: {
    id: 'barrel_toxin', name: { th: 'ถังหมักพิษ', en: 'Blight Cask' }, texture: 'pp_barrel_toxin', kind: 'prop', hp: 14, speed: 0, damage: 14, xp: 0, radius: 13, move: 'chase',
    prop: { coins: [0, 1], explode: 110, blast: 0.35, boom: 'toxin' }, tint: 0xffffff,
    tip: { th: 'ระเบิดแล้วศัตรูในวงติดพิษหลายชั้น', en: 'Its blast piles poison onto enemies' },
  },
};

/** บอสปิดด่าน 1–2: สุ่มจากกลุ่มของด่าน (ด่าน 2 = เส้นทางละตัว บอกบนการ์ดเส้นทาง) */
export const STAGE_BOSSES: readonly (readonly string[])[] = [
  ['grave_golem', 'toller', 'baron'],
  ['banshee', 'templar', 'plaguedoc'],
];

/** คุณสมบัติสุ่มของบอส: เส้นทางอันตราย 1 ขึ้นไป และทุกตัวตั้งแต่ระดับ TRAIT_ALWAYS */
export const BOSS_TRAITS: Record<BossTrait, { name: L; desc: L }> = {
  frenzied: { name: { th: 'เร่งร้อน', en: 'Frenzied' }, desc: { th: 'โจมตีถี่ขึ้น', en: 'attacks more often' } },
  embers: { name: { th: 'รอยเพลิง', en: 'Smouldering' }, desc: { th: 'ทิ้งไฟไว้ตามทางเดิน', en: 'leaves fire in its wake' } },
  echo: { name: { th: 'เสียงสะท้อน', en: 'Echoing' }, desc: { th: 'ทุกท่ามีวงทุบตามมา', en: 'a slam follows every attack' } },
  veiled: { name: { th: 'ม่านวิญญาณ', en: 'Veiled' }, desc: { th: 'สร้างม่านใหม่ทุก 14 วิ', en: 'regrows a barrier every 14s' } },
};
export const TRAIT_IDS = Object.keys(BOSS_TRAITS) as BossTrait[];
export const TRAIT_ALWAYS = 4;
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
  'zombie', 'bat', 'skeleton', 'ghost', 'brute', 'spitter', 'charger', 'bloater', 'splitter', 'mite', 'witch', 'hound', 'lobber', 'stalker', 'bulwark', 'mender', 'drummer', 'egg', 'mimic',
  'burrower', 'lantern', 'leech', 'firebrand',
  'grave_golem', 'toller', 'baron', 'banshee', 'templar', 'plaguedoc', 'sexton', 'knight', 'queen', 'sovereign', 'warden',
];

export const AFFIXES: Record<Affix, { name: L; desc: L; tint: number }> = {
  swift: { name: { th: 'ว่องไว', en: 'Swift' }, desc: { th: 'เดินเร็วขึ้น 45%', en: 'Moves 45% faster' }, tint: 0x7dffc4 },
  armored: { name: { th: 'เกราะหนา', en: 'Armored' }, desc: { th: 'รับดาเมจครึ่งเดียว ผลักไม่ไป', en: 'Takes half damage; cannot be knocked back' }, tint: 0x9fb4d8 },
  volatile: { name: { th: 'ระเบิดได้', en: 'Volatile' }, desc: { th: 'ตายแล้วระเบิดเป็นวง', en: 'Explodes on death' }, tint: 0xff8a5a },
  regen: { name: { th: 'ฟื้นตัว', en: 'Regenerating' }, desc: { th: 'ไม่โดนตี 2 วิจะฟื้นเลือดเร็วมาก ต้องตีต่อเนื่อง', en: 'Heals fast after 2s without being hit — keep the pressure on' }, tint: 0xff9ad0 },
  splitting: { name: { th: 'แยกร่าง', en: 'Splitting' }, desc: { th: 'ตายแล้วแยกเป็น 2 ตัวธรรมดา', en: 'Splits into two normal copies on death' }, tint: 0xd8c8ff },
  frostbound: { name: { th: 'เยือกแข็ง', en: 'Frostbound' }, desc: { th: 'อยู่ใกล้แล้วคุณเดินช้าลง 30%', en: 'You move 30% slower near it' }, tint: 0xa8dcff },
  warded: { name: { th: 'มีม่านกั้น', en: 'Warded' }, desc: { th: 'ม่านรับดาเมจแทน และชาร์จใหม่เมื่อไม่โดนตี 4 วิ', en: 'A barrier absorbs damage and recharges after 4s unhit' }, tint: 0xfee761 },
  caller: { name: { th: 'เรียกพวก', en: 'Caller' }, desc: { th: 'ร่ายเรียกลูกน้อง 2 ตัวทุก 6 วิ ขัดจังหวะได้', en: 'Calls two minions every 6s; the cast can be interrupted' }, tint: 0xd176d0 },
};
export const AFFIX_IDS = Object.keys(AFFIXES) as Affix[];

/** รัศมีที่อีลิตเยือกแข็งทำให้ผู้เล่นช้า */
export const FROSTBOUND_RADIUS = 130;

/**
 * ขบวนฝูง: เกิดพร้อมกันเป็นรูปขบวน — แถวหน้าบังแถวหลัง ผู้เล่นต้องเลือกว่าจะเจาะตัวไหนก่อน
 * front = แถวหน้า (หันเข้าหาผู้เล่น), back = แถวหลัง, core = ตัวกลางขบวน
 */
export interface SquadDef {
  id: string;
  front: [string, number];
  back: [string, number];
  core?: string;
}

export const SQUADS: SquadDef[] = [
  { id: 'phalanx', front: ['bulwark', 3], back: ['spitter', 3] },
  { id: 'warband', front: ['skeleton', 5], back: ['charger', 2], core: 'drummer' },
  { id: 'coven', front: ['bulwark', 2], back: ['witch', 1], core: 'mender' },
  { id: 'rot', front: ['zombie', 6], back: ['bloater', 2], core: 'mender' },
  { id: 'hunt', front: ['hound', 4], back: ['stalker', 1] },
];
