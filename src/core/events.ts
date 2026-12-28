import Phaser from 'phaser';

/**
 * Event bus กลาง ใช้คุยกันระหว่าง Phaser (เกม/HUD) กับ HTML UI
 *
 * เกม → UI : 'ui:levelup', 'ui:core', 'ui:runEnd', 'ui:toast', 'boot:ready',
 *            'hud:layout' (HUD บอกตำแหน่งว่างใต้จำนวนเหรียญ ให้เรดาร์ไปวาง)
 * UI → เกม : 'levelup:choose', 'levelup:reroll', 'levelup:banish', 'core:choose',
 *            'game:pause', 'game:resume', 'game:quit'
 */
export const bus = new Phaser.Events.EventEmitter();
