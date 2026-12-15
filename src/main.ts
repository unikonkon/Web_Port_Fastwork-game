import Phaser from 'phaser';
import { GAME_H, GAME_W } from './config';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { HudScene } from './scenes/HudScene';
import { UI } from './ui/UI';

/** รอฟอนต์ Kanit ก่อน (สูงสุด 2 วินาที) เพื่อให้ข้อความใน canvas ใช้ฟอนต์ถูกตัว */
async function waitFonts(): Promise<void> {
  try {
    await Promise.race([
      Promise.all(['400', '500', '600', '800'].map((w) => document.fonts.load(`${w} 16px Kanit`))),
      new Promise((r) => setTimeout(r, 2000)),
    ]);
  } catch {
    /* ใช้ฟอนต์สำรอง */
  }
}

async function boot(): Promise<void> {
  await waitFonts();
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: GAME_W,
    height: GAME_H,
    backgroundColor: '#0b0d10',
    pixelArt: true,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    input: { mouse: false, touch: false },
    render: { powerPreference: 'high-performance' },
    scene: [BootScene, GameScene, HudScene],
  });
  new UI(game);
  if (import.meta.env.DEV) (window as unknown as { game: Phaser.Game }).game = game;
}

void boot();
