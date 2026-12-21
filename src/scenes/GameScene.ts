import Phaser from 'phaser';
import {
  BASE_MOVE_SPEED,
  BASE_PICKUP_RANGE,
  DEPTH,
  GAME_H,
  GAME_W,
  GRID_CELL,
  MAX_ENEMIES,
  MAX_GEMS,
  MINIBOSS_TIMES,
  PLAYER_IFRAMES,
  PLAYER_RADIUS,
  RUN_DURATION,
} from '../config';
import { bus } from '../core/events';
import { touchInput } from '../core/input';
import { seededRng, type Rng } from '../core/rng';
import { clearTier, isItemUnlocked, recordRun, save, type RunMode, type RunRewards, type TierRewards } from '../core/save';
import { settings } from '../core/settings';
import { sfx } from '../core/sfx';
import { SpatialGrid } from '../core/SpatialGrid';
import type { DamageType, Element } from '../core/types';
import { getTier, WARDEN_PATROL_LIFETIME } from '../data/difficulty';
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
  reactionOf,
  REACTIONS,
  RESO,
  SHOCK_AMP,
  SHOCK_DUR,
  SPREAD_RADIUS,
  ELEMENT_IDS,
  type ReactionId,
} from '../data/elements';
import { AFFIX_IDS, BOSS_BY_THEME, BOSS_IDS, ENEMIES, MINIBOSS_ORDER, WARDEN_ID, type Affix, type EnemyDef } from '../data/enemies';
import { HERO_MAP, HEX_DURATION, HEX_MAX_STACKS, HEX_PER_STACK, MARK_CHANCE, MARK_CRIT_BONUS, type HeroId } from '../data/heroes';
import { ITEM_MAP, type ItemDef } from '../data/items';
import { SKILL_MAP } from '../data/skills';
import { THEMES, type ThemeDef } from '../data/themes';
import { ENDLESS_LOOP, HP_GROWTH_PER_MIN, WAVES, type WaveDef } from '../data/waves';
import { Enemy } from '../entities/Enemy';
import { Pickup, type PickupKind } from '../entities/Pickup';
import { EnemyBullet, Projectile, type ProjectileSpec } from '../entities/Projectile';
import { t } from '../i18n';
import { Actions, ULT_FIRE, ULT_FROST } from '../systems/Actions';
import { BossAI } from '../systems/BossAI';
import { DamageNumbers } from '../systems/DamageNumbers';
import { Decor } from '../systems/Decor';
import { Director } from '../systems/Director';
import { Effects } from '../systems/Effects';
import { Hazards } from '../systems/Hazards';
import { RunState, type Offer } from '../systems/RunState';
import { SkillSystem } from '../systems/SkillSystem';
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
  rewards: RunRewards;
}

type ModalKind = 'levelup' | 'core';
type Keys = Record<'W' | 'A' | 'S' | 'D' | 'UP' | 'DOWN' | 'LEFT' | 'RIGHT' | 'SPACE' | 'SHIFT' | 'E' | 'Q', Phaser.Input.Keyboard.Key>;

const SPAWN_RING = Math.hypot(GAME_W / 2, GAME_H / 2) + 50;
const DESPAWN_DIST = SPAWN_RING + 500;
const KILL_COLORS: Record<string, number> = {
  zombie: 0x8fb36a, bat: 0x9a6fd0, skeleton: 0xa8744a, ghost: 0xcfe8ff, brute: 0xb09a86,
  spitter: 0xc9b8ff, charger: 0xc0cbdc, bloater: 0xffc070, splitter: 0x8b9bb4, mite: 0xbd6c4a, witch: 0xd176d0, mimic: 0xfeae34,
};
const MAX_BULLETS = 220;
/** จำนวนสูงสุดบนจอของศัตรูชนิดพิเศษ (กันกระสุน/ลูกน้องล้นจอ) */
const CAPS: Record<string, number> = { spitter: 14, charger: 10, bloater: 10, splitter: 8, witch: 3 };
/** โหมดไม่สิ้นสุด: บอสตัวถัดไปออกหลังล้มตัวก่อนกี่วินาที และ HP ศัตรูเพิ่มต่อรอบ */
const ENDLESS_BOSS_EVERY = 240;
const ENDLESS_HP_STEP = 0.6;
const STATUS_TINT = { stun: 0x8fd0ff, fire: 0xff9a5a, poison: 0x9be36b, frost: 0xa8dcff, shock: 0xfff27a };

export class GameScene extends Phaser.Scene implements World {
  run!: RunState;
  readonly player = { x: 0, y: 0, facing: 0 };
  fx!: Effects;
  now = 0;
  /** มินิบอส/บอสที่กำลังสู้ (HUD แสดงแถบ HP) */
  bossTarget: Enemy | null = null;
  hazards!: Hazards;
  actions!: Actions;
  director!: Director;
  mode: RunMode = 'normal';
  /** โหมดไม่สิ้นสุด: ล้มบอสตัวแรกแล้ว */
  cleared = false;

  private init_!: GameInit;
  private rng: Rng = Math.random;
  private bossAI!: BossAI;
  private vignette!: Phaser.GameObjects.Image;
  private readonly bufQ: Enemy[] = [];
  private readonly countBy: Record<string, number> = {};
  private wantDash = false;
  private wantUlt = false;
  private wardUp = false;
  private wardT = 0;
  private clearRewards: TierRewards | undefined;
  private endlessCycle = 0;
  private nextBossAt = Infinity;
  private resoSeen: Record<Element, boolean> = { fire: false, frost: false, shock: false, poison: false };
  private theme!: ThemeDef;
  private heroImg!: Phaser.GameObjects.Image;
  private heroGlow!: Phaser.GameObjects.Image;
  private hpBar!: Phaser.GameObjects.Graphics;
  private ground!: Phaser.GameObjects.TileSprite;
  private keys!: Keys;
  private skills!: SkillSystem;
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
  private minibossIdx = 0;
  private bossSpawned = false;
  private wardenTimes: { at: number; life: number }[] = [];
  private ended = false;
  private modalQueue: ModalKind[] = [];
  private modalOpen = false;
  private pausedByUser = false;
  private offer: Offer[] = [];

  constructor() {
    super('Game');
  }

  get enemyCount(): number {
    return this.enemies.length;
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
    this.run = new RunState(hero, tier, { curses: this.init_.curses, rng: this.rng, itemOk: isItemUnlocked });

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
    this.gemCount = this.spawnAcc = this.iframes = this.frame = this.minibossIdx = 0;
    this.now = 0;
    this.bossSpawned = this.ended = this.modalOpen = this.pausedByUser = false;
    this.cleared = this.wantDash = this.wantUlt = this.wardUp = false;
    this.wardT = this.endlessCycle = 0;
    this.nextBossAt = Infinity;
    this.clearRewards = undefined;
    for (const k of Object.keys(this.countBy)) delete this.countBy[k];
    for (const el of ELEMENT_IDS) this.resoSeen[el] = false;
    this.bossTarget = null;
    this.player.x = this.player.y = this.player.facing = 0;
    this.wardenTimes = tier.wardenPatrols.map((at) => ({ at, life: WARDEN_PATROL_LIFETIME }));

    const cam = this.cameras.main;
    cam.setBackgroundColor(this.theme.bg);
    this.ground = this.add.tileSprite(0, 0, GAME_W, GAME_H, `ground_${this.theme.id}`).setOrigin(0).setScrollFactor(0).setDepth(DEPTH.ground);
    this.vignette = this.add
      .image(GAME_W / 2, GAME_H / 2, 'vignette')
      .setScrollFactor(0)
      .setDisplaySize(GAME_W * 1.2, GAME_H * 1.5)
      .setTint(this.theme.vignette)
      .setDepth(DEPTH.vignette);
    this.decor = new Decor(this, this.theme);

    // วงแสงใต้ฮีโร่ — ให้มองเห็นตัวเองชัดท่ามกลางศัตรูขนาดเท่ากัน
    this.heroGlow = this.add
      .image(0, 0, 'glow')
      .setTint(hero.accent)
      .setAlpha(0.45)
      .setScale(1.1, 0.55)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(DEPTH.player - 1);
    this.heroImg = this.add.image(0, 0, `hero_${hero.id}`).setDepth(DEPTH.player);
    if (save.skinUnlocked && save.useSkin) this.heroImg.setTint(0xa8f0ff);
    this.hpBar = this.add.graphics().setDepth(DEPTH.player + 1);
    cam.startFollow(this.heroImg, false, 0.15, 0.15);

    this.fx = new Effects(this);
    this.dmgNums = new DamageNumbers(this);
    this.skills = new SkillSystem(this, this);
    this.hazards = new Hazards(this, this);
    this.bossAI = new BossAI(this);
    this.actions = new Actions(this);
    this.director = new Director(this, this, this.rng, this.mode === 'endless', {
      altarDone: (x, y) => this.altarDone(x, y),
      moon: (on) => this.vignette.setTint(on ? 0x4a0a10 : this.theme.vignette),
    });
    // ไม่จับ (capture) ปุ่มเพิ่ม: Space/Shift/E/Q ยังใช้กับหน้าเมนู HTML ได้ตามปกติ
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SPACE,SHIFT,E,Q', false) as Keys;
    this.input.keyboard!.addCapture('W,A,S,D,UP,DOWN,LEFT,RIGHT');
    // ใช้ event 'down' แทนการถาม JustDown ทุกเฟรม: แตะปุ่มเร็วแค่ไหน (กด-ปล่อยในเฟรมเดียว) ก็ไม่หลุด
    for (const key of [this.keys.SPACE, this.keys.SHIFT]) key.on('down', () => (this.wantDash = true));
    for (const key of [this.keys.E, this.keys.Q]) key.on('down', () => (this.wantUlt = true));

    this.bindBus();
    this.scene.launch('Hud');
    bus.emit('ui:toast', `${t('tier', { n: tier.tier })} — ${t(this.theme.name)}`, 'info');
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
    on('act:dash', () => (this.wantDash = true));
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
    this.director.update(dt, this.cameras.main);
    this.updateSpawns(dt);
    this.updateEnemies(dt);
    this.hazards.update(dt);
    this.rebuildGrid();
    this.skills.update(dt);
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
    const k = this.keys;
    let mx = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
    let my = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
    if (touchInput.active) {
      mx = touchInput.x;
      my = touchInput.y;
    }
    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }
    const act = this.actions;
    if (this.wantDash) act.dash(mx, my);
    if (this.wantUlt) act.ult();
    this.wantDash = this.wantUlt = false;
    act.update(dt);

    const run = this.run;
    const st = run.stats;
    const p = this.player;
    const moving = len > 0.1;
    if (act.dashing <= 0) {
      const speed = BASE_MOVE_SPEED * st.speed * act.speedMul;
      p.x += mx * speed * dt;
      p.y += my * speed * dt;
    }
    if (moving) p.facing = Math.atan2(my, mx);
    if (mx < -0.1) this.heroImg.setFlipX(true);
    else if (mx > 0.1) this.heroImg.setFlipX(false);

    const bob = moving ? Math.sin(this.now * 14) * 0.06 : 0;
    this.heroImg.setPosition(p.x, p.y).setScale(1 - bob * 0.5, 1 + bob);
    this.heroGlow.setPosition(p.x, p.y + 12).setAlpha(0.4 + Math.sin(this.now * 3) * 0.08);

    if (this.iframes > 0) this.iframes -= dt;
    if (act.ghostT > 0 || act.dashing > 0) this.heroImg.setAlpha(0.5);
    else if (this.iframes > 0) this.heroImg.setAlpha(Math.floor(this.iframes * 20) % 2 ? 0.45 : 1);
    else this.heroImg.setAlpha(1);

    if (st.regen > 0) run.heal(st.regen * dt);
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
    if (this.wardUp) g.lineStyle(2, 0xc0cbdc, 0.9).strokeCircle(p.x, p.y, 20);
  }

  hurtPlayer(amount: number): void {
    if (amount <= 0 || this.iframes > 0 || this.actions.invuln > 0 || this.ended) return;
    this.iframes = PLAYER_IFRAMES;
    if (this.wardUp) {
      this.wardUp = false;
      this.wardT = this.run.fx.ward;
      sfx('block');
      this.fx.ring(this.player.x, this.player.y, 46, 0xc0cbdc, 0.3, this.player);
      return;
    }
    const dmg = Math.max(1, amount - this.run.stats.armor);
    this.run.hp -= dmg;
    sfx('hurt');
    if (settings.shake) this.cameras.main.shake(120, 0.006);
    this.cameras.main.flash(80, 120, 0, 0, false);
    if (this.run.hp <= 0) {
      this.run.hp = 0;
      this.endRun(false);
    }
  }

  // ═══════════════════════════ spawning ═══════════════════════════
  private updateSpawns(dt: number): void {
    const run = this.run;
    const tier = run.tier;
    const minute = Math.floor(this.now / 60);
    const [lo, hi] = ENDLESS_LOOP;
    const wave = this.cleared ? WAVES[lo + (minute % (hi - lo + 1))] : WAVES[Math.min(WAVES.length - 1, minute)];
    this.spawnAcc += wave.rate * tier.spawn * this.director.spawnMul * (run.cursed('swarm') ? 1.35 : 1) * dt;
    while (this.spawnAcc >= 1) {
      this.spawnAcc -= 1;
      if (this.enemies.length >= MAX_ENEMIES) {
        this.spawnAcc = 0;
        break;
      }
      this.spawnNormal(wave);
    }

    if (this.minibossIdx < MINIBOSS_TIMES.length && this.now >= MINIBOSS_TIMES[this.minibossIdx]) {
      const def = ENEMIES[MINIBOSS_ORDER[this.minibossIdx]];
      this.minibossIdx++;
      this.setBossTarget(this.spawnSpecial(def));
      this.toast(t('minibossIncoming', { name: t(def.name) }), 'warn');
    }
    if (!this.bossSpawned && this.now >= RUN_DURATION) {
      this.bossSpawned = true;
      const def = ENEMIES[BOSS_BY_THEME[tier.theme]];
      this.setBossTarget(this.spawnSpecial(def));
      // โหมดไม่สิ้นสุดไม่มีผู้คุมวิญญาณมาบังคับจบรอบ
      if (this.mode !== 'endless') this.wardenTimes.push({ at: this.now + tier.wardenAfterBoss, life: -1 });
      this.toast(t('bossIncoming', { name: t(def.name) }), 'danger');
    }
    if (this.cleared && this.now >= this.nextBossAt) {
      this.nextBossAt = Infinity;
      const def = ENEMIES[BOSS_IDS[Math.floor(this.rng() * BOSS_IDS.length)]];
      this.setBossTarget(this.spawnSpecial(def, 1 + ENDLESS_HP_STEP * this.endlessCycle));
      this.toast(t('bossIncoming', { name: t(def.name) }), 'danger');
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

  private ringPos(): { x: number; y: number } {
    const a = Math.random() * Math.PI * 2;
    return { x: this.player.x + Math.cos(a) * SPAWN_RING, y: this.player.y + Math.sin(a) * SPAWN_RING };
  }

  private takeEnemy(def: EnemyDef): Enemy {
    const e = this.enemyPool.pop() ?? new Enemy(this);
    e.idx = this.enemies.length;
    this.enemies.push(e);
    this.countBy[def.id] = (this.countBy[def.id] ?? 0) + 1;
    return e;
  }

  /** ตัวคูณ HP ของศัตรูธรรมดา ณ เวลานี้ (ระดับ × เวลา × รอบของโหมดไม่สิ้นสุด) */
  private hpScale(): number {
    return this.run.tier.hp * (1 + (HP_GROWTH_PER_MIN * this.now) / 60) * (1 + ENDLESS_HP_STEP * this.endlessCycle);
  }

  private spawnNormal(wave: WaveDef): void {
    let total = 0;
    for (const w of Object.values(wave.weights)) total += w;
    let r = Math.random() * total;
    let id = 'zombie';
    for (const [k, w] of Object.entries(wave.weights)) {
      r -= w;
      if (r <= 0) {
        id = k;
        break;
      }
    }
    if ((this.countBy[id] ?? 0) >= (CAPS[id] ?? Infinity)) id = 'skeleton';
    const { x, y } = this.ringPos();
    const elite = Math.random() < wave.elite * (this.run.cursed('elites') ? 3 : 1);
    this.spawnAt(ENEMIES[id], x, y, { elite, quiet: true });
  }

  spawnAt(def: EnemyDef, x: number, y: number, opts: SpawnOpts = {}): Enemy | null {
    const normal = def.kind === 'normal';
    if (normal && this.enemies.length >= MAX_ENEMIES) return null;
    const tier = this.run.tier;
    const elite = !!opts.elite;
    let affix: Affix | null = null;
    if (elite && (this.run.cursed('elites') || Math.random() < 0.5)) affix = AFFIX_IDS[Math.floor(Math.random() * AFFIX_IDS.length)];
    const hp = def.hp * (normal ? this.hpScale() * (elite ? 8 : 1) : tier.hp) * (opts.hpMul ?? 1);
    let speed = def.speed;
    if (normal) speed *= tier.speed * (0.9 + Math.random() * 0.2) * (affix === 'swift' ? 1.45 : 1);
    else if (def.kind !== 'warden') speed *= tier.speed;
    const e = this.takeEnemy(def);
    e.spawn(def, x, y, hp, def.damage * tier.dmg, speed, elite, this.theme.enemyTint, affix);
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
    const last = this.enemies.pop()!;
    if (last !== e) {
      this.enemies[e.idx] = last;
      last.idx = e.idx;
    }
    this.enemyPool.push(e);
  }

  // ═══════════════════════════ enemies ═══════════════════════════
  private updateEnemies(dt: number): void {
    const px = this.player.x;
    const py = this.player.y;
    const now = this.now;
    const run = this.run;
    const knockDecay = Math.min(1, dt * 8);
    const speedMul = this.director.speedMul * (run.cursed('haste') ? 1.18 : 1);
    const chill = run.reso.frost ? RESO.chillSlow : CHILL_SLOW;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const def = e.def;
      if (e.life > 0) {
        e.life -= dt;
        if (e.life <= 0) {
          this.fx.burst(e.x, e.y, 0x222222, 20);
          if (def.id === 'mimic') this.toast(t('evMimicGone'), 'info');
          this.removeEnemy(e);
          continue;
        }
      }
      if (e.hexT > 0 && (e.hexT -= dt) <= 0) e.hex = 0;
      if (e.slowT > 0 && (e.slowT -= dt) <= 0) e.slow = 0;
      if (e.chillT > 0) e.chillT -= dt;
      if (e.shockT > 0) e.shockT -= dt;
      if (e.stunT > 0) e.stunT -= dt;
      // ดาเมจต่อเนื่อง (เผาไหม้ + พิษ) ทุกครึ่งวินาที
      if (e.burnT > 0 || e.poisonT > 0) {
        e.dotAcc += dt;
        if (e.dotAcc >= 0.5) {
          e.dotAcc -= 0.5;
          this.rawDamage(e, (e.burnT > 0 ? e.burnDps : 0) * 0.5 + (e.poisonT > 0 ? e.poisonDps * e.poison : 0) * 0.5);
          if (!e.alive) continue;
        }
        if (e.burnT > 0 && (e.burnT -= dt) <= 0) e.burnDps = 0;
        if (e.poisonT > 0 && (e.poisonT -= dt) <= 0) e.poison = e.poisonDps = 0;
      }

      let dx = px - e.x;
      let dy = py - e.y;
      const d = Math.hypot(dx, dy) || 1;

      // ศัตรูธรรมดาที่หลุดไกล → ย้ายมาเกิดใหม่ด้านหน้า (ตัวที่มีอายุจำกัด เช่นหีบเดินได้ ปล่อยให้หนีไป)
      if (d > DESPAWN_DIST && def.kind === 'normal' && e.life < 0) {
        const pos = this.ringPos();
        e.x = pos.x;
        e.y = pos.y;
        continue;
      }

      dx /= d;
      dy /= d;
      const boss = def.kind !== 'normal';
      let slow = e.slow;
      if (e.chillT > 0) slow = Math.max(slow, boss ? chill * 0.5 : chill);
      const sp = e.stunT > 0 ? 0 : e.speed * speedMul * (1 - slow);
      let vx = dx * sp;
      let vy = dy * sp;
      let contact = e.damage;

      if (def.phases) {
        this.bossAI.update(e, dt, d);
        const k = this.bossAI.speedOf(e);
        vx *= k;
        vy *= k;
      }

      if (e.state !== 0) {
        // ตั้งท่า → พุ่งตามเส้นที่ล็อกไว้ → พัก (อัศวินคลั่งและบอส)
        const c = def.charge!;
        if (e.stunT > 0 && e.state === 1) {
          e.state = 0;
          e.aiT = 1;
        } else {
          e.stateT -= dt;
          if (e.state === 1) {
            vx = vy = 0;
            const reach = c.speed * c.time;
            this.hazards.line(e.x, e.y, e.x + e.dirX * reach, e.y + e.dirY * reach, e.radius * 2, 1 - e.stateT / c.windup);
            if (e.stateT <= 0) {
              e.state = 2;
              e.stateT = c.time;
            }
          } else if (e.state === 2) {
            vx = e.dirX * c.speed;
            vy = e.dirY * c.speed;
            contact = e.damage * 1.5;
            if (e.stateT <= 0) {
              e.state = 3;
              e.stateT = c.rest;
            }
          } else {
            vx *= 0.25;
            vy *= 0.25;
            if (e.stateT <= 0) {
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
          e.dirX = dx;
          e.dirY = dy;
        }
      } else if (def.ai === 'shooter' || def.ai === 'summoner') {
        const range = def.range ?? 250;
        if (d < range - 50) {
          vx = -dx * sp * 0.8;
          vy = -dy * sp * 0.8;
        } else if (d < range + 30) {
          const side = (e.id % 2 ? 1 : -1) * sp * 0.6;
          vx = -dy * side;
          vy = dx * side;
        }
        if ((e.aiT -= dt) <= 0 && e.stunT <= 0) {
          if (def.shot) {
            if (d < range + 140) {
              this.shoot(e.x, e.y, Math.atan2(dy, dx), def.shot.speed, e.damage);
              e.aiT = def.shot.every;
            } else e.aiT = 0.4;
          } else if (def.summon) {
            e.aiT = def.summon.every;
            if (d < 720) {
              this.fx.ring(e.x, e.y, 60, 0xd176d0, 0.35);
              for (let n = 0; n < def.summon.count; n++) {
                this.spawnAt(ENEMIES[def.summon.id], e.x + (Math.random() - 0.5) * 70, e.y + (Math.random() - 0.5) * 70, { quiet: true });
              }
            }
          }
        }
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

      // แยกตัวไม่ให้ซ้อนกัน (ทำสลับเฟรมเพื่อประหยัด)
      if (!boss && e.state !== 2 && (this.frame + i) % 2 === 0) {
        const near = this.grid.query(e.x, e.y, e.radius * 2, this.buf);
        let sx = 0;
        let sy = 0;
        for (let j = 0; j < near.length; j++) {
          const o = near[j];
          if (o === e || !o.alive) continue;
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

      if (contact > 0 && d < e.radius + PLAYER_RADIUS) this.hurtPlayer(contact);

      e.sprite.setPosition(e.x, e.y).setFlipX(def.ai === 'flee' ? dx > 0 : dx < 0);
      if (e.flash > 0) e.flash -= dt;
      const key =
        e.flash > 0 ? 1 : e.marked ? 2 : e.stunT > 0 ? 4 : e.burnT > 0 ? 5 : e.poisonT > 0 ? 6 : e.chillT > 0 ? 7 : e.shockT > 0 ? 8 : e.hex > 0 ? 3 : 0;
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
            : e.baseTint;
          e.sprite.setTintMode(Phaser.TintModes.MULTIPLY).setTint(tint);
        }
      }
    }
  }

  shoot(x: number, y: number, angle: number, speed: number, damage: number): void {
    if (this.bullets.length >= MAX_BULLETS) return;
    const bl = this.bulletPool.pop() ?? new EnemyBullet(this);
    bl.fire(x, y, angle, speed, damage);
    this.bullets.push(bl);
  }

  private rebuildGrid(): void {
    this.grid.clear();
    for (const e of this.enemies) this.grid.insert(e);
  }

  // ═══════════════════════════ World API ═══════════════════════════
  // หมายเหตุ: ใช้ bufQ แยกจาก buf — damage() เรียก inRadius ได้ (ปฏิกิริยาธาตุ) ขณะที่ลูปกระสุนยังวน buf อยู่
  nearest(x: number, y: number, r: number, n: number): Enemy[] {
    const list = this.grid.query(x, y, r, this.bufQ);
    const r2 = r * r;
    const out: { e: Enemy; d: number }[] = [];
    for (const e of list) {
      if (!e.alive || e.def.kind === 'warden') continue;
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d <= r2) out.push({ e, d });
    }
    out.sort((a, b) => a.d - b.d);
    return out.slice(0, n).map((o) => o.e);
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

  randomVisible(n: number): Enemy[] {
    const v = this.cameras.main.worldView;
    const vis = this.enemies.filter((e) => e.alive && e.def.kind !== 'warden' && v.contains(e.x, e.y));
    Phaser.Utils.Array.Shuffle(vis);
    return vis.slice(0, n);
  }

  fire(spec: ProjectileSpec): void {
    const p = this.projPool.pop() ?? new Projectile(this);
    if (spec.mode === 'boomerang') spec.life = 5; // กลับมาหาผู้เล่นเสมอ (กันค้างด้วยอายุ)
    p.fire(spec);
    this.projectiles.push(p);
  }

  /** ธาตุของการโจมตี: จากสกิล / ท่าไม้ตาย / ไอเทมที่ทำให้กายภาพติดพิษ */
  private elementOf(skillId: string, dtype: DamageType): Element | undefined {
    const el = SKILL_MAP[skillId]?.element ?? (skillId === ULT_FIRE ? 'fire' : skillId === ULT_FROST ? 'frost' : undefined);
    return el ?? (dtype === 'phys' && this.run.fx.venom > 0 ? 'poison' : undefined);
  }

  damage(e: Enemy, base: number, dtype: DamageType, skillId: string, knock = 0, fromX?: number, fromY?: number): void {
    if (!e.alive || e.def.kind === 'warden') return;
    const run = this.run;
    const st = run.stats;
    const passive = run.hero.passive;
    let dmg = base * (dtype === 'phys' ? st.physDmg : st.magicDmg);
    if (dtype === 'phys' && e.hex > 0) dmg *= 1 + HEX_PER_STACK * e.hex;
    if (e.shockT > 0) dmg *= 1 + (run.reso.shock ? RESO.shockAmp : SHOCK_AMP);
    if (e.affix === 'armored') dmg *= 0.5;
    let crit = Math.random() < st.critChance;
    let critMult = st.critMult;
    if (e.marked) {
      crit = true;
      critMult += MARK_CRIT_BONUS;
      e.marked = false;
    } else if (passive === 'mark' && Math.random() < MARK_CHANCE) {
      e.marked = true;
    }
    if (crit) dmg *= critMult;
    if (passive === 'hex' && dtype === 'magic') {
      e.hex = Math.min(HEX_MAX_STACKS, e.hex + 1);
      e.hexT = HEX_DURATION;
    }
    const el = this.elementOf(skillId, dtype);
    if (el) {
      const boosted = this.applyElement(e, el, dmg);
      if (boosted > dmg) crit = true; // แตกร้าว: แสดงเป็นตัวเลขใหญ่แบบคริ
      dmg = boosted;
    }

    e.hp -= dmg;
    e.flash = 0.07;
    this.dmgNums.spawn(e.x, e.y - e.radius, dmg, crit);
    sfx('hit');
    if (knock > 0 && e.def.kind === 'normal' && e.affix !== 'armored' && e.state !== 2 && fromX !== undefined && fromY !== undefined) {
      const a = Math.atan2(e.y - fromY, e.x - fromX);
      const k = e.elite ? knock * 0.3 : knock;
      e.kx += Math.cos(a) * k;
      e.ky += Math.sin(a) * k;
    }
    if (e.hp <= 0) this.killEnemy(e);
  }

  rawDamage(e: Enemy, amount: number): void {
    if (!e.alive || amount <= 0 || e.def.kind === 'warden') return;
    e.hp -= e.affix === 'armored' ? amount * 0.5 : amount;
    if (e.hp <= 0) this.killEnemy(e);
  }

  /** ติดสถานะของธาตุ และก่อปฏิกิริยากับสถานะที่ศัตรูติดอยู่ — คืนดาเมจของการตีครั้งนี้ (แตกร้าวทำให้เพิ่ม) */
  private applyElement(e: Enemy, el: Element, dmg: number): number {
    const run = this.run;
    if (this.now >= e.reactAt) {
      let r: ReactionId | null = null;
      if (e.burnT > 0) r = reactionOf(el, 'fire');
      if (!r && e.chillT > 0) r = reactionOf(el, 'frost');
      if (!r && e.shockT > 0) r = reactionOf(el, 'shock');
      if (!r && e.poison > 0) r = reactionOf(el, 'poison');
      if (r) {
        e.reactAt = this.now + REACT_CD;
        run.reactions++;
        sfx('react');
        dmg = this.react(e, r, dmg);
      }
    }
    switch (el) {
      case 'fire':
        e.burnT = BURN_DUR;
        e.burnDps = Math.max(e.burnDps, dmg * BURN_RATE * (run.reso.fire ? RESO.burnRate : 1));
        break;
      case 'frost':
        e.chillT = CHILL_DUR;
        break;
      case 'shock':
        e.shockT = SHOCK_DUR;
        break;
      case 'poison':
        this.poison(e, 1, dmg * POISON_RATE);
        break;
    }
    return dmg;
  }

  private poison(e: Enemy, stacks: number, dps: number): void {
    e.poison = Math.min(this.run.reso.poison ? RESO.poisonMax : POISON_MAX, e.poison + stacks);
    e.poisonT = POISON_DUR;
    e.poisonDps = Math.max(e.poisonDps, dps);
  }

  private react(e: Enemy, r: ReactionId, dmg: number): number {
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
        this.fx.ring(x, y, BLAST_RADIUS, color, 0.3);
        for (const o of this.inRadius(x, y, BLAST_RADIUS)) if (o !== e) this.rawDamage(o, dmg * 0.5 * stacks);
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
        this.fx.ring(x, y, SPREAD_RADIUS, color, 0.3);
        for (const o of this.inRadius(x, y, SPREAD_RADIUS)) if (o !== e) this.poison(o, stacks, dps);
        return dmg;
      }
    }
  }

  private killEnemy(e: Enemy): void {
    const { x, y, def, elite, affix, maxHp, poison, poisonDps } = e;
    const hit = e.damage;
    const run = this.run;
    run.kills++;
    run.killsBy[def.id] = (run.killsBy[def.id] ?? 0) + 1;
    if (run.fx.siphon > 0) run.heal(run.fx.siphon);
    this.fx.burst(x, y, KILL_COLORS[def.id] ?? 0xffffff, def.kind === 'normal' ? 5 : 40);
    this.removeEnemy(e);
    if (this.bossTarget === e) {
      this.bossTarget = null;
      for (const o of this.enemies) if (o.def.kind === 'boss' || o.def.kind === 'miniboss') this.setBossTarget(o);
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
      if (settings.shake) this.cameras.main.shake(250, 0.006);
      return;
    }
    if (def.id === 'mimic') {
      run.mimics++;
      this.dropPickup('chest', x, y, 1);
      this.dropGem(x, y + 14, def.xp);
      this.toast(t('evMimicDone'), 'item');
      return;
    }
    this.dropGem(x, y, def.xp * (elite ? 5 : 1) * this.director.xpMul);
    if (elite) this.dropPickup('chest', x, y + 10, 1);
    else if (!run.cursed('famine') && Math.random() < 0.004) this.dropPickup('heal', x, y + 8, 1);

    // ── ผลตอนตาย: ระเบิด (มีสัญญาณเตือน โดนทั้งผู้เล่นและศัตรู) / แตกตัว
    const boom = def.death?.explode;
    if (boom) this.hazards.add({ x, y, r: boom.radius, delay: boom.delay, dmg: hit * 1.5, enemyDmg: maxHp * 1.5, color: 0xffc070 });
    else if (affix === 'volatile') this.hazards.add({ x, y, r: 90, delay: 0.6, dmg: hit * 1.2, enemyDmg: maxHp * 0.4, color: 0xff8a5a });
    const split = def.death?.split;
    if (split) {
      for (let i = 0; i < split.count; i++) {
        this.spawnAt(ENEMIES[split.id], x + (Math.random() - 0.5) * 30, y + (Math.random() - 0.5) * 30, { quiet: true });
      }
    }
    // ── ผลจากไอเทม (หน่วงเล็กน้อย: ระเบิดลูกโซ่จะไม่เรียกซ้อนกันลึก)
    if (run.fx.corpseBlast > 0 && Math.random() < run.fx.corpseBlast) {
      this.delay(0.08, () => {
        this.fx.ring(x, y, 70, 0xffb061, 0.25);
        for (const o of this.inRadius(x, y, 70)) this.rawDamage(o, Math.max(20, maxHp * 0.4));
      });
    }
    if (run.fx.plague > 0 && poison > 0) {
      this.delay(0.05, () => {
        for (const o of this.inRadius(x, y, SPREAD_RADIUS)) this.poison(o, poison, poisonDps);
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
    this.nextBossAt = this.now + ENDLESS_BOSS_EVERY;
    this.dropPickup('core', x - 14, y, 1);
    this.dropPickup('chest', x + 14, y, 1);
    this.dropGem(x, y + 16, 150);
    sfx('evolve');
    this.toast(t('endlessOn', { n: this.endlessCycle }), 'warn');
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
            const tgt = this.nearest(p.x, p.y, 420, 1)[0] ?? null;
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
            if (p.dist >= p.maxDist) p.returning = true;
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
          if (!e.alive) continue;
          const rr = p.radius + e.radius;
          if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 > rr * rr) continue;
          if (p.mode === 'boomerang') {
            if (now < (e.hitCd.get(p.skillId) ?? 0)) continue;
            e.hitCd.set(p.skillId, now + 0.35);
          } else {
            if (p.hit.has(e.id)) continue;
            p.hit.add(e.id);
          }
          this.damage(e, p.damage, p.dtype, p.skillId, 45, p.x - p.vx, p.y - p.vy);
          if (p.mode !== 'boomerang' && --p.pierce < 0) dead = true;
        }
      }

      if (dead) {
        p.kill();
        this.projectiles[i] = this.projectiles[this.projectiles.length - 1];
        this.projectiles.pop();
        this.projPool.push(p);
      }
    }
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
        this.hurtPlayer(b.damage);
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
    if (this.gemCount >= MAX_GEMS) {
      // รวมเข้ากับเม็ดที่ใกล้ที่สุด แทนการสร้างเม็ดใหม่
      let best: Pickup | null = null;
      let bd = Infinity;
      for (const p of this.pickups) {
        if (p.kind !== 'xp' || p.magnet) continue;
        const d = (p.x - x) ** 2 + (p.y - y) ** 2;
        if (d < bd) {
          bd = d;
          best = p;
        }
      }
      if (best) {
        best.addValue(value);
        return;
      }
    }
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
      if (!p.magnet && d2 < (p.kind === 'xp' ? r2 : 40 * 40)) p.magnet = true;
      if (p.magnet) {
        p.vel = Math.min(800, p.vel + 1400 * dt);
        const d = Math.sqrt(d2) || 1;
        p.x += (dx / d) * p.vel * dt;
        p.y += (dy / d) * p.vel * dt;
        p.sprite.setPosition(p.x, p.y);
      } else if (p.kind !== 'xp') {
        p.sprite.setPosition(p.x, p.y + Math.sin(this.now * 4 + p.bob) * 3);
      }
      if (d2 < collect2) {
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
        run.heal(run.stats.maxHp * 0.3);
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
        else bus.emit('ui:toast', t('coreStored'), 'info');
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

  // ═══════════════════════════ modals (level up / evolution) ═══════════════════════════
  private queueModal(kind: ModalKind): void {
    if (kind === 'core' && this.modalQueue.includes('core')) return;
    this.modalQueue.push(kind);
    this.processModals();
  }

  private processModals(): void {
    if (this.modalOpen || this.ended) return;
    const kind = this.modalQueue.shift();
    if (!kind) return;
    if (kind === 'core') {
      const opts = this.run.evolvable();
      if (!opts.length || this.run.cores <= 0) return this.processModals();
      this.openModal();
      bus.emit('ui:core', opts.map((s) => s.def.id));
      return;
    }
    sfx('levelup');
    this.offer = this.run.generateOffer(3);
    this.openModal();
    this.emitOffer();
  }

  private openModal(): void {
    this.modalOpen = true;
    this.scene.pause();
  }

  private closeModal(): void {
    this.modalOpen = false;
    this.scene.resume();
    if (this.run.cores > 0 && this.run.evolvable().length) this.queueModal('core');
    else this.processModals();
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
    this.offer = this.run.generateOffer(3);
    this.emitOffer();
  }

  private banishOffer(i: number): void {
    const o = this.offer[i];
    if (!this.modalOpen || !o || this.run.banishes <= 0 || (o.kind !== 'skill_new' && o.kind !== 'item')) return;
    this.run.banishes--;
    this.run.banned.add(o.id);
    this.offer = this.run.generateOffer(3);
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
    this.closeModal();
  }

  // ═══════════════════════════ end ═══════════════════════════
  private endRun(victory: boolean): void {
    if (this.ended) return;
    this.ended = true;
    const run = this.run;
    const won = victory || this.cleared;
    sfx(victory ? 'evolve' : 'death');
    const curses = [...run.curses];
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
      dailyDate: this.init_.dailyDate,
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
      rewards,
    };
    if (!victory) this.heroImg.setTint(0x555555).setAngle(90);
    this.time.delayedCall(1000, () => {
      this.scene.pause();
      bus.emit('ui:runEnd', payload);
    });
  }
}
