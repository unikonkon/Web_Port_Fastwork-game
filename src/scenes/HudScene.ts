import Phaser from 'phaser';
import { GAME_H, GAME_W, STAGES } from '../config';
import { bus } from '../core/events';
import { iconKey } from '../core/icons';
import { ELEMENTS } from '../data/elements';
import { BOSS_TRAITS } from '../data/enemies';
import { HUNT_TOTAL } from '../data/hunt';
import { ITEM_MAP, TEMPO } from '../data/items';
import { FLAIR } from '../data/prowess';
import { fmtTime } from '../ui/format';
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
function metrics(u: number, cols = 6) {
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
    bossW: Math.min(BOSS_W, 2 * (GAME_W / 2 - (r(12) + cols * (slot + r(4)) + r(8)))),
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
  private gauges!: Phaser.GameObjects.Graphics;
  private timer!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private killText!: Phaser.GameObjects.Text;
  private killIcon!: Phaser.GameObjects.Image;
  private coreText!: Phaser.GameObjects.Text;
  private coreIcon!: Phaser.GameObjects.Image;
  private flairText!: Phaser.GameObjects.Text;
  private hpText!: Phaser.GameObjects.Text;
  private bossText!: Phaser.GameObjects.Text;
  private eventText!: Phaser.GameObjects.Text;
  private stageText!: Phaser.GameObjects.Text;
  private nextText!: Phaser.GameObjects.Text;
  private bossInfo!: Phaser.GameObjects.Text;
  private bountyText!: Phaser.GameObjects.Text;
  private ruleText!: Phaser.GameObjects.Text;
  private buffText!: Phaser.GameObjects.Text;
  private coinText!: Phaser.GameObjects.Text;
  private coinIcon!: Phaser.GameObjects.Image;
  private debug?: Phaser.GameObjects.Text;
  private slotIcons: Phaser.GameObjects.Image[] = [];
  private sig = '';
  /** ช่องสกิล / ไอเทมของรอบนี้ (เครื่องรางเปลี่ยนได้) */
  private cols: [skill: number, item: number] = [6, 6];
  private m = metrics(1);
  private killInset = 0;

  constructor() {
    super('Hud');
  }

  create(): void {
    this.game_ = this.scene.get('Game') as GameScene;
    this.slotIcons = [];
    const { run } = this.game_;
    this.cols = [run.maxSkillSlots, run.itemSlots];
    const txt = (color = INK) => this.add.text(0, 0, '', { fontFamily: FONT, fontStyle: '600', color, stroke: OUT });

    this.bars = this.add.graphics();
    this.slots = this.add.graphics();
    for (let i = 0; i < this.cols[0] + this.cols[1]; i++) this.slotIcons.push(this.add.image(0, 0, iconKey('')).setVisible(false));
    this.gauges = this.add.graphics();
    this.timer = txt().setOrigin(0.5, 0);
    this.levelText = txt().setOrigin(1, 0);
    this.killText = txt().setOrigin(1, 0.5);
    this.killIcon = this.add.image(0, 0, iconKey('skull'));
    this.coreText = txt('#feae34').setOrigin(0, 0.5);
    this.coreIcon = this.add.image(0, 0, iconKey('core')).setVisible(false);
    this.flairText = txt('#feae34').setOrigin(0, 0.5);
    this.hpText = txt().setOrigin(0, 0.5);
    this.bossText = txt('#ff706d').setOrigin(0.5, 0);
    this.eventText = txt('#feae34').setOrigin(0.5, 0);
    this.stageText = txt('#eaa56c').setOrigin(1, 0);
    this.nextText = txt('#c0cbdc').setOrigin(0, 0);
    this.bossInfo = txt('#c0cbdc').setOrigin(0.5, 0);
    this.bountyText = txt('#69ffd4').setOrigin(0.5, 0);
    this.ruleText = txt('#ff9a5a').setOrigin(0.5, 0);
    this.buffText = txt('#feae34').setOrigin(0, 1);
    this.coinText = txt('#feae34').setOrigin(1, 0.5);
    this.coinIcon = this.add.image(0, 0, iconKey('coin'));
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
    const m = (this.m = metrics(u, Math.max(...this.cols)));
    const { r } = m;

    const size = (o: Phaser.GameObjects.Text, px: number) => o.setFontSize(r(px)).setStroke(OUT, r(5));
    size(this.timer, 32).setPosition(GAME_W / 2, m.xpH + r(4));
    size(this.levelText, 20).setPosition(GAME_W - r(12), m.xpH + r(4));
    size(this.bossText, 18).setPosition(GAME_W / 2, m.xpH + r(48));
    size(this.eventText, 17).setX(GAME_W / 2);
    size(this.bountyText, 17).setX(GAME_W / 2);
    size(this.ruleText, 17).setX(GAME_W / 2);
    size(this.bossInfo, 15);
    // ด่านและเวลาก่อนบอสออก ขนาบสองข้างของนาฬิกา
    // (HUD ขยายบนจอเล็กจนแถวช่องสกิลยื่นมาถึง → ย้ายทั้งคู่ไปซ้อนสองบรรทัดทางขวาของนาฬิกา)
    const slotsRight = m.x0 + this.cols[0] * (m.slot + m.gap);
    if (GAME_W / 2 - r(62) - r(96) < slotsRight + r(8)) {
      size(this.stageText, 17).setOrigin(0, 0).setPosition(GAME_W / 2 + r(62), m.xpH + r(1));
      size(this.nextText, 17).setPosition(GAME_W / 2 + r(62), m.xpH + r(23));
    } else {
      size(this.stageText, 17).setOrigin(1, 0).setPosition(GAME_W / 2 - r(62), m.xpH + r(15));
      size(this.nextText, 17).setPosition(GAME_W / 2 + r(62), m.xpH + r(15));
    }

    // ปุ่มหยุดเกมเป็น HTML ที่มุมขวาบนของหน้าจอ: เว้นที่ให้เฉพาะเมื่อมันทับ canvas จริง (บนมือถือมันอยู่ในแถบดำข้างจอ)
    const pauseLeft = window.innerWidth - 56;
    this.killInset = rect.right > pauseLeft ? (rect.right - pauseLeft) / shown + r(8) : 0;
    size(this.killText, 18).setPosition(GAME_W - r(12) - this.killInset, m.xpH + r(46));
    this.killIcon.setScale(Math.round(u)).setY(this.killText.y);
    size(this.coinText, 18).setPosition(this.killText.x, this.killText.y + r(28));
    this.coinIcon.setScale(Math.round(u)).setY(this.coinText.y);
    // เรดาร์เป็นปุ่ม HTML (แตะเพื่อเปิดแผนที่): บอกที่ว่างใต้จำนวนเหรียญเป็นพิกเซลจอ
    bus.emit('hud:layout', { top: rect.top + (this.coinText.y + r(18)) * shown, right: window.innerWidth - rect.right + r(12) * shown, height: rect.height });
    size(this.buffText, 16).setPosition(m.x0, GAME_H - r(12) - m.hpH - r(8));

    const coreY = m.y1 + m.slot + r(18);
    size(this.coreText, 17).setPosition(m.x0 + r(24), coreY);
    this.coreIcon.setScale(Math.round(u)).setPosition(m.x0 + r(8), coreY);

    size(this.flairText, 17).setX(m.x0);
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

    // เวลา (สีแดง = บอสของด่านออกแล้ว) ซ้าย = ด่าน, ขวา = นับถอยหลังจนบอสออก
    // ล่าบอส: นาฬิกา = เวลาสู้รวม (สิ่งที่แข่งกัน), ซ้าย = บอสตัวที่เท่าไร
    const hunt = g.mode === 'hunt';
    this.timer.setText(fmtTime(hunt ? g.huntTime : run.time)).setColor(g.fight?.on || (g.bossUp && !g.cleared) ? '#ff706d' : INK);
    this.stageText.setText(
      hunt ? t('huntOf', { n: Math.min(g.huntN + 1, HUNT_TOTAL), max: HUNT_TOTAL }) : g.cleared ? t('endlessCycle', { n: g.endlessCycle }) : t('stageOf', { n: run.stage + 1, max: STAGES }),
    );
    this.nextText.setText(g.bossUp ? '' : t('bossIn', { t: fmtTime(Math.ceil(g.stageLeft)) }));
    this.killText.setText(String(run.kills));
    this.killIcon.setX(this.killText.x - this.killText.width - r(12));
    this.coinText.setText(String(run.coins));
    this.coinIcon.setX(this.coinText.x - this.coinText.width - r(12));
    // พรจากศาลเจ้า: ชื่อ + เวลาที่เหลือ เหนือแถบ HP
    const boons = [
      run.charm.cloak ? t('cloakNow', { n: Math.round(run.cloakBonus * 100) }) : '',
      run.omen ? `${t(run.omen.def.name)} (${t(run.omen.def.fx)}) ${Math.ceil(run.omen.t)}` : '',
      run.buff ? `${t(`shrine_${run.buff.id}` as 'shrine_fury')} ${Math.ceil(run.buff.t)}` : '',
    ];
    this.buffText.setText(boons.filter(Boolean).join('\n'));
    this.coreText.setText(run.cores > 0 ? `${t('coreTitle')} ×${run.cores}` : '');
    this.coreIcon.setVisible(run.cores > 0);
    this.drawFlair();

    // HP ของผู้เล่น (มุมล่างซ้าย) — แถบใต้ตัวละครใน GameScene ยังอยู่ เผื่อนิ้วโป้งบังบนมือถือ
    const maxHp = run.stats.maxHp;
    const hp = Math.max(0, Math.ceil(run.hp));
    const lowBlink = !CALM && hp / maxHp <= 0.35 && Math.floor(this.time.now / 160) % 2 === 0;
    this.bar(m.x0 + m.edge, GAME_H - r(12) - m.hpH, m.hpW, m.hpH, run.hp / maxHp, lowBlink ? C.redHi : C.red, C.redHi, r(24));
    // โล่เลือด (ขวดพกพา): แถบทองทับขอบบนของ HP
    if (run.guard > 0) this.bars.fillStyle(C.gold).fillRect(m.x0 + m.edge, GAME_H - r(12) - m.hpH, Math.round((m.hpW * run.guard) / maxHp), Math.max(3, Math.floor(m.hpH / 3)));
    this.hpText.setText(`HP ${hp} / ${Math.round(maxHp)}${run.guard >= 1 ? ` +${Math.round(run.guard)}` : ''}`);

    // ช่องสกิล/ไอเทม — วาดใหม่เฉพาะเมื่อมีการเปลี่ยนแปลง
    const sig = run.skills.map((s) => `${s.def.id}:${s.level}:${s.evolved}:${s.muts.length}`).join('|') + '#' + run.items.join('|') + '#' + run.skillSlots;
    if (sig !== this.sig) {
      this.sig = sig;
      this.drawSlots();
    }

    this.drawTempo();

    // แถบ HP บอส (บอสใหญ่ = ม่วง, มินิบอส = แดง)
    const boss = g.bossTarget;
    if (boss && boss.alive) {
      const big = boss.def.kind === 'boss';
      const y = this.bossText.y + r(30);
      this.bar(GAME_W / 2 - m.bossW / 2, y, m.bossW, r(10), boss.hp / boss.maxHp, big ? C.purple : C.red, big ? C.purpleHi : C.redHi, r(26));
      // เกจเสียหลัก: เขียว = แต้มที่ผู้เล่นทำได้, ทอง = บอสล้มอยู่ (ลดลงตามเวลาที่เหลือ)
      const gauge = g.fight?.on ? g.fight.gauge : null;
      if (gauge) this.bar(GAME_W / 2 - m.bossW / 2, y + r(10) + m.edge, m.bossW, r(5), gauge.f, gauge.down ? C.gold : gauge.fresh ? C.pale : C.teal, gauge.down ? C.gold : C.tealHi, m.bossW);
      const gate = gauge?.down ? t('staggered') : g.fight?.label;
      this.bossText.setText([t(boss.def.name), boss.trait && !gauge?.down ? t(BOSS_TRAITS[boss.trait].name) : '', gate].filter(Boolean).join(' · ')).setColor(gate ? '#fee761' : '#ff706d');
      // จุดอ่อน/ต้านทานธาตุของบอส ใต้แถบ HP
      const { weak, resist } = boss.def;
      const info = [weak ? `${t('weakTo')} ${t(ELEMENTS[weak].name)}` : '', resist ? `${t('resists')} ${t(ELEMENTS[resist].name)}` : ''].filter(Boolean).join(' · ');
      this.bossInfo.setText(info).setPosition(GAME_W / 2, y + r(gauge ? 23 : 16));
    } else {
      this.bossText.setText('');
      this.bossInfo.setText('');
    }

    // เหตุการณ์กลางรอบ (จันทร์เลือด / แท่นบูชา / พ่อค้า ฯลฯ) แล้วตามด้วยค่าหัว: ใต้นาฬิกา หรือใต้แถบบอสถ้ากำลังสู้บอส
    const label = g.vault?.label || (g.director?.label ?? '');
    // เป้าหมายด่านใช้บรรทัดเดียวกับค่าหัว (ด่านหนึ่งมีอย่างใดอย่างหนึ่ง)
    const bounty = g.objectives?.label || g.director?.bountyLabel || '';
    const rule = g.rules?.label ?? '';
    const top = this.bossText.y + (boss && boss.alive ? r(this.bossInfo.text ? 77 : 55) : 0);
    this.eventText.setText(label).setY(top);
    this.bountyText.setText(bounty).setY(top + (label ? r(26) : 0));
    this.ruleText.setText(rule).setY(top + (label ? r(26) : 0) + (bounty ? r(26) : 0));

    if (this.debug) this.debug.setText(`FPS ${Math.round(this.game.loop.actualFps)} · enemies ${g.enemyCount}`);
  }

  /** สายฝีมือ: ขั้นที่ได้ + ท่าล่าสุด, แถบทอง = แต้มถึงขั้นถัดไป, แถบซีด = เวลาก่อนสายหมด */
  private drawFlair(): void {
    const { flair: f, cores } = this.game_.run;
    const { r, x0, edge } = this.m;
    this.flairText.setVisible(f.t > 0);
    if (f.t <= 0) return;
    const y = this.coreIcon.y + (cores > 0 ? r(28) : 0);
    const rank = FLAIR.ranks[f.rank - 1]?.id;
    const last = f.recent[f.recent.length - 1];
    this.flairText.setText(`${rank ?? t('flair')} · ${t(`flair_${last}` as 'flair_dodge')}`).setY(y);
    const [from, to] = [FLAIR.ranks[f.rank - 1]?.at ?? 0, FLAIR.ranks[f.rank]?.at];
    const w = r(150);
    this.bar(x0 + edge, y + r(15), w, r(6), to ? (f.points - from) / (to - from) : 1, C.gold, 0xfee761, w);
    this.bar(x0 + edge, y + r(15) + r(6) + edge, w, r(3), f.t / FLAIR.hold, C.pale, C.pale, w);
  }

  /** ช่องหินบุ๋ม: ขอบนอก → พื้นใน → เงามุมบนซ้าย (ช่องว่างจางกว่าเพื่อไม่บังสนาม) */
  private slot(x: number, y: number, filled: boolean, edge: number, locked = false): void {
    const g = this.slots;
    const { slot, edge: e, r } = this.m;
    // ช่องที่ยังล็อก: จางกว่าช่องว่าง และมีไอคอนกุญแจ (วางใน drawSlots)
    g.fillStyle(edge, filled ? 1 : locked ? 0.4 : 0.7).fillRect(x, y, slot, slot);
    g.fillStyle(filled ? C.navy : C.deep, filled ? 1 : locked ? 0.35 : 0.6).fillRect(x + e, y + e, slot - e * 2, slot - e * 2);
    if (filled) {
      g.fillStyle(C.deep).fillRect(x + e, y + e, slot - e * 2, r(2));
      g.fillStyle(C.deep).fillRect(x + e, y + e, r(2), slot - e * 2);
    }
  }

  /** ไอเทมที่ขึ้นกับการเล่น: ขีดใต้ช่องบอกจังหวะ และกรอบเขียวเมื่อโบนัสทำงานอยู่ */
  private drawTempo(): void {
    const run = this.game_.run;
    const g = this.gauges;
    const { slot, gap, x0, y1, pipH, edge, r } = this.m;
    g.clear();
    if (run.tempoMax <= 0) return;
    const { calm, still, root, edge: edgeT } = run.tempo;
    for (let i = 0; i < run.items.length; i++) {
      const fx = ITEM_MAP[run.items[i]].fx;
      // ส่วนที่เติมแล้วของแต่ละขีด (0..1)
      let fill: number[];
      let on: boolean;
      if (fx?.flow) {
        fill = Array.from({ length: run.flowMax }, (_, n) => Phaser.Math.Clamp(calm / TEMPO.flowEvery - n, 0, 1));
        on = run.flowSteps > 0;
      } else if (fx?.edge) {
        fill = [edgeT / TEMPO.edgeTime];
        on = edgeT > 0;
      } else if (fx?.root) {
        on = root > 0;
        fill = [on ? 1 : still / TEMPO.rootAfter];
      } else continue;
      const x = x0 + i * (slot + gap);
      const y = y1 + slot + r(1);
      const pipGap = r(2);
      const w = (slot - pipGap * (fill.length - 1)) / fill.length;
      const e = Math.max(1, r(1));
      fill.forEach((f, n) => {
        const px = Math.round(x + n * (w + pipGap));
        const pw = Math.round(w);
        g.fillStyle(C.out).fillRect(px, y, pw, pipH + e * 2);
        g.fillStyle(C.navy).fillRect(px + e, y + e, pw - e * 2, pipH);
        // เขียว = โบนัสทำงานแล้ว, ซีด = กำลังสะสม
        if (f > 0) g.fillStyle(fx.flow ? (f >= 1 ? C.tealHi : C.pale) : on ? C.tealHi : C.pale).fillRect(px + e, y + e, Math.round((pw - e * 2) * f), pipH);
      });
      if (on) g.lineStyle(edge, C.tealHi).strokeRect(x + edge / 2, y1 + edge / 2, slot - edge, slot - edge);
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
    for (let i = 0; i < this.cols[0]; i++) {
      const x = x0 + i * (slot + gap);
      const s = run.skills[i];
      const img = this.slotIcons[n++];
      const locked = i >= run.skillSlots;
      this.slot(x, y0, !!s, s?.evolved ? C.gold : C.out, locked);
      img.setVisible(!!s || locked).setAlpha(s ? 1 : 0.5);
      if (!s) {
        if (locked) img.setTexture(iconKey('lock')).setPosition(x + slot / 2, y0 + slot / 2);
        continue;
      }
      img.setTexture(iconKey(s.def.id)).setPosition(x + slot / 2, y0 + slot / 2);
      for (let p = 0; p < 5; p++) {
        const px = x + p * (pipW + pipGap);
        g.fillStyle(C.out).fillRect(px, y0 + slot + pipEdge, pipW, pipH + pipEdge * 2);
        // ร่างปลุกพลัง = ทองทั้งแถว, จุดเลเวลที่เลือกการกลายพันธุ์แล้ว (Lv3 / Lv5) = เขียว
        const mut = (p === 2 && s.muts.some((x) => x.tier === 1)) || (p === 4 && s.muts.some((x) => x.tier === 2));
        g.fillStyle(s.evolved ? C.gold : p < s.level ? (mut ? C.teal : C.pale) : C.navy).fillRect(px + pipEdge, y0 + slot + pipEdge * 2, pipW - pipEdge * 2, pipH);
      }
    }
    for (let i = 0; i < this.cols[1]; i++) {
      const x = x0 + i * (slot + gap);
      const id = run.items[i];
      const img = this.slotIcons[n++];
      const tier = id ? ITEM_MAP[id].tier : 1;
      this.slot(x, y1, !!id, tier === 3 ? C.gold : tier === 2 ? C.purpleHi : C.out);
      img.setVisible(!!id);
      if (id) img.setTexture(iconKey(id)).setPosition(x + slot / 2, y1 + slot / 2);
    }
  }
}
