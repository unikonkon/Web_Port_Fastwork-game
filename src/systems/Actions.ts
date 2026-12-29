import { sfx } from '../core/sfx';
import { t } from '../i18n';
import { DASH, DODGE, HEX_MAX_STACKS, QUAKE_GUARD } from '../data/heroes';
import type { World } from './World';

/** สกิล id ของท่าไม้ตาย (GameScene ใช้หาธาตุ) */
export const ULT_FIRE = 'ult_fire';
export const ULT_FROST = 'ult_frost';
export const ULT_PHYS = 'ult_phys';
export const ULT_POISON = 'ult_poison';

const BLINK_DIST = 190;
/** ผลหลังพุ่งจากไอเทม: รัศมีที่ทำให้หยุดนิ่งตอนถึง และเวลาที่เดินเร็วขึ้น */
const LAND_R = 95;
const HASTE_TIME = 1.2;

/**
 * ปุ่มกดของผู้เล่น: พุ่งหลบ (ทุกฮีโร่) และท่าไม้ตายประจำฮีโร่
 * สกิลปกติยังยิงเองทั้งหมด — สองปุ่มนี้คือการตัดสินใจเรื่องจังหวะ
 * แบบของการพุ่งและท่าไม้ตายมาจากชุดเตรียมก่อนรอบ (run.dashDef / run.ability)
 */
export class Actions {
  /** คูลดาวน์ที่เหลือ / คูลดาวน์เต็ม (UI ใช้วาดปุ่ม) */
  dashT = 0;
  dashMax = DASH.cooldown;
  /** จำนวนการพุ่งที่เก็บไว้ (พุ่งสองจังหวะเก็บได้ 2) */
  charges = 1;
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
  /** สูบวิญญาณ (มอร์โรว์) */
  private drainT = 0;
  private drainTick = 0;
  /** ทุบธรณี (บรัม): เวลาที่ยังรับดาเมจลดลง */
  private guardT = 0;
  /** หมอกป่าช้า (บรัม) */
  private miasmaT = 0;
  private miasmaTick = 0;
  private trailT = 0;
  /** กดพุ่งก่อนคูลดาวน์ครบเล็กน้อย: จำไว้แล้วพุ่งทันทีที่พร้อม */
  private queued = 0;
  /** หลบเฉียด: ช่วงที่การพุ่งครั้งนี้ยังนับได้ / เวลาก่อนได้รางวัลอีกครั้ง / คริแน่นอนที่เหลือ */
  private dodgeT = 0;
  private dodgeCd = 0;
  focusT = 0;
  private hasteT = 0;

  constructor(private readonly w: World) {
    this.ultMax = w.run.ability.cooldown;
    this.charges = w.run.dashDef.charges;
    this.dashMax = this.dashCooldown();
  }

  get speedMul(): number {
    return (this.ghostT > 0 ? 1.5 : 1) * (this.hasteT > 0 ? 1 + this.w.run.fx.dashHaste : 1);
  }

  /** ตัวคูณดาเมจที่ผู้เล่นได้รับ */
  get takenMul(): number {
    return this.guardT > 0 ? 1 - QUAKE_GUARD.cut : 1;
  }

  get maxCharges(): number {
    return this.w.run.dashDef.charges;
  }

  private dashCooldown(): number {
    const { run } = this.w;
    return DASH.cooldown * run.dashDef.cdMul * Math.max(0.3, 1 + run.fx.dashCd);
  }

  queueDash(): void {
    this.queued = DASH.buffer;
  }

  /** ท่าหนักเฉียดตัวไประหว่างพุ่ง (อมตะจากร่างเงาไม่นับ — ต้องมาจากการกดพุ่งให้ถูกจังหวะ) */
  evaded(): void {
    if (this.dodgeT <= 0 || this.dodgeCd > 0 || this.ghostT > 0) return;
    const { run, player: p, fx } = this.w;
    this.dodgeT = 0;
    this.dodgeCd = DODGE.every;
    this.focusT = DODGE.crit;
    this.ultT = Math.max(0, this.ultT - DODGE.ult);
    run.perfects++;
    sfx('react');
    fx.ring(p.x, p.y, 70, 0xfee761, 0.35, p);
    this.w.popText(p.x, p.y - 26, t('closeCall'), 0xfee761);
  }

  /** ถึงปลายทางของการพุ่ง */
  private land(): void {
    const w = this.w;
    const { run, player: p } = w;
    const stun = run.fx.dashStun;
    if (stun <= 0) return;
    w.fx.ring(p.x, p.y, LAND_R, run.hero.accent, 0.25);
    for (const e of w.inRadius(p.x, p.y, LAND_R)) if (e.def.kind === 'normal') e.stunT = Math.max(e.stunT, e.elite ? stun / 2 : stun);
  }

  /** พุ่งไปทางที่กำลังเดิน (ยืนนิ่ง = ทางที่หันอยู่) */
  dash(mx: number, my: number): boolean {
    if (this.charges <= 0 || this.dashing > 0) return false;
    const w = this.w;
    const { run, player: p } = w;
    const kind = run.dashDef.id;
    const len = Math.hypot(mx, my);
    this.dashX = len > 0.1 ? mx / len : Math.cos(p.facing);
    this.dashY = len > 0.1 ? my / len : Math.sin(p.facing);
    this.dashMax = this.dashCooldown();
    if (this.charges === this.maxCharges) this.dashT = this.dashMax;
    this.charges--;
    this.invuln = Math.max(this.invuln, DASH.iframes);
    this.dodgeT = DASH.iframes;
    // เช็กตรงจุดเริ่มก่อนขยับ: พุ่ง/วาร์ปพ้นวงไปแล้วท่าจะไม่มาถึงตัวให้นับ
    if (w.looms(DODGE.window)) this.evaded();
    if (run.fx.dashHaste > 0) this.hasteT = HASTE_TIME;
    for (const s of run.skills) if (s.flags.dashCast) s.timer = 0;
    run.startEdge();
    run.dashes++;
    sfx('dash');
    w.fx.glow(p.x, p.y, 26, run.hero.accent, 0.3);

    // กิ่ง "เชื้อปะทุ" ของทางเพลิง: ระเบิดตรงจุดเริ่ม
    const trail = run.getSkill('ember_trail');
    if (trail?.flags.dashBlast) {
      const r = 105 * trail.st.area * run.stats.area;
      const x = p.x;
      const y = p.y;
      w.fx.ring(x, y, r, trail.def.color, 0.35);
      w.fx.burst(x, y, trail.def.color, 14);
      for (const e of w.inRadius(x, y, r)) w.damage(e, trail.st.damage * trail.flags.dashBlast, trail.def.dmgType, trail.def.id, 140, x, y);
    }

    // ร่างเงา: พุ่งหลบทุกครั้งทิ้งเงาไว้ที่จุดเริ่ม (กิ่ง "เงาตามพุ่ง" ทิ้งเพิ่มระหว่างทาง)
    const echo = run.getSkill('afterimage');
    if (echo) {
      w.summons.shadeFor(echo, p.x, p.y);
      for (let k = 1; k <= (echo.flags.dashShades ?? 0); k++) {
        w.delay(k * 0.08, () => {
          if (run.skills.includes(echo)) w.summons.shadeFor(echo, p.x, p.y);
        });
      }
    }

    if (kind === 'blink') {
      // ก้าวเงา: วาร์ปทันที ข้ามสิ่งกีดขวางได้ (ถ้าปลายทางอยู่ในเสา จะถูกดันออกด้านใกล้สุด)
      const to = w.terrain.free(p.x + this.dashX * BLINK_DIST, p.y + this.dashY * BLINK_DIST, 14);
      this.hitPath(p.x, p.y, to.x, to.y);
      p.x = to.x;
      p.y = to.y;
      w.fx.ring(p.x, p.y, 60, run.hero.accent, 0.3);
      w.fx.burst(p.x, p.y, run.hero.accent, 10);
      this.land();
    } else {
      this.dashing = kind === 'twin' ? DASH.time * 0.72 : DASH.time;
    }
    return true;
  }

  /** ขนนกเงา: ดาเมจตามเส้นทางที่วาร์ปผ่าน */
  private hitPath(x0: number, y0: number, x1: number, y1: number): void {
    const { run } = this.w;
    if (run.fx.dashDmg <= 0) return;
    for (let i = 0; i <= 4; i++) this.dashHit(x0 + ((x1 - x0) * i) / 4, y0 + ((y1 - y0) * i) / 4);
  }

  private dashHit(x: number, y: number): void {
    const w = this.w;
    const { run } = w;
    for (const e of w.inRadius(x, y, 30)) {
      if (w.now < (e.hitCd.get('dash') ?? 0)) continue;
      e.hitCd.set('dash', w.now + 0.5);
      w.damage(e, run.fx.dashDmg + run.level * 2, 'phys', 'dash', 160, x, y);
    }
  }

  ult(): boolean {
    if (this.ultT > 0) return false;
    const w = this.w;
    const { run, player: p } = w;
    this.ultMax = run.ability.cooldown * Math.max(0.3, 1 + run.fx.ultCd);
    this.ultT = this.ultMax;
    run.ults++;
    sfx('evolve');
    const lv = run.level;
    const area = run.stats.area;

    switch (run.ability.id) {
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
      case 'comet': {
        // ดาวหางลูกเดียวไปทางที่เล็ง/หัน: ระเบิด 7 จุดเรียงตามแนว — ต้องเล็งเอง แลกกับดาเมจรวมศูนย์และคูลดาวน์สั้น
        const dx = Math.cos(p.aim);
        const dy = Math.sin(p.aim);
        const x0 = p.x;
        const y0 = p.y;
        const r = 92 * area;
        w.fx.ring(x0, y0, 80, 0xff8a3c, 0.3, p);
        for (let i = 0; i < 7; i++) {
          w.delay(i * 0.07, () => {
            const x = x0 + dx * (70 + i * 95);
            const y = y0 + dy * (70 + i * 95);
            w.fx.glow(x, y, r, 0xff8a3c, 0.35);
            w.fx.burst(x, y, 0xffd27a, 12);
            if (i % 2 === 0) sfx('nova');
            for (const e of w.inRadius(x, y, r)) w.damage(e, 70 + lv * 8, 'magic', ULT_FIRE, 120, x, y);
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
      case 'souldrain': {
        this.drainT = 3;
        this.drainTick = 0;
        w.fx.ring(p.x, p.y, 230 * area, 0xd176d0, 0.45, p);
        break;
      }
      case 'shadowform': {
        this.ghostT = 2.5;
        this.invuln = Math.max(this.invuln, 2.5);
        w.fx.ring(p.x, p.y, 330, 0x7dffc4, 0.45, p);
        for (const e of w.inRadius(p.x, p.y, 330)) e.marked = true;
        break;
      }
      case 'bladestorm': {
        for (let ring = 0; ring < 3; ring++) {
          w.delay(ring * 0.28, () => {
            sfx('dash');
            const n = 16;
            for (let i = 0; i < n; i++) {
              w.fire({
                texture: 'pr_dagger', x: p.x, y: p.y, angle: (i / n) * Math.PI * 2 + ring * 0.2, speed: 600, life: 0.75, damage: 16 + lv * 2.5, dtype: 'phys', pierce: 999,
                radius: 8 * area, scale: area, color: 0x7dffc4, skillId: ULT_PHYS, mode: 'straight', child: true,
              });
            }
          });
        }
        break;
      }
      case 'legion': {
        w.summons.raise(6, 10);
        w.fx.ring(p.x, p.y, 150, 0x9ff5dd, 0.5, p);
        break;
      }
      case 'detonate': {
        const n = w.summons.detonate(55 + lv * 7, 115 * area);
        // ไม่มีลูกสมุนเลย: ระเบิดรอบตัวเองแทน (ท่าไม้ตายไม่ควรกดแล้วไม่เกิดอะไร)
        if (!n) {
          const r = 150 * area;
          w.fx.ring(p.x, p.y, r, 0x9ff5dd, 0.4, p);
          for (const e of w.inRadius(p.x, p.y, r)) w.damage(e, 55 + lv * 7, 'phys', 'ult_legion', 120, p.x, p.y);
        }
        sfx('nova');
        break;
      }
      case 'quake': {
        const r = 250 * area;
        this.guardT = QUAKE_GUARD.time;
        w.fx.ring(p.x, p.y, r, 0xeaa56c, 0.45, p);
        w.fx.ring(p.x, p.y, r * 0.6, 0x69ffd4, 0.3, p);
        w.fx.burst(p.x, p.y, 0xbd6c4a, 24);
        sfx('nova');
        for (const e of w.inRadius(p.x, p.y, r)) {
          w.damage(e, 55 + lv * 6, 'phys', ULT_PHYS, 320, p.x, p.y);
          if (e.alive && e.def.kind !== 'prop') e.stunT = Math.max(e.stunT, e.def.kind === 'normal' ? 1.4 : 0.5);
        }
        break;
      }
      case 'miasma': {
        this.miasmaT = 5;
        this.miasmaTick = 0;
        w.fx.ring(p.x, p.y, 190 * area, 0x8be36b, 0.45, p);
        break;
      }
    }
    return true;
  }

  /** mx, my = ทิศที่กำลังเดิน (ใช้กับการพุ่งที่กดรอไว้) */
  update(dt: number, mx: number, my: number): void {
    const w = this.w;
    const { run, player: p } = w;
    if (this.dodgeT > 0) this.dodgeT -= dt;
    if (this.dodgeCd > 0) this.dodgeCd -= dt;
    if (this.focusT > 0) this.focusT -= dt;
    if (this.hasteT > 0) this.hasteT -= dt;
    if (this.charges < this.maxCharges) {
      this.dashT -= dt;
      if (this.dashT <= 0) {
        this.charges++;
        this.dashT = this.charges < this.maxCharges ? this.dashMax : 0;
      }
    } else this.dashT = 0;
    if (this.queued > 0) {
      this.queued -= dt;
      if (this.dash(mx, my)) this.queued = 0;
    }
    if (this.ultT > 0) this.ultT = Math.max(0, this.ultT - dt);
    if (this.invuln > 0) this.invuln -= dt;
    if (this.ghostT > 0) this.ghostT -= dt;

    if (this.drainT > 0) {
      this.drainT -= dt;
      this.drainTick -= dt;
      if (this.drainTick <= 0) {
        this.drainTick = 0.3;
        const r = 230 * run.stats.area;
        let hits = 0;
        const pts = [{ x: p.x, y: p.y }];
        for (const e of w.inRadius(p.x, p.y, r)) {
          if (e.def.kind === 'prop') continue;
          w.damage(e, 7 + run.level * 1.2, 'magic', ULT_FROST);
          if (hits < 5) pts.push({ x: e.x, y: e.y }, { x: p.x, y: p.y });
          hits++;
        }
        if (hits) {
          w.fx.bolt(pts, 0xd176d0);
          run.heal(Math.min(6, 0.6 + hits * 0.35));
        }
        w.hazards.aura(p.x, p.y, r, 0xd176d0, 0.5);
      }
    }

    if (this.guardT > 0) {
      this.guardT -= dt;
      w.hazards.aura(p.x, p.y, 24, 0x69ffd4, 0.9);
    }
    if (this.miasmaT > 0) {
      this.miasmaT -= dt;
      this.miasmaTick -= dt;
      const r = 190 * run.stats.area;
      if (this.miasmaTick <= 0) {
        this.miasmaTick = 0.4;
        w.fx.glow(p.x, p.y, r * 0.7, 0x8be36b, 0.4);
        for (const e of w.inRadius(p.x, p.y, r)) w.damage(e, 9 + run.level * 1.4, 'magic', ULT_POISON);
      }
      w.hazards.aura(p.x, p.y, r, 0x8be36b, 0.6);
    }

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
      if (run.fx.dashDmg > 0) this.dashHit(p.x, p.y);
      if (this.dashing <= 0) this.land();
    }
  }
}
