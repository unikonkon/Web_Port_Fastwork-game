import type { Lang } from './types';

export interface Settings {
  volume: number; // 0..1
  shake: boolean;
  dmgNumbers: boolean;
  autoPause: boolean;
  lang: Lang;
}

const KEY = 'gravenight_settings_v1';
const DEFAULTS: Settings = { volume: 0.6, shake: true, dmgNumbers: true, autoPause: true, lang: 'th' };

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
