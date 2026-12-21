import type { L, Stats } from '../core/types';
import type { SkillStats } from '../data/skills';
import { t } from '../i18n';

const STAT_LABEL: Record<keyof Stats, L> = {
  maxHp: { th: 'HP สูงสุด', en: 'Max HP' },
  regen: { th: 'ฟื้น HP/วิ', en: 'HP regen/s' },
  armor: { th: 'เกราะ', en: 'Armor' },
  speed: { th: 'ความเร็ว', en: 'Move speed' },
  physDmg: { th: 'ดาเมจกายภาพ', en: 'Physical dmg' },
  magicDmg: { th: 'ดาเมจเวท', en: 'Magic dmg' },
  cooldown: { th: 'คูลดาวน์', en: 'Cooldown' },
  area: { th: 'พื้นที่', en: 'Area' },
  projectiles: { th: 'กระสุน', en: 'Projectiles' },
  critChance: { th: 'โอกาสคริ', en: 'Crit chance' },
  critMult: { th: 'ดาเมจคริ', en: 'Crit damage' },
  pickup: { th: 'ระยะดูด', en: 'Pickup range' },
  xpGain: { th: 'EXP', en: 'XP gain' },
};

export const statLabel = (k: keyof Stats): string => t(STAT_LABEL[k]);

const PERCENT = new Set<keyof Stats>(['speed', 'physDmg', 'magicDmg', 'cooldown', 'area', 'critChance', 'critMult', 'pickup', 'xpGain']);

export function formatMods(mods: Partial<Stats>): string[] {
  return (Object.keys(mods) as (keyof Stats)[]).map((k) => {
    const v = mods[k] ?? 0;
    const num = PERCENT.has(k) ? `${Math.round(v * 100)}%` : `${+v.toFixed(1)}`;
    return `${t(STAT_LABEL[k])} ${v >= 0 ? '+' : ''}${num}`;
  });
}

export interface SkillDiffRow {
  text: string;
  /** ค่าหลังเปลี่ยนแย่ลง (ดาเมจลด / คูลดาวน์นานขึ้น ฯลฯ) — การกลายพันธุ์มีทั้งได้และเสีย */
  worse: boolean;
}

/** ส่วนต่างระหว่างค่าสกิล 2 ชุด เช่น "ดาเมจ 12 → 14" พร้อมบอกว่าดีขึ้นหรือแย่ลง */
export function skillDiffRows(a: SkillStats, b: SkillStats): SkillDiffRow[] {
  const out: SkillDiffRow[] = [];
  const row = (
    key: 'stat_damage' | 'stat_cooldown' | 'stat_count' | 'stat_area' | 'stat_pierce' | 'stat_speed',
    x: number,
    y: number,
    fmt = (n: number) => `${+n.toFixed(2)}`,
    lowerIsBetter = false,
  ) => {
    if (Math.abs(x - y) > 1e-6) out.push({ text: `${t(key)} ${fmt(x)} → ${fmt(y)}`, worse: lowerIsBetter ? y > x : y < x });
  };
  row('stat_damage', a.damage, b.damage);
  row('stat_cooldown', a.cooldown, b.cooldown, (n) => `${+n.toFixed(2)}s`, true);
  row('stat_count', a.count, b.count);
  row('stat_area', a.area, b.area, (n) => `${Math.round(n * 100)}%`);
  row('stat_pierce', a.pierce, b.pierce, (n) => (n >= 999 ? '∞' : `${n}`));
  row('stat_speed', a.speed, b.speed);
  return out;
}

/** ส่วนต่างระหว่าง 2 เลเวลของสกิล เช่น "ดาเมจ 12 → 14" */
export function formatSkillDiff(a: SkillStats, b: SkillStats): string[] {
  return skillDiffRows(a, b).map((r) => r.text);
}

export function fmtTime(sec: number): string {
  const s = Math.floor(sec);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** ค่าพลังปัจจุบันแบบอ่านง่าย (หน้าหยุดเกม) */
export function formatStats(s: Stats): string[] {
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  const L = (k: keyof Stats) => t(STAT_LABEL[k]);
  return [
    `${L('maxHp')} ${Math.round(s.maxHp)}`,
    `${L('regen')} ${+s.regen.toFixed(1)}`,
    `${L('armor')} ${s.armor}`,
    `${L('speed')} ${pct(s.speed)}`,
    `${L('physDmg')} ${pct(s.physDmg)}`,
    `${L('magicDmg')} ${pct(s.magicDmg)}`,
    `${L('cooldown')} ${pct(s.cooldown)}`,
    `${L('area')} ${pct(s.area)}`,
    `${L('projectiles')} +${s.projectiles}`,
    `${L('critChance')} ${pct(s.critChance)}`,
    `${L('critMult')} ×${+s.critMult.toFixed(2)}`,
    `${L('pickup')} ${pct(s.pickup)}`,
  ];
}
