import { CHAIN_ON, CHAIN_PICKS, type Chain } from '../data/chains';
import Phaser from 'phaser';
import {
  armorCut,
  BASE_MOVE_SPEED,
  BASE_PICKUP_RANGE,
  DEPTH,
  GAME_H,
  GAME_W,
  GRID_CELL,
  MAX_ENEMIES,
  MAX_GEMS,
  PLAYER_IFRAMES,
  PLAYER_RADIUS,
  PACE,
  STAGE_LEN,
  WAVE_STEP,
  WAVE_STEPS,
  STAGES,
} from '../config';
import { bus } from '../core/events';
import { aimInput, handInput, touchInput } from '../core/input';
import { seededRng, type Rng } from '../core/rng';
import { clearTier, heroTexture, heroTrail, isItemUnlocked, outfitOf, recordRun, save, type HuntRecord, type RunMode, type RunRewards, type TierRewards } from '../core/save';
import { settings } from '../core/settings';
import { sfx } from '../core/sfx';
import { SpatialGrid } from '../core/SpatialGrid';
import type { DamageType, Element, L } from '../core/types';
import { CURVE, getTier, tierMul, WARDEN_PATROL_LIFETIME } from '../data/difficulty';
import {
  BLAST_RADIUS,
  BURN_DUR,
  BURN_RATE,
  CHILL_DUR,
  CHILL_SLOW,
  ELEMENTS,
  FREEZE_DUR,
  POISON_DUR,
  POISON_MAX,
  POISON_RATE,
  REACT_CD,
  PLASMA,
  REACTION_IDS,
  REACTIONS,
  RIME,
  RESIST_MULT,
  RESO,
  SHOCK_AMP,
  SHOCK_DUR,
  SPREAD_RADIUS,
  ELEMENT_IDS,
  WEAK_MULT,
  type ReactionId,
} from '../data/elements';
import { BOUNTY_COINS, BOUNTY_REWARDS, type BountyRewardId } from '../data/bounties';
import {
  AFFIX_IDS,
  BOSS_BY_THEME,
  BOSS_TRAITS,
  ENEMIES,
  FROSTBOUND_RADIUS,
  SQUADS,
  STAGE_BOSSES,
  TRAIT_ALWAYS,
  TRAIT_IDS,
  WARDEN_ID,
  type Affix,
  type BossTrait,
  type EnemyDef,
} from '../data/enemies';
import { VIAL } from '../data/healing';
import { HUNT, HUNT_TOTAL, huntOrder, huntStage } from '../data/hunt';
import { BACKSTAB, CONTAGION, GRUDGE, HERO_MAP, HEX_DURATION, HEX_MAX_STACKS, HEX_PER_STACK, HIDE, MARK_CHANCE, MARK_CRIT_BONUS, type HeroId } from '../data/heroes';
import { ITEM_MAP, type ItemDef } from '../data/items';
import type { Loadout } from '../data/loadout';
import { MUT_MAP, type MutTier } from '../data/mutations';
import type { PactDef } from '../data/pacts';
import { CAST, CLASH, FLAIR, KICK, type BossReport, type Clash, type FlairId } from '../data/prowess';
import { AIM_RANGE } from '../data/limits';
import { SKILL_MAP } from '../data/skills';
import { BLAST_STAMP, HAND, NEAR_STAMP, SOUL_STAMP, type StampId } from '../data/stamps';
import { GOAL_BOSS_HP, ROUTE_COINS, rollRoutes, TWISTS, type RouteOption, type TwistId } from '../data/stages';
import { THEME_IDS, THEMES, type ThemeDef, type ThemeId } from '../data/themes';
import { ENDLESS_LOOP, HP_GROWTH_PER_MIN, OPENING, STAGE_BOSS_SPAWN, WAVES, type WaveDef } from '../data/waves';
import { Enemy } from '../entities/Enemy';
import { Pickup, type PickupKind } from '../entities/Pickup';
import { EnemyBullet, Projectile, type ProjectileSpec } from '../entities/Projectile';
import { t } from '../i18n';
import { Actions, ULT_FIRE, ULT_FROST, ULT_POISON } from '../systems/Actions';
import { BossAI } from '../systems/BossAI';
import { BossFight } from '../systems/BossFight';
import { DamageNumbers } from '../systems/DamageNumbers';
import { DarkEyes } from '../systems/DarkEyes';
import { Decor } from '../systems/Decor';
import { Director } from '../systems/Director';
import { Effects } from '../systems/Effects';
import { Contraptions } from '../systems/Contraptions';
import { FieldMap } from '../systems/FieldMap';
import { Hazards } from '../systems/Hazards';
import { Objectives } from '../systems/Objectives';
import { CORE_HONE, RunState, type Offer, type OwnedSkill } from '../systems/RunState';
import { SCORCH, SkillSystem, TOLL_DROP } from '../systems/SkillSystem';
import { LIGHT_AMP, StageRules } from '../systems/StageRules';
import { Summons } from '../systems/Summons';
import { SHRINE_BUFFS, SHRINE_TIME, Terrain } from '../systems/Terrain';
import { ThemeAI } from '../systems/ThemeAI';
import { Vault } from '../systems/Vault';
import type { SpawnOpts, World } from '../systems/World';

/** ผู้เล่นที่ตั้งค่าลดการเคลื่อนไหว: ไม่กะพริบแถบ HP */
const CALM = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface GameInit {
  heroId: HeroId;
  tier: number;
  mode?: RunMode;
  curses?: string[];
  /** ด่านประจำวัน: seed ของการ์ดและเหตุการณ์ + วันที่ของด่าน */
  seed?: number;
  dailyDate?: string;
  /** ชุดเตรียมก่อนรอบ (ท่าไม้ตาย / การพุ่ง / เครื่องราง) */
  loadout?: Loadout;
}

export interface MutatePayload {
  skillId: string;
  tier: MutTier;
  options: string[];
  /** เปลี่ยนกิ่งที่เลือกไปแล้ว (หลอมแก่นวิญญาณ): id ของแบบที่ใช้อยู่ */
  swap?: string;
}

export interface RoutePayload {
  /** ด่านที่กำลังจะเข้า (เริ่มนับจาก 1) */
  stage: number;
  options: RouteOption[];
  /** โหมดไม่สิ้นสุด: รอบที่กำลังจะเข้า */
  cycle?: number;
}

export interface RunEndPayload {
  /** ล้มบอสใหญ่ได้ (โหมดไม่สิ้นสุด = ล้มตัวแรกได้ก่อนตาย) */
  victory: boolean;
  time: number;
  kills: number;
  level: number;
  heroId: HeroId;
  tier: number;
  mode: RunMode;
  curses: string[];
  /** ด่านที่ไปถึง (เริ่มนับจาก 1) */
  stage: number;
  rewards: RunRewards;
  /** โหมดล่าบอส: จำนวนบอสที่ล้ม และเวลาสู้รวม */
  hunt?: HuntRecord;
  /** ผู้เล่นกดจบรอบเอง */
  retired: boolean;
  /** สถานะตอนจบ: บิลด์ ดาเมจแยกตามแหล่ง และสิ่งที่ทำให้ล้ม */
  run: RunState;
}

type ModalKind = 'levelup' | 'core' | 'forge' | 'shrine' | 'mutate' | 'route' | 'shop' | 'pact' | 'bounty' | 'stamp' | 'chain';
type Keys = Record<'W' | 'A' | 'S' | 'D' | 'UP' | 'DOWN' | 'LEFT' | 'RIGHT', Phaser.Input.Keyboard.Key>;

const SPAWN_RING = Math.hypot(GAME_W / 2, GAME_H / 2) + 50;
const DESPAWN_DIST = SPAWN_RING + 500;
const KILL_COLORS: Record<string, number> = {
  zombie: 0x8fb36a, bat: 0x9a6fd0, skeleton: 0xa8744a, ghost: 0xcfe8ff, brute: 0xb09a86,
  spitter: 0xc9b8ff, charger: 0xc0cbdc, bloater: 0xffc070, splitter: 0x8b9bb4, mite: 0xbd6c4a, witch: 0xd176d0, mimic: 0xfeae34,
  bulwark: 0x9fb4d8, mender: 0x8be36b, drummer: 0xff9a5a, burrower: 0xc89058, lantern: 0xffe08a, leech: 0x9b4ca3, firebrand: 0xff8a3c, hound: 0xbd6c4a, lobber: 0xc0cbdc, stalker: 0xa58bff, egg: 0xc0cbdc, grave: 0x8b9bb4, grave_old: 0x8b9bb4, barrel: 0xffb061, barrel_ash: 0xd176d0, barrel_toxin: 0x8be36b,
};
const MAX_BULLETS = 220;
/** จำนวนสูงสุดบนจอของศัตรูชนิดพิเศษ (กันกระสุน/ลูกน้องล้นจอ) */
const CAPS: Record<string, number> = { spitter: 9, charger: 7, bloater: 7, splitter: 6, witch: 3, bulwark: 8, mender: 3, drummer: 3, burrower: 6, lantern: 4, leech: 6, firebrand: 6, hound: 10, lobber: 5, stalker: 5 };
/** EXP ที่ยังไม่ได้เก็บตอนเปลี่ยนด่าน เหลือสัดส่วนนี้ */
const LEFTOVER_XP = 0.5;
const RISE_DIST: [number, number] = [190, 300];
const FUSE = 0.45;
/** ถังที่ผีเพลิงจุด: เตือนนานกว่าถังที่ผู้เล่นทำพังเอง */
const FUSE_LIT = 1;
/** โอกาสที่ศัตรูธรรมดาดรอปเหรียญ (× PACE: รอบสั้นลง กำจัดได้น้อยตัวลง ของต่อรอบจึงเท่าเดิม) */
const COIN_CHANCE = 0.05 * PACE;
/** โอกาสที่อีลิตทิ้งหีบ (ที่เหลือได้แต่เหรียญ) */
const ELITE_CHEST_CHANCE = 0.15 * PACE;
/** โอกาสที่อีลิตทิ้งตราประทับ: เพิ่มขึ้นทุกตัวที่ไม่ได้ และไม่เกินด่านละเท่านี้ (โหมดไม่สิ้นสุด: ต่อรอบ) */
const STAMP_DROP = { step: 0.012 * PACE, perStage: 2 };
/** ตัวเลือกตราต่อครั้ง */
const STAMP_PICKS = 3;
/** หลังล้มบอสปิดด่าน: เว้นให้เก็บของก่อนหน้าเลือกเส้นทางจะขึ้น (วินาที) */
const ROUTE_DELAY = 2.6;
/** เม็ด EXP ที่ตกห่างกันไม่เกินนี้ (px) รวมเป็นเม็ดเดียว */
const GEM_MERGE = 70;
/** เวลาเหวี่ยงอาวุธในมือหนึ่งครั้ง (วินาที) */
const SWING = 0.22;
/** เดินด้วยเมาส์: หยุดเมื่อตัวชี้ใกล้กว่า stop เริ่มเดินใหม่เมื่อไกลกว่า go (กันสั่นตรงขอบ) และระยะที่ลูกศรมองหาสิ่งกีดขวาง */
const WALK = { stop: 26, go: 40, look: 44 };
const BUFF_TINT = 0xffb080;
/** เล็งเอง: ตัวชี้ห่างถังไม่เกินกี่ px จึงนับว่าเล็งถัง */
const TUB_SNAP = 34;
/** โหมดไม่สิ้นสุด: บอสตัวถัดไปออกหลังล้มตัวก่อนกี่วินาที และ HP ศัตรูเพิ่มต่อรอบ */
const ENDLESS_BOSS_EVERY = STAGE_LEN;
const ENDLESS_HP_STEP = 0.6;
/** ล็อกเป้า: แตะห่างขอบตัวได้กี่ px / แต้มต่อของตัวสำคัญ / ไกลเกินนี้หลุดล็อก */
const MARK = { reach: 46, favor: 26, lose: 900 };
const STATUS_TINT = { stun: 0x8fd0ff, fire: 0xff9a5a, poison: 0x9be36b, frost: 0xa8dcff, shock: 0xfff27a };

export class GameScene extends Phaser.Scene implements World {
  run!: RunState;
  readonly player = { x: 0, y: 0, facing: 0, aim: 0 };
  aiming = false;
  /** จุดในสนามที่เมาส์เล็งอยู่ */
  private readonly aimAt = { x: 0, y: 0 };
  /** ศัตรูที่ผู้เล่นล็อกเป้าไว้ (แตะบนจอสัมผัส) */
  marked: Enemy | null = null;
  private markedId = 0;
  fx!: Effects;
  now = 0;
  /** มินิบอส/บอสที่กำลังสู้ (HUD แสดงแถบ HP) */
  bossTarget: Enemy | null = null;
  hazards!: Hazards;
  actions!: Actions;
  director!: Director;
  terrain!: Terrain;
  summons!: Summons;
  rules!: StageRules;
  objectives!: Objectives;
  fight!: BossFight;
  /** ข้อมูลของเรดาร์และแผนที่ (วาดใน ui/MapView.ts) */
  map!: FieldMap;
  theme!: ThemeDef;
  mode: RunMode = 'normal';
  /** โหมดไม่สิ้นสุด: ล้มบอสตัวแรกแล้ว */
  cleared = false;
  /** บอสปิดด่าน / บอสใหญ่ของด่านนี้ออกมาแล้ว */
  bossUp = false;

  private init_!: GameInit;
  private rng: Rng = Math.random;
  /** โหมดล่าบอส: ล้มไปแล้วกี่ตัว / เวลาสู้รวม / เวลาที่บอสตัวถัดไปออก */
  huntN = 0;
  huntTime = 0;
  huntNextAt = 0;
  private huntIds: string[] = [];
  /** กิ่งกลายพันธุ์ที่กำลังเลือกแบบใหม่ (หลอมแก่นวิญญาณ) */
  private swapping: { skillId: string; tier: MutTier } | null = null;
  private bossAI!: BossAI;
  private themeAI!: ThemeAI;
  private fogDark = -1;
  private vignette!: Phaser.GameObjects.Image;
  private readonly bufQ: Enemy[] = [];
  private readonly countBy: Record<string, number> = {};
  private wantUlt = false;
  /** ทิศที่เมาส์พาเดินอยู่ และระยะถึงตัวชี้ */
  private readonly walk = { x: 0, y: 0, d: 0, on: false };
  private wardUp = false;
  private wardT = 0;
  /** บอกแล้วว่าขวดเลือดรออยู่บนพื้นได้ (ครั้งเดียวต่อรอบ) */
  private vialHinted = false;
  private clearRewards: TierRewards | undefined;
  /** โหมดไม่สิ้นสุด: ล้มบอสใหญ่ไปแล้วกี่ตัว / เวลาที่บอสตัวถัดไปออก */
  endlessCycle = 0;
  private nextBossAt = Infinity;
  private resoSeen: Record<Element, boolean> = { fire: false, frost: false, shock: false, poison: false };
  private fog!: Phaser.GameObjects.Image;
  private night!: Phaser.GameObjects.Image;
  private eyes!: DarkEyes;
  private stageStart = 0;
  private stageBoss: Enemy | null = null;
  private stageBossId = 0;
  /** บอสของด่านนี้ (เลือกไว้ตั้งแต่เข้าด่าน) */
  private bossPick: { id: string; trait?: BossTrait } = { id: 'grave_golem' };
  /** ความเร็วเดินเฉลี่ยของผู้เล่น (ศัตรูและบอสใช้เล็งดักทาง) */
  private pvx = 0;
  private pvy = 0;
  /** ดาเมจของการโดนตีครั้งล่าสุด: ระหว่างกะพริบ ท่าที่แรงกว่ายังโดนส่วนต่าง */
  private lastDmg = 0;
  private waveKey = -1;
  private squadAt: number[] = [];
  private propCount = 0;
  /** อีลิตเยือกแข็งอยู่ใกล้: ผู้เล่นเดินช้าลงเท่านี้ (คำนวณตอนอัปเดตศัตรู ใช้เฟรมถัดไป) */
  private frostSlow = 0;
  private routes: RouteOption[] = [];
  private pactOffer: PactDef[] = [];
  private bountyOffer: BountyRewardId[] = [];
  /** ตราที่เก็บได้แต่ยังไม่ได้เลือก / ตัวเลือกที่กำลังแสดง / อีลิตที่ล้มตั้งแต่ตราดวงก่อน / ตราที่ดรอปในด่านนี้ */
  private stampsOwed = 0;
  private stampOffer: StampId[] = [];
  private stampDry = 0;
  private stampDrops = 0;
  /** โควตาระเบิดของตราระเบิด แยกตามสกิล และโควตาลดคูลดาวน์ของตราเก็บวิญญาณ */
  private readonly blastBank = new Map<string, { n: number; at: number }>();
  private soulBank = 0;
  private heroImg!: Phaser.GameObjects.Image;
  private weaponImg!: Phaser.GameObjects.Image;
  /** อาวุธในมือกำลังเหวี่ยง (วินาทีที่เหลือ) */
  private swingT = 0;
  /** หน้าตาจากชุดแต่งตัว: texture ของฮีโร่ และสีรอยตอนพุ่ง */
  heroTex = '';
  trail = 0xffffff;
  private heroGlow!: Phaser.GameObjects.Image;
  private hpBar!: Phaser.GameObjects.Graphics;
  private ground!: Phaser.GameObjects.TileSprite;
  private keys!: Keys;
  skills!: SkillSystem;
  private dmgNums!: DamageNumbers;
  private decor!: Decor;
  private readonly grid = new SpatialGrid<Enemy>(GRID_CELL);
  private readonly buf: Enemy[] = [];

  private enemies: Enemy[] = [];
  private enemyPool: Enemy[] = [];
  private projectiles: Projectile[] = [];
  private projPool: Projectile[] = [];
  private bullets: EnemyBullet[] = [];
  private bulletPool: EnemyBullet[] = [];
  private pickups: Pickup[] = [];
  private pickupPool: Pickup[] = [];
  private gemCount = 0;
  private delays: { t: number; fn: () => void }[] = [];

  private spawnAcc = 0;
  private iframes = 0;
  private frame = 0;
  private wardenTimes: { at: number; life: number }[] = [];
  private ended = false;
  private modalQueue: ModalKind[] = [];
  private modalOpen = false;
  private pausedByUser = false;
  private offer: Offer[] = [];
  private chainOffer: Chain[] = [];
  private readonly pairsSeen = new Set<string>();
  gear!: Contraptions;
  vault!: Vault;

  constructor() {
    super('Game');
  }

  get enemyCount(): number {
    return this.enemies.length - this.propCount;
  }

  get shots(): readonly Projectile[] {
    return this.projectiles;
  }

  get stageTime(): number {
    return this.now - this.stageStart;
  }

  get threat(): boolean {
    return this.enemies.some((e) => e.def.kind === 'boss' || e.def.kind === 'miniboss' || e.def.kind === 'warden');
  }

  get warden(): boolean {
    return (this.countBy[WARDEN_ID] ?? 0) > 0;
  }

  get untouchable(): boolean {
    return this.actions.invuln > 0 || this.iframes > 0;
  }

  get dmgScale(): number {
    return tierMul(this.run.tier.dmg, this.run.stage) * CURVE.dmg[this.run.stage];
  }

  lead(sec: number): { x: number; y: number } {
    return { x: this.player.x + this.pvx * sec, y: this.player.y + this.pvy * sec };
  }

  get aimPoint(): { x: number; y: number } | null {
    if (this.aiming) return { x: this.aimAt.x, y: this.aimAt.y };
    const m = this.marked;
    return m && m.hideT <= 0 ? { x: m.x, y: m.y } : null;
  }

  get duel(): boolean {
    return this.director.dueling || this.vault.active;
  }

  get focus(): { x: number; y: number } | null {
    const { x, y } = this.player;
    const far = (o: { x: number; y: number }) => (o.x - x) ** 2 + (o.y - y) ** 2;
    const a = this.objectives.target;
    const b = this.director.target;
    return a && b ? (far(a) <= far(b) ? a : b) : (a ?? b);
  }

  /** เวลาที่เหลือก่อนบอสตัวถัดไปออก (วินาที) */
  get stageLeft(): number {
    if (this.mode === 'hunt') return this.huntNextAt === Infinity ? 0 : Math.max(0, this.huntNextAt - this.now);
    if (this.cleared) return Math.max(0, this.nextBossAt === Infinity ? 0 : this.nextBossAt - this.now);
    return Math.max(0, STAGE_LEN - (this.now - this.stageStart));
  }

  init(data: GameInit): void {
    this.init_ = data;
  }

  // ═══════════════════════════ setup ═══════════════════════════
  create(): void {
    const hero = HERO_MAP[this.init_.heroId];
    const tier = getTier(this.init_.tier);
    this.theme = THEMES[tier.theme];
    this.mode = this.init_.mode ?? 'normal';
    this.rng = this.init_.seed !== undefined ? seededRng(this.init_.seed) : Math.random;
    this.run = new RunState(hero, tier, { curses: this.init_.curses, rng: this.rng, itemOk: isItemUnlocked, loadout: this.init_.loadout });

    // reset ทุกครั้ง — Phaser ใช้ instance ของ scene เดิมเมื่อ restart
    this.enemies = [];
    this.enemyPool = [];
    this.projectiles = [];
    this.projPool = [];
    this.bullets = [];
    this.bulletPool = [];
    this.pickups = [];
    this.pickupPool = [];
    this.delays = [];
    this.modalQueue = [];
    this.offer = [];
    this.gemCount = this.spawnAcc = this.iframes = this.frame = 0;
    this.now = 0;
    this.bossUp = this.ended = this.modalOpen = this.pausedByUser = false;
    this.aiming = false;
    this.marked = null;
    this.cleared = this.wantUlt = this.wardUp = this.vialHinted = false;
    this.wardT = this.endlessCycle = this.stageStart = this.stageBossId = this.propCount = this.frostSlow = this.pvx = this.pvy = this.lastDmg = 0;
    this.stageBoss = null;
    this.waveKey = -1;
    this.squadAt = [];
    this.routes = [];
    this.pactOffer = [];
    this.bountyOffer = [];
    this.stampOffer = [];
    this.chainOffer = [];
    this.pairsSeen.clear();
    this.stampsOwed = this.stampDry = this.stampDrops = 0;
    this.blastBank.clear();
    this.soulBank = SOUL_STAMP.perSec;
    this.nextBossAt = Infinity;
    this.huntN = this.huntTime = this.huntNextAt = 0;
    this.huntIds = [];
    this.swapping = null;
    this.clearRewards = undefined;
    for (const k of Object.keys(this.countBy)) delete this.countBy[k];
    for (const el of ELEMENT_IDS) this.resoSeen[el] = false;
    this.bossTarget = null;
    this.player.x = this.player.y = this.player.facing = this.player.aim = 0;
    this.wardenTimes = (this.mode === 'hunt' ? [] : tier.wardenPatrols).map((at) => ({ at, life: WARDEN_PATROL_LIFETIME }));

    const cam = this.cameras.main;
    cam.setBackgroundColor(this.theme.bg);
    this.ground = this.add.tileSprite(0, 0, GAME_W, GAME_H, `ground_${this.theme.id}`).setOrigin(0).setScrollFactor(0).setDepth(DEPTH.ground);
    this.vignette = this.add
      .image(GAME_W / 2, GAME_H / 2, 'vignette')
      .setScrollFactor(0)
      .setDisplaySize(GAME_W * 1.2, GAME_H * 1.5)
      .setTint(this.theme.vignette)
      .setDepth(DEPTH.vignette);
    this.fog = this.add.image(GAME_W / 2, GAME_H / 2, 'fog').setScrollFactor(0).setDepth(DEPTH.fog).setVisible(false);
    this.night = this.add.image(GAME_W / 2, GAME_H / 2, 'night').setScrollFactor(0).setDepth(DEPTH.fog).setDisplaySize(1500, 1500).setVisible(false);
    this.decor = new Decor(this, this.theme);
    this.eyes = new DarkEyes(this);

    // วงแสงใต้ฮีโร่ — ให้มองเห็นตัวเองชัดท่ามกลางศัตรูขนาดเท่ากัน
    this.heroGlow = this.add
      .image(0, 0, 'glow')
      .setTint(hero.accent)
      .setAlpha(0.45)
      .setScale(1.1, 0.55)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(DEPTH.player - 1);
    this.heroTex = heroTexture(hero.id);
    this.trail = heroTrail(hero);
    this.heroImg = this.add.image(0, 0, this.heroTex).setDepth(DEPTH.player);
    const { weapon } = outfitOf(hero.id);
    this.weaponImg = this.add.image(0, 0, weapon === 'none' ? 'dot' : `wp_${weapon}`).setDepth(DEPTH.player).setOrigin(0.5, 0.8).setVisible(weapon !== 'none');
    this.swingT = 0;
    if (save.skinUnlocked && save.useSkin) this.heroImg.setTint(0xa8f0ff);
    this.hpBar = this.add.graphics().setDepth(DEPTH.player + 1);
    cam.startFollow(this.heroImg, false, 0.15, 0.15);

    this.fx = new Effects(this);
    this.dmgNums = new DamageNumbers(this);
    this.skills = new SkillSystem(this, this);
    this.hazards = new Hazards(this, this);
    this.bossAI = new BossAI(this);
    this.actions = new Actions(this);
    this.themeAI = new ThemeAI(this);
    this.summons = new Summons(this, this);
    this.terrain = new Terrain(this, this);
    this.rules = new StageRules(this, this);
    this.fight = new BossFight(this, this);
    this.objectives = new Objectives(this, this, () => this.queueModal('bounty'));
    this.gear = new Contraptions(this, this);
    this.vault = new Vault(this, this);
    this.map = new FieldMap(this, {
      enemies: () => this.enemies,
      pickups: () => this.pickups,
      marks: () => [
        ...this.bossAI.wards.map((e) => ({ kind: 'elite' as const, x: e.x, y: e.y })),
        ...this.director.marks(),
        ...this.objectives.marks(),
        ...this.vault.marks(),
      ],
      duel: () => this.director.duelRing,
    });
    this.fogDark = -1;
    const seed = Math.floor(this.rng() * 1e9);
    this.terrain.setTheme(this.theme, seed, 0, 0);
    this.rules.beginStage(this.theme, seed);
    this.updateFog();
    this.director = new Director(this, this, this.rng, {
      altarDone: (x, y) => this.altarDone(x, y),
      moon: (on) => this.vignette.setTint(on ? 0x4a0a10 : this.theme.vignette),
      openShop: () => this.queueModal('shop'),
      openPact: () => this.queueModal('pact'),
      bountyDone: () => this.queueModal('bounty'),
    });
    if (this.mode === 'hunt') this.beginHunt();
    else {
      this.director.beginStage(0, true);
      this.delay(OPENING.at, () => {
        for (let i = 0; i < OPENING.pack; i++) this.spawnRise(ENEMIES.zombie, OPENING.dist);
      });
    }
    this.bossPick = {
      id: STAGE_BOSSES[0][Math.floor(this.rng() * STAGE_BOSSES[0].length)],
      trait: tier.tier >= TRAIT_ALWAYS ? this.rollTrait() : undefined,
    };
    // ที่นี่อ่านแค่ปุ่มเดิน ปุ่มอื่นผู้เล่นตั้งเองได้ (core/controls.ts) และส่งมาทาง act:*
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT', false) as Keys;
    this.input.keyboard!.addCapture('W,A,S,D,UP,DOWN,LEFT,RIGHT');
    handInput.held = handInput.tap = false;

    this.bindBus();
    this.scene.launch('Hud');
    bus.emit('ui:toast', `${t('tier', { n: tier.tier })} — ${this.mode === 'hunt' ? t('huntStart') : `${t('stageOf', { n: 1, max: STAGES })} · ${t(this.theme.name)}`}`, 'info');
  }

  /** ความมืด/หมอกของด่าน: รวมจากฉาก ตัวปรับด่าน และช่วงไฟดับ — ยืนในแสงตะเกียงแล้วมองเห็นได้กว้างขึ้น */
  private updateFog(): void {
    const { black, lit } = this.rules;
    const night = black * (1 - 0.9 * lit);
    this.night.setVisible(night > 0.02).setAlpha(night).setTint(this.theme.vignette);
    const dark = (1 - (1 - this.theme.terrain.dark) * (1 - this.run.world.dark)) * (1 - 0.8 * lit);
    if (Math.abs(dark - this.fogDark) < 0.004) return;
    this.fogDark = dark;
    const size = Math.max(1480, 2000 - 700 * dark);
    this.fog
      .setVisible(dark > 0.02)
      .setAlpha(Math.min(1, dark * 1.25))
      .setDisplaySize(size, size)
      .setTint(this.theme.vignette);
  }

  toast(msg: string, kind = 'info'): void {
    bus.emit('ui:toast', msg, kind);
  }

  private bindBus(): void {
    const on = (ev: string, fn: (...a: never[]) => void) => {
      bus.on(ev, fn, this);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => bus.off(ev, fn, this));
    };
    on('levelup:choose', (i: number) => this.chooseOffer(i));
    on('levelup:reroll', () => this.rerollOffer());
    on('levelup:banish', (i: number) => this.banishOffer(i));
    on('core:choose', (id: string) => this.chooseEvolution(id));
    on('mutate:choose', (id: string) => this.chooseMutation(id));
    on('route:choose', (i: number) => this.chooseRoute(i));
    on('shop:buy', (i: number) => this.shopBuy(i));
    on('shop:sell', (id: string) => this.shopSell(id));
    on('shop:reroll', () => this.shopReroll());
    on('shop:close', () => {
      if (!this.modalOpen) return;
      // ล่าบอส: ซื้อของเสร็จแล้วไม่ต้องยืนรอจนหมดเวลาพัก
      if (this.mode === 'hunt') this.huntNextAt = Math.min(this.huntNextAt, this.now + HUNT.shopLeave);
      this.closeModal();
    });
    on('forge:swap', (skillId: string, tier: MutTier) => this.forgeSwap(skillId, tier));
    on('forge:hone', (id: string) => this.forgeHone(id));
    on('forge:close', () => this.modalOpen && this.closeModal());
    on('shrine:choose', (id: string) => this.chooseShrine(id));
    // หลอมแก่นที่เก็บไว้จากหน้าหยุดเกม: ปลดการหยุดเกมแล้วเปิดหน้าต่างทันที (ฉากไม่ได้เดินต่อระหว่างนั้น)
    on('game:forge', () => {
      if (!this.pausedByUser || !this.run.canForge) return;
      this.pausedByUser = false;
      this.scene.resume();
      this.queueModal('forge');
    });
    on('pact:choose', (id: string) => this.choosePact(id));
    on('chain:choose', (i: number) => this.chooseChain(i));
    on('stamp:choose', (id: StampId) => this.chooseStamp(id));
    on('stamp:move', (id: string, from: string, to: string) => this.moveStamp(id, from, to));
    on('stamp:close', () => this.modalOpen && this.closeModal());
    on('bounty:choose', (id: string) => this.chooseBounty(id as BountyRewardId));
    on('act:dash', () => this.actions.queueDash());
    on('act:mark', (x: number, y: number) => this.markAt(x, y));
    on('act:ult', () => (this.wantUlt = true));
    on('game:pause', () => {
      if (this.modalOpen || this.ended || this.pausedByUser) return;
      this.pausedByUser = true;
      this.scene.pause();
    });
    on('game:resume', () => {
      if (!this.pausedByUser) return;
      this.pausedByUser = false;
      this.scene.resume();
    });
    // จบรอบเองจากหน้าหยุดเกม: ได้ผลของรอบเท่าที่ทำมา
    on('game:retire', () => this.endRun(false, true));
    on('game:quit', () => {
      this.scene.stop('Hud');
      this.scene.stop();
    });
  }

  // ═══════════════════════════ main loop ═══════════════════════════
  update(_time: number, delta: number): void {
    if (this.ended) return;
    const dt = Math.min(delta / 1000, 1 / 20);
    this.frame++;
    this.now += dt;
    this.run.time = this.now;

    this.hazards.begin();
    this.processDelays(dt);
    this.updatePlayer(dt);
    this.terrain.update(dt);
    this.rules.update(dt, this.cameras.main);
    this.director.update(dt, this.cameras.main);
    this.objectives.update(dt, this.cameras.main, this.duel);
    if (this.mode !== 'hunt') this.vault.update(dt);
    this.gear.update(dt);
    this.updateFog();
    this.map.update(dt);
    this.updateSpawns(dt);
    this.updateEnemies(dt);
    this.eyes.update(
      this.cameras.main,
      this.enemies,
      this.now,
      { alpha: this.fog.visible ? this.fog.alpha : 0, r: this.fog.displayWidth / 2 },
      { alpha: this.night.visible ? this.night.alpha : 0, r: this.night.displayWidth / 2 },
    );
    this.fight.update(dt);
    this.hazards.update(dt);
    this.rebuildGrid();
    this.soulBank = Math.min(SOUL_STAMP.perSec, this.soulBank + SOUL_STAMP.perSec * dt);
    this.skills.update(dt);
    this.summons.update(dt);
    this.updateProjectiles(dt);
    this.updateBullets(dt);
    this.updatePickups(dt);
    this.fx.update(dt);
    this.dmgNums.update(dt);

    const cam = this.cameras.main;
    this.ground.setTilePosition(cam.scrollX, cam.scrollY);
    if (this.frame % 10 === 0) this.decor.update(cam);
  }

  private processDelays(dt: number): void {
    for (let i = this.delays.length - 1; i >= 0; i--) {
      const d = this.delays[i];
      d.t -= dt;
      if (d.t <= 0) {
        this.delays.splice(i, 1);
        d.fn();
      }
    }
  }

  delay(sec: number, fn: () => void): void {
    this.delays.push({ t: sec, fn });
  }

  // ═══════════════════════════ player ═══════════════════════════
  private updatePlayer(dt: number): void {
    let [mx, my] = this.steer();
    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }
    const act = this.actions;
    this.updateAim();
    if (this.wantUlt) act.ult();
    this.wantUlt = false;
    act.update(dt, mx, my);

    const run = this.run;
    const st = run.stats;
    const p = this.player;
    const moving = len > 0.1;
    if (act.dashing <= 0) {
      const speed = BASE_MOVE_SPEED * st.speed * act.speedMul * (this.skills.hand.charging ? HAND.walk : 1) * (1 - Math.max(this.terrain.playerSlow, this.rules.playerSlow, this.fight.playerSlow)) * (1 - this.frostSlow);
      p.x += mx * speed * dt;
      p.y += my * speed * dt;
      const k = Math.min(1, dt * 7);
      this.pvx += (mx * speed - this.pvx) * k;
      this.pvy += (my * speed - this.pvy) * k;
    }
    this.terrain.resolve(p, PLAYER_RADIUS - 2);
    this.fight.confine(p, PLAYER_RADIUS + 2);
    if (moving) p.facing = Math.atan2(my, mx);
    if (!this.aiming) p.aim = p.facing;
    const look = this.aiming ? Math.cos(p.aim) : mx;
    if (look < -0.1) this.heroImg.setFlipX(true);
    else if (look > 0.1) this.heroImg.setFlipX(false);
    this.drawAim();

    const bob = moving ? Math.sin(this.now * 14) * 0.06 : 0;
    this.heroImg.setPosition(p.x, p.y).setScale(1 - bob * 0.5, 1 + bob);
    this.heroGlow.setPosition(p.x, p.y + 12).setAlpha(0.4 + Math.sin(this.now * 3) * 0.08).setTint(act.focusT > 0 ? 0xfee761 : run.hero.accent);

    if (this.iframes > 0) this.iframes -= dt;
    if (act.ghostT > 0 || act.dashing > 0) this.heroImg.setAlpha(0.5);
    else if (this.iframes > 0) this.heroImg.setAlpha(Math.floor(this.iframes * 20) % 2 ? 0.45 : 1);
    else this.heroImg.setAlpha(1);
    this.drawWeapon(dt, moving);

    if (st.regen > 0) run.heal(st.regen * dt);
    run.refillDrain(dt);
    if (run.flair.t > 0 && (run.flair.t -= dt) <= 0) run.endFlair();
    run.tickTempo(dt, !moving && act.dashing <= 0);
    // พรจากศาลเจ้า: หมดเวลาแล้วค่าพลังกลับเป็นปกติ
    if (run.buff && (run.buff.t -= dt) <= 0) {
      run.setBuff(null);
      this.toast(t('shrineEnd'), 'info');
    }
    if (run.omen && (run.omen.t -= dt) <= 0) {
      run.setOmen(null);
      this.toast(t('omenEnd'), 'info');
    }
    // โล่กระดูก: ชาร์จใหม่หลังถูกใช้
    if (run.fx.ward > 0) {
      if (!this.wardUp && (this.wardT -= dt) <= 0) this.wardUp = true;
    } else this.wardUp = false;

    const g = this.hpBar;
    g.clear();
    const w = 30;
    const ratio = Math.max(0, run.hp / st.maxHp);
    // ขอบสีเดียวกับเส้นขอบสไปรต์ + HP แดงแบบเดียวกับ HUD (กะพริบเมื่อเหลือน้อย)
    const low = !CALM && ratio <= 0.35 && Math.floor(this.time.now / 160) % 2 === 0;
    g.fillStyle(0x3f2631).fillRect(p.x - w / 2 - 2, p.y + 17, w + 4, 7);
    g.fillStyle(0x181425).fillRect(p.x - w / 2, p.y + 19, w, 3);
    g.fillStyle(low ? 0xff706d : 0xe84537).fillRect(p.x - w / 2, p.y + 19, Math.ceil(w * ratio), 3);
    if (run.guard > 0) g.fillStyle(0xfee761).fillRect(p.x - w / 2, p.y + 19, Math.ceil((w * run.guard) / st.maxHp), 1);
    // ไอเทมที่ขึ้นกับการเล่น: แถบเขียวใต้ HP = โบนัสดาเมจที่ทำงานอยู่ เทียบกับที่ของที่ถือทำได้สูงสุด
    if (run.tempoMax > 0) {
      g.fillStyle(0x3f2631).fillRect(p.x - w / 2 - 2, p.y + 24, w + 4, 5);
      g.fillStyle(0x181425).fillRect(p.x - w / 2, p.y + 24, w, 3);
      g.fillStyle(0x69ffd4).fillRect(p.x - w / 2, p.y + 24, Math.round((w * run.tempoBonus) / run.tempoMax), 3);
    }
    if (this.wardUp) g.lineStyle(2, 0xc0cbdc, 0.9).strokeCircle(p.x, p.y, 20);
    if (run.grudge >= GRUDGE.min) this.hazards.gauge(p.x, p.y, 23, run.grudge / GRUDGE.cap, 0xff706d, 2);
  }

  /** ทิศที่ผู้เล่นสั่งเดิน: จอยบนจอ > แป้น > เมาส์ (ตามโหมดในการตั้งค่า) */
  private steer(): [number, number] {
    const k = this.keys;
    const w = this.walk;
    if (touchInput.active) return [touchInput.x, touchInput.y];
    const mx = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
    const my = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
    if (mx || my || settings.move === 'keys') {
      w.on = false;
      return [mx, my];
    }
    // คลิกขวาค้างเพื่อเล็ง: ตัวชี้ไปเล็งแล้ว จึงเดินทางเดิมต่อ
    if (!aimInput.held) {
      const p = this.player;
      const at = this.toWorld(aimInput.x, aimInput.y);
      const d = Math.hypot(at.x - p.x, at.y - p.y);
      const want = settings.move === 'follow' ? aimInput.live : aimInput.walk;
      w.on = want && d > (w.on ? WALK.stop : WALK.go);
      if (want && !w.on && settings.moveArrow) this.hazards.aura(p.x, p.y + 4, WALK.stop, 0x43e1b3, 0.35);
      if (w.on) [w.x, w.y, w.d] = [(at.x - p.x) / d, (at.y - p.y) / d, d];
    }
    if (!w.on) return [0, 0];
    if (settings.moveArrow) this.drawWalk();
    return [w.x, w.y];
  }

  /** ลูกศรบนพื้นไปทางที่จะเดิน — ซีดเมื่อทางนั้นติดสิ่งกีดขวางหรือขอบลานบอส */
  private drawWalk(): void {
    const { x, y } = this.player;
    const w = this.walk;
    const ahead = { x: x + w.x * WALK.look, y: y + w.y * WALK.look };
    const stuck = this.terrain.blocked(ahead.x, ahead.y, PLAYER_RADIUS - 2) || this.fight.confine(ahead, PLAYER_RADIUS + 2);
    this.hazards.walkArrow(x, y + 4, w.x, w.y, Math.min(w.d, 70), stuck, CALM ? 0 : this.now);
  }

  /** อาวุธในมือ: ถือข้างตัวตามทางที่หัน เหวี่ยงตอนพุ่งหรือร่ายเอง (หน้าตาเท่านั้น) */
  private drawWeapon(dt: number, moving: boolean): void {
    const im = this.weaponImg;
    if (!im.visible) return;
    if (this.swingT > 0) this.swingT = Math.max(0, this.swingT - dt);
    const { x, y, alpha, flipX } = this.heroImg;
    const side = flipX ? -1 : 1;
    const swing = this.swingT > 0 ? Math.sin((1 - this.swingT / SWING) * Math.PI) * 100 : 0;
    im.setPosition(x + side * 13, y + 11 + (moving ? Math.round(Math.sin(this.now * 14)) : 0)).setFlipX(flipX).setAngle(side * (12 + swing)).setAlpha(alpha);
  }

  swing(): void {
    this.swingT = SWING;
  }

  // ── เล็งเอง (คลิกขวาค้าง) และล็อกเป้า (แตะศัตรู)
  /** ตำแหน่ง client px → พิกัดสนาม (จอเกมถูกย่อ/ขยายให้พอดีหน้าต่าง) */
  private toWorld(cx: number, cy: number): { x: number; y: number } {
    const r = this.game.canvas.getBoundingClientRect();
    const v = this.cameras.main.worldView;
    return { x: v.x + ((cx - r.left) / r.width) * v.width, y: v.y + ((cy - r.top) / r.height) * v.height };
  }

  private updateAim(): void {
    const p = this.player;
    this.aiming = aimInput.held || aimInput.on;
    if (this.aiming) {
      const at = this.toWorld(aimInput.x, aimInput.y);
      this.aimAt.x = at.x;
      this.aimAt.y = at.y;
      // เมาส์ทับตัวเอง: คงทิศเดิม
      if (Math.hypot(at.x - p.x, at.y - p.y) > PLAYER_RADIUS) p.aim = Math.atan2(at.y - p.y, at.x - p.x);
    }
    const m = this.marked;
    if (m && (!m.alive || m.id !== this.markedId || (m.x - p.x) ** 2 + (m.y - p.y) ** 2 > MARK.lose ** 2)) this.marked = null;
  }

  private drawAim(): void {
    const m = this.marked;
    if (m && m.hideT <= 0) this.hazards.reticle(m.x, m.y, m.radius + 7);
    if (!this.aiming) return;
    this.hazards.aimLine(this.player.x, this.player.y, this.player.aim);
    const tub = this.aimedTub();
    if (tub) this.hazards.reticle(tub.x, tub.y, tub.radius + 6);
    else this.hazards.reticle(this.aimAt.x, this.aimAt.y, 11);
    // ท่าไม้ตายพร้อมและเล็งได้: วงที่จะลง
    const area = this.actions.aimedArea(this.aimAt);
    if (area) this.hazards.aura(area.x, area.y, area.r, 0x69ffd4, 0.45);
  }

  /** ถังระเบิดใต้ตัวชี้ (เล็งเองอยู่เท่านั้น) */
  private aimedTub(): Enemy | null {
    const { x, y } = this.aimAt;
    let best: Enemy | null = null;
    let bd = Infinity;
    for (const e of this.terrain.props(x, y, TUB_SNAP, 'barrel')) {
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d < bd) [bd, best] = [d, e];
    }
    return best;
  }

  /** แตะสนาม: ล็อกศัตรูที่ใกล้นิ้วที่สุด (ตัวสำคัญที่ปนอยู่ในฝูงได้เปรียบ) แตะที่ว่าง = ปลดล็อก */
  private markAt(cx: number, cy: number): void {
    const at = this.toWorld(cx, cy);
    let best: Enemy | null = null;
    let bd = MARK.reach;
    for (const e of this.enemies) {
      if (!e.alive || e.hideT > 0 || e.def.kind === 'warden' || (e.def.kind === 'prop' && !e.def.prop?.explode)) continue;
      const key = e.elite || e.def.kind === 'boss' || e.def.kind === 'miniboss' || e.def.heal || e.def.aura || e.def.summon || e.def.guard;
      const d = Math.hypot(e.x - at.x, e.y - at.y) - e.radius - (key ? MARK.favor : 0);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    this.marked = best;
    this.markedId = best?.id ?? 0;
    if (best) sfx('click');
  }

  evaded(): void {
    this.actions.evaded();
  }

  looms(sec: number): boolean {
    const { x, y } = this.player;
    if (this.hazards.looms(x, y, sec) || this.fight.looms(x, y, sec)) return true;
    const hitR = PLAYER_RADIUS + 5;
    for (const b of this.bullets) {
      const [dx, dy] = [x - b.x, y - b.y];
      const v2 = b.vx * b.vx + b.vy * b.vy || 1;
      const k = Math.max(0, Math.min(sec, (dx * b.vx + dy * b.vy) / v2));
      if ((dx - b.vx * k) ** 2 + (dy - b.vy * k) ** 2 < hitR * hitR) return true;
    }
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (e.hideT > 0) {
        if (this.themeAI.looms(e, x, y, sec)) return true;
        continue;
      }
      // กำลังพุ่งชน หรือจะออกตัวทันภายใน sec
      const run = e.state === 2 ? Math.min(sec, e.stateT) : e.state === 1 ? sec - e.stateT : 0;
      if (run <= 0 || !e.def.charge) continue;
      const pad = e.radius + PLAYER_RADIUS;
      const [dx, dy] = [x - e.x, y - e.y];
      const along = dx * e.dirX + dy * e.dirY;
      if (along > 0 && along < e.def.charge.speed * run + pad && Math.abs(dx * e.dirY - dy * e.dirX) < pad) return true;
    }
    return false;
  }

  hurtPlayer(amount: number, by: L, heavy = false): void {
    if (amount <= 0 || this.ended) return;
    if (this.actions.invuln > 0) {
      if (heavy) this.actions.evaded();
      return;
    }
    /** ก่อนหักเกราะ (ความแค้นของบรัมสะสมค่านี้) */
    const raw = amount * this.run.world.taken;
    let dmg = Math.max(1, raw * this.actions.takenMul * (1 - this.summons.shelter) * (1 - armorCut(this.run.stats.armor)));
    if (this.iframes > 0) {
      // เพิ่งโดนตี: กันเฉพาะดาเมจที่เบากว่าหรือเท่ากัน (ยืนในแอ่งพิษเพื่อกันท่าหนักไม่ได้)
      if (dmg <= this.lastDmg) return;
      [dmg, this.lastDmg] = [dmg - this.lastDmg, dmg];
    } else {
      this.iframes = PLAYER_IFRAMES;
      this.lastDmg = dmg;
    }
    if (this.wardUp) {
      this.lastDmg = Infinity;
      this.wardUp = false;
      this.wardT = this.run.fx.ward;
      sfx('block');
      this.fx.ring(this.player.x, this.player.y, 46, 0xc0cbdc, 0.3, this.player);
      return;
    }
    const lost = this.run.soak(dmg);
    this.run.hp -= lost;
    if (lost > 0) this.run.tempo.calm = 0; // โล่เลือดรับไว้หมด = ยังไม่เสีย HP
    this.run.hitsTaken++;
    this.run.streak = 0;
    if (this.run.flair.points >= FLAIR.ranks[0].at) this.popText(this.player.x, this.player.y - 44, t('flairLost'), 0xff706d);
    this.run.endFlair();
    sfx('hurt');
    if (settings.shake) this.cameras.main.shake(120, 0.006);
    this.cameras.main.flash(80, 120, 0, 0, false);
    this.skills.onHurt();
    if (this.run.passive.id === 'hide') this.splashHide();
    if (this.run.passive.id === 'grudge') this.run.grudge = Math.min(GRUDGE.cap, this.run.grudge + raw);
    if (this.run.hp <= 0) {
      this.run.hp = 0;
      this.run.killer = by;
      this.endRun(false);
    }
  }

  /** หนังพิษ (บรัม): โดนตีแล้วพิษกระเซ็นใส่ศัตรูรอบตัว */
  private splashHide(): void {
    const { x, y } = this.player;
    const { level, stats } = this.run;
    this.fx.ring(x, y, HIDE.radius, 0x8be36b, 0.3, this.player);
    for (const e of this.inRadius(x, y, HIDE.radius)) {
      if (e.def.kind !== 'warden' && e.hideT <= 0) this.poison(e, HIDE.stacks, (HIDE.dps + HIDE.perLevel * level) * stats.magicDmg, 'thorns');
    }
  }

  // ═══════════════════════════ spawning ═══════════════════════════
  private updateSpawns(dt: number): void {
    if (this.mode === 'hunt') return this.updateHunt(dt);
    const run = this.run;
    const tier = run.tier;
    const stageTime = this.stageTime;
    const final = run.stage >= STAGES - 1;
    const [lo, hi] = ENDLESS_LOOP;
    const step = Math.floor(this.now / WAVE_STEP);
    // คลื่น: ด่านละ 4 ช่วง (ครบเวลาแล้วค้างที่ช่วงสุดท้ายของด่านจนกว่าบอสปิดด่านจะล้ม)
    const wi = this.cleared
      ? lo + (step % (hi - lo + 1))
      : this.bossUp && final
        ? WAVES.length - 1
        : run.stage * WAVE_STEPS + Math.min(WAVE_STEPS - 1, Math.floor(stageTime / WAVE_STEP));
    const wave = WAVES[wi];
    const key = this.cleared ? 1000 + step : wi;
    if (key !== this.waveKey) {
      this.waveKey = key;
      // ตารางเขียนจำนวนขบวนต่อช่วงไว้ที่สมดุลต้นแบบ — ช่วงสั้นลงจึงหารด้วย PACE (เศษ = โอกาส) ให้ขบวนต่อวินาทีเท่าเดิม
      const want = (wave.squads ?? 0) / PACE;
      const n = Math.floor(want) + (Math.random() < want % 1 ? 1 : 0);
      for (let k = 0; k < n; k++) this.squadAt.push(this.now + ((k + 0.25 + Math.random() * 0.5) * WAVE_STEP) / n);
    }
    const bossFight = !final && !!this.stageBoss?.alive && this.stageBoss.id === this.stageBossId;
    this.spawnAcc +=
      wave.rate * tierMul(tier.spawn, run.stage) * this.director.spawnMul * this.objectives.spawnMul * (this.vault.active ? 0.4 : 1) * this.rules.spawnMul * run.world.spawn * (run.cursed('swarm') ? 1.35 : 1) * (bossFight ? STAGE_BOSS_SPAWN : 1) * dt;
    while (this.spawnAcc >= 1) {
      this.spawnAcc -= 1;
      if (this.enemyCount >= MAX_ENEMIES) {
        this.spawnAcc = 0;
        break;
      }
      this.spawnNormal(wave);
    }
    while (this.squadAt.length && this.now >= this.squadAt[0]) {
      this.squadAt.shift();
      if (!bossFight) this.spawnSquad();
    }

    if (!this.bossUp && !this.cleared && stageTime >= STAGE_LEN) {
      this.bossUp = true;
      const bossHp = this.objectives.done ? GOAL_BOSS_HP : 1;
      if (!final) {
        // บอสปิดด่าน: ล้มแล้วได้ภาชนะวิญญาณ (+1 ช่องสกิล) และเลือกเส้นทางไปด่านถัดไป
        const def = ENEMIES[this.bossPick.id];
        const e = this.spawnBoss(def, bossHp, this.bossPick.trait);
        this.stageBoss = e;
        this.stageBossId = e.id;
        this.setBossTarget(e);
        this.toast(t('minibossIncoming', { name: this.bossName(def, this.bossPick.trait) }), 'warn');
      } else {
        const def = ENEMIES[BOSS_BY_THEME[this.theme.id]];
        this.setBossTarget(this.spawnBoss(def, bossHp, this.bossPick.trait));
        // โหมดไม่สิ้นสุดไม่มีผู้คุมวิญญาณมาบังคับจบรอบ
        if (this.mode !== 'endless') this.wardenTimes.push({ at: this.now + tier.wardenAfterBoss, life: -1 });
        this.toast(t('bossIncoming', { name: this.bossName(def, this.bossPick.trait) }), 'danger');
      }
    }
    // รอให้เหตุการณ์ที่ผู้เล่นกำลังทำจบก่อน ลานสู้บอสจึงไม่กั้นทางไปหามัน
    if (this.cleared && this.now >= this.nextBossAt && !this.director.target && !this.director.dueling) {
      this.nextBossAt = Infinity;
      // บอสของฉากที่ผู้เล่นเลือก (การ์ดเส้นทางบอกชื่อและคุณสมบัติไว้แล้ว)
      const def = ENEMIES[BOSS_BY_THEME[this.theme.id]];
      const trait = this.bossPick.trait ?? this.rollTrait();
      this.bossUp = true;
      this.setBossTarget(this.spawnBoss(def, (1 + ENDLESS_HP_STEP * this.endlessCycle) * (this.objectives.done ? GOAL_BOSS_HP : 1), trait));
      this.toast(t('bossIncoming', { name: this.bossName(def, trait) }), 'danger');
    }
    for (let i = this.wardenTimes.length - 1; i >= 0; i--) {
      const w = this.wardenTimes[i];
      if (this.now < w.at) continue;
      this.wardenTimes.splice(i, 1);
      const def = ENEMIES[WARDEN_ID];
      const e = this.spawnSpecial(def);
      e.life = w.life;
      run.killsBy[WARDEN_ID] = 1; // สมุดบันทึก: นับว่าพบแล้ว
      this.toast(t('wardenIncoming', { name: t(def.name) }), 'danger');
    }
  }

  /** ขบวนฝูง: เกิดพร้อมกันเป็นรูปขบวน แถวหน้าหันเข้าหาผู้เล่น บังแถวหลังและตัวกลางขบวน */
  private spawnSquad(): void {
    const sq = SQUADS[Math.floor(Math.random() * SQUADS.length)];
    const a = Math.random() * Math.PI * 2;
    const cx = this.player.x + Math.cos(a) * (SPAWN_RING + 40);
    const cy = this.player.y + Math.sin(a) * (SPAWN_RING + 40);
    const fx = -Math.cos(a);
    const fy = -Math.sin(a);
    const row = ([id, n]: [string, number], depth: number) => {
      for (let i = 0; i < n; i++) {
        const off = (i - (n - 1) / 2) * 32;
        this.spawnAt(ENEMIES[id], cx + fx * depth - fy * off, cy + fy * depth + fx * off, { quiet: true });
      }
    };
    row(sq.front, 38);
    row(sq.back, -38);
    if (sq.core) this.spawnAt(ENEMIES[sq.core], cx, cy, { quiet: true });
  }

  /** จุดเกิดนอกจอ — ด่าน 2 ขึ้นไป ส่วนหนึ่งมาดักหน้าทางที่ผู้เล่นกำลังเดิน */
  private ringPos(): { x: number; y: number } {
    const ahead = Math.random() < CURVE.ahead[this.run.stage] && Math.hypot(this.pvx, this.pvy) > 60;
    const a = ahead ? Math.atan2(this.pvy, this.pvx) + (Math.random() - 0.5) * 1.5 : Math.random() * Math.PI * 2;
    return { x: this.player.x + Math.cos(a) * SPAWN_RING, y: this.player.y + Math.sin(a) * SPAWN_RING };
  }

  private takeEnemy(def: EnemyDef): Enemy {
    const e = this.enemyPool.pop() ?? new Enemy(this);
    e.idx = this.enemies.length;
    this.enemies.push(e);
    this.countBy[def.id] = (this.countBy[def.id] ?? 0) + 1;
    if (def.kind === 'prop') this.propCount++;
    return e;
  }

  /** ตัวคูณ HP ของศัตรูธรรมดา ณ เวลานี้ (ระดับ × เวลา × ตัวปรับด่าน × รอบของโหมดไม่สิ้นสุด) */
  private hpScale(): number {
    return tierMul(this.run.tier.hp, this.run.stage) * CURVE.hp[this.run.stage] * (1 + (HP_GROWTH_PER_MIN * this.now) / 60) * (1 + ENDLESS_HP_STEP * this.endlessCycle) * this.run.world.enemyHp;
  }

  private spawnNormal(wave: WaveDef): void {
    const { foe, bias } = this.theme;
    const weigh = (k: string, w: number) => w * (bias[k] ?? 1);
    let total = 0;
    for (const [k, w] of Object.entries(wave.weights)) total += weigh(k, w);
    let r = Math.random() * total;
    let id = 'zombie';
    for (const [k, w] of Object.entries(wave.weights)) {
      r -= weigh(k, w);
      if (r <= 0) {
        id = k;
        break;
      }
    }
    // ศัตรูประจำฉาก: แทนที่ศัตรูทั่วไปตามสัดส่วน (ด่าน 1 เริ่มช่วงคลื่นที่ 2)
    const foeOn = this.run.stage > 0 || this.stageTime >= WAVE_STEP;
    if (foeOn && (this.countBy[foe.id] ?? 0) < CAPS[foe.id] && Math.random() < foe.share * this.rules.foeMul) id = foe.id;
    if ((this.countBy[id] ?? 0) >= (CAPS[id] ?? Infinity)) id = 'skeleton';
    const elite = Math.random() < wave.elite * CURVE.worth[this.run.stage] * (this.run.cursed('elites') ? 3 : 1) * this.run.world.elite;
    const def = ENEMIES[id];
    // ผุดจากดินใกล้ผู้เล่น (มีวงเตือน): ฝูงที่เดินมาจากขอบจอถูกกวาดก่อนถึงตัว จึงต้องมีบางส่วนที่บังคับให้ขยับ
    if (!elite && !def.fly && (!def.ai || def.ai === 'charger') && !this.duel && Math.random() < (wave.rise ?? CURVE.rise[this.run.stage])) {
      this.spawnRise(def, wave.rise ? OPENING.dist : RISE_DIST);
      return;
    }
    const { x, y } = this.ringPos();
    this.spawnAt(def, x, y, { elite, quiet: true });
  }

  /** ผุดจากดินรอบจุดที่ผู้เล่นกำลังจะไปถึง (มีวงเตือนก่อน) */
  private spawnRise(def: EnemyDef, dist: readonly [number, number]): void {
    const c = this.lead(0.8);
    const a = Math.random() * Math.PI * 2;
    const d = dist[0] + Math.random() * (dist[1] - dist[0]);
    const at = this.terrain.free(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, def.radius);
    this.fight.confine(at, def.radius);
    const e = this.spawnAt(def, at.x, at.y, { quiet: true });
    if (e) this.themeAI.rise(e);
  }

  private rollTrait(): BossTrait {
    return TRAIT_IDS[Math.floor(this.rng() * TRAIT_IDS.length)];
  }

  private bossName(def: EnemyDef, trait?: BossTrait): string {
    return trait ? `${t(def.name)} · ${t(BOSS_TRAITS[trait].name)} (${t(BOSS_TRAITS[trait].desc)})` : t(def.name);
  }

  /** บอสเกิดในลาน แล้วลานปิด */
  private spawnBoss(def: EnemyDef, hpMul: number, trait?: BossTrait): Enemy {
    const { x, y } = this.fight.spot();
    const e = this.spawnAt(def, x, y, { hpMul: hpMul * CURVE.bossHp[this.run.stage] })!;
    e.trait = trait ?? null;
    this.fight.begin(e);
    // ยังไม่เคยทำให้บอสเสียหลัก: บอกวิธีหลังข้อความชื่อบอส
    if (!save.stats.breaks && !this.run.breaks && !this.run.bossLog.length) this.delay(3, () => this.fight.on && this.toast(t('poiseHint'), 'info'));
    return e;
  }

  spawnAt(def: EnemyDef, x: number, y: number, opts: SpawnOpts = {}): Enemy | null {
    const tier = this.run.tier;
    if (def.kind === 'prop') {
      // ของในฉาก: ไม่นับรวมกับจำนวนศัตรู แข็งขึ้นตามด่านเล็กน้อยเพื่อไม่ให้พังเองทันทีช่วงท้ายรอบ
      const e = this.takeEnemy(def);
      e.spawn(def, x, y, def.hp * (1 + 0.6 * this.run.stage) * Math.sqrt(tier.hp), def.damage * this.dmgScale, 0, false, 0xffffff);
      return e;
    }
    const normal = def.kind === 'normal';
    if (normal && this.enemyCount >= MAX_ENEMIES) return null;
    const elite = !!opts.elite;
    let affix: Affix | null = null;
    if (elite && (this.run.cursed('elites') || Math.random() < 0.5)) affix = AFFIX_IDS[Math.floor(Math.random() * AFFIX_IDS.length)];
    const hp = def.hp * (normal ? this.hpScale() * (elite ? 8 : 1) : tierMul(tier.hp, this.run.stage)) * (opts.hpMul ?? 1);
    const quick = tierMul(tier.speed, this.run.stage);
    let speed = def.speed;
    if (normal) speed *= quick * (0.9 + Math.random() * 0.2) * (affix === 'swift' ? 1.45 : 1);
    else if (def.kind !== 'warden') speed *= quick;
    const e = this.takeEnemy(def);
    e.spawn(def, x, y, hp, def.damage * (normal ? this.dmgScale : tierMul(tier.dmg, this.run.stage) * CURVE.bossDmg[this.run.stage]), speed, elite, this.theme.enemyTint, affix);
    if (!opts.quiet) {
      sfx('boss');
      if (settings.shake) this.cameras.main.shake(300, 0.004);
    }
    return e;
  }

  private spawnSpecial(def: EnemyDef, hpMul = 1): Enemy {
    const { x, y } = this.ringPos();
    return this.spawnAt(def, x, y, { hpMul })!;
  }

  /** แถบ HP บนจอ: บอสใหญ่มาก่อนมินิบอสเสมอ */
  private setBossTarget(e: Enemy): void {
    const cur = this.bossTarget;
    if (cur && cur.alive && cur.def.kind === 'boss' && e.def.kind !== 'boss') return;
    this.bossTarget = e;
  }

  private removeEnemy(e: Enemy): void {
    e.kill();
    this.countBy[e.def.id] = Math.max(0, (this.countBy[e.def.id] ?? 1) - 1);
    if (e.def.kind === 'prop') this.propCount--;
    const last = this.enemies.pop()!;
    if (last !== e) {
      this.enemies[e.idx] = last;
      last.idx = e.idx;
    }
    this.enemyPool.push(e);
  }

  despawn(e: Enemy): void {
    if (e.alive) this.removeEnemy(e);
  }

  // ═══════════════════════════ enemies ═══════════════════════════
  private updateEnemies(dt: number): void {
    const px = this.player.x;
    const py = this.player.y;
    const now = this.now;
    const run = this.run;
    const hz = this.hazards;
    const knockDecay = Math.min(1, dt * 8);
    const speedMul = this.director.speedMul * run.world.enemySpeed * (run.cursed('haste') ? 1.18 : 1);
    const drum = ENEMIES.drummer.aura!;
    let frost = 0;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const def = e.def;
      // ของในฉาก: ไม่เดิน ไม่ตี — แค่กะพริบเมื่อโดน
      if (def.kind === 'prop') {
        if (e.slideT > 0 && this.slideTub(e, dt)) continue;
        if (e.flash > 0) e.flash -= dt;
        const key = e.flash > 0 ? 1 : 0;
        if (key !== e.tintKey) {
          e.tintKey = key;
          if (key) e.sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
          else e.sprite.setTintMode(Phaser.TintModes.MULTIPLY).setTint(e.baseTint);
        }
        continue;
      }
      if (e.life > 0) {
        e.life -= dt;
        if (e.life <= 0) {
          this.fx.burst(e.x, e.y, 0x222222, 20);
          if (def.id === 'mimic') this.toast(t('evMimicGone'), 'info');
          this.removeEnemy(e);
          continue;
        }
      }
      // มุดดิน / นอนรอลุก: ข้ามทุกอย่างของตัวนี้
      if (e.hideT > 0) {
        this.themeAI.hidden(e, dt);
        e.sprite.setPosition(e.x, e.y);
        continue;
      }
      if (e.hexT > 0 && (e.hexT -= dt) <= 0) e.hex = 0;
      if (e.slowT > 0 && (e.slowT -= dt) <= 0) e.slow = 0;
      if (e.vulnT > 0 && (e.vulnT -= dt) <= 0) e.vuln = 0;
      if (e.chillT > 0) e.chillT -= dt;
      if (e.shockT > 0) e.shockT -= dt;
      if (e.rimeT > 0) e.rimeT -= dt;
      if (e.stunT > 0) e.stunT -= dt;
      if (e.buffT > 0) e.buffT -= dt;
      // ดาเมจต่อเนื่อง (เผาไหม้ + พิษ) ทุกครึ่งวินาที
      if (e.burnT > 0 || e.poisonT > 0) {
        e.dotAcc += dt;
        if (e.dotAcc >= 0.5) {
          e.dotAcc -= 0.5;
          if (e.burnT > 0) this.rawDamage(e, e.burnDps * 0.5, e.burnSrc);
          if (e.poisonT > 0) this.rawDamage(e, e.poisonDps * e.poison * 0.5 * (e.rimeT > 0 ? this.rimeMul(e) : 1), e.poisonSrc);
          if (!e.alive) continue;
        }
        if (e.burnT > 0 && (e.burnT -= dt) <= 0) e.burnDps = 0;
        if (e.poisonT > 0 && (e.poisonT -= dt) <= 0) e.poison = e.poisonDps = 0;
      }

      let dx = px - e.x;
      let dy = py - e.y;
      const d = Math.hypot(dx, dy) || 1;

      // ศัตรูธรรมดาที่หลุดไกล → ย้ายมาเกิดใหม่ด้านหน้า (ตัวที่มีอายุจำกัด เช่นหีบเดินได้ ปล่อยให้หนีไป)
      if (d > DESPAWN_DIST && def.kind === 'normal' && e.life < 0 && !e.bounty) {
        const pos = this.ringPos();
        e.x = pos.x;
        e.y = pos.y;
        continue;
      }

      dx /= d;
      dy /= d;
      const boss = def.kind !== 'normal';
      const buffed = e.buffT > 0;
      const slow = this.slowOf(e);
      const sp = e.stunT > 0 ? 0 : e.speed * speedMul * (1 - slow) * (buffed ? drum.speed : 1);
      let vx = dx * sp;
      let vy = dy * sp;
      let contact = e.damage * (buffed ? drum.dmg : 1) * this.themeAI.dmgOf(e);

      // ── คุณสมบัติอีลิต
      if (e.affix) {
        switch (e.affix) {
          case 'regen':
            if (now - e.lastHit > 2 && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.08 * dt);
            break;
          case 'warded':
            if (e.wardHp < e.wardMax && now - e.lastHit > 4) e.wardHp = e.wardMax;
            if (e.wardHp > 0) hz.aura(e.x, e.y, e.radius + 7, 0xfee761, 0.4 + 0.5 * (e.wardHp / e.wardMax));
            break;
          case 'frostbound':
            hz.aura(e.x, e.y, FROSTBOUND_RADIUS, 0xa8dcff, 0.35);
            if (d < FROSTBOUND_RADIUS) frost = 0.3;
            break;
          case 'caller':
            if ((e.attackT += dt) >= 6 && d < 700 && e.state === 0 && e.stunT <= 0) {
              e.attackT = 0;
              e.startCast('call');
            }
            break;
        }
      }
      if (def.guard && e.stunT <= 0 && d < 760) hz.shield(e.x, e.y, e.radius, Math.atan2(dy, dx));

      if (def.phases) {
        this.bossAI.update(e, dt, d);
        const k = this.bossAI.speedOf(e);
        vx *= k;
        vy *= k;
      }

      if (this.fight.isDown(e)) contact = 0; // เสียหลักอยู่: เข้าไปสวนประชิดได้
      if (e.castKind) {
        vx = vy = 0;
        this.updateCast(e, dt);
      } else if (e.state !== 0) {
        // ตั้งท่า → พุ่งตามเส้นที่ล็อกไว้ → พัก (อัศวินคลั่งและบอส)
        const c = def.charge!;
        if (e.stunT > 0 && e.state === 1 && !def.phases) {
          e.state = 0;
          e.aiT = 1;
        } else {
          e.stateT -= dt;
          if (e.state === 1) {
            vx = vy = 0;
            // บอสเล็งตามช่วงแรกของการตั้งท่า แล้วล็อกทิศก่อนพุ่ง
            if (def.phases && e.stateT > c.windup * 0.42) {
              const to = this.lead(0.35);
              const a = Math.atan2(to.y - e.y, to.x - e.x);
              e.dirX = Math.cos(a);
              e.dirY = Math.sin(a);
            }
            const reach = c.speed * c.time;
            hz.line(e.x, e.y, e.x + e.dirX * reach, e.y + e.dirY * reach, e.radius * 2, 1 - e.stateT / c.windup);
            if (e.stateT <= 0) {
              e.state = 2;
              e.stateT = c.time;
              e.rammed = 0;
            }
          } else if (e.state === 2) {
            vx = e.dirX * c.speed;
            vy = e.dirY * c.speed;
            contact *= 1.5;
            if (c.ram) this.trample(e);
            if (e.stateT <= 0) {
              e.state = 3;
              e.stateT = c.rest;
            }
          } else {
            vx *= 0.25;
            vy *= 0.25;
            if (e.stateT <= 0 && e.combo > 0) {
              e.combo--;
              e.state = 1;
              e.stateT = c.windup * 0.85;
            } else if (e.stateT <= 0) {
              e.state = 0;
              e.aiT = 1.5 + Math.random();
            }
          }
        }
      } else if (def.ai === 'charger') {
        const c = def.charge!;
        if ((e.aiT -= dt) <= 0 && d < c.range && d > 70 && sp > 0) {
          e.state = 1;
          e.stateT = c.windup;
          // ด่าน 2 ขึ้นไป: พุ่งดักทางที่ผู้เล่นกำลังเดิน
          const to = this.lead(run.stage > 0 ? c.windup * 0.6 + d / c.speed : 0);
          const a = Math.atan2(to.y - e.y, to.x - e.x);
          e.dirX = Math.cos(a);
          e.dirY = Math.sin(a);
        }
      } else if (def.ai === 'shooter' || def.ai === 'summoner' || def.ai === 'healer' || def.ai === 'buffer' || def.ai === 'lantern') {
        // ยืนรักษาระยะ: ถอยเมื่อผู้เล่นเข้าใกล้ เดินวนเมื่ออยู่ในระยะ
        const range = def.range ?? 250;
        if (d < range - 50) {
          vx = -dx * sp * 0.8;
          vy = -dy * sp * 0.8;
        } else if (d < range + 30) {
          const side = (e.id % 2 ? 1 : -1) * sp * 0.6;
          vx = -dy * side;
          vy = dx * side;
        }
        if (def.heal) hz.aura(e.x, e.y, def.heal.radius, 0x8be36b, 0.3);
        if (def.aura) hz.aura(e.x, e.y, def.aura.radius, 0xff9a5a, 0.3);
        if ((e.aiT -= dt) <= 0 && e.stunT <= 0) {
          if (def.shot) {
            if (d < range + 140) {
              const to = this.lead(run.stage > 0 ? (d / def.shot.speed) * 0.7 : 0);
              this.shoot(e.x, e.y, Math.atan2(to.y - e.y, to.x - e.x), def.shot.speed, e.damage, def.name);
              e.aiT = def.shot.every;
            } else e.aiT = 0.4;
          } else if (def.lob) {
            e.aiT = 0.4;
            if (d < range + 160) {
              const { every, r, delay } = def.lob;
              const to = this.lead(delay * 0.9);
              hz.add({ x: to.x, y: to.y, r, delay, dmg: e.damage, by: def.name, clash: CLASH.bone });
              this.fx.burst(e.x, e.y - 10, 0xc0cbdc, 4);
              e.aiT = every;
            }
          } else if (def.summon) {
            if (d < 720) e.startCast('summon');
            else e.aiT = 1;
          } else if (def.heal) {
            // ตัวฮีล: ร่ายเมื่อมีพวกในวงที่เจ็บอยู่เท่านั้น
            if (this.hurtNear(e, def.heal.radius).length) e.startCast('heal');
            else e.aiT = 0.4;
          } else if (def.aura) {
            // ตัวบัฟ: ต่ออายุบัฟให้พวกในวงทุกครึ่งวินาที
            e.aiT = 0.5;
            for (const o of this.grid.query(e.x, e.y, def.aura.radius, this.buf)) {
              if (!o.alive || o === e || o.def.kind !== 'normal' || o.def.aura) continue;
              if ((o.x - e.x) ** 2 + (o.y - e.y) ** 2 <= def.aura.radius ** 2) o.buffT = 0.8;
            }
          }
        }
      } else if (def.ai === 'burrow' || def.ai === 'leech' || def.ai === 'burner' || def.ai === 'stalker' || def.ai === 'egg') {
        this.themeAI.move(e, dt, dx, dy, d, sp);
        vx = this.themeAI.vx;
        vy = this.themeAI.vy;
        if (e.hideT > 0 || !e.alive) continue; // เพิ่งมุดดิน/หายตัว หรือไข่ฟักในเฟรมนี้
      } else if (def.ai === 'flee') {
        // หนีเมื่อผู้เล่นเข้าใกล้ หยุดรอเมื่ออยู่ไกล — ไล่ทันได้ถ้าตั้งใจไล่
        const k = d > 520 ? 0 : -1;
        const z = Math.sin(now * 5 + e.phase) * sp * 0.5;
        vx = dx * sp * k + -dy * z * (k ? 1 : 0);
        vy = dy * sp * k + dx * z * (k ? 1 : 0);
      } else if (def.move === 'zigzag') {
        const z = Math.sin(now * 6 + e.phase) * sp * 0.7;
        vx += -dy * z;
        vy += dx * z;
      } else if (def.move === 'wobble') {
        const z = Math.sin(now * 2 + e.phase) * sp * 0.45;
        vx += -dy * z;
        vy += dx * z;
      }

      // แยกตัวไม่ให้ซ้อนกัน (ทำสลับเฟรมเพื่อประหยัด) — ของในฉากให้ระบบภูมิประเทศจัดการ
      if (!boss && e.state !== 2 && (this.frame + i) % 2 === 0) {
        const near = this.grid.query(e.x, e.y, e.radius * 2, this.buf);
        let sx = 0;
        let sy = 0;
        for (let j = 0; j < near.length; j++) {
          const o = near[j];
          if (o === e || !o.alive || o.def.kind === 'prop') continue;
          const ox = e.x - o.x;
          const oy = e.y - o.y;
          const min = e.radius + o.radius;
          const d2 = ox * ox + oy * oy;
          if (d2 > 0.01 && d2 < min * min) {
            const od = Math.sqrt(d2);
            const push = (min - od) / od;
            sx += ox * push;
            sy += oy * push;
          }
        }
        vx += sx * 6;
        vy += sy * 6;
      }

      e.x += (vx + e.kx) * dt;
      e.y += (vy + e.ky) * dt;
      e.kx -= e.kx * knockDecay;
      e.ky -= e.ky * knockDecay;

      // สิ่งกีดขวาง: ศัตรูเดินดินต้องอ้อม (ไถลตามผิว) ตัวบินและบอสข้ามได้ — อัศวินที่พุ่งชนเสาจะมึน
      if (!boss && !def.fly && this.terrain.resolve(e, e.radius * 0.8, (e.id % 2 ? 1 : -1) * Math.max(20, sp) * dt * 0.9) && e.state === 2) {
        e.state = 3;
        e.stateT = def.charge!.rest + 0.5;
        e.stunT = Math.max(e.stunT, 0.9);
        this.fx.burst(e.x, e.y, 0xc0cbdc, 8);
      }

      if (contact > 0 && d < e.radius + PLAYER_RADIUS) this.hurtPlayer(contact, def.name, e.state === 2);

      e.sprite.setPosition(e.x, e.y).setFlipX(def.ai === 'flee' ? dx > 0 : dx < 0);
      if (e.flash > 0) e.flash -= dt;
      const key =
        e.flash > 0 ? 1
        : e.marked ? 2
        : e.stunT > 0 ? 4
        : e.burnT > 0 ? 5
        : e.poisonT > 0 ? 6
        : e.chillT > 0 ? 7
        : e.shockT > 0 ? 8
        : e.hex > 0 ? 3
        : buffed ? 9
        : 0;
      if (key !== e.tintKey) {
        e.tintKey = key;
        // บอสโดนตีถี่มาก → ใช้กะพริบแดงอ่อนแทนการเติมสีขาวทั้งตัว
        if (key === 1 && !boss) e.sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
        else if (key === 1) e.sprite.setTintMode(Phaser.TintModes.MULTIPLY).setTint(0xff9a9a);
        else {
          const tint =
            key === 2 ? 0xff6a6a
            : key === 3 ? 0xc49bff
            : key === 4 ? STATUS_TINT.stun
            : key === 5 ? STATUS_TINT.fire
            : key === 6 ? STATUS_TINT.poison
            : key === 7 ? STATUS_TINT.frost
            : key === 8 ? STATUS_TINT.shock
            : key === 9 ? BUFF_TINT
            : e.baseTint;
          e.sprite.setTintMode(Phaser.TintModes.MULTIPLY).setTint(tint);
        }
      }
    }
    this.frostSlow = frost;
  }

  // ═══════════════════════════ ท่าร่ายที่ขัดจังหวะได้ / ถังที่เตะได้ ═══════════════════════════
  /** พวกที่เลือดไม่เต็มในรัศมี r (ไม่รวมบอส) */
  private hurtNear(e: Enemy, r: number): Enemy[] {
    return this.grid.query(e.x, e.y, r, this.buf).filter((o) => o.alive && o.def.kind === 'normal' && o.hp < o.maxHp && (o.x - e.x) ** 2 + (o.y - e.y) ** 2 <= r * r);
  }

  /** กำลังร่าย: ยืนนิ่ง มีวงบอกจังหวะ ถูกทำให้หยุดนิ่งก่อนครบเวลา = ท่าหลุด (บอสต้องพุ่งชนหรือใช้ท่าไม้ตาย) */
  private updateCast(e: Enemy, dt: number): void {
    const kind = e.castKind;
    if (!kind) return;
    if (e.stunT > 0) {
      if (e.def.kind === 'normal') this.interrupt(e, false);
      return;
    }
    e.castT += dt;
    if (e.castF < 1) {
      this.hazards.circle(e.x, e.y, e.radius + 16, e.castF, CAST.color[kind], true);
      return;
    }
    const { x, y, def } = e;
    e.castKind = '';
    const spawn = (id: string, n: number, wide: number) => {
      this.fx.ring(x, y, 60, CAST.color[kind], 0.35);
      for (let i = 0; i < n; i++) this.spawnAt(ENEMIES[id], x + (Math.random() - 0.5) * wide, y + (Math.random() - 0.5) * wide, { quiet: true });
    };
    // เวลาร่ายรวมอยู่ในจังหวะเดิมของตัวนั้น (ปล่อยให้ร่ายจบทุกครั้ง = ถี่เท่าเดิม)
    if (kind === 'boss') this.bossAI.summon(e);
    else if (kind === 'call') spawn(CAPS[def.id] ? 'skeleton' : def.id, 2, 60);
    else if (kind === 'summon') {
      e.aiT = def.summon!.every - CAST.time.summon;
      spawn(def.summon!.id, def.summon!.count, 70);
    } else {
      const { every, radius, pct } = def.heal!;
      e.aiT = every - CAST.time.heal;
      for (const o of this.hurtNear(e, radius)) o.hp = Math.min(o.maxHp, o.hp + o.maxHp * pct);
      this.fx.ring(x, y, radius, CAST.color.heal, 0.4);
    }
  }

  interrupt(e: Enemy, played: boolean): boolean {
    const kind = e.castKind;
    if (!e.alive || !kind) return false;
    const boss = e.def.kind !== 'normal';
    e.castKind = '';
    if (kind === 'heal') e.aiT = e.def.heal!.every;
    else if (kind === 'summon') e.aiT = e.def.summon!.every;
    e.stunT = Math.max(e.stunT, boss ? CAST.bossStun : CAST.stun);
    e.vuln = Math.max(e.vuln, CAST.vuln);
    e.vulnT = Math.max(e.vulnT, CAST.open);
    this.fx.ring(e.x, e.y, e.radius + 26, 0xfee761, 0.3);
    this.popText(e.x, e.y - e.radius - 14, t('interrupted'), 0xfee761);
    sfx('block');
    if (played) {
      this.run.interrupts++;
      this.flair('interrupt');
      this.fight.rattle('interrupt');
    }
    return true;
  }

  clash(e: Enemy, x: number, y: number, c: Clash): boolean {
    if (!e.alive || e.def.kind !== 'normal' || e.hideT > 0 || this.now < (e.hitCd.get('clash') ?? 0)) return false;
    e.hitCd.set('clash', this.now + CLASH.every);
    if (e.affix !== 'armored') {
      const d = Math.hypot(e.x - x, e.y - y) || 1;
      e.kx += ((e.x - x) / d) * c.knock;
      e.ky += ((e.y - y) / d) * c.knock;
    }
    this.rawDamage(e, e.maxHp * (e.elite ? c.elite : c.pct), 'clash');
    return true;
  }

  /** อัศวินคลั่งพุ่งทะลุพวกเดียวกัน — เรียกจากกลางลูปศัตรู จึงลงดาเมจเฟรมถัดไป */
  private trample(e: Enemy): void {
    const { x, y } = e;
    for (const o of this.inRadius(x, y, e.radius + 6)) {
      if (o === e || o.def.kind !== 'normal' || this.now < (o.hitCd.get('clash') ?? 0)) continue;
      const { id } = o;
      this.delay(0, () => {
        if (o.id !== id || !this.clash(o, x, y, CLASH.lunge)) return;
        if (++e.rammed === CLASH.shout) this.popText(o.x, o.y - 18, t('clash'), 0xfeae34);
      });
    }
  }

  flair(id: FlairId): void {
    const run = this.run;
    const rank = run.addFlair(id);
    if (!rank) return;
    const r = FLAIR.ranks[rank - 1];
    const n = run.addCoins(r.coins);
    this.popText(this.player.x, this.player.y - 44, t('flairUp', { r: r.id, n }), 0xfeae34);
    sfx('levelup');
  }

  kick(e: Enemy, dx: number, dy: number): void {
    if (!e.alive || e.kicked) return;
    this.terrain.onPropKilled(e); // เลิกกันทาง และไม่วางถังใบเดิมซ้ำที่เก่า
    e.kicked = true;
    e.slideT = KICK.time;
    e.kx = dx * KICK.speed;
    e.ky = dy * KICK.speed;
    this.fx.burst(e.x, e.y, 0xc0cbdc, 6);
    sfx('block');
  }

  /** ถังที่ถูกเตะ: ไถลจนชนศัตรู สิ่งกีดขวาง ขอบลานบอส หรือหมดระยะ — คืน true ถ้าระเบิดแล้ว */
  private slideTub(e: Enemy, dt: number): boolean {
    e.slideT -= dt;
    e.x += e.kx * dt;
    e.y += e.ky * dt;
    e.sprite.setPosition(e.x, e.y).setAngle(e.sprite.angle + (e.kx < 0 ? -900 : 900) * dt);
    const hit =
      e.slideT <= 0 || this.fight.confine(e, e.radius) || this.terrain.blocked(e.x, e.y, e.radius - 4) || this.inRadius(e.x, e.y, e.radius).some((o) => o !== e && o.def.kind !== 'prop');
    if (hit) {
      if (this.inRadius(e.x, e.y, e.def.prop?.explode ?? 0).some((o) => o.def.kind !== 'prop')) this.flair('kick');
      this.breakProp(e, KICK.fuse);
    }
    return hit;
  }

  shoot(x: number, y: number, angle: number, speed: number, damage: number, by: L): void {
    if (this.bullets.length >= MAX_BULLETS) return;
    const bl = this.bulletPool.pop() ?? new EnemyBullet(this);
    bl.fire(x, y, angle, speed, damage, by);
    this.bullets.push(bl);
  }

  cutBullets(x: number, y: number, r: number): number {
    let n = 0;
    for (const b of this.bullets) {
      if (b.life <= 0 || (b.x - x) ** 2 + (b.y - y) ** 2 > r * r) continue;
      b.life = 0; // updateBullets เก็บในเฟรมนี้
      this.fx.burst(b.x, b.y, 0xffd0d4, 3);
      n++;
    }
    return n;
  }

  private rebuildGrid(): void {
    this.grid.clear();
    for (const e of this.enemies) if (e.hideT <= 0) this.grid.insert(e);
  }

  // ═══════════════════════════ World API ═══════════════════════════
  // หมายเหตุ: ใช้ bufQ แยกจาก buf — damage() เรียก inRadius ได้ (ปฏิกิริยาธาตุ) ขณะที่ลูปกระสุนยังวน buf อยู่
  nearest(x: number, y: number, r: number, n: number): Enemy[] {
    const list = this.grid.query(x, y, r, this.bufQ);
    const r2 = r * r;
    const out: { e: Enemy; d: number }[] = [];
    for (const e of list) {
      if (!e.alive || e.def.kind === 'warden' || e.def.kind === 'prop') continue;
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d <= r2) out.push({ e, d });
    }
    out.sort((a, b) => a.d - b.d);
    return out.slice(0, n).map((o) => o.e);
  }

  targets(r: number, n: number): Enemy[] {
    const p = this.player;
    if (this.aiming) {
      const { x, y } = this.aimAt;
      const d2 = (e: Enemy) => (e.x - x) ** 2 + (e.y - y) ** 2;
      const list = this.nearest(p.x, p.y, r, Infinity);
      const tub = this.aimedTub();
      if (tub && (tub.x - p.x) ** 2 + (tub.y - p.y) ** 2 <= r * r) list.push(tub);
      return list.sort((a, b) => d2(a) - d2(b)).slice(0, n);
    }
    const near = this.nearest(p.x, p.y, r, n);
    const m = this.marked;
    if (!m || m.hideT > 0 || (m.x - p.x) ** 2 + (m.y - p.y) ** 2 > (r + m.radius) ** 2) return near;
    const rest = near.filter((e) => e !== m);
    return Array.from({ length: n }, (_, i) => (i % 2 ? (rest.shift() ?? m) : m));
  }

  inRadius(x: number, y: number, r: number): Enemy[] {
    const list = this.grid.query(x, y, r + 40, this.bufQ);
    const out: Enemy[] = [];
    for (const e of list) {
      if (!e.alive) continue;
      const rr = r + e.radius;
      if ((e.x - x) ** 2 + (e.y - y) ** 2 <= rr * rr) out.push(e);
    }
    return out;
  }

  private visible(r = Infinity): Enemy[] {
    const v = this.cameras.main.worldView;
    const { x, y } = this.player;
    return this.enemies.filter((e) => e.alive && (e.x - x) ** 2 + (e.y - y) ** 2 <= r * r && e.hideT <= 0 && e.def.kind !== 'warden' && e.def.kind !== 'prop' && v.contains(e.x, e.y));
  }

  randomVisible(n: number, r?: number): Enemy[] {
    const vis = this.visible(r);
    Phaser.Utils.Array.Shuffle(vis);
    return vis.slice(0, n);
  }

  strongestVisible(n: number, r?: number): Enemy[] {
    return this.visible(r)
      .sort((a, b) => b.hp - a.hp)
      .slice(0, n);
  }

  fire(spec: ProjectileSpec): Projectile {
    const p = this.projPool.pop() ?? new Projectile(this);
    if (spec.mode === 'boomerang') spec.life = 5 + (spec.linger ?? 0); // กลับมาหาผู้เล่นเสมอ (กันค้างด้วยอายุ)
    p.fire(spec);
    this.projectiles.push(p);
    return p;
  }

  /** ธาตุของสกิล/ท่าไม้ตาย (กิ่งกลายพันธุ์เปลี่ยนธาตุของสกิลได้) */
  private skillElement(skillId: string, own: OwnedSkill | undefined): Element | undefined {
    if (own) return this.run.hitElementOf(own);
    return SKILL_MAP[skillId]?.element ?? (skillId === ULT_FIRE || skillId === SCORCH ? 'fire' : skillId === ULT_FROST ? 'frost' : skillId === ULT_POISON ? 'poison' : undefined);
  }

  /**
   * ทหารโล่: สกิลสายยิงที่มาจากด้านหน้าโดนโล่ (โล่หันเข้าหาผู้เล่นเสมอ และตกเมื่อถูกทำให้หยุดนิ่ง)
   * เคียวขากลับ ดวงไฟที่อ้อมมา สกิลพื้นที่ และลูกสมุน ไม่โดนกัน
   */
  private guarded(e: Enemy, skillId: string, fromX?: number, fromY?: number): boolean {
    if (!e.def.guard || fromX === undefined || fromY === undefined || e.stunT > 0) return false;
    if (SKILL_MAP[skillId]?.kind !== 'projectile') return false;
    const fx = this.player.x - e.x;
    const fy = this.player.y - e.y;
    const ax = fromX - e.x;
    const ay = fromY - e.y;
    return (fx * ax + fy * ay) / ((Math.hypot(fx, fy) || 1) * (Math.hypot(ax, ay) || 1)) > 0.5;
  }

  /** หัก HP จริง: ม่านกั้นของอีลิตรับแทนก่อน — คืนดาเมจที่เข้า HP */
  private hit(e: Enemy, dmg: number, src?: string): number {
    e.lastHit = this.now;
    if (e.gate === 'adds') return 0; // ผู้คุ้มกันยังอยู่: บอสไม่รับดาเมจ
    let done = 0;
    if (e.wardHp > 0) {
      const a = Math.min(e.wardHp, dmg);
      e.wardHp -= a;
      dmg -= a;
      done = a;
      if (e.wardHp <= 0) this.fx.ring(e.x, e.y, e.radius + 22, 0xfee761, 0.25);
    }
    // บอส: HP ลดข้ามเฟสไม่ได้ ทุกเฟสจึงได้ใช้ท่าของมัน
    const next = e.def.phases?.[e.phaseIdx + 1];
    if (next?.gate) dmg = Math.min(dmg, Math.max(0, e.hp - next.below * e.maxHp));
    // สรุปผล: นับเฉพาะเลือด (และม่าน) ที่หายไปจริง ไม่นับส่วนที่ตีเกิน
    if (src && e.def.kind !== 'prop') this.run.addDealt(src, done + Math.max(0, Math.min(dmg, e.hp)));
    e.hp -= dmg;
    if (this.fight.bleeds(e)) {
      const q = this.terrain.free(e.x, e.y + e.radius, 14);
      this.dropVial(q.x, q.y);
    }
    return dmg;
  }

  damage(e: Enemy, base: number, dtype: DamageType, skillId: string, knock = 0, fromX?: number, fromY?: number): void {
    if (!e.alive || e.hideT > 0 || e.def.kind === 'warden') return;
    const run = this.run;
    const st = run.stats;
    let dmg = base * (dtype === 'phys' ? st.physDmg : st.magicDmg) * run.hoardMul * (1 + run.tempoBonus + run.cloakBonus);
    // ของในฉาก: ไม่มีคริ ธาตุ หรือสถานะ
    if (e.def.kind === 'prop') {
      e.hp -= dmg;
      e.flash = 0.07;
      if (e.hp <= 0) this.killEnemy(e);
      return;
    }
    const passive = run.passive.id;
    const own = run.getSkill(skillId);
    const f = own?.flags;
    const boss = e.def.kind !== 'normal';
    if (dtype === 'phys' && e.hex > 0) dmg *= 1 + (passive === 'contagion' ? CONTAGION.perStack : HEX_PER_STACK) * e.hex;
    if (e.shockT > 0) dmg *= 1 + (run.reso.shock ? RESO.shockAmp : SHOCK_AMP);
    if (e.vulnT > 0) dmg *= 1 + e.vuln;
    if (this.rules.inLight(e.x, e.y)) dmg *= LIGHT_AMP;
    if (e.affix === 'armored') dmg *= 0.5;
    if (f?.execute && e.hp < e.maxHp * 0.3) dmg *= 1 + f.execute;
    if (f?.bossDmg && (boss || e.elite)) dmg *= 1 + f.bossDmg;
    if (f?.shatter && (e.chillT > 0 || e.slowT > 0 || e.stunT > 0)) dmg *= 1 + f.shatter;
    if (f?.near) dmg *= Math.hypot(e.x - this.player.x, e.y - this.player.y) - e.radius <= NEAR_STAMP.r ? 1 + f.near : 1 - NEAR_STAMP.far;
    const blocked = this.guarded(e, skillId, fromX, fromY);
    if (blocked) dmg *= 0.25;

    let crit = this.actions.focusT > 0 || Math.random() < st.critChance + (f?.crit ?? 0);
    let critMult = st.critMult;
    if (e.marked) {
      crit = true;
      critMult += MARK_CRIT_BONUS;
      e.marked = false;
    } else if (passive === 'mark' && Math.random() < MARK_CHANCE) {
      e.marked = true;
    } else if (passive === 'backstab' && (this.now < e.openAt || this.behind(e, fromX, fromY))) {
      crit = true;
      critMult += BACKSTAB.bonus;
    }
    if (crit) {
      dmg *= critMult;
      this.skills.chain('crit');
    }
    if ((passive === 'hex' || passive === 'contagion') && dtype === 'magic') {
      e.hex = Math.min(HEX_MAX_STACKS, e.hex + 1);
      e.hexT = HEX_DURATION;
    }
    // จุดอ่อน/ต้านทาน คิดจากธาตุของสกิลเท่านั้น (กายภาพที่ติดพิษจากไอเทมไม่นับ)
    const skillEl = this.skillElement(skillId, own);
    if (skillEl && e.def.weak === skillEl) {
      dmg *= WEAK_MULT;
      crit = true; // ตัวเลขใหญ่ = ตีโดนจุดอ่อน
    } else if (skillEl && e.def.resist === skillEl) dmg *= RESIST_MULT;
    const el = skillEl ?? (dtype === 'phys' && run.fx.venom > 0 ? 'poison' : undefined);
    if (el) {
      const boosted = this.applyElement(e, el, dmg, f?.dot ?? 1, skillId);
      if (boosted > dmg) crit = true; // แตกร้าว: แสดงเป็นตัวเลขใหญ่แบบคริ
      dmg = boosted;
    }

    const dealt = this.hit(e, dmg, skillId);
    e.flash = 0.07;
    if (dealt > 0) this.dmgNums.spawn(e.x, e.y - e.radius, dealt, crit);
    sfx(blocked || dealt <= 0 ? 'block' : 'hit');
    if (knock > 0 && !boss && e.affix !== 'armored' && e.state !== 2 && fromX !== undefined && fromY !== undefined) {
      const a = Math.atan2(e.y - fromY, e.x - fromX);
      const k = (e.elite ? knock * 0.3 : knock) * (f?.knock ?? 1);
      e.kx += Math.cos(a) * k;
      e.ky += Math.sin(a) * k;
    }
    if (f) {
      if (f.slow && f.slow > e.slow) {
        e.slow = boss ? f.slow * 0.5 : f.slow;
        e.slowT = 1.2;
      }
      if (f.stun && Math.random() < f.stun) e.stunT = Math.max(e.stunT, boss ? 0.25 : 1);
      if (f.corrode) {
        e.vuln = Math.max(e.vuln, f.corrode);
        e.vulnT = 2;
      }
      if (f.explode) {
        const { x, y } = e;
        this.fx.burst(x, y, own!.def.color, 4);
        for (const o of this.inRadius(x, y, f.explode)) if (o !== e) this.rawDamage(o, dmg * 0.6, skillId);
      }
      if (f.blast && this.takeBlast(skillId)) {
        const { x, y } = e;
        this.fx.ring(x, y, f.blast, own!.def.color, 0.2);
        for (const o of this.inRadius(x, y, f.blast)) if (o !== e) this.rawDamage(o, dmg * BLAST_STAMP.dmg, skillId);
      }
    }
    if (e.alive && e.hp <= 0) {
      const worth = CURVE.worth[run.stage];
      if (f?.reap) run.healOnKill(f.reap * worth);
      if (f?.soul && this.soulBank > 0) {
        const cut = Math.min(f.soul, this.soulBank);
        this.soulBank -= cut;
        this.actions.hasten(cut);
      }
      // เหรียญจากการกำจัด: กิ่ง "ละโมบ" และสกิลเหรียญส่งวิญญาณ (เฉพาะศัตรูธรรมดา ไม่ซ้อนกับรางวัลของบอส)
      const coinP = (f?.coin ?? 0) + (own?.def.behaviour === 'toss' ? TOLL_DROP[own.evolved ? 1 : 0] : 0);
      const { x, y } = e;
      this.killEnemy(e);
      if (!e.alive && coinP > 0 && !boss && Math.random() < coinP * worth) this.dropCoins(x, y, 1);
    }
  }

  /** การโจมตีมาจากด้านหลังของศัตรู (ศัตรูหันเข้าหาผู้เล่นเสมอ) */
  private behind(e: Enemy, fromX?: number, fromY?: number): boolean {
    if (fromX === undefined || fromY === undefined) return false;
    const { x, y } = this.player;
    return (x - e.x) * (fromX - e.x) + (y - e.y) * (fromY - e.y) < 0;
  }

  /** ตราระเบิด: ใช้โควตา 1 ครั้ง (สกิลที่โดนถี่มากจะระเบิดได้เท่าโควตา) */
  private takeBlast(skillId: string): boolean {
    let b = this.blastBank.get(skillId);
    if (!b) this.blastBank.set(skillId, (b = { n: BLAST_STAMP.bank, at: this.now }));
    b.n = Math.min(BLAST_STAMP.bank, b.n + (this.now - b.at) * BLAST_STAMP.perSec);
    b.at = this.now;
    if (b.n < 1) return false;
    b.n--;
    return true;
  }

  popText(x: number, y: number, text: string, color: number): void {
    this.dmgNums.label(x, y, text, color);
  }

  rawDamage(e: Enemy, amount: number, src?: string): void {
    if (!e.alive || e.hideT > 0 || amount <= 0 || e.def.kind === 'warden') return;
    this.hit(e, e.affix === 'armored' ? amount * 0.5 : amount, src);
    if (e.def.kind === 'prop') e.flash = 0.07;
    if (e.hp <= 0) this.killEnemy(e);
  }

  /** ติดสถานะธาตุโดยไม่ทำดาเมจ (บ่อพิษในฉาก) — dmg = ดาเมจต่อวินาทีต่อสแตก */
  afflict(e: Enemy, el: Element, dmg: number): void {
    if (!e.alive || e.def.kind === 'warden' || e.def.kind === 'prop') return;
    if (el === 'poison') this.poison(e, 1, e.def.kind === 'normal' ? dmg : Math.min(dmg, 12), '');
    else this.applyElement(e, el, dmg, 1, '');
  }

  /** ติดสถานะของธาตุ และก่อปฏิกิริยากับสถานะที่ศัตรูติดอยู่ — คืนดาเมจของการตีครั้งนี้ (แตกร้าวทำให้เพิ่ม) */
  private applyElement(e: Enemy, el: Element, dmg: number, dotMul: number, src: string): number {
    const run = this.run;
    if (this.now >= e.reactAt) {
      const r = this.reactionOn(e, el);
      if (r) {
        e.reactAt = this.now + REACT_CD;
        run.reactions++;
        sfx('react');
        dmg = this.react(e, r, dmg, src);
      }
    }
    switch (el) {
      case 'fire': {
        const dps = dmg * BURN_RATE * dotMul * (run.reso.fire ? RESO.burnRate : 1);
        e.burnT = BURN_DUR;
        if (dps > e.burnDps) {
          e.burnDps = dps;
          e.burnSrc = src;
        }
        break;
      }
      case 'frost':
        e.chillT = CHILL_DUR;
        break;
      case 'shock':
        e.shockT = SHOCK_DUR;
        break;
      case 'poison':
        this.poison(e, 1, dmg * POISON_RATE * dotMul, src);
        break;
    }
    return dmg;
  }

  /** ปฏิกิริยาที่ธาตุ el ก่อกับสถานะที่ศัตรูติดอยู่ (พิษผลึกไม่เกิดซ้ำระหว่างที่ยังติดอยู่) */
  private reactionOn(e: Enemy, el: Element): ReactionId | null {
    for (const id of REACTION_IDS) {
      const [a, b] = REACTIONS[id].pair;
      const has = a === el ? b : b === el ? a : null;
      if (!has || (id === 'rime' && e.rimeT > 0)) continue;
      if ((has === 'fire' ? e.burnT : has === 'frost' ? e.chillT : has === 'shock' ? e.shockT : e.poison) > 0) return id;
    }
    return null;
  }

  /** ความช้าจากหนาวสั่น (บอสครึ่งเดียว) และจากกิ่งกลายพันธุ์ — เอาค่าที่มากกว่า */
  private slowOf(e: Enemy): number {
    if (e.chillT <= 0) return e.slow;
    const chill = this.run.reso.frost ? RESO.chillSlow : CHILL_SLOW;
    return Math.max(e.slow, e.def.kind === 'normal' ? chill : chill * 0.5);
  }

  /** พิษผลึก: ยิ่งช้า พิษยิ่งกัดแรง */
  private rimeMul(e: Enemy): number {
    return 1 + RIME.slow * (e.stunT > 0 ? 1 : this.slowOf(e));
  }

  private poison(e: Enemy, stacks: number, dps: number, src: string): void {
    if (e.def.kind === 'prop') return;
    e.poison = Math.min(this.run.reso.poison ? RESO.poisonMax : POISON_MAX, e.poison + stacks);
    e.poisonT = POISON_DUR;
    if (dps > e.poisonDps) {
      e.poisonDps = dps;
      e.poisonSrc = src;
    }
  }

  private react(e: Enemy, r: ReactionId, dmg: number, src: string): number {
    const { x, y } = e;
    const color = REACTIONS[r].color;
    switch (r) {
      case 'shatter':
        e.burnT = e.burnDps = e.chillT = 0;
        this.fx.burst(x, y, color, 10);
        return dmg * 2;
      case 'blast': {
        const stacks = Math.max(1, e.poison);
        e.poison = e.poisonT = e.poisonDps = 0;
        e.burnT = e.burnDps = 0;
        this.fx.burst(x, y, color, 8);
        for (const o of this.inRadius(x, y, BLAST_RADIUS)) if (o !== e) this.rawDamage(o, dmg * 0.5 * stacks, src);
        return dmg;
      }
      case 'freeze':
        e.chillT = e.shockT = 0;
        e.stunT = Math.max(e.stunT, e.def.kind === 'normal' ? FREEZE_DUR : 0.4);
        this.fx.glow(x, y, e.radius + 14, color, 0.3);
        return dmg;
      case 'spread': {
        const stacks = Math.max(1, e.poison);
        const dps = Math.max(e.poisonDps, dmg * POISON_RATE);
        e.shockT = 0;
        this.fx.burst(x, y, color, 6);
        for (const o of this.inRadius(x, y, SPREAD_RADIUS)) if (o !== e) this.poison(o, stacks, dps, e.poisonSrc || src);
        return dmg;
      }
      case 'plasma': {
        e.burnT = e.burnDps = e.shockT = 0;
        const arcs = this.nearest(x, y, PLASMA.radius, PLASMA.targets + 1).filter((o) => o !== e).slice(0, PLASMA.targets);
        this.fx.glow(x, y, e.radius + 12, color, 0.25);
        for (const o of arcs) {
          this.fx.bolt([{ x, y }, { x: o.x, y: o.y }], color);
          this.rawDamage(o, dmg * PLASMA.dmg, src);
        }
        return dmg;
      }
      case 'rime':
        e.rimeT = RIME.dur;
        if (e.poison > 0) e.poisonT = POISON_DUR;
        this.fx.glow(x, y, e.radius + 12, color, 0.3);
        return dmg;
    }
  }

  dropCoins(x: number, y: number, n: number): void {
    if (n <= 0) return;
    // เหรียญน้อย = เม็ดละ 1, เหรียญมาก = รวมเป็นเม็ดละ 5 (ไม่ให้ของบนพื้นล้น)
    const per = n > 4 ? 5 : 1;
    for (let left = n; left > 0; left -= per) {
      this.dropPickup('coin', x + (Math.random() - 0.5) * 34, y + (Math.random() - 0.5) * 34, Math.min(per, left));
    }
  }

  dropVial(x: number, y: number): void {
    if (!this.run.cursed('famine')) this.dropPickup('heal', x, y, 1);
  }

  dropChest(x: number, y: number): void {
    this.dropPickup('chest', x, y, 1);
  }

  crumble(e: Enemy): void {
    if (!e.alive || e.def.kind !== 'prop') return;
    this.terrain.onPropKilled(e);
    this.fx.burst(e.x, e.y, KILL_COLORS[e.def.id] ?? 0x8b9bb4, 8);
    this.removeEnemy(e);
  }

  ignite(e: Enemy): void {
    if (e.alive && e.def.prop?.explode) this.breakProp(e, FUSE_LIT);
  }

  /** ของในฉากพัง: เหรียญ / ระเบิด / ผีดิบผุด */
  private breakProp(e: Enemy, fuse = FUSE): void {
    const { x, y, def } = e;
    const pr = def.prop!;
    const blast = e.damage;
    this.terrain.onPropKilled(e);
    this.fx.burst(x, y, KILL_COLORS[def.id] ?? 0x8b9bb4, 8);
    this.removeEnemy(e);
    if (pr.explode) {
      // ถังที่ผู้เล่นเตะเองไม่ทำร้ายผู้เล่น และนับเป็นดาเมจของผู้เล่น
      const mine = e.kicked;
      this.hazards.add({
        x, y, r: pr.explode, delay: mine ? KICK.fuse : fuse, dmg: mine ? 0 : blast, by: def.name, enemyPct: pr.blast ?? 0.6, color: KILL_COLORS[def.id],
        boom: pr.boom, tub: true, src: mine ? 'barrel' : undefined,
      });
    } else {
      this.run.graves++;
      if (Math.random() < VIAL.grave) this.dropVial(x, y + 8);
    }
    // × PACE เช่นเดียวกับเหรียญจากศัตรู: รอบสั้นลง เดินผ่านของในฉากได้น้อยชิ้นลง
    this.dropCoins(x, y, Math.round((pr.coins[0] + Math.floor(Math.random() * (pr.coins[1] - pr.coins[0] + 1))) * PACE));
    if (pr.hatch && Math.random() < 0.35) {
      this.fx.ring(x, y, 40, 0x8be36b, 0.3);
      for (let i = 0; i < 2; i++) this.spawnAt(ENEMIES[pr.hatch], x + (Math.random() - 0.5) * 24, y + (Math.random() - 0.5) * 24, { quiet: true });
    }
  }

  private killEnemy(e: Enemy): void {
    if (e.def.kind === 'prop') return this.breakProp(e);
    // ตัวปรับ "ศพไม่ยอมตาย": ไม่ติดสถานะธาตุตอนตาย = ลุกขึ้นอีกครั้ง (ไม่รวมอีลิต ตัวที่มีอายุจำกัด และหนูตัวเล็ก)
    if (
      TWISTS[this.run.twist].rule === 'undying' && e.def.kind === 'normal' && !e.risen && !e.elite && e.life < 0 && e.def.id !== 'mite' &&
      e.burnT <= 0 && e.chillT <= 0 && e.shockT <= 0 && e.poisonT <= 0
    ) {
      return this.themeAI.fall(e);
    }
    const { x, y, def, elite, affix, maxHp, poison, poisonDps, poisonSrc, bounty, hex } = e;
    if (e.burnT > 0 && e.burnSrc === 'ember_trail') this.skills.kindle(x, y);
    const hit = e.damage;
    const run = this.run;
    const stageBoss = e === this.stageBoss && e.id === this.stageBossId;
    const worth = CURVE.worth[run.stage];
    run.kills++;
    run.streak++;
    this.skills.chain('kills');
    run.killsBy[def.id] = (run.killsBy[def.id] ?? 0) + 1;
    if (elite) run.eliteKills++;
    if (def.light) this.rules.addLight(x, y);
    if (run.fx.siphon > 0) run.healOnKill(run.fx.siphon * worth);
    this.fx.burst(x, y, KILL_COLORS[def.id] ?? 0xffffff, def.kind === 'normal' ? 5 : 40);
    this.removeEnemy(e);
    if (this.bossTarget === e) {
      this.bossTarget = null;
      for (const o of this.enemies) if (o.def.kind === 'boss' || o.def.kind === 'miniboss') this.setBossTarget(o);
    }

    if (def.phases) {
      if (this.fight.on) {
        const report: BossReport = this.fight.report(def.id, maxHp);
        run.bossLog.push(report);
        bus.emit('ui:bossGrade', report);
      }
      this.fight.end();
      if (this.mode === 'hunt') return this.huntDown(x, y);
    }
    if (def.kind === 'boss') {
      this.fx.ring(x, y, 400, 0xffffff, 0.8);
      if (this.mode !== 'endless') return this.endRun(true);
      this.bossDownEndless(x, y);
      return;
    }
    if (def.kind === 'miniboss') {
      this.dropPickup('core', x - 14, y, 1);
      this.dropPickup('chest', x + 14, y, 1);
      this.dropGem(x, y + 16, def.xp);
      this.dropCoins(x, y - 10, 25);
      if (settings.shake) this.cameras.main.shake(250, 0.006);
      if (stageBoss) {
        // บอสปิดด่าน: ภาชนะวิญญาณ (+1 ช่องสกิล) แล้วเลือกเส้นทางไปด่านถัดไป
        this.stageBoss = null;
        this.dropPickup('vessel', x, y - 24, 1);
        this.delay(ROUTE_DELAY, () => {
          this.queueModal('chain');
          this.queueModal('route');
        });
      }
      return;
    }
    if (def.id === 'mimic') {
      run.mimics++;
      this.dropPickup('chest', x, y, 1);
      this.dropGem(x, y + 14, def.xp);
      this.dropCoins(x, y, 15);
      this.toast(t('evMimicDone'), 'item');
      return;
    }
    this.dropGem(x, y, def.xp * (elite ? 5 : worth) * this.director.xpMul * PACE * CURVE.xp[run.stage]);
    if (elite) {
      // ไอเทมผสมต่อกันได้ หีบจึงไม่ใช่ของแน่นอนจากอีลิตอีกต่อไป (ไม่งั้นได้วัตถุโบราณครบตั้งแต่กลางรอบ) — อีลิตให้เหรียญเป็นหลัก
      if (Math.random() < ELITE_CHEST_CHANCE) this.dropPickup('chest', x, y + 10, 1);
      if (this.stampDrops < STAMP_DROP.perStage && Math.random() < ++this.stampDry * STAMP_DROP.step) {
        this.stampDry = 0;
        this.stampDrops++;
        this.dropPickup('stamp', x, y - 12, 1);
      }
      if (Math.random() < VIAL.elite) this.dropVial(x + 14, y + 8);
      this.dropCoins(x, y, Math.round((4 + Math.floor(Math.random() * 4)) * PACE) + (bounty ? 8 : 0));
    } else {
      if (Math.random() < COIN_CHANCE * worth) this.dropCoins(x, y, 1);
      if (Math.random() < VIAL.foe * worth) this.dropVial(x, y + 8);
    }

    // ── ผลตอนตาย: ระเบิด (มีสัญญาณเตือน โดนทั้งผู้เล่นและศัตรู) / แตกตัว
    const boom = def.death?.explode;
    if (boom) this.hazards.add({ x, y, r: boom.radius, delay: boom.delay, dmg: hit * 1.5, by: def.name, enemyDmg: maxHp * 1.5, color: 0xffc070 });
    else if (affix === 'volatile') this.hazards.add({ x, y, r: 90, delay: 0.6, dmg: hit * 1.2, by: def.name, enemyDmg: maxHp * 0.4, color: 0xff8a5a });
    const split = def.death?.split;
    if (split) {
      for (let i = 0; i < split.count; i++) {
        this.spawnAt(ENEMIES[split.id], x + (Math.random() - 0.5) * 30, y + (Math.random() - 0.5) * 30, { quiet: true });
      }
    }
    if (affix === 'splitting') {
      for (let i = 0; i < 2; i++) this.spawnAt(def, x + (i ? 16 : -16), y + (Math.random() - 0.5) * 20, { quiet: true });
    }
    // ── ผลจากไอเทม (หน่วงเล็กน้อย: ระเบิดลูกโซ่จะไม่เรียกซ้อนกันลึก)
    if (run.fx.corpseBlast > 0 && Math.random() < run.fx.corpseBlast) {
      this.delay(0.08, () => {
        this.fx.burst(x, y, 0xffb061, 6);
        for (const o of this.inRadius(x, y, 70)) this.rawDamage(o, Math.max(20, maxHp * 0.4), 'corpse');
      });
    }
    // คำสาปลาม (มอร์โรว์): ตัวที่ติดเต็มตายแล้วส่งต่อให้ทุกตัวรอบข้าง (ไม่ทำดาเมจ จึงไม่ลูกโซ่เอง)
    if (hex >= HEX_MAX_STACKS && run.passive.id === 'contagion') {
      this.delay(0.05, () => {
        this.fx.ring(x, y, CONTAGION.r, 0xd176d0, 0.25);
        for (const o of this.inRadius(x, y, CONTAGION.r)) {
          if (o.def.kind === 'prop' || o.def.kind === 'warden') continue;
          o.hex = HEX_MAX_STACKS;
          o.hexT = HEX_DURATION;
        }
      });
    }
    if (run.fx.plague > 0 && poison > 0) {
      this.delay(0.05, () => {
        for (const o of this.inRadius(x, y, SPREAD_RADIUS)) this.poison(o, poison, poisonDps, poisonSrc);
      });
    }
  }

  /** โหมดไม่สิ้นสุด: ล้มบอสแล้วเล่นต่อ ศัตรูแข็งขึ้นทุกรอบ และบอสตัวใหม่จะตามมา */
  private bossDownEndless(x: number, y: number): void {
    if (!this.cleared) {
      this.cleared = true;
      this.clearRewards = clearTier(this.run.tier.tier);
      const rw = this.clearRewards;
      if (rw.newTier) this.toast(t('unlockedTier', { n: rw.newTier }), 'item');
      for (const h of rw.heroes) this.toast(t('unlockedHero', { name: t(h.name) }), 'item');
    }
    this.endlessCycle++;
    this.director.freeRoam = true;
    this.nextBossAt = this.now + ENDLESS_BOSS_EVERY;
    this.dropPickup('core', x - 14, y, 1);
    this.dropPickup('chest', x + 14, y, 1);
    this.dropGem(x, y + 16, 150);
    sfx('evolve');
    this.toast(t('endlessOn', { n: this.endlessCycle }), 'warn');
    this.delay(ROUTE_DELAY, () => this.queueModal('route'));
  }

  // ═══════════════════════════ ล่าบอส ═══════════════════════════
  private beginHunt(): void {
    this.huntIds = huntOrder(this.rng);
    this.huntNextAt = HUNT.start.rest;
    // รอให้ฉากพร้อมก่อนเปิดหน้าต่างการ์ด
    this.delay(0.4, () => {
      for (let i = 0; i < HUNT.start.chests; i++) this.dropPickup('chest', this.player.x + (i ? 46 : -46), this.player.y - 40, 1);
      this.dealCards(HUNT.start.cards);
    });
  }

  /** แจกเลเวลพร้อมการ์ด (ล่าบอสไม่มีฝูงให้เก็บ EXP) */
  private dealCards(n: number): void {
    this.run.grantLevels(n);
    for (let i = 0; i < n; i++) this.queueModal('levelup');
  }

  private updateHunt(dt: number): void {
    if (this.fight.on) {
      this.huntTime += dt;
      return;
    }
    if (this.now < this.huntNextAt || this.huntN >= this.huntIds.length) return;
    this.huntNextAt = Infinity;
    this.director.clearField();
    const i = this.huntN;
    const def = ENEMIES[this.huntIds[i]];
    const trait = i >= HUNT.traitFrom || this.run.tier.tier >= TRAIT_ALWAYS ? this.rollTrait() : undefined;
    this.bossUp = true;
    this.setBossTarget(this.spawnBoss(def, HUNT.hp[i], trait));
    this.toast(t('bossIncoming', { name: this.bossName(def, trait) }), 'danger');
  }

  /** ล้มบอสในโหมดล่าบอส: ล้างลูกน้อง ดรอปรางวัล แล้วพัก (ตัวสุดท้าย = จบรอบ) */
  private huntDown(x: number, y: number): void {
    const n = ++this.huntN;
    this.fx.ring(x, y, 300, 0xffffff, 0.7);
    if (n >= HUNT_TOTAL) return this.endRun(true);
    // ลูกน้องและท่าที่ค้างอยู่หายไปพร้อมบอส (เฟรมถัดไป: ตอนนี้อาจกำลังวนลูปศัตรูอยู่)
    this.delay(0.02, () => {
      this.hazards.clear();
      this.clearFoes();
    });
    sfx('evolve');
    if (settings.shake) this.cameras.main.shake(250, 0.006);
    const has = (list: readonly number[]) => list.includes(n);
    this.dropPickup('chest', x, y, 1);
    this.dropCoins(x, y - 10, HUNT.coins);
    if (has(HUNT.core)) this.dropPickup('core', x - 26, y, 1);
    if (has(HUNT.stamp)) this.dropPickup('stamp', x, y - 30, 1);
    if (has(HUNT.vessel)) this.dropPickup('vessel', x + 26, y, 1);
    this.run.heal(this.run.stats.maxHp * HUNT.heal);
    this.toast(t('huntRest', { n, max: HUNT_TOTAL }), 'item');
    this.delay(ROUTE_DELAY, () => this.huntBreak());
  }

  /** พักระหว่างบอส: ย้ายฉาก (บอสใหญ่สู้ในฉากของมัน) แจกการ์ด และพ่อค้าเป็นระยะ */
  private huntBreak(): void {
    const n = this.huntN;
    const next = this.huntIds[n];
    const home = THEME_IDS.find((id) => BOSS_BY_THEME[id] === next);
    const others = THEME_IDS.filter((id) => id !== this.theme.id);
    this.setField(huntStage(n), 'calm', home ?? others[Math.floor(this.rng() * others.length)]);
    const shop = (HUNT.shop as readonly number[]).includes(n);
    if (shop) this.director.start('merchant');
    this.huntNextAt = this.now + (shop ? HUNT.shopRest : HUNT.rest);
    this.dealCards(HUNT.cards[n - 1]);
    if ((HUNT.chain as readonly number[]).includes(n)) this.queueModal('chain');
  }

  /** ทำพิธีที่แท่นบูชาสำเร็จ: ได้การ์ดเลเวลอัป 1 ใบ + สุ่มใหม่ 1 ครั้ง + ฟื้น HP */
  private altarDone(x: number, y: number): void {
    const run = this.run;
    run.altars++;
    if (!run.cursed('blind')) run.rerolls++;
    run.heal(run.stats.maxHp * 0.15);
    sfx('evolve');
    this.fx.ring(x, y, 180, 0xfeae34, 0.6);
    this.toast(t('evAltarDone'), 'item');
    this.queueModal('levelup');
  }

  /** หลังได้สกิล/ไอเทม: ปลุกพลังด้วยไอเทมคู่ และแจ้งธาตุที่เพิ่งสั่นพ้อง */
  private afterBuildChange(): void {
    const run = this.run;
    for (const s of run.resonate()) {
      sfx('evolve');
      this.fx.ring(this.player.x, this.player.y, 160, s.def.color, 0.6, this.player);
      this.toast(t('awakenedBy', { name: t(s.def.evoName), item: t(ITEM_MAP[s.def.catalyst].name) }), 'item');
    }
    for (const el of ELEMENT_IDS) {
      if (run.reso[el] && !this.resoSeen[el]) this.toast(t('resoOn', { el: t(ELEMENTS[el].name), fx: t(ELEMENTS[el].resonance) }), 'item');
      this.resoSeen[el] = run.reso[el];
    }
    for (const p of run.pairs) {
      if (this.pairsSeen.has(p.id)) continue;
      this.pairsSeen.add(p.id);
      sfx('evolve');
      this.toast(t('pairOn', { name: t(p.name), desc: t(p.desc) }), 'item');
    }
    // ตื่นรู้นอกหน้าต่างเลือก (เช่น เก็บไอเทมคู่จากหีบ) ก็ต้องได้เลือกกิ่งตื่นรู้ทันที
    if (run.pendingMutation()) this.queueModal('mutate');
  }

  // ═══════════════════════════ projectiles ═══════════════════════════
  private updateProjectiles(dt: number): void {
    const now = this.now;
    const p0 = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      let dead = p.life <= 0;

      if (!dead) {
        if (p.mode === 'homing') {
          if (!p.target || !p.target.alive || p.target.id !== p.targetId) {
            const tgt = this.nearest(p.x, p.y, AIM_RANGE, 1)[0] ?? null;
            p.target = tgt;
            p.targetId = tgt?.id ?? 0;
          }
          if (p.target) {
            const cur = Math.atan2(p.vy, p.vx);
            const want = Math.atan2(p.target.y - p.y, p.target.x - p.x);
            const diff = Phaser.Math.Angle.Wrap(want - cur);
            const a = cur + Phaser.Math.Clamp(diff, -7 * dt, 7 * dt);
            p.vx = Math.cos(a) * p.speed;
            p.vy = Math.sin(a) * p.speed;
          }
        } else if (p.mode === 'boomerang') {
          if (!p.returning) {
            p.dist += p.speed * dt;
            if (p.dist >= p.maxDist) {
              // กิ่ง "หมุนค้าง": ลอยนิ่งที่ปลายทางก่อนกลับ
              if (p.linger > 0) {
                p.linger -= dt;
                p.vx = p.vy = 0;
              } else p.returning = true;
            }
          } else {
            const dx = p0.x - p.x;
            const dy = p0.y - p.y;
            const d = Math.hypot(dx, dy);
            if (d < 18) dead = true;
            p.vx = (dx / d) * p.speed * 1.25;
            p.vy = (dy / d) * p.speed * 1.25;
          }
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.sprite.setPosition(p.x, p.y);
        p.glow.setPosition(p.x, p.y);
        if (p.spin) p.sprite.rotation += p.spin * dt;
        else p.sprite.setRotation(Math.atan2(p.vy, p.vx));

        const near = this.grid.query(p.x, p.y, p.radius + 40, this.buf);
        for (let j = 0; j < near.length && !dead; j++) {
          const e = near[j];
          if (!e.alive || e.hideT > 0) continue;
          const rr = p.radius + e.radius;
          if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 > rr * rr) continue;
          if (p.mode === 'boomerang') {
            if (now < (e.hitCd.get(p.skillId) ?? 0)) continue;
            e.hitCd.set(p.skillId, now + 0.35);
          } else {
            if (p.hit.has(e.id)) continue;
            p.hit.add(e.id);
          }
          const prop = e.def.kind === 'prop';
          const fromX = p.x - p.vx;
          const fromY = p.y - p.vy;
          const blocked = this.guarded(e, p.skillId, fromX, fromY);
          this.damage(e, p.damage, p.dtype, p.skillId, 45, fromX, fromY);
          // ของในฉากไม่กินค่าทะลุ (กระสุนยังไปถึงศัตรูข้างหลัง)
          if (prop || p.mode === 'boomerang') continue;
          if (!p.child) this.splitShot(p, e);
          if (blocked) dead = true;
          else if (--p.pierce < 0) dead = !this.ricochet(p);
        }
      }

      if (dead) {
        if (!p.child && this.run.getSkill(p.skillId)?.flags.plant) this.summons.plant(p);
        p.kill();
        this.projectiles[i] = this.projectiles[this.projectiles.length - 1];
        this.projectiles.pop();
        this.projPool.push(p);
      }
    }
  }

  /** กิ่ง "แตก": โดนครั้งแรกแล้วแตกเป็นเศษ (เศษไม่แตกซ้ำ) */
  private splitShot(p: Projectile, hitEnemy: Enemy): void {
    const n = this.run.getSkill(p.skillId)?.flags.split;
    if (!n) return;
    p.child = true;
    const a0 = Math.atan2(p.vy, p.vx);
    const tex = p.sprite.texture.key;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i - (n - 1) / 2) * 0.55 + (Math.random() - 0.5) * 0.2;
      const c = this.fire({
        texture: tex, x: p.x, y: p.y, angle: a, speed: p.speed * 0.9, life: 0.45, damage: p.damage * 0.45, dtype: p.dtype, pierce: 0,
        radius: p.radius * 0.8, scale: p.sprite.scaleX * 0.7, color: p.sprite.tintTopLeft, skillId: p.skillId, mode: 'straight', child: true,
      });
      c.hit.add(hitEnemy.id);
    }
  }

  /** กิ่ง "สะท้อน": หมดค่าทะลุแล้วเด้งไปหาศัตรูตัวถัดไป — คืน false ถ้าเด้งไม่ได้ */
  private ricochet(p: Projectile): boolean {
    if (p.bounces <= 0) return false;
    const next = this.nearest(p.x, p.y, 260, 6).find((o) => !p.hit.has(o.id));
    if (!next) return false;
    p.bounces--;
    p.pierce = 0;
    p.life = Math.max(p.life, 0.6);
    const a = Math.atan2(next.y - p.y, next.x - p.x);
    p.vx = Math.cos(a) * p.speed;
    p.vy = Math.sin(a) * p.speed;
    return true;
  }

  private updateBullets(dt: number): void {
    const px = this.player.x;
    const py = this.player.y;
    const hitR = PLAYER_RADIUS + 5;
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.sprite.setPosition(b.x, b.y);
      let dead = b.life <= 0;
      if (!dead && (b.x - px) ** 2 + (b.y - py) ** 2 < hitR * hitR) {
        this.hurtPlayer(b.damage, b.by, true);
        dead = true;
      }
      // สิ่งกีดขวางกันกระสุนศัตรู: ใช้เป็นที่กำบังได้
      if (!dead && (((this.frame + i) % 2 === 0 && this.terrain.blocked(b.x, b.y)) || this.gear.stops(b.x, b.y))) {
        this.fx.burst(b.x, b.y, 0xc0cbdc, 3);
        dead = true;
      }
      if (dead) {
        b.kill();
        this.bullets[i] = this.bullets[this.bullets.length - 1];
        this.bullets.pop();
        this.bulletPool.push(b);
      }
    }
  }

  // ═══════════════════════════ pickups ═══════════════════════════
  private dropPickup(kind: PickupKind, x: number, y: number, value: number): void {
    const p = this.pickupPool.pop() ?? new Pickup(this);
    p.spawn(kind, x, y, value);
    this.pickups.push(p);
  }

  private dropGem(x: number, y: number, value: number): void {
    // รวมเข้ากับเม็ดที่อยู่ใกล้ (พื้นไม่รก) — เม็ดเต็มสนามแล้วรวมกับเม็ดที่ใกล้ที่สุดไม่ว่าไกลแค่ไหน
    let best: Pickup | null = null;
    let bd = this.gemCount >= MAX_GEMS ? Infinity : GEM_MERGE * GEM_MERGE;
    for (const p of this.pickups) {
      if (p.kind !== 'xp' || p.magnet) continue;
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    if (best) return best.addValue(value);
    this.gemCount++;
    this.dropPickup('xp', x, y, value);
  }

  private updatePickups(dt: number): void {
    const px = this.player.x;
    const py = this.player.y;
    const range = BASE_PICKUP_RANGE * this.run.stats.pickup;
    const r2 = range * range;
    const collect2 = (PLAYER_RADIUS + 8) ** 2;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      const dx = px - p.x;
      const dy = py - p.y;
      const d2 = dx * dx + dy * dy;
      // ขวดเลือดรออยู่ที่เดิมจนกว่า HP จะพร่อง (จางลง = ยังไม่เก็บ)
      const wait = p.kind === 'heal' && !this.run.thirsty;
      if (p.kind === 'heal') p.sprite.setAlpha(wait ? 0.6 : 1);
      if (wait) {
        p.magnet = false;
        p.vel = 0;
        if (d2 < collect2 && !this.vialHinted) {
          this.vialHinted = true;
          this.toast(t('vialHint'), 'info');
        }
      } else if (!p.magnet && d2 < (p.kind === 'xp' || p.kind === 'coin' ? r2 : 40 * 40)) p.magnet = true;
      if (p.magnet) {
        p.vel = Math.min(800, p.vel + 1400 * dt);
        const d = Math.sqrt(d2) || 1;
        p.x += (dx / d) * p.vel * dt;
        p.y += (dy / d) * p.vel * dt;
        p.sprite.setPosition(p.x, p.y);
      } else if (p.kind !== 'xp' && p.kind !== 'coin') {
        p.sprite.setPosition(p.x, p.y + Math.sin(this.now * 4 + p.bob) * 3);
      }
      if (d2 < collect2 && !wait) {
        this.collect(p);
        p.kill();
        this.pickups[i] = this.pickups[this.pickups.length - 1];
        this.pickups.pop();
        this.pickupPool.push(p);
      }
    }
  }

  private collect(p: Pickup): void {
    const run = this.run;
    switch (p.kind) {
      case 'xp': {
        this.gemCount--;
        sfx('xp');
        const ups = run.addXp(p.value);
        for (let i = 0; i < ups; i++) this.queueModal('levelup');
        break;
      }
      case 'heal':
        run.drink(VIAL.heal);
        this.fx.glow(this.player.x, this.player.y, 30, 0xffc061);
        sfx('chest');
        break;
      case 'chest': {
        sfx('chest');
        this.fx.ring(p.x, p.y, 60, 0xf2c14e, 0.4);
        const id = run.rollChestItem();
        if (!id) {
          run.heal(run.stats.maxHp * 0.5);
          bus.emit('ui:toast', t('chestFullHeal'), 'info');
          break;
        }
        this.announceItem(id, run.addItem(id));
        this.afterBuildChange();
        break;
      }
      case 'core':
        run.cores++;
        sfx('evolve');
        this.fx.ring(p.x, p.y, 80, 0xc084ff, 0.5);
        if (run.evolvable().length) this.queueModal('core');
        else if (run.allAwake) this.queueModal('forge');
        else bus.emit('ui:toast', t('coreStored'), 'info');
        break;
      case 'coin':
        run.addCoins(p.value);
        sfx('xp');
        break;
      case 'vessel':
        sfx('evolve');
        this.fx.ring(p.x, p.y, 110, 0x2ce8f5, 0.5);
        if (run.addSlot()) this.toast(t('slotOpened', { n: run.skillSlots }), 'item');
        else {
          run.rerolls++;
          this.toast(t('slotFull'), 'info');
        }
        break;
      case 'stamp':
        sfx('chest');
        this.fx.ring(p.x, p.y, 80, 0xfeae34, 0.5);
        this.giveStamp();
        break;
    }
  }

  private announceItem(id: string, combined: ItemDef | undefined): void {
    bus.emit('ui:toast', t('itemGot', { name: t(ITEM_MAP[id].name) }), 'item');
    if (combined) {
      sfx('evolve');
      this.delay(0.25, () => bus.emit('ui:toast', t('itemCombined', { name: t(combined.name) }), 'item'));
    }
  }

  // ═══════════════════════════ modals ═══════════════════════════
  private queueModal(kind: ModalKind): void {
    // หน้าต่างแบบเดียวกันไม่ต้องซ้อน ยกเว้นการ์ดเลเวลอัป (ขึ้นหลายเลเวลพร้อมกันได้)
    if (kind !== 'levelup' && this.modalQueue.includes(kind)) return;
    this.modalQueue.push(kind);
    this.processModals();
  }

  private processModals(): void {
    if (this.modalOpen || this.ended) return;
    const kind = this.modalQueue.shift();
    if (!kind) return;
    const run = this.run;
    switch (kind) {
      case 'core': {
        const opts = run.evolvable();
        if (!opts.length || run.cores <= 0) return this.processModals();
        this.openModal();
        bus.emit('ui:core', opts.map((s) => s.def.id));
        return;
      }
      case 'mutate': {
        const pm = run.pendingMutation();
        if (!pm) return this.processModals();
        sfx('evolve');
        this.openModal();
        const payload: MutatePayload = { skillId: pm.skill.def.id, tier: pm.tier, options: pm.options.map((o) => o.id) };
        bus.emit('ui:mutate', payload);
        return;
      }
      case 'forge':
        if (!run.canForge) return this.processModals();
        this.openModal();
        bus.emit('ui:forge');
        return;
      case 'shrine':
        this.openModal();
        bus.emit('ui:shrine');
        return;
      case 'route': {
        if (run.stage >= STAGES - 1 && !this.cleared) return this.processModals();
        this.routes = rollRoutes(this.theme.id, this.rng, run.stage + 1, this.cleared || run.tier.tier >= TRAIT_ALWAYS);
        this.openModal();
        const payload: RoutePayload = this.cleared ? { stage: STAGES, options: this.routes, cycle: this.endlessCycle } : { stage: run.stage + 2, options: this.routes };
        bus.emit('ui:route', payload);
        return;
      }
      case 'shop':
        sfx('chest');
        this.openModal();
        bus.emit('ui:shop');
        return;
      case 'pact': {
        this.pactOffer = run.rollPacts();
        if (!this.pactOffer.length) return this.processModals();
        this.openModal();
        bus.emit('ui:pact', this.pactOffer.map((p) => p.id));
        return;
      }
      case 'bounty': {
        const pool = (Object.keys(BOUNTY_REWARDS) as BountyRewardId[]).filter(
          (id) => !(id === 'heal' && run.cursed('famine')) && !(id === 'rerolls' && run.cursed('blind')),
        );
        this.bountyOffer = [];
        while (this.bountyOffer.length < 3 && pool.length) this.bountyOffer.push(pool.splice(Math.floor(this.rng() * pool.length), 1)[0]);
        this.openModal();
        bus.emit('ui:bounty', this.bountyOffer);
        return;
      }
      case 'stamp': {
        if (this.stampsOwed <= 0) return this.processModals();
        this.stampsOwed--;
        this.stampOffer = run.rollStamps(STAMP_PICKS, this.rng);
        if (!this.stampOffer.length) return this.processModals();
        sfx('evolve');
        this.openModal();
        bus.emit('ui:stamp', this.stampOffer);
        return;
      }
      case 'chain': {
        this.chainOffer = run.rollChains(CHAIN_PICKS, this.rng);
        if (!this.chainOffer.length) return this.processModals();
        sfx('evolve');
        this.openModal();
        bus.emit('ui:chain', this.chainOffer);
        return;
      }
      default:
        sfx('levelup');
        this.offer = run.generateOffer();
        this.openModal();
        this.emitOffer();
    }
  }

  private openModal(): void {
    this.modalOpen = true;
    this.scene.pause();
  }

  private closeModal(): void {
    this.modalOpen = false;
    this.scene.resume();
    // สกิลถึงเลเวลแตกกิ่ง / มีแก่นวิญญาณพร้อมใช้: เปิดต่อทันทีก่อนหน้าต่างอื่นในคิว
    if (this.run.pendingMutation()) {
      if (!this.modalQueue.includes('mutate')) this.modalQueue.unshift('mutate');
    } else if (this.run.cores > 0 && this.run.evolvable().length && !this.modalQueue.includes('core')) this.modalQueue.unshift('core');
    if (this.stampsOwed > 0 && !this.modalQueue.includes('stamp')) this.modalQueue.push('stamp');
    this.processModals();
  }

  // ── ตราประทับ
  /** ได้ตรา 1 ดวง: เลือก 1 จาก 3 แล้วติดสกิลทันที */
  giveStamp(): void {
    this.stampsOwed++;
    this.queueModal('stamp');
  }

  private chooseStamp(id: StampId): void {
    if (!this.modalOpen || !this.stampOffer.includes(id)) return;
    this.stampOffer = [];
    this.run.stampBag.push(id);
    sfx('evolve');
    // ไปหน้าติดตราต่อเลย: ดวงที่เพิ่งได้ถูกเลือกไว้ให้แล้ว
    bus.emit('ui:stamps', id);
  }

  private chooseChain(i: number): void {
    const c = this.chainOffer[i];
    if (!this.modalOpen || !c) return;
    this.chainOffer = [];
    this.run.chains.push(c);
    const s = this.run.getSkill(c.skill)!;
    sfx('evolve');
    this.toast(t('chainGot', { on: t(CHAIN_ON[c.on].name), skill: t(s.evolved ? s.def.evoName : s.def.name) }), 'item');
    this.closeModal();
  }

  private moveStamp(id: string, from: string, to: string): void {
    if (!this.modalOpen && !this.pausedByUser) return;
    if (!this.run.moveStamp(id, from, to)) return void sfx('block');
    sfx('evolve');
    this.afterBuildChange();
    bus.emit('ui:stamps', id, to);
  }

  private emitOffer(): void {
    bus.emit('ui:levelup', { offers: this.offer, rerolls: this.run.rerolls, banishes: this.run.banishes, level: this.run.level });
  }

  private chooseOffer(i: number): void {
    const o = this.offer[i];
    if (!this.modalOpen || !o) return;
    const combined = this.run.applyOffer(o);
    if (o.kind === 'item') this.announceItem(o.id, combined);
    this.afterBuildChange();
    this.offer = [];
    this.closeModal();
  }

  private rerollOffer(): void {
    if (!this.modalOpen || this.run.rerolls <= 0 || !this.offer.length) return;
    this.run.rerolls--;
    this.offer = this.run.generateOffer();
    this.emitOffer();
  }

  private banishOffer(i: number): void {
    const o = this.offer[i];
    if (!this.modalOpen || !o || this.run.banishes <= 0 || (o.kind !== 'skill_new' && o.kind !== 'item')) return;
    this.run.banishes--;
    this.run.banned.add(o.id);
    this.offer = this.run.generateOffer();
    this.emitOffer();
  }

  private chooseEvolution(id: string): void {
    const s = this.run.getSkill(id);
    if (!this.modalOpen || !s || this.run.cores <= 0) return;
    this.run.evolve(s);
    this.run.cores--;
    sfx('evolve');
    this.fx.ring(this.player.x, this.player.y, 160, s.def.color, 0.6, this.player);
    bus.emit('ui:toast', t('awakened', { name: t(s.def.evoName) }), 'item');
    this.afterBuildChange();
    this.closeModal();
  }

  private chooseMutation(id: string): void {
    const m = MUT_MAP[id];
    if (!this.modalOpen) return;
    const sw = this.swapping;
    if (sw) {
      this.swapping = null;
      // ยกเลิก (id ว่าง): กลับไปหน้าหลอมแก่นโดยไม่เสียแก่น
      if (!m || m.tier !== sw.tier || this.run.cores <= 0 || !this.run.swapMutation(sw.skillId, id)) return void bus.emit('ui:forge');
      this.run.cores--;
    } else if (!m || !this.run.addMutation(m.skill, id)) return;
    const s = this.run.getSkill(m.skill)!;
    sfx('evolve');
    this.fx.ring(this.player.x, this.player.y, 130, s.def.color, 0.5, this.player);
    this.toast(t('mutated', { skill: t(s.evolved ? s.def.evoName : s.def.name), name: t(m.name) }), 'item');
    this.afterBuildChange();
    this.closeModal();
  }

  // ── หลอมแก่นวิญญาณ
  private forgeSwap(skillId: string, tier: MutTier): void {
    const cur = this.run.getSkill(skillId)?.muts.find((x) => x.tier === tier);
    const options = this.run.swapOptions(skillId, tier).map((o) => o.id);
    if (!this.modalOpen || !cur || !options.length) return;
    this.swapping = { skillId, tier };
    const payload: MutatePayload = { skillId, tier, options, swap: cur.id };
    bus.emit('ui:mutate', payload);
  }

  private forgeHone(id: string): void {
    if (!this.modalOpen || this.run.cores <= 0 || !this.run.hone(id, CORE_HONE)) return;
    this.run.cores--;
    const s = this.run.getSkill(id)!;
    sfx('evolve');
    this.fx.ring(this.player.x, this.player.y, 130, s.def.color, 0.5, this.player);
    this.toast(t('forgeHoned', { skill: t(s.def.evoName), n: s.hone }), 'item');
    this.closeModal();
  }

  // ── ศาลเจ้า
  touchShrine(): void {
    if (this.run.coins >= this.run.shrineCost) this.queueModal('shrine');
    else this.bless(SHRINE_BUFFS[Math.floor(Math.random() * SHRINE_BUFFS.length)].id);
  }

  private bless(id: string): void {
    const buff = SHRINE_BUFFS.find((b) => b.id === id)!;
    this.run.setBuff({ id, mods: buff.mods, t: SHRINE_TIME });
    sfx('evolve');
    this.toast(t('shrineGot', { name: t(`shrine_${id}` as 'shrine_fury'), fx: t(`shrine_${id}_fx` as 'shrine_fury_fx') }), 'item');
  }

  /** id ว่าง = รับพรแบบสุ่มฟรี */
  private chooseShrine(id: string): void {
    if (!this.modalOpen) return;
    const run = this.run;
    const pick = SHRINE_BUFFS.find((b) => b.id === id);
    if (pick && run.coins >= run.shrineCost) {
      run.coins -= run.shrineCost;
      this.bless(pick.id);
    } else this.bless(SHRINE_BUFFS[Math.floor(Math.random() * SHRINE_BUFFS.length)].id);
    this.closeModal();
  }

  // ── ร้านพ่อค้า (หน้าต่างเปิดค้างไว้จนกดปิด ทุกการกระทำส่งสถานะใหม่ให้ UI วาดซ้ำ)
  private shopBuy(i: number): void {
    if (!this.modalOpen) return;
    const entry = this.run.shop[i];
    const res = this.run.buy(i);
    if (!res.ok) return void sfx('block');
    sfx('chest');
    if (entry.kind === 'item') {
      this.announceItem(entry.id, res.combined);
      this.afterBuildChange();
    }
    bus.emit('ui:shop');
  }

  private shopSell(id: string): void {
    if (!this.modalOpen) return;
    const got = this.run.sell(id);
    if (!got) return;
    sfx('xp');
    this.toast(t('shopSold', { name: t(ITEM_MAP[id].name), n: got }), 'info');
    bus.emit('ui:shop');
  }

  private shopReroll(): void {
    if (!this.modalOpen) return;
    if (!this.run.rerollShop()) return void sfx('block');
    sfx('click');
    bus.emit('ui:shop');
  }

  /** รับพันธสัญญา (id ว่าง = ปฏิเสธ) */
  private choosePact(id: string): void {
    if (!this.modalOpen) return;
    const p = this.pactOffer.find((x) => x.id === id);
    if (p && this.run.addPact(id)) {
      sfx('boss');
      this.fx.ring(this.player.x, this.player.y, 200, 0xe84537, 0.6, this.player);
      this.toast(t('pactTaken', { name: t(p.name) }), 'danger');
    }
    this.pactOffer = [];
    this.closeModal();
  }

  private chooseBounty(id: BountyRewardId): void {
    if (!this.modalOpen || !this.bountyOffer.includes(id)) return;
    const run = this.run;
    this.bountyOffer = [];
    switch (id) {
      case 'coins':
        run.coins += BOUNTY_COINS;
        break;
      case 'chest':
        this.dropPickup('chest', this.player.x, this.player.y - 46, 1);
        break;
      case 'rerolls':
        run.rerolls += 2;
        run.banishes += 1;
        break;
      case 'heal':
        run.heal(run.stats.maxHp * 0.5);
        break;
      case 'card':
        this.modalQueue.unshift('levelup');
        break;
      case 'stamp':
        this.giveStamp();
        break;
    }
    sfx('chest');
    this.closeModal();
  }

  // ═══════════════════════════ stages ═══════════════════════════
  private chooseRoute(i: number): void {
    const opt = this.routes[i];
    if (!this.modalOpen || !opt) return;
    this.routes = [];
    // ไม่สิ้นสุด: ความแรงค้างที่ด่านสุดท้าย (โตตามรอบแทน) เปลี่ยนเฉพาะฉาก ตัวปรับ และเป้าหมาย
    this.enterStage(this.cleared ? this.run.stage : this.run.stage + 1, opt);
    this.closeModal();
  }

  /** เข้าด่านถัดไป: เปลี่ยนฉากและล้างสนาม แล้วเริ่มเหตุการณ์ เป้าหมาย และรับรางวัลของเส้นทาง */
  private enterStage(stage: number, opt: RouteOption): void {
    const run = this.run;
    const p = this.player;
    const endless = this.cleared;
    this.setField(stage, opt.twist, opt.theme);
    this.bossPick = { id: opt.boss ?? STAGE_BOSSES[1][0], trait: opt.trait };
    if (endless) this.nextBossAt = this.now + ENDLESS_BOSS_EVERY;
    // เป้าหมายแทนที่ค่าหัว: รางวัลชุดเดียวกัน ไม่เพิ่มทับ
    this.director.beginStage(endless ? stage + this.endlessCycle : stage, opt.goal === 'survive', !endless && stage >= STAGES - 1);
    this.objectives.beginStage(opt.goal);

    switch (opt.reward) {
      case 'coins':
        run.coins += ROUTE_COINS;
        break;
      case 'heal':
        run.heal(run.stats.maxHp);
        break;
      case 'chest':
        this.dropPickup('chest', p.x, p.y - 50, 1);
        break;
      case 'rerolls':
        run.rerolls += 2;
        run.banishes += 1;
        break;
      case 'merchant':
        this.director.start('merchant');
        break;
      case 'card':
        this.modalQueue.unshift('levelup');
        break;
      case 'core':
        this.dropPickup('core', p.x, p.y - 50, 1);
        break;
    }
    const twist = TWISTS[opt.twist];
    const where = endless ? t('endlessRoute', { n: this.endlessCycle }) : t('stageOf', { n: stage + 1, max: STAGES });
    this.toast(`${where} — ${t(this.theme.name)}${twist.danger ? ` · ${t(twist.name)}` : ''}`, 'warn');
  }

  /** เอาศัตรู (ยกเว้นผู้คุมวิญญาณ) และกระสุนของมันออกจากสนาม — ห้ามเรียกระหว่างวนลูปศัตรู */
  private clearFoes(): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.def.kind === 'warden') continue;
      this.fx.burst(e.x, e.y, 0x222222, 3);
      this.removeEnemy(e);
    }
    for (const b of this.bullets) {
      b.kill();
      this.bulletPool.push(b);
    }
    this.bullets.length = 0;
  }

  /** เปลี่ยนฉาก (พื้น ของประดับ ภูมิประเทศ ความมืด) และล้างศัตรู กระสุน พื้นที่อันตรายของฉากเก่า */
  private setField(stage: number, twist: TwistId, theme: ThemeId): void {
    const run = this.run;
    const p = this.player;
    run.setStage(stage, twist);
    this.theme = THEMES[theme];
    this.stageStart = this.now;
    this.bossUp = false;
    this.stageBoss = null;
    this.fight.end();
    this.squadAt = [];
    this.waveKey = -1;
    this.stampDrops = 0;

    const seed = Math.floor(this.rng() * 1e9);
    this.rules.beginStage(this.theme, seed);
    this.cameras.main.setBackgroundColor(this.theme.bg);
    this.ground.setTexture(`ground_${this.theme.id}`);
    this.vignette.setTint(this.theme.vignette);
    this.decor.setTheme(this.theme);
    this.terrain.setTheme(this.theme, seed, p.x, p.y);
    this.map.beginStage();
    this.gear.clear();
    this.vault.beginStage();
    this.summons.clearField();
    this.hazards.clear();
    this.fogDark = -1; // สีหมอกเปลี่ยนตามฉาก: บังคับวาดใหม่
    this.updateFog();
    this.clearFoes();
    this.bossTarget = null;
    // ขวดเลือดไม่ตามมาทั้งกอง: ดื่มเท่าที่ HP พร่อง ที่เหลือกลายเป็นเหรียญ
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      if (pk.kind !== 'heal') continue;
      if (run.thirsty) run.drink(VIAL.heal);
      else run.addCoins(VIAL.coins);
      pk.kill();
      this.pickupPool.push(pk);
      this.pickups.splice(i, 1);
    }
    // ของที่ยังตกอยู่ลอยตามมาเอง (ไม่ต้องวิ่งเก็บก่อนเลือกเส้นทาง) — รวมภาชนะวิญญาณ/แก่น/หีบจากบอส ที่อาจไปติดอยู่ในสิ่งกีดขวางของฉากใหม่
    // EXP ที่ทิ้งไว้เหลือครึ่งเดียว: เดินเก็บระหว่างด่านคุ้มกว่ารอให้ลอยมาเอง
    for (const pk of this.pickups) {
      pk.magnet = true;
      if (pk.kind === 'xp') pk.value *= LEFTOVER_XP;
    }
    this.iframes = Math.max(this.iframes, 1.5);
    this.lastDmg = Infinity;
    this.fx.ring(p.x, p.y, 320, 0xffffff, 0.7, p);
    sfx('boss');
  }

  // ═══════════════════════════ end ═══════════════════════════
  private endRun(victory: boolean, retired = false): void {
    if (this.ended) return;
    this.ended = true;
    const run = this.run;
    const won = victory || this.cleared;
    if (!retired) sfx(victory ? 'evolve' : 'death');
    const curses = [...run.curses];
    const hunt = this.mode === 'hunt' ? { n: this.huntN, t: this.huntTime } : undefined;
    const rewards = recordRun({
      heroId: run.hero.id,
      tier: run.tier.tier,
      mode: this.mode,
      curses,
      victory: won,
      time: this.now,
      kills: run.kills,
      level: run.level,
      killsBy: run.killsBy,
      dashes: run.dashes,
      ults: run.ults,
      reactions: run.reactions,
      altars: run.altars,
      mimics: run.mimics,
      evos: run.evos,
      buys: run.buys,
      bounties: run.bounties,
      pacts: run.pacts.length,
      mutations: run.mutations,
      interrupts: run.interrupts,
      breaks: run.breaks,
      flawless: run.bossLog.filter((b) => b.hits === 0).length,
      sGrades: run.bossLog.filter((b) => b.grade === 'S').length,
      perfects: run.perfects,
      hits: run.hitsTaken,
      bosses: run.bossLog.length,
      dealt: run.dealt,
      dailyDate: this.init_.dailyDate,
      hunt,
      cleared: this.clearRewards,
    });
    const payload: RunEndPayload = {
      victory: won,
      time: this.now,
      kills: run.kills,
      level: run.level,
      heroId: run.hero.id,
      tier: run.tier.tier,
      mode: this.mode,
      curses,
      stage: run.stage + 1,
      rewards,
      hunt,
      retired,
      run,
    };
    // ฉากหยุดอยู่แล้วจากหน้าหยุดเกม (ตัวจับเวลาของฉากไม่เดิน) — ไปหน้าสรุปผลทันที
    if (retired) return void bus.emit('ui:runEnd', payload);
    if (!victory) this.heroImg.setTint(0x555555).setAngle(90);
    this.time.delayedCall(1000, () => {
      this.scene.pause();
      bus.emit('ui:runEnd', payload);
    });
  }
}
