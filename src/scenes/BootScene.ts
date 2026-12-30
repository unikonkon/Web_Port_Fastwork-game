import Phaser from 'phaser';
import { SHEETS, SPRITE_OVERRIDES } from '../data/art';
import { OUTFITS } from '../data/outfits';
import { THEMES } from '../data/themes';
import { bus } from '../core/events';
import { buildIcons, iconKey } from '../core/icons';

type G = Phaser.GameObjects.Graphics;

/**
 * วาด texture ทั้งหมดด้วยโค้ด (ไม่ต้องมีไฟล์ภาพ) แล้วแทนที่ด้วย sprite จริง
 * ถ้ามีการตั้งค่าใน data/art.ts (SPRITE_OVERRIDES)
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    const needed = new Set(Object.values(SPRITE_OVERRIDES).map((o) => o.sheet));
    for (const name of needed) this.load.image(`sheet_${name}`, SHEETS[name].url);
    this.load.on('loaderror', (f: Phaser.Loader.File) => console.warn('[art] โหลดไม่ได้ ใช้ภาพที่วาดด้วยโค้ดแทน:', f.src));
  }

  create(): void {
    this.makeProcedural();
    this.applyOverrides();
    this.makeOutfits();
    buildIcons(this);
    // ตราประทับบนพื้น: ไอคอนเดียวกับในหน้าต่าง ขยาย 2 เท่า
    this.canvas('stamp', 32, 32, (c) => {
      c.imageSmoothingEnabled = false;
      c.drawImage(this.textures.get(iconKey('stamp')).getSourceImage() as HTMLCanvasElement, 0, 0, 32, 32);
    });
    bus.emit('boot:ready');
  }

  // ───────────────────────── helpers ─────────────────────────
  private gfx(key: string, w: number, h: number, draw: (g: G) => void): void {
    if (this.textures.exists(key)) return;
    const g = this.add.graphics();
    draw(g);
    g.generateTexture(key, w, h);
    g.destroy();
  }

  private canvas(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): void {
    if (this.textures.exists(key)) return;
    const tex = this.textures.createCanvas(key, w, h);
    if (!tex) return;
    draw(tex.getContext());
    tex.refresh();
  }

  private shadow(g: G, cx: number, cy: number, w: number): void {
    g.fillStyle(0x000000, 0.35);
    g.fillEllipse(cx, cy, w, w * 0.3);
  }

  private eyes(g: G, cx: number, cy: number, gap: number, color: number, s = 2): void {
    g.fillStyle(color, 1);
    g.fillRect(cx - gap - s / 2, cy, s, s);
    g.fillRect(cx + gap - s / 2, cy, s, s);
  }

  // ───────────────────────── procedural art ─────────────────────────
  private makeProcedural(): void {
    const skip = (k: string) => this.textures.exists(`sheet_${SPRITE_OVERRIDES[k]?.sheet}`) && !!SPRITE_OVERRIDES[k];
    const gfx = (key: string, w: number, h: number, d: (g: G) => void) => {
      if (!skip(key)) this.gfx(key, w, h, d);
    };

    // ── ฮีโร่ (32×32)
    gfx('hero_aster', 32, 32, (g) => {
      this.shadow(g, 16, 29, 18);
      g.fillStyle(0x3d6fd6).fillTriangle(16, 9, 6, 28, 26, 28);
      g.fillStyle(0x2b4fa0).fillRect(9, 24, 14, 4);
      g.fillStyle(0xf1d4b0).fillCircle(16, 11, 5);
      g.fillStyle(0x24407f).fillTriangle(16, 0, 8, 10, 24, 10);
      g.fillStyle(0x9fe3ff).fillCircle(16, 2, 2);
      this.eyes(g, 16, 11, 2, 0x12203f);
      g.lineStyle(2, 0x8a5a2b).lineBetween(27, 8, 27, 28);
      g.fillStyle(0x9fe3ff).fillCircle(27, 7, 3);
    });
    gfx('hero_morrow', 32, 32, (g) => {
      this.shadow(g, 16, 29, 18);
      g.fillStyle(0x6b3fa0).fillEllipse(16, 20, 18, 18);
      g.fillStyle(0x6b3fa0).fillTriangle(7, 20, 25, 20, 16, 30);
      g.fillStyle(0xe4d8f0).fillCircle(16, 10, 5);
      g.fillStyle(0x2a1440).fillEllipse(16, 8, 14, 8);
      g.fillRect(9, 8, 3, 10).fillRect(20, 8, 3, 10);
      this.eyes(g, 16, 11, 2, 0xd7a8ff);
      g.fillStyle(0xd7a8ff, 0.8).fillCircle(5, 16, 3).fillCircle(27, 16, 3);
    });
    gfx('hero_vex', 32, 32, (g) => {
      this.shadow(g, 16, 29, 18);
      g.fillStyle(0x2f5d4a).fillRoundedRect(9, 13, 14, 15, 3);
      g.fillStyle(0x1c3a2e).fillCircle(16, 11, 7);
      g.fillStyle(0x0d1a14).fillCircle(16, 12, 4);
      this.eyes(g, 16, 11, 2, 0x7dffc4);
      g.fillStyle(0x7dffc4, 0.9).fillRect(9, 19, 14, 2);
      g.fillStyle(0xd9dde3).fillTriangle(25, 12, 28, 22, 25, 22);
      g.fillStyle(0x5a3a1a).fillRect(24, 22, 3, 4);
    });

    // ── ศัตรู (ใช้สีขาว/เทาเป็นหลัก เพื่อให้ tint ตามธีมได้)
    gfx('en_zombie', 26, 28, (g) => {
      this.shadow(g, 13, 25, 16);
      g.fillStyle(0x6f8f4f).fillRoundedRect(6, 11, 14, 13, 3);
      g.fillStyle(0x8fb36a).fillCircle(13, 8, 6);
      g.fillStyle(0x4a5f35).fillRect(1, 13, 6, 3).fillRect(19, 13, 6, 3);
      this.eyes(g, 13, 7, 2, 0xff3b3b);
      g.fillStyle(0x3b2a20).fillRect(7, 22, 4, 4).fillRect(15, 22, 4, 4);
    });
    gfx('en_bat', 26, 18, (g) => {
      this.shadow(g, 13, 16, 10);
      g.fillStyle(0x5b3a7a).fillTriangle(13, 7, 0, 2, 4, 12).fillTriangle(13, 7, 26, 2, 22, 12);
      g.fillStyle(0x7a4fa0).fillCircle(13, 8, 5);
      this.eyes(g, 13, 7, 2, 0xffe14d);
    });
    gfx('en_skeleton', 24, 30, (g) => {
      this.shadow(g, 12, 27, 14);
      g.fillStyle(0xe9e4d4).fillCircle(12, 7, 6);
      g.fillStyle(0x1a1a1a).fillCircle(10, 7, 1.6).fillCircle(14, 7, 1.6);
      g.fillStyle(0xe9e4d4).fillRect(11, 13, 2, 10);
      for (let i = 0; i < 3; i++) g.fillRect(7, 14 + i * 3, 10, 1.5);
      g.fillRect(8, 23, 2, 5).fillRect(14, 23, 2, 5);
      g.lineStyle(1.5, 0xe9e4d4).lineBetween(6, 14, 3, 21).lineBetween(18, 14, 21, 21);
    });
    gfx('en_ghost', 26, 30, (g) => {
      this.shadow(g, 13, 27, 12);
      g.fillStyle(0xcfe8ff, 0.85).fillCircle(13, 11, 9);
      g.fillRect(4, 11, 18, 10);
      g.fillTriangle(4, 21, 9, 21, 6, 26).fillTriangle(10, 21, 16, 21, 13, 27).fillTriangle(17, 21, 22, 21, 20, 26);
      g.fillStyle(0x1b2a3a).fillEllipse(10, 11, 3, 5).fillEllipse(16, 11, 3, 5);
    });
    gfx('en_brute', 40, 40, (g) => {
      this.shadow(g, 20, 36, 28);
      g.fillStyle(0x7d6f63).fillRoundedRect(6, 12, 28, 22, 6);
      g.fillStyle(0x9a8a7a).fillCircle(20, 11, 8);
      g.fillStyle(0x5e534a).fillCircle(5, 20, 6).fillCircle(35, 20, 6);
      this.eyes(g, 20, 9, 3, 0xff5a2a, 3);
      g.fillStyle(0x3b2f27).fillRect(10, 32, 7, 6).fillRect(23, 32, 7, 6);
    });
    gfx('en_golem', 72, 72, (g) => {
      this.shadow(g, 36, 66, 52);
      g.fillStyle(0x6c6a66).fillRoundedRect(14, 22, 44, 40, 8);
      g.fillStyle(0x87847e).fillRoundedRect(22, 6, 28, 22, 6);
      g.fillStyle(0x55534f).fillRoundedRect(2, 26, 14, 30, 5).fillRoundedRect(56, 26, 14, 30, 5);
      g.fillStyle(0x6fe0ff).fillRect(28, 14, 5, 4).fillRect(39, 14, 5, 4);
      g.fillStyle(0x6fe0ff, 0.6).fillCircle(36, 42, 6);
      g.lineStyle(2, 0x3f3d3a).lineBetween(20, 32, 30, 50).lineBetween(50, 30, 44, 56);
    });
    gfx('en_banshee', 64, 72, (g) => {
      this.shadow(g, 32, 66, 30);
      g.fillStyle(0xbfd9ff, 0.9).fillEllipse(32, 30, 34, 40);
      g.fillTriangle(15, 36, 49, 36, 32, 70);
      g.fillStyle(0xe8f2ff).fillCircle(32, 20, 10);
      g.fillStyle(0x23304a).fillRect(12, 14, 6, 30).fillRect(46, 14, 6, 30).fillEllipse(32, 13, 26, 10);
      g.fillStyle(0x10141f).fillEllipse(28, 21, 4, 6).fillEllipse(36, 21, 4, 6).fillEllipse(32, 28, 5, 7);
    });
    gfx('en_sovereign', 96, 96, (g) => {
      this.shadow(g, 48, 90, 70);
      g.fillStyle(0x2a1d3a).fillTriangle(48, 20, 8, 90, 88, 90);
      g.fillStyle(0x3d2a55).fillTriangle(48, 30, 20, 88, 76, 88);
      g.fillStyle(0xd8d0c0).fillCircle(48, 26, 13);
      g.fillStyle(0x120b1a).fillEllipse(43, 26, 5, 6).fillEllipse(53, 26, 5, 6);
      g.fillStyle(0xb46cff).fillCircle(43, 26, 1.8).fillCircle(53, 26, 1.8);
      g.fillStyle(0xe2b13c).fillRect(34, 8, 28, 6).fillTriangle(34, 8, 38, 0, 42, 8).fillTriangle(44, 8, 48, -1, 52, 8).fillTriangle(54, 8, 58, 0, 62, 8);
      g.lineStyle(3, 0x8a6a3a).lineBetween(84, 18, 84, 88);
      g.fillStyle(0xb46cff).fillCircle(84, 16, 6);
    });
    gfx('en_warden', 48, 52, (g) => {
      this.shadow(g, 24, 48, 26);
      g.fillStyle(0x0d0d12).fillTriangle(24, 6, 6, 48, 42, 48);
      g.fillStyle(0x16161f).fillCircle(24, 12, 9);
      g.fillStyle(0xff2a2a).fillCircle(21, 13, 2).fillCircle(27, 13, 2);
      g.lineStyle(2.5, 0x9a9aa8).lineBetween(40, 4, 40, 46);
      g.fillStyle(0xd0d0dc).fillTriangle(40, 4, 22, 2, 40, 10);
    });

    // ── กระสุน
    gfx('pr_bolt', 14, 14, (g) => {
      g.fillStyle(0xffffff, 0.35).fillCircle(7, 7, 7);
      g.fillStyle(0xffffff).fillCircle(7, 7, 4);
    });
    gfx('pr_dagger', 20, 6, (g) => {
      g.fillStyle(0xffffff).fillTriangle(6, 0, 20, 3, 6, 6);
      g.fillStyle(0x8a6a3a).fillRect(0, 2, 6, 2);
    });
    gfx('pr_lance', 48, 10, (g) => {
      g.fillStyle(0xffffff, 0.35).fillEllipse(24, 5, 48, 10);
      g.fillStyle(0xffffff).fillTriangle(10, 2, 48, 5, 10, 8);
      g.fillRect(0, 4, 12, 2);
    });
    gfx('pr_scythe', 32, 32, (g) => {
      g.lineStyle(5, 0xffffff).beginPath().arc(16, 16, 12, Phaser.Math.DegToRad(200), Phaser.Math.DegToRad(340)).strokePath();
      g.lineStyle(3, 0xffffff).beginPath().arc(16, 16, 12, Phaser.Math.DegToRad(20), Phaser.Math.DegToRad(160)).strokePath();
      g.fillStyle(0xffffff).fillCircle(16, 16, 3);
    });
    gfx('pr_wisp', 14, 14, (g) => {
      g.fillStyle(0xffffff, 0.3).fillCircle(7, 7, 7);
      g.fillStyle(0xffffff).fillCircle(7, 7, 3.5);
    });
    gfx('pr_skull', 18, 18, (g) => {
      g.fillStyle(0xffffff).fillCircle(9, 8, 7).fillRect(5, 11, 8, 5);
      g.fillStyle(0x111111).fillCircle(6.5, 8, 2).fillCircle(11.5, 8, 2).fillRect(7, 14, 1, 2).fillRect(10, 14, 1, 2);
    });
    gfx('pr_enemy', 12, 12, (g) => {
      g.fillStyle(0xff4a5a, 0.45).fillCircle(6, 6, 6);
      g.fillStyle(0xffd0d4).fillCircle(6, 6, 3);
    });

    // ── ของเก็บ
    gfx('gem_s', 10, 12, (g) => g.fillStyle(0x58b7ff).fillTriangle(5, 0, 10, 6, 0, 6).fillTriangle(0, 6, 10, 6, 5, 12));
    gfx('gem_m', 12, 14, (g) => g.fillStyle(0x5cff8a).fillTriangle(6, 0, 12, 7, 0, 7).fillTriangle(0, 7, 12, 7, 6, 14));
    gfx('gem_l', 14, 16, (g) => g.fillStyle(0xff5a7a).fillTriangle(7, 0, 14, 8, 0, 8).fillTriangle(0, 8, 14, 8, 7, 16));
    gfx('chest', 24, 20, (g) => {
      g.fillStyle(0x7a4a22).fillRoundedRect(1, 6, 22, 13, 2);
      g.fillStyle(0x9a5e2c).fillRoundedRect(1, 1, 22, 8, 3);
      g.fillStyle(0xf2c14e).fillRect(1, 8, 22, 2).fillRect(10, 6, 4, 6);
    });
    gfx('core', 20, 20, (g) => {
      g.fillStyle(0xc084ff, 0.35).fillCircle(10, 10, 10);
      g.lineStyle(1.5, 0xe9d4ff).strokeCircle(10, 10, 7);
      g.fillStyle(0xffffff).fillCircle(10, 10, 4);
    });
    gfx('heal', 14, 18, (g) => {
      g.fillStyle(0x5a4a3a).fillRect(4, 0, 6, 3);
      g.fillStyle(0xffb14a, 0.5).fillCircle(7, 10, 7);
      g.fillStyle(0xffe08a).fillRoundedRect(3, 4, 8, 11, 3);
    });

    // ── ของประดับฉาก (สีอ่อน เพื่อ tint ตามธีม)
    gfx('deco_tomb', 22, 28, (g) => {
      g.fillStyle(0x000000, 0.3).fillEllipse(11, 26, 20, 5);
      g.fillStyle(0xd8d8d8).fillRoundedRect(3, 4, 16, 22, { tl: 8, tr: 8, bl: 0, br: 0 });
      g.fillStyle(0xa8a8a8).fillRect(7, 10, 8, 2).fillRect(10, 7, 2, 8);
    });
    gfx('deco_cross', 18, 28, (g) => {
      g.fillStyle(0x000000, 0.3).fillEllipse(9, 26, 14, 4);
      g.fillStyle(0xcfcfcf).fillRect(7, 2, 4, 24).fillRect(2, 8, 14, 4);
    });
    gfx('deco_bones', 24, 12, (g) => {
      g.lineStyle(3, 0xeeeeee).lineBetween(3, 3, 21, 9).lineBetween(3, 9, 21, 3);
      g.fillStyle(0xeeeeee).fillCircle(3, 3, 2).fillCircle(21, 9, 2).fillCircle(3, 9, 2).fillCircle(21, 3, 2);
    });
    gfx('deco_skull', 14, 12, (g) => {
      g.fillStyle(0xeeeeee).fillCircle(7, 6, 6);
      g.fillStyle(0x222222).fillCircle(5, 6, 1.5).fillCircle(9, 6, 1.5);
    });
    gfx('deco_pillar', 20, 36, (g) => {
      g.fillStyle(0x000000, 0.3).fillEllipse(10, 34, 20, 5);
      g.fillStyle(0xdddddd).fillRect(4, 6, 12, 28);
      g.fillStyle(0xbbbbbb).fillRect(2, 2, 16, 5).fillRect(2, 30, 16, 4);
      g.fillStyle(0x999999).fillRect(7, 8, 2, 22).fillRect(11, 8, 2, 22);
    });
    gfx('deco_bush', 24, 14, (g) => {
      g.fillStyle(0xbbbbbb).fillCircle(6, 9, 5).fillCircle(12, 6, 6).fillCircle(18, 9, 5);
    });

    // ── ไข่ของราชินีแมงมุม
    gfx('en_egg', 32, 36, (g) => {
      this.shadow(g, 16, 33, 24);
      g.fillStyle(0x3f2631).fillEllipse(16, 18, 28, 34);
      g.fillStyle(0xc0cbdc).fillEllipse(16, 18, 22, 28);
      g.fillStyle(0xffffff).fillRect(10, 8, 4, 6);
      g.fillStyle(0x9b4ca3).fillRect(12, 18, 4, 4).fillRect(18, 14, 4, 4).fillRect(18, 24, 4, 4);
    });

    // ── เกวียนศพ (เป้าหมายด่าน: คุ้มกัน)
    gfx('cart', 48, 36, (g) => {
      this.shadow(g, 24, 33, 42);
      g.fillStyle(0x3f2631).fillRect(2, 8, 44, 18).fillRect(8, 2, 30, 8);
      g.fillStyle(0xbd6c4a).fillRect(4, 14, 40, 10);
      g.fillStyle(0xeaa56c).fillRect(4, 14, 40, 3);
      g.fillStyle(0x8b9bb4).fillRect(10, 4, 26, 10);
      g.fillStyle(0xc0cbdc).fillRect(10, 4, 26, 3).fillRect(21, 6, 3, 7).fillRect(18, 8, 9, 2);
      for (const x of [11, 36]) {
        g.fillStyle(0x3f2631).fillRect(x - 6, 22, 12, 12);
        g.fillStyle(0x8b9bb4).fillRect(x - 4, 24, 8, 8);
        g.fillStyle(0x3f2631).fillRect(x - 1, 24, 2, 8).fillRect(x - 4, 27, 8, 2);
      }
    });

    // ── รางเกวียน (วางตามแนวนอน) และฝาโลงที่ตั้งเป็นที่กำบัง
    gfx('rail', 32, 26, (g) => {
      for (const x of [4, 20]) {
        g.fillStyle(0x3f2631).fillRect(x, 1, 8, 24);
        g.fillStyle(0x763b36).fillRect(x + 2, 3, 4, 20);
      }
      for (const y of [5, 17]) {
        g.fillStyle(0x3f2631).fillRect(0, y - 1, 32, 6);
        g.fillStyle(0x5a6988).fillRect(0, y + 1, 32, 2);
      }
    });
    gfx('lid', 78, 20, (g) => {
      g.fillStyle(0x3f2631).fillRect(2, 0, 74, 20).fillRect(0, 2, 78, 16);
      g.fillStyle(0xbd6c4a).fillRect(3, 3, 72, 14);
      g.fillStyle(0xeaa56c).fillRect(3, 3, 72, 4);
      g.fillStyle(0x3f2631).fillRect(24, 3, 2, 14).fillRect(52, 3, 2, 14);
      g.fillStyle(0xc0cbdc).fillRect(36, 5, 6, 10).fillRect(33, 8, 12, 4);
    });

    // ── ของประดับแบน (เดินทับได้) และพื้นที่อันตราย
    gfx('deco_grass', 18, 10, (g) => {
      g.fillStyle(0xdddddd).fillRect(2, 4, 2, 6).fillRect(6, 1, 2, 9).fillRect(10, 3, 2, 7).fillRect(14, 5, 2, 5);
    });
    gfx('deco_stones', 20, 10, (g) => {
      g.fillStyle(0xcccccc).fillRect(1, 5, 5, 4).fillRect(9, 2, 4, 3).fillRect(14, 6, 5, 3);
      g.fillStyle(0x999999).fillRect(1, 8, 5, 1).fillRect(14, 8, 5, 1);
    });
    gfx('coin', 12, 12, (g) => {
      g.fillStyle(0x3f2631).fillRect(3, 0, 6, 12).fillRect(1, 2, 10, 8).fillRect(0, 3, 12, 6);
      g.fillStyle(0xfeae34).fillRect(3, 2, 6, 8).fillRect(2, 3, 8, 6);
      g.fillStyle(0xfee761).fillRect(4, 3, 3, 2).fillRect(3, 4, 2, 3);
      g.fillStyle(0xbd6c4a).fillRect(6, 8, 3, 1).fillRect(8, 6, 1, 2);
    });
    // บ่อ/ปล่อง: วาดสีขาว แล้วย้อมสีตามชนิดตอนใช้
    this.canvas('zn_pool', 96, 96, (c) => {
      c.fillStyle = 'rgba(255,255,255,0.55)';
      for (const [x, y, r] of [[48, 48, 40], [30, 38, 22], [66, 58, 24], [58, 30, 18], [36, 64, 18]]) {
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = 'rgba(255,255,255,0.35)';
      for (const [x, y] of [[34, 40], [56, 52], [44, 66], [64, 36]]) c.fillRect(x, y, 6, 3);
    });
    this.canvas('zn_vent', 64, 64, (c) => {
      c.fillStyle = 'rgba(255,255,255,0.3)';
      c.beginPath();
      c.arc(32, 32, 30, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.9)';
      c.fillRect(14, 30, 36, 4);
      c.fillRect(28, 16, 4, 32);
      c.fillRect(20, 22, 6, 3);
      c.fillRect(38, 40, 8, 3);
    });
    // หมอก/ความมืด: กลางใส ขอบทึบ (ขยายให้คลุมทั้งจอ)
    this.canvas('fog', 256, 256, (c) => {
      const gr = c.createRadialGradient(128, 128, 34, 128, 128, 128);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(0.55, 'rgba(255,255,255,0.82)');
      gr.addColorStop(1, 'rgba(255,255,255,1)');
      c.fillStyle = gr;
      c.fillRect(0, 0, 256, 256);
    });

    // ไฟดับ: เห็นแค่รอบตัว (ซ้อนบนหมอกของฉาก)
    this.canvas('night', 256, 256, (c) => {
      const gr = c.createRadialGradient(128, 128, 20, 128, 128, 128);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(0.4, 'rgba(255,255,255,0.86)');
      gr.addColorStop(1, 'rgba(255,255,255,0.97)');
      c.fillStyle = gr;
      c.fillRect(0, 0, 256, 256);
    });

    // ── สำรอง: texture ที่มีเฉพาะในชีต (ศัตรูชุดใหม่ แท่นบูชา) ถ้าโหลดชีตไม่ได้ให้เป็นก้อนสีเรียบ ๆ
    for (const [key, o] of Object.entries(SPRITE_OVERRIDES)) {
      gfx(key, o.size, o.size, (g) => {
        this.shadow(g, o.size / 2, o.size - 3, o.size * 0.6);
        g.fillStyle(key === 'altar' ? 0x8b9bb4 : 0xc0cbdc).fillRoundedRect(o.size * 0.2, o.size * 0.2, o.size * 0.6, o.size * 0.65, 4);
        if (key.startsWith('en_')) this.eyes(g, o.size / 2, o.size * 0.4, o.size * 0.12, 0xe84537, Math.max(2, o.size / 16));
      });
    }

    // ── เอฟเฟกต์
    gfx('dot', 6, 6, (g) => g.fillStyle(0xffffff).fillCircle(3, 3, 3));
    gfx('ring', 128, 128, (g) => g.lineStyle(6, 0xffffff).strokeCircle(64, 64, 60));
    this.canvas('glow', 64, 64, (c) => {
      const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.35, 'rgba(255,255,255,0.45)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gr;
      c.fillRect(0, 0, 64, 64);
    });
    this.canvas('beam', 24, 160, (c) => {
      const gr = c.createLinearGradient(0, 0, 24, 0);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(0.5, 'rgba(255,255,255,1)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gr;
      c.fillRect(0, 0, 24, 160);
    });
    this.canvas('vignette', 256, 256, (c) => {
      const gr = c.createRadialGradient(128, 128, 60, 128, 128, 182);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(1, 'rgba(255,255,255,0.9)');
      c.fillStyle = gr;
      c.fillRect(0, 0, 256, 256);
    });

    // ── พื้นของแต่ละธีม (tile 128×128 สุ่มแบบคงที่)
    for (const th of Object.values(THEMES)) {
      this.canvas(`ground_${th.id}`, 128, 128, (c) => {
        const rnd = new Phaser.Math.RandomDataGenerator([th.id]);
        const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
        c.fillStyle = hex(th.ground[0]);
        c.fillRect(0, 0, 128, 128);
        c.fillStyle = hex(th.ground[1]);
        for (let i = 0; i < 10; i++) c.fillRect(rnd.between(0, 3) * 32, rnd.between(0, 3) * 32, 32, 32);
        c.fillStyle = hex(th.speck);
        for (let i = 0; i < 40; i++) c.fillRect(rnd.between(0, 126), rnd.between(0, 126), 2, 2);
      });
    }
  }

  /** เปลี่ยนสีที่ตรงกันพอดี (ภาพพิกเซล ไม่มีสีไล่ระดับ) */
  private recolor(c: CanvasRenderingContext2D, size: number, swap: Record<string, string>): void {
    const num = (hex: string) => parseInt(hex.slice(1), 16);
    const map = new Map(Object.entries(swap).map(([a, b]) => [num(a), num(b)]));
    const img = c.getImageData(0, 0, size, size);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const to = map.get((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
      if (to === undefined || !d[i + 3]) continue;
      d[i] = to >> 16;
      d[i + 1] = (to >> 8) & 255;
      d[i + 2] = to & 255;
    }
    c.putImageData(img, 0, 0);
  }

  /** ชุดสีของฮีโร่: สไปรต์เดิมเปลี่ยนสีทีละสี */
  private makeOutfits(): void {
    for (const o of OUTFITS) {
      const src = this.textures.get(`hero_${o.hero}`).getSourceImage() as HTMLCanvasElement;
      this.canvas(`hero_${o.id}`, 32, 32, (c) => {
        c.drawImage(src, 0, 0);
        this.recolor(c, 32, o.swap);
      });
    }
  }

  /** แทนที่ texture ด้วย frame จาก sprite sheet ตาม data/art.ts */
  private applyOverrides(): void {
    for (const [key, o] of Object.entries(SPRITE_OVERRIDES)) {
      const sheetKey = `sheet_${o.sheet}`;
      if (!this.textures.exists(sheetKey)) continue;
      const src = this.textures.get(sheetKey).getSourceImage() as HTMLImageElement;
      const def = SHEETS[o.sheet];
      const cols = Math.floor(src.width / def.frameWidth);
      const sx = (o.frame % cols) * def.frameWidth;
      const sy = Math.floor(o.frame / cols) * def.frameHeight;
      if (this.textures.exists(key)) this.textures.remove(key);
      this.canvas(key, o.size, o.size, (c) => {
        c.imageSmoothingEnabled = false;
        c.translate(o.size / 2, o.size / 2);
        c.rotate(((o.quarterTurns ?? 0) * Math.PI) / 2);
        c.drawImage(src, sx, sy, def.frameWidth, def.frameHeight, -o.size / 2, -o.size / 2, o.size, o.size);
        if (o.swap) this.recolor(c, o.size, o.swap);
      });
    }
  }
}
