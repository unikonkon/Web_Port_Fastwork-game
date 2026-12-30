import type { AimMode, Binds, MoveMode } from './controls';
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
  // ── การควบคุม (core/controls.ts)
  move: MoveMode;
  aim: AimMode;
  /** ลูกศรบนพื้นบอกทางที่จะเดิน (เดินด้วยเมาส์) */
  moveArrow: boolean;
  binds: Binds;
}

const KEY = 'gravenight_settings_v1';
const DEFAULTS: Settings = {
  volume: 0.6, shake: true, dmgNumbers: true, autoPause: true, radar: 'large', lang: 'th',
  move: 'keys', aim: 'hold', moveArrow: true,
  binds: { dash: ['Space', 'Shift'], ult: ['KeyE', 'KeyQ'], hand: ['KeyR', ''], aim: ['KeyF', ''], map: ['KeyM', ''] },
};

function load(): Settings {
  const base = structuredClone(DEFAULTS);
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>;
    const s = { ...base, ...raw, binds: base.binds };
    // ปุ่มที่บันทึกไว้: รับเฉพาะคำสั่งที่รู้จักและครบ 2 ช่อง
    for (const a of Object.keys(base.binds) as (keyof Binds)[]) {
      const b = raw.binds?.[a];
      if (Array.isArray(b) && b.length === 2 && b.every((c) => typeof c === 'string')) s.binds[a] = [b[0], b[1]];
    }
    return s;
  } catch {
    return base;
  }
}

/** ปุ่มตั้งต้น */
export const defaultBinds = (): Binds => structuredClone(DEFAULTS.binds);

export const settings: Settings = load();

export function saveSettings(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* โหมดส่วนตัวบางเบราว์เซอร์เขียนไม่ได้ — ข้ามไป */
  }
}
