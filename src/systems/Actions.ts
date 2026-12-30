import { sfx } from '../core/sfx';
import { PLAYER_RADIUS } from '../config';
import { t } from '../i18n';
import { BACKSTAB, DASH, DODGE, GRUDGE, HEX_MAX_STACKS, QUAKE_GUARD } from '../data/heroes';
import { softArea } from '../data/limits';
import { DASH_STAMP } from '../data/stamps';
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
/** ท่าไม้ตายที่เล็งได้: ฝนดาวตกกระจายรอบจุดเล็ง / บ่วงคำสาปวางได้ไกลสุด / พายุใบมีดแบบพัด (จำนวนต่อระลอก ความกว้างเรเดียน) */
const STAR = { spread: 90, r: 75 };
const SNARE = { r: 290, reach: 420 };
const FAN = { n: 10, arc: 1.4 };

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

  /** ลดคูลดาวน์ท่าไม้ตายที่เหลือ (หลบเฉียด / ตราเก็บวิญญาณ) */
  hasten(sec: number): void {
    this.ultT = Math.max(0, this.ultT - sec);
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
    this.hasten(DODGE.ult);
    run.perfects++;
    this.w.skills.chain('dodge');
    this.w.fight.rattle('dodge');
    sfx('react');
    fx.ring(p.x, p.y, 70, 0xfee761, 0.35, p);
    this.w.popText(p.x, p.y - 26, t('closeCall'), 0xfee761);
  }

  /** ถึงปลายทางของการพุ่ง */
  private land(): void {
    const w = this.w;
    const { run, player: p } = w;
    // ความแค้น (บรัม): ปล่อยดาเมจที่สะสมไว้ตรงปลายทาง
    if (run.passive.id === 'grudge' && run.grudge >= GRUDGE.min) {
      const dmg = run.grudge * (GRUDGE.base + GRUDGE.perLevel * run.level);
      const r = GRUDGE.r * softArea(run.stats.area);
      run.grudge = 0;
      w.fx.ring(p.x, p.y, r, 0xff706d, 0.4);
      w.fx.burst(p.x, p.y, 0xff706d, 18);
      sfx('nova');
      for (const e of w.inRadius(p.x, p.y, r)) w.damage(e, dmg, 'phys', 'grudge', 220, p.x, p.y);
    }
    const stun = run.fx.dashStun;
    if (stun <= 0) return;
    w.fx.ring(p.x, p.y, LAND_R, run.hero.accent, 0.25);
    for (const e of w.inRadius(p.x, p.y, LAND_R)) {
      if (e.def.kind !== 'normal') continue;
      e.stunT = Math.max(e.stunT, e.elite ? stun / 2 : stun);
      w.interrupt(e, true);
    }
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
    for (const s of run.skills) {
      const ready = s.flags.dashReady;
      if (ready && s.timer <= s.st.cooldown * run.stats.cooldown * ready) {
        s.timer = 0;
        s.boost = DASH_STAMP.mul;
      } else if (s.flags.dashCast) s.timer = 0;
    }
    w.skills.onDash();
    run.startEdge();
    run.dashes++;
    sfx('dash');
    w.fx.glow(p.x, p.y, 26, w.trail, 0.3);
    w.swing();

    // กิ่ง "เชื้อปะทุ" ของทางเพลิง: ระเบิดตรงจุดเริ่ม
    const trail = run.getSkill('ember_trail');
    if (trail?.flags.dashBlast) {
      const { st, area } = run.cast(trail);
      const r = 105 * area;
      const x = p.x;
      const y = p.y;
      w.fx.ring(x, y, r, trail.def.color, 0.35);
      w.fx.burst(x, y, trail.def.color, 14);
      for (const e of w.inRadius(x, y, r)) w.damage(e, st.damage * trail.flags.dashBlast, trail.def.dmgType, trail.def.id, 140, x, y);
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
      w.fx.ring(p.x, p.y, 60, w.trail, 0.3);
      w.fx.burst(p.x, p.y, w.trail, 10);
      this.land();
    } else {
      this.dashing = kind === 'twin' ? DASH.time * 0.72 : DASH.time;
    }
    return true;
  }

  /** ก้าวเงา: ผลของการพุ่งชนตามเส้นทางที่วาร์ปผ่าน */
  private hitPath(x0: number, y0: number, x1: number, y1: number): void {
    for (let i = 0; i <= 4; i++) {
      const x = x0 + ((x1 - x0) * i) / 4;
      const y = y0 + ((y1 - y0) * i) / 4;
      this.ram(x, y);
      if (this.w.run.fx.dashDmg > 0) this.dashHit(x, y);
    }
  }

  /** พุ่งผ่านจุดนี้: ขัดจังหวะตัวที่กำลังร่าย และเตะถัง */
  private ram(x: number, y: number): void {
    const w = this.w;
    w.summons.dashAt(x, y, this.dashX, this.dashY);
    w.gear.dashAt(x, y, this.dashX, this.dashY);
    // แทงหลัง (เว็กซ์): ตัวที่พุ่งผ่านเผยหลังชั่วครู่
    if (w.run.passive.id === 'backstab') for (const e of w.inRadius(x, y, BACKSTAB.r)) e.openAt = w.now + BACKSTAB.time;
    for (const e of w.inRadius(x, y, PLAYER_RADIUS + 8)) {
      if (e.def.prop?.explode) w.kick(e, this.dashX, this.dashY);
      else w.interrupt(e, true);
    }
  }

  /** ท่าไม้ตายที่พร้อมใช้และเล็งได้: วงที่จะลงถ้ากดตอนนี้ (null = ไม่มีวงให้แสดง) */
  aimedArea(at: { x: number; y: number }): { x: number; y: number; r: number } | null {
    if (this.ultT > 0) return null;
    const { run } = this.w;
    const area = softArea(run.stats.area);
    if (run.ability.id === 'starfall') return { ...at, r: STAR.spread + STAR.r * area };
    if (run.ability.id === 'hexsnare') return { ...this.snareAt(at), r: SNARE.r * area };
    return null;
  }

  private snareAt(at: { x: number; y: number }): { x: number; y: number } {
    const { player: p } = this.w;
    const d = Math.hypot(at.x - p.x, at.y - p.y);
    const k = d > SNARE.reach ? SNARE.reach / d : 1;
    return { x: p.x + (at.x - p.x) * k, y: p.y + (at.y - p.y) * k };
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
    const area = softArea(run.stats.area);
    // เล็งเอง/ล็อกเป้าอยู่: ท่าที่กินหลายจังหวะตามจุดเล็งไปเรื่อย ๆ — ปล่อยเมาส์กลางคัน = ลงที่จุดสุดท้าย, เป้าที่ล็อกตาย = กลับไปเลือกเป้าเอง
    const mouse = w.aiming;
    let last = w.aimPoint;
    const spot = () => {
      const at = w.aimPoint;
      if (at) last = at;
      return at ?? (mouse ? last : null);
    };

    switch (run.ability.id) {
      case 'starfall': {
        w.fx.ring(p.x, p.y, 200, 0xff8a3c, 0.5, p);
        for (let i = 0; i < 12; i++) {
          w.delay(i * 0.2, () => {
            const at = spot();
            const tgt = at ? null : w.randomVisible(1)[0];
            const a = Math.random() * Math.PI * 2;
            const d = at ? Math.sqrt(Math.random()) * STAR.spread : 60 + Math.random() * 220;
            const x = tgt ? tgt.x : (at ?? p).x + Math.cos(a) * d;
            const y = tgt ? tgt.y : (at ?? p).y + Math.sin(a) * d;
            const r = STAR.r * area;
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
        const at = spot();
        const dir = at && !w.aiming ? Math.atan2(at.y - p.y, at.x - p.x) : p.aim;
        const dx = Math.cos(dir);
        const dy = Math.sin(dir);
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
        const r = SNARE.r * area;
        const to = spot();
        const c = to ? this.snareAt(to) : p;
        w.fx.ring(c.x, c.y, r, 0xd176d0, 0.5, to ? undefined : p);
        w.fx.glow(c.x, c.y, r * 0.6, 0x9b4ca3, 0.4);
        for (const e of w.inRadius(c.x, c.y, r)) {
          w.damage(e, 26 + lv * 4, 'magic', ULT_FROST);
          if (!e.alive) continue;
          e.hex = HEX_MAX_STACKS;
          e.hexT = 6;
          e.stunT = Math.max(e.stunT, e.def.kind === 'normal' ? 2.2 : 0.7);
          w.interrupt(e, true);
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
            const at = spot();
            const dir = at ? Math.atan2(at.y - p.y, at.x - p.x) : 0;
            const n = at ? FAN.n : 16;
            for (let i = 0; i < n; i++) {
              const angle = at ? dir + (i / (n - 1) - 0.5) * FAN.arc : (i / n) * Math.PI * 2 + ring * 0.2;
              w.fire({
                texture: 'pr_dagger', x: p.x, y: p.y, angle, speed: 600, life: 0.75, damage: 16 + lv * 2.5, dtype: 'phys', pierce: 999,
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
          if (!e.alive || e.def.kind === 'prop') continue;
          e.stunT = Math.max(e.stunT, e.def.kind === 'normal' ? 1.4 : 0.5);
          w.interrupt(e, true);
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
        const r = 230 * softArea(run.stats.area);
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
      const r = 190 * softArea(run.stats.area);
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
        w.fx.glow(p.x, p.y, 18, w.trail, 0.25);
      }
      this.ram(p.x, p.y);
      // ขนนกเงา: พุ่งผ่านศัตรูแล้วทำดาเมจ (ตัวละครั้งต่อการพุ่ง)
      if (run.fx.dashDmg > 0) this.dashHit(p.x, p.y);
      if (this.dashing <= 0) this.land();
    }
  }
}
