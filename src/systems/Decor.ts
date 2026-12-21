import Phaser from 'phaser';
import { DEPTH } from '../config';
import type { ThemeDef } from '../data/themes';

const CHUNK = 384;
const PER_CHUNK = 3;

/**
 * วางของประดับ (ป้ายหลุมศพ กระดูก ฯลฯ) บนแผนที่ไม่จำกัดขนาด
 * ตำแหน่งสุ่มแบบคงที่ตามพิกัด chunk — เดินกลับมาที่เดิมจะเห็นของเดิม
 */
export class Decor {
  private readonly pool: Phaser.GameObjects.Image[] = [];
  private readonly used = new Map<string, Phaser.GameObjects.Image[]>();

  constructor(
    private readonly scene: Phaser.Scene,
    private theme: ThemeDef,
  ) {}

  /** เข้าด่านใหม่: เก็บของประดับเดิมทั้งหมด รอบถัดไปของ update จะวางตามฉากใหม่ */
  setTheme(theme: ThemeDef): void {
    this.theme = theme;
    for (const imgs of this.used.values()) {
      for (const img of imgs) {
        img.setVisible(false);
        this.pool.push(img);
      }
    }
    this.used.clear();
  }

  private hash(cx: number, cy: number, i: number): number {
    let h = (cx * 374761393 + cy * 668265263 + i * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  update(cam: Phaser.Cameras.Scene2D.Camera): void {
    const v = cam.worldView;
    const x0 = Math.floor((v.x - CHUNK) / CHUNK);
    const x1 = Math.floor((v.right + CHUNK) / CHUNK);
    const y0 = Math.floor((v.y - CHUNK) / CHUNK);
    const y1 = Math.floor((v.bottom + CHUNK) / CHUNK);
    const want = new Set<string>();
    for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) want.add(`${cx},${cy}`);

    for (const [k, imgs] of this.used) {
      if (!want.has(k)) {
        for (const img of imgs) {
          img.setVisible(false);
          this.pool.push(img);
        }
        this.used.delete(k);
      }
    }
    for (const k of want) {
      if (this.used.has(k)) continue;
      const [cx, cy] = k.split(',').map(Number);
      const imgs: Phaser.GameObjects.Image[] = [];
      for (let i = 0; i < PER_CHUNK; i++) {
        if (this.hash(cx, cy, i * 7 + 1) < 0.35) continue;
        const kinds = this.theme.decorKinds;
        const tex = kinds[Math.floor(this.hash(cx, cy, i * 7 + 2) * kinds.length)];
        const x = (cx + this.hash(cx, cy, i * 7 + 3)) * CHUNK;
        const y = (cy + this.hash(cx, cy, i * 7 + 4)) * CHUNK;
        const img = this.pool.pop() ?? this.scene.add.image(0, 0, tex);
        img.setTexture(tex).setPosition(x, y).setTint(this.theme.decor).setDepth(DEPTH.decor).setAlpha(0.9).setVisible(true);
        img.setFlipX(this.hash(cx, cy, i * 7 + 5) < 0.5);
        imgs.push(img);
      }
      this.used.set(k, imgs);
    }
  }
}
