import type { L, Lang } from '../core/types';
import { STRINGS, type StringKey } from './strings';

let lang: Lang = 'th';

export function setLang(l: Lang): void {
  lang = l;
  document.documentElement.lang = l;
}

export function getLang(): Lang {
  return lang;
}

/** แปลข้อความ: รับได้ทั้ง key ใน STRINGS หรืออ็อบเจกต์ {th, en} */
export function t(x: L | StringKey, vars?: Record<string, string | number>): string {
  const s = typeof x === 'string' ? STRINGS[x][lang] : x[lang];
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));
}
