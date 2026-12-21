import { BANISHES_PER_RUN, MAX_ITEM_SLOTS, MAX_SKILL_SLOTS, REROLLS_PER_RUN, SKILL_MAX_LEVEL } from '../config';
import type { Rng } from '../core/rng';
import type { Element, Stats } from '../core/types';
import type { CurseId } from '../data/curses';
import type { TierDef } from '../data/difficulty';
import { ELEMENT_IDS, RESO_NEED } from '../data/elements';
import { BASE_STATS, type HeroDef } from '../data/heroes';
import { BASE_ITEMS, holdsItem, ITEM_MAP, NO_FX, RECIPES, recipeFor, type ItemDef, type ItemFx } from '../data/items';
import { SKILL_MAP, SKILLS, type SkillDef, type SkillStats } from '../data/skills';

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

export interface RunOptions {
  curses?: readonly string[];
  /** ตัวสุ่มของการ์ด/หีบ (ด่านประจำวันใช้แบบมี seed) */
  rng?: Rng;
  /** ไอเทมนี้สุ่มเจอได้หรือไม่ (ยังไม่ปลดล็อก = ไม่ได้) */
  itemOk?: (it: ItemDef) => boolean;
}

/** โบนัสดาเมจจากการ์ด "พรแห่งความมืด" */
const MIGHT_STEP = 0.04;

/**
 * สถานะของรอบที่กำลังเล่น — logic ล้วน ไม่พึ่ง Phaser
 * (ฮีโร่, ค่าพลัง, เลเวล, สกิล, ไอเทม, การ์ดเลเวลอัป, ธาตุ, คำสาป)
 */
export class RunState {
  readonly hero: HeroDef;
  readonly tier: TierDef;
  readonly curses: ReadonlySet<string>;
  stats: Stats = { ...BASE_STATS };
  /** ผลพิเศษรวมจากไอเทมทุกชิ้น */
  fx: ItemFx = { ...NO_FX };
  /** ธาตุที่สั่นพ้องอยู่ (มีแหล่งธาตุเดียวกัน 2 อย่างขึ้นไป) */
  reso: Record<Element, boolean> = { fire: false, frost: false, shock: false, poison: false };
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
  // ── ตัวนับของรอบ (ใช้กับภารกิจและสรุปผล)
  readonly killsBy: Record<string, number> = {};
  dashes = 0;
  ults = 0;
  reactions = 0;
  altars = 0;
  mimics = 0;
  evos = 0;

  private readonly rng: Rng;
  private readonly itemOk: (it: ItemDef) => boolean;

  constructor(hero: HeroDef, tier: TierDef, opts: RunOptions = {}) {
    this.hero = hero;
    this.tier = tier;
    this.curses = new Set(opts.curses ?? []);
    this.rng = opts.rng ?? Math.random;
    this.itemOk = opts.itemOk ?? (() => true);
    if (this.cursed('blind')) this.rerolls = this.banishes = 0;
    this.addSkill(hero.startSkill);
    this.hp = this.stats.maxHp;
  }

  cursed(id: CurseId): boolean {
    return this.curses.has(id);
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

  /** ฟื้น HP (คำสาป "แผ่นดินแล้ง" = ฟื้นไม่ได้) — คืนค่าที่ฟื้นได้จริง */
  heal(amount: number): number {
    if (this.cursed('famine') || this.hp <= 0) return 0;
    const before = this.hp;
    this.hp = Math.min(this.stats.maxHp, this.hp + amount);
    return this.hp - before;
  }

  recompute(): void {
    const prevMax = this.stats.maxHp;
    const s: Stats = { ...BASE_STATS, ...this.hero.stats };
    const fx: ItemFx = { ...NO_FX };
    for (const id of this.items) {
      const it = ITEM_MAP[id];
      for (const k of Object.keys(it.mods) as (keyof Stats)[]) s[k] += it.mods[k] ?? 0;
      if (it.fx) {
        for (const k of Object.keys(it.fx) as (keyof ItemFx)[]) {
          // โล่: ใช้ตัวที่ชาร์จเร็วที่สุด, อย่างอื่นบวกรวม
          if (k === 'ward') fx.ward = fx.ward > 0 ? Math.min(fx.ward, it.fx.ward ?? 0) : (it.fx.ward ?? 0);
          else fx[k] += it.fx[k] ?? 0;
        }
      }
    }
    s.physDmg += this.might;
    s.magicDmg += this.might;
    s.cooldown = Math.max(0.35, s.cooldown);
    s.critChance = Math.min(1, s.critChance);
    if (this.cursed('frail')) s.maxHp = Math.round(s.maxHp * 0.7);
    if (this.cursed('famine')) s.regen = 0;
    this.stats = s;
    this.fx = fx;
    if (this.hp > 0 && s.maxHp > prevMax) this.hp += s.maxHp - prevMax;
    this.hp = Math.min(this.hp, s.maxHp);

    const src = this.elementSources();
    for (const el of ELEMENT_IDS) this.reso[el] = src[el] >= RESO_NEED;
  }

  /** จำนวนแหล่งธาตุแต่ละชนิด: สกิลที่มีธาตุ + ไอเทมที่ทำให้ติดพิษ */
  elementSources(): Record<Element, number> {
    const n: Record<Element, number> = { fire: 0, frost: 0, shock: 0, poison: 0 };
    for (const s of this.skills) if (s.def.element) n[s.def.element]++;
    if (this.fx.venom > 0) n.poison++;
    return n;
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
    this.recompute();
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

  /** ถือไอเทมคู่ปลุกพลังของสกิลนี้อยู่หรือไม่ */
  hasCatalyst(d: SkillDef): boolean {
    return holdsItem(this.items, d.catalyst);
  }

  /** สกิลที่เลเวลเต็มแล้วแต่ยังไม่ปลุกพลัง */
  evolvable(): OwnedSkill[] {
    return this.skills.filter((s) => s.level >= SKILL_MAX_LEVEL && !s.evolved);
  }

  /** ปลุกพลังสกิลที่เลเวลเต็มและมีไอเทมคู่ (ไม่ใช้แก่นวิญญาณ) — คืนสกิลที่เพิ่งปลุก */
  resonate(): OwnedSkill[] {
    const out = this.evolvable().filter((s) => this.hasCatalyst(s.def));
    for (const s of out) this.evolve(s);
    return out;
  }

  evolve(s: OwnedSkill): void {
    if (s.evolved) return;
    s.evolved = true;
    this.evos++;
  }

  private eligibleItems(): ItemDef[] {
    if (this.items.length >= MAX_ITEM_SLOTS) return [];
    return BASE_ITEMS.filter((i) => !this.itemHistory.has(i.id) && !this.banned.has(i.id) && this.itemOk(i));
  }

  /** ไอเทมนี้เข้าคู่กับของที่มี: ผสมได้ หรือเป็นไอเทมคู่ปลุกพลังของสกิลที่ถืออยู่ */
  private wanted(i: ItemDef): boolean {
    const r = recipeFor(i.id);
    if (r && this.items.includes(r.a === i.id ? r.b : r.a)) return true;
    return this.skills.some((s) => !s.evolved && s.def.catalyst === i.id);
  }

  /** ไอเทมจากหีบ: เอียงไปทางชิ้นที่เข้าคู่กับของที่มี */
  rollChestItem(rng: Rng = this.rng): string | null {
    const pool = this.eligibleItems();
    if (!pool.length) return null;
    const partners = pool.filter((i) => this.wanted(i));
    const from = partners.length && rng() < 0.5 ? partners : pool;
    return from[Math.floor(rng() * from.length)].id;
  }

  generateOffer(n = 3, rng: Rng = this.rng): Offer[] {
    const pool: { o: Offer; w: number }[] = [];
    for (const s of this.skills) {
      if (!s.evolved && s.level < SKILL_MAX_LEVEL) pool.push({ o: { kind: 'skill_up', id: s.def.id }, w: 3 });
    }
    if (this.skills.length < MAX_SKILL_SLOTS) {
      for (const d of SKILLS) {
        if (!this.getSkill(d.id) && !this.banned.has(d.id)) pool.push({ o: { kind: 'skill_new', id: d.id }, w: 1.6 });
      }
    }
    for (const i of this.eligibleItems()) pool.push({ o: { kind: 'item', id: i.id }, w: this.wanted(i) ? 2 : 1 });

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
    const fillers: Offer[] = [{ kind: 'might', id: 'might' }];
    if (!this.cursed('famine')) fillers.unshift({ kind: 'heal', id: 'heal' });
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
        this.heal(this.stats.maxHp * 0.3);
        return undefined;
      case 'might':
        this.might += MIGHT_STEP;
        this.recompute();
        return undefined;
    }
  }
}
