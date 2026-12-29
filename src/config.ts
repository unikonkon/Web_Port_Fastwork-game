/** ค่าคงที่หลักของเกม — ปรับสมดุลภาพรวมได้ที่นี่ */
export const GAME_W = 1280;
export const GAME_H = 720;

/** รอบหนึ่งมี 3 ด่าน ด่านละ 3 นาที — ครบเวลาแล้วบอสปิดด่านออก (ด่านสุดท้าย = บอสใหญ่) */
export const STAGE_LEN = 180;
export const STAGES = 3;
/** ความยาวรอบไม่นับเวลาสู้บอส (วินาที) — บอสออกเมื่อครบเวลาด่าน เวลาด่านถัดไปเริ่มนับหลังเลือกเส้นทาง */
export const RUN_DURATION = STAGE_LEN * STAGES;
/** แต่ละด่านแบ่งเป็น 4 ช่วงคลื่น (data/waves.ts) ช่วงละ STAGE_LEN / 4 วินาที */
export const WAVE_STEPS = 4;
export const WAVE_STEP = STAGE_LEN / WAVE_STEPS;
/**
 * อัตราเร่งของรอบ เทียบกับสมดุลต้นแบบที่จูนไว้ที่ด่านละ 240 วินาที
 * ทุกอย่างที่ "สะสมตามเวลา" คูณค่านี้ (EXP และเหรียญต่อการกำจัด, HP ศัตรูที่โตต่อนาที, โอกาสหีบ/ขวดเลือด, ความชำนาญต่อรอบ)
 * ผู้เล่นจึงมาถึงบอสแต่ละตัวด้วยบิลด์ระดับเดิม และบอสใช้ค่าพลังเดิมได้ — เปลี่ยนความยาวด่านที่ STAGE_LEN ที่เดียว ที่เหลือปรับตาม
 */
export const PACE = 240 / STAGE_LEN;

export const MAX_ENEMIES = 500;
export const MAX_GEMS = 350;
/** ช่องสกิลตอนเริ่มรอบ — ล้มบอสปิดด่านแล้วได้ภาชนะวิญญาณ เพิ่มทีละช่องจนถึง MAX_SKILL_SLOTS */
export const START_SKILL_SLOTS = 4;
export const MAX_SKILL_SLOTS = 6;
export const MAX_ITEM_SLOTS = 6;
/** จำนวนการ์ดที่ให้เลือกตอนเลเวลอัป (ปุ่มเลข 1–4) */
export const OFFER_COUNT = 4;
export const SKILL_MAX_LEVEL = 5;
export const REROLLS_PER_RUN = 2;
export const BANISHES_PER_RUN = 2;

export const BASE_MOVE_SPEED = 150; // px/s
export const BASE_PICKUP_RANGE = 70; // px
export const PLAYER_RADIUS = 12;
export const PLAYER_IFRAMES = 0.45; // s

/** เกราะ: ลดดาเมจเป็นสัดส่วน (2 → 12%, 7 → 33%, 14 → 50%) มีเพดาน — ไม่ใช่ลบตรง ๆ ซึ่งทำให้ศัตรูตัวเล็กตีไม่เข้า */
export function armorCut(armor: number): number {
  return Math.min(0.6, Math.max(0, armor) / (Math.max(0, armor) + 14));
}

export const GRID_CELL = 64;

/** ลำดับการวาด (depth) */
export const DEPTH = {
  ground: 0,
  decor: 5,
  aura: 8,
  zone: 6,
  pickup: 10,
  /** วงและแสงของสกิลผู้เล่น: ใต้ศัตรู ฝูงจึงเห็นชัดเสมอ */
  glow: 18,
  enemy: 20,
  solid: 22,
  /** กระสุนของผู้เล่น: เหนือศัตรู แต่ใต้เส้นเตือนของท่าศัตรู */
  shot: 24,
  ally: 26,
  player: 30,
  /** กระสุนของศัตรู */
  projectile: 40,
  fx: 50,
  dmgText: 60,
  vignette: 90,
  fog: 91,
} as const;
