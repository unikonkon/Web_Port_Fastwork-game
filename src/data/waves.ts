import { PACE } from '../config';

/**
 * ตารางการเกิดศัตรูรายช่วงคลื่น (index = ช่วงที่) — รอบหนึ่งมี 3 ด่าน ด่านละ 4 ช่วง ช่วงละ WAVE_STEP วินาที (45 วิ เมื่อด่านยาว 3 นาที)
 * rate = ศัตรูต่อวินาที (ก่อนคูณระดับความยาก), weights = น้ำหนักสุ่มชนิด
 * จำนวนตัวตั้งใจให้น้อยพอที่จะอ่านทีละตัวได้ — แต่ละตัวจึงแข็ง เจ็บ และให้ของมากขึ้นแทน (data/difficulty.ts → CURVE.hp / dmg / worth)
 * ความหนาแน่นต่อวินาทีไม่ขึ้นกับความยาวด่าน — ด่านสั้นลงแปลว่าไต่ตารางเร็วขึ้น ไม่ใช่ศัตรูแน่นขึ้น
 */
export interface WaveDef {
  rate: number;
  weights: Record<string, number>;
  /** โอกาสเกิดเป็นอีลิต (ดรอปหีบ) */
  elite: number;
  /** จำนวนขบวนฝูง (data/enemies.ts → SQUADS) ที่เกิดในช่วงนี้ */
  squads?: number;
  /** โอกาสผุดจากดินกลางจอ (ระยะ OPENING.dist) แทนการเดินมาจากขอบจอ */
  rise?: number;
}

/**
 * เปิดรอบ: ผีดิบเดินจากขอบจอถึงตัวใช้ ~17 วิ ต้นรอบจึงว่างและเลเวลช้า
 * มีฝูงเล็กผุดจากดินทันทีที่เริ่ม และช่วงคลื่นแรกบางส่วนผุดกลางจอ (มีวงเตือน ห่างพอให้ถอย)
 * EXP ต่อเลเวลเพิ่มขึ้นเรื่อย ๆ ศัตรูที่เพิ่มช่วงนี้จึงเร่งเลเวลแรก ๆ แต่แทบไม่เปลี่ยนเลเวลตอนเจอบอส
 */
export const OPENING = { pack: 8, at: 0.6, dist: [270, 400] as [number, number] };

export const WAVES: WaveDef[] = [
  // ── ด่าน 1
  { rate: 1.8, weights: { zombie: 1 }, elite: 0, rise: 0.35 },
  { rate: 1.9, weights: { zombie: 3, bat: 2 }, elite: 0.006 },
  { rate: 2.2, weights: { zombie: 2, bat: 2, skeleton: 2, spitter: 0.5 }, elite: 0.008, squads: 1 },
  { rate: 2.6, weights: { bat: 2, skeleton: 3, ghost: 1, spitter: 0.6, charger: 0.5 }, elite: 0.01 },
  // ── ด่าน 2
  { rate: 2.5, weights: { skeleton: 3, ghost: 2, brute: 0.5, charger: 0.6, bloater: 0.5, bulwark: 0.4, hound: 0.3 }, elite: 0.01, squads: 1 },
  { rate: 2.9, weights: { zombie: 2, skeleton: 2, ghost: 2, brute: 1, spitter: 0.6, splitter: 0.5, mender: 0.12, hound: 0.42, lobber: 0.3 }, elite: 0.012 },
  { rate: 3.3, weights: { bat: 3, ghost: 3, brute: 1, charger: 0.7, bloater: 0.6, witch: 0.15, drummer: 0.12, hound: 0.48, stalker: 0.4 }, elite: 0.012, squads: 1 },
  { rate: 3.8, weights: { skeleton: 3, ghost: 3, brute: 1.5, spitter: 0.7, splitter: 0.6, bulwark: 0.5, mender: 0.14, hound: 0.48, lobber: 0.4, stalker: 0.4 }, elite: 0.013, squads: 1 },
  // ── ด่าน 3
  { rate: 3.6, weights: { zombie: 2, bat: 2, skeleton: 2, ghost: 3, brute: 2, charger: 0.8, bloater: 0.7, witch: 0.2, drummer: 0.15, hound: 2, lobber: 0.8, stalker: 0.8 }, elite: 0.014, squads: 1 },
  { rate: 4, weights: { skeleton: 3, ghost: 3, brute: 2, spitter: 0.8, charger: 0.8, splitter: 0.7, bulwark: 0.6, mender: 0.16, hound: 2, lobber: 1, stalker: 1 }, elite: 0.015, squads: 1 },
  { rate: 4.5, weights: { zombie: 2, bat: 2, skeleton: 3, ghost: 3, brute: 2.5, charger: 0.8, bloater: 0.7, witch: 0.2, drummer: 0.18, hound: 2.4, lobber: 1, stalker: 1.2 }, elite: 0.016, squads: 1 },
  { rate: 5, weights: { skeleton: 3, ghost: 3, brute: 2.5, spitter: 0.8, charger: 0.8, splitter: 0.7, witch: 0.2, bulwark: 0.6, mender: 0.18, drummer: 0.18, hound: 2.4, lobber: 1.2, stalker: 1.2 }, elite: 0.016, squads: 2 },
  // บอสใหญ่ออกแล้ว
  { rate: 2.4, weights: { skeleton: 2, ghost: 2, brute: 1, charger: 0.4, bulwark: 0.3, hound: 0.4 }, elite: 0.01 },
];

/** ระหว่างสู้บอสปิดด่าน (ด่าน 1–2): ศัตรูเกิดช้าลง ให้มีจังหวะสู้บอส */
export const STAGE_BOSS_SPAWN = 0.4;

/** โหมดไม่สิ้นสุด: หลังล้มบอสแล้ว วนใช้คลื่นช่วงที่ 6–11 */
export const ENDLESS_LOOP: [number, number] = [6, 11];

/** HP ศัตรูเพิ่มตามเวลา: +15% ต่อนาทีที่สมดุลต้นแบบ × PACE (รอบ 9 นาที = +20% ต่อนาที ปลายรอบแข็งเท่าเดิมที่ ×2.8) */
export const HP_GROWTH_PER_MIN = 0.15 * PACE;
