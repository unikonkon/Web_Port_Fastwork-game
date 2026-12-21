import { hashStr, seededRng, todayKey } from '../core/rng';
import { CURSES } from './curses';
import { HEROES, type HeroId } from './heroes';

export interface DailyConfig {
  date: string;
  heroId: HeroId;
  tier: number;
  curses: string[];
  seed: number;
}

/** ด่านประจำวัน: ฮีโร่ ระดับ (1–3) และคำสาป 1–2 อย่าง กำหนดจากวันที่ — ทุกคนได้ชุดเดียวกัน */
export function dailyConfig(date = todayKey()): DailyConfig {
  const seed = hashStr(`gravenight:${date}`);
  const rng = seededRng(seed);
  const heroId = HEROES[Math.floor(rng() * HEROES.length)].id;
  const tier = 1 + Math.floor(rng() * 3);
  const pool = CURSES.map((c) => c.id as string);
  const curses: string[] = [];
  const n = 1 + Math.floor(rng() * 2);
  for (let i = 0; i < n; i++) curses.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return { date, heroId, tier, curses, seed };
}
