/**
 * ตารางการเกิดศัตรูรายนาที (index = นาทีที่)
 * rate = ศัตรูต่อวินาที (ก่อนคูณระดับความยาก), weights = น้ำหนักสุ่มชนิด
 */
export interface WaveDef {
  rate: number;
  weights: Record<string, number>;
  /** โอกาสเกิดเป็นอีลิต (ดรอปหีบ) */
  elite: number;
}

export const WAVES: WaveDef[] = [
  { rate: 1.3, weights: { zombie: 1 }, elite: 0 },
  { rate: 2.0, weights: { zombie: 3, bat: 2 }, elite: 0.006 },
  { rate: 2.8, weights: { zombie: 2, bat: 2, skeleton: 2 }, elite: 0.008 },
  { rate: 3.6, weights: { bat: 2, skeleton: 3, ghost: 1 }, elite: 0.01 },
  { rate: 4.4, weights: { skeleton: 3, ghost: 2, brute: 0.5 }, elite: 0.01 },
  { rate: 5.2, weights: { zombie: 2, skeleton: 2, ghost: 2, brute: 1 }, elite: 0.012 },
  { rate: 6.0, weights: { bat: 3, ghost: 3, brute: 1 }, elite: 0.012 },
  { rate: 7.0, weights: { skeleton: 3, ghost: 3, brute: 1.5 }, elite: 0.014 },
  { rate: 8.0, weights: { zombie: 2, bat: 2, skeleton: 2, ghost: 3, brute: 2 }, elite: 0.015 },
  { rate: 9.0, weights: { skeleton: 3, ghost: 3, brute: 2.5 }, elite: 0.016 },
  // นาทีที่ 10+ (ช่วงบอส)
  { rate: 4.0, weights: { skeleton: 2, ghost: 2, brute: 1 }, elite: 0.01 },
];

/** HP ศัตรูเพิ่มตามเวลา: +18% ต่อนาที */
export const HP_GROWTH_PER_MIN = 0.18;
