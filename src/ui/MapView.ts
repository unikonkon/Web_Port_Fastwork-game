import { ARENA_PAD, CROWD, MAP_COLORS as C, MAP_SCALE, MARKS, RADAR_RANGE, YOU_DIAG, type MarkKind } from '../data/mapmarks';
import type { ZoneKind } from '../data/themes';
import type { FieldMap, MapMark } from '../systems/FieldMap';

type Ctx = CanvasRenderingContext2D;

/** 1 ช่องพิกเซลของเรดาร์/แผนที่ = กี่พิกเซลจอ (จำนวนเต็มเสมอ พิกเซลจึงไม่เบี้ยว) */
export const MAP_PX = 2;

const ZONE_COLOR: Record<ZoneKind, string> = { pool: C.green, spikes: C.slate, vent: C.maroon };
const PATCH_COLOR = { web: C.pale, toxin: C.green, ember: C.gold } as const;
/** อยู่นอกกรอบแล้วยังเกาะขอบบอกทิศ (ของอื่นหายไปเมื่อพ้นระยะ) */
const STICKY: ReadonlySet<MarkKind> = new Set<MarkKind>(['goal', 'event', 'merchant', 'key', 'boss', 'warden', 'start']);
const CALM = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** มุมมอง: จุดกลางของสนาม + สเกล → ช่องพิกเซลบนผ้าใบ */
interface View {
  w: number;
  h: number;
  /** px ของสนามต่อ 1 ช่อง */
  u: number;
  X(x: number): number;
  Y(y: number): number;
}

function view(w: number, h: number, x: number, y: number, u: number): View {
  return { w, h, u, X: (v) => (v - x) / u + w / 2, Y: (v) => (v - y) / u + h / 2 };
}

// ───────────────────────── รูปทรงแบบพิกเซล (canvas arc มีขอบเบลอ) ─────────────────────────
/** เรียก fn กับทุกแถวของวงกลม: y และช่วง x ที่อยู่ในวง (ตัดด้วยกรอบภาพ) */
function rows(v: View, cx: number, cy: number, r: number, fn: (y: number, x0: number, x1: number) => void): void {
  const y0 = Math.max(0, Math.round(cy - r));
  const y1 = Math.min(v.h, Math.round(cy + r));
  for (let y = y0; y < y1; y++) {
    const half = Math.sqrt(Math.max(0, r * r - (y + 0.5 - cy) ** 2));
    const x0 = Math.max(0, Math.round(cx - half));
    const x1 = Math.min(v.w, Math.round(cx + half));
    if (x1 > x0) fn(y, x0, x1);
  }
}

function disc(c: Ctx, v: View, o: { x: number; y: number; r: number }, color: string): void {
  c.fillStyle = color;
  rows(v, v.X(o.x), v.Y(o.y), Math.max(1, o.r / v.u), (y, x0, x1) => c.fillRect(x0, y, x1 - x0, 1));
}

/** ถมนอกวง */
function outside(c: Ctx, v: View, o: { x: number; y: number; r: number }, color: string): void {
  c.fillStyle = color;
  const spans = new Map<number, [number, number]>();
  rows(v, v.X(o.x), v.Y(o.y), o.r / v.u, (y, x0, x1) => spans.set(y, [x0, x1]));
  for (let y = 0; y < v.h; y++) {
    const s = spans.get(y);
    if (!s) c.fillRect(0, y, v.w, 1);
    else {
      c.fillRect(0, y, s[0], 1);
      c.fillRect(s[1], y, v.w - s[1], 1);
    }
  }
}

function ring(c: Ctx, v: View, o: { x: number; y: number; r: number }, color: string, thick = 1): void {
  c.fillStyle = color;
  const r = o.r / v.u;
  const n = Math.ceil(r * 7);
  const [cx, cy] = [v.X(o.x), v.Y(o.y)];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    c.fillRect(Math.round(cx + Math.cos(a) * r - thick / 2), Math.round(cy + Math.sin(a) * r - thick / 2), thick, thick);
  }
}

// ───────────────────────── สัญลักษณ์ ─────────────────────────
const turn = (px: string[]): string[] => [...px[0]].map((_, x) => px.map((row) => row[x]).reverse().join(''));

/** ลูกศรผู้เล่น 8 ทิศ (0 = ขวา วนตามเข็ม) */
const ARROWS: string[][] = [];
for (let q = 0, a = MARKS.you.px, d = YOU_DIAG; q < 4; q++, a = turn(a), d = turn(d)) ARROWS.push(a, d);

function glyph(c: Ctx, px: string[], color: string, cx: number, cy: number): void {
  const x0 = Math.round(cx - px[0].length / 2);
  const y0 = Math.round(cy - px.length / 2);
  px.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === '.') continue;
      c.fillStyle = row[x] === 'o' ? C.out : color;
      c.fillRect(x0 + x, y0 + y, 1, 1);
    }
  });
}

const urls = new Map<MarkKind, string>();
/** ภาพของสัญลักษณ์ (คำอธิบายใต้แผนที่) */
export function markUrl(kind: MarkKind): string {
  let u = urls.get(kind);
  if (!u) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 9;
    glyph(cv.getContext('2d')!, MARKS[kind].px, MARKS[kind].color, 4.5, 4.5);
    urls.set(kind, (u = cv.toDataURL()));
  }
  return u;
}

interface Placed {
  mark: MapMark;
  x: number;
  y: number;
}

/** ปักสัญลักษณ์: ของที่อยู่นอกกรอบเกาะขอบ (หรือหายไปถ้าไม่สำคัญ) */
function place(v: View, marks: MapMark[], pad: number): Placed[] {
  const out: Placed[] = [];
  const [hw, hh] = [v.w / 2 - pad, v.h / 2 - pad];
  for (const mark of marks) {
    const dx = v.X(mark.x) - v.w / 2;
    const dy = v.Y(mark.y) - v.h / 2;
    const k = Math.max(Math.abs(dx) / hw, Math.abs(dy) / hh);
    if (k > 1 && !STICKY.has(mark.kind)) continue;
    const s = k > 1 ? 1 / k : 1; // ย่อตามแนวเส้นตรงจากกลางภาพ: ทิศจึงถูกเสมอ
    out.push({ mark, x: v.w / 2 + dx * s, y: v.h / 2 + dy * s });
  }
  return out;
}

/** สภาพสนาม: น้ำท่วม + เกาะ, หมอกที่บีบเข้ามา, วงดวล, ลานบอสและพื้นที่ที่บอสทิ้งไว้ */
function conditions(c: Ctx, v: View, f: FieldMap, floor: string): void {
  const { rules, fight } = f.w;
  const isles = rules.isles(...corner(v, 0, 0), ...corner(v, v.w, v.h));
  if (isles) {
    c.fillStyle = C.green;
    c.globalAlpha = 0.6;
    c.fillRect(0, 0, v.w, v.h);
    c.globalAlpha = 1;
    for (const o of isles) disc(c, v, o, floor);
  }
  const mist = rules.mist;
  if (mist) {
    c.globalAlpha = 0.6;
    outside(c, v, mist, C.green);
    c.globalAlpha = 1;
    ring(c, v, mist, C.teal);
  }
  if (f.duel) ring(c, v, f.duel, C.gold);
  const arena = fight.arena;
  if (arena) {
    if (!f.dim) for (const o of fight.pools) disc(c, v, o, PATCH_COLOR[o.kind]);
    outside(c, v, arena, C.deep);
    ring(c, v, arena, C.red, 2);
  }
}

/** พิกัดสนามของช่องพิกเซล (sx, sy) */
function corner(v: View, sx: number, sy: number): [number, number] {
  return [(sx - v.X(0)) * v.u, (sy - v.Y(0)) * v.u];
}

function you(c: Ctx, v: View, f: FieldMap): void {
  const p = f.w.player;
  const dir = ((Math.round(p.facing / (Math.PI / 4)) % 8) + 8) % 8;
  glyph(c, ARROWS[dir], MARKS.you.color, v.X(p.x), v.Y(p.y));
}

/** ขีดแดงขอบเรดาร์: ยิ่งหนา ศัตรูทางนั้นยิ่งแน่น */
function crowd(c: Ctx, n: number, levels: number[]): void {
  c.fillStyle = C.red;
  const mid = (n - 1) / 2;
  for (let d = 0; d < 3; d++) {
    for (let i = d; i < n - d; i++) {
      for (const [x, y] of [[i, d], [i, n - 1 - d], [d, i], [n - 1 - d, i]]) {
        const a = Math.atan2(y - mid, x - mid) / (Math.PI * 2);
        if (levels[Math.floor((a + 1) * CROWD.dirs + 0.5) % CROWD.dirs] > d) c.fillRect(x, y, 1, 1);
      }
    }
  }
}

/** วาดเรดาร์: ผู้เล่นอยู่กลาง — ระหว่างสู้บอส (ลานปิด) เปลี่ยนเป็นแผนที่ของลานทั้งวง */
export function drawRadar(cv: HTMLCanvasElement, f: FieldMap): void {
  const c = cv.getContext('2d')!;
  const n = cv.width;
  const { player: p, terrain, fight } = f.w;
  const arena = fight.arena;
  const v = arena ? view(n, n, arena.x, arena.y, (arena.r * ARENA_PAD * 2) / n) : view(n, n, p.x, p.y, (RADAR_RANGE * 2) / n);
  c.clearRect(0, 0, n, n);
  c.globalAlpha = 0.82;
  c.fillStyle = f.dim ? C.deep : C.navy;
  c.fillRect(0, 0, n, n);
  c.globalAlpha = 1;
  if (!f.dim) {
    for (const k of terrain.loaded) for (const z of k.zones) disc(c, v, z, ZONE_COLOR[z.kind]);
    c.fillStyle = C.slate;
    const s = arena ? 2 : 1;
    for (const k of terrain.loaded) for (const o of k.solids) if (!o.prop) c.fillRect(Math.round(v.X(o.x)), Math.round(v.Y(o.y)), s, s);
  }
  conditions(c, v, f, C.navy);
  if (!arena) crowd(c, n, f.crowd());
  const blink = !CALM && Math.floor(performance.now() / 240) % 2 === 0;
  for (const o of place(v, f.marks(), 6)) {
    const def = MARKS[o.mark.kind];
    glyph(c, def.px, o.mark.kind === 'warden' && blink ? C.ink : def.color, o.x, o.y);
  }
  you(c, v, f);
}

/** วาดแผนที่ที่สำรวจแล้ว — คืนตำแหน่งของสัญลักษณ์ที่มีชื่อ (ช่องพิกเซล) ให้ UI วางป้าย */
export function drawMap(cv: HTMLCanvasElement, f: FieldMap): Placed[] {
  const c = cv.getContext('2d')!;
  const [w, h] = [cv.width, cv.height];
  const { player: p, terrain } = f.w;
  const marks = f.marks();
  // กรอบที่ต้องเห็น: ทุกช่องที่สำรวจ + ทุกจุดที่ปักได้ — ไกลเกินสเกลสุดแล้วยึดผู้เล่นไว้กลางจอ
  const xs = [p.x];
  const ys = [p.y];
  for (const k of f.cells.values()) {
    const [x0, x1, y0, y1] = terrain.bounds(k);
    xs.push(x0, x1);
    ys.push(y0, y1);
  }
  for (const m of marks) {
    xs.push(m.x);
    ys.push(m.y);
  }
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const fit = Math.max((x1 - x0) / (w - 24), (y1 - y0) / (h - 24));
  const u = Math.min(MAP_SCALE.max, Math.max(MAP_SCALE.min, fit));
  const v = fit > MAP_SCALE.max ? view(w, h, p.x, p.y, u) : view(w, h, (x0 + x1) / 2, (y0 + y1) / 2, u);

  // ช่องที่สำรวจแล้ววาดบนผ้าใบแยก แล้ววางทับพื้นมืด (= ยังไม่สำรวจ)
  const land = document.createElement('canvas');
  land.width = w;
  land.height = h;
  const l = land.getContext('2d')!;
  l.fillStyle = C.win;
  for (const k of f.cells.values()) {
    const [a, b, d, e] = terrain.bounds(k);
    const [px, py] = [Math.round(v.X(a)), Math.round(v.Y(d))];
    l.fillRect(px, py, Math.round(v.X(b)) - px, Math.round(v.Y(e)) - py);
  }
  l.globalCompositeOperation = 'source-atop'; // ของในสนามและสภาพสนามไม่ล้นออกนอกช่องที่สำรวจ
  for (const k of f.cells.values()) {
    for (const z of k.zones) disc(l, v, z, ZONE_COLOR[z.kind]);
    l.fillStyle = C.winHi;
    for (const o of k.solids) l.fillRect(Math.round(v.X(o.x)), Math.round(v.Y(o.y)), 1, 1);
  }
  conditions(l, v, f, C.win);
  c.fillStyle = C.deep;
  c.fillRect(0, 0, w, h);
  c.drawImage(land, 0, 0);

  const placed = place(v, marks, 7);
  for (const o of placed) glyph(c, MARKS[o.mark.kind].px, MARKS[o.mark.kind].color, o.x, o.y);
  you(c, v, f);
  return placed.filter((o) => o.mark.name);
}
