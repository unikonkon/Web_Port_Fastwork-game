import { handInput } from '../core/input';
import { sfx } from '../core/sfx';
import { HAND, handCd, handCharge, handMul } from '../data/stamps';
import type { OwnedSkill } from './RunState';
import type { World } from './World';

const GOLD = 0xfee761;
const RING = 25;

/**
 * ร่ายเอง (ตราลงมือ): กดค้างเพื่อชาร์จ ปล่อยเพื่อร่าย — แตะแล้วปล่อยก็ร่ายได้
 * ชาร์จเริ่มเมื่อสกิลพร้อมเท่านั้น และค้างรอจังหวะได้ไม่จำกัด (ไม่มีวันร่ายเองโดยไม่ตั้งใจ)
 */
export class HandCast {
  /** เวลาที่ชาร์จมาแล้ว (-1 = ไม่ได้ชาร์จ) */
  private t = -1;
  private need = 1;
  /** กดก่อนสกิลพร้อมเล็กน้อย: จำไว้ */
  private queued = 0;
  private rang = false;

  constructor(private readonly w: World) {}

  get charging(): boolean {
    return this.t >= 0;
  }

  /** ปุ่มบนจอ: 0..1 = กำลังชาร์จ, 'gold' = ปล่อยตอนนี้แรงสุด */
  get phase(): 'idle' | 'charge' | 'gold' | 'over' {
    if (this.t < 0) return 'idle';
    return this.t < this.need ? 'charge' : this.t <= this.need + HAND.window ? 'gold' : 'over';
  }

  /** เรียกทุกเฟรม — cast(mul) คืน false ถ้าไม่มีเป้าให้ร่าย (สกิลยังพร้อมอยู่ ไม่เสียการร่าย) */
  update(dt: number, s: OwnedSkill | undefined, cast: (s: OwnedSkill, mul: number) => boolean): void {
    const { held } = handInput;
    if (handInput.tap) this.queued = HAND.buffer;
    handInput.tap = false;
    if (!s) {
      this.t = -1;
      this.queued = 0;
      return;
    }
    if (this.t < 0) {
      if (s.timer > 0 || (!held && this.queued <= 0)) {
        this.queued -= dt;
        return;
      }
      this.t = 0;
      this.queued = 0;
      this.rang = false;
      this.need = handCharge(handCd(s.def, s.st.cooldown) * this.w.run.stats.cooldown);
    } else this.t += dt;
    if (held) return this.draw(s.def.color);
    const mul = handMul(this.t, this.need);
    this.t = -1;
    const { player: p, fx } = this.w;
    if (!cast(s, mul)) return void sfx('block');
    this.w.swing();
    if (mul < HAND.gold) return;
    this.w.flair('gold');
    fx.ring(p.x, p.y, 54, GOLD, 0.25, p);
    sfx('react');
  }

  /** วงชาร์จรอบตัว: เส้นเต็มวง = จังหวะทอง */
  private draw(color: number): void {
    const { player: p, hazards, now } = this.w;
    const gold = this.phase === 'gold';
    const f = Math.min(1, this.t / this.need);
    if (gold && !this.rang) {
      this.rang = true;
      sfx('click');
    }
    hazards.gauge(p.x, p.y, RING + (gold ? 3 : 0), f, gold ? GOLD : this.phase === 'over' ? 0xc0cbdc : color, gold ? 6 : 3);
    if (gold) hazards.aura(p.x, p.y, RING + 8 + Math.sin(now * 40) * 2, GOLD, 0.9);
  }
}
