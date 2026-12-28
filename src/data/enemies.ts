import type { Element, L } from '../core/types';
import type { ThemeId } from './themes';

/** prop = ของในฉากที่ทำลายได้ (หลุมศพ ถังระเบิด): ไม่เดิน ไม่ตี ไม่นับเป็นการกำจัด */
export type EnemyKind = 'normal' | 'miniboss' | 'boss' | 'warden' | 'prop';
export type EnemyMove = 'chase' | 'zigzag' | 'wobble';
/** พฤติกรรมพิเศษ (ไม่ระบุ = เดินเข้าหาผู้เล่น) */
export type EnemyAi = 'shooter' | 'charger' | 'summoner' | 'flee' | 'healer' | 'buffer' | ThemeAiKind;
/** พฤติกรรมของศัตรูประจำฉาก (systems/ThemeAI.ts) */
export type ThemeAiKind = 'burrow' | 'lantern' | 'leech' | 'burner';
/** ท่าโจมตีของบอส — ทุกท่ามีสัญญาณเตือนก่อนโดน ยกเว้นกระสุนที่มองเห็นและหลบได้ */
export type BossAttack = 'ring' | 'fan' | 'spiral' | 'slam' | 'multislam' | 'charge' | 'summon';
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
  prop?: { explode?: number; hatch?: string; coins: [number, number] };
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
    ai: 'charger', charge: { range: 230, windup: 0.7, speed: 430, time: 0.55, rest: 1.0 },
    weak: 'shock', resist: 'frost',
    tip: { th: 'หยุดตั้งท่าแล้วพุ่งชนตามเส้นแดง เดินออกข้างเพื่อหลบ', en: 'Winds up, then charges along the red line — sidestep it' },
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
    tip: { th: 'ยืนห่างและปลุกผีดิบขึ้นมาเรื่อย ๆ จนกว่าจะถูกกำจัด', en: 'Hangs back and keeps raising ghouls until slain' },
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
    tip: { th: 'ยืนหลังฝูงแล้วฟื้นเลือดให้พวกในวงเขียว ต้องกำจัดก่อนตัวอื่น', en: 'Hangs back and heals everything in its green ring — kill it before anything else' },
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
      { below: 1, every: 3.0, attacks: ['ring', 'slam'] },
      { below: 0.5, every: 2.3, attacks: ['ring', 'charge', 'slam'], speed: 1.15 },
    ],
    weak: 'frost', resist: 'fire',
    tip: { th: 'ทุบพื้นตรงจุดที่คุณยืน และพุ่งชนเมื่อเลือดต่ำกว่าครึ่ง', en: 'Slams where you stand; starts charging below half health' },
  },
  banshee: {
    id: 'banshee', name: { th: 'แม่นางโหยหวน', en: 'Wailing Matron' }, texture: 'en_banshee', kind: 'miniboss',
    hp: 9000, speed: 66, damage: 30, xp: 120, radius: 28, move: 'wobble', minion: 'ghost',
    phases: [
      { below: 1, every: 2.6, attacks: ['fan', 'ring', 'summon'] },
      { below: 0.5, every: 2.0, attacks: ['spiral', 'fan', 'summon'], speed: 1.1 },
    ],
    weak: 'shock', resist: 'frost', fly: true,
    tip: { th: 'ยิงกระสุนเป็นพัดและเกลียว พร้อมเรียกวิญญาณมาช่วย', en: 'Fires fans and spirals of shots and calls wraiths' },
  },

  // ── บอสใหญ่ (ตัวละฉาก)
  sexton: {
    id: 'sexton', name: { th: 'สัปเหร่อคลั่ง', en: 'The Mad Sexton' }, texture: 'en_sexton', kind: 'boss',
    hp: 30000, speed: 50, damage: 38, xp: 0, radius: 38, move: 'chase', charge: BOSS_CHARGE, minion: 'zombie',
    phases: [
      { below: 1, every: 2.8, attacks: ['slam', 'ring', 'summon'] },
      { below: 0.6, every: 2.3, attacks: ['charge', 'slam', 'ring', 'summon'], speed: 1.1 },
      { below: 0.3, every: 1.9, attacks: ['multislam', 'charge', 'ring'], speed: 1.2 },
    ],
    weak: 'fire', resist: 'poison',
    tip: { th: 'ทุบพื้น เรียกผีดิบ และพุ่งชน ยิ่งเลือดน้อยยิ่งถี่', en: 'Slams, raises ghouls and charges — faster as it weakens' },
  },
  knight: {
    id: 'knight', name: { th: 'อัศวินสิ้นนาม', en: 'The Nameless Knight' }, texture: 'en_knight', kind: 'boss',
    hp: 32500, speed: 54, damage: 40, xp: 0, radius: 38, move: 'chase', charge: BOSS_CHARGE, minion: 'charger',
    phases: [
      { below: 1, every: 2.6, attacks: ['charge', 'fan'] },
      { below: 0.6, every: 2.2, attacks: ['charge', 'fan', 'slam'], speed: 1.1 },
      { below: 0.3, every: 1.7, attacks: ['charge', 'charge', 'spiral', 'summon'], speed: 1.2 },
    ],
    weak: 'shock', resist: 'frost',
    tip: { th: 'พุ่งชนถี่มาก อ่านเส้นแดงแล้วพุ่งหลบออกข้าง', en: 'Charges relentlessly — read the red line and dash aside' },
  },
  queen: {
    id: 'queen', name: { th: 'ราชินีแมงมุม', en: 'The Brood Queen' }, texture: 'en_queen', kind: 'boss',
    hp: 35000, speed: 50, damage: 40, xp: 0, radius: 40, move: 'chase', minion: 'skeleton',
    phases: [
      { below: 1, every: 2.8, attacks: ['summon', 'ring', 'slam'] },
      { below: 0.6, every: 2.3, attacks: ['summon', 'spiral', 'multislam'], speed: 1.1 },
      { below: 0.3, every: 1.9, attacks: ['summon', 'spiral', 'multislam', 'fan'], speed: 1.2 },
    ],
    weak: 'frost', resist: 'poison',
    tip: { th: 'ฟักลูกแมงมุมไม่หยุด ต้องมีสกิลกวาดฝูง', en: 'Hatches spiders nonstop — bring area damage' },
  },
  sovereign: {
    id: 'sovereign', name: { th: 'ราชันย์กลวง', en: 'The Hollow Sovereign' }, texture: 'en_sovereign', kind: 'boss',
    hp: 37500, speed: 52, damage: 40, xp: 0, radius: 40, move: 'chase', charge: BOSS_CHARGE, minion: 'ghost',
    phases: [
      { below: 1, every: 2.4, attacks: ['ring', 'slam', 'fan'] },
      { below: 0.66, every: 2.0, attacks: ['spiral', 'charge', 'summon', 'multislam'], speed: 1.1 },
      { below: 0.33, every: 1.6, attacks: ['spiral', 'multislam', 'charge', 'ring', 'summon'], speed: 1.25 },
    ],
    weak: 'poison', resist: 'shock',
    tip: { th: 'ใช้ทุกท่า มี 3 เฟส เฟสสุดท้ายถี่และเร็วที่สุด', en: 'Uses every attack across three phases; the last is relentless' },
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
    tip: { th: 'พังแล้วระเบิดเป็นวง โดนทั้งคุณและศัตรู', en: 'Explodes when broken, hurting you and enemies alike' },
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
  'zombie', 'bat', 'skeleton', 'ghost', 'brute', 'spitter', 'charger', 'bloater', 'splitter', 'mite', 'witch', 'bulwark', 'mender', 'drummer', 'mimic',
  'burrower', 'lantern', 'leech', 'firebrand',
  'grave_golem', 'banshee', 'sexton', 'knight', 'queen', 'sovereign', 'warden',
];

export const AFFIXES: Record<Affix, { name: L; desc: L; tint: number }> = {
  swift: { name: { th: 'ว่องไว', en: 'Swift' }, desc: { th: 'เดินเร็วขึ้น 45%', en: 'Moves 45% faster' }, tint: 0x7dffc4 },
  armored: { name: { th: 'เกราะหนา', en: 'Armored' }, desc: { th: 'รับดาเมจครึ่งเดียว ผลักไม่ไป', en: 'Takes half damage; cannot be knocked back' }, tint: 0x9fb4d8 },
  volatile: { name: { th: 'ระเบิดได้', en: 'Volatile' }, desc: { th: 'ตายแล้วระเบิดเป็นวง', en: 'Explodes on death' }, tint: 0xff8a5a },
  regen: { name: { th: 'ฟื้นตัว', en: 'Regenerating' }, desc: { th: 'ไม่โดนตี 2 วิจะฟื้นเลือดเร็วมาก ต้องตีต่อเนื่อง', en: 'Heals fast after 2s without being hit — keep the pressure on' }, tint: 0xff9ad0 },
  splitting: { name: { th: 'แยกร่าง', en: 'Splitting' }, desc: { th: 'ตายแล้วแยกเป็น 2 ตัวธรรมดา', en: 'Splits into two normal copies on death' }, tint: 0xd8c8ff },
  frostbound: { name: { th: 'เยือกแข็ง', en: 'Frostbound' }, desc: { th: 'อยู่ใกล้แล้วคุณเดินช้าลง 30%', en: 'You move 30% slower near it' }, tint: 0xa8dcff },
  warded: { name: { th: 'มีม่านกั้น', en: 'Warded' }, desc: { th: 'ม่านรับดาเมจแทน และชาร์จใหม่เมื่อไม่โดนตี 4 วิ', en: 'A barrier absorbs damage and recharges after 4s unhit' }, tint: 0xfee761 },
  caller: { name: { th: 'เรียกพวก', en: 'Caller' }, desc: { th: 'เรียกลูกน้อง 2 ตัวทุก 6 วิ', en: 'Calls two minions every 6s' }, tint: 0xd176d0 },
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
];
