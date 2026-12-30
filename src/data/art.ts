/**
 * จุดเสียบ asset จริง (Kenney Tiny Dungeon — CC0)
 *
 * ไฟล์อยู่ที่ public/assets/kenney_tiny-dungeon/ (ดาวน์โหลดจาก https://kenney.nl/assets/tiny-dungeon)
 * เลข frame นับจากซ้ายบนของ Tilemap/tilemap_packed.png แถวละ 12 ช่อง เริ่มที่ 0 (ทั้งหมด 132 ช่อง)
 * texture ที่ไม่ได้ override หรือโหลดชีตไม่ได้ จะใช้ภาพที่วาดด้วยโค้ดใน BootScene แทน
 */
export interface SheetDef {
  url: string;
  frameWidth: number;
  frameHeight: number;
}

export const SHEETS: Record<string, SheetDef> = {
  tinyDungeon: { url: 'assets/kenney_tiny-dungeon/Tilemap/tilemap_packed.png', frameWidth: 16, frameHeight: 16 },
};

export interface SpriteOverride {
  sheet: keyof typeof SHEETS;
  frame: number;
  /** ขนาดที่จะแสดง (px) — ใช้ผลคูณของ 16 เพื่อให้พิกเซลคมเท่ากัน */
  size: number;
  /** เปลี่ยนสีทีละสีของชีต (hex → hex ในจานสีเดียวกัน) — ใช้แยกตัวละครที่ใช้ช่องเดียวกัน */
  swap?: Record<string, string>;
  /** หมุนภาพทีละ 90° ตามเข็มนาฬิกา (กระสุนต้องชี้ไปทางขวา) */
  quarterTurns?: number;
}

const td = (frame: number, size: number, quarterTurns = 0): SpriteOverride => ({ sheet: 'tinyDungeon', frame, size, quarterTurns });

/** key = ชื่อ texture ในเกม */
export const SPRITE_OVERRIDES: Record<string, SpriteOverride> = {
  // ฮีโร่
  hero_aster: td(84, 32), // พ่อมดหมวกม่วง
  hero_morrow: td(99, 32), // หญิงชุดม่วง
  hero_vex: td(112, 32), // นักล่าคาดผ้าเขียว
  hero_sable: td(88, 32), // ผู้ปลุกศพ
  // คนเฝ้าป่าช้าหมวกเขา: ช่องเดียวกับผู้ถือตะเกียง/สัปเหร่อ จึงเปลี่ยนเหล็กเป็นเขียวพิษ
  hero_bram: { ...td(87, 32), swap: { '#c0cbdc': '#69ffd4', '#8b9bb4': '#43e1b3', '#5a6988': '#25956a' } },
  // ศัตรู
  en_zombie: td(108, 32), // ผีดิบเขียว
  en_bat: td(120, 32),
  en_skeleton: td(122, 32), // แมงมุมสุสาน
  en_ghost: td(121, 32),
  en_brute: td(109, 48), // ยักษ์ตาเดียว
  en_spitter: td(86, 32), // สาวกเพลิงผี (ย้อมม่วงอ่อนใน enemies.ts)
  en_charger: td(96, 32), // อัศวินคลั่ง
  en_bloater: td(108, 48), // ซากพองพิษ (ตัวใหญ่ ย้อมส้ม)
  en_splitter: td(124, 48), // รังหนูสุสาน
  en_mite: td(123, 32), // หนูสุสาน
  en_witch: td(100, 32), // แม่มดปลุกศพ
  en_mimic: td(92, 32), // หีบเดินได้
  en_bulwark: td(97, 32), // ทหารโล่ (ย้อมเหล็ก)
  en_mender: td(100, 32), // หมอผีสมานศพ (ย้อมเขียว)
  en_drummer: td(111, 32), // มือกลองศึก (ย้อมส้ม)
  // ศัตรูประจำฉาก (ย้อมสีใน enemies.ts)
  en_burrower: td(110, 32), // ผีขุดดิน (ก้ามใหญ่)
  en_lantern: td(87, 32), // ผู้ถือตะเกียง
  en_leech: td(108, 32), // ปลิงดูดพิษ
  en_firebrand: td(121, 32), // ผีเพลิง
  // ตัวที่เข้าถึงผู้เล่นได้ (ด่าน 2–3)
  en_hound: td(123, 48), // หนูล่าเนื้อ
  en_lobber: td(109, 32), // ยักษ์ขว้างกระดูก
  en_stalker: td(111, 32), // เงาตามล่า
  // มินิบอส / บอส (ขยายใหญ่)
  en_toller: td(86, 80), // คนตีระฆังศพ
  en_baron: td(124, 80), // พญาหนูสุสาน
  en_templar: td(96, 80), // อัศวินเตาเผา
  en_plaguedoc: td(100, 80), // หมอโรคห่า
  en_golem: td(110, 80), // ปีศาจก้ามแดง
  en_banshee: td(121, 80), // แม่นางโหยหวน
  en_sovereign: td(111, 96), // ราชันย์กลวง (ร่างคลุมผ้าตาแดง)
  en_sexton: td(87, 96), // สัปเหร่อคลั่ง
  en_knight: td(97, 96), // อัศวินสิ้นนาม
  en_queen: td(122, 96), // ราชินีแมงมุม
  // en_warden ใช้ภาพที่วาดด้วยโค้ด (เคียวดำ) — ชีตนี้ไม่มียมทูต
  // กระสุน
  pr_dagger: td(103, 16, 1),
  pr_lance: td(131, 32, 1),
  pr_scythe: td(119, 32), // ขวานหมุน
  // ของเก็บ
  chest: td(89, 32),
  heal: td(115, 32),
  // อาวุธในมือฮีโร่ (data/outfits.ts)
  wp_knife: td(103, 32),
  wp_axe: td(119, 32),
  wp_hammer: td(117, 32),
  wp_staff: td(129, 32),
  altar: td(74, 48), // แท่นบูชา (ทั่ง)
  vessel: td(116, 32), // ภาชนะวิญญาณ (+1 ช่องสกิล)
  // ตัวละครและของในเหตุการณ์
  npc_merchant: td(85, 32), // พ่อค้าเร่
  npc_stall: td(72, 32), // โต๊ะขายของ
  obelisk: td(55, 48), // ศิลาพันธะ
  casket: td(54, 48), // โลงวิญญาณ (ค่าหัว: ปกป้อง)
  shrine: td(56, 48), // ศาลเจ้า (บ่อศักดิ์สิทธิ์)
  gate: td(9, 64), // ประตูผี
  coffin: td(54, 48), // โลงต้องสาป (ย้อมแดง)
  // ลูกสมุนของผู้เล่น
  mn_servant: td(98, 32), // ศพรับใช้
  mn_totem: td(130, 32), // เสาอสนี
  mn_mine: td(125, 32), // กับดักหมอกพิษ
  // ของในฉากที่ทำลายได้ / สิ่งกีดขวาง / พื้นที่อันตราย
  pp_grave: td(65, 32),
  pp_barrel: td(82, 32),
  pp_barrel_ash: { ...td(82, 32), swap: { '#bd6c4a': '#9b4ca3', '#eaa56c': '#d176d0' } }, // ถังเถ้าวิญญาณ
  pp_barrel_toxin: { ...td(82, 32), swap: { '#bd6c4a': '#25956a', '#eaa56c': '#43e1b3' } }, // ถังหมักพิษ
  sd_cross: td(64, 32),
  sd_rock: td(66, 32),
  sd_pillar: td(40, 32),
  sd_stump: td(73, 32),
  sd_fence_l: td(76, 32),
  sd_fence_m: td(77, 32),
  sd_fence_r: td(78, 32),
  zn_spikes: td(41, 48),
  // ของประดับฉากในหน้าเมนู (ในสนามใช้ของประดับแบนที่วาดด้วยโค้ด เพื่อไม่ให้สับสนกับสิ่งกีดขวาง)
  deco_tomb: td(65, 32),
  deco_cross: td(64, 32),
  deco_pillar: td(82, 32), // ถัง
  deco_bush: td(66, 32), // ก้อนหิน
};

/** ตำแหน่งตาของศัตรูในช่อง 16×16 ของชีต: frame → [x, y, กว้าง, สูง] ต่อข้าง (ใช้วาดตาเรืองในความมืด) */
export const EYES: Record<number, readonly (readonly [number, number, number, number])[]> = {
  86: [[6, 7, 2, 1], [9, 7, 2, 1]],
  87: [[6, 7, 1, 2], [10, 7, 1, 2]],
  92: [[7, 5, 2, 2]],
  96: [[6, 7, 1, 2], [10, 7, 1, 2]],
  97: [[6, 7, 1, 2], [10, 7, 1, 2]],
  100: [[6, 8, 2, 1], [9, 8, 2, 1]],
  108: [[6, 7, 1, 2], [9, 7, 1, 2]],
  109: [[7, 6, 3, 2]],
  110: [[6, 8, 1, 1], [9, 8, 1, 1]],
  111: [[6, 8, 1, 1], [10, 8, 1, 1]],
  120: [[6, 7, 1, 1], [9, 7, 1, 1]],
  121: [[6, 6, 2, 2], [9, 6, 2, 2]],
  122: [[6, 10, 1, 1], [9, 10, 1, 1]],
  123: [[9, 11, 1, 1], [11, 11, 1, 1]],
  124: [[9, 11, 1, 1], [11, 11, 1, 1]],
};
/** ผู้คุมวิญญาณวาดด้วยโค้ด (48×52 ใน BootScene) จึงไม่มี frame — หน่วยเดียวกัน (1/16 ของความกว้าง) */
export const WARDEN_EYES: (typeof EYES)[number] = [[6.4, 3.2, 1.2, 1.2], [8.4, 3.2, 1.2, 1.2]];
