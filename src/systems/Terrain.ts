import Phaser from 'phaser';
import { DEPTH, GAME_H, GAME_W } from '../config';
import { sfx } from '../core/sfx';
import type { Stats } from '../core/types';
import { ENEMIES } from '../data/enemies';
import type { ThemeDef, ZoneKind } from '../data/themes';
import type { Enemy } from '../entities/Enemy';
import { t } from '../i18n';
import type { World } from './World';

const CHUNK = 384;
/** โหลดสิ่งกีดขวางรอบผู้เล่นกี่ช่อง (ต้องคลุมวงที่ศัตรูเกิด) และของที่ทำลายได้กี่ช่อง */
const LOAD = 3;
const PROP_LOAD = 2;
const SAFE_R = 190;
const SOLID_R = 14;
const ZONE_R: Record<ZoneKind, number> = { pool: 74, spikes: 46, vent: 58 };
const ZONE_TINT: Record<ZoneKind, number> = { pool: 0x8be36b, spikes: 0xc0cbdc, vent: 0xff8a3c };
const ZONE_CYCLE: Record<ZoneKind, number> = { pool: 0.5, spikes: 4.2, vent: 5.4 };
const SHRINE_CHANCE = 0.06;
const SHRINE_R = 44;

export interface ShrineBuff {
  id: string;
  mods: Partial<Stats>;
}

/** พรจากศาลเจ้า (อยู่ 25 วิ) */
export const SHRINE_BUFFS: ShrineBuff[] = [
  { id: 'fury', mods: { physDmg: 0.3, magicDmg: 0.3 } },
  { id: 'haste', mods: { speed: 0.25, cooldown: -0.15 } },
  { id: 'guard', mods: { armor: 6, regen: 2 } },
];
export const SHRINE_TIME = 25;

interface Solid {
  x: number;
  y: number;
  r: number;
  /** ของที่ทำลายได้: ผูกกับศัตรูชนิด prop */
  prop?: Enemy;
  propId?: number;
}

interface Zone {
  kind: ZoneKind;
  x: number;
  y: number;
  r: number;
  t: number;
  img: Phaser.GameObjects.Image;
}

interface Chunk {
  cx: number;
  cy: number;
  solids: Solid[];
  zones: Zone[];
  imgs: Phaser.GameObjects.Image[];
  shrine?: { x: number; y: number; img: Phaser.GameObjects.Image; key: number };
  /** วางของที่ทำลายได้แล้วหรือยัง (วางเมื่อเข้าใกล้ เก็บเมื่อออกห่าง) */
  props: boolean;
}

/** มุมมองอ่านอย่างเดียวของช่อง (solids ที่มี prop = ของที่ทำลายได้) */
export interface ChunkView {
  readonly cx: number;
  readonly cy: number;
  readonly solids: readonly { x: number; y: number; prop?: unknown }[];
  readonly zones: readonly { kind: ZoneKind; x: number; y: number; r: number }[];
  readonly shrine?: { x: number; y: number };
}

/** กุญแจของช่อง (cx, cy) */
export const keyOf = (cx: number, cy: number): number => (cx + 32768) * 65536 + (cy + 32768);

/**
 * ภูมิประเทศของสนาม: สิ่งกีดขวาง ของที่ทำลายได้ พื้นที่อันตรายประจำฉาก และศาลเจ้า
 *
 * สนามไม่มีขอบ — สร้างทีละช่อง (384×384) จากพิกัด + seed ของด่าน เดินกลับมาที่เดิมจึงเห็นของเดิม
 * - สิ่งกีดขวางเป็นวงกลมทั้งหมด: กันการเดินของผู้เล่นและศัตรู และกันกระสุนศัตรู (สกิลของผู้เล่นยิงทะลุ)
 * - ของที่ทำลายได้เป็น "ศัตรู" ชนิด prop: ทุกสกิลตีโดนโดยไม่ต้องเขียนการชนเพิ่ม แต่สกิลเล็งอัตโนมัติไม่เล็งมัน
 */
export class Terrain {
  /** ผู้เล่นยืนในบ่อพิษ: เดินช้าลงเท่านี้ (0..1) */
  playerSlow = 0;
  private theme!: ThemeDef;
  private seed = 1;
  private safeX = 0;
  private safeY = 0;
  private readonly chunks = new Map<number, Chunk>();
  private readonly pool: Phaser.GameObjects.Image[] = [];
  /** ของที่ถูกทำลายไปแล้ว / ศาลที่ใช้แล้ว (ไม่เกิดซ้ำเมื่อเดินกลับมา) */
  private readonly broken = new Set<string>();
  private readonly usedShrines = new Set<number>();
  private frame = 0;
  private poolTick = 0;
  private readonly probe = { x: 0, y: 0 };

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly w: World,
  ) {}

  /** เปลี่ยนฉาก (เริ่มรอบ / เข้าด่านใหม่): ล้างของเดิมแล้วสร้างใหม่รอบจุดที่ผู้เล่นยืน */
  setTheme(theme: ThemeDef, seed: number, x: number, y: number): void {
    this.clear();
    this.theme = theme;
    this.seed = seed | 0;
    this.safeX = x;
    this.safeY = y;
    this.broken.clear();
    this.usedShrines.clear();
    this.frame = 0;
  }

  /** จุดเริ่มของด่านนี้ */
  get start(): { x: number; y: number } {
    return { x: this.safeX, y: this.safeY };
  }

  /** ช่องที่โหลดอยู่รอบผู้เล่น (เรดาร์/แผนที่อ่านอย่างเดียว) */
  get loaded(): Iterable<ChunkView> {
    return this.chunks.values();
  }

  /** กรอบของช่อง: [ซ้าย, ขวา, บน, ล่าง] */
  bounds(c: { cx: number; cy: number }): [number, number, number, number] {
    return [c.cx * CHUNK, (c.cx + 1) * CHUNK, c.cy * CHUNK, (c.cy + 1) * CHUNK];
  }

  /** ศาลของช่องนี้ถูกใช้ไปแล้ว */
  shrineUsed(key: number): boolean {
    return this.usedShrines.has(key);
  }

  clear(): void {
    for (const c of this.chunks.values()) this.unload(c);
    this.chunks.clear();
    this.playerSlow = 0;
  }

  private hash(cx: number, cy: number, i: number): number {
    let h = (cx * 374761393 + cy * 668265263 + i * 2147483647 + this.seed * 362437) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  private image(tex: string, x: number, y: number, depth: number): Phaser.GameObjects.Image {
    const img = this.pool.pop() ?? this.scene.add.image(0, 0, tex);
    return img.setTexture(tex).setPosition(x, y).setDepth(depth).setScale(1).setAlpha(1).setTint(0xffffff).setFlipX(false).setVisible(true);
  }

  private safe(x: number, y: number): boolean {
    return (x - this.safeX) ** 2 + (y - this.safeY) ** 2 < SAFE_R * SAFE_R;
  }

  /** จำนวนของในช่อง: ส่วนเต็ม + โอกาสตามเศษ */
  private countFor(rate: number, h: number): number {
    return Math.floor(rate) + (h < rate - Math.floor(rate) ? 1 : 0);
  }

  private load(cx: number, cy: number): Chunk {
    const c: Chunk = { cx, cy, solids: [], zones: [], imgs: [], props: false };
    const td = this.theme.terrain;
    const ox = cx * CHUNK;
    const oy = cy * CHUNK;
    const at = (i: number): [number, number] => [ox + 40 + this.hash(cx, cy, i) * (CHUNK - 80), oy + 40 + this.hash(cx, cy, i + 1) * (CHUNK - 80)];
    const solid = (tex: string, x: number, y: number) => {
      if (this.safe(x, y)) return;
      c.solids.push({ x, y, r: SOLID_R });
      c.imgs.push(this.image(tex, x, y - 4, DEPTH.solid));
    };

    // ── พื้นที่อันตรายประจำฉาก (วางก่อน สิ่งกีดขวางจะได้ไม่ทับ)
    if (td.zone && this.hash(cx, cy, 90) < td.zoneRate) {
      const [x, y] = at(91);
      if (!this.safe(x, y)) {
        const kind = td.zone;
        const r = ZONE_R[kind] * (kind === 'pool' ? 0.85 + this.hash(cx, cy, 93) * 0.4 : 1);
        const img = this.image(kind === 'pool' ? 'zn_pool' : kind === 'spikes' ? 'zn_spikes' : 'zn_vent', x, y, DEPTH.zone);
        img.setTint(ZONE_TINT[kind]).setAlpha(kind === 'pool' ? 0.6 : 0.55);
        img.setScale(kind === 'pool' ? r / 40 : kind === 'vent' ? r / 30 : 1);
        c.zones.push({ kind, x, y, r, t: this.hash(cx, cy, 94) * ZONE_CYCLE[kind], img });
      }
    }

    // ── สิ่งกีดขวางถาวร: เดี่ยว / คู่ / แนวรั้ว
    const groups = this.countFor(td.solidRate, this.hash(cx, cy, 10));
    for (let g = 0; g < groups; g++) {
      const [x, y] = at(20 + g * 9);
      if (c.zones.some((z) => (z.x - x) ** 2 + (z.y - y) ** 2 < (z.r + 60) ** 2)) continue;
      const h = this.hash(cx, cy, 22 + g * 9);
      if (h < td.fence) {
        const n = 3 + Math.floor(this.hash(cx, cy, 23 + g * 9) * 3);
        const x0 = Math.min(x, ox + CHUNK - 40 - (n - 1) * 30);
        for (let i = 0; i < n; i++) solid(i === 0 ? 'sd_fence_l' : i === n - 1 ? 'sd_fence_r' : 'sd_fence_m', x0 + i * 30, y);
      } else {
        const tex = td.solids[Math.floor(this.hash(cx, cy, 24 + g * 9) * td.solids.length)];
        solid(tex, x, y);
        if (this.hash(cx, cy, 25 + g * 9) < 0.35) solid(tex, x + 28, y + (this.hash(cx, cy, 26 + g * 9) - 0.5) * 24);
      }
    }

    // ── ศาลเจ้า (หายาก ใช้ได้ครั้งเดียว)
    const key = keyOf(cx, cy);
    if (this.hash(cx, cy, 70) < SHRINE_CHANCE && !this.usedShrines.has(key)) {
      const [x, y] = at(71);
      if (!this.safe(x, y) && !this.hits(c, x, y, 40)) {
        const img = this.image('shrine', x, y, DEPTH.pickup);
        c.shrine = { x, y, img, key };
      }
    }
    this.chunks.set(key, c);
    return c;
  }

  private hits(c: Chunk, x: number, y: number, r: number): boolean {
    return c.solids.some((s) => (s.x - x) ** 2 + (s.y - y) ** 2 < (s.r + r) ** 2);
  }

  /** วางของที่ทำลายได้ของช่องนี้ (เป็นศัตรูชนิด prop) */
  private placeProps(c: Chunk): void {
    c.props = true;
    const td = this.theme.terrain;
    const n = this.countFor(td.propRate, this.hash(c.cx, c.cy, 40));
    const total = td.props.reduce((a, p) => a + p[1], 0);
    for (let i = 0; i < n; i++) {
      const pk = `${c.cx},${c.cy},${i}`;
      if (this.broken.has(pk)) continue;
      const x = c.cx * CHUNK + 36 + this.hash(c.cx, c.cy, 41 + i * 5) * (CHUNK - 72);
      const y = c.cy * CHUNK + 36 + this.hash(c.cx, c.cy, 42 + i * 5) * (CHUNK - 72);
      if (this.safe(x, y) || this.hits(c, x, y, 20) || c.zones.some((z) => (z.x - x) ** 2 + (z.y - y) ** 2 < (z.r + 20) ** 2)) continue;
      let roll = this.hash(c.cx, c.cy, 43 + i * 5) * total;
      let id = td.props[0][0];
      for (const [pid, wgt] of td.props) {
        roll -= wgt;
        if (roll <= 0) {
          id = pid;
          break;
        }
      }
      const e = this.w.spawnAt(ENEMIES[id], x, y, { quiet: true });
      if (!e) continue;
      e.propKey = pk;
      c.solids.push({ x, y, r: e.radius, prop: e, propId: e.id });
    }
  }

  private removeProps(c: Chunk): void {
    c.props = false;
    for (let i = c.solids.length - 1; i >= 0; i--) {
      const s = c.solids[i];
      if (!s.prop) continue;
      if (s.prop.alive && s.prop.id === s.propId) this.w.despawn(s.prop);
      c.solids.splice(i, 1);
    }
  }

  private unload(c: Chunk): void {
    this.removeProps(c);
    for (const img of c.imgs) {
      img.setVisible(false);
      this.pool.push(img);
    }
    for (const z of c.zones) {
      z.img.setVisible(false);
      this.pool.push(z.img);
    }
    if (c.shrine) {
      c.shrine.img.setVisible(false);
      this.pool.push(c.shrine.img);
    }
  }

  /** ของในฉากถูกทำลาย: จำไว้ไม่ให้เกิดซ้ำ และเลิกกันทาง */
  onPropKilled(e: Enemy): void {
    if (!e.propKey) return;
    this.broken.add(e.propKey);
    const [cx, cy] = e.propKey.split(',').map(Number);
    const c = this.chunks.get(keyOf(cx, cy));
    if (!c) return;
    const i = c.solids.findIndex((s) => s.prop === e);
    if (i >= 0) c.solids.splice(i, 1);
  }

  // ═══════════════════════════ การชน ═══════════════════════════
  /**
   * ดันวงกลม (o, r) ออกจากสิ่งกีดขวาง — คืน true ถ้าชน
   * slide ≠ 0: ไถลไปตามผิวสิ่งกีดขวาง (ศัตรูใช้เพื่อเดินอ้อม ไม่ติดอยู่หลังเสา)
   */
  resolve(o: { x: number; y: number }, r: number, slide = 0): boolean {
    const cx = Math.floor(o.x / CHUNK);
    const cy = Math.floor(o.y / CHUNK);
    const lx = o.x - cx * CHUNK;
    const ly = o.y - cy * CHUNK;
    const m = r + SOLID_R + 4;
    const x0 = lx < m ? -1 : 0;
    const x1 = lx > CHUNK - m ? 1 : 0;
    const y0 = ly < m ? -1 : 0;
    const y1 = ly > CHUNK - m ? 1 : 0;
    let hit = false;
    for (let ix = x0; ix <= x1; ix++) {
      for (let iy = y0; iy <= y1; iy++) {
        const c = this.chunks.get(keyOf(cx + ix, cy + iy));
        if (!c) continue;
        const list = c.solids;
        for (let i = 0; i < list.length; i++) {
          const s = list[i];
          const dx = o.x - s.x;
          const dy = o.y - s.y;
          const min = r + s.r;
          const d2 = dx * dx + dy * dy;
          if (d2 >= min * min) continue;
          const d = Math.sqrt(d2) || 0.01;
          const nx = dx / d;
          const ny = dy / d;
          o.x = s.x + nx * min - ny * slide;
          o.y = s.y + ny * min + nx * slide;
          hit = true;
        }
      }
    }
    return hit;
  }

  /** จุดนี้อยู่ในสิ่งกีดขวางหรือไม่ (กระสุนศัตรู) */
  blocked(x: number, y: number, r = 3): boolean {
    const cx = Math.floor(x / CHUNK);
    const cy = Math.floor(y / CHUNK);
    for (let ix = -1; ix <= 1; ix++) {
      for (let iy = -1; iy <= 1; iy++) {
        // ช่องข้างเคียงสำคัญเฉพาะเมื่ออยู่ใกล้ขอบ — กระสุนมีไม่มาก จึงตรวจครบ 9 ช่องได้
        const c = this.chunks.get(keyOf(cx + ix, cy + iy));
        if (!c) continue;
        for (const s of c.solids) {
          const min = s.r + r;
          if ((x - s.x) ** 2 + (y - s.y) ** 2 < min * min) return true;
        }
      }
    }
    return false;
  }

  /** หาจุดว่างใกล้ (x, y) สำหรับวางของ (แท่นบูชา พ่อค้า ฯลฯ) */
  free(x: number, y: number, r: number): { x: number; y: number } {
    const p = this.probe;
    p.x = x;
    p.y = y;
    for (let i = 0; i < 4 && this.resolve(p, r); i++);
    return { x: p.x, y: p.y };
  }

  /** ของที่ทำลายได้รอบ (x, y) ที่ id ขึ้นต้นด้วย prefix */
  props(x: number, y: number, r: number, prefix: string): Enemy[] {
    const out: Enemy[] = [];
    this.near(x, y, r, (c) => {
      for (const s of c.solids) {
        const e = s.prop;
        if (e?.alive && e.id === s.propId && e.def.id.startsWith(prefix) && (e.x - x) ** 2 + (e.y - y) ** 2 <= r * r) out.push(e);
      }
    });
    return out;
  }

  /** บ่อพิษที่ใกล้ที่สุดในรัศมี r (น้ำท่วมอยู่ = ไม่มี) */
  nearestPool(x: number, y: number, r: number): { x: number; y: number; r: number } | null {
    if (this.theme.terrain.zone !== 'pool' || this.w.rules.flooded) return null;
    let best: Zone | null = null;
    let bd = r * r;
    this.near(x, y, r, (c) => {
      for (const z of c.zones) {
        const d = (z.x - x) ** 2 + (z.y - y) ** 2;
        if (d < bd) {
          bd = d;
          best = z;
        }
      }
    });
    return best;
  }

  private near(x: number, y: number, r: number, fn: (c: Chunk) => void): void {
    for (let cx = Math.floor((x - r) / CHUNK); cx <= Math.floor((x + r) / CHUNK); cx++) {
      for (let cy = Math.floor((y - r) / CHUNK); cy <= Math.floor((y + r) / CHUNK); cy++) {
        const c = this.chunks.get(keyOf(cx, cy));
        if (c) fn(c);
      }
    }
  }

  // ═══════════════════════════ อัปเดต ═══════════════════════════
  update(dt: number): void {
    const w = this.w;
    const p = w.player;
    const pcx = Math.floor(p.x / CHUNK);
    const pcy = Math.floor(p.y / CHUNK);

    if (this.frame++ % 12 === 0) {
      for (const [k, c] of this.chunks) {
        const far = Math.max(Math.abs(c.cx - pcx), Math.abs(c.cy - pcy));
        if (far > LOAD + 1) {
          this.unload(c);
          this.chunks.delete(k);
        } else if (c.props && far > PROP_LOAD + 1) this.removeProps(c);
      }
      for (let cx = pcx - LOAD; cx <= pcx + LOAD; cx++) {
        for (let cy = pcy - LOAD; cy <= pcy + LOAD; cy++) {
          const c = this.chunks.get(keyOf(cx, cy)) ?? this.load(cx, cy);
          if (!c.props && Math.max(Math.abs(cx - pcx), Math.abs(cy - pcy)) <= PROP_LOAD) this.placeProps(c);
        }
      }
    }

    this.playerSlow = 0;
    this.poolTick -= dt;
    const tick = this.poolTick <= 0;
    if (tick) this.poolTick = 0.5;
    const dmgMul = Math.sqrt(w.dmgScale); // พื้นสนามแรงขึ้นช้ากว่าศัตรู
    const view = Math.max(GAME_W, GAME_H) * 0.75;

    for (let cx = pcx - 2; cx <= pcx + 2; cx++) {
      for (let cy = pcy - 2; cy <= pcy + 2; cy++) {
        const c = this.chunks.get(keyOf(cx, cy));
        if (!c) continue;
        for (const z of c.zones) {
          const d2 = (p.x - z.x) ** 2 + (p.y - z.y) ** 2;
          if (d2 > view * view) continue;
          if (z.kind === 'pool' && w.rules.flooded) z.img.setAlpha(0); // น้ำท่วมกลืนบ่อไปแล้ว (StageRules คิดดาเมจเอง)
          else if (z.kind === 'pool') {
            if (d2 < z.r * z.r) {
              this.playerSlow = 0.3;
              if (tick) w.hurtPlayer(4 * dmgMul);
            }
            if (tick) {
              for (const e of w.inRadius(z.x, z.y, z.r - 8)) {
                if (!e.def.fly && !e.def.soak && e.def.kind !== 'prop') w.afflict(e, 'poison', Math.max(2, e.maxHp * 0.03));
              }
            }
            z.img.setAlpha(0.52 + Math.sin(w.now * 2 + z.x) * 0.08);
          } else {
            // หนามพื้น / ปล่องไฟ: ปะทุเป็นจังหวะ มีวงเตือนก่อนเสมอ
            z.t -= dt;
            if (z.t <= 0) {
              z.t = ZONE_CYCLE[z.kind];
              const vent = z.kind === 'vent';
              w.hazards.add({ x: z.x, y: z.y, r: z.r, delay: vent ? 1.1 : 0.9, dmg: (vent ? 16 : 12) * dmgMul, enemyPct: vent ? 0.5 : 0.35, color: ZONE_TINT[z.kind] });
            }
          }
        }
        const s = c.shrine;
        if (s) {
          s.img.setScale(1 + Math.sin(w.now * 3) * 0.04);
          w.hazards.aura(s.x, s.y, SHRINE_R, 0xfeae34, 0.6);
          if ((p.x - s.x) ** 2 + (p.y - s.y) ** 2 < SHRINE_R * SHRINE_R) this.useShrine(c);
        }
      }
    }
  }

  private useShrine(c: Chunk): void {
    const s = c.shrine;
    if (!s) return;
    const w = this.w;
    const buff = SHRINE_BUFFS[Math.floor(Math.random() * SHRINE_BUFFS.length)];
    this.usedShrines.add(s.key);
    s.img.setVisible(false);
    this.pool.push(s.img);
    c.shrine = undefined;
    w.run.setBuff({ id: buff.id, mods: buff.mods, t: SHRINE_TIME });
    sfx('evolve');
    w.fx.ring(s.x, s.y, 150, 0xfeae34, 0.5);
    w.toast(t('shrineGot', { name: t(`shrine_${buff.id}` as 'shrine_fury'), fx: t(`shrine_${buff.id}_fx` as 'shrine_fury_fx') }), 'item');
  }
}
