import { UNDYING } from '../data/stages';
import { t } from '../i18n';
import type { Enemy } from '../entities/Enemy';
import type { World } from './World';

const BURROW_EVERY = 6;
const BURROW_TIME = 1.5;
/** ช่วงท้ายของการมุดที่หลุมศพขึ้นวงเตือน (วิ) */
const BURROW_WARN = 1.1;
const BURST_R = 58;
const SOAK_MAX = 5;
/** แช่บ่อกี่วิต่อขั้น / พ้นบ่อกี่วิหดหนึ่งขั้น */
const SOAK_UP = 1.2;
const SOAK_DOWN = 1.6;
/** ต่อขั้น: เลือด (สัดส่วนของเลือดเริ่มต้น) / ขนาด / ดาเมจ */
const SOAK_HP = 0.5;
const SOAK_SIZE = 0.13;
const SOAK_DMG = 0.15;
const LURE_R = 210;
const EARTH = 0xc89058;

/**
 * พฤติกรรมของศัตรูประจำฉาก — แต่ละตัวใช้กลไกของฉากตัวเอง
 * ผีขุดดิน (หลุมศพ) / ปลิงดูดพิษ (บ่อพิษ) / ผีเพลิง (ถังน้ำมัน) — ผู้ถือตะเกียงใช้การยืนรักษาระยะร่วมกับตัวยิงไกล
 * และการ "หายจากสนามชั่วคราว" (hideT > 0): มุดดิน และศพที่กำลังจะลุกอีกครั้ง — ไม่โดนตี ไม่ขยับ ไม่ทำดาเมจ
 */
export class ThemeAI {
  /** ผลของ move(): ความเร็วที่ต้องการ */
  vx = 0;
  vy = 0;

  constructor(private readonly w: World) {}

  /** คำนวณการเดิน (dx, dy = ทิศไปหาผู้เล่น, d = ระยะ, sp = ความเร็วหลังคิดสถานะ) */
  move(e: Enemy, dt: number, dx: number, dy: number, d: number, sp: number): void {
    this.vx = dx * sp;
    this.vy = dy * sp;
    switch (e.def.ai) {
      case 'burrow':
        if (sp > 0 && (e.aiT -= dt) <= 0) this.dive(e, d);
        break;
      case 'leech':
        this.leech(e, dt, d, sp);
        break;
      case 'burner':
        this.burner(e, dt, sp);
        break;
    }
  }

  private toward(e: Enemy, x: number, y: number, sp: number): number {
    const dx = x - e.x;
    const dy = y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    this.vx = (dx / d) * sp;
    this.vy = (dy / d) * sp;
    return d;
  }

  // ── ผีขุดดิน
  private dive(e: Enemy, d: number): void {
    const { player: p, terrain, fx } = this.w;
    e.aiT = 1;
    if (d > 640 || d < 90) return;
    let best: Enemy | null = null;
    let bd = Infinity;
    for (const g of terrain.props(p.x, p.y, 260, 'grave')) {
      const gd = (g.x - p.x) ** 2 + (g.y - p.y) ** 2;
      if (gd < bd) {
        bd = gd;
        best = g;
      }
    }
    if (!best) return;
    e.prey = best;
    e.preyId = best.id;
    e.tx = best.x;
    e.ty = best.y;
    e.hideT = BURROW_TIME;
    e.hideMode = 'burrow';
    e.sprite.setVisible(false);
    fx.burst(e.x, e.y, EARTH, 10);
  }

  /** ล้มลงครั้งแรก (ตัวปรับ "ศพไม่ยอมตาย"): นอนแล้วลุกขึ้นใหม่ */
  fall(e: Enemy): void {
    e.risen = true;
    e.hideT = UNDYING.down;
    e.hideMode = 'down';
    e.hp = e.maxHp * UNDYING.hp;
    e.state = 0;
    e.kx = e.ky = 0;
    e.sprite.setAngle(90).setAlpha(0.55);
    this.w.fx.burst(e.x, e.y, 0x8b9bb4, 4);
  }

  /** ศัตรูที่หายจากสนามชั่วคราว (GameScene ข้ามทุกอย่างของตัวนี้ในเฟรมนั้น) */
  hidden(e: Enemy, dt: number): void {
    const w = this.w;
    e.hideT -= dt;
    if (e.hideMode === 'down') {
      if (e.hideT > 0) return;
      this.show(e);
      w.fx.ring(e.x, e.y, 30, 0x8be36b, 0.25);
      return;
    }
    // หลุมถูกทุบระหว่างมุด: โผล่มามึน รับดาเมจเพิ่ม
    const g = e.prey;
    if (!g || !g.alive || g.id !== e.preyId) {
      this.show(e);
      e.x = e.tx;
      e.y = e.ty;
      e.stunT = 2.2;
      e.vuln = Math.max(e.vuln, 0.5);
      e.vulnT = 2.2;
      e.aiT = BURROW_EVERY;
      w.fx.burst(e.x, e.y, EARTH, 14);
      w.popText(e.x, e.y - 20, t('burrowFoiled'), 0xfee761);
      return;
    }
    if (e.hideT < BURROW_WARN) w.hazards.circle(g.x, g.y, BURST_R, 1 - e.hideT / BURROW_WARN, EARTH);
    if (e.hideT > 0) return;
    const p = w.player;
    const a = Math.atan2(p.y - g.y, p.x - g.x);
    this.show(e);
    e.x = g.x + Math.cos(a) * (g.radius + e.radius + 4);
    e.y = g.y + Math.sin(a) * (g.radius + e.radius + 4);
    e.aiT = BURROW_EVERY;
    w.hazards.add({ x: g.x, y: g.y, r: BURST_R, delay: 0, dmg: e.damage * 1.2, color: EARTH });
  }

  private show(e: Enemy): void {
    e.hideT = 0;
    e.prey = null;
    e.sprite.setVisible(true).setAngle(0).setAlpha(1);
  }

  // ── ปลิงดูดพิษ
  private leech(e: Enemy, dt: number, d: number, sp: number): void {
    const pool = this.w.terrain.nearestPool(e.x, e.y, 280);
    const inside = !!pool && (pool.x - e.x) ** 2 + (pool.y - e.y) ** 2 < pool.r * pool.r;
    if (d < LURE_R || e.soak >= SOAK_MAX || !pool) e.hunt = true;
    else if (e.hunt && e.soak === 0 && d > LURE_R * 1.5) e.hunt = false;
    if (!e.hunt && pool && this.toward(e, pool.x, pool.y, sp) < 14) this.vx = this.vy = 0;

    e.soakT += dt;
    if (inside) {
      if (e.soakT >= SOAK_UP) this.grow(e, 1);
    } else if (e.soakT >= SOAK_DOWN) this.grow(e, -1);
  }

  private grow(e: Enemy, by: 1 | -1): void {
    e.soakT = 0;
    const n = Math.max(0, Math.min(SOAK_MAX, e.soak + by));
    if (n === e.soak) return;
    const step = e.baseHp * SOAK_HP;
    e.soak = n;
    e.maxHp += step * by;
    // โตแล้วได้เลือดเพิ่ม หดแล้วเลือดส่วนเกินหาย (ไม่ทำให้ตาย)
    e.hp = by > 0 ? e.hp + step : Math.min(e.hp, e.maxHp);
    const k = (e.elite ? 1.4 : 1) * (1 + SOAK_SIZE * n);
    e.radius = e.def.radius * k;
    e.sprite.setScale(k);
    if (by > 0) this.w.fx.ring(e.x, e.y, e.radius + 12, 0x8be36b, 0.25);
  }

  /** ตัวคูณดาเมจตามขั้นที่โต */
  dmgOf(e: Enemy): number {
    return 1 + SOAK_DMG * e.soak;
  }

  // ── ผีเพลิง
  private burner(e: Enemy, dt: number, sp: number): void {
    const { player: p, terrain, fx } = this.w;
    if ((e.aiT -= dt) <= 0) {
      e.aiT = 0.4;
      fx.burst(e.x, e.y + 4, 0xff8a3c, 1);
      // เลือกถังที่อยู่ใกล้ทั้งตัวเองและผู้เล่น: ระเบิดแล้วมีโอกาสโดน
      const tub = terrain.props(p.x, p.y, 240, 'barrel').sort((a, b) => (a.x - e.x) ** 2 + (a.y - e.y) ** 2 - (b.x - e.x) ** 2 - (b.y - e.y) ** 2)[0];
      e.prey = tub && (tub.x - e.x) ** 2 + (tub.y - e.y) ** 2 < 420 * 420 ? tub : null;
      e.preyId = e.prey?.id ?? 0;
    }
    const b = e.prey;
    if (!b || !b.alive || b.id !== e.preyId) return;
    if (this.toward(e, b.x, b.y, sp) < b.radius + e.radius + 8) {
      e.prey = null;
      this.w.ignite(b);
    }
  }
}
