import { sfx } from '../core/sfx';
import { DASH, HEX_MAX_STACKS } from '../data/heroes';
import type { World } from './World';

/** สกิล id ของท่าไม้ตาย (GameScene ใช้หาธาตุ) */
export const ULT_FIRE = 'ult_fire';
export const ULT_FROST = 'ult_frost';

/**
 * ปุ่มกดของผู้เล่น: พุ่งหลบ (ทุกฮีโร่) และท่าไม้ตายประจำฮีโร่
 * สกิลปกติยังยิงเองทั้งหมด — สองปุ่มนี้คือการตัดสินใจเรื่องจังหวะ
 */
export class Actions {
  /** คูลดาวน์ที่เหลือ / คูลดาวน์เต็ม (UI ใช้วาดปุ่ม) */
  dashT = 0;
  dashMax = DASH.cooldown;
  ultT = 3;
  ultMax = 1;
  /** เวลาพุ่งที่เหลือ */
  dashing = 0;
  dashX = 0;
  dashY = 0;
  /** อมตะจากการพุ่งหลบ / ร่างเงา */
  invuln = 0;
  /** ร่างเงา (เว็กซ์) */
  ghostT = 0;
  private trailT = 0;

  constructor(private readonly w: World) {
    this.ultMax = w.run.hero.ability.cooldown;
  }

  get speedMul(): number {
    return this.ghostT > 0 ? 1.5 : 1;
  }

  /** พุ่งไปทางที่กำลังเดิน (ยืนนิ่ง = ทางที่หันอยู่) */
  dash(mx: number, my: number): boolean {
    if (this.dashT > 0 || this.dashing > 0) return false;
    const { run, player: p } = this.w;
    const len = Math.hypot(mx, my);
    this.dashX = len > 0.1 ? mx / len : Math.cos(p.facing);
    this.dashY = len > 0.1 ? my / len : Math.sin(p.facing);
    this.dashing = DASH.time;
    this.dashMax = DASH.cooldown * Math.max(0.3, 1 + run.fx.dashCd);
    this.dashT = this.dashMax;
    this.invuln = Math.max(this.invuln, DASH.iframes);
    run.dashes++;
    sfx('dash');
    this.w.fx.glow(p.x, p.y, 26, run.hero.accent, 0.3);
    return true;
  }

  ult(): boolean {
    if (this.ultT > 0) return false;
    const w = this.w;
    const { run, player: p } = w;
    this.ultMax = run.hero.ability.cooldown * Math.max(0.3, 1 + run.fx.ultCd);
    this.ultT = this.ultMax;
    run.ults++;
    sfx('evolve');
    const lv = run.level;
    const area = run.stats.area;

    switch (run.hero.ability.id) {
      case 'starfall': {
        w.fx.ring(p.x, p.y, 200, 0xff8a3c, 0.5, p);
        for (let i = 0; i < 12; i++) {
          w.delay(i * 0.2, () => {
            const tgt = w.randomVisible(1)[0];
            const a = Math.random() * Math.PI * 2;
            const d = 60 + Math.random() * 220;
            const x = tgt ? tgt.x : p.x + Math.cos(a) * d;
            const y = tgt ? tgt.y : p.y + Math.sin(a) * d;
            const r = 75 * area;
            w.fx.beam(x, y, 0xffb061);
            w.delay(0.12, () => {
              w.fx.glow(x, y, r, 0xff8a3c);
              w.fx.burst(x, y, 0xffd27a, 10);
              sfx('nova');
              for (const e of w.inRadius(x, y, r)) w.damage(e, 38 + lv * 5, 'magic', ULT_FIRE, 80, x, y);
            });
          });
        }
        break;
      }
      case 'hexsnare': {
        const r = 290 * area;
        w.fx.ring(p.x, p.y, r, 0xd176d0, 0.5, p);
        w.fx.glow(p.x, p.y, r * 0.6, 0x9b4ca3, 0.4);
        for (const e of w.inRadius(p.x, p.y, r)) {
          w.damage(e, 26 + lv * 4, 'magic', ULT_FROST);
          if (!e.alive) continue;
          e.hex = HEX_MAX_STACKS;
          e.hexT = 6;
          e.stunT = Math.max(e.stunT, e.def.kind === 'normal' ? 2.2 : 0.7);
        }
        break;
      }
      case 'shadowform': {
        this.ghostT = 2.5;
        this.invuln = Math.max(this.invuln, 2.5);
        w.fx.ring(p.x, p.y, 330, 0x7dffc4, 0.45, p);
        for (const e of w.inRadius(p.x, p.y, 330)) e.marked = true;
        break;
      }
    }
    return true;
  }

  update(dt: number): void {
    const w = this.w;
    const { run, player: p } = w;
    if (this.dashT > 0) this.dashT = Math.max(0, this.dashT - dt);
    if (this.ultT > 0) this.ultT = Math.max(0, this.ultT - dt);
    if (this.invuln > 0) this.invuln -= dt;
    if (this.ghostT > 0) this.ghostT -= dt;

    if (this.dashing > 0) {
      this.dashing -= dt;
      p.x += this.dashX * DASH.speed * dt;
      p.y += this.dashY * DASH.speed * dt;
      this.trailT -= dt;
      if (this.trailT <= 0) {
        this.trailT = 0.03;
        w.fx.glow(p.x, p.y, 18, run.hero.accent, 0.25);
      }
      // ขนนกเงา: พุ่งผ่านศัตรูแล้วทำดาเมจ (ตัวละครั้งต่อการพุ่ง)
      if (run.fx.dashDmg > 0) {
        for (const e of w.inRadius(p.x, p.y, 30)) {
          if (w.now < (e.hitCd.get('dash') ?? 0)) continue;
          e.hitCd.set('dash', w.now + 0.5);
          w.damage(e, run.fx.dashDmg + run.level * 2, 'phys', 'dash', 160, p.x, p.y);
        }
      }
    }
  }
}
