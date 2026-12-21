import type { Element, L } from '../core/types';
import type { SkillStats } from './skills';

/**
 * สกิลแตกกิ่ง: สกิลถึงเลเวล 3 และเลเวล 5 ให้เลือกการกลายพันธุ์ 1 จาก 2 แบบ
 * การกลายพันธุ์ติดไปถึงร่างปลุกพลังด้วย สกิลเดียวกันจึงเล่นได้ 4 แบบ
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
  // ── เฉพาะ behaviour
  /** กระสุน: แตกเป็น n เศษเมื่อโดนครั้งแรก */
  split?: number;
  /** กระสุน: เด้งไปหาศัตรูตัวถัดไป n ครั้ง */
  ricochet?: number;
  /** fan: กางพัดกว้างขึ้น */
  wide?: boolean;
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
}

export interface MutationDef {
  id: string;
  skill: string;
  tier: 1 | 2;
  name: L;
  desc: L;
  mul?: Partial<SkillStats>;
  add?: Partial<SkillStats>;
  flags?: MutFlags;
}

/** เลเวลที่เปิดให้เลือกการกลายพันธุ์ (กิ่งที่ 1 และกิ่งที่ 2) */
export const MUT_LEVELS = [3, 5] as const;

type Extra = Pick<MutationDef, 'mul' | 'add' | 'flags'>;
const m = (skill: string, tier: 1 | 2, key: string, th: string, en: string, dth: string, den: string, extra: Extra): MutationDef => ({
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
  m('arcane_bolt', 2, 'burst', 'ดาวระเบิด', 'Bursting Star', 'ระเบิดเป็นวงเมื่อโดน', 'Explodes in a small area on hit', { flags: { explode: 60 } }),
  m('arcane_bolt', 2, 'rapid', 'ดาวรัว', 'Rapid Star', 'คูลดาวน์ −30% ดาเมจ −15%', '−30% cooldown, −15% damage', { mul: { cooldown: 0.7, damage: 0.85 } }),
  // ── มีดบินเงา
  m('daggers', 1, 'venom', 'มีดอาบพิษ', 'Venom Knives', 'มีดติดพิษสะสม (นับเป็นแหล่งธาตุพิษ)', 'Knives apply Poison (counts as a Poison source)', { flags: { element: 'poison' } }),
  m('daggers', 1, 'wide', 'พัดกว้าง', 'Wide Fan', 'มีด +2 เล่ม กางกว้างขึ้น ดาเมจ −10%', '+2 knives in a wider fan, −10% damage', { add: { count: 2 }, mul: { damage: 0.9 }, flags: { wide: true } }),
  m('daggers', 2, 'ricochet', 'มีดสะท้อน', 'Ricochet', 'มีดเด้งไปหาศัตรูตัวถัดไป 2 ครั้ง', 'Knives bounce to 2 more enemies', { flags: { ricochet: 2 } }),
  m('daggers', 2, 'vitals', 'จุดตาย', 'Vital Strike', 'โอกาสคริ +25% และแรงขึ้น 50% กับศัตรูเลือดน้อย', '+25% crit chance; +50% vs low-health enemies', { flags: { crit: 0.25, execute: 0.5 } }),
  // ── หอกวิญญาณ
  m('spirit_lance', 1, 'twin', 'หอกคู่', 'Twin Lance', 'หอก +1 เล่ม ดาเมจ −15%', '+1 lance, −15% damage', { add: { count: 1 }, mul: { damage: 0.85 } }),
  m('spirit_lance', 1, 'giant', 'หอกยักษ์', 'Giant Lance', 'หอกใหญ่ขึ้น 50% ดาเมจ +30% คูลดาวน์ +15%', '50% larger, +30% damage, +15% cooldown', { mul: { area: 1.5, damage: 1.3, cooldown: 1.15 } }),
  m('spirit_lance', 2, 'rime', 'หอกแช่แข็ง', 'Rime Lance', 'โอกาส 20% ทำให้ศัตรูหยุดนิ่ง 1 วิ', '20% chance to freeze enemies for 1s', { flags: { stun: 0.2 } }),
  m('spirit_lance', 2, 'pin', 'ปักตรึง', 'Impale', 'แรงขึ้น 60% กับอีลิตและบอส', '+60% damage vs elites and bosses', { flags: { bossDmg: 0.6 } }),
  // ── เคียวกระดูก
  m('bone_scythe', 1, 'far', 'วงเหวี่ยงไกล', 'Long Arc', 'บินไกลขึ้น 35% และเร็วขึ้น 20%', 'Flies 35% farther and 20% faster', { mul: { area: 1.35, speed: 1.2 } }),
  m('bone_scythe', 1, 'heavy', 'เคียวหนัก', 'Heavy Scythe', 'ดาเมจ +40% ผลักแรงขึ้นเท่าตัว', '+40% damage and double knockback', { mul: { damage: 1.4 }, flags: { knock: 2 } }),
  m('bone_scythe', 2, 'linger', 'หมุนค้าง', 'Lingering Edge', 'เคียวหมุนค้างที่ปลายทาง 1.2 วิก่อนกลับ', 'Hovers at full reach for 1.2s before returning', { flags: { linger: 1.2 } }),
  m('bone_scythe', 2, 'reap', 'เก็บเกี่ยว', 'Reaping', 'กำจัดด้วยเคียวฟื้น HP 0.6 และแรงขึ้น 40% กับศัตรูเลือดน้อย', 'Scythe kills restore 0.6 HP; +40% vs low-health enemies', { flags: { reap: 0.6, execute: 0.4 } }),
  // ── ดวงไฟผี
  m('grave_wisps', 1, 'swarm', 'ฝูงดวงไฟ', 'Wisp Swarm', 'ดวงไฟ +2 ดาเมจ −15%', '+2 wisps, −15% damage', { add: { count: 2 }, mul: { damage: 0.85 } }),
  m('grave_wisps', 1, 'burst', 'ดวงไฟระเบิด', 'Volatile Wisps', 'ระเบิดเป็นวงเมื่อโดน', 'Explode in a small area on hit', { flags: { explode: 48 } }),
  m('grave_wisps', 2, 'undying', 'ไฟไม่มอด', 'Undying Flame', 'ทะลุ +2 และอยู่นานขึ้น 50%', '+2 pierce and 50% longer life', { add: { pierce: 2 }, mul: { duration: 1.5 } }),
  m('grave_wisps', 2, 'sear', 'เผาผลาญ', 'Searing', 'เผาไหม้จากดวงไฟแรงขึ้นเท่าตัว', 'Burn from wisps deals double damage', { flags: { dot: 2 } }),
  // ── สายฟ้าโซ่
  m('storm_chain', 1, 'long', 'โซ่ยาว', 'Long Chain', 'กระโดดเพิ่ม 3 ครั้ง', '+3 jumps', { add: { pierce: 3 } }),
  m('storm_chain', 1, 'fork', 'สายฟ้าแยก', 'Forked Bolt', 'สายฟ้า +1 สาย ดาเมจ −15%', '+1 bolt, −15% damage', { add: { count: 1 }, mul: { damage: 0.85 } }),
  m('storm_chain', 2, 'ramp', 'ทวีกำลัง', 'Overcharge', 'แรงขึ้น 15% ทุกครั้งที่กระโดด', '+15% damage with every jump', { flags: { ramp: 0.15 } }),
  m('storm_chain', 2, 'stun', 'ฟ้าผ่าสลบ', 'Stunning Arc', 'โอกาส 25% ทำให้ศัตรูหยุดนิ่ง 1 วิ', '25% chance to stun for 1s', { flags: { stun: 0.25 } }),
  // ── หัวกะโหลกวนรอบ
  m('skull_orbit', 1, 'outer', 'วงนอก', 'Outer Ring', 'วงกว้างขึ้น 40% และกะโหลก +1', '40% wider orbit and +1 skull', { mul: { area: 1.4 }, add: { count: 1 } }),
  m('skull_orbit', 1, 'spin', 'หมุนเร็ว', 'Fast Spin', 'หมุนเร็วขึ้น 50% โดนซ้ำถี่ขึ้น 20%', 'Spins 50% faster and re-hits 20% sooner', { mul: { speed: 1.5, cooldown: 0.8 } }),
  m('skull_orbit', 2, 'fire', 'กะโหลกเพลิง', 'Burning Skulls', 'กะโหลกติดธาตุไฟ (นับเป็นแหล่งธาตุไฟ)', 'Skulls deal Fire (counts as a Fire source)', { flags: { element: 'fire' } }),
  m('skull_orbit', 2, 'spike', 'กะโหลกหนาม', 'Spiked Skulls', 'ดาเมจ +30% ผลักแรงขึ้นเท่าตัว', '+30% damage and double knockback', { mul: { damage: 1.3 }, flags: { knock: 2 } }),
  // ── ไอพิษสุสาน
  m('blight_aura', 1, 'acid', 'ไอกรด', 'Acid Mist', 'ดาเมจ +35%', '+35% damage', { mul: { damage: 1.35 } }),
  m('blight_aura', 1, 'mire', 'หมอกหนืด', 'Mire', 'ศัตรูในวงช้าลง 25% วงกว้างขึ้น 15%', 'Enemies inside are 25% slower; 15% wider', { mul: { area: 1.15 }, flags: { slow: 0.25 } }),
  m('blight_aura', 2, 'corrode', 'กัดกร่อน', 'Corrosion', 'ศัตรูในวงรับดาเมจทุกชนิดเพิ่ม 15%', 'Enemies inside take 15% more damage from everything', { flags: { corrode: 0.15 } }),
  m('blight_aura', 2, 'leech', 'ดูดชีวิต', 'Leeching Mist', 'ฟื้น HP 0.12 ต่อศัตรูที่โดนในแต่ละจังหวะ', 'Restore 0.12 HP per enemy hit on each tick', { flags: { leech: 0.12 } }),
  // ── คลื่นวิญญาณ
  m('soul_nova', 1, 'quick', 'คลื่นถี่', 'Quick Pulse', 'คูลดาวน์ −25% ดาเมจ −10%', '−25% cooldown, −10% damage', { mul: { cooldown: 0.75, damage: 0.9 } }),
  m('soul_nova', 1, 'vast', 'คลื่นยักษ์', 'Vast Pulse', 'วงกว้างขึ้น 35% ผลักแรงขึ้น 80%', '35% wider with 80% more knockback', { mul: { area: 1.35 }, flags: { knock: 1.8 } }),
  m('soul_nova', 2, 'echo', 'คลื่นสะท้อน', 'Echo', 'ปล่อยคลื่นซ้ำอีกลูกที่ดาเมจ 50%', 'Releases one more pulse at 50% damage', { flags: { echo: true } }),
  m('soul_nova', 2, 'frost', 'เยือกแก่น', 'Deep Freeze', 'โอกาส 30% ทำให้ศัตรูหยุดนิ่ง 1 วิ', '30% chance to freeze for 1s', { flags: { stun: 0.3 } }),
  // ── อสนีพิพากษา
  m('holy_smite', 1, 'flurry', 'ฟ้าผ่ารัว', 'Flurry', 'ฟ้าผ่า +1 จุด คูลดาวน์ −10% ดาเมจ −15%', '+1 strike, −10% cooldown, −15% damage', { add: { count: 1 }, mul: { cooldown: 0.9, damage: 0.85 } }),
  m('holy_smite', 1, 'titan', 'อสนีมหึมา', 'Titan Strike', 'วงระเบิดกว้างขึ้น 60% ดาเมจ +25%', '60% wider blast, +25% damage', { mul: { area: 1.6, damage: 1.25 } }),
  m('holy_smite', 2, 'seek', 'ล่าตัวใหญ่', 'Giant Slayer', 'เล็งตัวที่เลือดมากที่สุด และแรงขึ้น 50% กับอีลิตและบอส', 'Targets the healthiest enemies; +50% vs elites and bosses', { flags: { seekStrong: true, bossDmg: 0.5 } }),
  m('holy_smite', 2, 'scorch', 'แผ่นดินไหม้', 'Scorched Earth', 'จุดที่ฟ้าผ่ากลายเป็นกองไฟ 2.5 วิ', 'Each strike leaves fire on the ground for 2.5s', { flags: { scorch: true } }),
  // ── ศพรับใช้
  m('bone_servant', 1, 'pack', 'ฝูงศพ', 'Corpse Pack', 'ศพรับใช้ +2 ดาเมจ −30%', '+2 servants, −30% damage', { add: { count: 2 }, mul: { damage: 0.7 } }),
  m('bone_servant', 1, 'brute', 'ศพยักษ์', 'Hulking Dead', 'ตัวใหญ่ขึ้น 30% ดาเมจ +60% ฟันช้าลง 20%', '30% larger, +60% damage, 20% slower strikes', { mul: { area: 1.3, damage: 1.6, cooldown: 1.2 } }),
  m('bone_servant', 2, 'shatter', 'กระดูกแตก', 'Bone Burst', 'ทุกการฟันระเบิดเป็นวงเล็ก', 'Every strike bursts in a small area', { flags: { explode: 50 } }),
  m('bone_servant', 2, 'grasp', 'มือเกาะขา', 'Grasping Dead', 'ศัตรูที่โดนฟันช้าลง 35% และผลักแรงขึ้น', 'Struck enemies are 35% slower; stronger knockback', { flags: { slow: 0.35, knock: 1.6 } }),
  // ── ภูตเหมันต์
  m('frost_sprite', 1, 'pair', 'ภูตแฝด', 'Twin Sprites', 'ภูต +1 ตน ดาเมจ −20%', '+1 sprite, −20% damage', { add: { count: 1 }, mul: { damage: 0.8 } }),
  m('frost_sprite', 1, 'shard', 'ลิ่มน้ำแข็ง', 'Ice Shards', 'ทะลุ +2 ดาเมจ +15%', '+2 pierce, +15% damage', { add: { pierce: 2 }, mul: { damage: 1.15 } }),
  m('frost_sprite', 2, 'hail', 'ลูกเห็บ', 'Hail', 'ยิงถี่ขึ้น 35%', 'Fires 35% faster', { mul: { cooldown: 0.65 } }),
  m('frost_sprite', 2, 'burst', 'น้ำแข็งแตก', 'Frost Burst', 'ระเบิดเป็นวงเมื่อโดน และทำให้ช้าลง 20%', 'Bursts on hit and slows by 20%', { flags: { explode: 52, slow: 0.2 } }),
  // ── เสาอสนี
  m('storm_totem', 1, 'twin', 'เสาคู่', 'Twin Totems', 'ปักเพิ่ม 1 เสา', '+1 totem per cast', { add: { count: 1 } }),
  m('storm_totem', 1, 'tall', 'เสาสูง', 'Tall Totem', 'วงกว้างขึ้น 40% อยู่นานขึ้น 30%', '40% wider and lasts 30% longer', { mul: { area: 1.4, duration: 1.3 } }),
  m('storm_totem', 2, 'pull', 'เสาเหนี่ยวนำ', 'Lodestone Totem', 'เสาดูดศัตรูในวงเข้าหาตัวมัน', 'The totem drags enemies in range toward it', { flags: { pull: true } }),
  m('storm_totem', 2, 'overload', 'โอเวอร์โหลด', 'Overload', 'เสาระเบิดเมื่อหมดอายุ ดาเมจ 5 เท่า', 'Explodes for 5× damage when it expires', { flags: { overload: 5 } }),
  // ── ทางเพลิง
  m('ember_trail', 1, 'long', 'ทางยาว', 'Long Burn', 'กองไฟอยู่นานขึ้น 60%', 'Fires last 60% longer', { mul: { duration: 1.6 } }),
  m('ember_trail', 1, 'wide', 'ไฟกว้าง', 'Wide Burn', 'กองไฟกว้างขึ้น 40%', 'Fires are 40% wider', { mul: { area: 1.4 } }),
  m('ember_trail', 2, 'blast', 'เชื้อปะทุ', 'Blast Off', 'พุ่งหลบแล้วระเบิดตรงจุดเริ่ม ดาเมจ 4 เท่า', 'Dashing leaves a blast for 4× damage where you started', { flags: { dashBlast: 4 } }),
  m('ember_trail', 2, 'tar', 'ไฟเหนียว', 'Tar Fire', 'ดาเมจ +40% และศัตรูในกองไฟช้าลง 25%', '+40% damage; enemies in the fire are 25% slower', { mul: { damage: 1.4 }, flags: { slow: 0.25 } }),
  // ── มีดสับสุสาน
  m('grave_cleaver', 1, 'back', 'ฟันสองทาง', 'Backswing', 'ฟันด้านหลังด้วยในครั้งเดียวกัน', 'Also cleaves behind you', { flags: { back: true } }),
  m('grave_cleaver', 1, 'heavy', 'สับหนัก', 'Heavy Chop', 'ดาเมจ +45% ผลักแรงขึ้นเท่าตัว คูลดาวน์ +15%', '+45% damage, double knockback, +15% cooldown', { mul: { damage: 1.45, cooldown: 1.15 }, flags: { knock: 2 } }),
  m('grave_cleaver', 2, 'keen', 'คมกริบ', 'Keen Edge', 'โอกาสคริ +30%', '+30% crit chance', { flags: { crit: 0.3 } }),
  m('grave_cleaver', 2, 'wave', 'คลื่นดาบ', 'Blade Wave', 'ฟันแล้วปล่อยคลื่นดาบทะลุไปข้างหน้า', 'Each cleave launches a piercing wave forward', { flags: { wave: true } }),
  // ── กับดักหมอกพิษ
  m('plague_mine', 1, 'many', 'กับดักเยอะ', 'Mine Layer', 'วางเพิ่ม 2 ลูก ดาเมจ −15%', '+2 mines, −15% damage', { add: { count: 2 }, mul: { damage: 0.85 } }),
  m('plague_mine', 1, 'big', 'ระเบิดใหญ่', 'Big Bang', 'วงระเบิดกว้างขึ้น 40% ดาเมจ +20%', '40% wider blast, +20% damage', { mul: { area: 1.4, damage: 1.2 } }),
  m('plague_mine', 2, 'cloud', 'หมอกตกค้าง', 'Lingering Cloud', 'ระเบิดแล้วทิ้งหมอกพิษไว้ 3 วิ', 'Leaves a poison cloud for 3s', { flags: { cloud: 3 } }),
  m('plague_mine', 2, 'chain', 'ระเบิดลูกโซ่', 'Chain Reaction', 'ระเบิดแล้วจุดกับดักข้างเคียง และโอกาส 25% ทำให้หยุดนิ่ง', 'Blasts set off nearby mines; 25% chance to stun', { flags: { chainMine: true, stun: 0.25 } }),
];

export const MUT_MAP: Record<string, MutationDef> = Object.fromEntries(MUTATIONS.map((x) => [x.id, x]));

/** ตัวเลือก 2 แบบของกิ่งที่ tier ของสกิลนี้ */
export function mutationsFor(skillId: string, tier: 1 | 2): MutationDef[] {
  return MUTATIONS.filter((x) => x.skill === skillId && x.tier === tier);
}

/** ปรับค่าสกิลตามการกลายพันธุ์ที่เลือกไว้ */
export function applyMutations(base: SkillStats, muts: readonly MutationDef[]): SkillStats {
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

export function mergeFlags(muts: readonly MutationDef[]): MutFlags {
  const out: MutFlags = {};
  for (const x of muts) Object.assign(out, x.flags);
  return out;
}
