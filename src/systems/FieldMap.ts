import type { L } from '../core/types';
import { CROWD, RADAR_RANGE, REVEAL, type MarkKind } from '../data/mapmarks';
import type { ZoneKind } from '../data/themes';
import type { Enemy } from '../entities/Enemy';
import type { Pickup } from '../entities/Pickup';
import { STRINGS } from '../i18n/strings';
import { keyOf } from './Terrain';
import type { World } from './World';

/** สิ่งที่ปักบนเรดาร์/แผนที่ — name = ป้ายชื่อบนแผนที่ใหญ่ (ไม่มี = ดูจากคำอธิบายสัญลักษณ์) */
export interface MapMark {
  kind: MarkKind;
  x: number;
  y: number;
  name?: L;
}

export interface MapCell {
  readonly cx: number;
  readonly cy: number;
  readonly solids: { x: number; y: number }[];
  readonly zones: { kind: ZoneKind; x: number; y: number; r: number }[];
}

export interface MapSources {
  enemies(): readonly Enemy[];
  pickups(): readonly Pickup[];
  /** เป้าหมายด่าน ค่าหัว เหตุการณ์ และผู้คุ้มกันของบอส */
  marks(): MapMark[];
  duel(): { x: number; y: number; r: number } | null;
}

const TICK = 0.25;
/** ที่มืด: เหลือเฉพาะสิ่งเหล่านี้ */
export const IN_DARK: ReadonlySet<MarkKind> = new Set<MarkKind>(['goal', 'boss', 'warden', 'start']);
/** ลำดับการวาด: ตัวท้ายอยู่บนสุด */
const ORDER: MarkKind[] = ['start', 'shrine', 'vial', 'chest', 'core', 'elite', 'merchant', 'event', 'key', 'goal', 'boss', 'warden', 'you'];

/**
 * ข้อมูลของเรดาร์และแผนที่: อ่านจากระบบอื่นอย่างเดียว ไม่มีผลต่อการเล่น
 * - จำช่องของสนามที่เดินผ่านในด่านนี้ และศาลที่เคยเห็นบนเรดาร์
 * - ไม่มีวงเตือนท่าโจมตี: ท่าของบอสต้องอ่านจากสนามเอง
 */
export class FieldMap {
  /** ช่องที่สำรวจแล้ว */
  readonly cells = new Map<number, MapCell>();
  private readonly shrines = new Map<number, { x: number; y: number }>();
  private tick = 0;

  constructor(
    readonly w: World,
    private readonly src: MapSources,
  ) {}

  beginStage(): void {
    this.cells.clear();
    this.shrines.clear();
    this.tick = 0;
  }

  update(dt: number): void {
    this.tick -= dt;
    if (this.tick > 0) return;
    this.tick = TICK;
    const { player: p, rules, terrain } = this.w;
    const dim = rules.dim;
    for (const c of terrain.loaded) {
      const key = keyOf(c.cx, c.cy);
      const s = c.shrine;
      if (s && !dim && Math.abs(s.x - p.x) <= RADAR_RANGE && Math.abs(s.y - p.y) <= RADAR_RANGE) this.shrines.set(key, { x: s.x, y: s.y });
      if (this.cells.has(key)) continue;
      const [x0, x1, y0, y1] = terrain.bounds(c);
      const dx = Math.abs((x0 + x1) / 2 - p.x);
      const dy = Math.abs((y0 + y1) / 2 - p.y);
      if (dim ? Math.hypot(dx, dy) > REVEAL.dark : dx > REVEAL.x || dy > REVEAL.y) continue;
      this.cells.set(key, {
        cx: c.cx,
        cy: c.cy,
        solids: c.solids.filter((o) => !o.prop).map((o) => ({ x: o.x, y: o.y })),
        zones: c.zones.map((z) => ({ kind: z.kind, x: z.x, y: z.y, r: z.r })),
      });
    }
  }

  get dim(): boolean {
    return this.w.rules.dim;
  }

  get duel(): { x: number; y: number; r: number } | null {
    return this.src.duel();
  }

  /** ทุกอย่างที่ปักได้ตอนนี้ เรียงจากล่างขึ้นบน (ไม่รวมตัวผู้เล่น) */
  marks(): MapMark[] {
    const { terrain } = this.w;
    const out: MapMark[] = [{ kind: 'start', ...terrain.start, name: STRINGS.mapStart }, ...this.src.marks()];
    for (const [key, s] of this.shrines) if (!terrain.shrineUsed(key)) out.push({ kind: 'shrine', x: s.x, y: s.y });
    for (const p of this.src.pickups()) {
      if (p.kind === 'chest') out.push({ kind: 'chest', x: p.x, y: p.y });
      else if (p.kind === 'heal') out.push({ kind: 'vial', x: p.x, y: p.y });
      else if (p.kind === 'core' || p.kind === 'vessel' || p.kind === 'stamp') out.push({ kind: 'core', x: p.x, y: p.y });
    }
    for (const e of this.src.enemies()) {
      if (!e.alive || e.hideT > 0) continue; // มุดดิน/หายตัวอยู่: ไม่เฉลยว่าจะโผล่ตรงไหน
      const k = e.def.kind;
      if (k === 'warden') out.push({ kind: 'warden', x: e.x, y: e.y, name: e.def.name });
      else if (k === 'boss' || k === 'miniboss') out.push({ kind: 'boss', x: e.x, y: e.y, name: e.def.name });
      else if (k !== 'prop' && e.elite && !e.bounty) out.push({ kind: 'elite', x: e.x, y: e.y });
    }
    const list = this.dim ? out.filter((m) => IN_DARK.has(m.kind)) : out;
    return list.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  }

  /** ความหนาแน่นของศัตรูทั่วไปรอบผู้เล่น: 0–3 ต่อทิศ (ทิศ 0 = ขวา วนตามเข็ม) */
  crowd(): number[] {
    const n = new Array<number>(CROWD.dirs).fill(0);
    if (this.dim) return n;
    const p = this.w.player;
    for (const e of this.src.enemies()) {
      if (!e.alive || e.hideT > 0 || e.elite || e.def.kind !== 'normal') continue;
      const a = Math.atan2(e.y - p.y, e.x - p.x) / (Math.PI * 2);
      n[Math.floor((a + 1) * CROWD.dirs + 0.5) % CROWD.dirs]++;
    }
    return n.map((c) => CROWD.steps.filter((s) => c >= s).length);
  }
}
