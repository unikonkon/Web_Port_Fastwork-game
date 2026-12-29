import Phaser from 'phaser';
import { DEPTH } from '../config';
import { iconKey } from '../core/icons';
import { sfx } from '../core/sfx';
import { ELEMENT_IDS, ELEMENTS } from '../data/elements';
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

/** skillId ของกองไฟจากกิ่ง "แผ่นดินไหม้" (GameScene ให้เป็นธาตุไฟ) */
export const SCORCH = 'scorch';
/** เหรียญส่งวิญญาณ: ดาเมจ +1% ต่อเหรียญที่ถือ TOLL_PER เหรียญ สูงสุด TOLL_CAP — และโอกาสดรอปเหรียญเมื่อกำจัด (ร่างปกติ / ปลุกพลัง) */
export const TOLL_PER = 8;
export const TOLL_CAP = 0.6;
export const TOLL_DROP = [0.03, 0.06] as const;
/** ลูกเต๋ากระดูก: ตัวคูณดาเมจของแต้ม 1–6 */
export const dieMul = (face: number): number => 0.5 + 0.25 * face;

/**
 * ทำงานสกิลทุกตัวของผู้เล่นตาม behaviour ใน data/skills.ts
 * - สกิลต่อเนื่อง (orbit, aura, trail, minion, familiar) อัปเดตทุกเฟรม
 * - ที่เหลือยิง/วางตามคูลดาวน์
 * กิ่งกลายพันธุ์: ค่าตัวเลขรวมอยู่ใน s.st แล้ว ที่นี่ดูเฉพาะ flag ที่เปลี่ยนรูปแบบการยิง
 * (flag ที่มีผลตอนโดน เช่น คริ ระเบิด ทำให้ช้า อยู่ใน GameScene.damage)
 */
export class SkillSystem {
  private readonly orbs: Phaser.GameObjects.Image[] = [];
  private readonly auraImg: Phaser.GameObjects.Image;
  private auraTick = 0;
  private trailX = 0;
  private trailY = 0;
  private trailOn = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly w: World,
  ) {
    this.auraImg = scene.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.aura).setVisible(false);
  }

  update(dt: number): void {
    const { run, summons } = this.w;
    let hasOrbit = false;
    let hasAura = false;
    let hasTrail = false;
    let minion: OwnedSkill | null = null;
    let familiar: OwnedSkill | null = null;
    for (const s of run.skills) {
      const st = s.st;
      switch (s.def.behaviour) {
        case 'orbit':
          hasOrbit = true;
          this.updateOrbit(s, st);
          continue;
        case 'aura':
          hasAura = true;
          this.updateAura(s, st, dt);
          continue;
        case 'trail':
          hasTrail = true;
          this.updateTrail(s, st);
          continue;
        case 'minion':
          minion = s;
          continue;
        case 'familiar':
          familiar = s;
          continue;
      }
      s.timer -= dt;
      if (s.timer > 0) continue;
      const fired = this.fire(s, st);
      s.timer = fired ? st.cooldown * run.stats.cooldown : 0.25; // ไม่มีเป้า → ลองใหม่เร็ว ๆ
      // กิ่ง "ยิงซ้ำ": ทำอีกชุดหลัง 0.2 วิ ด้วยดาเมจที่ลดลง
      const volley = s.flags.volley;
      if (fired && volley) {
        this.w.delay(0.2, () => {
          if (run.skills.includes(s)) this.fire(s, { ...s.st, damage: s.st.damage * volley });
        });
      }
    }
    if (!hasOrbit) for (const o of this.orbs) o.setVisible(false);
    if (!hasAura) this.auraImg.setVisible(false);
    if (!hasTrail) this.trailOn = false;
    summons.syncMinions(minion, minion ? run.countOf(minion) : 0);
    summons.syncFamiliars(familiar, familiar ? run.countOf(familiar) : 0, dt);
  }

  private fire(s: OwnedSkill, st: SkillStats): boolean {
    const w = this.w;
    const { player: p, run } = w;
    const area = st.area * run.stats.area;
    const n = run.countOf(s);
    const d = s.def;
    const f = s.flags;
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
      bounces: f.ricochet ?? 0,
    };

    switch (d.behaviour) {
      case 'bolt': {
        const targets = w.targets(460, n);
        // เล็งเอง: ยิงไปทางเมาส์ แม้ไม่มีศัตรูในระยะ (หลุมศพและถังก็ยิงได้)
        if (!targets.length && !w.aiming) return false;
        for (let i = 0; i < n; i++) {
          const t = targets[i % targets.length];
          const spread = i >= targets.length ? (i - targets.length + 1) * 0.18 : 0;
          const a = w.aiming ? p.aim + (i - (n - 1) / 2) * 0.12 : Math.atan2(t.y - p.y, t.x - p.x) + spread;
          w.fire({ ...base, texture: TEX.bolt, angle: a, radius: 7 * area, scale: area, mode: 'straight' });
        }
        return true;
      }
      case 'fan': {
        if (f.ring) {
          // กิ่ง "พายุมีด": ขว้างรอบตัวทุกทิศ จำนวนเป็น 2 เท่า (แทนการยิงหน้า/หลัง)
          const total = n * 2;
          for (let i = 0; i < total; i++) {
            w.fire({ ...base, texture: TEX.fan, angle: p.aim + (i * Math.PI * 2) / total, radius: 7 * area, scale: area, mode: 'straight' });
          }
          return true;
        }
        const dirs = s.evolved && d.evoFlags?.backFan ? [p.aim, p.aim + Math.PI] : [p.aim];
        const step = f.wide ? 0.22 : 0.16;
        for (const dir of dirs) {
          for (let i = 0; i < n; i++) {
            const a = dir + (i - (n - 1) / 2) * step;
            w.fire({ ...base, texture: TEX.fan, angle: a, radius: 7 * area, scale: area, mode: 'straight' });
          }
        }
        return true;
      }
      case 'lance': {
        const t = w.targets(520, 1)[0];
        if (!t && !w.aiming) return false;
        const a0 = w.aiming ? p.aim : Math.atan2(t.y - p.y, t.x - p.x);
        for (let i = 0; i < n; i++) {
          const a = a0 + (i - (n - 1) / 2) * 0.22;
          w.fire({ ...base, texture: TEX.lance, angle: a, radius: 10 * area, scale: area, mode: 'straight' });
        }
        return true;
      }
      case 'boomerang': {
        const t = w.targets(400, 1)[0];
        const a0 = t && !w.aiming ? Math.atan2(t.y - p.y, t.x - p.x) : p.aim;
        for (let i = 0; i < n; i++) {
          const a = a0 + (i * Math.PI * 2) / n;
          w.fire({
            ...base, texture: TEX.boomerang, angle: a, radius: 15 * area, scale: area, mode: 'boomerang', spin: 14, maxDist: 230 * area,
            life: st.duration + (f.linger ?? 0), linger: f.linger ?? 0,
          });
        }
        return true;
      }
      case 'homing': {
        const targets = w.targets(520, n);
        if (!targets.length) return false;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
          w.fire({ ...base, texture: TEX.homing, angle: a, radius: 7 * area, scale: area, mode: 'homing', target: targets[i % targets.length] });
        }
        return true;
      }
      case 'chain': {
        const starts = w.targets(380, n);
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
            w.damage(cur, st.damage * (1 + (f.ramp ?? 0) * j), d.dmgType, d.id);
            const next = w
              .inRadius(cx, cy, 170 * area)
              .filter((e) => e.alive && !hit.has(e.id) && e.def.kind !== 'prop')
              .sort((a, b) => (a.x - cx) ** 2 + (a.y - cy) ** 2 - ((b.x - cx) ** 2 + (b.y - cy) ** 2))[0];
            cur = next;
          }
          w.fx.bolt(pts, d.color);
        }
        return true;
      }
      case 'nova': {
        const r = 150 * area;
        const pulse = (mul: number) => {
          sfx('nova');
          w.fx.ring(p.x, p.y, r, d.color, 0.35, p);
          for (const e of w.inRadius(p.x, p.y, r)) w.damage(e, st.damage * mul, d.dmgType, d.id, 120, p.x, p.y);
        };
        pulse(1);
        if (s.evolved && d.evoFlags?.doublePulse) w.delay(0.35, () => pulse(1));
        if (f.echo) w.delay(0.7, () => pulse(0.5));
        return true;
      }
      case 'smite': {
        const targets = w.aiming ? w.targets(640, n) : f.seekStrong ? w.strongestVisible(n) : w.randomVisible(n);
        if (!targets.length) return false;
        const r = 55 * area;
        for (let i = 0; i < n; i++) {
          const t = targets[i % targets.length];
          // เป้าไม่พอ (ล่าตัวใหญ่ใส่บอสตัวเดียว): ลูกที่เหลือผ่าซ้ำจุดเดิมช้ากว่าเล็กน้อย
          const late = Math.floor(i / targets.length) * 0.18;
          w.delay(late, () => {
            const x = t.alive ? t.x : p.x;
            const y = t.alive ? t.y : p.y;
            if (!t.alive && late > 0) return;
            w.fx.beam(x, y, d.color);
            w.delay(0.12, () => {
              w.fx.glow(x, y, r, d.color);
              w.fx.burst(x, y, d.color, 8);
              for (const e of w.inRadius(x, y, r)) w.damage(e, st.damage, d.dmgType, d.id, 60, x, y);
              if (f.scorch) {
                w.summons.patch({ x, y, r: r * 0.85, life: 2.5, damage: st.damage * 0.18, dtype: 'magic', skillId: SCORCH, color: 0xff8a3c, every: 0.5 });
              }
            });
          });
        }
        sfx('zap');
        return true;
      }
      case 'totem': {
        const r = 95 * area;
        for (let i = 0; i < n; i++) {
          const a = p.aim + (i * Math.PI * 2) / n;
          const off = i === 0 ? 0 : 84;
          w.summons.totem({
            x: p.x + Math.cos(a) * off, y: p.y + Math.sin(a) * off, r, life: st.duration,
            damage: st.damage * (1 + run.fx.minionDmg), dtype: d.dmgType, skillId: d.id, color: d.color,
            pull: !!f.pull, overload: f.overload ?? 0,
          });
        }
        sfx('block');
        return true;
      }
      case 'sweep': {
        const r = 100 * area;
        const spin = s.evolved && !!d.evoFlags?.doublePulse;
        const cut = (dir: number, span: number) => {
          w.fx.slash(p.x, p.y, r, dir, span, d.color);
          const half = span / 2;
          for (const e of w.inRadius(p.x, p.y, r)) {
            const dx = e.x - p.x;
            const dy = e.y - p.y;
            // ตัวที่ชิดมากนับว่าโดนเสมอ (กันมุมอับตอนโดนล้อม)
            if (dx * dx + dy * dy > 26 * 26 && Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - dir)) > half) continue;
            w.damage(e, st.damage, d.dmgType, d.id, 150, p.x, p.y);
          }
        };
        const swing = () => {
          sfx('dash');
          if (spin) cut(p.aim, Math.PI * 2);
          else {
            cut(p.aim, 2.3);
            if (f.back) cut(p.aim + Math.PI, 2.3);
          }
          if (f.wave) {
            for (const dir of spin || f.back ? [p.aim, p.aim + Math.PI] : [p.aim]) {
              w.fire({
                texture: TEX.boomerang, x: p.x, y: p.y, angle: dir, speed: 520, life: 0.55, damage: st.damage * 0.6, dtype: d.dmgType, pierce: 999,
                radius: 18 * area, scale: area, color: d.color, skillId: d.id, mode: 'straight', spin: 18, child: true,
              });
            }
          }
        };
        swing();
        if (spin) w.delay(0.3, swing);
        return true;
      }
      case 'mine': {
        const r = 80 * area;
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2;
          const dist = 46 + Math.random() * 70;
          w.summons.mine({
            x: p.x + Math.cos(a) * dist, y: p.y + Math.sin(a) * dist, r, life: st.duration, damage: st.damage, dtype: d.dmgType, skillId: d.id, color: d.color,
            cloud: f.cloud ?? 0, chain: !!f.chainMine,
          });
        }
        return true;
      }
      case 'vortex': {
        const r = 110 * area;
        const cands = w.targets(420, 8);
        if (!cands.length) return false;
        // ลอยตรงจุดที่ศัตรูหนาแน่นที่สุด ใบถัดไปเลือกจุดที่ไม่ทับใบก่อน
        const scored = cands.map((e) => ({ x: e.x, y: e.y, n: w.inRadius(e.x, e.y, r).length })).sort((a, b) => b.n - a.n);
        // เล็งเองหรือล็อกเป้าอยู่: ใบแรกลงที่เป้านั้น
        const spots: { x: number; y: number }[] = w.aiming || cands[0] === w.marked ? [{ x: cands[0].x, y: cands[0].y }] : [];
        for (const c of scored) {
          if (spots.length >= n) break;
          if (spots.every((q) => (q.x - c.x) ** 2 + (q.y - c.y) ** 2 > (r * 0.9) ** 2)) spots.push(c);
        }
        for (let i = spots.length; i < n; i++) {
          const a = Math.random() * Math.PI * 2;
          spots.push({ x: spots[0].x + Math.cos(a) * r * 1.1, y: spots[0].y + Math.sin(a) * r * 1.1 });
        }
        for (const q of spots) {
          w.summons.bell({
            x: q.x, y: q.y, r, life: st.duration, damage: st.damage, dtype: d.dmgType, skillId: d.id, color: d.color,
            toll: f.toll ?? 1, grip: !!f.grip, stun: s.evolved,
          });
        }
        sfx('block');
        return true;
      }
      case 'echo': {
        if (!w.nearest(p.x, p.y, 420, 1).length) return false;
        // ทิ้งทีละร่างห่างกัน 0.22 วิ — ถ้ากำลังเดิน เงาจะเรียงตามทางที่เดิน
        for (let i = 0; i < n; i++) {
          w.delay(i * 0.22, () => {
            if (run.skills.includes(s)) w.summons.shadeFor(s, p.x, p.y);
          });
        }
        return true;
      }
      case 'toss': {
        const targets = w.targets(440, n);
        if (!targets.length && !w.aiming) return false;
        const bonus = 1 + Math.min(TOLL_CAP + (f.hoard ?? 0), run.coins / TOLL_PER / 100);
        for (let i = 0; i < n; i++) {
          const t = targets[i % targets.length];
          const spread = i >= targets.length ? (i - targets.length + 1) * 0.2 : 0;
          w.fire({
            ...base, texture: 'coin', angle: w.aiming ? p.aim + (i - (n - 1) / 2) * 0.14 : Math.atan2(t.y - p.y, t.x - p.x) + spread, radius: 7 * area, scale: 1.2 * area, mode: 'straight', spin: 16,
            pierce: 0, bounces: st.pierce + (f.ricochet ?? 0), damage: st.damage * bonus,
          });
        }
        return true;
      }
      case 'dice': {
        const targets = w.targets(420, n);
        if (!targets.length) return false;
        const r = 70 * area;
        for (let i = 0; i < n; i++) {
          const t = targets[i % targets.length];
          const jit = i >= targets.length ? 80 : 0;
          const x = t.x + (Math.random() - 0.5) * jit;
          const y = t.y + (Math.random() - 0.5) * jit;
          w.summons.lob({ x0: p.x, y0: p.y, x, y, time: 0.42, texture: iconKey('bone_dice'), scale: 1.4, land: () => this.rollDie(s, st.damage, x, y, r) });
        }
        return true;
      }
      default:
        return false;
    }
  }

  /** ลูกเต๋ากระดูกตกถึงพื้น: ทอยแต้ม (ร่างปลุกพลังทอยสองครั้งใช้แต้มสูง) แล้วระเบิด */
  private rollDie(s: OwnedSkill, damage: number, x: number, y: number, r: number): void {
    const f = s.flags;
    const roll = () => 1 + Math.floor(Math.random() * 6);
    let face = roll();
    if (s.evolved) face = Math.max(face, roll());
    if (f.minFace) face = Math.max(face, f.minFace);
    const el = ELEMENT_IDS[Math.floor(Math.random() * ELEMENT_IDS.length)];
    const blast = () => {
      let mul = dieMul(face);
      if (f.highRoll) mul = face >= 5 ? mul * 2 : face <= 2 ? 0 : mul;
      const w = this.w;
      const color = ELEMENTS[el].color;
      s.el = el; // ธาตุของการทอยครั้งนี้ (GameScene.damage อ่านจากตรงนี้)
      sfx('nova');
      w.fx.ring(x, y, r, color, 0.3);
      w.fx.burst(x, y, color, 4 + face * 2);
      w.popText(x, y - 14, String(face), face === 6 ? 0xfee761 : face === 1 ? 0xc0cbdc : 0xffffff);
      if (mul <= 0) return;
      for (const e of w.inRadius(x, y, r)) {
        w.damage(e, damage * mul, s.def.dmgType, s.def.id, 70, x, y);
        if (face === 6 && e.alive && e.def.kind !== 'prop') e.stunT = Math.max(e.stunT, e.def.kind === 'normal' ? 1 : 0.25);
      }
    };
    blast();
    if (face === 1 && f.pity) this.w.dropCoins(x, y, f.pity);
    if (face === 6 && f.jackpot) this.w.delay(0.3, blast);
  }

  /** หัวกะโหลกหมุนรอบตัว — โดนศัตรูตัวเดิมซ้ำได้ทุก cooldown วินาที */
  private updateOrbit(s: OwnedSkill, st: SkillStats): void {
    const { player: p, run, now } = this.w;
    const area = st.area * run.stats.area;
    const n = run.countOf(s);
    const R = 72 * area;
    const hitR = 10 * area;
    const color = s.flags.element ? ELEMENTS[s.flags.element].color : s.def.color;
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
      o.setPosition(x, y).setScale(Math.min(area, 1.6)).setRotation(a).setTint(color).setVisible(true);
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
    let hits = 0;
    for (const e of this.w.inRadius(p.x, p.y, R)) {
      this.w.damage(e, st.damage, s.def.dmgType, s.def.id);
      if (e.def.kind !== 'prop') hits++;
      if (slow > e.slow && e.alive) {
        e.slow = slow;
        e.slowT = 0.6;
      }
    }
    if (s.flags.leech && hits) run.heal(Math.min(hits, 12) * s.flags.leech);
  }

  /** ทางเพลิง — ทิ้งกองไฟทุกระยะที่เดิน (ยืนนิ่งไม่เกิดไฟ) */
  private updateTrail(s: OwnedSkill, st: SkillStats): void {
    const { player: p, run, summons } = this.w;
    if (!this.trailOn) {
      this.trailOn = true;
      this.trailX = p.x;
      this.trailY = p.y;
      return;
    }
    const area = st.area * run.stats.area;
    const gap = 26 * area;
    const dx = p.x - this.trailX;
    const dy = p.y - this.trailY;
    const d2 = dx * dx + dy * dy;
    if (d2 < gap * gap) return;
    // วาร์ป/เปลี่ยนด่าน: ไม่ลากไฟข้ามระยะไกล
    if (d2 < 400 * 400) {
      summons.patch({
        x: this.trailX, y: this.trailY, r: 24 * area, life: st.duration, damage: st.damage, dtype: s.def.dmgType, skillId: s.def.id, color: s.def.color,
        every: st.cooldown, burst: s.evolved ? 2.5 : undefined,
      });
    }
    this.trailX = p.x;
    this.trailY = p.y;
  }
}
