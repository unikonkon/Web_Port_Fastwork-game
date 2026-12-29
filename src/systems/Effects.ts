import Phaser from 'phaser';
import { DEPTH } from '../config';

interface FxSprite {
  img: Phaser.GameObjects.Image;
  t: number;
  dur: number;
  s0: number;
  s1: number;
  a0: number;
  follow?: { x: number; y: number };
}

interface Bolt {
  pts: number[];
  t: number;
  color: number;
}

interface Slash {
  x: number;
  y: number;
  r: number;
  a: number;
  span: number;
  t: number;
  color: number;
}

/**
 * เอฟเฟกต์ที่สร้างด้วยโค้ดทั้งหมด (สไตล์ 5C): particle, วงแหวน, ลำแสง, สายฟ้า
 * ใช้ pool และอัปเดตเองทุกเฟรม (ไม่ใช้ tween จำนวนมาก เพื่อประสิทธิภาพ)
 */
export class Effects {
  private readonly emitter: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly active: FxSprite[] = [];
  private readonly free: Phaser.GameObjects.Image[] = [];
  private readonly lightning: Phaser.GameObjects.Graphics;
  private readonly bolts: Bolt[] = [];
  private readonly slashes: Slash[] = [];
  private sparkTint = 0xffffff;

  constructor(private readonly scene: Phaser.Scene) {
    this.emitter = scene.add.particles(0, 0, 'dot', {
      speed: { min: 40, max: 160 },
      lifespan: { min: 220, max: 480 },
      scale: { start: 0.9, end: 0 },
      alpha: { start: 0.8, end: 0 },
      // สีของชุดที่กำลังปล่อย: แต่ละจุดเก็บสีของตัวเองจนหมดอายุ
      tint: { onEmit: () => this.sparkTint },
      blendMode: Phaser.BlendModes.ADD,
      emitting: false,
    });
    this.emitter.setDepth(DEPTH.shot);
    this.lightning = scene.add.graphics().setDepth(DEPTH.glow).setBlendMode(Phaser.BlendModes.ADD);
  }

  burst(x: number, y: number, color: number, count = 6): void {
    this.sparkTint = color;
    this.emitter.explode(count, x, y);
  }

  private sprite(texture: string, x: number, y: number, color: number, dur: number, s0: number, s1: number, a0: number, add = true): FxSprite {
    const img = this.free.pop() ?? this.scene.add.image(0, 0, texture);
    img
      .setTexture(texture)
      .setPosition(x, y)
      .setTint(color)
      .setScale(s0)
      .setAlpha(a0)
      .setVisible(true)
      .setDepth(DEPTH.glow)
      .setBlendMode(add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
    const fx: FxSprite = { img, t: 0, dur, s0, s1, a0 };
    this.active.push(fx);
    return fx;
  }

  /** ท่าของศัตรูลงจริง: วงชัดเต็มที่ อยู่เหนือทุกอย่าง */
  impact(x: number, y: number, radius: number, color: number): void {
    const fx = this.sprite('ring', x, y, color, 0.3, 0.05, radius / 60, 0.95);
    fx.img.setDepth(DEPTH.fx);
  }

  /** วงแหวนขยายออก (radius = รัศมีสุดท้าย px) — จางและอยู่ใต้ศัตรู */
  ring(x: number, y: number, radius: number, color: number, dur = 0.35, follow?: { x: number; y: number }): void {
    const fx = this.sprite('ring', x, y, color, dur, 0.05, radius / 60, 0.55);
    fx.follow = follow;
  }

  glow(x: number, y: number, radius: number, color: number, dur = 0.25): void {
    this.sprite('glow', x, y, color, dur, (radius * 2) / 64, (radius * 2.6) / 64, 0.5);
  }

  /** ลำแสงจากฟ้า (smite) */
  beam(x: number, y: number, color: number): void {
    const fx = this.sprite('beam', x, y - 80, color, 0.3, 1, 1, 1);
    fx.img.setScale(1.2, 1);
  }

  /** สายฟ้าซิกแซกผ่านจุดต่าง ๆ */
  bolt(points: { x: number; y: number }[], color: number): void {
    const pts: number[] = [];
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const segs = 4;
      for (let s = 0; s <= segs; s++) {
        const f = s / segs;
        const j = s === 0 || s === segs ? 0 : 9;
        pts.push(a.x + (b.x - a.x) * f + (Math.random() - 0.5) * j, a.y + (b.y - a.y) * f + (Math.random() - 0.5) * j);
      }
    }
    this.bolts.push({ pts, t: 0.18, color });
  }

  /** รอยฟันเป็นเส้นโค้ง (มีดสับสุสาน) */
  slash(x: number, y: number, r: number, angle: number, span: number, color: number): void {
    this.slashes.push({ x, y, r, a: angle, span, t: 0.2, color });
  }

  update(dt: number): void {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const fx = this.active[i];
      fx.t += dt;
      const f = Math.min(1, fx.t / fx.dur);
      if (fx.follow) fx.img.setPosition(fx.follow.x, fx.follow.y);
      const ease = 1 - (1 - f) * (1 - f);
      if (fx.img.texture.key !== 'beam') fx.img.setScale(fx.s0 + (fx.s1 - fx.s0) * ease);
      fx.img.setAlpha(fx.a0 * (1 - f));
      if (f >= 1) {
        fx.img.setVisible(false);
        this.free.push(fx.img);
        this.active[i] = this.active[this.active.length - 1];
        this.active.pop();
      }
    }

    const g = this.lightning;
    g.clear();
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.t -= dt;
      if (s.t <= 0) {
        this.slashes.splice(i, 1);
        continue;
      }
      const f = s.t / 0.2;
      const sweep = s.span * (1 - f * 0.5);
      g.lineStyle(s.r * 0.34 * f + 3, s.color, 0.55 * f);
      g.beginPath().arc(s.x, s.y, s.r * 0.8, s.a - sweep / 2, s.a + sweep / 2).strokePath();
      g.lineStyle(3, 0xffffff, f);
      g.beginPath().arc(s.x, s.y, s.r, s.a - sweep / 2, s.a + sweep / 2).strokePath();
    }
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.t -= dt;
      if (b.t <= 0) {
        this.bolts.splice(i, 1);
        continue;
      }
      const a = Math.min(1, b.t / 0.12);
      for (const [w, alpha, col] of [
        [6, 0.35 * a, b.color],
        [2, a, 0xffffff],
      ] as const) {
        g.lineStyle(w, col, alpha);
        g.beginPath();
        g.moveTo(b.pts[0], b.pts[1]);
        for (let k = 2; k < b.pts.length; k += 2) g.lineTo(b.pts[k], b.pts[k + 1]);
        g.strokePath();
      }
    }
  }
}
