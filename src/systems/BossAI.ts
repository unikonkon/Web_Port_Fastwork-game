import { sfx } from '../core/sfx';
import { ENEMIES, type BossAttack } from '../data/enemies';
import type { Enemy } from '../entities/Enemy';
import { t } from '../i18n';
import type { World } from './World';

const ACTIVE_RANGE = 900;
/** ด่านกั้นระหว่างเฟส: ม่าน (สัดส่วน HP สูงสุด) / ผู้คุ้มกัน / เวลาที่ให้ / เวลาที่มึนหลังผ่านด่าน */
const GATE = { ward: 0.09, guards: 4, guardHp: 3.5, time: 13, stun: 2.2, vuln: 0.35, beat: 2.1 };
const VEIL = { every: 14, pct: 0.05 };
const VIOLET = 0xd176d0;
const EARTH = 0xc89058;
const GRAVE = 0x8be36b;

/**
 * บอสและมินิบอส: เปลี่ยนเฟสตาม HP แล้ววนใช้ท่าของเฟสนั้น (data/enemies.ts → phases)
 * - HP ลดข้ามเฟสไม่ได้ (GameScene.hit) และทุกเฟสหลังมีด่านกั้น: ตีม่านให้แตก หรือกำจัดผู้คุ้มกัน — ผ่านแล้วบอสมึนให้สวน
 * - ท่าเล็ง "จุดที่ผู้เล่นกำลังจะไป" (World.lead) เดินทางเดิมไปเรื่อย ๆ จึงหลบไม่พ้น
 * - ท่าหนักมีสัญญาณเตือนผ่าน Hazards / BossFight เสมอ
 */
export class BossAI {
  private guards: { e: Enemy; id: number }[] = [];

  constructor(private readonly w: World) {}

  /** ผู้คุ้มกันที่ยังอยู่ (เรดาร์/แผนที่): ต้องกำจัดก่อนบอสจึงรับดาเมจ */
  get wards(): Enemy[] {
    return this.guards.filter((o) => o.e.alive && o.e.id === o.id && o.e.hideT <= 0).map((o) => o.e);
  }

  update(e: Enemy, dt: number, dist: number): void {
    const phases = e.def.phases;
    if (!phases) return;
    const w = this.w;
    if (e.gate) {
      this.updateGate(e, dt);
      return;
    }
    const ratio = e.hp / e.maxHp;
    let idx = 0;
    for (let i = 0; i < phases.length; i++) if (ratio <= phases[i].below + 1e-6) idx = i;
    if (idx > e.phaseIdx) {
      e.phaseIdx = idx;
      e.atkIdx = 0;
      e.castKind = '';
      e.attackT = 1.2;
      w.fx.ring(e.x, e.y, 220, 0xff706d, 0.5);
      sfx('boss');
      this.startGate(e, phases[idx].gate);
      return;
    }
    if (e.trait === 'veiled' && e.wardHp <= 0 && (e.traitT -= dt) <= 0) {
      e.traitT = VEIL.every;
      e.wardMax = e.wardHp = e.maxHp * VEIL.pct;
    }
    if (e.trait === 'embers' && (e.traitT -= dt) <= 0) {
      e.traitT = 0.55;
      w.fight.addPatch('ember', e.x, e.y + e.radius * 0.5);
    }
    if (e.wardHp > 0) w.hazards.aura(e.x, e.y, e.radius + 9, 0xfee761, 0.5 + 0.5 * (e.wardHp / e.wardMax));
    if (e.state !== 0 || e.castKind || e.stunT > 0) return;
    e.attackT -= dt;
    if (e.attackT > 0) return;
    if (dist > ACTIVE_RANGE) {
      e.attackT = 0.5;
      return;
    }
    const ph = phases[e.phaseIdx];
    e.attackT = ph.every * (e.trait === 'frenzied' ? 0.8 : 1);
    this.attack(e, ph.attacks[e.atkIdx++ % ph.attacks.length]);
    if (e.trait === 'echo') w.delay(0.55, () => e.alive && this.slam(e, 0.9, 80, 0.9));
  }

  /** ตัวคูณความเร็วเดินของเฟสปัจจุบัน (0 = ยืนร่ายด่านกั้น) */
  speedOf(e: Enemy): number {
    return e.gate ? 0 : (e.def.phases?.[e.phaseIdx]?.speed ?? 1);
  }

  // ═══════════════════════════ ด่านกั้นระหว่างเฟส ═══════════════════════════
  private startGate(e: Enemy, kind: 'ward' | 'adds' | undefined): void {
    const w = this.w;
    const name = t(e.def.name);
    if (!kind) {
      w.toast(t('bossEnrage', { name }), 'danger');
      return;
    }
    e.gate = kind;
    e.gateT = GATE.time;
    e.state = e.combo = 0;
    e.attackT = GATE.beat;
    if (kind === 'ward') {
      e.wardMax = e.wardHp = e.maxHp * GATE.ward;
      w.toast(t('gateWard', { name }), 'danger');
      return;
    }
    const def = ENEMIES[e.def.guardian ?? 'brute'];
    this.guards = [];
    for (let i = 0; i < GATE.guards; i++) {
      const at = { x: e.x + Math.cos((i / GATE.guards) * Math.PI * 2) * 120, y: e.y + Math.sin((i / GATE.guards) * Math.PI * 2) * 120 };
      w.fight.confine(at, 30);
      const m = w.spawnAt(def, at.x, at.y, { quiet: true, hpMul: GATE.guardHp });
      if (m) this.guards.push({ e: m, id: m.id });
    }
    w.toast(t('gateAdds', { name }), 'danger');
  }

  private updateGate(e: Enemy, dt: number): void {
    const w = this.w;
    e.gateT -= dt;
    let passed = false;
    if (e.gate === 'ward') {
      passed = e.wardHp <= 0;
      w.hazards.aura(e.x, e.y, e.radius + 12, 0xfee761, 1);
      w.hazards.aura(e.x, e.y, e.radius + 17, 0xfee761, 0.4 + 0.3 * Math.sin(w.now * 10));
      w.fight.label = t('gateWardLeft', { n: Math.max(1, Math.ceil((e.wardHp / e.wardMax) * 100)) });
    } else {
      const left = this.guards.filter((o) => o.e.alive && o.e.id === o.id);
      passed = left.length === 0;
      for (const o of left) {
        if (o.e.hideT > 0) continue;
        w.hazards.aura(o.e.x, o.e.y, o.e.radius + 7, VIOLET, 0.9);
        w.hazards.link(e.x, e.y, o.e.x, o.e.y, VIOLET);
      }
      w.hazards.aura(e.x, e.y, e.radius + 12, VIOLET, 1);
      w.fight.label = t('gateAddsLeft', { n: left.length });
    }
    // ระหว่างร่ายยังกดดัน: วงกระสุนเป็นจังหวะ
    e.attackT -= dt;
    if (e.attackT <= 0) {
      e.attackT = GATE.beat;
      this.attack(e, 'ring');
    }
    if (!passed && e.gateT > 0) return;
    e.gate = '';
    e.wardHp = 0;
    w.fight.label = '';
    this.guards = [];
    if (passed) {
      e.stunT = Math.max(e.stunT, GATE.stun);
      e.vuln = Math.max(e.vuln, GATE.vuln);
      e.vulnT = GATE.stun;
      e.attackT = GATE.stun + 0.8;
      w.fx.ring(e.x, e.y, 160, 0xfee761, 0.5);
      w.popText(e.x, e.y - e.radius - 16, t('gateBroken'), 0xfee761);
      sfx('evolve');
    } else {
      // หมดเวลา: ปล่อยคลื่นสองวงแล้วสู้ต่อ
      this.attack(e, 'toll');
      e.attackT = 2;
    }
  }

  // ═══════════════════════════ ท่า ═══════════════════════════
  private slam(e: Enemy, lead: number, r: number, delay: number): void {
    const at = this.w.lead(lead);
    this.w.fight.confine(at, 10);
    this.w.hazards.add({ x: at.x, y: at.y, r, delay, dmg: e.damage * 1.2, by: e.def.name });
  }

  private attack(e: Enemy, kind: BossAttack): void {
    const w = this.w;
    const p = w.player;
    const big = e.def.kind === 'boss';
    const id = e.id;
    const live = () => e.alive && e.id === id && e.hideT <= 0 && !w.fight.isDown(e);
    const aimAt = (x: number, y: number, speed: number) => {
      const to = w.lead((Math.hypot(p.x - x, p.y - y) / speed) * 0.75);
      return Math.atan2(to.y - y, to.x - x);
    };
    const shot = e.damage * 0.6;

    switch (kind) {
      case 'ring': {
        const n = big ? 16 : 11;
        e.phase += 0.35;
        for (let i = 0; i < n; i++) w.shoot(e.x, e.y, e.phase + (i * Math.PI * 2) / n, 165, shot, e.def.name);
        break;
      }
      case 'fan': {
        const volley = () => {
          if (!live()) return;
          const a = aimAt(e.x, e.y, 215);
          for (let i = -2; i <= 2; i++) w.shoot(e.x, e.y, a + i * 0.18, 215, shot, e.def.name);
        };
        volley();
        w.delay(0.45, volley);
        if (big) w.delay(0.9, volley);
        break;
      }
      case 'spiral': {
        const n = big ? 24 : 18;
        const aim = aimAt(e.x, e.y, 160);
        for (let i = 0; i < n; i++) {
          w.delay(i * 0.06, () => {
            if (!live()) return;
            w.shoot(e.x, e.y, aim + i * 0.52, 160, shot, e.def.name);
            if (big) w.shoot(e.x, e.y, aim + Math.PI + i * 0.52, 160, shot, e.def.name);
          });
        }
        break;
      }
      case 'slam':
        // วงแรกดักหน้า วงที่สองทับจุดที่ยืนอยู่: ต้องเปลี่ยนทิศ ไม่ใช่แค่เดินต่อหรือหยุด
        this.slam(e, 0.85, big ? 115 : 100, 0.9);
        w.delay(0.3, () => live() && this.slam(e, 0, big ? 95 : 80, 0.85));
        break;
      case 'multislam': {
        this.slam(e, 0.85, 105, 0.9);
        for (let i = 0; i < 4; i++) w.delay(0.2 + i * 0.28, () => live() && this.slam(e, i % 2 ? 0 : 0.8, 90, 0.85));
        break;
      }
      case 'charge':
      case 'lunge': {
        if (!e.def.charge) break;
        e.combo = kind === 'lunge' ? 2 : 0;
        this.windup(e, 1);
        break;
      }
      case 'summon':
        e.startCast('boss'); // ร่ายก่อน พุ่งชนเพื่อขัดจังหวะได้ — ครบเวลาแล้ว GameScene เรียก summon()
        break;
      case 'toll': {
        // ช่องว่างอยู่ไม่ไกลจากทิศที่ผู้เล่นยืน — เดินไปทัน หรือพุ่งหลบผ่าน
        const toll = () => {
          if (!live()) return;
          const a = Math.atan2(p.y - e.y, p.x - e.x);
          sfx('boss');
          w.fight.addWave(e.x, e.y, e.damage * 0.7, a + (Math.random() < 0.5 ? -1 : 1) * (0.55 + Math.random() * 0.45));
        };
        w.hazards.add({ x: e.x, y: e.y, r: e.radius + 26, delay: 0.7, dmg: e.damage * 0.8, by: e.def.name });
        w.delay(0.7, toll);
        w.delay(1.7, toll);
        if (e.phaseIdx > 0) w.delay(2.7, toll);
        break;
      }
      case 'firelines': {
        // แนวไฟขนานสามแนวตัดทางเดิน: ยืนในช่องระหว่างแนว
        const at = w.lead(0.7);
        const a = Math.atan2(p.y - e.y, p.x - e.x) + (Math.random() - 0.5);
        const [ca, sa] = [Math.cos(a), Math.sin(a)];
        for (let k = -1; k <= 1; k++) {
          for (let i = -4; i <= 4; i++) {
            const x = at.x + ca * i * 96 - sa * k * 165;
            const y = at.y + sa * i * 96 + ca * k * 165;
            w.hazards.add({ x, y, r: 54, delay: 1 + (i + 4) * 0.07 + (k + 1) * 0.12, dmg: e.damage, by: e.def.name, color: 0xff8a3c });
          }
        }
        break;
      }
      case 'toxin': {
        for (let i = 0; i < 3; i++) {
          const at = w.lead(i ? 0 : 0.8);
          const a = Math.random() * Math.PI * 2;
          if (i) {
            at.x += Math.cos(a) * (120 + i * 40);
            at.y += Math.sin(a) * (120 + i * 40);
          }
          w.fight.confine(at, 40);
          w.hazards.add({ x: at.x, y: at.y, r: 80, delay: 0.95, dmg: e.damage * 0.7, by: e.def.name, color: 0x9be36b });
          w.delay(0.95, () => w.fight.on && w.fight.addPatch('toxin', at.x, at.y));
        }
        break;
      }
      case 'graves': {
        // หลุมศพเปิดล้อมเป็นวง เว้นช่องเดียว แล้วกลางวงระเบิดตาม: ต้องออกทางช่องให้ทัน
        const c = w.lead(0.4);
        const open = Math.floor(Math.random() * 8);
        for (let i = 0; i < 8; i++) {
          if (i === open) continue;
          const a = (i / 8) * Math.PI * 2;
          const at = { x: c.x + Math.cos(a) * 150, y: c.y + Math.sin(a) * 150 };
          w.hazards.add({ x: at.x, y: at.y, r: 50, delay: 1, dmg: e.damage * 0.9, by: e.def.name, color: GRAVE });
          if (i % 2) w.delay(1, () => w.fight.on && w.spawnAt(ENEMIES.zombie, at.x, at.y, { quiet: true }));
        }
        w.hazards.add({ x: c.x, y: c.y, r: 112, delay: 1.9, dmg: e.damage * 1.2, by: e.def.name });
        break;
      }
      case 'dig':
        e.hideT = 2;
        e.hideMode = 'dig';
        e.tx = p.x;
        e.ty = p.y;
        e.sprite.setVisible(false);
        w.fx.burst(e.x, e.y, EARTH, 24);
        break;
      case 'dusk':
        // ดับไฟแล้วพุ่งสามครั้งจากความมืด (เส้นเตือนยังเห็นชัด)
        w.rules.dusk = 6.5;
        e.combo = 2;
        w.fx.ring(e.x, e.y, 300, 0x181425, 0.6);
        this.windup(e, 1.5);
        break;
      case 'web':
        for (let i = 0; i < 4; i++) {
          const at = w.lead(i ? 0 : 0.9);
          if (i) {
            const a = e.phase + (i / 3) * Math.PI * 2;
            at.x += Math.cos(a) * 170;
            at.y += Math.sin(a) * 170;
          }
          w.fight.confine(at, 30);
          w.hazards.add({ x: at.x, y: at.y, r: 88, delay: 0.8, dmg: 0, by: e.def.name, color: 0xc0cbdc });
          w.delay(0.8, () => w.fight.on && w.fight.addPatch('web', at.x, at.y));
        }
        e.phase += 0.7;
        break;
      case 'eggs':
        for (let i = 0; i < 4; i++) {
          const a = e.phase + (i / 4) * Math.PI * 2;
          const at = { x: p.x + Math.cos(a) * 230, y: p.y + Math.sin(a) * 230 };
          w.fight.confine(at, 40);
          w.spawnAt(ENEMIES.egg, at.x, at.y, { quiet: true });
          w.fx.ring(at.x, at.y, 40, VIOLET, 0.3);
        }
        break;
      case 'shades': {
        const a0 = Math.atan2(e.y - p.y, e.x - p.x);
        const list = [1, -1].map((s) => {
          const a = a0 + s * 2.1;
          return w.fight.addShade(e, p.x + Math.cos(a) * 270, p.y + Math.sin(a) * 270, 1.9);
        });
        // หน่วงให้อ่านทิศทั้งสามก่อน แล้วยิงพร้อมกัน จากนั้นบอสสลับที่กับเงาตัวหนึ่ง
        const volley = () => {
          if (!live()) return;
          for (const o of [e, ...list]) {
            const a = aimAt(o.x, o.y, 200);
            for (let i = -1; i <= 1; i++) w.shoot(o.x, o.y, a + i * 0.24, 200, shot, e.def.name);
          }
        };
        w.delay(0.9, volley);
        w.delay(1.5, volley);
        w.delay(1.85, () => {
          if (!live() || e.state !== 0) return;
          const o = list[Math.floor(Math.random() * list.length)];
          w.fx.ring(e.x, e.y, 80, VIOLET, 0.3);
          [e.x, e.y] = [o.x, o.y];
          w.fx.ring(e.x, e.y, 80, VIOLET, 0.3);
        });
        break;
      }
    }
  }

  /** ร่ายเรียกลูกน้องจบโดยไม่ถูกขัด */
  summon(e: Enemy): void {
    const w = this.w;
    const def = ENEMIES[e.def.minion ?? 'zombie'];
    const n = e.def.kind === 'boss' ? 7 : 5;
    w.fx.ring(e.x, e.y, 110, VIOLET, 0.4);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
      w.spawnAt(def, e.x + Math.cos(a) * 80, e.y + Math.sin(a) * 80, { quiet: true });
    }
  }

  /** ตั้งท่าพุ่งชน (GameScene เล็งตามผู้เล่นช่วงแรกแล้วล็อกทิศก่อนพุ่ง) */
  private windup(e: Enemy, mul: number): void {
    const to = this.w.lead(0.4);
    const a = Math.atan2(to.y - e.y, to.x - e.x);
    e.state = 1;
    e.stateT = e.def.charge!.windup * mul;
    e.dirX = Math.cos(a);
    e.dirY = Math.sin(a);
  }
}
