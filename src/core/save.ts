import { PACE } from '../config';
import { curseBonus } from '../data/curses';
import { getTier, TIERS } from '../data/difficulty';
import { HEROES, type HeroDef, type HeroId } from '../data/heroes';
import { FEATS, type FeatDef, type FeatRun } from '../data/feats';
import type { ItemDef } from '../data/items';
import { cleanLoadout, type Loadout } from '../data/loadout';
import { cleanOutfit, OUTFIT_MAP, type Outfit } from '../data/outfits';
import { QUEST_MAP, QUESTS, type QuestDef, type QuestView, type SaveStats } from '../data/quests';
import type { L } from './types';

export type RunMode = 'normal' | 'endless' | 'daily' | 'hunt';

/** สถิติโหมดล่าบอส: ล้มได้กี่ตัว และเวลาสู้รวม (วินาที) */
export interface HuntRecord {
  n: number;
  t: number;
}

/** ข้อมูลความคืบหน้าที่เก็บข้ามรอบ (localStorage) */
export interface SaveData {
  highestCleared: number;
  titles: number[]; // tier ที่ได้ฉายา
  /** เลข = ฉายาจากระดับ, ข้อความ = ฉายาจากภารกิจ (id ภารกิจ) */
  equippedTitle: number | string | null;
  skinUnlocked: boolean;
  useSkin: boolean;
  runs: number;
  totalKills: number;
  /** id ภารกิจที่สำเร็จแล้ว */
  quests: string[];
  /** id ศัตรู → จำนวนที่กำจัด (ผู้คุมวิญญาณ = จำนวนครั้งที่พบ) */
  bestiary: Record<string, number>;
  /** id ฮีโร่ → แต้มความชำนาญ */
  mastery: Record<string, number>;
  stats: SaveStats;
  daily: { date: string; best: number; tries: number };
  /** ระดับ → สถิติล่าบอสที่ดีที่สุด */
  hunt: Record<string, HuntRecord>;
  /** ตัวปรับรอบที่เลือกไว้ล่าสุด */
  mods: { endless: boolean; curses: string[] };
  /** id ฮีโร่ → ชุดเตรียมที่เลือกไว้ล่าสุด */
  loadout: Record<string, Partial<Loadout>>;
  /** id ความสำเร็จเฉพาะฮีโร่ที่ทำแล้ว (ปลดล็อกชุดสีและความสามารถติดตัวแบบที่สอง) */
  feats: string[];
  /** id ฮีโร่ → ชุดแต่งตัวที่ใส่อยู่ */
  outfit: Record<string, Partial<Outfit>>;
}

const KEY = 'gravenight_save_v1';
const STATS0: SaveStats = {
  dashes: 0, ults: 0, reactions: 0, altars: 0, mimics: 0, bestEvos: 0, bestCurseWin: 0, endlessBest: 0, dailyDays: 0, buys: 0, bounties: 0, pacts: 0, mutations: 0, huntBest: 0,
  interrupts: 0, breaks: 0, flawless: 0, sGrades: 0,
};
const DEFAULTS: SaveData = {
  highestCleared: 0,
  titles: [],
  equippedTitle: null,
  skinUnlocked: false,
  useSkin: false,
  runs: 0,
  totalKills: 0,
  quests: [],
  bestiary: {},
  mastery: {},
  stats: { ...STATS0 },
  daily: { date: '', best: 0, tries: 0 },
  hunt: {},
  mods: { endless: false, curses: [] },
  loadout: {},
  feats: [],
  outfit: {},
};

function load(): SaveData {
  let raw: Partial<SaveData> = {};
  try {
    raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<SaveData>;
  } catch {
    /* ใช้ค่าเริ่มต้น */
  }
  // เซฟรุ่นเก่าไม่มีฟิลด์ใหม่ — เติมค่าเริ่มต้นให้ครบทุกชั้น
  return {
    ...DEFAULTS,
    ...raw,
    titles: [...(raw.titles ?? [])],
    quests: [...(raw.quests ?? [])],
    bestiary: { ...(raw.bestiary ?? {}) },
    mastery: { ...(raw.mastery ?? {}) },
    stats: { ...STATS0, ...(raw.stats ?? {}) },
    daily: { ...DEFAULTS.daily, ...(raw.daily ?? {}) },
    hunt: { ...(raw.hunt ?? {}) },
    mods: { endless: !!raw.mods?.endless, curses: [...(raw.mods?.curses ?? [])] },
    loadout: { ...(raw.loadout ?? {}) },
    feats: [...(raw.feats ?? [])],
    outfit: { ...(raw.outfit ?? {}) },
  };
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

/** โหมดไม่สิ้นสุด คำสาป และโหมดล่าบอส เปิดให้ใช้หลังผ่านระดับ 1 */
export function modsUnlocked(): boolean {
  return save.highestCleared >= 1;
}

export function isItemUnlocked(it: ItemDef): boolean {
  return !it.quest || save.quests.includes(it.quest);
}

export function titleOf(id: number | string): L | undefined {
  return typeof id === 'number' ? getTier(id).reward?.title : QUEST_MAP[id]?.title;
}

/** ฉายาทั้งหมดที่มี (จากระดับ + จากภารกิจ) */
export function ownedTitles(): (number | string)[] {
  return [...save.titles, ...save.quests.filter((id) => QUEST_MAP[id]?.title)];
}

// ───────────────────────── ความชำนาญ ─────────────────────────
export const MASTERY_STEPS = [0, 120, 320, 700, 1400];

export function masteryLevel(xp: number): number {
  let lv = 1;
  for (let i = 1; i < MASTERY_STEPS.length; i++) if (xp >= MASTERY_STEPS[i]) lv = i + 1;
  return lv;
}

/** ความคืบหน้าในระดับปัจจุบัน: [แต้มที่มีในระดับนี้, แต้มที่ต้องใช้] (ระดับสูงสุดคืน [1, 1]) */
export function masteryProgress(xp: number): [number, number] {
  const lv = masteryLevel(xp);
  if (lv >= MASTERY_STEPS.length) return [1, 1];
  return [xp - MASTERY_STEPS[lv - 1], MASTERY_STEPS[lv] - MASTERY_STEPS[lv - 1]];
}

/** ชุดเตรียมของฮีโร่ที่ใช้ได้จริงตามระดับความชำนาญ */
export function loadoutOf(heroId: string): Loadout {
  return cleanLoadout(save.loadout[heroId], masteryLevel(save.mastery[heroId] ?? 0), save.feats.includes(`${heroId}_passive`));
}

/** ชุดแต่งตัวที่ฮีโร่ใส่อยู่ */
export function outfitOf(heroId: HeroId): Outfit {
  return cleanOutfit(heroId, save.outfit[heroId], masteryLevel(save.mastery[heroId] ?? 0), save.feats);
}

/** texture ของฮีโร่ตามชุดสีที่ใส่ (สร้างไว้ใน BootScene) */
export function heroTexture(heroId: HeroId): string {
  return `hero_${outfitOf(heroId).skin || heroId}`;
}

/** สีรอยตอนพุ่ง */
export function heroTrail(h: HeroDef): number {
  return OUTFIT_MAP[outfitOf(h.id).skin]?.trail ?? h.accent;
}

// ───────────────────────── ภารกิจ ─────────────────────────
export function questView(): QuestView {
  return {
    totalKills: save.totalKills,
    stats: save.stats,
    bestiary: save.bestiary,
    masteryTop: Math.max(1, ...Object.values(save.mastery).map(masteryLevel)),
  };
}

export function questProgress(q: QuestDef): number {
  return save.quests.includes(q.id) ? q.goal : Math.min(q.goal, q.value(questView()));
}

// ───────────────────────── บันทึกผลรอบ ─────────────────────────
export interface TierRewards {
  newTier?: number;
  heroes: HeroDef[];
  titles: L[];
  skin: boolean;
}

export interface RunRewards extends TierRewards {
  quests: QuestDef[];
  /** ความสำเร็จเฉพาะฮีโร่ที่เพิ่งทำได้ */
  feats: FeatDef[];
  masteryGain: number;
  /** ระดับความชำนาญใหม่ (ถ้าเพิ่งขึ้น) */
  masteryUp?: number;
  /** ด่านประจำวัน: คะแนนรอบนี้ / ทำลายสถิติของวันหรือไม่ */
  score?: number;
  dailyBest?: boolean;
  /** โหมดไม่สิ้นสุด: ทำลายสถิติเวลาหรือไม่ */
  endlessBest?: boolean;
  /** โหมดล่าบอส: ทำลายสถิติของระดับนี้หรือไม่ */
  huntBest?: boolean;
}

export interface RunSummary extends FeatRun {
  heroId: string;
  mode: RunMode;
  curses: string[];
  time: number;
  level: number;
  killsBy: Record<string, number>;
  dashes: number;
  ults: number;
  altars: number;
  mimics: number;
  evos: number;
  buys: number;
  bounties: number;
  pacts: number;
  mutations: number;
  /** ด่านประจำวัน: วันที่ของด่าน */
  dailyDate?: string;
  /** โหมดล่าบอส: ผลของรอบนี้ */
  hunt?: HuntRecord;
  /** รางวัลผ่านระดับที่บันทึกไปแล้วตอนล้มบอส (โหมดไม่สิ้นสุด) */
  cleared?: TierRewards;
}

/** บันทึกการผ่านระดับ แล้วคืนรางวัลที่เพิ่งปลดล็อก (เรียกซ้ำได้ ครั้งหลังจะไม่ได้อะไรเพิ่ม) */
export function clearTier(tier: number): TierRewards {
  const rewards: TierRewards = { heroes: [], titles: [], skin: false };
  if (tier > save.highestCleared && tier <= save.highestCleared + 1) {
    const before = save.highestCleared;
    save.highestCleared = tier;
    if (tier < TIERS.length) rewards.newTier = tier + 1;
    rewards.heroes = HEROES.filter((h) => h.unlockTier > before && h.unlockTier <= tier);
    const r = getTier(tier).reward;
    if (r?.title && !save.titles.includes(tier)) {
      save.titles.push(tier);
      rewards.titles.push(r.title);
      save.equippedTitle = tier;
    }
    if (r?.skin && !save.skinUnlocked) {
      save.skinUnlocked = true;
      rewards.skin = true;
    }
  }
  persist();
  return rewards;
}

export function dailyScore(s: Pick<RunSummary, 'kills' | 'time' | 'level' | 'victory' | 'curses'>): number {
  const base = s.kills + Math.floor(s.time) * 2 + s.level * 25 + (s.victory ? 1500 : 0);
  return Math.round(base * (1 + curseBonus(s.curses)));
}

/** บันทึกผลรอบ แล้วคืนรายการรางวัลที่เพิ่งปลดล็อก */
export function recordRun(s: RunSummary): RunRewards {
  save.runs += 1;
  save.totalKills += s.kills;
  // ด่านประจำวันใช้ฮีโร่/ระดับที่กำหนดให้ และโหมดล่าบอสไม่ใช่รอบเต็ม จึงไม่นับเป็นการผ่านระดับ
  const tierRw = s.cleared ?? (s.victory && s.mode !== 'daily' && s.mode !== 'hunt' ? clearTier(s.tier) : { heroes: [], titles: [], skin: false });
  const rewards: RunRewards = { ...tierRw, quests: [], feats: [], masteryGain: 0 };

  for (const [id, n] of Object.entries(s.killsBy)) save.bestiary[id] = (save.bestiary[id] ?? 0) + n;
  const st = save.stats;
  st.dashes += s.dashes;
  st.ults += s.ults;
  st.reactions += s.reactions;
  st.altars += s.altars;
  st.mimics += s.mimics;
  st.buys += s.buys;
  st.bounties += s.bounties;
  st.pacts += s.pacts;
  st.mutations += s.mutations;
  st.interrupts += s.interrupts;
  st.breaks += s.breaks;
  st.flawless += s.flawless;
  st.sGrades += s.sGrades;
  st.bestEvos = Math.max(st.bestEvos, s.evos);
  if (s.victory) st.bestCurseWin = Math.max(st.bestCurseWin, s.curses.length);
  if (s.mode === 'endless' && s.time > st.endlessBest) {
    st.endlessBest = s.time;
    rewards.endlessBest = true;
  }
  if (s.hunt) {
    st.huntBest = Math.max(st.huntBest, s.hunt.n);
    const old = save.hunt[s.tier];
    // ล้มได้มากกว่า หรือเท่ากันแต่เร็วกว่า
    if (s.hunt.n > 0 && (!old || s.hunt.n > old.n || (s.hunt.n === old.n && s.hunt.t < old.t))) {
      save.hunt[s.tier] = { ...s.hunt };
      rewards.huntBest = true;
    }
  }
  if (s.mode === 'daily' && s.dailyDate) {
    const score = dailyScore(s);
    rewards.score = score;
    if (save.daily.date !== s.dailyDate) {
      save.daily = { date: s.dailyDate, best: 0, tries: 0 };
      st.dailyDays += 1;
    }
    save.daily.tries += 1;
    if (score > save.daily.best) {
      save.daily.best = score;
      rewards.dailyBest = true;
    }
  }

  // ความชำนาญ: เวลา + จำนวนกำจัด + ชนะ คูณด้วยระดับความยากและคำสาป (เวลา/กำจัด × PACE: รอบสั้นลงแต่ได้ความชำนาญต่อรอบเท่าเดิม)
  const before = save.mastery[s.heroId] ?? 0;
  const gain = Math.round(((s.time / 6 + s.kills / 12) * PACE + (s.victory ? 100 : 0)) * (1 + 0.25 * (s.tier - 1)) * (1 + curseBonus(s.curses)));
  save.mastery[s.heroId] = before + gain;
  rewards.masteryGain = gain;
  if (masteryLevel(before + gain) > masteryLevel(before)) rewards.masteryUp = masteryLevel(before + gain);

  const view = questView();
  for (const q of QUESTS) {
    if (save.quests.includes(q.id) || q.value(view) < q.goal) continue;
    save.quests.push(q.id);
    rewards.quests.push(q);
  }
  for (const f of FEATS) {
    if (f.hero !== s.heroId || save.feats.includes(f.id) || !f.test(s)) continue;
    save.feats.push(f.id);
    rewards.feats.push(f);
  }
  persist();
  return rewards;
}
