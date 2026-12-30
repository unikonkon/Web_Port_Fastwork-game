import type { Element, L } from '../core/types';
import type { SkillStats } from './skills';

/**
 * สกิลแตกกิ่ง 3 จุด จุดละ 3 ตัวเลือก (เลือก 1): กิ่งที่ 1 ตอนถึงเลเวล 3, กิ่งที่ 2 ตอนถึงเลเวล 5, กิ่งที่ 3 ตอนปลุกพลัง
 * การกลายพันธุ์ติดไปถึงร่างปลุกพลังด้วย สกิลเดียวกันจึงเล่นได้ 27 แบบ
 *
 * - mul / add  = ปรับค่าสกิล (คูณ / บวก)
 * - flags      = พฤติกรรมเพิ่ม: ชุดบนใช้ได้กับทุกสกิล (GameScene.damage) ชุดล่างเฉพาะบาง behaviour
 */
export interface MutFlags {
  // ── ใช้ได้กับทุกสกิล
  /** เปลี่ยน/เพิ่มธาตุของสกิล */
  element?: Element;
  /** โอกาสคริติคอลเพิ่ม (0..1) */
  crit?: number;
  /** ดาเมจเพิ่มกับศัตรูที่ HP ต่ำกว่า 30% (0.5 = +50%) */
  execute?: number;
  /** ดาเมจเพิ่มกับอีลิต มินิบอส และบอส */
  bossDmg?: number;
  /** ตัวคูณแรงผลัก */
  knock?: number;
  /** ทำให้ช้า (0..1) นาน 1.2 วิ */
  slow?: number;
  /** โอกาสทำให้หยุดนิ่ง 1 วิ */
  stun?: number;
  /** ตัวคูณดาเมจเผาไหม้/พิษที่สกิลนี้ติด */
  dot?: number;
  /** ระเบิดเป็นวงเมื่อโดน (รัศมี px, ดาเมจ 60%) */
  explode?: number;
  /** ศัตรูที่โดนรับดาเมจทุกชนิดเพิ่ม (0..1) นาน 2 วิ */
  corrode?: number;
  /** ฟื้น HP ต่อการกำจัดด้วยสกิลนี้ */
  reap?: number;
  /** ดาเมจเพิ่มกับศัตรูที่ช้าลง หนาวเย็น หรือหยุดนิ่ง */
  shatter?: number;
  /** โอกาสดรอปเหรียญ 1 เหรียญเมื่อกำจัดด้วยสกิลนี้ (0..1) */
  coin?: number;
  /** พลังยิงรวมเพิ่มเป็นสัดส่วนของจำนวนนัด: เพิ่มนัดจนเต็มเพดาน ที่เหลือเป็นดาเมจ (data/limits.ts) */
  volley?: number;
  /** สกิลที่ยิง/วางตามคูลดาวน์: พุ่งหลบแล้วสกิลทำงานทันที ไม่รอคูลดาวน์ */
  dashCast?: boolean;
  // ── เฉพาะ behaviour
  /** กระสุน: แตกเป็น n เศษเมื่อโดนครั้งแรก */
  split?: number;
  /** กระสุน: เด้งไปหาศัตรูตัวถัดไป n ครั้ง */
  ricochet?: number;
  /** fan: กางพัดกว้างขึ้น */
  wide?: boolean;
  /** fan: ขว้างรอบตัวทุกทิศ จำนวนเป็น 2 เท่า */
  ring?: boolean;
  /** boomerang: หมุนค้างที่ปลายทาง (วินาที) */
  linger?: number;
  /** chain: ดาเมจเพิ่มต่อการกระโดด */
  ramp?: number;
  /** aura: ฟื้น HP ต่อศัตรูที่โดนต่อจังหวะ */
  leech?: number;
  /** nova: คลื่นสะท้อนอีก 1 ลูก (ดาเมจ 50%) */
  echo?: boolean;
  /** smite: เล็งตัวที่ HP มากที่สุด */
  seekStrong?: boolean;
  /** smite: ทิ้งกองไฟไว้ตรงจุดที่ผ่า */
  scorch?: boolean;
  /** totem: ดูดศัตรูเข้าหาเสา */
  pull?: boolean;
  /** totem: ระเบิดเมื่อหมดอายุ (ตัวคูณดาเมจ) */
  overload?: number;
  /** trail: พุ่งหลบแล้วระเบิดที่จุดเริ่ม (ตัวคูณดาเมจ) */
  dashBlast?: number;
  /** sweep: ฟันด้านหลังด้วย */
  back?: boolean;
  /** sweep: ปล่อยคลื่นดาบพุ่งไปข้างหน้า */
  wave?: boolean;
  /** mine: ทิ้งหมอกพิษไว้ (วินาที) */
  cloud?: number;
  /** mine: ระเบิดแล้วจุดกับดักลูกข้างเคียง */
  chainMine?: boolean;
  /** vortex: ตัวคูณดาเมจของเสียงสุดท้าย */
  toll?: number;
  /** vortex: ดูดแรงขึ้นและดูดอีลิตได้ */
  grip?: boolean;
  /** echo: ร่างเงาที่ทิ้งเพิ่มตอนพุ่งหลบ */
  dashShades?: number;
  /** toss: เพดานโบนัสดาเมจจากเหรียญที่ถือเพิ่ม (0.6 = +60%) */
  hoard?: number;
  /** dice: แต้มต่ำสุด */
  minFace?: number;
  /** dice: ออก 6 ระเบิดซ้ำ */
  jackpot?: boolean;
  /** dice: ออก 1 ได้เหรียญ n */
  pity?: number;
  /** dice: แต้ม 5–6 ดาเมจ ×2, แต้ม 1–2 ไม่ทำดาเมจ */
  highRoll?: boolean;
  // ── กิ่งที่เปลี่ยนวิธีเล่น (ใช้การพุ่ง ตำแหน่ง หรือจังหวะ)
  /** lance: ปักค้างที่ปลายทาง (วินาที) พุ่งผ่านแล้วหอกพุ่งต่อ */
  plant?: number;
  /** lance: ขว้างกลับหลังด้วย (สัดส่วนดาเมจ) */
  rear?: number;
  /** lance: ทุก n ครั้งที่ร่าย หอกตกจากฟ้าเพิ่ม */
  rain?: number;
  /** chain: กระโดดสุดแล้วไหลย้อนผ่านทุกตัว (สัดส่วนดาเมจ) */
  backflow?: number;
  /** chain: ตัวสุดท้ายเป็นสายล่อฟ้า ฟ้าผ่าซ้ำตรงนั้น (ตัวคูณดาเมจ) */
  rod?: number;
  /** orbit: กะโหลกกันกระสุนศัตรู แล้วหายไปชั่วครู่ (วินาที) */
  shield?: number;
  /** orbit: หลังพุ่งหลบ หมุนเร็วและกางกว้าง (วินาที) */
  dashSpin?: number;
  /** orbit: พุ่งหลบแล้วเหวี่ยงกะโหลกออกไป (ตัวคูณดาเมจ) */
  fling?: number;
  /** familiar: ยิงตัวเดิมซ้ำแรงขึ้นต่อครั้ง (สูงสุด 5 ครั้ง) */
  focus?: number;
  /** familiar: ทุก n นัดเป็นลูกเห็บยักษ์ */
  hail?: number;
  /** familiar: โดนตีแล้วแช่แข็งรอบตัว (คูลดาวน์ วินาที) */
  hurtFreeze?: number;
  /** totem: สายฟ้าเชื่อมเสากับผู้เล่นและเสาอื่น (สัดส่วนดาเมจ) */
  link?: number;
  /** totem: พุ่งผ่านเสาแล้วปล่อยประจุ (ตัวคูณดาเมจ) */
  dashPulse?: number;
  /** totem: ยืนในวงแล้วรับดาเมจลดลง (0..1) */
  shelter?: number;
  /** trail: เดินวนให้ทางไฟบรรจบกันแล้วข้างในลุกไหม้ (ตัวคูณดาเมจ) */
  loop?: number;
  /** trail: ศัตรูที่ตายเพราะไฟทิ้งกองไฟไว้ (วินาที) */
  kindle?: number;
  /** trail: กองไฟเผากระสุนศัตรู */
  burnShots?: boolean;
  /** vortex: พุ่งชนระฆังแล้วเสียงสุดท้ายดังทันที (ตัวคูณดาเมจ) */
  dashToll?: number;
  /** vortex: ระฆังลอยเข้าหาฝูง (px/วิ) */
  drift?: number;
  // ── จากตราประทับ (data/stamps.ts)
  /** ไม่ออกเอง ผู้เล่นกดร่าย */
  hand?: boolean;
  /** พุ่งหลบแล้วออกทันที ถ้าคูลดาวน์เหลือไม่เกินสัดส่วนนี้ */
  dashReady?: number;
  /** ทุก n ครั้งที่ร่าย ออกซ้ำอีกครั้ง */
  recast?: number;
  /** ระเบิดใส่ตัวรอบข้างเมื่อโดน (รัศมี px) แบบมีโควตาต่อวินาที */
  blast?: number;
  /** ดาเมจเพิ่มกับศัตรูใกล้ตัว (ไกลกว่านั้นเบาลง) */
  near?: number;
  /** ลดคูลดาวน์ท่าไม้ตายต่อการกำจัด (วินาที) */
  soul?: number;
}

export interface MutationDef {
  id: string;
  skill: string;
  tier: MutTier;
  name: L;
  desc: L;
  mul?: Partial<SkillStats>;
  add?: Partial<SkillStats>;
  flags?: MutFlags;
}

export type MutTier = 1 | 2 | 3;
export const MUT_TIERS: readonly MutTier[] = [1, 2, 3];
/** เลเวลที่เปิดให้เลือกการกลายพันธุ์ของกิ่งที่ 1 และ 2 — กิ่งที่ 3 เปิดเมื่อสกิลปลุกพลัง */
export const MUT_LEVELS = [3, 5] as const;

/** สกิลพร้อมเลือกกิ่งนี้แล้วหรือยัง */
export function mutationReady(tier: MutTier, level: number, evolved: boolean): boolean {
  return tier === 3 ? evolved : level >= MUT_LEVELS[tier - 1];
}

/** ส่วนที่เปลี่ยนค่าสกิล — กิ่งกลายพันธุ์และตราประทับใช้รูปแบบเดียวกัน */
export type Extra = Pick<MutationDef, 'mul' | 'add' | 'flags'>;
const m = (skill: string, tier: MutTier, key: string, th: string, en: string, dth: string, den: string, extra: Extra): MutationDef => ({
  id: `${skill}.${key}`,
  skill,
  tier,
  name: { th, en },
  desc: { th: dth, en: den },
  ...extra,
});

export const MUTATIONS: MutationDef[] = [
  // ── ลูกไฟดวงดาว
  m('arcane_bolt', 1, 'split', 'ดาวแตกสาม', 'Splinter Star', 'โดนแล้วแตกเป็นเศษดาว 3 ชิ้น', 'Splits into 3 shards on hit', { flags: { split: 3 } }),
  m('arcane_bolt', 1, 'heavy', 'ดาวหนัก', 'Heavy Star', 'ดาเมจ +60% ทะลุ +3 แต่ยิงน้อยลง 1 นัด', '+60% damage, +3 pierce, one fewer bolt', { mul: { damage: 1.6 }, add: { pierce: 3, count: -1 } }),
  m('arcane_bolt', 1, 'frost', 'ดาวเหมันต์', 'Winter Star', 'เปลี่ยนเป็นธาตุน้ำแข็ง (นับเป็นแหล่งธาตุน้ำแข็งแทนไฟ)', 'Becomes Frost (counts as a Frost source instead of Fire)', { flags: { element: 'frost' } }),
  m('arcane_bolt', 2, 'burst', 'ดาวระเบิด', 'Bursting Star', 'ระเบิดเป็นวงเมื่อโดน', 'Explodes in a small area on hit', { flags: { explode: 60 } }),
  m('arcane_bolt', 2, 'rapid', 'ดาวรัว', 'Rapid Star', 'คูลดาวน์ −30% ดาเมจ −15%', '−30% cooldown, −15% damage', { mul: { cooldown: 0.7, damage: 0.85 } }),
  m('arcane_bolt', 2, 'hunt', 'ดาวล่า', 'Hunting Star', 'แรงขึ้น 50% กับอีลิตและบอส โอกาสคริ +10%', '+50% vs elites and bosses; +10% crit chance', { flags: { bossDmg: 0.5, crit: 0.1 } }),
  m('arcane_bolt', 3, 'twin', 'ฝนดาวคู่', 'Twin Barrage', 'พลังยิงรวม +60% — เพิ่มจำนวนนัดจนเต็มเพดาน ที่เหลือเป็นดาเมจ', '+60% total firepower — extra bolts up to the limit, the rest becomes damage', { flags: { volley: 0.6 } }),
  m('arcane_bolt', 3, 'nova', 'ซูเปอร์โนวา', 'Supernova', 'ดาเมจ +40% ลูกใหญ่ขึ้น 40% แต่ยิงน้อยลง 2 นัด', '+40% damage and 40% larger, two fewer bolts', { mul: { damage: 1.4, area: 1.4 }, add: { count: -2 } }),
  m('arcane_bolt', 3, 'seeker', 'ดาวนำวิถี', 'Guided Stars', 'หมดค่าทะลุแล้วเด้งไปหาศัตรูตัวถัดไป 2 ครั้ง', 'After piercing, bolts bounce to 2 more enemies', { flags: { ricochet: 2 } }),
  // ── มีดบินเงา
  m('daggers', 1, 'venom', 'มีดอาบพิษ', 'Venom Knives', 'มีดติดพิษสะสม (นับเป็นแหล่งธาตุพิษ)', 'Knives apply Poison (counts as a Poison source)', { flags: { element: 'poison' } }),
  m('daggers', 1, 'wide', 'พัดกว้าง', 'Wide Fan', 'มีด +2 เล่ม กางกว้างขึ้น ดาเมจ −10%', '+2 knives in a wider fan, −10% damage', { add: { count: 2 }, mul: { damage: 0.9 }, flags: { wide: true } }),
  m('daggers', 1, 'weighted', 'มีดถ่วงน้ำหนัก', 'Weighted Knives', 'ดาเมจ +25% ทะลุ +1', '+25% damage, +1 pierce', { mul: { damage: 1.25 }, add: { pierce: 1 } }),
  m('daggers', 2, 'ricochet', 'มีดสะท้อน', 'Ricochet', 'มีดเด้งไปหาศัตรูตัวถัดไป 2 ครั้ง', 'Knives bounce to 2 more enemies', { flags: { ricochet: 2 } }),
  m('daggers', 2, 'vitals', 'จุดตาย', 'Vital Strike', 'โอกาสคริ +25% และแรงขึ้น 50% กับศัตรูเลือดน้อย', '+25% crit chance; +50% vs low-health enemies', { flags: { crit: 0.25, execute: 0.5 } }),
  m('daggers', 2, 'flurry', 'รัวมีด', 'Flurry', 'คูลดาวน์ −25% และพุ่งหลบแล้วขว้างทันที', '−25% cooldown, and dashing throws at once', { mul: { cooldown: 0.75 }, flags: { dashCast: true } }),
  m('daggers', 3, 'ring', 'พายุมีด', 'Knife Storm', 'ขว้างรอบตัวทุกทิศ จำนวนมีดเป็น 2 เท่า ดาเมจ −20%', 'Throws in every direction with twice the knives, −20% damage', { mul: { damage: 0.8 }, flags: { ring: true } }),
  m('daggers', 3, 'giant', 'มีดล่ายักษ์', 'Giant Killer', 'แรงขึ้น 70% กับอีลิตและบอส', '+70% damage vs elites and bosses', { flags: { bossDmg: 0.7 } }),
  m('daggers', 3, 'shrapnel', 'มีดแตกคม', 'Shrapnel', 'โดนครั้งแรกแล้วแตกเป็นเศษมีด 2 ชิ้น', 'Splits into 2 shards on first hit', { flags: { split: 2 } }),
  // ── หอกวิญญาณ
  m('spirit_lance', 1, 'twin', 'หอกสองทาง', 'Two-way Lance', 'ขว้างหอกกลับหลังด้วย ดาเมจ 60%', 'Also throws lances behind you for 60% damage', { flags: { rear: 0.6 } }),
  m('spirit_lance', 1, 'giant', 'หอกยักษ์', 'Giant Lance', 'หอกใหญ่ขึ้น 50% ดาเมจ +30% คูลดาวน์ +15%', '50% larger, +30% damage, +15% cooldown', { mul: { area: 1.5, damage: 1.3, cooldown: 1.15 } }),
  m('spirit_lance', 1, 'quick', 'หอกปักดิน', 'Planted Lance', 'หอกปักค้างที่ปลายทาง 4 วิ พุ่งหลบผ่านแล้วหอกพุ่งต่อไปทางนั้น ดาเมจ 2 เท่า คูลดาวน์ −10%', 'Lances stay planted for 4s; dash past one to launch it your way for 2× damage. −10% cooldown', { mul: { cooldown: 0.9 }, flags: { plant: 4 } }),
  m('spirit_lance', 2, 'rime', 'หอกแช่แข็ง', 'Rime Lance', 'โอกาส 20% ทำให้ศัตรูหยุดนิ่ง 1 วิ', '20% chance to freeze enemies for 1s', { flags: { stun: 0.2 } }),
  m('spirit_lance', 2, 'pin', 'ปักตรึง', 'Impale', 'แรงขึ้น 60% กับอีลิตและบอส', '+60% damage vs elites and bosses', { flags: { bossDmg: 0.6 } }),
  m('spirit_lance', 2, 'shatter', 'ทุบน้ำแข็ง', 'Shatter', 'แรงขึ้น 40% กับศัตรูที่ช้าลง หนาวเย็น หรือหยุดนิ่ง', '+40% vs slowed, chilled or stunned enemies', { flags: { shatter: 0.4 } }),
  m('spirit_lance', 3, 'volley', 'ห่าหอก', 'Lance Rain', 'ทุกการร่ายครั้งที่ 3 หอก 5 เล่มตกจากฟ้าตรงที่ศัตรูหนาแน่นหรือจุดที่เล็ง ดาเมจเล่มละ 80%', 'Every 3rd cast, 5 lances rain on the thickest crowd or your aim point for 80% damage each', { flags: { rain: 3 } }),
  m('spirit_lance', 3, 'burst', 'หอกระเบิดเยือก', 'Frostburst', 'ระเบิดเป็นวงทุกครั้งที่โดน', 'Bursts in a small area on every hit', { flags: { explode: 64 } }),
  m('spirit_lance', 3, 'colossus', 'หอกมหากาฬ', 'Colossus', 'ดาเมจ +50% หอกใหญ่ขึ้น 30% คูลดาวน์ +20%', '+50% damage, 30% larger, +20% cooldown', { mul: { damage: 1.5, area: 1.3, cooldown: 1.2 } }),
  // ── เคียวกระดูก
  m('bone_scythe', 1, 'far', 'วงเหวี่ยงไกล', 'Long Arc', 'บินไกลขึ้น 35% และเร็วขึ้น 20%', 'Flies 35% farther and 20% faster', { mul: { area: 1.35, speed: 1.2 } }),
  m('bone_scythe', 1, 'heavy', 'เคียวหนัก', 'Heavy Scythe', 'ดาเมจ +40% ผลักแรงขึ้นเท่าตัว', '+40% damage and double knockback', { mul: { damage: 1.4 }, flags: { knock: 2 } }),
  m('bone_scythe', 1, 'twin', 'เคียวคู่', 'Twin Scythes', 'เคียว +1 เล่ม ดาเมจ −15%', '+1 scythe, −15% damage', { add: { count: 1 }, mul: { damage: 0.85 } }),
  m('bone_scythe', 2, 'linger', 'หมุนค้าง', 'Lingering Edge', 'เคียวหมุนค้างที่ปลายทาง 1.2 วิก่อนกลับ', 'Hovers at full reach for 1.2s before returning', { flags: { linger: 1.2 } }),
  m('bone_scythe', 2, 'reap', 'เก็บเกี่ยว', 'Reaping', 'กำจัดด้วยเคียวฟื้น HP 0.6 และแรงขึ้น 40% กับศัตรูเลือดน้อย', 'Scythe kills restore 0.6 HP; +40% vs low-health enemies', { flags: { reap: 0.6, execute: 0.4 } }),
  m('bone_scythe', 2, 'rend', 'ฉีกเกราะ', 'Rend', 'ศัตรูที่โดนรับดาเมจทุกชนิดเพิ่ม 12% นาน 2 วิ', 'Struck enemies take 12% more damage from everything for 2s', { flags: { corrode: 0.12 } }),
  m('bone_scythe', 3, 'whirl', 'พายุเคียว', 'Whirlwind', 'หมุนค้างที่ปลายทางเพิ่ม 0.8 วิ และใหญ่ขึ้น 25%', 'Hovers 0.8s longer at full reach and is 25% larger', { mul: { area: 1.25 }, flags: { linger: 0.8 } }),
  m('bone_scythe', 3, 'headsman', 'เพชฌฆาต', 'Headsman', 'แรงขึ้น 80% กับศัตรูเลือดน้อย โอกาสคริ +15%', '+80% vs low-health enemies; +15% crit chance', { flags: { execute: 0.8, crit: 0.15 } }),
  m('bone_scythe', 3, 'swift', 'เคียวไม่หยุด', 'Relentless', 'คูลดาวน์ −30%', '−30% cooldown', { mul: { cooldown: 0.7 } }),
  // ── ดวงไฟผี
  m('grave_wisps', 1, 'swarm', 'ฝูงดวงไฟ', 'Wisp Swarm', 'ดวงไฟ +2 ดาเมจ −15%', '+2 wisps, −15% damage', { add: { count: 2 }, mul: { damage: 0.85 } }),
  m('grave_wisps', 1, 'burst', 'ดวงไฟระเบิด', 'Volatile Wisps', 'ระเบิดเป็นวงเมื่อโดน', 'Explode in a small area on hit', { flags: { explode: 48 } }),
  m('grave_wisps', 1, 'quick', 'ดวงไฟว่องไว', 'Darting Wisps', 'บินเร็วขึ้น 40% คูลดาวน์ −15%', 'Fly 40% faster, −15% cooldown', { mul: { speed: 1.4, cooldown: 0.85 } }),
  m('grave_wisps', 2, 'undying', 'ไฟไม่มอด', 'Undying Flame', 'ทะลุ +2 และอยู่นานขึ้น 50%', '+2 pierce and 50% longer life', { add: { pierce: 2 }, mul: { duration: 1.5 } }),
  m('grave_wisps', 2, 'sear', 'เผาผลาญ', 'Searing', 'เผาไหม้จากดวงไฟแรงขึ้นเท่าตัว', 'Burn from wisps deals double damage', { flags: { dot: 2 } }),
  m('grave_wisps', 2, 'blight', 'ดวงไฟพิษ', 'Blight Wisps', 'เปลี่ยนเป็นธาตุพิษ สะสมได้หลายชั้น (นับเป็นแหล่งธาตุพิษแทนไฟ)', 'Become Poison and stack it (counts as a Poison source instead of Fire)', { flags: { element: 'poison' } }),
  m('grave_wisps', 3, 'legion', 'กองทัพดวงไฟ', 'Wisp Legion', 'ดวงไฟ +4 ดาเมจ −20%', '+4 wisps, −20% damage', { add: { count: 4 }, mul: { damage: 0.8 } }),
  m('grave_wisps', 3, 'hunter', 'ไฟล่าวิญญาณ', 'Soul Hunters', 'แรงขึ้น 50% กับอีลิตและบอส ทะลุ +1', '+50% vs elites and bosses; +1 pierce', { add: { pierce: 1 }, flags: { bossDmg: 0.5 } }),
  m('grave_wisps', 3, 'twin', 'ระลอกสอง', 'Second Wave', 'พลังรวม +50% — เพิ่มดวงไฟจนเต็มเพดาน ที่เหลือเป็นดาเมจ', '+50% total power — extra wisps up to the limit, the rest becomes damage', { flags: { volley: 0.5 } }),
  // ── สายฟ้าโซ่
  m('storm_chain', 1, 'long', 'สายฟ้าย้อน', 'Backflow', 'กระโดดเพิ่ม 1 ครั้ง สุดทางแล้วไหลย้อนผ่านทุกตัว ดาเมจ 30%', '+1 jump; at the end it flows back through every target for 30% damage', { add: { pierce: 1 }, flags: { backflow: 0.3 } }),
  m('storm_chain', 1, 'fork', 'สายฟ้าแยก', 'Forked Bolt', 'สายฟ้า +1 สาย ดาเมจ −15%', '+1 bolt, −15% damage', { add: { count: 1 }, mul: { damage: 0.85 } }),
  m('storm_chain', 1, 'heavy', 'สายล่อฟ้า', 'Lightning Rod', 'ตัวสุดท้ายกลายเป็นสายล่อฟ้า อีก 0.8 วิ ฟ้าผ่าเป็นวงตรงนั้น ดาเมจ 70%', 'The last target becomes a rod: 0.8s later lightning strikes the area for 70% damage', { flags: { rod: 0.7 } }),
  m('storm_chain', 2, 'ramp', 'ทวีกำลัง', 'Overcharge', 'แรงขึ้น 15% ทุกครั้งที่กระโดด', '+15% damage with every jump', { flags: { ramp: 0.15 } }),
  m('storm_chain', 2, 'stun', 'ฟ้าผ่าสลบ', 'Stunning Arc', 'โอกาส 25% ทำให้ศัตรูหยุดนิ่ง 1 วิ', '25% chance to stun for 1s', { flags: { stun: 0.25 } }),
  m('storm_chain', 2, 'conduct', 'นำไฟฟ้า', 'Conductive', 'ศัตรูที่โดนรับดาเมจทุกชนิดเพิ่ม 12% นาน 2 วิ', 'Struck enemies take 12% more damage from everything for 2s', { flags: { corrode: 0.12 } }),
  m('storm_chain', 3, 'tempest', 'พายุโซ่', 'Tempest', 'สายฟ้า +2 สาย ดาเมจ −15%', '+2 bolts, −15% damage', { add: { count: 2 }, mul: { damage: 0.85 } }),
  m('storm_chain', 3, 'arc', 'ประจุระเบิด', 'Arc Burst', 'ระเบิดเป็นวงทุกครั้งที่กระโดดโดน', 'Every jump bursts in a small area', { flags: { explode: 56 } }),
  m('storm_chain', 3, 'flash', 'ฟ้าแลบ', 'Flash', 'พุ่งหลบแล้วสายฟ้าออกทันที คูลดาวน์ −10%', 'Dashing fires a bolt at once, −10% cooldown', { mul: { cooldown: 0.9 }, flags: { dashCast: true } }),
  // ── หัวกะโหลกวนรอบ
  m('skull_orbit', 1, 'outer', 'วงนอก', 'Outer Ring', 'วงกว้างขึ้น 40% และกะโหลก +1', '40% wider orbit and +1 skull', { mul: { area: 1.4 }, add: { count: 1 } }),
  m('skull_orbit', 1, 'spin', 'ลูกข่างกะโหลก', 'Whirling Skulls', 'หลังพุ่งหลบ 1.5 วิ กะโหลกหมุนเร็วเท่าตัว กางกว้าง และโดนซ้ำถี่เท่าตัว', 'For 1.5s after a dash, skulls spin twice as fast, swing wide and re-hit twice as often', { mul: { speed: 1.15 }, flags: { dashSpin: 1.5 } }),
  m('skull_orbit', 1, 'iron', 'กะโหลกเหล็ก', 'Iron Skulls', 'กะโหลกกันกระสุนศัตรู ลูกที่กันแล้วหายไป 1.5 วิ ดาเมจ +15%', 'Skulls block enemy shots; one that blocks is gone for 1.5s. +15% damage', { mul: { damage: 1.15 }, flags: { shield: 1.5 } }),
  m('skull_orbit', 2, 'fire', 'กะโหลกเพลิง', 'Burning Skulls', 'กะโหลกติดธาตุไฟ (นับเป็นแหล่งธาตุไฟ)', 'Skulls deal Fire (counts as a Fire source)', { flags: { element: 'fire' } }),
  m('skull_orbit', 2, 'spike', 'กะโหลกหนาม', 'Spiked Skulls', 'ดาเมจ +30% ผลักแรงขึ้นเท่าตัว', '+30% damage and double knockback', { mul: { damage: 1.3 }, flags: { knock: 2 } }),
  m('skull_orbit', 2, 'frost', 'กะโหลกน้ำแข็ง', 'Frozen Skulls', 'กะโหลกติดธาตุน้ำแข็ง (นับเป็นแหล่งธาตุน้ำแข็ง)', 'Skulls deal Frost (counts as a Frost source)', { flags: { element: 'frost' } }),
  m('skull_orbit', 3, 'crown', 'เหวี่ยงมงกุฎ', 'Hurled Crown', 'กะโหลก +1 และพุ่งหลบแล้วเหวี่ยงทุกลูกออกไปรอบทิศ ดาเมจ 3 เท่า (ทุก 3 วิ)', '+1 skull; dashing hurls every skull outward for 3× damage (every 3s)', { add: { count: 1 }, flags: { fling: 3 } }),
  m('skull_orbit', 3, 'grind', 'บดกระดูก', 'Grinder', 'โดนศัตรูตัวเดิมซ้ำถี่ขึ้น 40%', 'Re-hits the same enemy 40% sooner', { mul: { cooldown: 0.6 } }),
  m('skull_orbit', 3, 'guard', 'วงพิทักษ์', 'Warding Ring', 'ผลักแรงขึ้น 2.5 เท่า โอกาส 10% ทำให้หยุดนิ่ง 1 วิ', '2.5× knockback; 10% chance to stun for 1s', { flags: { knock: 2.5, stun: 0.1 } }),
  // ── ไอพิษสุสาน
  m('blight_aura', 1, 'acid', 'ไอกรด', 'Acid Mist', 'ดาเมจ +35%', '+35% damage', { mul: { damage: 1.35 } }),
  m('blight_aura', 1, 'mire', 'หมอกหนืด', 'Mire', 'ศัตรูในวงช้าลง 25% วงกว้างขึ้น 15%', 'Enemies inside are 25% slower; 15% wider', { mul: { area: 1.15 }, flags: { slow: 0.25 } }),
  m('blight_aura', 1, 'wide', 'หมอกแผ่กว้าง', 'Spreading Mist', 'วงกว้างขึ้น 30%', '30% wider', { mul: { area: 1.3 } }),
  m('blight_aura', 2, 'corrode', 'กัดกร่อน', 'Corrosion', 'ศัตรูในวงรับดาเมจทุกชนิดเพิ่ม 15%', 'Enemies inside take 15% more damage from everything', { flags: { corrode: 0.15 } }),
  m('blight_aura', 2, 'leech', 'ดูดชีวิต', 'Leeching Mist', 'ฟื้น HP 0.12 ต่อศัตรูที่โดนในแต่ละจังหวะ', 'Restore 0.12 HP per enemy hit on each tick', { flags: { leech: 0.12 } }),
  m('blight_aura', 2, 'seethe', 'หมอกเดือด', 'Seething Mist', 'ทำดาเมจถี่ขึ้น 25%', 'Ticks 25% faster', { mul: { cooldown: 0.75 } }),
  m('blight_aura', 3, 'plague', 'โรคห่า', 'Pestilence', 'พิษจากไอพิษแรงขึ้นเท่าตัว', 'Poison from the aura deals double damage', { flags: { dot: 2 } }),
  m('blight_aura', 3, 'cull', 'หมอกเก็บวิญญาณ', 'Culling Mist', 'แรงขึ้น 60% กับศัตรูเลือดน้อย', '+60% vs low-health enemies', { flags: { execute: 0.6 } }),
  m('blight_aura', 3, 'giant', 'หมอกกัดยักษ์', 'Giant\'s Bane', 'แรงขึ้น 50% กับอีลิตและบอส', '+50% vs elites and bosses', { flags: { bossDmg: 0.5 } }),
  // ── คลื่นวิญญาณ
  m('soul_nova', 1, 'quick', 'คลื่นถี่', 'Quick Pulse', 'คูลดาวน์ −25% ดาเมจ −10%', '−25% cooldown, −10% damage', { mul: { cooldown: 0.75, damage: 0.9 } }),
  m('soul_nova', 1, 'vast', 'คลื่นยักษ์', 'Vast Pulse', 'วงกว้างขึ้น 35% ผลักแรงขึ้น 80%', '35% wider with 80% more knockback', { mul: { area: 1.35 }, flags: { knock: 1.8 } }),
  m('soul_nova', 1, 'heavy', 'คลื่นหนัก', 'Heavy Pulse', 'ดาเมจ +30%', '+30% damage', { mul: { damage: 1.3 } }),
  m('soul_nova', 2, 'echo', 'คลื่นสะท้อน', 'Echo', 'ปล่อยคลื่นซ้ำอีกลูกที่ดาเมจ 50%', 'Releases one more pulse at 50% damage', { flags: { echo: true } }),
  m('soul_nova', 2, 'frost', 'เยือกแก่น', 'Deep Freeze', 'โอกาส 30% ทำให้ศัตรูหยุดนิ่ง 1 วิ', '30% chance to freeze for 1s', { flags: { stun: 0.3 } }),
  m('soul_nova', 2, 'shatter', 'คลื่นทุบน้ำแข็ง', 'Icebreaker', 'แรงขึ้น 40% กับศัตรูที่ช้าลง หนาวเย็น หรือหยุดนิ่ง', '+40% vs slowed, chilled or stunned enemies', { flags: { shatter: 0.4 } }),
  m('soul_nova', 3, 'rampart', 'คลื่นกำแพง', 'Rampart', 'ผลักแรงขึ้นเท่าตัว และศัตรูที่โดนช้าลง 35%', 'Double knockback; struck enemies are 35% slower', { flags: { knock: 2, slow: 0.35 } }),
  m('soul_nova', 3, 'quake', 'แผ่นดินสะเทือน', 'Quake', 'วงกว้างขึ้น 30% ดาเมจ +25% และพุ่งหลบแล้วปล่อยคลื่นทันที', '30% wider, +25% damage, and dashing pulses at once', { mul: { area: 1.3, damage: 1.25 }, flags: { dashCast: true } }),
  m('soul_nova', 3, 'drain', 'คลื่นดูดวิญญาณ', 'Soul Drain', 'กำจัดด้วยคลื่นฟื้น HP 0.3 ต่อตัว', 'Pulse kills restore 0.3 HP each', { flags: { reap: 0.3 } }),
  // ── อสนีพิพากษา
  m('holy_smite', 1, 'flurry', 'ฟ้าผ่ารัว', 'Flurry', 'ฟ้าผ่า +1 จุด คูลดาวน์ −10% ดาเมจ −15%', '+1 strike, −10% cooldown, −15% damage', { add: { count: 1 }, mul: { cooldown: 0.9, damage: 0.85 } }),
  m('holy_smite', 1, 'titan', 'อสนีมหึมา', 'Titan Strike', 'วงระเบิดกว้างขึ้น 60% ดาเมจ +25%', '60% wider blast, +25% damage', { mul: { area: 1.6, damage: 1.25 } }),
  m('holy_smite', 1, 'quick', 'ฟ้าผ่าฉับไว', 'Swift Verdict', 'คูลดาวน์ −20%', '−20% cooldown', { mul: { cooldown: 0.8 } }),
  m('holy_smite', 2, 'seek', 'ล่าตัวใหญ่', 'Giant Slayer', 'เล็งตัวที่เลือดมากที่สุด และแรงขึ้น 50% กับอีลิตและบอส', 'Targets the healthiest enemies; +50% vs elites and bosses', { flags: { seekStrong: true, bossDmg: 0.5 } }),
  m('holy_smite', 2, 'scorch', 'แผ่นดินไหม้', 'Scorched Earth', 'จุดที่ฟ้าผ่ากลายเป็นกองไฟ 2.5 วิ', 'Each strike leaves fire on the ground for 2.5s', { flags: { scorch: true } }),
  m('holy_smite', 2, 'daze', 'ฟ้าผ่าสะกด', 'Dazing Strike', 'โอกาส 25% ทำให้ศัตรูหยุดนิ่ง 1 วิ', '25% chance to stun for 1s', { flags: { stun: 0.25 } }),
  m('holy_smite', 3, 'storm', 'พายุพิพากษา', 'Judgement Storm', 'ฟ้าผ่า +3 จุด ดาเมจ −20%', '+3 strikes, −20% damage', { add: { count: 3 }, mul: { damage: 0.8 } }),
  m('holy_smite', 3, 'verdict', 'คำตัดสิน', 'Final Verdict', 'โอกาสคริ +25% และแรงขึ้น 50% กับศัตรูเลือดน้อย', '+25% crit chance; +50% vs low-health enemies', { flags: { crit: 0.25, execute: 0.5 } }),
  m('holy_smite', 3, 'twin', 'ผ่าซ้ำ', 'Double Strike', 'พลังรวม +50% — เพิ่มจุดที่ผ่าจนเต็มเพดาน ที่เหลือเป็นดาเมจ', '+50% total power — extra strikes up to the limit, the rest becomes damage', { flags: { volley: 0.5 } }),
  // ── ศพรับใช้
  m('bone_servant', 1, 'pack', 'ฝูงศพ', 'Corpse Pack', 'ศพรับใช้ +2 ดาเมจ −30%', '+2 servants, −30% damage', { add: { count: 2 }, mul: { damage: 0.7 } }),
  m('bone_servant', 1, 'brute', 'ศพยักษ์', 'Hulking Dead', 'ตัวใหญ่ขึ้น 30% ดาเมจ +60% ฟันช้าลง 20%', '30% larger, +60% damage, 20% slower strikes', { mul: { area: 1.3, damage: 1.6, cooldown: 1.2 } }),
  m('bone_servant', 1, 'swift', 'ศพว่องไว', 'Quick Dead', 'เดินเร็วขึ้น 40% ฟันถี่ขึ้น 15%', 'Move 40% faster and strike 15% more often', { mul: { speed: 1.4, cooldown: 0.85 } }),
  m('bone_servant', 2, 'shatter', 'กระดูกแตก', 'Bone Burst', 'ทุกการฟันระเบิดเป็นวงเล็ก', 'Every strike bursts in a small area', { flags: { explode: 50 } }),
  m('bone_servant', 2, 'grasp', 'มือเกาะขา', 'Grasping Dead', 'ศัตรูที่โดนฟันช้าลง 35% และผลักแรงขึ้น', 'Struck enemies are 35% slower; stronger knockback', { flags: { slow: 0.35, knock: 1.6 } }),
  m('bone_servant', 2, 'rot', 'ศพเน่า', 'Rotting Dead', 'การฟันติดพิษสะสม (นับเป็นแหล่งธาตุพิษ)', 'Strikes apply Poison (counts as a Poison source)', { flags: { element: 'poison' } }),
  m('bone_servant', 3, 'horde', 'กองทัพศพ', 'Horde', 'ศพรับใช้ +3 ดาเมจ −15%', '+3 servants, −15% damage', { add: { count: 3 }, mul: { damage: 0.85 } }),
  m('bone_servant', 3, 'butcher', 'ศพเพชฌฆาต', 'Butchers', 'แรงขึ้น 50% กับศัตรูเลือดน้อย โอกาสคริ +15%', '+50% vs low-health enemies; +15% crit chance', { flags: { execute: 0.5, crit: 0.15 } }),
  m('bone_servant', 3, 'reaper', 'ศพเก็บเกี่ยว', 'Harvesters', 'กำจัดแล้วฟื้น HP 0.3 และแรงขึ้น 40% กับอีลิตและบอส', 'Kills restore 0.3 HP; +40% vs elites and bosses', { flags: { reap: 0.3, bossDmg: 0.4 } }),
  // ── ภูตเหมันต์
  m('frost_sprite', 1, 'pair', 'ภูตแฝด', 'Twin Sprites', 'ภูต +1 ตน ดาเมจ −20%', '+1 sprite, −20% damage', { add: { count: 1 }, mul: { damage: 0.8 } }),
  m('frost_sprite', 1, 'shard', 'ลิ่มน้ำแข็ง', 'Ice Shards', 'ทะลุ +2 ดาเมจ +15%', '+2 pierce, +15% damage', { add: { pierce: 2 }, mul: { damage: 1.15 } }),
  m('frost_sprite', 1, 'wrath', 'ภูตจองเวร', 'Vengeful Sprites', 'ยิงตัวเดิมซ้ำแรงขึ้นครั้งละ 12% สูงสุด 60% — ล็อกเป้าหรือเล็งเพื่อเลี้ยงไว้', 'Repeated shots on one target gain 12% each, up to 60% — lock on or aim to keep it going', { mul: { damage: 1.1 }, flags: { focus: 0.12 } }),
  m('frost_sprite', 2, 'hail', 'ลูกเห็บยักษ์', 'Great Hail', 'ทุกนัดที่ 5 เป็นลูกเห็บยักษ์ ดาเมจ 3 เท่า ทะลุ +3', 'Every 5th shot is a giant hailstone: 3× damage, +3 pierce', { flags: { hail: 5 } }),
  m('frost_sprite', 2, 'burst', 'น้ำแข็งแตก', 'Frost Burst', 'ระเบิดเป็นวงเมื่อโดน และทำให้ช้าลง 20%', 'Bursts on hit and slows by 20%', { flags: { explode: 52, slow: 0.2 } }),
  m('frost_sprite', 2, 'rebound', 'ลิ่มสะท้อน', 'Rebound', 'ลิ่มน้ำแข็งเด้งไปหาศัตรูตัวถัดไป 2 ครั้ง', 'Shards bounce to 2 more enemies', { flags: { ricochet: 2 } }),
  m('frost_sprite', 3, 'court', 'ราชองครักษ์', 'Royal Guard', 'ภูต +1 ตน และเมื่อคุณโดนตี ศัตรูรอบตัวถูกแช่แข็ง 1.2 วิ (ทุก 8 วิ)', '+1 sprite; when you are hit, nearby enemies freeze for 1.2s (every 8s)', { add: { count: 1 }, flags: { hurtFreeze: 8 } }),
  m('frost_sprite', 3, 'shatter', 'ทุบน้ำแข็ง', 'Shatter', 'แรงขึ้น 50% กับศัตรูที่ช้าลง หนาวเย็น หรือหยุดนิ่ง', '+50% vs slowed, chilled or stunned enemies', { flags: { shatter: 0.5 } }),
  m('frost_sprite', 3, 'glacier', 'ธารน้ำแข็ง', 'Glacier', 'โอกาส 15% ทำให้หยุดนิ่ง 1 วิ และแรงขึ้น 30% กับอีลิตและบอส', '15% chance to freeze for 1s; +30% vs elites and bosses', { flags: { stun: 0.15, bossDmg: 0.3 } }),
  // ── เสาอสนี
  m('storm_totem', 1, 'twin', 'เสาคู่', 'Twin Totems', 'ปักเพิ่ม 1 เสา', '+1 totem per cast', { add: { count: 1 } }),
  m('storm_totem', 1, 'tall', 'เสาคุ้มภัย', 'Sheltering Totem', 'ยืนในวงเสาแล้วรับดาเมจลดลง 15% วงกว้างขึ้น 20%', 'Take 15% less damage while standing in range; 20% wider', { mul: { area: 1.2 }, flags: { shelter: 0.15 } }),
  m('storm_totem', 1, 'surge', 'สายส่งไฟ', 'Power Line', 'สายฟ้าเชื่อมเสากับตัวคุณและเสาอื่น ศัตรูที่ขวางสายโดนดาเมจ 80%', 'Lightning links the totem to you and to other totems, hitting anything on the line for 80% damage', { flags: { link: 0.8 } }),
  m('storm_totem', 2, 'pull', 'เสาเหนี่ยวนำ', 'Lodestone Totem', 'เสาดูดศัตรูในวงเข้าหาตัวมัน', 'The totem drags enemies in range toward it', { flags: { pull: true } }),
  m('storm_totem', 2, 'overload', 'โอเวอร์โหลด', 'Overload', 'เสาระเบิดเมื่อหมดอายุ ดาเมจ 5 เท่า', 'Explodes for 5× damage when it expires', { flags: { overload: 5 } }),
  m('storm_totem', 2, 'daze', 'เสาสะกด', 'Dazing Totem', 'แต่ละจังหวะมีโอกาส 12% ทำให้ศัตรูหยุดนิ่ง 1 วิ', 'Each shock has a 12% chance to stun for 1s', { flags: { stun: 0.12 } }),
  m('storm_totem', 3, 'grid', 'โครงข่ายอสนี', 'Storm Grid', 'ปักเพิ่ม 2 เสา', '+2 totems per cast', { add: { count: 2 } }),
  m('storm_totem', 3, 'rapid', 'ปลดประจุ', 'Discharge', 'พุ่งหลบผ่านเสาแล้วเสาปล่อยประจุเป็นวงกว้าง ดาเมจ 2.2 เท่า คูลดาวน์ −15%', 'Dash past a totem to discharge it in a wide blast for 2.2× damage. −15% cooldown', { mul: { cooldown: 0.85 }, flags: { dashPulse: 2.2 } }),
  m('storm_totem', 3, 'field', 'สนามไฟฟ้า', 'Static Field', 'ศัตรูในวงช้าลง 20% และรับดาเมจทุกชนิดเพิ่ม 15%', 'Enemies in range are 20% slower and take 15% more damage from everything', { flags: { slow: 0.2, corrode: 0.15 } }),
  // ── ทางเพลิง
  m('ember_trail', 1, 'long', 'ทางยาว', 'Long Burn', 'กองไฟอยู่นานขึ้น 60%', 'Fires last 60% longer', { mul: { duration: 1.6 } }),
  m('ember_trail', 1, 'wide', 'วงแหวนไฟ', 'Ring of Fire', 'เดินวนให้ทางไฟบรรจบกัน ทุกตัวข้างในลุกไหม้ ดาเมจ 6 เท่า กองไฟกว้างขึ้น 15%', 'Close a loop with your trail to ignite everything inside for 6× damage. Fires 15% wider', { mul: { area: 1.15 }, flags: { loop: 6 } }),
  m('ember_trail', 1, 'hot', 'ไฟลาม', 'Wildfire', 'ศัตรูที่ตายเพราะไฟนี้ทิ้งกองไฟไว้ 2.5 วิ', 'Enemies killed by this fire leave a fire behind for 2.5s', { mul: { damage: 1.1 }, flags: { kindle: 2.5 } }),
  m('ember_trail', 2, 'blast', 'เชื้อปะทุ', 'Blast Off', 'พุ่งหลบแล้วระเบิดตรงจุดเริ่ม ดาเมจ 4 เท่า', 'Dashing leaves a blast for 4× damage where you started', { flags: { dashBlast: 4 } }),
  m('ember_trail', 2, 'tar', 'ไฟเหนียว', 'Tar Fire', 'ดาเมจ +40% และศัตรูในกองไฟช้าลง 25%', '+40% damage; enemies in the fire are 25% slower', { mul: { damage: 1.4 }, flags: { slow: 0.25 } }),
  m('ember_trail', 2, 'flare', 'ไฟลุกถี่', 'Flare', 'กองไฟทำดาเมจถี่ขึ้น 30%', 'Fires tick 30% faster', { mul: { cooldown: 0.7 } }),
  m('ember_trail', 3, 'inferno', 'นรกบนดิน', 'Inferno', 'เผาไหม้จากทางเพลิงแรงขึ้นเท่าตัว', 'Burn from the trail deals double damage', { flags: { dot: 2 } }),
  m('ember_trail', 3, 'wall', 'กำแพงเพลิง', 'Firewall', 'กองไฟเผากระสุนศัตรูที่ผ่านเข้ามา กว้างขึ้น 15% และอยู่นานขึ้น 20%', 'Fires burn up enemy shots that cross them; 15% wider and last 20% longer', { mul: { area: 1.15, duration: 1.2 }, flags: { burnShots: true } }),
  m('ember_trail', 3, 'purge', 'ไฟชำระ', 'Purging Fire', 'แรงขึ้น 60% กับศัตรูเลือดน้อย กำจัดแล้วฟื้น HP 0.15', '+60% vs low-health enemies; kills restore 0.15 HP', { flags: { execute: 0.6, reap: 0.15 } }),
  // ── มีดสับสุสาน
  m('grave_cleaver', 1, 'back', 'ฟันสองทาง', 'Backswing', 'ฟันด้านหลังด้วยในครั้งเดียวกัน', 'Also cleaves behind you', { flags: { back: true } }),
  m('grave_cleaver', 1, 'heavy', 'สับหนัก', 'Heavy Chop', 'ดาเมจ +45% ผลักแรงขึ้นเท่าตัว คูลดาวน์ +15%', '+45% damage, double knockback, +15% cooldown', { mul: { damage: 1.45, cooldown: 1.15 }, flags: { knock: 2 } }),
  m('grave_cleaver', 1, 'quick', 'สับเร็ว', 'Quick Chop', 'คูลดาวน์ −20% และพุ่งหลบแล้วสับทันที', '−20% cooldown, and dashing chops at once', { mul: { cooldown: 0.8 }, flags: { dashCast: true } }),
  m('grave_cleaver', 2, 'keen', 'คมกริบ', 'Keen Edge', 'โอกาสคริ +30%', '+30% crit chance', { flags: { crit: 0.3 } }),
  m('grave_cleaver', 2, 'wave', 'คลื่นดาบ', 'Blade Wave', 'ฟันแล้วปล่อยคลื่นดาบทะลุไปข้างหน้า', 'Each cleave launches a piercing wave forward', { flags: { wave: true } }),
  m('grave_cleaver', 2, 'rend', 'สับฉีกเกราะ', 'Sunder', 'ศัตรูที่โดนรับดาเมจทุกชนิดเพิ่ม 15% นาน 2 วิ', 'Struck enemies take 15% more damage from everything for 2s', { flags: { corrode: 0.15 } }),
  m('grave_cleaver', 3, 'giant', 'มีดยักษ์', 'Great Cleaver', 'วงฟันกว้างขึ้น 35% ดาเมจ +20%', '35% wider arc, +20% damage', { mul: { area: 1.35, damage: 1.2 } }),
  m('grave_cleaver', 3, 'butcher', 'คนขายเนื้อ', 'Butcher', 'แรงขึ้น 70% กับศัตรูเลือดน้อย กำจัดแล้วฟื้น HP 0.4', '+70% vs low-health enemies; kills restore 0.4 HP', { flags: { execute: 0.7, reap: 0.4 } }),
  m('grave_cleaver', 3, 'stagger', 'สับสะเทือน', 'Stagger', 'โอกาส 30% ทำให้ศัตรูหยุดนิ่ง 1 วิ', '30% chance to stun for 1s', { flags: { stun: 0.3 } }),
  // ── กับดักหมอกพิษ
  m('plague_mine', 1, 'many', 'กับดักเยอะ', 'Mine Layer', 'วางเพิ่ม 2 ลูก ดาเมจ −15%', '+2 mines, −15% damage', { add: { count: 2 }, mul: { damage: 0.85 } }),
  m('plague_mine', 1, 'big', 'ระเบิดใหญ่', 'Big Bang', 'วงระเบิดกว้างขึ้น 40% ดาเมจ +20%', '40% wider blast, +20% damage', { mul: { area: 1.4, damage: 1.2 } }),
  m('plague_mine', 1, 'quick', 'วางเร็ว', 'Fast Hands', 'คูลดาวน์ −25%', '−25% cooldown', { mul: { cooldown: 0.75 } }),
  m('plague_mine', 2, 'cloud', 'หมอกตกค้าง', 'Lingering Cloud', 'ระเบิดแล้วทิ้งหมอกพิษไว้ 3 วิ', 'Leaves a poison cloud for 3s', { flags: { cloud: 3 } }),
  m('plague_mine', 2, 'chain', 'ระเบิดลูกโซ่', 'Chain Reaction', 'ระเบิดแล้วจุดกับดักข้างเคียง และโอกาส 25% ทำให้หยุดนิ่ง', 'Blasts set off nearby mines; 25% chance to stun', { flags: { chainMine: true, stun: 0.25 } }),
  m('plague_mine', 2, 'toxic', 'พิษเข้มข้น', 'Concentrate', 'พิษจากกับดักแรงขึ้นเท่าตัว', 'Poison from mines deals double damage', { flags: { dot: 2 } }),
  m('plague_mine', 3, 'field', 'ทุ่งกับดัก', 'Minefield', 'วางเพิ่ม 3 ลูก และกับดักอยู่นานขึ้น 50%', '+3 mines that last 50% longer', { add: { count: 3 }, mul: { duration: 1.5 } }),
  m('plague_mine', 3, 'sapper', 'ล่าตัวใหญ่', 'Sapper', 'แรงขึ้น 70% กับอีลิตและบอส', '+70% damage vs elites and bosses', { flags: { bossDmg: 0.7 } }),
  m('plague_mine', 3, 'snare', 'กับดักตรึง', 'Snare', 'ศัตรูที่โดนช้าลง 40% และรับดาเมจทุกชนิดเพิ่ม 12%', 'Struck enemies are 40% slower and take 12% more damage from everything', { flags: { slow: 0.4, corrode: 0.12 } }),
  // ── ระฆังกลืนวิญญาณ
  m('hollow_bell', 1, 'twin', 'ระฆังคู่', 'Twin Bells', 'ระฆัง +1 ใบ ดาเมจ −15%', '+1 bell, −15% damage', { add: { count: 1 }, mul: { damage: 0.85 } }),
  m('hollow_bell', 1, 'wide', 'ระฆังเร่ร่อน', 'Wandering Bell', 'ระฆังลอยเข้าหาฝูงศัตรู วงดูดกว้างขึ้น 15%', 'Bells drift toward the crowd; 15% wider pull', { mul: { area: 1.15 }, flags: { drift: 70 } }),
  m('hollow_bell', 1, 'long', 'ลั่นระฆัง', 'Ring the Bell', 'พุ่งหลบชนระฆังแล้วเสียงสุดท้ายดังทันที ดาเมจ 2.5 เท่า ระฆังอยู่นานขึ้น 20%', 'Dash into a bell to sound its final toll at once for 2.5× damage. Bells last 20% longer', { mul: { duration: 1.2 }, flags: { dashToll: 2.5 } }),
  m('hollow_bell', 2, 'frost', 'ระฆังเหมันต์', 'Winter Bell', 'ระฆังติดธาตุน้ำแข็ง (นับเป็นแหล่งธาตุน้ำแข็ง)', 'Bells deal Frost (counts as a Frost source)', { flags: { element: 'frost' } }),
  m('hollow_bell', 2, 'crush', 'บดขยี้', 'Crushing Toll', 'เสียงสุดท้ายแรงขึ้นเท่าตัว', 'The final toll deals double damage', { flags: { toll: 2 } }),
  m('hollow_bell', 2, 'grip', 'แรงดึงมรณะ', 'Death Grip', 'ดูดแรงขึ้น 60% และดูดอีลิตได้', 'Pulls 60% harder and drags elites too', { flags: { grip: true } }),
  m('hollow_bell', 3, 'choir', 'คณะระฆัง', 'Choir', 'ระฆัง +2 ใบ ดาเมจ −15%', '+2 bells, −15% damage', { add: { count: 2 }, mul: { damage: 0.85 } }),
  m('hollow_bell', 3, 'silence', 'สิ้นเสียง', 'Silence', 'ศัตรูในวงรับดาเมจทุกชนิดเพิ่ม 15% และมีโอกาส 12% หยุดนิ่งทุกจังหวะ', 'Enemies in range take 15% more damage from everything; 12% stun chance per toll', { flags: { corrode: 0.15, stun: 0.12 } }),
  m('hollow_bell', 3, 'peal', 'ระฆังรัว', 'Pealing', 'คูลดาวน์ −30%', '−30% cooldown', { mul: { cooldown: 0.7 } }),
  // ── ร่างเงา
  m('afterimage', 1, 'twin', 'เงาคู่', 'Twin Shades', 'ร่างเงา +1 ดาเมจ −15%', '+1 shade, −15% damage', { add: { count: 1 }, mul: { damage: 0.85 } }),
  m('afterimage', 1, 'wide', 'เงากว้าง', 'Long Reach', 'วงฟันของเงากว้างขึ้น 35%', 'Shades slash 35% wider', { mul: { area: 1.35 } }),
  m('afterimage', 1, 'quick', 'เงาฉับไว', 'Quick Shades', 'เงาฟันเร็วขึ้น 40% คูลดาวน์ −15%', 'Shades strike 40% sooner, −15% cooldown', { mul: { duration: 0.6, cooldown: 0.85 } }),
  m('afterimage', 2, 'keen', 'เงาคม', 'Keen Shades', 'โอกาสคริ +25%', '+25% crit chance', { flags: { crit: 0.25 } }),
  m('afterimage', 2, 'dash', 'เงาตามพุ่ง', 'Dash Echo', 'พุ่งหลบแล้วทิ้งร่างเงาเพิ่มอีก 2 ร่าง', 'Dashing leaves 2 more shades', { flags: { dashShades: 2 } }),
  m('afterimage', 2, 'chill', 'เงาเย็นเยียบ', 'Cold Shades', 'ศัตรูที่โดนช้าลง 35%', 'Struck enemies are 35% slower', { flags: { slow: 0.35 } }),
  m('afterimage', 3, 'legion', 'กองทัพเงา', 'Shade Legion', 'ร่างเงา +2 ดาเมจ −15%', '+2 shades, −15% damage', { add: { count: 2 }, mul: { damage: 0.85 } }),
  m('afterimage', 3, 'headsman', 'เงาเพชฌฆาต', 'Shade Headsman', 'แรงขึ้น 70% กับศัตรูเลือดน้อย', '+70% vs low-health enemies', { flags: { execute: 0.7 } }),
  m('afterimage', 3, 'drain', 'เงากลืนวิญญาณ', 'Soul Eater', 'กำจัดแล้วฟื้น HP 0.3 และแรงขึ้น 40% กับอีลิตและบอส', 'Kills restore 0.3 HP; +40% vs elites and bosses', { flags: { reap: 0.3, bossDmg: 0.4 } }),
  // ── เหรียญส่งวิญญาณ
  m('soul_toll', 1, 'twin', 'เหรียญคู่', 'Twin Coins', 'เหรียญ +1 ดาเมจ −15%', '+1 coin, −15% damage', { add: { count: 1 }, mul: { damage: 0.85 } }),
  m('soul_toll', 1, 'gold', 'เหรียญทองคำ', 'Gold Coin', 'ดาเมจ +35%', '+35% damage', { mul: { damage: 1.35 } }),
  m('soul_toll', 1, 'bounce', 'เหรียญกระดอน', 'Skipping Coin', 'เด้งเพิ่ม 2 ครั้ง', '+2 bounces', { add: { pierce: 2 } }),
  m('soul_toll', 2, 'greed', 'ละโมบ', 'Greed', 'โอกาสดรอปเหรียญเมื่อกำจัดด้วยสกิลนี้ +4%', '+4% chance to drop a coin on kills with this skill', { flags: { coin: 0.04 } }),
  m('soul_toll', 2, 'keen', 'ขอบเหรียญคม', 'Milled Edge', 'โอกาสคริ +25%', '+25% crit chance', { flags: { crit: 0.25 } }),
  m('soul_toll', 2, 'hoard', 'กองสมบัติ', 'Hoard', 'โบนัสดาเมจจากเหรียญที่ถือ สูงสุดเพิ่มจาก +60% เป็น +120%', 'The bonus from coins held caps at +120% instead of +60%', { flags: { hoard: 0.6 } }),
  m('soul_toll', 3, 'rain', 'ฝนเหรียญ', 'Coin Rain', 'เหรียญ +2 ดาเมจ −15%', '+2 coins, −15% damage', { add: { count: 2 }, mul: { damage: 0.85 } }),
  m('soul_toll', 3, 'tribute', 'บรรณาการ', 'Tribute', 'แรงขึ้น 60% กับอีลิตและบอส และ 40% กับศัตรูเลือดน้อย', '+60% vs elites and bosses; +40% vs low-health enemies', { flags: { bossDmg: 0.6, execute: 0.4 } }),
  m('soul_toll', 3, 'change', 'เศษเหรียญ', 'Loose Change', 'โดนครั้งแรกแล้วแตกเป็นเหรียญเล็ก 2 เหรียญ', 'Splits into 2 small coins on first hit', { flags: { split: 2 } }),
  // ── ลูกเต๋ากระดูก
  m('bone_dice', 1, 'twin', 'ลูกเต๋าคู่', 'Pair of Dice', 'ลูกเต๋า +1 ลูก ดาเมจ −15%', '+1 die, −15% damage', { add: { count: 1 }, mul: { damage: 0.85 } }),
  m('bone_dice', 1, 'big', 'ลูกเต๋าใหญ่', 'Big Dice', 'วงระเบิดกว้างขึ้น 35%', '35% wider blast', { mul: { area: 1.35 } }),
  m('bone_dice', 1, 'loaded', 'ลูกเต๋าถ่วง', 'Loaded Dice', 'แต้มต่ำสุดเป็น 3', 'Never rolls below 3', { flags: { minFace: 3 } }),
  m('bone_dice', 2, 'jackpot', 'แจ็กพอต', 'Jackpot', 'ออก 6 แล้วระเบิดซ้ำอีกครั้ง', 'A 6 blasts a second time', { flags: { jackpot: true } }),
  m('bone_dice', 2, 'quick', 'มือไว', 'Fast Roller', 'คูลดาวน์ −25%', '−25% cooldown', { mul: { cooldown: 0.75 } }),
  m('bone_dice', 2, 'pity', 'รางวัลปลอบใจ', 'Consolation', 'ออก 1 แล้วได้เหรียญ 2', 'Rolling a 1 drops 2 coins', { flags: { pity: 2 } }),
  m('bone_dice', 3, 'triple', 'ลูกเต๋าสามลูก', 'Three Dice', 'ลูกเต๋า +2 ลูก ดาเมจ −15%', '+2 dice, −15% damage', { add: { count: 2 }, mul: { damage: 0.85 } }),
  m('bone_dice', 3, 'stakes', 'เดิมพันสูง', 'High Stakes', 'แต้ม 5–6 ดาเมจ 2 เท่า แต่แต้ม 1–2 ไม่ทำดาเมจ', 'A 5 or 6 deals double damage; a 1 or 2 deals none', { flags: { highRoll: true } }),
  m('bone_dice', 3, 'curse', 'ลูกเต๋าสาป', 'Cursed Dice', 'ศัตรูที่โดนรับดาเมจทุกชนิดเพิ่ม 15% และเผาไหม้/พิษจากลูกเต๋าแรงขึ้น 50%', 'Struck enemies take 15% more damage from everything; burn and poison from dice deal 50% more', { flags: { corrode: 0.15, dot: 1.5 } }),
];

export const MUT_MAP: Record<string, MutationDef> = Object.fromEntries(MUTATIONS.map((x) => [x.id, x]));

/** ตัวเลือก 3 แบบของกิ่งที่ tier ของสกิลนี้ */
export function mutationsFor(skillId: string, tier: MutTier): MutationDef[] {
  return MUTATIONS.filter((x) => x.skill === skillId && x.tier === tier);
}

/** ปรับค่าสกิลตามการกลายพันธุ์ที่เลือกไว้ */
export function applyMutations(base: SkillStats, muts: readonly Extra[]): SkillStats {
  const st = { ...base };
  for (const x of muts) {
    for (const k of Object.keys(x.mul ?? {}) as (keyof SkillStats)[]) st[k] *= x.mul![k] ?? 1;
    for (const k of Object.keys(x.add ?? {}) as (keyof SkillStats)[]) st[k] += x.add![k] ?? 0;
  }
  st.count = Math.max(1, Math.round(st.count));
  st.damage = Math.round(st.damage * 10) / 10;
  st.cooldown = Math.max(0.12, st.cooldown);
  return st;
}

/** flag ที่เป็นตัวคูณ (คูณกัน) และ flag ที่เอาค่ามากสุด — ที่เหลือถ้าเป็นตัวเลขจะบวกกัน */
const MULTIPLY: ReadonlySet<string> = new Set(['knock', 'dot', 'toll']);
const TAKE_MAX: ReadonlySet<string> = new Set(['slow', 'explode', 'minFace', 'volley']);

/** รวม flag ของทุกกิ่งที่เลือก: ตัวเลขบวกกัน (ยกเว้นตัวคูณ/ค่ามากสุด) ธาตุใช้ของกิ่งหลังสุด */
export function mergeFlags(muts: readonly Extra[]): MutFlags {
  const out: Record<string, unknown> = {};
  for (const x of muts) {
    for (const [k, v] of Object.entries(x.flags ?? {})) {
      const cur = out[k];
      if (typeof v !== 'number' || typeof cur !== 'number') out[k] = v;
      else out[k] = MULTIPLY.has(k) ? cur * v : TAKE_MAX.has(k) ? Math.max(cur, v) : cur + v;
    }
  }
  return out as MutFlags;
}
