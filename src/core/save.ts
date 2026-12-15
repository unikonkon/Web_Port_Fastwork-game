import { getTier, TIERS } from '../data/difficulty';
import { HEROES, type HeroDef } from '../data/heroes';
import type { L } from './types';

/** ข้อมูลความคืบหน้าที่เก็บข้ามรอบ (localStorage) */
export interface SaveData {
  highestCleared: number;
  titles: number[]; // tier ที่ได้ฉายา
  equippedTitle: number | null;
  skinUnlocked: boolean;
  useSkin: boolean;
  runs: number;
  totalKills: number;
}

const KEY = 'gravenight_save_v1';
const DEFAULTS: SaveData = { highestCleared: 0, titles: [], equippedTitle: null, skinUnlocked: false, useSkin: false, runs: 0, totalKills: 0 };

function load(): SaveData {
  try {
    return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<SaveData>) };
  } catch {
    return { ...DEFAULTS };
  }
}

export const save: SaveData = load();

export function persist(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    /* ignore */
  }
}

export function isHeroUnlocked(h: HeroDef): boolean {
  return save.highestCleared >= h.unlockTier;
}

export function isTierUnlocked(tier: number): boolean {
  return tier <= Math.min(TIERS.length, save.highestCleared + 1);
}

export function titleOf(tier: number): L | undefined {
  return getTier(tier).reward?.title;
}

export interface RunRewards {
  newTier?: number;
  heroes: HeroDef[];
  titles: L[];
  skin: boolean;
}

/** บันทึกผลรอบ แล้วคืนรายการรางวัลที่เพิ่งปลดล็อก */
export function recordRun(tier: number, victory: boolean, kills: number): RunRewards {
  save.runs += 1;
  save.totalKills += kills;
  const rewards: RunRewards = { heroes: [], titles: [], skin: false };

  if (victory && tier > save.highestCleared) {
    const before = save.highestCleared;
    save.highestCleared = tier;
    if (tier < TIERS.length) rewards.newTier = tier + 1;
    rewards.heroes = HEROES.filter((h) => h.unlockTier > before && h.unlockTier <= tier);
    for (let n = before + 1; n <= tier; n++) {
      const r = getTier(n).reward;
      if (r?.title && !save.titles.includes(n)) {
        save.titles.push(n);
        rewards.titles.push(r.title);
        save.equippedTitle = n;
      }
      if (r?.skin && !save.skinUnlocked) {
        save.skinUnlocked = true;
        rewards.skin = true;
      }
    }
  }
  persist();
  return rewards;
}
