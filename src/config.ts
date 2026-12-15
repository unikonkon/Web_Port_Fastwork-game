/** ค่าคงที่หลักของเกม — ปรับสมดุลภาพรวมได้ที่นี่ */
export const GAME_W = 1280;
export const GAME_H = 720;

/** ความยาวรอบ (วินาที) — บอสใหญ่ออกเมื่อครบเวลา */
export const RUN_DURATION = 600;
/** เวลาที่มินิบอสออก (วินาที) */
export const MINIBOSS_TIMES = [240, 480] as const;

export const MAX_ENEMIES = 500;
export const MAX_GEMS = 350;
export const MAX_SKILL_SLOTS = 6;
export const MAX_ITEM_SLOTS = 6;
export const SKILL_MAX_LEVEL = 5;
export const REROLLS_PER_RUN = 2;
export const BANISHES_PER_RUN = 2;

export const BASE_MOVE_SPEED = 150; // px/s
export const BASE_PICKUP_RANGE = 70; // px
export const PLAYER_RADIUS = 12;
export const PLAYER_IFRAMES = 0.45; // s

export const GRID_CELL = 64;

/** ลำดับการวาด (depth) */
export const DEPTH = {
  ground: 0,
  decor: 5,
  aura: 8,
  pickup: 10,
  enemy: 20,
  player: 30,
  projectile: 40,
  fx: 50,
  dmgText: 60,
  vignette: 90,
} as const;
