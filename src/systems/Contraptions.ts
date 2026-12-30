import Phaser from 'phaser';
import { DEPTH } from '../config';
import { sfx } from '../core/sfx';
import { t } from '../i18n';
import { keyOf, type ChunkView } from './Terrain';
import type { World } from './World';

const CHUNK = 384;
/** โอกาสที่ช่องหนึ่งของสนามมีโลง / เกวียนบนราง */
const CHANCE = { lid: 0.13, cart: 0.09 };
/** ฝาโลง: ระยะที่พุ่งโดน, ระยะที่ฝาไปตั้ง, อยู่ได้กี่วินาที / กี่นัด, ครึ่งความกว้าง-หนา, ใช้ได้อีกเมื่อไร */
const LID = { reach: 44, off: 44, time: 10, shots: 6, long: 38, thick: 9, rest: 30 };
/** เกวียน: จำนวนท่อนราง, ความเร็ว, รัศมีที่ชน, ดาเมจ (สัดส่วน HP สูงสุด: ทั่วไป / อีลิต / บอส), พักกี่วินาที */
const CART = { reach: 48, rails: 14, step: 32, speed: 470, r: 34, pct: 0.6, elite: 0.25, boss: 0.03, rest: 12 };
const GOLD = 0xfeae34;

interface Lid {
  x: number;
  y: number;
  /** ฝาที่ตั้งอยู่: กึ่งกลาง ครึ่งกว้าง ครึ่งสูง */
  bx: number;
  by: number;
  hw: number;
  hh: number;
  life: number;
  shots: number;
  /** พร้อมใช้อีกครั้งเมื่อถึงเวลานี้ */
  readyAt: number;
  img: Phaser.GameObjects.Image;
  bar: Phaser.GameObjects.Image;
}

interface Cart {
  /** ปลายรางซ้าย/บน และทิศของราง */
  x: number;
  y: number;
  dx: number;
  dy: number;
  /** ตำแหน่งบนราง 0..len และทิศที่กำลังวิ่ง (0 = จอด) */
  at: number;
  run: number;
  readyAt: number;
  hit: Set<number>;
  /** รอบนี้นับเข้าสายฝีมือแล้ว */
  scored: boolean;
  img: Phaser.GameObjects.Image;
  rails: Phaser.GameObjects.Image[];
}

interface Site {
  cx: number;
  cy: number;
  lid?: Lid;
  cart?: Cart;
}

const RAIL_LEN = (CART.rails - 1) * CART.step;

/**
 * ของในสนามที่ผู้เล่นพุ่งชนเพื่อใช้งาน (วางตามพิกัด + seed ของด่านเหมือนสิ่งกีดขวาง เดินกลับมาจึงเจอที่เดิม)
 * - โลง: ฝาเด้งไปตั้งข้างหน้า กันกระสุนและฝูง
 * - เกวียนบนราง: วิ่งทับฝูงไปจนสุดราง แล้วพุ่งชนให้วิ่งกลับได้
 */
export class Contraptions {
  private readonly sites = new Map<number, Site>();
  private readonly free: Phaser.GameObjects.Image[] = [];
  private readonly rest = new Map<string, number>();
  private tick = 0;
  private hinted = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly w: World,
  ) {}

  private img(tex: string, x: number, y: number, depth: number): Phaser.GameObjects.Image {
    const im = this.free.pop() ?? this.scene.add.image(0, 0, tex);
    return im.setTexture(tex).setPosition(x, y).setDepth(depth).setScale(1).setAlpha(1).setRotation(0).setTint(0xffffff).setFlipX(false).setVisible(true);
  }

  private release(...list: Phaser.GameObjects.Image[]): void {
    for (const im of list) this.free.push(im.setVisible(false));
  }

  private drop(s: Site): void {
    if (s.lid) this.release(s.lid.img, s.lid.bar);
    if (s.cart) this.release(s.cart.img, ...s.cart.rails);
  }

  /** เปลี่ยนฉาก */
  clear(): void {
    for (const s of this.sites.values()) this.drop(s);
    this.sites.clear();
    this.rest.clear();
    this.tick = 0;
  }

  private place(c: ChunkView): Site {
    const { terrain } = this.w;
    const s: Site = { cx: c.cx, cy: c.cy };
    const roll = (i: number) => terrain.roll(c.cx, c.cy, i);
    const [ox, oy] = [c.cx * CHUNK, c.cy * CHUNK];
    const { x: sx, y: sy } = terrain.start;
    const open = (x: number, y: number, r: number) =>
      !terrain.blocked(x, y, r) && (x - sx) ** 2 + (y - sy) ** 2 > 150 * 150 &&
      c.zones.every((z) => (z.x - x) ** 2 + (z.y - y) ** 2 > (z.r + r) ** 2) &&
      !(c.shrine && (c.shrine.x - x) ** 2 + (c.shrine.y - y) ** 2 < 80 * 80);
    const key = `${c.cx},${c.cy}`;

    if (roll(100) < CHANCE.cart) {
      const flat = roll(101) < 0.65;
      const [dx, dy] = flat ? [1, 0] : [0, 1];
      // รางต้องโล่งทั้งเส้น: ลองเลื่อนแนวไม่กี่ครั้ง ไม่ได้ก็ไม่วาง
      for (let k = 0; k < 4 && !s.cart; k++) {
        const side = 50 + roll(102 + k) * (CHUNK - 100);
        const x = ox + (flat ? 0 : side);
        const y = oy + (flat ? side : 0);
        let ok = true;
        for (let i = 0; ok && i < CART.rails; i++) ok = open(x + dx * i * CART.step, y + dy * i * CART.step, 22);
        if (!ok) continue;
        const rails = Array.from({ length: CART.rails }, (_, i) => this.img('rail', x + dx * i * CART.step, y + dy * i * CART.step, DEPTH.decor).setRotation(flat ? 0 : Math.PI / 2).setAlpha(0.8));
        const at = roll(108) < 0.5 ? 0 : RAIL_LEN;
        s.cart = { x, y, dx, dy, at, run: 0, readyAt: this.rest.get(`c${key}`) ?? 0, hit: new Set(), scored: false, img: this.img('cart', x + dx * at, y + dy * at - 6, DEPTH.solid), rails };
      }
    } else if (roll(110) < CHANCE.lid) {
      for (let k = 0; k < 3 && !s.lid; k++) {
        const x = ox + 50 + roll(111 + k * 2) * (CHUNK - 100);
        const y = oy + 50 + roll(112 + k * 2) * (CHUNK - 100);
        if (!open(x, y, 40)) continue;
        s.lid = { x, y, bx: 0, by: 0, hw: 0, hh: 0, life: 0, shots: 0, readyAt: this.rest.get(`l${key}`) ?? 0, img: this.img('casket', x, y, DEPTH.pickup), bar: this.img('lid', x, y, DEPTH.solid).setVisible(false) };
      }
    }
    return s;
  }

  /** ผู้เล่นพุ่งผ่านจุดนี้ */
  dashAt(x: number, y: number, dx: number, dy: number): void {
    const w = this.w;
    for (const s of this.sites.values()) {
      const l = s.lid;
      if (l && w.now >= l.readyAt && (l.x - x) ** 2 + (l.y - y) ** 2 < LID.reach ** 2) {
        // ฝาตั้งขวางทางที่พุ่ง (4 ทิศ พิกเซลจะได้ไม่เบี้ยว)
        const flat = Math.abs(dy) > Math.abs(dx);
        l.bx = l.x + (flat ? 0 : Math.sign(dx) * LID.off);
        l.by = l.y + (flat ? Math.sign(dy) * LID.off : 0);
        [l.hw, l.hh] = flat ? [LID.long, LID.thick] : [LID.thick, LID.long];
        l.life = LID.time;
        l.shots = LID.shots;
        l.readyAt = w.now + LID.rest;
        this.rest.set(`l${s.cx},${s.cy}`, l.readyAt);
        l.bar.setPosition(l.bx, l.by).setRotation(flat ? 0 : Math.PI / 2).setAlpha(1).setVisible(true);
        l.img.setTint(0x5a6988);
        w.fx.burst(l.bx, l.by, 0xeaa56c, 10);
        sfx('block');
      }
      const c = s.cart;
      if (c && !c.run && w.now >= c.readyAt) {
        const [cx, cy] = [c.x + c.dx * c.at, c.y + c.dy * c.at];
        if ((cx - x) ** 2 + (cy - y) ** 2 >= CART.reach ** 2) continue;
        c.run = c.at > 0 ? -1 : 1;
        c.hit.clear();
        c.scored = false;
        w.fx.burst(cx, cy, 0xeaa56c, 12);
        sfx('dash');
      }
    }
  }

  /** ฝาโลงกันกระสุนที่จุดนี้ (นับเป็น 1 นัด) */
  stops(x: number, y: number): boolean {
    for (const s of this.sites.values()) {
      const l = s.lid;
      if (!l || l.life <= 0 || Math.abs(x - l.bx) > l.hw + 4 || Math.abs(y - l.by) > l.hh + 4) continue;
      if (--l.shots <= 0) l.life = Math.min(l.life, 0.01);
      return true;
    }
    return false;
  }

  update(dt: number): void {
    const w = this.w;
    const p = w.player;
    if ((this.tick -= dt) <= 0) {
      this.tick = 0.25;
      const [px, py] = [Math.floor(p.x / CHUNK), Math.floor(p.y / CHUNK)];
      const far = (o: { cx: number; cy: number }) => Math.max(Math.abs(o.cx - px), Math.abs(o.cy - py));
      for (const [k, s] of this.sites) {
        if (far(s) <= 3) continue;
        this.drop(s);
        this.sites.delete(k);
      }
      for (const c of w.terrain.loaded) {
        const k = keyOf(c.cx, c.cy);
        if (far(c) <= 2 && !this.sites.has(k)) this.sites.set(k, this.place(c));
      }
    }
    for (const s of this.sites.values()) {
      if (s.lid) this.updateLid(s.lid, dt);
      if (s.cart) this.updateCart(s, s.cart, dt);
    }
  }

  /** วงทองใต้ของที่ใช้ได้ เมื่อผู้เล่นเข้าใกล้ และบอกวิธีใช้ครั้งแรกของรอบ */
  private glow(x: number, y: number): void {
    const { player: p, hazards } = this.w;
    const d2 = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d2 > 200 * 200) return;
    hazards.aura(x, y, 30, GOLD, 0.7);
    if (this.hinted || d2 > 130 * 130) return;
    this.hinted = true;
    this.w.toast(t('gearHint'), 'info');
  }

  private updateLid(l: Lid, dt: number): void {
    const w = this.w;
    if (l.life <= 0) {
      if (w.now < l.readyAt) return;
      l.img.setTint(0xffffff);
      return this.glow(l.x, l.y);
    }
    l.life -= dt;
    if (l.life <= 0) {
      l.bar.setVisible(false);
      w.fx.burst(l.bx, l.by, 0xbd6c4a, 12);
      return;
    }
    if (l.life < 2) l.bar.setAlpha(Math.sin(w.now * 24) > 0 ? 1 : 0.5);
    for (const e of w.inRadius(l.bx, l.by, LID.long)) {
      if (e.def.kind !== 'normal' || e.def.fly) continue;
      const [ex, ey] = [e.x - l.bx, e.y - l.by];
      const ox = l.hw + e.radius - Math.abs(ex);
      const oy = l.hh + e.radius - Math.abs(ey);
      if (ox <= 0 || oy <= 0) continue;
      if (ox < oy) e.x += (ex < 0 ? -1 : 1) * ox;
      else e.y += (ey < 0 ? -1 : 1) * oy;
    }
  }

  private updateCart(s: Site, c: Cart, dt: number): void {
    const w = this.w;
    if (!c.run) {
      const on = w.now >= c.readyAt;
      c.img.setTint(on ? 0xffffff : 0x8b9bb4);
      if (on) this.glow(c.x + c.dx * c.at, c.y + c.dy * c.at);
      return;
    }
    c.at = Phaser.Math.Clamp(c.at + c.run * CART.speed * dt, 0, RAIL_LEN);
    const [x, y] = [c.x + c.dx * c.at, c.y + c.dy * c.at];
    c.img.setPosition(x, y - 6 + (Math.floor(w.now * 20) % 2)).setFlipX(c.run < 0);
    for (const e of w.inRadius(x, y, CART.r)) {
      if (c.hit.has(e.id) || e.hideT > 0) continue;
      c.hit.add(e.id);
      const k = e.def.kind;
      w.interrupt(e, true);
      if (k !== 'prop' && !c.scored) {
        c.scored = true;
        w.flair('cart');
      }
      if (k === 'normal') {
        // กระเด็นออกข้างราง
        const side = (e.x - x) * c.dy + (e.y - y) * c.dx >= 0 ? 1 : -1;
        e.kx += c.dy * side * 260 + c.dx * c.run * 160;
        e.ky += c.dx * side * 260 + c.dy * c.run * 160;
      }
      w.rawDamage(e, e.maxHp * (k === 'prop' ? 1 : k !== 'normal' ? CART.boss : e.elite ? CART.elite : CART.pct), 'cart');
    }
    if (c.at > 0 && c.at < RAIL_LEN) return;
    c.run = 0;
    c.readyAt = w.now + CART.rest;
    this.rest.set(`c${s.cx},${s.cy}`, c.readyAt);
    w.fx.burst(x, y, 0xc0cbdc, 10);
    sfx('block');
  }
}
