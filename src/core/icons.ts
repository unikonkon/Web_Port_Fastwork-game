import type Phaser from 'phaser';
import { SHEETS } from '../data/art';
import { FALLBACK_ICON, ICON_COLORS, ICONS, type IconDef } from '../data/icons';

const SIZE = 16;
const urls = new Map<string, string>();

/** ชื่อ texture ใน Phaser ของไอคอน (ใช้ใน HUD) */
export const iconKey = (id: string): string => (ICONS[id] ? `ic_${id}` : 'ic__none');

/** data URL ของไอคอน 16×16 (ใช้ใน UI ฝั่ง HTML) */
export const iconUrl = (id: string): string => urls.get(id) ?? urls.get('_none') ?? '';

function drawPx(c: CanvasRenderingContext2D, rows: string[], swap?: Record<string, string>): void {
  rows.forEach((row, y) => {
    if (import.meta.env.DEV && row.length !== SIZE) console.warn('[icons] แถวไม่ครบ 16 ช่อง:', row);
    for (let x = 0; x < Math.min(SIZE, row.length); x++) {
      const ch = swap?.[row[x]] ?? row[x];
      const col = ICON_COLORS[ch];
      if (!col) continue;
      c.fillStyle = col;
      c.fillRect(x, y, 1, 1);
    }
  });
}

/** สร้าง texture + data URL ของไอคอนทั้งหมด — เรียกครั้งเดียวจาก BootScene หลังโหลดชีตแล้ว */
export function buildIcons(scene: Phaser.Scene): void {
  const sheetKey = 'sheet_tinyDungeon';
  const sheet = scene.textures.exists(sheetKey) ? (scene.textures.get(sheetKey).getSourceImage() as HTMLImageElement) : null;
  const def = SHEETS.tinyDungeon;
  const cols = sheet ? Math.floor(sheet.width / def.frameWidth) : 1;

  const make = (id: string, icon: IconDef): void => {
    const key = `ic_${id}`;
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const tex = scene.textures.createCanvas(key, SIZE, SIZE);
    if (!tex) return;
    const c = tex.getContext();
    c.imageSmoothingEnabled = false;
    if (icon.frame !== undefined && sheet) {
      c.drawImage(sheet, (icon.frame % cols) * def.frameWidth, Math.floor(icon.frame / cols) * def.frameHeight, def.frameWidth, def.frameHeight, 0, 0, SIZE, SIZE);
    } else {
      drawPx(c, icon.px ?? FALLBACK_ICON, icon.swap);
    }
    tex.refresh();
    urls.set(id, tex.canvas.toDataURL());
  };

  make('_none', { px: FALLBACK_ICON });
  for (const [id, icon] of Object.entries(ICONS)) make(id, icon);
}
