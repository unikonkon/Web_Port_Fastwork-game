import { sfx } from '../core/sfx';
import { ENEMIES, type BossAttack } from '../data/enemies';
import type { Enemy } from '../entities/Enemy';
import { t } from '../i18n';
import type { World } from './World';

const ACTIVE_RANGE = 900;

/**
 * บอสและมินิบอส: เปลี่ยนเฟสตาม HP แล้ววนใช้ท่าของเฟสนั้น (data/enemies.ts → phases)
 * ท่าหนัก (ทุบพื้น/พุ่งชน) มีสัญญาณเตือนผ่าน Hazards เสมอ
 */
export class BossAI {
  constructor(private readonly w: World) {}

  update(e: Enemy, dt: number, dist: number): void {
    const phases = e.def.phases;
    if (!phases) return;
    const ratio = e.hp / e.maxHp;
    let idx = 0;
    for (let i = 0; i < phases.length; i++) if (ratio <= phases[i].below) idx = i;
    if (idx !== e.phaseIdx) {
      e.phaseIdx = idx;
      e.atkIdx = 0;
      e.attackT = 1.2;
      this.w.fx.ring(e.x, e.y, 220, 0xff706d, 0.5);
      sfx('boss');
      this.w.toast(t('bossEnrage', { name: t(e.def.name) }), 'danger');
    }
    if (e.state !== 0 || e.stunT > 0) return;
    e.attackT -= dt;
    if (e.attackT > 0) return;
    if (dist > ACTIVE_RANGE) {
      e.attackT = 0.5;
      return;
    }
    const ph = phases[idx];
    e.attackT = ph.every;
    this.attack(e, ph.attacks[e.atkIdx++ % ph.attacks.length]);
  }

  /** ตัวคูณความเร็วเดินของเฟสปัจจุบัน */
  speedOf(e: Enemy): number {
    return e.def.phases?.[e.phaseIdx]?.speed ?? 1;
  }

  private attack(e: Enemy, kind: BossAttack): void {
    const w = this.w;
    const p = w.player;
    const big = e.def.kind === 'boss';
    const id = e.id;
    const live = () => e.alive && e.id === id;
    const aim = Math.atan2(p.y - e.y, p.x - e.x);
    const shot = e.damage * 0.6;

    switch (kind) {
      case 'ring': {
        const n = big ? 16 : 10;
        e.phase += 0.35;
        for (let i = 0; i < n; i++) w.shoot(e.x, e.y, e.phase + (i * Math.PI * 2) / n, 160, shot);
        break;
      }
      case 'fan': {
        const volley = () => {
          if (!live()) return;
          const a = Math.atan2(p.y - e.y, p.x - e.x);
          for (let i = -2; i <= 2; i++) w.shoot(e.x, e.y, a + i * 0.18, 190, shot);
        };
        volley();
        w.delay(0.4, volley);
        break;
      }
      case 'spiral': {
        const n = big ? 22 : 16;
        for (let i = 0; i < n; i++) {
          w.delay(i * 0.06, () => {
            if (live()) w.shoot(e.x, e.y, aim + i * 0.52, 150, shot);
          });
        }
        break;
      }
      case 'slam':
        w.hazards.add({ x: p.x, y: p.y, r: big ? 115 : 100, delay: 0.9, dmg: e.damage * 1.2 });
        break;
      case 'multislam': {
        w.hazards.add({ x: p.x, y: p.y, r: 105, delay: 0.9, dmg: e.damage * 1.2 });
        for (let i = 0; i < 3; i++) {
          const a = Math.random() * Math.PI * 2;
          const d = 130 + Math.random() * 110;
          w.hazards.add({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, r: 95, delay: 1.1 + i * 0.2, dmg: e.damage * 1.2 });
        }
        break;
      }
      case 'charge': {
        const c = e.def.charge;
        if (!c) break;
        e.state = 1;
        e.stateT = c.windup;
        e.dirX = Math.cos(aim);
        e.dirY = Math.sin(aim);
        break;
      }
      case 'summon': {
        const def = ENEMIES[e.def.minion ?? 'zombie'];
        const n = big ? 6 : 4;
        w.fx.ring(e.x, e.y, 110, 0xd176d0, 0.4);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
          w.spawnAt(def, e.x + Math.cos(a) * 80, e.y + Math.sin(a) * 80, { quiet: true });
        }
        break;
      }
    }
  }
}
