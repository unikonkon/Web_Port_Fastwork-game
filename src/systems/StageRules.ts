import Phaser from 'phaser';
import { DEPTH, STAGE_LEN } from '../config';
import { sfx } from '../core/sfx';
import { ENEMIES } from '../data/enemies';
import { CLOSING, PULSE, TWISTS } from '../data/stages';
import type { ThemeDef } from '../data/themes';
import type { Enemy } from '../entities/Enemy';
import { t } from '../i18n';
import { STRINGS } from '../i18n/strings';
import type { World } from './World';

/** สนามเปลี่ยนสภาพ: เริ่มกลางด่าน เตือนล่วงหน้า และจบก่อนบอสมาเสมอ */
const SHIFT_AT = STAGE_LEN / 2;
const SHIFT_WARN = 5;
const SHIFT_LEN = STAGE_LEN / 4;

/** เกาะในบึง: หนึ่งเกาะต่อช่อง ตำแหน่งคงที่ตาม seed ของด่าน (เหตุการณ์และเป้าหมายจึงวางบนเกาะได้ตั้งแต่ก่อนน้ำท่วม) */
const ISLE_CELL = 420;
const ISLE_R: [number, number] = [125, 160];
const FLOOD_DMG = 4;
const FLOOD_SLOW = 0.3;

const RISE_EVERY = 2.6;
const RISE_WARN = 1.6;
const LINE_EVERY = 3.6;
const LINE_DMG = 14;

/** แสงจากตะเกียงที่แตก: รัศมี เวลา และดาเมจที่ศัตรูในแสงรับเพิ่ม */
const LIGHT = { r: 250, t: 14 };
export const LIGHT_AMP = 1.2;

const GREEN = 0x8be36b;
const WATER = 0x3f7a3a;

interface Circle {
  x: number;
  y: number;
  r: number;
}

interface Light extends Circle {
  t: number;
  img: Phaser.GameObjects.Image;
}

/**
 * กติกาของสนามในด่านปัจจุบัน
 * - ตัวปรับที่เปลี่ยนกติกา (data/stages.ts → rule): คลื่นเป็นจังหวะ / วงแคบ (ศพไม่ยอมตายอยู่ใน GameScene.killEnemy)
 * - สนามเปลี่ยนสภาพกลางด่าน ตามฉาก: หลุมศพเปิด / ไฟดับ / น้ำพิษท่วม / ไฟใต้ดินไล่เป็นแนว
 * - แสงจากผู้ถือตะเกียง
 */
export class StageRules {
  /** ข้อความสถานะ (HUD) */
  label = '';
  /** ตัวคูณอัตราเกิดศัตรู */
  spawnMul = 1;
  /** ผู้เล่นยืนในน้ำท่วม: เดินช้าลงเท่านี้ */
  playerSlow = 0;
  /** ไฟดับ 0..1 และแสงที่ผู้เล่นยืนอยู่ 0..1 (ค่อย ๆ เปลี่ยน) */
  black = 0;
  lit = 0;
  /** บอสดับไฟ: วินาทีที่เหลือ */
  dusk = 0;
  /** พื้นแห้งที่เคลื่อนที่ได้ (รอบเกวียนศพ) */
  dry: Circle | null = null;

  private theme!: ThemeDef;
  private seed = 1;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly lights: Light[] = [];
  // ── สนามเปลี่ยนสภาพ: 0 = ยังไม่ถึงเวลา, 1 = เตือน, 2 = กำลังเกิด, 3 = จบแล้ว
  private phase: 0 | 1 | 2 | 3 = 0;
  private phaseT = 0;
  private beat = 0;
  private tick = 0;
  private readonly rising: { e: Enemy; id: number; t: number }[] = [];
  // ── วงแคบ
  private ring: { x: number; y: number; r: number; fx: number; fy: number; fr: number; tx: number; ty: number; t: number } | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly w: World,
  ) {
    this.g = scene.add.graphics().setDepth(DEPTH.zone - 0.5);
  }

  beginStage(theme: ThemeDef, seed: number): void {
    this.theme = theme;
    this.seed = seed | 0;
    this.phase = 0;
    this.phaseT = this.beat = this.tick = 0;
    this.black = this.lit = this.playerSlow = this.dusk = 0;
    this.w.hazards.over(false);
    this.spawnMul = 1;
    this.label = '';
    this.dry = null;
    this.ring = null;
    this.rising.length = 0;
    for (const l of this.lights) l.img.destroy();
    this.lights.length = 0;
    this.g.clear();
  }

  /** น้ำกำลังท่วมอยู่ */
  get flooded(): boolean {
    return this.phase === 2 && this.theme.id === 'bone_marsh';
  }

  /** วงหมอกที่กำลังบีบ (เรดาร์/แผนที่) */
  get mist(): Readonly<Circle> | null {
    return this.closing ? this.ring : null;
  }

  /** มองเห็นได้แคบ: ไฟดับ หรือด่านหมอกหนา — ยืนในแสงตะเกียงแล้วไม่นับ */
  get dim(): boolean {
    return this.lit < 0.5 && (this.black > 0.4 || this.w.run.world.dark > 0);
  }

  /** พื้นแห้งในกรอบที่กำหนด ระหว่างน้ำกำลังมา/ท่วมอยู่ — null = ไม่มีน้ำ */
  isles(x0: number, y0: number, x1: number, y1: number): Circle[] | null {
    if (this.theme.id !== 'bone_marsh' || (this.phase !== 1 && this.phase !== 2)) return null;
    const out: Circle[] = this.dry ? [this.dry] : [];
    for (let cx = Math.floor(x0 / ISLE_CELL); cx <= Math.floor(x1 / ISLE_CELL); cx++) {
      for (let cy = Math.floor(y0 / ISLE_CELL); cy <= Math.floor(y1 / ISLE_CELL); cy++) out.push(this.isle(cx, cy));
    }
    return out;
  }

  /** ตัวคูณสัดส่วนศัตรูประจำฉาก (ไฟดับ = ผู้ถือตะเกียงมาบ่อยขึ้น) */
  get foeMul(): number {
    return this.phase === 2 && this.theme.id === 'crypt' ? 4 : 1;
  }

  private get closing(): boolean {
    return TWISTS[this.w.run.twist].rule === 'closing' && !this.w.bossUp;
  }

  /** ดวลเดี่ยวขังผู้เล่นไว้ในวง — เริ่มไม่ได้ถ้าสนามบังคับให้ต้องย้ายที่ */
  get canDuel(): boolean {
    return !this.closing && !(this.theme.id === 'bone_marsh' && (this.phase === 1 || this.phase === 2));
  }

  // ═══════════════════════════ เกาะ ═══════════════════════════
  private hash(cx: number, cy: number, i: number): number {
    let h = (cx * 374761393 + cy * 668265263 + i * 1274126177 + this.seed * 362437) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  private isle(cx: number, cy: number): Circle {
    return {
      x: (cx + 0.36 + this.hash(cx, cy, 1) * 0.28) * ISLE_CELL,
      y: (cy + 0.36 + this.hash(cx, cy, 2) * 0.28) * ISLE_CELL,
      r: ISLE_R[0] + this.hash(cx, cy, 3) * (ISLE_R[1] - ISLE_R[0]),
    };
  }

  /** จุดที่ยืนได้ตลอดด่านใกล้ (x, y): ในบึง = กลางเกาะที่ใกล้ที่สุด, ฉากอื่น = จุดเดิม */
  ground(x: number, y: number): { x: number; y: number } {
    if (this.theme.id !== 'bone_marsh') return { x, y };
    const cx = Math.floor(x / ISLE_CELL);
    const cy = Math.floor(y / ISLE_CELL);
    let best = { x, y };
    let bd = Infinity;
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        const o = this.isle(cx + i, cy + j);
        const d = (o.x - x) ** 2 + (o.y - y) ** 2;
        if (d < bd) {
          bd = d;
          best = { x: o.x, y: o.y };
        }
      }
    }
    return best;
  }

  private isDry(x: number, y: number): boolean {
    const d = this.dry;
    if (d && (x - d.x) ** 2 + (y - d.y) ** 2 < d.r * d.r) return true;
    const cx = Math.floor(x / ISLE_CELL);
    const cy = Math.floor(y / ISLE_CELL);
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        const o = this.isle(cx + i, cy + j);
        if ((o.x - x) ** 2 + (o.y - y) ** 2 < o.r * o.r) return true;
      }
    }
    return false;
  }

  // ═══════════════════════════ แสง ═══════════════════════════
  addLight(x: number, y: number): void {
    const img = this.scene.add
      .image(x, y, 'glow')
      .setDepth(DEPTH.zone)
      .setTint(0xffc061)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale((LIGHT.r * 2.2) / 64);
    this.lights.push({ x, y, r: LIGHT.r, t: LIGHT.t, img });
    this.w.fx.ring(x, y, LIGHT.r, 0xffe08a, 0.5);
  }

  inLight(x: number, y: number): boolean {
    for (const l of this.lights) if ((x - l.x) ** 2 + (y - l.y) ** 2 < l.r * l.r) return true;
    return false;
  }

  private updateLights(dt: number): void {
    for (let i = this.lights.length - 1; i >= 0; i--) {
      const l = this.lights[i];
      l.t -= dt;
      l.img.setAlpha(0.4 * Math.min(1, l.t / 2) + Math.sin(this.w.now * 9 + l.x) * 0.02);
      if (l.t <= 0) {
        l.img.destroy();
        this.lights.splice(i, 1);
      }
    }
    const p = this.w.player;
    const want = this.lights.length && this.inLight(p.x, p.y) ? 1 : 0;
    this.lit += Phaser.Math.Clamp(want - this.lit, -dt * 1.5, dt * 3);
  }

  // ═══════════════════════════ อัปเดต ═══════════════════════════
  update(dt: number, cam: Phaser.Cameras.Scene2D.Camera): void {
    const w = this.w;
    this.g.clear();
    this.spawnMul = 1;
    this.playerSlow = 0;
    this.label = '';
    this.tick -= dt;
    const tick = this.tick <= 0;
    if (tick) this.tick = 0.5;

    if (TWISTS[w.run.twist].rule === 'pulse' && !w.bossUp) {
      const c = w.stageTime % (PULSE.on + PULSE.off);
      const surge = c < PULSE.on;
      this.spawnMul = surge ? PULSE.mul : 0;
      this.label = `${t(surge ? 'pulseOn' : 'pulseOff')} ${Math.ceil(surge ? PULSE.on - c : PULSE.on + PULSE.off - c)}`;
    }
    if (this.closing && !w.duel) this.updateRing(dt, cam, tick);
    this.updateShift(dt, cam, tick);
    if (this.dusk > 0) {
      this.dusk = w.bossUp || w.fight.on ? this.dusk - dt : 0;
      this.black = Math.min(0.96, this.black + dt * 2.4);
      w.hazards.over(this.dusk > 0);
    }
    this.updateLights(dt);
  }

  /** วงแคบ: ย้ายจุดกลาง + ขยาย แล้วบีบ วนไป — วงใหม่คลุมวงเดิมเสมอ จึงไม่มีจังหวะที่หนีไม่ทัน */
  private updateRing(dt: number, cam: Phaser.Cameras.Scene2D.Camera, tick: boolean): void {
    const w = this.w;
    const p = w.player;
    let z = this.ring;
    if (!z) z = this.ring = { x: p.x, y: p.y, r: CLOSING.r0, fx: p.x, fy: p.y, fr: CLOSING.r0, tx: p.x, ty: p.y, t: 0 };
    z.t += dt;
    if (z.t >= CLOSING.move + CLOSING.shrink) {
      z.t = 0;
      z.fx = z.x;
      z.fy = z.y;
      z.fr = z.r;
      // จุดกลางถัดไปเลื่อนไปทางเป้าหมายของด่าน วงจึงพาไปทำเป้าหมาย ไม่ขวาง
      const goal = w.focus;
      const a = goal ? Math.atan2(goal.y - z.y, goal.x - z.x) : Math.random() * Math.PI * 2;
      const far = CLOSING.r0 - CLOSING.r1;
      const d = goal ? Math.min(far, Math.hypot(goal.x - z.x, goal.y - z.y)) : far;
      z.tx = z.x + Math.cos(a) * d;
      z.ty = z.y + Math.sin(a) * d;
    }
    if (z.t < CLOSING.move) {
      const f = z.t / CLOSING.move;
      z.x = z.fx + (z.tx - z.fx) * f;
      z.y = z.fy + (z.ty - z.fy) * f;
      z.r = z.fr + (CLOSING.r0 - z.fr) * Math.min(1, f * 2);
    } else {
      // ระหว่างบีบ วงเลื่อนตามจุดหมายของผู้เล่น (เกวียน หลุมวิญญาณ เหตุการณ์) — ไม่บังคับให้เลือกระหว่างวงกับเป้าหมาย
      const to = w.focus;
      const d = to ? Math.hypot(to.x - z.x, to.y - z.y) : 0;
      if (to && d > 1) {
        const step = Math.min(d, CLOSING.drift * dt);
        z.x += ((to.x - z.x) / d) * step;
        z.y += ((to.y - z.y) / d) * step;
      }
      z.r = CLOSING.r0 + (CLOSING.r1 - CLOSING.r0) * ((z.t - CLOSING.move) / CLOSING.shrink);
    }

    const out = (p.x - z.x) ** 2 + (p.y - z.y) ** 2 > z.r * z.r;
    const g = this.g;
    const n = 48;
    const far = z.r + 1500;
    g.fillStyle(0x6fae3a, out ? 0.34 : 0.24);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const b = ((i + 1) / n) * Math.PI * 2;
      const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
      g.fillTriangle(z.x + ca * z.r, z.y + sa * z.r, z.x + cb * z.r, z.y + sb * z.r, z.x + ca * far, z.y + sa * far);
      g.fillTriangle(z.x + cb * z.r, z.y + sb * z.r, z.x + cb * far, z.y + sb * far, z.x + ca * far, z.y + sa * far);
    }
    g.lineStyle(4, GREEN, 0.7).strokeCircle(z.x, z.y, z.r);
    if (out) {
      w.hazards.pointer(cam, z.x, z.y, GREEN);
      this.label = t('inMist');
      if (tick) w.hurtPlayer(CLOSING.dmg * Math.sqrt(w.dmgScale), STRINGS.srcMist);
    }
  }

  // ═══════════════════════════ สนามเปลี่ยนสภาพ ═══════════════════════════
  private updateShift(dt: number, cam: Phaser.Cameras.Scene2D.Camera, tick: boolean): void {
    const w = this.w;
    const id = this.theme.id;
    if (this.phase === 0) {
      // ในบึงรอให้ดวลจบก่อน: วงดวลขังผู้เล่นไว้ หนีน้ำไปเกาะไม่ได้
      if (w.bossUp || w.stageTime < SHIFT_AT - SHIFT_WARN || (id === 'bone_marsh' && w.duel)) return;
      this.phase = 1;
      this.phaseT = SHIFT_WARN;
      sfx('boss');
      w.toast(t(`shift_${id}`), 'danger');
      return;
    }
    if (this.phase === 3) {
      if (this.black > 0 && this.dusk <= 0) this.black = Math.max(0, this.black - dt * 0.8);
      return;
    }
    this.phaseT -= dt;
    if (w.bossUp) this.phaseT = Math.min(this.phaseT, 0);
    if (this.phase === 1) {
      if (id === 'bone_marsh') this.drawFlood(cam, (1 - this.phaseT / SHIFT_WARN) * 0.6);
      if (this.phaseT <= 0) {
        this.phase = 2;
        this.phaseT = SHIFT_LEN;
        this.beat = 0;
        if (id === 'crypt') this.sendLanterns(3);
      }
      return;
    }
    this.label = `${t(`shiftName_${id}`)} ${Math.max(0, Math.ceil(this.phaseT))}`;
    if (this.phaseT <= 0) {
      this.phase = 3;
      this.rising.length = 0;
      this.label = '';
      w.toast(t('shiftEnd'), 'info');
      return;
    }
    this.beat -= dt;
    switch (id) {
      case 'graveyard':
        this.updateRising(dt);
        break;
      case 'crypt':
        this.black = Math.min(1, this.black + dt * 0.8);
        break;
      case 'bone_marsh': {
        this.drawFlood(cam, 1);
        const p = w.player;
        if (!this.isDry(p.x, p.y)) {
          this.playerSlow = FLOOD_SLOW;
          if (tick) w.hurtPlayer(FLOOD_DMG * Math.sqrt(w.dmgScale), STRINGS.srcFlood);
        }
        break;
      }
      case 'necropolis':
        if (this.beat <= 0) {
          this.beat = LINE_EVERY;
          this.eruptLine();
        }
        break;
    }
  }

  private sendLanterns(n: number): void {
    const { player: p } = this.w;
    const a0 = Math.random() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * Math.PI * 2;
      this.w.spawnAt(ENEMIES.lantern, p.x + Math.cos(a) * 420, p.y + Math.sin(a) * 420, { quiet: true });
    }
  }

  /** หลุมศพทยอยเปิด: วงเตือนครบแล้วผีดิบลุก — ทุบหลุมก่อนครบก็ไม่ลุก (และได้เหรียญตามปกติ) */
  private updateRising(dt: number): void {
    const w = this.w;
    const p = w.player;
    this.spawnMul *= 0.75;
    if (this.beat <= 0) {
      this.beat = RISE_EVERY;
      const list = w.terrain.props(p.x, p.y, 470, 'grave').filter((e) => (e.x - p.x) ** 2 + (e.y - p.y) ** 2 > 70 * 70 && !this.rising.some((r) => r.e === e));
      Phaser.Utils.Array.Shuffle(list);
      for (const e of list.slice(0, 2)) this.rising.push({ e, id: e.id, t: 0 });
    }
    for (let i = this.rising.length - 1; i >= 0; i--) {
      const r = this.rising[i];
      if (!r.e.alive || r.e.id !== r.id) {
        this.rising.splice(i, 1);
        continue;
      }
      r.t += dt;
      const { x, y } = r.e;
      w.hazards.circle(x, y, 44, r.t / RISE_WARN, GREEN);
      if (r.t < RISE_WARN) continue;
      this.rising.splice(i, 1);
      w.crumble(r.e);
      w.fx.ring(x, y, 60, GREEN, 0.35);
      for (let k = 0; k < 2 + Math.min(1, w.run.stage); k++) w.spawnAt(ENEMIES.zombie, x + (Math.random() - 0.5) * 34, y + (Math.random() - 0.5) * 34, { quiet: true });
    }
  }

  /** ไฟใต้ดินปะทุไล่เป็นแนวผ่านผู้เล่น — เดินออกข้างเพื่อหลบ โดนศัตรูด้วย */
  private eruptLine(): void {
    const w = this.w;
    const p = w.player;
    const a = Math.random() * Math.PI * 2;
    const n = 9;
    for (let i = 0; i < n; i++) {
      const d = (i - (n - 1) / 2) * 112;
      w.hazards.add({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, r: 60, delay: 1 + i * 0.1, dmg: LINE_DMG * w.dmgScale, by: STRINGS.srcVent, enemyPct: 0.4, color: 0xff8a3c });
    }
  }

  /** น้ำพิษคลุมทั้งจอ เว้นเกาะ (วาดเกาะด้วยสีพื้นทับลงไป) */
  private drawFlood(cam: Phaser.Cameras.Scene2D.Camera, k: number): void {
    const g = this.g;
    const v = cam.worldView;
    g.fillStyle(WATER, 0.62 * k).fillRect(v.x - 60, v.y - 60, v.width + 120, v.height + 120);
    const wave = Math.sin(this.w.now * 2) * 3;
    const draw = (o: Circle) => {
      g.fillStyle(GREEN, 0.35 * k).fillCircle(o.x, o.y, o.r + 7 + wave);
      g.fillStyle(this.theme.ground[1], k).fillCircle(o.x, o.y, o.r);
    };
    for (let cx = Math.floor((v.x - 200) / ISLE_CELL); cx <= Math.floor((v.right + 200) / ISLE_CELL); cx++) {
      for (let cy = Math.floor((v.y - 200) / ISLE_CELL); cy <= Math.floor((v.bottom + 200) / ISLE_CELL); cy++) draw(this.isle(cx, cy));
    }
    if (this.dry) draw(this.dry);
  }
}
