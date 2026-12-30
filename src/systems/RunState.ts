import { BANISHES_PER_RUN, MAX_ITEM_SLOTS, MAX_SKILL_SLOTS, OFFER_COUNT, REROLLS_PER_RUN, SKILL_MAX_LEVEL, START_SKILL_SLOTS } from '../config';
import type { Rng } from '../core/rng';
import type { Element, L, Stats } from '../core/types';
import { CHAIN_IDS, CHAIN_MAX, type Chain } from '../data/chains';
import type { CurseId, OmenDef } from '../data/curses';
import type { TierDef } from '../data/difficulty';
import { ELEMENT_IDS, RESO_NEED } from '../data/elements';
import { BASE_STATS, HIDE_DMG, LEGION_DMG, LEGION_MINIONS, type AbilityDef, type HeroDef, type PassiveDef } from '../data/heroes';
import { DRAUGHT, VIAL } from '../data/healing';
import { BASE_ITEMS, baseParts, HOARD_PER, holdsItem, ITEM_MAP, NO_FX, RECIPES, recipeFor, SELL_PRICE, TEMPO, type ItemDef, type ItemFx } from '../data/items';
import { limitCast, type Cast } from '../data/limits';
import { CHARM_MAP, DASH_MAP, DEFAULT_LOADOUT, type CharmDef, type DashDef, type Loadout } from '../data/loadout';
import { applyMutations, mergeFlags, MUT_MAP, MUT_TIERS, mutationReady, mutationsFor, type MutationDef, type MutFlags, type MutTier } from '../data/mutations';
import { PACT_MAP, PACTS, type PactDef } from '../data/pacts';
import { PAIRS, type PairDef, type PairId } from '../data/pairs';
import { FLAIR, type BossReport, type FlairId } from '../data/prowess';
import { SKILL_MAP, SKILLS, type SkillDef, type SkillStats } from '../data/skills';
import { TWISTS, type TwistId } from '../data/stages';
import { canHand, isTimed, STAMP_MAP, STAMP_SLOTS, STAMPS, type StampDef, type StampId } from '../data/stamps';

export interface OwnedSkill {
  def: SkillDef;
  level: number;
  evolved: boolean;
  timer: number;
  /** การกลายพันธุ์ที่เลือกไว้ (สูงสุด 3: กิ่งละ 1 แบบ) */
  muts: MutationDef[];
  flags: MutFlags;
  /** ตราประทับที่ติดอยู่ (ไม่เกิน STAMP_SLOTS) */
  stamps: StampDef[];
  /** ขั้นลับคม (การ์ดหลังบิลด์เต็ม / ร้านค้า / แก่นวิญญาณ): ดาเมจ +HONE_STEP ต่อขั้น ไม่จำกัดขั้น */
  hone: number;
  /** ธาตุชั่วคราวของการโจมตีครั้งล่าสุด (ลูกเต๋ากระดูกสุ่มธาตุทุกครั้ง) — ไม่นับเป็นแหล่งธาตุ */
  el?: Element;
  /** ตัวคูณดาเมจของการร่ายครั้งถัดไปครั้งเดียว (ตราพุ่ง) */
  boost?: number;
  /** ค่าสกิลปัจจุบัน = ค่าของเลเวล/ร่างปลุกพลัง ปรับด้วยการกลายพันธุ์ */
  st: SkillStats;
}

/** เหตุผลที่ตราดวงหนึ่งติดสกิลนี้ไม่ได้ ('' = ติดได้) */
export type StampBar = '' | 'timed' | 'near' | 'dup' | 'dash';

export type OfferKind = 'skill_new' | 'skill_up' | 'item' | 'heal' | 'might' | 'hone' | 'vigor';

export interface Offer {
  kind: OfferKind;
  id: string;
}

export type ShopKind = 'item' | 'hone' | 'heal' | 'elixir' | 'reroll' | 'banish' | 'core';

export interface ShopEntry {
  kind: ShopKind;
  id: string;
  price: number;
  sold: boolean;
}

export interface RunOptions {
  curses?: readonly string[];
  /** ตัวสุ่มของการ์ด/หีบ (ด่านประจำวันใช้แบบมี seed) */
  rng?: Rng;
  /** ไอเทมนี้สุ่มเจอได้หรือไม่ (ยังไม่ปลดล็อก = ไม่ได้) */
  itemOk?: (it: ItemDef) => boolean;
  /** ชุดเตรียมก่อนรอบ (ตรวจสิทธิ์ปลดล็อกมาแล้ว) */
  loadout?: Loadout;
}

/** ตัวคูณของโลกในรอบนี้ (จากพันธสัญญา + ตัวปรับด่าน) */
export interface WorldMods {
  spawn: number;
  enemySpeed: number;
  enemyHp: number;
  taken: number;
  elite: number;
  dark: number;
}

/** โบนัสดาเมจจากการ์ด "พรแห่งความมืด" */
const MIGHT_STEP = 0.04;
/** ลับคม: ดาเมจของสกิลที่ปลุกพลังแล้ว ต่อขั้น (บวกกัน ไม่ทบต้น) และจำนวนขั้นที่ได้จากการหลอมแก่นวิญญาณ 1 ดวง */
export const HONE_STEP = 0.12;
export const CORE_HONE = 2;
/** การ์ด "กายศิลา": HP สูงสุดต่อใบ */
export const VIGOR_HP = 12;
/** HP เหลือต่ำกว่านี้: ยาฟื้นวิญญาณขึ้นมาก่อนการ์ดหลังบิลด์เต็มใบอื่น */
const HURT = 0.5;
/** เลือกพรที่ศาลเจ้าเอง: ราคาตั้งต้น */
const SHRINE_PRICE = 20;
/** ฟื้น HP จากการกำจัด: สัดส่วนของ HP สูงสุดต่อวินาที และที่สะสมไว้ได้ */
const DRAIN = { rate: 0.008, bank: 0.03 };
const SHOP_BASE: Record<ShopKind, number> = { item: 55, hone: 60, heal: 30, elixir: 55, reroll: 25, banish: 25, core: 140 };

/**
 * สถานะของรอบที่กำลังเล่น — logic ล้วน ไม่พึ่ง Phaser
 * (ฮีโร่, ค่าพลัง, เลเวล, สกิล + การกลายพันธุ์, ไอเทม, การ์ดเลเวลอัป, ธาตุ, คำสาป, เหรียญและร้านค้า, พันธสัญญา, ด่าน)
 */
export class RunState {
  readonly hero: HeroDef;
  readonly tier: TierDef;
  readonly curses: ReadonlySet<string>;
  readonly loadout: Loadout;
  /** ท่าไม้ตายและการพุ่งหลบที่เลือกในชุดเตรียม */
  readonly ability: AbilityDef;
  readonly dashDef: DashDef;
  /** ความสามารถติดตัวที่เลือก (แบบแรกหรือแบบที่สอง) */
  readonly passive: PassiveDef;
  readonly charm: CharmDef;
  stats: Stats = { ...BASE_STATS };
  /** ผลพิเศษรวมจากไอเทม เครื่องราง และพันธสัญญา */
  fx: ItemFx = { ...NO_FX };
  world: WorldMods = { spawn: 1, enemySpeed: 1, enemyHp: 1, taken: 1, elite: 1, dark: 0 };
  /** ธาตุที่สั่นพ้องอยู่ (มีแหล่งธาตุเดียวกัน 2 อย่างขึ้นไป) */
  reso: Record<Element, boolean> = { fire: false, frost: false, shock: false, poison: false };
  hp = 0;
  /** โล่เลือด (ขวดพกพา): รับดาเมจแทน HP */
  guard = 0;
  private drain = 0;
  /** จังหวะของไอเทมที่ขึ้นกับการเล่น (วินาที): ไม่เสีย HP มานาน / ยืนนิ่งมานาน / รากไม้และคมแรกที่เหลือ / คมแรกพร้อมอีกครั้ง */
  readonly tempo = { calm: 0, still: 0, root: 0, edge: 0, edgeCd: 0 };
  level = 1;
  xp = 0;
  xpNext = RunState.xpFor(1);
  time = 0;
  kills = 0;
  readonly skills: OwnedSkill[] = [];
  /** ช่องสกิลที่เปิดอยู่ — เพิ่มด้วยภาชนะวิญญาณจากบอสปิดด่าน */
  skillSlots = START_SKILL_SLOTS;
  readonly items: string[] = [];
  /** ไอเทมพื้นฐานที่เคยได้ในรอบนี้ (รวมที่ถูกผสมไปแล้ว) — จะไม่สุ่มซ้ำ */
  private readonly itemHistory = new Set<string>();
  cores = 0;
  /** ตราประทับที่ถืออยู่แต่ยังไม่ได้ติดสกิล */
  readonly stampBag: StampId[] = [];
  coins = 0;
  rerolls = REROLLS_PER_RUN;
  banishes = BANISHES_PER_RUN;
  readonly banned = new Set<string>();
  might = 0;
  /** จำนวนการ์ดกายศิลาที่เลือก */
  vigor = 0;
  // ── ด่าน / พันธสัญญา / พรชั่วคราว
  /** ด่านปัจจุบัน (0–2) */
  stage = 0;
  twist: TwistId = 'calm';
  readonly pacts: PactDef[] = [];
  /** พรจากศาลเจ้า (หมดเวลาแล้ว GameScene ล้างออก) */
  buff: { id: string; mods: Partial<Stats>; t: number } | null = null;
  /** คำสาปชั่วคราวจากโลงต้องสาป */
  omen: { def: OmenDef; t: number } | null = null;
  // ── ร้านพ่อค้า
  shop: ShopEntry[] = [];
  shopRerolls = 0;
  // ── ตัวนับของรอบ (ใช้กับภารกิจ ค่าหัว และสรุปผล)
  readonly killsBy: Record<string, number> = {};
  dashes = 0;
  /** หลบเฉียดสำเร็จกี่ครั้ง */
  perfects = 0;
  ults = 0;
  reactions = 0;
  altars = 0;
  mimics = 0;
  evos = 0;
  buys = 0;
  bounties = 0;
  mutations = 0;
  graves = 0;
  eliteKills = 0;
  hitsTaken = 0;
  /** ขัดจังหวะด้วยการกดเอง / ทำให้บอสเสียหลัก กี่ครั้ง */
  interrupts = 0;
  breaks = 0;
  /** ผลงานของบอสที่ล้มแล้ว ตามลำดับ */
  readonly bossLog: BossReport[] = [];
  /** ท่าผสมพุ่ง + ท่าไม้ตาย กี่ครั้ง */
  combos = 0;
  /** สายฝีมือ: แต้มของสายนี้ เวลาที่เหลือ ท่าล่าสุด ขั้นที่ได้แล้ว (0 = ยังไม่ถึง C) และขั้นสูงสุดของรอบ */
  readonly flair = { points: 0, t: 0, recent: [] as FlairId[], rank: 0, best: 0 };
  /** ความแค้น (บรัม): ดาเมจที่สะสมไว้ */
  grudge = 0;
  /** กำจัดติดต่อกันโดยไม่โดนตี (ผ้าคลุมทอง) */
  streak = 0;
  /** โซ่สกิลที่เลือกไว้ */
  readonly chains: Chain[] = [];
  // ── สรุปผลรอบ
  /** ดาเมจที่ทำได้ แยกตามแหล่ง: id สกิล / 'ult' / 'dash' / 'corpse' (ดาเมจต่อเนื่องและปฏิกิริยานับให้สกิลที่ก่อ) */
  readonly dealt: Record<string, number> = {};
  /** สิ่งที่ทำให้ล้ม */
  killer: L | null = null;

  private readonly rng: Rng;
  private readonly itemOk: (it: ItemDef) => boolean;

  constructor(hero: HeroDef, tier: TierDef, opts: RunOptions = {}) {
    this.hero = hero;
    this.tier = tier;
    this.curses = new Set(opts.curses ?? []);
    this.rng = opts.rng ?? Math.random;
    this.itemOk = opts.itemOk ?? (() => true);
    this.loadout = opts.loadout ?? DEFAULT_LOADOUT;
    this.ability = this.loadout.ult === 1 ? hero.ability2 : hero.ability;
    this.passive = this.loadout.passive === 1 ? hero.passive2 : { id: hero.passive, name: hero.passiveName, desc: hero.passiveDesc };
    this.dashDef = DASH_MAP[this.loadout.dash];
    this.charm = CHARM_MAP[this.loadout.charm] ?? CHARM_MAP.none;
    this.rerolls = Math.max(0, this.rerolls + (this.charm.rerolls ?? 0));
    this.banishes = Math.max(0, this.banishes + (this.charm.banishes ?? 0));
    this.skillSlots += this.charm.slots?.skill ?? 0;
    if (this.cursed('blind')) this.rerolls = this.banishes = 0;
    const first = this.addSkill(hero.startSkill);
    if (this.loadout.hand) {
      first.stamps.push(STAMP_MAP.hand);
      this.refresh(first);
    }
    this.hp = this.stats.maxHp;
  }

  cursed(id: CurseId): boolean {
    return this.curses.has(id);
  }

  /** ช่องไอเทม และช่องสกิลสูงสุด (เครื่องรางเปลี่ยนได้) */
  get itemSlots(): number {
    return this.charm.slots?.items ?? MAX_ITEM_SLOTS;
  }

  get maxSkillSlots(): number {
    return MAX_SKILL_SLOTS + (this.charm.slots?.skill ?? 0);
  }

  /** ผ้าคลุมทอง: ดาเมจที่เพิ่มอยู่ตอนนี้ (0.3 = +30%) */
  get cloakBonus(): number {
    const c = this.charm.cloak;
    return c ? Math.min(c.cap, this.streak * c.perKill) : 0;
  }

  /** สกิลคู่ที่ทำงานอยู่: ปลุกพลังครบทั้งสองสกิล */
  hasPair(id: PairId): boolean {
    const p = PAIRS.find((x) => x.id === id)!;
    return !!this.getSkill(p.a)?.evolved && !!this.getSkill(p.b)?.evolved;
  }

  get pairs(): PairDef[] {
    return PAIRS.filter((p) => this.hasPair(p.id));
  }

  /** โซ่ n เส้นให้เลือก: เงื่อนไขที่ยังไม่มี × สกิลที่ออกตามคูลดาวน์ (กระจายสกิลไม่ให้ซ้ำเท่าที่ทำได้) */
  rollChains(n: number, rng: Rng = this.rng): Chain[] {
    if (this.chains.length >= CHAIN_MAX) return [];
    const pick = <T>(list: T[]): T => list.splice(Math.floor(rng() * list.length), 1)[0];
    const on = CHAIN_IDS.filter((x) => !this.chains.some((c) => c.on === x));
    const timed = this.skills.filter((s) => isTimed(s.def)).map((s) => s.def.id);
    const out: Chain[] = [];
    let left: string[] = [];
    while (out.length < n && on.length && timed.length) {
      if (!left.length) left = [...timed];
      out.push({ on: pick(on), skill: pick(left) });
    }
    return out;
  }

  static xpFor(level: number): number {
    const k = level - 1;
    return Math.round(5 + k * 6 + Math.pow(k, 1.6));
  }

  /** เพิ่ม EXP แล้วคืนจำนวนเลเวลที่ขึ้น */
  addXp(v: number): number {
    this.xp += v * this.stats.xpGain;
    let ups = 0;
    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext;
      this.level++;
      this.xpNext = RunState.xpFor(this.level);
      ups++;
    }
    return ups;
  }

  /** ทำท่าฝีมือสำเร็จ — คืนขั้นที่เพิ่งขึ้นถึง (0 = ยังไม่ขึ้นขั้น) */
  addFlair(id: FlairId): number {
    const f = this.flair;
    const seen = f.recent.filter((x) => x === id).length;
    f.points += FLAIR.points[id] * (FLAIR.repeat[seen] ?? 0);
    f.t = FLAIR.hold;
    f.recent.push(id);
    if (f.recent.length > FLAIR.recall) f.recent.shift();
    const rank = FLAIR.ranks.filter((r) => f.points >= r.at).length;
    if (rank <= f.rank) return 0;
    f.rank = rank;
    f.best = Math.max(f.best, rank);
    return rank;
  }

  /** สายขาด (โดนตี หรือปล่อยเวลาหมด) */
  endFlair(): void {
    const f = this.flair;
    f.points = f.t = f.rank = 0;
    f.recent.length = 0;
  }

  /** ให้เลเวลตรง ๆ โดยไม่ต้องเก็บ EXP (โหมดล่าบอส) — การ์ดเลเวลอัปผู้เรียกเปิดเอง */
  grantLevels(n: number): void {
    this.level += n;
    this.xpNext = RunState.xpFor(this.level);
  }

  /** เก็บเหรียญ (คูณโบนัสเหรียญ) — คืนจำนวนที่ได้จริง */
  addCoins(v: number): number {
    const n = Math.max(1, Math.round(v * (1 + this.fx.coinGain)));
    this.coins += n;
    return n;
  }

  /** นับดาเมจเข้าสรุปผล — ท่าไม้ตายทุกแบบรวมเป็นแหล่งเดียว */
  addDealt(src: string, v: number): void {
    const key = src.startsWith('ult_') ? 'ult' : src === 'scorch' ? 'holy_smite' : src;
    this.dealt[key] = (this.dealt[key] ?? 0) + v;
  }

  /** ระฆังคนเรือ: ตัวคูณดาเมจจากเหรียญที่ถืออยู่ */
  get hoardMul(): number {
    return this.fx.hoard > 0 ? 1 + Math.min(this.fx.hoard, this.coins / HOARD_PER / 100) : 1;
  }

  /** ไอเทมที่ขึ้นกับการเล่น: เดินเวลาทุกเฟรม (still = ไม่ได้เดินและไม่ได้พุ่ง) */
  tickTempo(dt: number, still: boolean): void {
    const m = this.tempo;
    m.calm = this.fx.flow > 0 ? m.calm + dt : 0;
    m.edge = Math.max(0, m.edge - dt);
    m.edgeCd = Math.max(0, m.edgeCd - dt);
    m.still = still ? m.still + dt : 0;
    m.root = m.still >= TEMPO.rootAfter ? TEMPO.rootLinger : Math.max(0, m.root - dt);
  }

  /** พุ่งหลบ: เปิดช่วงคมแรก */
  startEdge(): void {
    const m = this.tempo;
    if (this.fx.edge <= 0 || m.edgeCd > 0) return;
    m.edge = TEMPO.edgeTime;
    m.edgeCd = TEMPO.edgeEvery;
  }

  /** ชั้นของลมหายใจนิ่งที่สะสมได้ตอนนี้ และจำนวนชั้นสูงสุด */
  get flowSteps(): number {
    return Math.min(this.flowMax, Math.floor(this.tempo.calm / TEMPO.flowEvery));
  }

  get flowMax(): number {
    return Math.round(this.fx.flow / TEMPO.flowStep);
  }

  /** ดาเมจที่เพิ่มอยู่ตอนนี้จากไอเทมที่ขึ้นกับการเล่น (0.4 = +40%) */
  get tempoBonus(): number {
    const { fx, tempo: m } = this;
    return Math.min(TEMPO.cap, this.flowSteps * TEMPO.flowStep + (m.edge > 0 ? fx.edge : 0) + (m.root > 0 ? fx.root : 0));
  }

  /** โบนัสสูงสุดที่ไอเทมที่ถืออยู่ทำได้ (0 = ไม่มีไอเทมแบบนี้) */
  get tempoMax(): number {
    return Math.min(TEMPO.cap, this.fx.flow + this.fx.edge + this.fx.root);
  }

  /** ฟื้น HP (คำสาป "แผ่นดินแล้ง" = ฟื้นไม่ได้) — คืนค่าที่ฟื้นได้จริง */
  heal(amount: number): number {
    if (this.cursed('famine') || this.hp <= 0) return 0;
    const before = this.hp;
    this.hp = Math.min(this.stats.maxHp, this.hp + amount);
    return this.hp - before;
  }

  /** ขวดหรือยาที่ระบุว่าฟื้น part ของ HP สูงสุด ฟื้นได้จริงเท่าไร (สัดส่วน) */
  potion(part: number): number {
    return part * (1 + this.fx.potion);
  }

  private get guardMax(): number {
    return this.stats.maxHp * this.fx.overheal;
  }

  /** ดื่มขวดเลือดหรือยา: ฟื้น HP แล้วส่วนที่เกินเข้าโล่เลือด (ถ้ามีขวดพกพา) */
  drink(part: number): void {
    if (this.cursed('famine') || this.hp <= 0) return;
    const amount = this.stats.maxHp * this.potion(part);
    this.guard = Math.max(this.guard, Math.min(this.guardMax, this.guard + amount - this.heal(amount)));
  }

  /** ดื่มแล้วได้อะไรบ้างหรือไม่ (ร้านไม่ขายยาให้คนที่เต็มอยู่แล้ว) */
  get canDrink(): boolean {
    return !this.cursed('famine') && (this.hp < this.stats.maxHp || this.guard < this.guardMax);
  }

  /** คุ้มที่จะเก็บขวดบนพื้นตอนนี้: HP พร่อง หรือโล่เลือดเหลือไม่ถึงครึ่ง */
  get thirsty(): boolean {
    return !this.cursed('famine') && (this.hp <= this.stats.maxHp * VIAL.full || this.guard < this.guardMax / 2);
  }

  /** โล่เลือดรับดาเมจก่อน — คืนดาเมจที่เหลือไปเข้า HP */
  soak(dmg: number): number {
    const a = Math.min(this.guard, dmg);
    this.guard -= a;
    return dmg - a;
  }

  /** ฟื้น HP จากการกำจัดศัตรู: มีเพดานต่อวินาที (ฝูงใหญ่ไม่ทำให้เป็นอมตะ) */
  healOnKill(amount: number): void {
    const a = Math.min(amount, this.drain);
    if (a > 0) this.drain -= this.heal(a);
  }

  /** เติมโควตาการฟื้นจากการกำจัด (เรียกทุกเฟรม) */
  refillDrain(dt: number): void {
    const { maxHp } = this.stats;
    this.drain = Math.min(maxHp * DRAIN.bank, this.drain + maxHp * DRAIN.rate * dt);
  }

  recompute(): void {
    const prevMax = this.stats.maxHp;
    const s: Stats = { ...BASE_STATS, ...this.hero.stats };
    const fx: ItemFx = { ...NO_FX };
    let hpMul = 1;
    const addMods = (mods?: Partial<Stats>) => {
      for (const k of Object.keys(mods ?? {}) as (keyof Stats)[]) s[k] += mods![k] ?? 0;
    };
    const addFx = (f?: Partial<ItemFx>) => {
      for (const k of Object.keys(f ?? {}) as (keyof ItemFx)[]) {
        // โล่: ใช้ตัวที่ชาร์จเร็วที่สุด, อย่างอื่นบวกรวม
        if (k === 'ward') fx.ward = fx.ward > 0 ? Math.min(fx.ward, f!.ward ?? 0) : (f!.ward ?? 0);
        else fx[k] += f![k] ?? 0;
      }
    };
    for (const id of this.items) {
      addMods(ITEM_MAP[id].mods);
      addFx(ITEM_MAP[id].fx);
    }
    for (const src of [this.charm, ...this.pacts]) {
      addMods(src.mods);
      addFx(src.fx);
      hpMul *= src.hpMul ?? 1;
    }
    addMods(this.buff?.mods);
    addMods(this.omen?.def.mods);
    addMods(this.passive.mods);
    if (this.passive.id === 'legion') {
      fx.minions += LEGION_MINIONS;
      fx.minionDmg += LEGION_DMG;
    }
    s.maxHp += VIGOR_HP * this.vigor;
    s.physDmg += this.might;
    s.magicDmg += this.might;
    s.cooldown = Math.max(0.35, s.cooldown);
    s.critChance = Math.min(1, s.critChance);
    s.armor = Math.max(0, s.armor);
    s.speed = Math.max(0.5, s.speed);
    if (this.cursed('frail')) hpMul *= 0.7;
    s.maxHp = Math.max(10, Math.round(s.maxHp * hpMul));
    if (this.cursed('famine')) s.regen = 0;
    fx.discount = Math.min(0.6, fx.discount);
    this.stats = s;
    this.fx = fx;
    if (this.hp > 0 && s.maxHp > prevMax) this.hp += s.maxHp - prevMax;
    this.hp = Math.min(this.hp, s.maxHp);
    this.guard = Math.min(this.guard, this.guardMax);

    const tw = TWISTS[this.twist];
    const w: WorldMods = { spawn: tw.spawn ?? 1, enemySpeed: tw.speed ?? 1, enemyHp: tw.hp ?? 1, taken: this.omen?.def.taken ?? 1, elite: tw.elite ?? 1, dark: tw.dark ?? 0 };
    w.taken *= this.charm.cloak?.taken ?? 1;
    for (const p of this.pacts) {
      w.spawn *= p.spawn ?? 1;
      w.enemySpeed *= p.enemySpeed ?? 1;
      w.taken *= p.taken ?? 1;
      w.elite *= p.elite ?? 1;
    }
    this.world = w;

    const src = this.elementSources();
    for (const el of ELEMENT_IDS) this.reso[el] = src[el] >= RESO_NEED;
  }

  /** ธาตุของสกิล (การกลายพันธุ์เปลี่ยน/เพิ่มธาตุได้) */
  elementOf(s: OwnedSkill): Element | undefined {
    return s.flags.element ?? s.def.element;
  }

  /** ธาตุที่ใช้ตอนทำดาเมจจริง: รวมธาตุชั่วคราวของสกิลที่สุ่มธาตุ */
  hitElementOf(s: OwnedSkill): Element | undefined {
    return s.flags.element ?? s.el ?? s.def.element;
  }

  /** จำนวนแหล่งธาตุแต่ละชนิด: สกิลที่มีธาตุ + ไอเทมที่ทำให้ติดพิษ */
  elementSources(): Record<Element, number> {
    const n: Record<Element, number> = { fire: 0, frost: 0, shock: 0, poison: 0 };
    for (const s of this.skills) {
      const el = this.elementOf(s);
      if (el) n[el]++;
    }
    if (this.fx.venom > 0) n.poison++;
    return n;
  }

  // ═══════════════════════════ สกิล ═══════════════════════════
  /** คำนวณค่าสกิลใหม่หลังเลเวล/ร่าง/การกลายพันธุ์เปลี่ยน */
  private refresh(o: OwnedSkill): void {
    o.st = this.statsWith(o, o.muts);
    o.flags = mergeFlags([...o.muts, ...o.stamps]);
  }

  /** ค่าสกิลถ้ามีการกลายพันธุ์ชุดนี้ (รวมเลเวล ร่างปลุกพลัง ตราประทับ และขั้นลับคม) */
  statsWith(o: OwnedSkill, muts: readonly MutationDef[]): SkillStats {
    const st = applyMutations(o.evolved ? o.def.evolved : o.def.levels[o.level - 1], [...muts, ...o.stamps]);
    // หนังพิษ (บรัม): สกิลที่ไม่ใช่สายยิง/อัญเชิญแรงขึ้น — รวมไว้ที่นี่ ตัวเลขบนการ์ดจึงตรงกับในสนาม
    const k = (1 + HONE_STEP * o.hone) * (this.passive.id === 'hide' && o.def.kind === 'other' ? 1 + HIDE_DMG : 1);
    if (k !== 1) st.damage = Math.round(st.damage * k * 10) / 10;
    return st;
  }

  /** ค่าที่ใช้จริงในสนาม: รวมจำนวนที่ได้เพิ่ม ขนาดของผู้เล่น และกิ่งยิงซ้ำ แล้วชนเพดานใน data/limits.ts */
  cast(o: OwnedSkill): Cast {
    const k = o.def.kind;
    const bonus = k === 'projectile' ? this.stats.projectiles : k === 'summon' ? this.fx.minions : 0;
    return limitCast(o.def.behaviour, o.st, bonus, this.stats.area, o.flags.volley);
  }

  /** ตัวเลขที่แสดงบนการ์ด = ค่าที่ใช้จริง (change = ถ้าเปลี่ยนกิ่ง / ลับคม / ปลุกพลัง / ย้ายตรา) */
  shown(o: OwnedSkill, change: Partial<Pick<OwnedSkill, 'muts' | 'hone' | 'evolved' | 'stamps'>> = {}): SkillStats {
    const next = { ...o, ...change };
    next.st = this.statsWith(next, next.muts);
    next.flags = mergeFlags([...next.muts, ...next.stamps]);
    const c = this.cast(next);
    return { ...c.st, area: c.area };
  }

  /** สกิลนี้ถ้าติดตราชุดนี้ (ใช้เทียบตัวเลขก่อนย้ายเท่านั้น) */
  withStamps(o: OwnedSkill, stamps: StampDef[]): OwnedSkill {
    const next = { ...o, stamps };
    this.refresh(next);
    return next;
  }

  getSkill(id: string): OwnedSkill | undefined {
    return this.skills.find((s) => s.def.id === id);
  }

  addSkill(id: string): OwnedSkill {
    const def = SKILL_MAP[id];
    const o: OwnedSkill = { def, level: 1, evolved: false, timer: 0.3, muts: [], flags: {}, stamps: [], hone: 0, st: def.levels[0] };
    this.refresh(o);
    this.skills.push(o);
    this.recompute();
    return o;
  }

  /** กิ่งกลายพันธุ์ที่รอให้เลือก: สกิลถึงเลเวลของกิ่งแล้วแต่ยังไม่ได้เลือก */
  pendingMutation(): { skill: OwnedSkill; tier: MutTier; options: MutationDef[] } | null {
    for (const s of this.skills) {
      for (const tier of MUT_TIERS) {
        if (!mutationReady(tier, s.level, s.evolved) || s.muts.some((x) => x.tier === tier)) continue;
        const options = mutationsFor(s.def.id, tier);
        if (options.length) return { skill: s, tier, options };
      }
    }
    return null;
  }

  addMutation(skillId: string, mutId: string): boolean {
    const s = this.getSkill(skillId);
    const x = MUT_MAP[mutId];
    if (!s || !x || x.skill !== skillId || s.muts.some((y) => y.tier === x.tier)) return false;
    s.muts.push(x);
    this.mutations++;
    this.refresh(s);
    this.recompute();
    return true;
  }

  /** สกิลที่ลับคมได้: ปลุกพลังแล้วเท่านั้น */
  honable(): OwnedSkill[] {
    return this.skills.filter((s) => s.evolved);
  }

  hone(skillId: string, steps = 1): boolean {
    const s = this.getSkill(skillId);
    if (!s?.evolved) return false;
    s.hone += steps;
    this.refresh(s);
    return true;
  }

  /** ตัวเลือกอื่นของกิ่งที่เลือกไปแล้ว (หลอมแก่นวิญญาณเพื่อเปลี่ยนกิ่ง) */
  swapOptions(skillId: string, tier: MutTier): MutationDef[] {
    const cur = this.getSkill(skillId)?.muts.find((x) => x.tier === tier);
    return cur ? mutationsFor(skillId, tier).filter((x) => x !== cur) : [];
  }

  /** เปลี่ยนกิ่งกลายพันธุ์ที่เลือกไปแล้ว เป็นแบบอื่นของกิ่งเดียวกัน */
  swapMutation(skillId: string, mutId: string): boolean {
    const s = this.getSkill(skillId);
    const x = MUT_MAP[mutId];
    if (!s || !x || x.skill !== skillId) return false;
    const i = s.muts.findIndex((y) => y.tier === x.tier);
    if (i < 0 || s.muts[i] === x) return false;
    s.muts[i] = x;
    this.refresh(s);
    this.recompute();
    return true;
  }

  // ── ตราประทับ
  /** มีตราอย่างน้อยหนึ่งดวง (ในถุงหรือบนสกิล) */
  get hasStamps(): boolean {
    return this.stampBag.length > 0 || this.skills.some((s) => s.stamps.length > 0);
  }

  /** สกิลที่ผู้เล่นต้องกดร่ายเอง (มีได้สกิลเดียว) */
  get handSkill(): OwnedSkill | undefined {
    return this.skills.find((s) => s.flags.hand);
  }

  /** ตราดวงนี้ติดสกิลนี้ได้ไหม */
  stampBar(id: string, s: OwnedSkill): StampBar {
    const d = STAMP_MAP[id];
    if (s.stamps.includes(d)) return 'dup';
    if (d.timed && !(id === 'hand' ? canHand(s.def) : isTimed(s.def))) return 'timed';
    if (id === 'near' && (s.def.behaviour === 'orbit' || s.def.behaviour === 'aura')) return 'near';
    // กิ่งที่เลือกไว้ทำให้พุ่งแล้วร่ายทันทีอยู่แล้ว: ตราพุ่งมีแต่ข้อเสีย, ตราลงมือทำให้กิ่งนั้นหมดความหมาย
    if ((id === 'dash' || id === 'hand') && s.muts.some((m) => m.flags?.dashCast)) return 'dash';
    return '';
  }

  /** ตราบนสกิลนี้หลังติดดวงใหม่ และดวงที่ถูกดันออก (ดวงที่อยู่ด้วยกันไม่ได้ หรือดวงเก่าสุดเมื่อช่องเต็ม) */
  stampsAfter(id: string, s: OwnedSkill): { next: StampDef[]; out: StampDef[] } {
    const d = STAMP_MAP[id];
    const out = s.stamps.filter((x) => x.id === d.clash);
    const keep = s.stamps.filter((x) => !out.includes(x));
    while (keep.length >= STAMP_SLOTS) out.push(keep.shift()!);
    return { next: [...keep, d], out };
  }

  /** ย้ายตราจากถุง (from = '') หรือจากสกิล ไปติดสกิล to (to = '' คือถอดเก็บเข้าถุง) */
  moveStamp(id: string, from: string, to: string): boolean {
    const d = STAMP_MAP[id];
    const src = this.getSkill(from);
    const dst = this.getSkill(to);
    if (!d || from === to || (to && (!dst || this.stampBar(id, dst)))) return false;
    if (from ? !src?.stamps.includes(d) : !this.stampBag.includes(d.id)) return false;
    if (src) src.stamps.splice(src.stamps.indexOf(d), 1);
    else this.stampBag.splice(this.stampBag.indexOf(d.id), 1);
    if (dst) {
      const { next, out } = this.stampsAfter(id, dst);
      dst.stamps = next;
      this.stampBag.push(...out.map((x) => x.id));
      this.refresh(dst);
    } else this.stampBag.push(d.id);
    if (src) this.refresh(src);
    this.recompute(); // ตราเพลิง/เหมันต์เปลี่ยนจำนวนแหล่งธาตุ
    return true;
  }

  /** สุ่มตรา n ดวงไม่ซ้ำกัน เฉพาะดวงที่มีสกิลให้ติดได้ (ตราลงมือมีได้ดวงเดียวต่อรอบ) */
  rollStamps(n: number, rng: Rng = this.rng): StampId[] {
    const owned = [...this.stampBag, ...this.skills.flatMap((s) => s.stamps.map((x) => x.id))];
    const pool = STAMPS.filter((d) => !(d.id === 'hand' && owned.includes('hand')) && this.skills.some((s) => !this.stampBar(d.id, s))).map((d) => d.id);
    const out: StampId[] = [];
    while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
    return out;
  }

  /** แก่นวิญญาณที่ถืออยู่ใช้หลอมได้ (มีกิ่งให้เปลี่ยน หรือมีสกิลให้ลับคม) */
  get canForge(): boolean {
    return this.cores > 0 && this.skills.some((s) => s.evolved || s.muts.length > 0);
  }

  /** ไม่มีสกิลไหนรอแก่นวิญญาณอีกแล้ว: ช่องเต็มและปลุกพลังครบ */
  get allAwake(): boolean {
    return this.skills.length >= this.skillSlots && this.skills.every((s) => s.evolved);
  }

  /** ถือไอเทมคู่ปลุกพลังของสกิลนี้อยู่หรือไม่ */
  hasCatalyst(d: SkillDef): boolean {
    return holdsItem(this.items, d.catalyst);
  }

  /** สกิลที่เลเวลเต็มแล้วแต่ยังไม่ปลุกพลัง */
  evolvable(): OwnedSkill[] {
    return this.skills.filter((s) => s.level >= SKILL_MAX_LEVEL && !s.evolved);
  }

  /** ปลุกพลังสกิลที่เลเวลเต็มและมีไอเทมคู่ (ไม่ใช้แก่นวิญญาณ) — คืนสกิลที่เพิ่งปลุก */
  resonate(): OwnedSkill[] {
    const out = this.evolvable().filter((s) => this.hasCatalyst(s.def));
    for (const s of out) this.evolve(s);
    return out;
  }

  evolve(s: OwnedSkill): void {
    if (s.evolved) return;
    s.evolved = true;
    this.evos++;
    this.refresh(s);
  }

  /** เปิดช่องสกิลเพิ่ม 1 ช่อง — คืน false ถ้าเต็มแล้ว */
  addSlot(): boolean {
    if (this.skillSlots >= this.maxSkillSlots) return false;
    this.skillSlots++;
    return true;
  }

  // ═══════════════════════════ ไอเทม ═══════════════════════════
  /** ใส่ไอเทม แล้วผสมอัตโนมัติจนสุดสาย — คืนไอเทมขั้นสูงสุดที่ผสมได้ (ถ้ามี) */
  addItem(id: string): ItemDef | undefined {
    this.items.push(id);
    for (const part of baseParts(id)) this.itemHistory.add(part);
    let combined: ItemDef | undefined;
    for (let again = true; again; ) {
      again = false;
      for (const r of RECIPES) {
        if (!this.items.includes(r.a) || !this.items.includes(r.b)) continue;
        this.items.splice(this.items.indexOf(r.a), 1);
        this.items.splice(this.items.indexOf(r.b), 1);
        this.items.push(r.result);
        combined = ITEM_MAP[r.result];
        again = true;
      }
    }
    this.recompute();
    return combined;
  }

  /** ไอเทมที่ถืออยู่ซึ่งผสมกับไอเทมนี้ได้ทันที (ถ้ามี) */
  partnerHeld(itemId: string): string | undefined {
    const r = recipeFor(itemId);
    if (!r) return undefined;
    const other = r.a === itemId ? r.b : r.a;
    return this.items.includes(other) ? other : undefined;
  }

  private eligibleItems(): ItemDef[] {
    const full = this.items.length >= this.itemSlots;
    // ช่องเต็ม: ยังรับชิ้นที่ผสมกับของที่ถืออยู่ได้ทันที (ผสมแล้วจำนวนช่องเท่าเดิม)
    return BASE_ITEMS.filter((i) => !this.itemHistory.has(i.id) && !this.banned.has(i.id) && this.itemOk(i) && !(i.fx?.potion && this.cursed('famine')) && (!full || !!this.partnerHeld(i.id)));
  }

  /** ไอเทมนี้เข้าคู่กับของที่มี: ผสมได้ หรือเป็นไอเทมคู่ปลุกพลังของสกิลที่ถืออยู่ */
  wanted(i: ItemDef): boolean {
    if (this.partnerHeld(i.id)) return true;
    return this.skills.some((s) => !s.evolved && s.def.catalyst === i.id);
  }

  /** ไอเทมจากหีบ: เอียงไปทางชิ้นที่เข้าคู่กับของที่มี */
  rollChestItem(rng: Rng = this.rng): string | null {
    const pool = this.eligibleItems();
    if (!pool.length) return null;
    const partners = pool.filter((i) => this.wanted(i));
    const from = partners.length && rng() < 0.5 ? partners : pool;
    return from[Math.floor(rng() * from.length)].id;
  }

  // ═══════════════════════════ ร้านพ่อค้า ═══════════════════════════
  private price(base: number): number {
    return Math.max(5, Math.round((base * (1 + 0.2 * this.stage) * (1 - this.fx.discount)) / 5) * 5);
  }

  private priceOf(kind: ShopKind): number {
    return this.price(SHOP_BASE[kind]);
  }

  /** ค่าเลือกพรที่ศาลเจ้าเอง (จ่ายไม่ไหว = ได้แบบสุ่มฟรีเหมือนเดิม) */
  get shrineCost(): number {
    return this.price(SHRINE_PRICE);
  }

  get shopRerollCost(): number {
    return 15 + this.shopRerolls * 10;
  }

  /** จัดของขึ้นร้าน: ไอเทม 3 ชิ้น (เอียงไปทางชิ้นที่เข้าคู่) + บริการ — ไอเทมไม่พอ 3 ชิ้น ช่องที่ว่างเป็นการลับคมสกิลที่ปลุกพลังแล้ว */
  rollShop(rng: Rng = this.rng): void {
    const pool = this.eligibleItems();
    const entry = (kind: ShopKind, id: string): ShopEntry => ({ kind, id, price: this.priceOf(kind), sold: false });
    const out: ShopEntry[] = [];
    for (let n = 0; n < 3 && pool.length; n++) {
      const partners = pool.filter((i) => this.wanted(i));
      const from = partners.length && rng() < 0.6 ? partners : pool;
      const it = from[Math.floor(rng() * from.length)];
      pool.splice(pool.indexOf(it), 1);
      out.push(entry('item', it.id));
    }
    const sharp = this.honable();
    while (out.length < 3 && sharp.length) out.push(entry('hone', sharp.splice(Math.floor(rng() * sharp.length), 1)[0].def.id));
    if (!this.cursed('famine')) out.push(entry('heal', 'heal'), entry('elixir', 'elixir'));
    if (!this.cursed('blind')) out.push(entry('reroll', 'reroll'), entry('banish', 'banish'));
    out.push(entry('core', 'core'));
    this.shop = out;
  }

  /** ซื้อของชิ้นที่ i — คืน { ok, combined } */
  buy(i: number): { ok: boolean; combined?: ItemDef } {
    const e = this.shop[i];
    if (!e || e.sold || this.coins < e.price) return { ok: false };
    if (e.kind === 'item' && this.items.length >= this.itemSlots && !this.partnerHeld(e.id)) return { ok: false };
    if ((e.kind === 'heal' || e.kind === 'elixir') && !this.canDrink) return { ok: false };
    this.coins -= e.price;
    e.sold = true;
    this.buys++;
    let combined: ItemDef | undefined;
    switch (e.kind) {
      case 'item':
        combined = this.addItem(e.id);
        break;
      case 'hone':
        this.hone(e.id);
        break;
      case 'heal':
        this.drink(DRAUGHT.heal);
        break;
      case 'elixir':
        this.drink(DRAUGHT.elixir);
        break;
      case 'reroll':
        this.rerolls++;
        break;
      case 'banish':
        this.banishes++;
        break;
      case 'core':
        this.cores++;
        break;
    }
    return { ok: true, combined };
  }

  /** ขายไอเทมคืน: ได้เหรียญ และชิ้นส่วนของมันกลับเข้ากองสุ่ม */
  sell(itemId: string): number {
    const i = this.items.indexOf(itemId);
    if (i < 0) return 0;
    this.items.splice(i, 1);
    for (const part of baseParts(itemId)) this.itemHistory.delete(part);
    const price = SELL_PRICE[ITEM_MAP[itemId].tier];
    this.coins += price;
    this.recompute();
    return price;
  }

  rerollShop(): boolean {
    if (this.coins < this.shopRerollCost) return false;
    this.coins -= this.shopRerollCost;
    this.shopRerolls++;
    this.rollShop();
    return true;
  }

  // ═══════════════════════════ พันธสัญญา / ด่าน ═══════════════════════════
  /** พันธสัญญา 3 ข้อที่ยังไม่ได้รับ */
  rollPacts(rng: Rng = this.rng): PactDef[] {
    const pool = PACTS.filter((p) => !this.pacts.includes(p));
    const out: PactDef[] = [];
    while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
    return out;
  }

  addPact(id: string): boolean {
    const p = PACT_MAP[id];
    if (!p || this.pacts.includes(p)) return false;
    this.pacts.push(p);
    this.recompute();
    return true;
  }

  setStage(stage: number, twist: TwistId): void {
    this.stage = stage;
    this.twist = twist;
    this.recompute();
  }

  setOmen(omen: RunState['omen']): void {
    this.omen = omen;
    this.recompute();
  }

  setBuff(buff: RunState['buff']): void {
    this.buff = buff;
    this.recompute();
  }

  // ═══════════════════════════ การ์ดเลเวลอัป ═══════════════════════════
  generateOffer(n = OFFER_COUNT, rng: Rng = this.rng): Offer[] {
    const pool: { o: Offer; w: number }[] = [];
    for (const s of this.skills) {
      if (!s.evolved && s.level < SKILL_MAX_LEVEL) pool.push({ o: { kind: 'skill_up', id: s.def.id }, w: 3 });
    }
    if (this.skills.length < this.skillSlots) {
      for (const d of SKILLS) {
        if (!this.getSkill(d.id) && !this.banned.has(d.id)) pool.push({ o: { kind: 'skill_new', id: d.id }, w: 1 });
      }
    }
    for (const i of this.eligibleItems()) pool.push({ o: { kind: 'item', id: i.id }, w: this.wanted(i) ? 1.6 : 0.7 });

    const out: Offer[] = [];
    while (out.length < n && pool.length) {
      const total = pool.reduce((a, p) => a + p.w, 0);
      let r = rng() * total;
      let idx = 0;
      for (; idx < pool.length - 1; idx++) {
        r -= pool[idx].w;
        if (r <= 0) break;
      }
      out.push(pool[idx].o);
      pool.splice(idx, 1);
    }
    if (out.length < n) out.push(...this.lateCards(n - out.length, rng));
    return out;
  }

  /** การ์ดหลังบิลด์เต็ม (ของปกติเหลือไม่พอเติมใบ): ลับคมสกิลที่ปลุกแล้ว / พรแห่งความมืด / กายศิลา / ยาฟื้น — เลือกซ้ำได้ไม่จำกัด */
  private lateCards(n: number, rng: Rng): Offer[] {
    const sharp = this.honable().map((s) => s.def.id);
    const hone = (): Offer[] => (sharp.length ? [{ kind: 'hone', id: sharp.splice(Math.floor(rng() * sharp.length), 1)[0] }] : []);
    const heal: Offer[] = this.cursed('famine') ? [] : [{ kind: 'heal', id: 'heal' }];
    const hurt = this.hp < this.stats.maxHp * HURT;
    const might: Offer = { kind: 'might', id: 'might' };
    const vigor: Offer = { kind: 'vigor', id: 'vigor' };
    // เจ็บหนัก: ยามาก่อนเสมอ / ไม่เจ็บ: ใบที่ทำให้บิลด์โตต่อมาก่อน
    const list = hurt ? [...heal, ...hone(), might, vigor, ...hone()] : [...hone(), might, ...hone(), vigor, ...heal];
    return list.slice(0, n);
  }

  /**
   * สำเนาของรอบ "ถ้าเลือกการ์ดใบนี้" — ใช้คำนวณตัวอย่างก่อน/หลังบนการ์ดเท่านั้น ไม่แตะรอบจริง
   * รวมสิ่งที่จะเกิดต่อทันที: ไอเทมผสมกัน และสกิลเลเวลเต็มที่ปลุกพลังด้วยไอเทมคู่
   */
  whatIf(o: Offer): RunState {
    const c: RunState = Object.create(RunState.prototype);
    Object.assign(c, this, {
      skills: this.skills.map((s) => ({ ...s, muts: [...s.muts], stamps: [...s.stamps] })),
      stampBag: [...this.stampBag],
      items: [...this.items],
      itemHistory: new Set(this.itemHistory),
      pacts: [...this.pacts],
      reso: { ...this.reso },
    });
    c.applyOffer(o);
    c.resonate();
    return c;
  }

  /** ใช้การ์ดที่เลือก — คืนไอเทมที่ผสมได้ (ถ้ามี) */
  applyOffer(o: Offer): ItemDef | undefined {
    switch (o.kind) {
      case 'skill_new':
        this.addSkill(o.id);
        return undefined;
      case 'skill_up': {
        const s = this.getSkill(o.id);
        if (s) {
          s.level = Math.min(SKILL_MAX_LEVEL, s.level + 1);
          this.refresh(s);
        }
        return undefined;
      }
      case 'item':
        return this.addItem(o.id);
      case 'heal':
        this.drink(DRAUGHT.card);
        return undefined;
      case 'might':
        this.might += MIGHT_STEP;
        this.recompute();
        return undefined;
      case 'hone':
        this.hone(o.id);
        return undefined;
      case 'vigor':
        this.vigor++;
        this.recompute();
        return undefined;
    }
  }
}
