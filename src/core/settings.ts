import type { Lang } from './types';

/** เรดาร์มุมขวาบน: ปิด / เล็ก / ใหญ่ */
export type RadarSize = 'off' | 'small' | 'large';

export interface Settings {
  volume: number; // 0..1
  shake: boolean;
  dmgNumbers: boolean;
  autoPause: boolean;
  radar: RadarSize;
  lang: Lang;
}

const KEY = 'gravenight_settings_v1';
const DEFAULTS: Settings = { volume: 0.6, shake: true, dmgNumbers: true, autoPause: true, radar: 'large', lang: 'th' };

function load(): Settings {
  try {
    return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>) };
  } catch {
    return { ...DEFAULTS };
  }
}

export const settings: Settings = load();

export function saveSettings(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* โหมดส่วนตัวบางเบราว์เซอร์เขียนไม่ได้ — ข้ามไป */
  }
}
