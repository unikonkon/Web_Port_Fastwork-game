/**
 * Spatial hash grid — แบ่งโลกเป็นช่อง ๆ เพื่อหาศัตรูใกล้ตัวได้เร็ว
 * สร้างใหม่ทุกเฟรม (clear + insert) ซึ่งเร็วกว่าเช็กทุกคู่ (O(n²)) มาก
 */
export class SpatialGrid<T extends { x: number; y: number }> {
  private cells = new Map<number, T[]>();
  private used: T[][] = [];

  constructor(private readonly size: number) {}

  private key(cx: number, cy: number): number {
    return (cx + 32768) * 65536 + (cy + 32768);
  }

  clear(): void {
    for (const a of this.used) a.length = 0;
    this.used.length = 0;
    if (this.cells.size > 4096) this.cells.clear(); // กันหน่วยความจำโตเรื่อย ๆ เมื่อเดินไกล
  }

  insert(o: T): void {
    const k = this.key(Math.floor(o.x / this.size), Math.floor(o.y / this.size));
    let a = this.cells.get(k);
    if (!a) {
      a = [];
      this.cells.set(k, a);
    }
    if (a.length === 0) this.used.push(a);
    a.push(o);
  }

  /** คืนวัตถุในช่องที่ทับกับวงกลม (x, y, r) — ผู้เรียกต้องเช็กระยะจริงเอง */
  query(x: number, y: number, r: number, out: T[]): T[] {
    out.length = 0;
    const s = this.size;
    const x0 = Math.floor((x - r) / s);
    const x1 = Math.floor((x + r) / s);
    const y0 = Math.floor((y - r) / s);
    const y1 = Math.floor((y + r) / s);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cy = y0; cy <= y1; cy++) {
        const a = this.cells.get(this.key(cx, cy));
        if (a) for (let i = 0; i < a.length; i++) out.push(a[i]);
      }
    }
    return out;
  }
}
