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
import { recordRun, save } from '../core/save';
import { settings } from '../core/settings';
import { sfx } from '../core/sfx';
import { SpatialGrid } from '../core/SpatialGrid';
import type { DamageType } from '../core/types';
import { getTier, WARDEN_PATROL_LIFETIME } from '../data/difficulty';
import { BOSS_ID, ENEMIES, MINIBOSS_ORDER, WARDEN_ID, type EnemyDef } from '../data/enemies';
import { HERO_MAP, HEX_DURATION, HEX_MAX_STACKS, HEX_PER_STACK, MARK_CHANCE, MARK_CRIT_BONUS, type HeroId } from '../data/heroes';
import { ITEM_MAP, type ItemDef } from '../data/items';
import { THEMES, type ThemeDef } from '../data/themes';
import { HP_GROWTH_PER_MIN, WAVES, type WaveDef } from '../data/waves';
import { Enemy } from '../entities/Enemy';
import { Pickup, type PickupKind } from '../entities/Pickup';
import { EnemyBullet, Projectile, type ProjectileSpec } from '../entities/Projectile';
import { t } from '../i18n';
import { DamageNumbers } from '../systems/DamageNumbers';
import { Decor } from '../systems/Decor';
import { Effects } from '../systems/Effects';
import { RunState, type Offer } from '../systems/RunState';
import { SkillSystem } from '../systems/SkillSystem';
import type { World } from '../systems/World';

/** ผู้เล่นที่ตั้งค่าลดการเคลื่อนไหว: ไม่กะพริบแถบ HP */
const CALM = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface GameInit {
  heroId: HeroId;
  tier: number;
}

export interface RunEndPayload {
  victory: boolean;
  time: number;
  kills: number;
  level: number;
  heroId: HeroId;
  tier: number;
  rewards: ReturnType<typeof recordRun>;
}

type ModalKind = 'levelup' | 'core';
type Keys = Record<'W' | 'A' | 'S' | 'D' | 'UP' | 'DOWN' | 'LEFT' | 'RIGHT', Phaser.Input.Keyboard.Key>;

const SPAWN_RING = Math.hypot(GAME_W / 2, GAME_H / 2) + 50;
const DESPAWN_DIST = SPAWN_RING + 500;
const KILL_COLORS: Record<string, number> = { zombie: 0x8fb36a, bat: 0x9a6fd0, skeleton: 0xa8744a, ghost: 0xcfe8ff, brute: 0xb09a86 };

export class GameScene extends Phaser.Scene implements World {
  run!: RunState;
  readonly player = { x: 0, y: 0, facing: 0 };
  fx!: Effects;
  now = 0;
  /** มินิบอส/บอสที่กำลังสู้ (HUD แสดงแถบ HP) */
  bossTarget: Enemy | null = null;

  private init_!: GameInit;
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
    this.run = new RunState(hero, tier);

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
    this.bossTarget = null;
    this.player.x = this.player.y = this.player.facing = 0;
    this.wardenTimes = tier.wardenPatrols.map((at) => ({ at, life: WARDEN_PATROL_LIFETIME }));

    const cam = this.cameras.main;
    cam.setBackgroundColor(this.theme.bg);
    this.ground = this.add.tileSprite(0, 0, GAME_W, GAME_H, `ground_${this.theme.id}`).setOrigin(0).setScrollFactor(0).setDepth(DEPTH.ground);
    this.add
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
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT') as Keys;

    this.bindBus();
    this.scene.launch('Hud');
    bus.emit('ui:toast', `${t('tier', { n: tier.tier })} — ${t(this.theme.name)}`, 'info');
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

    this.processDelays(dt);
    this.updatePlayer(dt);
    this.updateSpawns(dt);
    this.updateEnemies(dt);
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
    const st = this.run.stats;
    const speed = BASE_MOVE_SPEED * st.speed;
    const p = this.player;
    p.x += mx * speed * dt;
    p.y += my * speed * dt;
    const moving = len > 0.1;
    if (moving) p.facing = Math.atan2(my, mx);
    if (mx < -0.1) this.heroImg.setFlipX(true);
    else if (mx > 0.1) this.heroImg.setFlipX(false);

    const bob = moving ? Math.sin(this.now * 14) * 0.06 : 0;
    this.heroImg.setPosition(p.x, p.y).setScale(1 - bob * 0.5, 1 + bob);
    this.heroGlow.setPosition(p.x, p.y + 12).setAlpha(0.4 + Math.sin(this.now * 3) * 0.08);

    if (this.iframes > 0) {
      this.iframes -= dt;
      this.heroImg.setAlpha(Math.floor(this.iframes * 20) % 2 ? 0.45 : 1);
    } else this.heroImg.setAlpha(1);

    const run = this.run;
    if (st.regen > 0) run.hp = Math.min(st.maxHp, run.hp + st.regen * dt);

    const g = this.hpBar;
    g.clear();
    const w = 30;
    const ratio = Math.max(0, run.hp / st.maxHp);
    // ขอบสีเดียวกับเส้นขอบสไปรต์ + HP แดงแบบเดียวกับ HUD (กะพริบเมื่อเหลือน้อย)
    const low = !CALM && ratio <= 0.35 && Math.floor(this.time.now / 160) % 2 === 0;
    g.fillStyle(0x3f2631).fillRect(p.x - w / 2 - 2, p.y + 17, w + 4, 7);
    g.fillStyle(0x181425).fillRect(p.x - w / 2, p.y + 19, w, 3);
    g.fillStyle(low ? 0xff706d : 0xe84537).fillRect(p.x - w / 2, p.y + 19, Math.ceil(w * ratio), 3);
  }

  private hurtPlayer(amount: number): void {
    if (this.iframes > 0 || this.ended) return;
    const dmg = Math.max(1, amount - this.run.stats.armor);
    this.run.hp -= dmg;
    this.iframes = PLAYER_IFRAMES;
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
    const tier = this.run.tier;
    const wave = WAVES[Math.min(WAVES.length - 1, Math.floor(this.now / 60))];
    this.spawnAcc += wave.rate * tier.spawn * dt;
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
      bus.emit('ui:toast', t('minibossIncoming', { name: t(def.name) }), 'warn');
    }
    if (!this.bossSpawned && this.now >= RUN_DURATION) {
      this.bossSpawned = true;
      const def = ENEMIES[BOSS_ID];
      this.setBossTarget(this.spawnSpecial(def));
      this.wardenTimes.push({ at: this.now + tier.wardenAfterBoss, life: -1 });
      bus.emit('ui:toast', t('bossIncoming', { name: t(def.name) }), 'danger');
    }
    for (let i = this.wardenTimes.length - 1; i >= 0; i--) {
      const w = this.wardenTimes[i];
      if (this.now < w.at) continue;
      this.wardenTimes.splice(i, 1);
      const def = ENEMIES[WARDEN_ID];
      const e = this.spawnSpecial(def);
      e.life = w.life;
      bus.emit('ui:toast', t('wardenIncoming', { name: t(def.name) }), 'danger');
    }
  }

  private ringPos(): { x: number; y: number } {
    const a = Math.random() * Math.PI * 2;
    return { x: this.player.x + Math.cos(a) * SPAWN_RING, y: this.player.y + Math.sin(a) * SPAWN_RING };
  }

  private takeEnemy(): Enemy {
    const e = this.enemyPool.pop() ?? new Enemy(this);
    e.idx = this.enemies.length;
    this.enemies.push(e);
    return e;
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
    const def = ENEMIES[id];
    const tier = this.run.tier;
    const elite = Math.random() < wave.elite;
    const hp = def.hp * tier.hp * (1 + (HP_GROWTH_PER_MIN * this.now) / 60) * (elite ? 8 : 1);
    const speed = def.speed * tier.speed * (0.9 + Math.random() * 0.2);
    const { x, y } = this.ringPos();
    this.takeEnemy().spawn(def, x, y, hp, def.damage * tier.dmg, speed, elite, this.theme.enemyTint);
  }

  private spawnSpecial(def: EnemyDef): Enemy {
    const tier = this.run.tier;
    const { x, y } = this.ringPos();
    const e = this.takeEnemy();
    e.spawn(def, x, y, def.hp * tier.hp, def.damage * tier.dmg, def.speed * (def.kind === 'warden' ? 1 : tier.speed), false, 0xffffff);
    sfx('boss');
    if (settings.shake) this.cameras.main.shake(300, 0.004);
    return e;
  }

  /** แถบ HP บนจอ: บอสใหญ่มาก่อนมินิบอสเสมอ */
  private setBossTarget(e: Enemy): void {
    const cur = this.bossTarget;
    if (cur && cur.alive && cur.def.kind === 'boss' && e.def.kind !== 'boss') return;
    this.bossTarget = e;
  }

  private removeEnemy(e: Enemy): void {
    e.kill();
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
    const knockDecay = Math.min(1, dt * 8);

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.life > 0) {
        e.life -= dt;
        if (e.life <= 0) {
          this.fx.burst(e.x, e.y, 0x222222, 20);
          this.removeEnemy(e);
          continue;
        }
      }
      if (e.hexT > 0 && (e.hexT -= dt) <= 0) e.hex = 0;
      if (e.slowT > 0 && (e.slowT -= dt) <= 0) e.slow = 0;

      let dx = px - e.x;
      let dy = py - e.y;
      const d = Math.hypot(dx, dy) || 1;

      // ศัตรูธรรมดาที่หลุดไกล → ย้ายมาเกิดใหม่ด้านหน้า
      if (d > DESPAWN_DIST && e.def.kind === 'normal') {
        const pos = this.ringPos();
        e.x = pos.x;
        e.y = pos.y;
        continue;
      }

      dx /= d;
      dy /= d;
      const sp = e.speed * (1 - e.slow);
      let vx = dx * sp;
      let vy = dy * sp;
      if (e.def.move === 'zigzag') {
        const s = Math.sin(now * 6 + e.phase) * sp * 0.7;
        vx += -dy * s;
        vy += dx * s;
      } else if (e.def.move === 'wobble') {
        const s = Math.sin(now * 2 + e.phase) * sp * 0.45;
        vx += -dy * s;
        vy += dx * s;
      }

      // แยกตัวไม่ให้ซ้อนกัน (ทำสลับเฟรมเพื่อประหยัด)
      if (e.def.kind === 'normal' && (this.frame + i) % 2 === 0) {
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

      if (d < e.radius + PLAYER_RADIUS) this.hurtPlayer(e.damage);

      const burst = e.def.burst;
      if (burst && (e.attackT -= dt) <= 0) {
        e.attackT = burst.every;
        e.phase += 0.35;
        for (let b = 0; b < burst.count; b++) {
          const a = e.phase + (b * Math.PI * 2) / burst.count;
          const bl = this.bulletPool.pop() ?? new EnemyBullet(this);
          bl.fire(e.x, e.y, a, burst.speed, e.damage * 0.6);
          this.bullets.push(bl);
        }
      }

      e.sprite.setPosition(e.x, e.y).setFlipX(dx < 0);
      if (e.flash > 0) e.flash -= dt;
      const key = e.flash > 0 ? 1 : e.marked ? 2 : e.hex > 0 ? 3 : 0;
      if (key !== e.tintKey) {
        e.tintKey = key;
        // บอสโดนตีถี่มาก → ใช้กะพริบแดงอ่อนแทนการเติมสีขาวทั้งตัว
        if (key === 1 && e.def.kind === 'normal') e.sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
        else if (key === 1) e.sprite.setTintMode(Phaser.TintModes.MULTIPLY).setTint(0xff9a9a);
        else e.sprite.setTintMode(Phaser.TintModes.MULTIPLY).setTint(key === 2 ? 0xff6a6a : key === 3 ? 0xc49bff : e.baseTint);
      }
    }
  }

  private rebuildGrid(): void {
    this.grid.clear();
    for (const e of this.enemies) this.grid.insert(e);
  }

  // ═══════════════════════════ World API ═══════════════════════════
  nearest(x: number, y: number, r: number, n: number): Enemy[] {
    const list = this.grid.query(x, y, r, this.buf);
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
    const list = this.grid.query(x, y, r + 40, this.buf);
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

  damage(e: Enemy, base: number, dtype: DamageType, _skillId: string, knock = 0, fromX?: number, fromY?: number): void {
    if (!e.alive || e.def.kind === 'warden') return;
    const st = this.run.stats;
    const passive = this.run.hero.passive;
    let dmg = base * (dtype === 'phys' ? st.physDmg : st.magicDmg);
    if (dtype === 'phys' && e.hex > 0) dmg *= 1 + HEX_PER_STACK * e.hex;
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

    e.hp -= dmg;
    e.flash = 0.07;
    this.dmgNums.spawn(e.x, e.y - e.radius, dmg, crit);
    sfx('hit');
    if (knock > 0 && e.def.kind === 'normal' && fromX !== undefined && fromY !== undefined) {
      const a = Math.atan2(e.y - fromY, e.x - fromX);
      const k = e.elite ? knock * 0.3 : knock;
      e.kx += Math.cos(a) * k;
      e.ky += Math.sin(a) * k;
    }
    if (e.hp <= 0) this.killEnemy(e);
  }

  private killEnemy(e: Enemy): void {
    const { x, y, def } = e;
    this.run.kills++;
    this.fx.burst(x, y, KILL_COLORS[def.id] ?? 0xffffff, def.kind === 'normal' ? 5 : 40);
    this.removeEnemy(e);
    if (this.bossTarget === e) {
      this.bossTarget = null;
      for (const o of this.enemies) if (o.def.kind === 'boss' || o.def.kind === 'miniboss') this.setBossTarget(o);
    }

    if (def.kind === 'boss') {
      this.fx.ring(x, y, 400, 0xffffff, 0.8);
      this.endRun(true);
      return;
    }
    if (def.kind === 'miniboss') {
      this.dropPickup('core', x - 14, y, 1);
      this.dropPickup('chest', x + 14, y, 1);
      this.dropGem(x, y + 16, def.xp);
      if (settings.shake) this.cameras.main.shake(250, 0.006);
      return;
    }
    this.dropGem(x, y, def.xp * (e.elite ? 5 : 1));
    if (e.elite) this.dropPickup('chest', x, y + 10, 1);
    else if (Math.random() < 0.004) this.dropPickup('heal', x, y + 8, 1);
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
        run.hp = Math.min(run.stats.maxHp, run.hp + run.stats.maxHp * 0.3);
        this.fx.glow(this.player.x, this.player.y, 30, 0xffc061);
        sfx('chest');
        break;
      case 'chest': {
        sfx('chest');
        this.fx.ring(p.x, p.y, 60, 0xf2c14e, 0.4);
        const id = run.rollChestItem();
        if (!id) {
          run.hp = Math.min(run.stats.maxHp, run.hp + run.stats.maxHp * 0.5);
          bus.emit('ui:toast', t('chestFullHeal'), 'info');
          break;
        }
        this.announceItem(id, run.addItem(id));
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
    s.evolved = true;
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
    sfx(victory ? 'evolve' : 'death');
    const rewards = recordRun(this.run.tier.tier, victory, this.run.kills);
    const payload: RunEndPayload = {
      victory,
      time: this.now,
      kills: this.run.kills,
      level: this.run.level,
      heroId: this.run.hero.id,
      tier: this.run.tier.tier,
      rewards,
    };
    if (!victory) this.heroImg.setTint(0x555555).setAngle(90);
    this.time.delayedCall(1000, () => {
      this.scene.pause();
      bus.emit('ui:runEnd', payload);
    });
  }
}
