import Phaser from 'phaser';
import { DEPTH } from '../config';
import { sfx } from '../core/sfx';
import type { SkillStats } from '../data/skills';
import type { OwnedSkill } from './RunState';
import type { World } from './World';

const TEX: Record<string, string> = {
  bolt: 'pr_bolt',
  fan: 'pr_dagger',
  lance: 'pr_lance',
  boomerang: 'pr_scythe',
  homing: 'pr_wisp',
};

/**
 * ทำงานสกิลทุกตัวของผู้เล่นตาม behaviour ใน data/skills.ts
 * สกิลแบบต่อเนื่อง (orbit, aura) ถือ sprite ไว้เอง ส่วนที่เหลือยิงกระสุน/เอฟเฟกต์
 */
export class SkillSystem {
  private readonly orbs: Phaser.GameObjects.Image[] = [];
  private readonly auraImg: Phaser.GameObjects.Image;
  private auraTick = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly w: World,
  ) {
    this.auraImg = scene.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.aura).setVisible(false);
  }

  update(dt: number): void {
    const run = this.w.run;
    let hasOrbit = false;
    let hasAura = false;
    for (const s of run.skills) {
      const st = run.skillStats(s);
      const b = s.def.behaviour;
      if (b === 'orbit') {
        hasOrbit = true;
        this.updateOrbit(s, st);
        continue;
      }
      if (b === 'aura') {
        hasAura = true;
        this.updateAura(s, st, dt);
        continue;
      }
      s.timer -= dt;
      if (s.timer > 0) continue;
      const fired = this.fire(s, st);
      s.timer = fired ? st.cooldown * run.stats.cooldown : 0.25; // ไม่มีเป้า → ลองใหม่เร็ว ๆ
    }
    if (!hasOrbit) for (const o of this.orbs) o.setVisible(false);
    if (!hasAura) this.auraImg.setVisible(false);
  }

  private count(s: OwnedSkill, st: SkillStats): number {
    return st.count + (s.def.kind === 'projectile' ? this.w.run.stats.projectiles : 0);
  }

  private fire(s: OwnedSkill, st: SkillStats): boolean {
    const { player: p, run } = this.w;
    const area = st.area * run.stats.area;
    const n = this.count(s, st);
    const d = s.def;
    const base = {
      x: p.x,
      y: p.y,
      speed: st.speed,
      life: st.duration,
      damage: st.damage,
      dtype: d.dmgType,
      pierce: st.pierce,
      color: d.color,
      skillId: d.id,
    };

    switch (d.behaviour) {
      case 'bolt': {
        const targets = this.w.nearest(p.x, p.y, 460, n);
        if (!targets.length) return false;
        for (let i = 0; i < n; i++) {
          const t = targets[i % targets.length];
          const spread = i >= targets.length ? (i - targets.length + 1) * 0.18 : 0;
          const a = Math.atan2(t.y - p.y, t.x - p.x) + spread;
          this.w.fire({ ...base, texture: TEX.bolt, angle: a, radius: 7 * area, scale: area, mode: 'straight' });
        }
        return true;
      }
      case 'fan': {
        const dirs = s.evolved && d.evoFlags?.backFan ? [p.facing, p.facing + Math.PI] : [p.facing];
        for (const dir of dirs) {
          for (let i = 0; i < n; i++) {
            const a = dir + (i - (n - 1) / 2) * 0.16;
            this.w.fire({ ...base, texture: TEX.fan, angle: a, radius: 7 * area, scale: area, mode: 'straight' });
          }
        }
        return true;
      }
      case 'lance': {
        const t = this.w.nearest(p.x, p.y, 520, 1)[0];
        if (!t) return false;
        const a0 = Math.atan2(t.y - p.y, t.x - p.x);
        for (let i = 0; i < n; i++) {
          const a = a0 + (i - (n - 1) / 2) * 0.22;
          this.w.fire({ ...base, texture: TEX.lance, angle: a, radius: 10 * area, scale: area, mode: 'straight' });
        }
        return true;
      }
      case 'boomerang': {
        const t = this.w.nearest(p.x, p.y, 400, 1)[0];
        const a0 = t ? Math.atan2(t.y - p.y, t.x - p.x) : p.facing;
        for (let i = 0; i < n; i++) {
          const a = a0 + (i * Math.PI * 2) / n;
          this.w.fire({ ...base, texture: TEX.boomerang, angle: a, radius: 15 * area, scale: area, mode: 'boomerang', spin: 14, maxDist: 230 * area });
        }
        return true;
      }
      case 'homing': {
        const targets = this.w.nearest(p.x, p.y, 520, n);
        if (!targets.length) return false;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
          this.w.fire({ ...base, texture: TEX.homing, angle: a, radius: 7 * area, scale: area, mode: 'homing', target: targets[i % targets.length] });
        }
        return true;
      }
      case 'chain': {
        const starts = this.w.nearest(p.x, p.y, 380, n);
        if (!starts.length) return false;
        sfx('zap');
        for (const start of starts) {
          const hit = new Set<number>();
          const pts = [{ x: p.x, y: p.y }];
          let cur = start;
          for (let j = 0; j <= st.pierce && cur; j++) {
            hit.add(cur.id);
            pts.push({ x: cur.x, y: cur.y });
            const cx = cur.x;
            const cy = cur.y;
            this.w.damage(cur, st.damage, d.dmgType, d.id);
            const next = this.w
              .inRadius(cx, cy, 170 * area)
              .filter((e) => e.alive && !hit.has(e.id))
              .sort((a, b) => (a.x - cx) ** 2 + (a.y - cy) ** 2 - ((b.x - cx) ** 2 + (b.y - cy) ** 2))[0];
            cur = next;
          }
          this.w.fx.bolt(pts, d.color);
        }
        return true;
      }
      case 'nova': {
        const r = 150 * area;
        const pulse = () => {
          sfx('nova');
          this.w.fx.ring(p.x, p.y, r, d.color, 0.35, p);
          for (const e of this.w.inRadius(p.x, p.y, r)) this.w.damage(e, st.damage, d.dmgType, d.id, 120, p.x, p.y);
        };
        pulse();
        if (s.evolved && d.evoFlags?.doublePulse) this.w.delay(0.35, pulse);
        return true;
      }
      case 'smite': {
        const targets = this.w.randomVisible(n);
        if (!targets.length) return false;
        const r = 55 * area;
        for (const t of targets) {
          const x = t.x;
          const y = t.y;
          this.w.fx.beam(x, y, d.color);
          this.w.delay(0.12, () => {
            this.w.fx.glow(x, y, r, d.color);
            this.w.fx.burst(x, y, d.color, 8);
            for (const e of this.w.inRadius(x, y, r)) this.w.damage(e, st.damage, d.dmgType, d.id, 60, x, y);
          });
        }
        sfx('zap');
        return true;
      }
      default:
        return false;
    }
  }

  /** หัวกะโหลกหมุนรอบตัว — โดนศัตรูตัวเดิมซ้ำได้ทุก cooldown วินาที */
  private updateOrbit(s: OwnedSkill, st: SkillStats): void {
    const { player: p, run, now } = this.w;
    const area = st.area * run.stats.area;
    const n = this.count(s, st);
    const R = 72 * area;
    const hitR = 10 * area;
    while (this.orbs.length < n) {
      this.orbs.push(this.scene.add.image(0, 0, 'pr_skull').setDepth(DEPTH.projectile));
    }
    for (let i = 0; i < this.orbs.length; i++) {
      const o = this.orbs[i];
      if (i >= n) {
        o.setVisible(false);
        continue;
      }
      const a = now * st.speed + (i * Math.PI * 2) / n;
      const x = p.x + Math.cos(a) * R;
      const y = p.y + Math.sin(a) * R;
      o.setPosition(x, y).setScale(area).setRotation(a).setTint(s.def.color).setVisible(true);
      for (const e of this.w.inRadius(x, y, hitR)) {
        const next = e.hitCd.get(s.def.id) ?? 0;
        if (now < next) continue;
        e.hitCd.set(s.def.id, now + st.cooldown);
        this.w.damage(e, st.damage, s.def.dmgType, s.def.id, 90, p.x, p.y);
      }
    }
  }

  /** ไอพิษรอบตัว — ทำดาเมจทุก cooldown วินาที (ร่างปลุกพลังทำให้ช้า) */
  private updateAura(s: OwnedSkill, st: SkillStats, dt: number): void {
    const { player: p, run, now } = this.w;
    const R = 75 * st.area * run.stats.area;
    const pulse = 1 + Math.sin(now * 4) * 0.04;
    this.auraImg
      .setPosition(p.x, p.y)
      .setScale(((R * 2.4) / 64) * pulse)
      .setTint(s.def.color)
      .setAlpha(0.28)
      .setVisible(true);
    this.auraTick -= dt;
    if (this.auraTick > 0) return;
    this.auraTick = st.cooldown * run.stats.cooldown;
    const slow = s.evolved ? (s.def.evoFlags?.slow ?? 0) : 0;
    for (const e of this.w.inRadius(p.x, p.y, R)) {
      this.w.damage(e, st.damage, s.def.dmgType, s.def.id);
      if (slow > 0 && e.alive) {
        e.slow = slow;
        e.slowT = 0.6;
      }
    }
  }
}
