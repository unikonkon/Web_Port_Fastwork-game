import type { BossFight } from './BossFight';
import type { Contraptions } from './Contraptions';
import type { DamageType, Element, L } from '../core/types';
import type { EnemyDef } from '../data/enemies';
import type { ThemeDef } from '../data/themes';
import type { Enemy } from '../entities/Enemy';
import type { Projectile, ProjectileSpec } from '../entities/Projectile';
import type { Effects } from './Effects';
import type { Hazards } from './Hazards';
import type { RunState } from './RunState';
import type { SkillSystem } from './SkillSystem';
import type { StageRules } from './StageRules';
import type { Summons } from './Summons';
import type { Clash, FlairId } from '../data/prowess';
import type { Terrain } from './Terrain';

export interface SpawnOpts {
  elite?: boolean;
  /** ตัวคูณ HP เพิ่มเติม */
  hpMul?: number;
  /** ไม่มีเสียง/จอสั่นแบบบอส */
  quiet?: boolean;
}

/** API ของ GameScene ที่ระบบย่อยเรียกใช้ (แยกไว้เพื่อลดการผูกกันของโค้ด) */
export interface World {
  readonly run: RunState;
  /** facing = ทิศที่เดิน, aim = ทิศที่สกิลออก (เท่ากับ facing จนกว่าจะเล็งเอง) */
  readonly player: { x: number; y: number; facing: number; aim: number };
  /** ผู้เล่นกำลังเล็งเอง (คลิกขวาค้าง) */
  readonly aiming: boolean;
  /** ศัตรูที่ผู้เล่นล็อกเป้าไว้ */
  readonly marked: Enemy | null;
  /** จุดที่ผู้เล่นเลือกเอง: ตัวชี้ (คลิกขวาค้าง) หรือเป้าที่ล็อกไว้ — null = ไม่ได้เล็ง */
  readonly aimPoint: { x: number; y: number } | null;
  /** หน้าตาจากชุดแต่งตัว: texture ของฮีโร่ และสีรอยตอนพุ่ง */
  readonly heroTex: string;
  readonly trail: number;
  readonly fx: Effects;
  readonly hazards: Hazards;
  readonly terrain: Terrain;
  /** โลงและเกวียนที่พุ่งชนได้ */
  readonly gear: Contraptions;
  readonly summons: Summons;
  readonly skills: SkillSystem;
  /** ฉากของด่านปัจจุบัน */
  readonly theme: ThemeDef;
  /** เวลาในรอบ (วินาที) */
  readonly now: number;
  /** กติกาของด่านปัจจุบัน (ตัวปรับ / สนามเปลี่ยนสภาพ / แสง) */
  readonly rules: StageRules;
  /** เวลาในด่านปัจจุบัน (วินาที) */
  readonly stageTime: number;
  /** บอสของด่านนี้ออกมาแล้ว */
  readonly bossUp: boolean;
  /** ลานสู้บอส และพื้นที่อันตรายจากท่าของบอส */
  readonly fight: BossFight;
  /** ผู้คุมวิญญาณอยู่ในสนาม */
  readonly warden: boolean;
  /** ผู้เล่นอมตะชั่วขณะ (พุ่งหลบ / ร่างเงา / เพิ่งโดนตี) */
  readonly untouchable: boolean;
  /** ตัวคูณดาเมจของสนามและศัตรู ณ ด่านนี้ (ระดับ × ด่าน) */
  readonly dmgScale: number;
  /** จุดที่ผู้เล่นจะอยู่ในอีก sec วินาที ถ้าเดินทางเดิมต่อ */
  lead(sec: number): { x: number; y: number };
  /** มีบอสหรือผู้คุมวิญญาณอยู่ในสนาม */
  readonly threat: boolean;
  /** กำลังดวลเดี่ยว (ผู้เล่นออกจากวงไม่ได้) */
  readonly duel: boolean;
  /** จุดที่ผู้เล่นควรไป: เป้าหมายของด่านหรือเหตุการณ์ (อันที่ใกล้ผู้เล่นกว่า) */
  readonly focus: { x: number; y: number } | null;
  readonly enemyCount: number;
  /** กระสุนของผู้เล่นที่ยังบินอยู่ (ระบบภูมิประเทศใช้ตรวจ) */
  readonly shots: readonly Projectile[];
  /** ศัตรูที่ใกล้ที่สุด n ตัวในรัศมี r (ไม่รวมผู้คุมวิญญาณและของในฉาก) */
  nearest(x: number, y: number, r: number, n: number): Enemy[];
  /** เป้าของสกิลที่ออกจากตัวผู้เล่น: เล็งเองอยู่ = ใกล้เมาส์ก่อน, ล็อกเป้าไว้ = นัดเว้นนัดไปที่เป้านั้น, นอกนั้น = ใกล้ตัวที่สุด */
  targets(r: number, n: number): Enemy[];
  /** ศัตรูที่ทับวงกลม (คืน array ใหม่ รวมของในฉากที่ทำลายได้) */
  inRadius(x: number, y: number, r: number): Enemy[];
  /** สุ่มศัตรูที่อยู่บนจอ ห่างผู้เล่นไม่เกิน r */
  randomVisible(n: number, r?: number): Enemy[];
  /** ศัตรูบนจอที่ HP มากที่สุด n ตัว ห่างผู้เล่นไม่เกิน r */
  strongestVisible(n: number, r?: number): Enemy[];
  fire(spec: ProjectileSpec): void;
  damage(e: Enemy, base: number, dtype: DamageType, skillId: string, knock?: number, fromX?: number, fromY?: number): void;
  /** ดาเมจตรง ๆ ไม่คิดคริ/ธาตุ (ดาเมจต่อเนื่อง ระเบิดจากปฏิกิริยา) — src = แหล่งของผู้เล่น (ไม่ระบุ = สนาม/ศัตรู ไม่นับในสรุปผล) */
  rawDamage(e: Enemy, amount: number, src?: string): void;
  /** ติดสถานะธาตุให้ศัตรูโดยไม่ทำดาเมจ (บ่อพิษในฉาก) */
  afflict(e: Enemy, el: Element, dmg: number): void;
  /** ผู้เล่นแตะศาลเจ้า: ได้พร (มีเหรียญพอ = เลือกเองได้) */
  touchShrine(x: number, y: number): void;
  delay(sec: number, fn: () => void): void;
  /** กระสุนของศัตรู */
  shoot(x: number, y: number, angle: number, speed: number, damage: number, by: L): void;
  /** ทำลายกระสุนศัตรูในวง — คืนจำนวนที่ทำลาย */
  cutBullets(x: number, y: number, r: number): number;
  /** เกิดศัตรูที่ตำแหน่งที่กำหนด (คืน null ถ้าศัตรูเต็มจอ) */
  spawnAt(def: EnemyDef, x: number, y: number, opts?: SpawnOpts): Enemy | null;
  /** เอาศัตรูออกจากสนามเงียบ ๆ (ไม่นับเป็นการกำจัด ไม่ดรอปของ) */
  despawn(e: Enemy): void;
  /** by = ชื่อสิ่งที่ทำดาเมจ (หน้าสรุปผล), heavy = ท่าที่มีสัญญาณเตือนหรือกระสุน (หลบเฉียดได้) */
  hurtPlayer(amount: number, by: L, heavy?: boolean): void;
  /** เหวี่ยงอาวุธในมือ (หน้าตาเท่านั้น) */
  swing(): void;
  /** ท่าหนักกำลังจะโดนตรงที่ผู้เล่นยืนอยู่ภายใน sec วินาที */
  looms(sec: number): boolean;
  /** ท่าหนักผ่านตัวผู้เล่นไปโดยไม่โดน — Actions ตัดสินว่าเป็นหลบเฉียดหรือไม่ */
  evaded(): void;
  /** ขัดจังหวะท่าร่าย — played = มาจากการกดของผู้เล่น (พุ่งชน ท่าไม้ตาย เตะถัง) จึงนับผลงานและเกจบอส; คืน false ถ้าไม่ได้ร่ายอยู่ */
  interrupt(e: Enemy, played: boolean): boolean;
  /** ศัตรูโดนพวกเดียวกันตี (ล่อให้พลาด) จากจุด (x, y) — คืน false ถ้าไม่โดน (บอส ของในฉาก หรือเพิ่งโดนไป) */
  clash(e: Enemy, x: number, y: number, c: Clash): boolean;
  /** ทำท่าฝีมือสำเร็จ: นับเข้าสายฝีมือ */
  flair(id: FlairId): void;
  /** พุ่งชนถัง: ไถลไปทาง (dx, dy) แล้วระเบิด */
  kick(e: Enemy, dx: number, dy: number): void;
  /** หลุมศพยุบเอง (ไม่ได้เหรียญ ไม่ปล่อยผีดิบเพิ่ม) */
  crumble(e: Enemy): void;
  /** จุดถังน้ำมัน: ระเบิดแบบมีเวลาเตือนนานกว่าปกติ */
  ignite(e: Enemy): void;
  dropChest(x: number, y: number): void;
  /** ได้ตราประทับ 1 ดวง (เปิดหน้าเลือก) */
  giveStamp(): void;
  /** ทิ้งขวดเลือดบนพื้น (คำสาป "แผ่นดินแล้ง" = ไม่มี) */
  dropVial(x: number, y: number): void;
  dropCoins(x: number, y: number, n: number): void;
  toast(msg: string, kind?: string): void;
  /** ข้อความลอยสั้น ๆ ในสนาม (แต้มลูกเต๋า) */
  popText(x: number, y: number, text: string, color: number): void;
}
