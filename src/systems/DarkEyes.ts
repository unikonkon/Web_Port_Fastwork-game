import Phaser from 'phaser';
import { DEPTH, GAME_H, GAME_W } from '../config';
import { EYES, SPRITE_OVERRIDES, WARDEN_EYES } from '../data/art';
import type { Enemy } from '../entities/Enemy';

const EYE = 0xff706d;
const EYE_ELITE = 0xfee761;
/** มืดเกินเท่านี้ (0..1) ตาเริ่มเรือง และเรืองเต็มที่เมื่อมืดเพิ่มอีก range */
const GLOW = { from: 0.3, range: 0.35 };
/** กะพริบตาทุกกี่วินาที นานเท่าไร */
const BLINK = { every: 4.2, time: 0.13 };
const CALM = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** ชั้นความมืดหนึ่งชั้น: ไล่จากใสตรงกลางจอไปทึบที่ขอบ (ค่าไล่สีต้องตรงกับ texture 'fog' / 'night' ใน BootScene) */
export interface Shroud {
  alpha: number;
  /** รัศมีที่แสดงจริง (px) */
  r: number;
}

/** ความทึบของชั้นความมืดที่สัดส่วนรัศมี k — [ขอบใน, จุดหัก, ค่าที่จุดหัก, ค่าที่ขอบนอก] */
const ramp = (k: number, inner: number, knee: number, mid: number, end: number): number => {
  const f = Phaser.Math.Clamp((k - inner) / (1 - inner), 0, 1);
  return f < knee ? (mid * f) / knee : mid + ((end - mid) * (f - knee)) / (1 - knee);
};

/**
 * ดวงตาของศัตรูที่เรืองในความมืด: อยู่ตรงตำแหน่งตาจริงของสไปรต์ ยิ่งมืดยิ่งชัด
 * ผู้เล่นรู้ว่ามีอะไรล้อมอยู่ แต่ยังไม่เห็นว่าเป็นตัวอะไร (อีลิตตาเหลือง)
 */
export class DarkEyes {
  private readonly g: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    // เหนือความมืด ใต้สัญญาณเตือนการโจมตีที่ยกขึ้นมาตอนบอสดับไฟ
    this.g = scene.add.graphics().setDepth(DEPTH.fog + 0.3);
  }

  update(cam: Phaser.Cameras.Scene2D.Camera, enemies: readonly Enemy[], now: number, fog: Shroud, night: Shroud): void {
    const g = this.g;
    g.clear();
    if (Math.max(fog.alpha, night.alpha) <= GLOW.from) return;
    const { x: vx, y: vy } = cam.worldView;
    for (const e of enemies) {
      if (!e.alive || e.hideT > 0 || e.def.light) continue;
      const sx = e.x - vx;
      const sy = e.y - vy;
      if (sx < -48 || sy < -48 || sx > GAME_W + 48 || sy > GAME_H + 48) continue;
      const eyes = e.def.kind === 'warden' ? WARDEN_EYES : EYES[SPRITE_OVERRIDES[e.def.texture]?.frame];
      if (!eyes) continue;
      const d = Math.hypot(sx - GAME_W / 2, sy - GAME_H / 2);
      const dark = 1 - (1 - fog.alpha * ramp(d / fog.r, 34 / 128, 0.55, 0.82, 1)) * (1 - night.alpha * ramp(d / night.r, 20 / 128, 0.4, 0.86, 0.97));
      const a = Math.min(1, (dark - GLOW.from) / GLOW.range);
      if (a <= 0.05) continue;
      if (!CALM && (now + e.phase * 3) % BLINK.every < BLINK.time) continue;
      const u = e.sprite.displayWidth / 16;
      const color = e.elite ? EYE_ELITE : EYE;
      for (const [cx, cy, cw, ch] of eyes) {
        const x = e.x + (e.sprite.flipX ? 8 - cx - cw : cx - 8) * u;
        const y = e.y + (cy - 8) * u;
        g.fillStyle(color, a * 0.28).fillRect(x - u, y - u, (cw + 2) * u, (ch + 2) * u);
        g.fillStyle(color, a).fillRect(x, y, cw * u, ch * u);
      }
    }
  }
}
