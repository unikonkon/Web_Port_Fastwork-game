import { BANISHES_PER_RUN, MAX_ITEM_SLOTS, MAX_SKILL_SLOTS, REROLLS_PER_RUN, SKILL_MAX_LEVEL } from '../config';
import type { Stats } from '../core/types';
import { BASE_STATS, type HeroDef } from '../data/heroes';
import { BASE_ITEMS, ITEM_MAP, RECIPES, recipeFor, type ItemDef } from '../data/items';
import { SKILL_MAP, SKILLS, type SkillDef, type SkillStats } from '../data/skills';
import type { TierDef } from '../data/difficulty';

export interface OwnedSkill {
  def: SkillDef;
  level: number;
  evolved: boolean;
  timer: number;
}

export type OfferKind = 'skill_new' | 'skill_up' | 'item' | 'heal' | 'might';

export interface Offer {
  kind: OfferKind;
  id: string;
}

/** โบนัสดาเมจจากการ์ด "พรแห่งความมืด" */
const MIGHT_STEP = 0.04;

/**
 * สถานะของรอบที่กำลังเล่น — logic ล้วน ไม่พึ่ง Phaser
 * (ฮีโร่, ค่าพลัง, เลเวล, สกิล, ไอเทม, การ์ดเลเวลอัป)
 */
export class RunState {
  readonly hero: HeroDef;
  readonly tier: TierDef;
  stats: Stats = { ...BASE_STATS };
  hp = 0;
  level = 1;
  xp = 0;
  xpNext = RunState.xpFor(1);
  time = 0;
  kills = 0;
  readonly skills: OwnedSkill[] = [];
  readonly items: string[] = [];
  /** ไอเทมพื้นฐานที่เคยได้ในรอบนี้ (รวมที่ถูกผสมไปแล้ว) — จะไม่สุ่มซ้ำ */
  private readonly itemHistory = new Set<string>();
  cores = 0;
  rerolls = REROLLS_PER_RUN;
  banishes = BANISHES_PER_RUN;
  readonly banned = new Set<string>();
  might = 0;

  constructor(hero: HeroDef, tier: TierDef) {
    this.hero = hero;
    this.tier = tier;
    this.addSkill(hero.startSkill);
    this.recompute();
    this.hp = this.stats.maxHp;
  }

  static xpFor(level: number): number {
    const k = level - 1;
    return Math.round(5 + k * 6 + Math.pow(k, 1.6));
  }

  /** เพิ่ม EXP แล้วคืนจำนวนเลเวลที่ขึ้น */
  addXp(v: number): number {
    this.xp += v * this.stats.xpGain;
    let ups = 0;
    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext;
      this.level++;
      this.xpNext = RunState.xpFor(this.level);
      ups++;
    }
    return ups;
  }

  recompute(): void {
    const prevMax = this.stats.maxHp;
    const s: Stats = { ...BASE_STATS, ...this.hero.stats };
    for (const id of this.items) {
      const mods = ITEM_MAP[id].mods;
      for (const k of Object.keys(mods) as (keyof Stats)[]) s[k] += mods[k] ?? 0;
    }
    s.physDmg += this.might;
    s.magicDmg += this.might;
    s.cooldown = Math.max(0.35, s.cooldown);
    s.critChance = Math.min(1, s.critChance);
    this.stats = s;
    if (this.hp > 0 && s.maxHp > prevMax) this.hp += s.maxHp - prevMax;
    this.hp = Math.min(this.hp, s.maxHp);
  }

  skillStats(o: OwnedSkill): SkillStats {
    return o.evolved ? o.def.evolved : o.def.levels[o.level - 1];
  }

  getSkill(id: string): OwnedSkill | undefined {
    return this.skills.find((s) => s.def.id === id);
  }

  addSkill(id: string): OwnedSkill {
    const o: OwnedSkill = { def: SKILL_MAP[id], level: 1, evolved: false, timer: 0.3 };
    this.skills.push(o);
    return o;
  }

  /** ใส่ไอเทม แล้วผสมอัตโนมัติถ้ามีสูตรครบ — คืนไอเทมที่ผสมได้ (ถ้ามี) */
  addItem(id: string): ItemDef | undefined {
    this.items.push(id);
    this.itemHistory.add(id);
    let combined: ItemDef | undefined;
    for (const r of RECIPES) {
      if (this.items.includes(r.a) && this.items.includes(r.b)) {
        this.items.splice(this.items.indexOf(r.a), 1);
        this.items.splice(this.items.indexOf(r.b), 1);
        this.items.push(r.result);
        combined = ITEM_MAP[r.result];
      }
    }
    this.recompute();
    return combined;
  }

  /** สกิลที่เลเวลเต็มแล้วแต่ยังไม่ปลุกพลัง */
  evolvable(): OwnedSkill[] {
    return this.skills.filter((s) => s.level >= SKILL_MAX_LEVEL && !s.evolved);
  }

  private eligibleItems(): ItemDef[] {
    if (this.items.length >= MAX_ITEM_SLOTS) return [];
    return BASE_ITEMS.filter((i) => !this.itemHistory.has(i.id) && !this.banned.has(i.id));
  }

  /** ไอเทมจากหีบ: เอียงไปทางชิ้นที่ผสมกับของที่มีได้ */
  rollChestItem(rng = Math.random): string | null {
    const pool = this.eligibleItems();
    if (!pool.length) return null;
    const partners = pool.filter((i) => {
      const r = recipeFor(i.id);
      return r && this.items.includes(r.a === i.id ? r.b : r.a);
    });
    const from = partners.length && rng() < 0.5 ? partners : pool;
    return from[Math.floor(rng() * from.length)].id;
  }

  generateOffer(n = 3, rng = Math.random): Offer[] {
    const pool: { o: Offer; w: number }[] = [];
    for (const s of this.skills) {
      if (!s.evolved && s.level < SKILL_MAX_LEVEL) pool.push({ o: { kind: 'skill_up', id: s.def.id }, w: 3 });
    }
    if (this.skills.length < MAX_SKILL_SLOTS) {
      for (const d of SKILLS) {
        if (!this.getSkill(d.id) && !this.banned.has(d.id)) pool.push({ o: { kind: 'skill_new', id: d.id }, w: 1.6 });
      }
    }
    for (const i of this.eligibleItems()) {
      const r = recipeFor(i.id);
      const partnerOwned = r && this.items.includes(r.a === i.id ? r.b : r.a);
      pool.push({ o: { kind: 'item', id: i.id }, w: partnerOwned ? 2 : 1 });
    }

    const out: Offer[] = [];
    while (out.length < n && pool.length) {
      const total = pool.reduce((a, p) => a + p.w, 0);
      let r = rng() * total;
      let idx = 0;
      for (; idx < pool.length - 1; idx++) {
        r -= pool[idx].w;
        if (r <= 0) break;
      }
      out.push(pool[idx].o);
      pool.splice(idx, 1);
    }
    const fillers: Offer[] = [
      { kind: 'heal', id: 'heal' },
      { kind: 'might', id: 'might' },
    ];
    while (out.length < n && fillers.length) out.push(fillers.shift()!);
    return out;
  }

  /** ใช้การ์ดที่เลือก — คืนไอเทมที่ผสมได้ (ถ้ามี) */
  applyOffer(o: Offer): ItemDef | undefined {
    switch (o.kind) {
      case 'skill_new':
        this.addSkill(o.id);
        return undefined;
      case 'skill_up': {
        const s = this.getSkill(o.id);
        if (s) s.level = Math.min(SKILL_MAX_LEVEL, s.level + 1);
        return undefined;
      }
      case 'item':
        return this.addItem(o.id);
      case 'heal':
        this.hp = Math.min(this.stats.maxHp, this.hp + this.stats.maxHp * 0.3);
        return undefined;
      case 'might':
        this.might += MIGHT_STEP;
        this.recompute();
        return undefined;
    }
  }
}
