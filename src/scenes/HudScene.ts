import Phaser from 'phaser';
import { GAME_H, GAME_W, MAX_ITEM_SLOTS, MAX_SKILL_SLOTS, RUN_DURATION } from '../config';
import { iconKey } from '../core/icons';
import { ITEM_MAP } from '../data/items';
import { t } from '../i18n';
import type { GameScene } from './GameScene';

const FONT = 'Kanit, sans-serif';

// สีชุดเดียวกับ src/ui/styles.css (ดึงจากชีตสไปรต์)
const C = {
  out: 0x3f2631,
  deep: 0x181425,
  navy: 0x262b44,
  pale: 0xc0cbdc,
  teal: 0x43e1b3,
  tealHi: 0x69ffd4,
  red: 0xe84537,
  redHi: 0xff706d,
  purple: 0x9b4ca3,
  purpleHi: 0xd176d0,
  gold: 0xfeae34,
};
const INK = '#f4efe6';
const OUT = '#3f2631';
const BOSS_W = 520;
/** ผู้เล่นที่ตั้งค่าลดการเคลื่อนไหว: ไม่กะพริบแถบ HP */
const CALM = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** ขนาดทุกชิ้นของ HUD ที่สเกล u (หน่วย = พิกเซลของ canvas 1280×720) */
function metrics(u: number) {
  const r = (n: number) => Math.round(n * u);
  const xpH = r(14);
  const slot = r(38); // ขอบ 3 + ช่องใน 32 = ไอคอน 16px ขยาย 2 เท่า (ที่ u = 1)
  const pipH = r(4);
  const y0 = xpH + r(10);
  return {
    u,
    r,
    xpH,
    edge: r(3),
    slot,
    gap: r(4),
    x0: r(12),
    y0,
    pipH,
    y1: y0 + slot + pipH + r(6),
    hpW: r(240),
    hpH: r(18),
    // ไอคอน 16px ขยายเป็นจำนวนเต็มเท่าที่ใส่ในช่องได้พอดี (พิกเซลไม่เบี้ยว)
    icon: Math.max(2, Math.floor((slot - r(3) * 2) / 16)),
    // แถบบอสอยู่กลางจอ: ห้ามกว้างจนทับช่องสกิล/ไอเทมทางซ้ายเมื่อ HUD ขยายบนจอเล็ก
    bossW: Math.min(BOSS_W, 2 * (GAME_W / 2 - (r(12) + Math.max(MAX_SKILL_SLOTS, MAX_ITEM_SLOTS) * (slot + r(4)) + r(8)))),
  };
}

/**
 * HUD ในเกม (วาดด้วย Phaser): แถบ EXP, เวลา, จำนวนกำจัด, ช่องสกิล/ไอเทม, HP, แถบ HP บอส
 *
 * canvas 1280×720 ถูกย่อให้พอดีจอ บนมือถือแนวนอนจะเหลือราว 0.54 เท่า HUD จึงขยายตัวเองสวนกลับ (u)
 * ให้ตัวเลขและช่องสกิลยังอ่านออกบนจอเล็ก
 */
export class HudScene extends Phaser.Scene {
  private game_!: GameScene;
  private bars!: Phaser.GameObjects.Graphics;
  private slots!: Phaser.GameObjects.Graphics;
  private timer!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private killText!: Phaser.GameObjects.Text;
  private killIcon!: Phaser.GameObjects.Image;
  private coreText!: Phaser.GameObjects.Text;
  private coreIcon!: Phaser.GameObjects.Image;
  private hpText!: Phaser.GameObjects.Text;
  private bossText!: Phaser.GameObjects.Text;
  private eventText!: Phaser.GameObjects.Text;
  private debug?: Phaser.GameObjects.Text;
  private slotIcons: Phaser.GameObjects.Image[] = [];
  private sig = '';
  private m = metrics(1);
  private killInset = 0;

  constructor() {
    super('Hud');
  }

  create(): void {
    this.game_ = this.scene.get('Game') as GameScene;
    this.slotIcons = [];
    const txt = (color = INK) => this.add.text(0, 0, '', { fontFamily: FONT, fontStyle: '600', color, stroke: OUT });

    this.bars = this.add.graphics();
    this.slots = this.add.graphics();
    for (let i = 0; i < MAX_SKILL_SLOTS + MAX_ITEM_SLOTS; i++) this.slotIcons.push(this.add.image(0, 0, iconKey('')).setVisible(false));
    this.timer = txt().setOrigin(0.5, 0);
    this.levelText = txt().setOrigin(1, 0);
    this.killText = txt().setOrigin(1, 0.5);
    this.killIcon = this.add.image(0, 0, iconKey('skull'));
    this.coreText = txt('#feae34').setOrigin(0, 0.5);
    this.coreIcon = this.add.image(0, 0, iconKey('core')).setVisible(false);
    this.hpText = txt().setOrigin(0, 0.5);
    this.bossText = txt('#ff706d').setOrigin(0.5, 0);
    this.eventText = txt('#feae34').setOrigin(0.5, 0);
    if (import.meta.env.DEV) {
      this.debug = this.add
        .text(GAME_W / 2, GAME_H - 10, '', { fontFamily: FONT, fontSize: '12px', color: '#8b9bb4', stroke: OUT, strokeThickness: 4 })
        .setOrigin(0.5, 1); // มุมขวาล่างเป็นที่ของปุ่มพุ่งหลบ/ท่าไม้ตาย (HTML)
    }

    this.layout();
    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.layout, this));
  }

  /** คำนวณสเกลจากขนาดที่ canvas ถูกแสดงจริง แล้วจัดวางทุกชิ้นใหม่ (เรียกตอนเริ่มและเมื่อจอเปลี่ยนขนาด) */
  private layout(): void {
    const rect = this.game.canvas.getBoundingClientRect();
    const shown = rect.width > 0 ? rect.width / GAME_W : 1; // พิกเซลจอต่อพิกเซล canvas
    const u = Phaser.Math.Clamp(Math.round((0.95 / shown) * 4) / 4, 1, 1.75);
    const m = (this.m = metrics(u));
    const { r } = m;

    const size = (o: Phaser.GameObjects.Text, px: number) => o.setFontSize(r(px)).setStroke(OUT, r(5));
    size(this.timer, 32).setPosition(GAME_W / 2, m.xpH + r(4));
    size(this.levelText, 20).setPosition(GAME_W - r(12), m.xpH + r(4));
    size(this.bossText, 18).setPosition(GAME_W / 2, m.xpH + r(48));
    size(this.eventText, 17).setX(GAME_W / 2);

    // ปุ่มหยุดเกมเป็น HTML ที่มุมขวาบนของหน้าจอ: เว้นที่ให้เฉพาะเมื่อมันทับ canvas จริง (บนมือถือมันอยู่ในแถบดำข้างจอ)
    const pauseLeft = window.innerWidth - 56;
    this.killInset = rect.right > pauseLeft ? (rect.right - pauseLeft) / shown + r(8) : 0;
    size(this.killText, 18).setPosition(GAME_W - r(12) - this.killInset, m.xpH + r(46));
    this.killIcon.setScale(Math.round(u)).setY(this.killText.y);

    const coreY = m.y1 + m.slot + r(18);
    size(this.coreText, 17).setPosition(m.x0 + r(24), coreY);
    this.coreIcon.setScale(Math.round(u)).setPosition(m.x0 + r(8), coreY);

    size(this.hpText, 18).setPosition(m.x0 + m.edge + m.hpW + r(12), GAME_H - r(12) - m.hpH / 2);
    for (const img of this.slotIcons) img.setScale(m.icon);
    this.sig = ''; // บังคับวาดช่องใหม่ด้วยขนาดใหม่
  }

  /** แถบแบ่งช่อง: ขอบสีเส้นสไปรต์ → พื้นมืด → สีเติม + ขอบสว่างด้านบน → ขีดคั่นทุก seg px */
  private bar(x: number, y: number, w: number, h: number, ratio: number, fill: number, hi: number, seg: number): void {
    const g = this.bars;
    const e = this.m.edge;
    const fw = Math.round(w * Phaser.Math.Clamp(ratio, 0, 1));
    g.fillStyle(C.out).fillRect(x - e, y - e, w + e * 2, h + e * 2);
    g.fillStyle(C.deep).fillRect(x, y, w, h);
    if (fw > 0) {
      g.fillStyle(fill).fillRect(x, y, fw, h);
      g.fillStyle(hi).fillRect(x, y, fw, Math.max(2, Math.floor(h / 4)));
    }
    g.fillStyle(C.out);
    for (let sx = seg; sx < w; sx += seg) g.fillRect(x + sx - 1, y, 2, h);
  }

  update(): void {
    const g = this.game_;
    const run = g.run;
    if (!run) return;
    const m = this.m;
    const { r } = m;
    this.bars.clear();

    // แถบ EXP เต็มความกว้างจอ
    this.bar(0, m.edge, GAME_W, m.xpH - m.edge * 2, run.xp / run.xpNext, C.teal, C.tealHi, r(32));
    this.levelText.setText(t('lv', { n: run.level }));

    // เวลา (หลังครบ 10 นาทีแสดงเป็นสีแดง = ช่วงบอส)
    const tt = Math.floor(run.time);
    const mm = String(Math.floor(tt / 60)).padStart(2, '0');
    const ss = String(tt % 60).padStart(2, '0');
    this.timer.setText(`${mm}:${ss}`).setColor(run.time >= RUN_DURATION && !g.cleared ? '#ff706d' : INK);
    this.killText.setText(String(run.kills));
    this.killIcon.setX(this.killText.x - this.killText.width - r(12));
    this.coreText.setText(run.cores > 0 ? `${t('coreTitle')} ×${run.cores}` : '');
    this.coreIcon.setVisible(run.cores > 0);

    // HP ของผู้เล่น (มุมล่างซ้าย) — แถบใต้ตัวละครใน GameScene ยังอยู่ เผื่อนิ้วโป้งบังบนมือถือ
    const maxHp = run.stats.maxHp;
    const hp = Math.max(0, Math.ceil(run.hp));
    const lowBlink = !CALM && hp / maxHp <= 0.35 && Math.floor(this.time.now / 160) % 2 === 0;
    this.bar(m.x0 + m.edge, GAME_H - r(12) - m.hpH, m.hpW, m.hpH, run.hp / maxHp, lowBlink ? C.redHi : C.red, C.redHi, r(24));
    this.hpText.setText(`HP ${hp} / ${Math.round(maxHp)}`);

    // ช่องสกิล/ไอเทม — วาดใหม่เฉพาะเมื่อมีการเปลี่ยนแปลง
    const sig = run.skills.map((s) => `${s.def.id}:${s.level}:${s.evolved}`).join('|') + '#' + run.items.join('|');
    if (sig !== this.sig) {
      this.sig = sig;
      this.drawSlots();
    }

    // แถบ HP บอส (บอสใหญ่ = ม่วง, มินิบอส = แดง)
    const boss = g.bossTarget;
    if (boss && boss.alive) {
      const big = boss.def.kind === 'boss';
      const y = this.bossText.y + r(30);
      this.bar(GAME_W / 2 - m.bossW / 2, y, m.bossW, r(10), boss.hp / boss.maxHp, big ? C.purple : C.red, big ? C.purpleHi : C.redHi, r(26));
      this.bossText.setText(t(boss.def.name));
    } else this.bossText.setText('');

    // เหตุการณ์กลางรอบ (จันทร์เลือด / แท่นบูชา / หีบเดินได้): ใต้นาฬิกา หรือใต้แถบบอสถ้ากำลังสู้บอส
    const label = g.director?.label ?? '';
    this.eventText.setText(label);
    if (label) this.eventText.setY(this.bossText.y + (boss && boss.alive ? r(48) : 0));

    if (this.debug) this.debug.setText(`FPS ${Math.round(this.game.loop.actualFps)} · enemies ${g.enemyCount}`);
  }

  /** ช่องหินบุ๋ม: ขอบนอก → พื้นใน → เงามุมบนซ้าย (ช่องว่างจางกว่าเพื่อไม่บังสนาม) */
  private slot(x: number, y: number, filled: boolean, edge: number): void {
    const g = this.slots;
    const { slot, edge: e, r } = this.m;
    g.fillStyle(edge, filled ? 1 : 0.7).fillRect(x, y, slot, slot);
    g.fillStyle(filled ? C.navy : C.deep, filled ? 1 : 0.6).fillRect(x + e, y + e, slot - e * 2, slot - e * 2);
    if (filled) {
      g.fillStyle(C.deep).fillRect(x + e, y + e, slot - e * 2, r(2));
      g.fillStyle(C.deep).fillRect(x + e, y + e, r(2), slot - e * 2);
    }
  }

  private drawSlots(): void {
    const run = this.game_.run;
    const g = this.slots;
    const { slot, gap, x0, y0, y1, pipH, r } = this.m;
    g.clear();
    let n = 0;
    // จุดเลเวล 5 จุดใต้ช่อง กว้างรวมเท่าช่องพอดี
    const pipGap = r(2);
    const pipW = Math.floor((slot - pipGap * 4) / 5);
    const pipEdge = Math.max(1, r(1));
    for (let i = 0; i < MAX_SKILL_SLOTS; i++) {
      const x = x0 + i * (slot + gap);
      const s = run.skills[i];
      const img = this.slotIcons[n++];
      this.slot(x, y0, !!s, s?.evolved ? C.gold : C.out);
      img.setVisible(!!s);
      if (!s) continue;
      img.setTexture(iconKey(s.def.id)).setPosition(x + slot / 2, y0 + slot / 2);
      for (let p = 0; p < 5; p++) {
        const px = x + p * (pipW + pipGap);
        g.fillStyle(C.out).fillRect(px, y0 + slot + pipEdge, pipW, pipH + pipEdge * 2);
        // ร่างปลุกพลัง = ทองทั้งแถว
        g.fillStyle(s.evolved ? C.gold : p < s.level ? C.pale : C.navy).fillRect(px + pipEdge, y0 + slot + pipEdge * 2, pipW - pipEdge * 2, pipH);
      }
    }
    for (let i = 0; i < MAX_ITEM_SLOTS; i++) {
      const x = x0 + i * (slot + gap);
      const id = run.items[i];
      const img = this.slotIcons[n++];
      this.slot(x, y1, !!id, id && ITEM_MAP[id].tier === 2 ? C.purpleHi : C.out);
      img.setVisible(!!id);
      if (id) img.setTexture(iconKey(id)).setPosition(x + slot / 2, y1 + slot / 2);
    }
  }
}
