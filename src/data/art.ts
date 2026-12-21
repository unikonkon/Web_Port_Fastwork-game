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
  // มินิบอส / บอส (ขยายใหญ่)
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
  altar: td(74, 48), // แท่นบูชา (ทั่ง)
  // ของประดับฉาก
  deco_tomb: td(65, 32),
  deco_cross: td(64, 32),
  deco_pillar: td(82, 32), // ถัง
  deco_bush: td(66, 32), // ก้อนหิน
};
