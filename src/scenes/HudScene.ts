import Phaser from 'phaser';
import { GAME_W, MAX_ITEM_SLOTS, MAX_SKILL_SLOTS, RUN_DURATION } from '../config';
import { ITEM_MAP } from '../data/items';
import { t } from '../i18n';
import type { GameScene } from './GameScene';

const FONT = 'Kanit, sans-serif';
const SLOT = 30;
const GAP = 4;

/** HUD ในเกม (วาดด้วย Phaser): แถบ EXP, เวลา, จำนวนกำจัด, ช่องสกิล/ไอเทม, แถบ HP บอส */
export class HudScene extends Phaser.Scene {
  private game_!: GameScene;
  private xpBar!: Phaser.GameObjects.Graphics;
  private slots!: Phaser.GameObjects.Graphics;
  private bossBar!: Phaser.GameObjects.Graphics;
  private timer!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private killText!: Phaser.GameObjects.Text;
  private coreText!: Phaser.GameObjects.Text;
  private bossText!: Phaser.GameObjects.Text;
  private debug?: Phaser.GameObjects.Text;
  private slotTexts: Phaser.GameObjects.Text[] = [];
  private sig = '';

  constructor() {
    super('Hud');
  }

  create(): void {
    this.game_ = this.scene.get('Game') as GameScene;
    this.sig = '';
    this.slotTexts = [];
    const txt = (x: number, y: number, size: number, color = '#ffffff') =>
      this.add.text(x, y, '', { fontFamily: FONT, fontSize: `${size}px`, fontStyle: '600', color, stroke: '#000000', strokeThickness: 4 });

    this.xpBar = this.add.graphics();
    this.slots = this.add.graphics();
    this.bossBar = this.add.graphics();
    this.timer = txt(GAME_W / 2, 18, 30).setOrigin(0.5, 0);
    this.levelText = txt(GAME_W - 12, 14, 16).setOrigin(1, 0);
    this.killText = txt(GAME_W - 70, 38, 16).setOrigin(1, 0);
    this.coreText = txt(12, 18 + (SLOT + GAP) * 2 + 4, 15, '#e9d4ff');
    this.bossText = txt(GAME_W / 2, 62, 16, '#ffd6d6').setOrigin(0.5, 0);
    for (let i = 0; i < MAX_SKILL_SLOTS + MAX_ITEM_SLOTS; i++) {
      this.slotTexts.push(this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '16px', color: '#ffffff' }).setOrigin(0.5));
    }
    if (import.meta.env.DEV) this.debug = txt(12, 690, 12, '#9ca3af');
  }

  update(): void {
    const g = this.game_;
    const run = g.run;
    if (!run) return;

    // แถบ EXP
    const xb = this.xpBar;
    xb.clear();
    xb.fillStyle(0x000000, 0.6).fillRect(0, 0, GAME_W, 10);
    xb.fillStyle(0x58b7ff).fillRect(0, 0, GAME_W * Math.min(1, run.xp / run.xpNext), 10);
    this.levelText.setText(t('lv', { n: run.level }));

    // เวลา (หลังครบ 10 นาทีแสดงเป็นสีแดง = ช่วงบอส)
    const tt = Math.floor(run.time);
    const mm = String(Math.floor(tt / 60)).padStart(2, '0');
    const ss = String(tt % 60).padStart(2, '0');
    this.timer.setText(`${mm}:${ss}`).setColor(run.time >= RUN_DURATION ? '#ff6b6b' : '#ffffff');
    this.killText.setText(`☠ ${run.kills}`);
    this.coreText.setText(run.cores > 0 ? `◈ ${t('coreTitle')} ×${run.cores}` : '');

    // ช่องสกิล/ไอเทม — วาดใหม่เฉพาะเมื่อมีการเปลี่ยนแปลง
    const sig = run.skills.map((s) => `${s.def.id}:${s.level}:${s.evolved}`).join('|') + '#' + run.items.join('|');
    if (sig !== this.sig) {
      this.sig = sig;
      this.drawSlots();
    }

    // แถบ HP บอส
    const bb = this.bossBar;
    bb.clear();
    const boss = g.bossTarget;
    if (boss && boss.alive) {
      const w = 520;
      const x = GAME_W / 2 - w / 2;
      bb.fillStyle(0x000000, 0.7).fillRect(x - 2, 84, w + 4, 12);
      bb.fillStyle(boss.def.kind === 'boss' ? 0xb46cff : 0xef4444).fillRect(x, 86, w * Math.max(0, boss.hp / boss.maxHp), 8);
      this.bossText.setText(t(boss.def.name));
    } else this.bossText.setText('');

    if (this.debug) this.debug.setText(`FPS ${Math.round(this.game.loop.actualFps)} • enemies ${g.enemyCount}`);
  }

  private drawSlots(): void {
    const run = this.game_.run;
    const g = this.slots;
    g.clear();
    const x0 = 12;
    const y0 = 18;
    let ti = 0;
    for (let i = 0; i < MAX_SKILL_SLOTS; i++) {
      const x = x0 + i * (SLOT + GAP);
      const s = run.skills[i];
      g.fillStyle(0x000000, 0.55).fillRoundedRect(x, y0, SLOT, SLOT, 5);
      const text = this.slotTexts[ti++];
      if (!s) {
        text.setText('');
        continue;
      }
      g.fillStyle(s.def.color, 0.35).fillRoundedRect(x + 2, y0 + 2, SLOT - 4, SLOT - 4, 4);
      if (s.evolved) g.lineStyle(2, 0xffd24a).strokeRoundedRect(x, y0, SLOT, SLOT, 5);
      text.setText(s.def.emoji).setPosition(x + SLOT / 2, y0 + SLOT / 2 - 2);
      for (let p = 0; p < 5; p++) {
        g.fillStyle(p < s.level ? 0xffffff : 0x444444).fillRect(x + 3 + p * 5, y0 + SLOT - 5, 4, 3);
      }
    }
    const y1 = y0 + SLOT + GAP;
    for (let i = 0; i < MAX_ITEM_SLOTS; i++) {
      const x = x0 + i * (SLOT + GAP);
      const id = run.items[i];
      g.fillStyle(0x000000, 0.55).fillRoundedRect(x, y1, SLOT, SLOT, 5);
      const text = this.slotTexts[ti++];
      if (!id) {
        text.setText('');
        continue;
      }
      const it = ITEM_MAP[id];
      if (it.tier === 2) g.lineStyle(2, 0xc084ff).strokeRoundedRect(x, y1, SLOT, SLOT, 5);
      text.setText(it.emoji).setPosition(x + SLOT / 2, y1 + SLOT / 2);
    }
  }
}
