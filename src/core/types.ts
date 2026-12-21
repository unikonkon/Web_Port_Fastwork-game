export type Lang = 'th' | 'en';

/** ข้อความ 2 ภาษา */
export interface L {
  th: string;
  en: string;
}

export type DamageType = 'phys' | 'magic';

/** ค่าพลังของผู้เล่น (คำนวณจากฮีโร่ + ไอเทม + โบนัส) */
export interface Stats {
  maxHp: number;
  regen: number; // HP ต่อวินาที
  armor: number; // ลดดาเมจที่ได้รับแบบคงที่
  speed: number; // ตัวคูณความเร็ว (1 = ปกติ)
  physDmg: number; // ตัวคูณดาเมจกายภาพ
  magicDmg: number; // ตัวคูณดาเมจเวท
  cooldown: number; // ตัวคูณคูลดาวน์ (ยิ่งน้อยยิ่งเร็ว)
  area: number; // ตัวคูณขนาดพื้นที่
  projectiles: number; // จำนวนกระสุนเพิ่ม (เฉพาะสกิลสายยิง)
  critChance: number; // 0..1
  critMult: number; // ตัวคูณคริติคอล
  pickup: number; // ตัวคูณระยะดูด EXP
  xpGain: number; // ตัวคูณ EXP
}

export type StatKey = keyof Stats;

/** ธาตุของสกิล — แต่ละธาตุติดสถานะต่างกัน และทำปฏิกิริยากันได้ (data/elements.ts) */
export type Element = 'fire' | 'frost' | 'shock' | 'poison';
