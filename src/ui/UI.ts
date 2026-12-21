import type Phaser from 'phaser';
import { BASE_MOVE_SPEED, BASE_PICKUP_RANGE, SKILL_MAX_LEVEL } from '../config';
import { bus } from '../core/events';
import { iconUrl } from '../core/icons';
import { touchInput } from '../core/input';
import {
  isHeroUnlocked,
  isTierUnlocked,
  masteryLevel,
  masteryProgress,
  modsUnlocked,
  ownedTitles,
  persist,
  questProgress,
  save,
  titleOf,
} from '../core/save';
import { saveSettings, settings } from '../core/settings';
import { sfx, unlockAudio } from '../core/sfx';
import type { Element, Lang } from '../core/types';
import { CURSE_MAP, curseBonus, CURSES, type CurseId } from '../data/curses';
import { dailyConfig } from '../data/daily';
import { getTier, TIERS } from '../data/difficulty';
import { ELEMENT_IDS, ELEMENTS, RESO_NEED } from '../data/elements';
import { BESTIARY_ORDER, BOSS_BY_THEME, ENEMIES } from '../data/enemies';
import { BASE_STATS, DASH, HERO_MAP, HEROES, HEX_MAX_STACKS, HEX_PER_STACK, type HeroDef, type HeroId } from '../data/heroes';
import { ITEM_MAP, recipeFor } from '../data/items';
import { QUESTS, type QuestDef } from '../data/quests';
import { BEHAVIOUR_INFO, SKILL_MAP, SKILLS, type SkillDef, type SkillStats } from '../data/skills';
import { THEMES } from '../data/themes';
import { getLang, setLang, t } from '../i18n';
import { STRINGS } from '../i18n/strings';
import type { GameInit, RunEndPayload } from '../scenes/GameScene';
import type { Actions } from '../systems/Actions';
import type { Offer, RunState } from '../systems/RunState';
import { esc, fmtTime, formatMods, formatSkillDiff, formatStats, statLabel } from './format';
import { SkillPreview } from './SkillPreview';

type Screen = 'loading' | 'menu' | 'hero' | 'tier' | 'mods' | 'daily' | 'records' | 'settings' | 'run' | 'levelup' | 'core' | 'pause' | 'result';
type RecTab = 'stats' | 'quests' | 'bestiary';
/** จอสัมผัส: ซ่อนป้ายปุ่มคีย์บอร์ด และใช้คำแนะนำแบบแตะจอ */
const TOUCH = window.matchMedia('(hover: none)').matches;

interface LevelUpPayload {
  offers: Offer[];
  rerolls: number;
  banishes: number;
  level: number;
}

/**
 * UI ฝั่ง HTML/CSS ที่ซ้อนบน canvas (ตัวเลือก 3B)
 * ภาษาไทยแสดงผลถูกต้อง ปรับขนาดตามจอได้ง่าย
 */
export class UI {
  private readonly root: HTMLElement;
  private readonly screenEl: HTMLElement;
  private readonly toasts: HTMLElement;
  private readonly pauseBtn: HTMLButtonElement;
  private screen: Screen = 'loading';
  private settingsReturn: Screen = 'menu';
  private hero: HeroId = 'aster';
  private lastRun: GameInit | null = null;
  private recTab: RecTab = 'stats';
  private readonly acts: HTMLElement;
  private readonly actDash: HTMLButtonElement;
  private readonly actUlt: HTMLButtonElement;
  private levelUp: LevelUpPayload | null = null;
  private banishMode = false;
  private coreOptions: string[] = [];
  private result: RunEndPayload | null = null;
  /** กันกดการ์ดโดยไม่ตั้งใจ (เช่นกำลังลากนิ้วเดินอยู่ตอนหน้าต่างเด้งขึ้น) */
  private modalShownAt = 0;
  /** หน้าเลือกฮีโร่: สกิล/เลเวลที่กำลังดูตัวอย่าง (เลเวล 6 = ร่างปลุกพลัง) */
  private pvSkill = HERO_MAP.aster.startSkill;
  private pvLevel = 1;
  private readonly preview: SkillPreview;

  constructor(private readonly game: Phaser.Game) {
    this.root = document.getElementById('ui')!;
    const actBtn = (id: string, key: string) =>
      `<button id="${id}" class="act" tabindex="-1"><img class="ic" alt=""><i class="cd"></i>${TOUCH ? '' : `<kbd>${key}</kbd>`}</button>`;
    this.root.innerHTML = `<div id="screen"></div><div id="toasts"></div><button id="pause-btn" class="icon-btn" data-act="pause" aria-label="pause" hidden></button><div id="acts" hidden>${actBtn('act-ult', 'E')}${actBtn('act-dash', 'Space')}</div>`;
    this.screenEl = this.root.querySelector('#screen')!;
    this.toasts = this.root.querySelector('#toasts')!;
    this.pauseBtn = this.root.querySelector('#pause-btn')!;
    this.acts = this.root.querySelector('#acts')!;
    this.actDash = this.root.querySelector('#act-dash')!;
    this.actUlt = this.root.querySelector('#act-ult')!;
    // ปุ่มพุ่งหลบ/ท่าไม้ตาย: ยิงตั้งแต่นิ้วแตะ (ไม่รอ click) และไม่รับโฟกัส — Space/Enter จะไม่ไปกดซ้ำ
    for (const [el, ev] of [[this.actDash, 'act:dash'], [this.actUlt, 'act:ult']] as const) {
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (this.screen === 'run') bus.emit(ev);
      });
    }
    window.setInterval(() => this.tickActs(), 80);
    this.preview = new SkillPreview(game);
    setLang(settings.lang);

    this.root.addEventListener('click', (ev) => this.onClick(ev));
    this.root.addEventListener('input', (ev) => this.onInput(ev));
    document.addEventListener('keydown', (ev) => this.onKey(ev));
    // เมาส์ชี้ตัวเลือกไหน ตัวชี้ (โฟกัส) ย้ายไปที่นั่น — ทั้งจอมีตัวชี้เดียวเสมอ
    this.root.addEventListener('pointerover', (ev) => {
      if (ev.pointerType !== 'mouse') return;
      const el = (ev.target as HTMLElement).closest<HTMLElement>('.list > button, .cmd > button, .cards > .card, .hero-tabs > .hero-tab');
      if (el && !el.hasAttribute('disabled') && document.activeElement !== el) el.focus({ preventScroll: true });
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && settings.autoPause && this.screen === 'run') this.openPause();
    });
    window.addEventListener('pointerdown', unlockAudio, { capture: true });
    this.initJoystick();

    bus.on('boot:ready', () => this.show('menu'));
    bus.on('ui:toast', (msg: string, kind = 'info') => this.toast(msg, kind));
    bus.on('ui:levelup', (p: LevelUpPayload) => {
      this.levelUp = p;
      this.banishMode = false;
      this.show('levelup');
    });
    bus.on('ui:core', (opts: string[]) => {
      this.coreOptions = opts;
      this.show('core');
    });
    bus.on('ui:runEnd', (p: RunEndPayload) => {
      this.result = p;
      this.toasts.replaceChildren(); // ข้อความเหตุการณ์ที่ค้างอยู่จะไม่ทับหัวข้อสรุปผล
      this.show('result');
    });
    this.render();
  }

  // ═══════════════════════════ navigation ═══════════════════════════
  private show(s: Screen): void {
    if ((s === 'levelup' || s === 'core') && this.screen !== s) this.modalShownAt = performance.now();
    this.screen = s;
    this.render();
  }

  private get run(): RunState | undefined {
    const g = this.game.scene.getScene('Game') as unknown as { run?: RunState } | null;
    return g?.run;
  }

  private startRun(cfg: GameInit): void {
    this.lastRun = cfg;
    this.result = null;
    this.game.scene.start('Game', cfg);
    const h = HERO_MAP[cfg.heroId];
    this.actDash.querySelector('img')!.src = iconUrl('dash');
    this.actDash.setAttribute('aria-label', t('dash'));
    this.actUlt.querySelector('img')!.src = iconUrl(`ult_${h.ability.id}`);
    this.actUlt.setAttribute('aria-label', t(h.ability.name));
    this.show('run');
  }

  /** รอบปกติจากหน้าเลือกระดับ: ใช้ตัวปรับรอบที่ตั้งไว้ (ถ้าปลดล็อกแล้ว) */
  private startTier(tier: number): void {
    const on = modsUnlocked();
    this.startRun({ heroId: this.hero, tier, mode: on && save.mods.endless ? 'endless' : 'normal', curses: on ? [...save.mods.curses] : [] });
  }

  private startDaily(): void {
    const d = dailyConfig();
    this.startRun({ heroId: d.heroId, tier: d.tier, mode: 'daily', curses: d.curses, seed: d.seed, dailyDate: d.date });
  }

  /** เติมระดับคูลดาวน์ลงปุ่มพุ่งหลบ/ท่าไม้ตาย (อ่านจาก GameScene ทุก 80 มิลลิวินาทีระหว่างเล่น) */
  private tickActs(): void {
    if (this.screen !== 'run') return;
    const a = (this.game.scene.getScene('Game') as unknown as { actions?: Actions } | null)?.actions;
    if (!a) return;
    const set = (el: HTMLElement, left: number, max: number) => {
      const f = max > 0 ? Math.min(1, left / max) : 0;
      el.style.setProperty('--cd', f.toFixed(3));
      el.classList.toggle('ready', f <= 0);
    };
    set(this.actDash, a.dashT, a.dashMax);
    set(this.actUlt, a.ultT, a.ultMax);
  }

  private openPause(): void {
    if (this.screen !== 'run') return;
    bus.emit('game:pause');
    this.show('pause');
  }

  private resume(): void {
    bus.emit('game:resume');
    this.show('run');
  }

  private quitToMenu(): void {
    bus.emit('game:quit');
    this.show('menu');
  }

  // ═══════════════════════════ input ═══════════════════════════
  private onClick(ev: MouseEvent): void {
    const el = (ev.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!el || el.hasAttribute('disabled')) return;
    const act = el.dataset.act!;
    const arg = el.dataset.arg ?? '';
    if ((act === 'card' || act === 'evolve') && performance.now() - this.modalShownAt < 350) return;
    sfx('click');
    switch (act) {
      case 'play':
        this.viewHero(isHeroUnlocked(HERO_MAP[this.hero]) ? this.hero : 'aster');
        return this.show('hero');
      case 'records': return this.show('records');
      case 'daily': return this.show('daily');
      case 'start-daily': return this.startDaily();
      case 'mods': return this.show('mods');
      case 'back-tier': return this.show('tier');
      case 'rec-tab':
        this.recTab = arg as RecTab;
        return this.render();
      case 'toggle-endless':
        save.mods.endless = !save.mods.endless;
        persist();
        return this.render();
      case 'toggle-curse': {
        const i = save.mods.curses.indexOf(arg);
        if (i >= 0) save.mods.curses.splice(i, 1);
        else save.mods.curses.push(arg);
        persist();
        return this.render();
      }
      case 'settings':
        this.settingsReturn = this.screen;
        return this.show('settings');
      case 'back-menu': return this.show('menu');
      case 'back-hero': return this.show('hero');
      case 'back-settings': return this.show(this.settingsReturn);
      case 'view-hero':
        this.viewHero(arg as HeroId);
        return this.render();
      case 'pv-skill':
        this.pvSkill = arg;
        this.pvLevel = 1;
        return this.render();
      case 'pv-level':
        this.pvLevel = Number(arg);
        return this.render();
      case 'pick-hero':
        if (!isHeroUnlocked(HERO_MAP[arg as HeroId])) return;
        this.hero = arg as HeroId;
        return this.show('tier');
      case 'pick-tier': return this.startTier(Number(arg));
      case 'card': {
        const i = Number(arg);
        if (this.banishMode) bus.emit('levelup:banish', i);
        else {
          this.levelUp = null;
          this.show('run');
          bus.emit('levelup:choose', i);
        }
        return;
      }
      case 'reroll': return void bus.emit('levelup:reroll');
      case 'banish':
        this.banishMode = !this.banishMode;
        return this.render();
      case 'evolve':
        this.show('run');
        bus.emit('core:choose', arg);
        return;
      case 'pause': return this.openPause();
      case 'resume': return this.resume();
      case 'quit': return this.quitToMenu();
      case 'retry':
        if (this.lastRun) this.startRun(this.lastRun);
        return;
      case 'next-tier':
        if (this.lastRun) this.startRun({ ...this.lastRun, tier: this.lastRun.tier + 1 });
        return;
      case 'result-menu': return this.quitToMenu();
      case 'toggle': {
        const k = arg as 'shake' | 'dmgNumbers' | 'autoPause';
        settings[k] = !settings[k];
        saveSettings();
        return this.render();
      }
      case 'lang':
        settings.lang = arg as Lang;
        setLang(settings.lang);
        saveSettings();
        return this.render();
      case 'equip-title':
        save.equippedTitle = /^\d+$/.test(arg) ? Number(arg) : arg;
        persist();
        return this.render();
      case 'toggle-skin':
        save.useSkin = !save.useSkin;
        persist();
        return this.render();
    }
  }

  private viewHero(id: HeroId): void {
    this.hero = id;
    this.pvSkill = HERO_MAP[id].startSkill;
    this.pvLevel = 1;
  }

  private onInput(ev: Event): void {
    const el = ev.target as HTMLInputElement;
    if (el.id === 'vol') {
      settings.volume = Number(el.value) / 100;
      saveSettings();
      const lab = this.root.querySelector('#vol-val');
      if (lab) lab.textContent = `${el.value}%`;
    }
  }

  private onKey(ev: KeyboardEvent): void {
    const k = ev.key;
    if (k === 'Escape' || k === 'p' || k === 'P') {
      if (this.screen === 'run') this.openPause();
      else if (this.screen === 'pause') this.resume();
      else if (this.screen === 'settings') this.show(this.settingsReturn);
      // หน้าที่มีปุ่ม "กลับ" (เลือกฮีโร่ / ระดับ / สถิติ): Esc = กลับ
      else if (k === 'Escape') this.screenEl.querySelector<HTMLElement>('.btn.back')?.click();
      return;
    }
    // Enter ที่กดค้างต้องไม่ไหลทะลุหลายหน้า (ทุกหน้าโฟกัสปุ่มหลักให้อัตโนมัติ)
    if (k === 'Enter' && ev.repeat) {
      ev.preventDefault();
      return;
    }
    const cur = document.activeElement as HTMLElement | null;
    const focused = cur && this.screenEl.contains(cur) ? cur : null;
    if (this.screen !== 'run' && k.startsWith('Arrow') && !(ev.target instanceof HTMLInputElement)) {
      ev.preventDefault();
      // ลูกศรเป็นปุ่มเดินด้วย: ปุ่มที่กดค้างมาจากตอนเล่น (หรือเพิ่งเด้งหน้าต่างขึ้นมา) ต้องไม่ทำให้ตัวชี้วิ่ง
      if (ev.repeat) return;
      if ((this.screen === 'levelup' || this.screen === 'core') && performance.now() - this.modalShownAt < 350) return;
      const rowsOf = (g: HTMLElement) => [...g.querySelectorAll<HTMLElement>(':scope > button:not([disabled])')];
      const vertical = k === 'ArrowUp' || k === 'ArrowDown';
      // ขึ้น/ลง = รายการแนวตั้ง, ซ้าย/ขวา = การ์ด แถบคำสั่ง และแท็บฮีโร่
      const all = [...this.screenEl.querySelectorAll<HTMLElement>(vertical ? '.list' : '.cards, .cmd, .hero-tabs')];
      if (vertical && !all.length && this.screenEl.querySelector('.hero-tabs')) {
        // หน้าที่ไม่มีรายการแนวตั้ง (เลือกฮีโร่): ขึ้น = แท็บฮีโร่ที่เลือกอยู่, ลง = ปุ่มหลักของหน้า
        // ปุ่มหลักเกาะขอบล่างจออยู่แล้ว จึงไม่ต้องเลื่อนจอตาม
        this.screenEl.querySelector<HTMLElement>(k === 'ArrowUp' ? '.hero-tab.on' : '[data-default]:not([disabled])')?.focus({ preventScroll: k === 'ArrowDown' });
        return;
      }
      // กลุ่มที่มีปุ่มเดียว (แถบยืนยันฮีโร่) ไม่มีที่ให้เลื่อน — ข้ามไปกลุ่มแรกของหน้าที่เลื่อนได้
      const own = focused ? all.find((g) => g.contains(focused) && rowsOf(g).length > 1) : undefined;
      const group = own ?? all.find((g) => rowsOf(g).length > 1) ?? all[0];
      if (!group) return;
      const rows = rowsOf(group);
      if (!rows.length) return;
      const i = focused ? rows.indexOf(focused) : -1;
      const d = k === 'ArrowDown' || k === 'ArrowRight' ? 1 : -1;
      (i < 0 ? (rows.find((b) => b.classList.contains('on')) ?? rows[0]) : rows[(i + d + rows.length) % rows.length]).focus();
      return;
    }
    // โฟกัสหลุดจากหน้าจอ (เช่นคลิกพื้นว่าง): Enter ยังต้องยิงตัวเลือกหลักที่ตัวชี้ค้างอยู่ — การ์ดแค่รับตัวชี้กลับ ไม่เลือกให้เอง
    if (k === 'Enter' && this.screen !== 'run' && !focused && !(cur instanceof HTMLButtonElement) && !(cur instanceof HTMLInputElement)) {
      const def = this.screenEl.querySelector<HTMLElement>('[data-default]:not([disabled])');
      const target = def ?? this.screenEl.querySelector<HTMLElement>('.cards > .card:not([disabled])');
      if (!target) return;
      ev.preventDefault();
      target.focus({ preventScroll: true });
      if (def) def.click();
      return;
    }
    if (this.screen === 'levelup' && ['1', '2', '3'].includes(k)) {
      (this.root.querySelector(`[data-act="card"][data-arg="${Number(k) - 1}"]`) as HTMLElement | null)?.click();
    } else if (this.screen === 'levelup' && (k === 'r' || k === 'R')) {
      (this.root.querySelector('[data-act="reroll"]') as HTMLElement | null)?.click();
    }
  }

  /** จอยสติ๊กลอย: แตะตรงไหนก็ได้บนจอแล้วลาก */
  private initJoystick(): void {
    const zone = document.getElementById('joy-zone')!;
    const base = document.getElementById('joy-base')!;
    const knob = document.getElementById('joy-knob')!;
    const MAX = 50;
    let id: number | null = null;
    let ox = 0;
    let oy = 0;
    zone.addEventListener('pointerdown', (e) => {
      if (id !== null) return;
      id = e.pointerId;
      ox = e.clientX;
      oy = e.clientY;
      zone.setPointerCapture(e.pointerId);
      base.style.left = `${ox}px`;
      base.style.top = `${oy}px`;
      base.classList.add('on');
      knob.style.transform = 'translate(-50%,-50%)';
      touchInput.active = true;
      touchInput.x = touchInput.y = 0;
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      let dx = e.clientX - ox;
      let dy = e.clientY - oy;
      const d = Math.hypot(dx, dy);
      if (d > MAX) {
        dx = (dx / d) * MAX;
        dy = (dy / d) * MAX;
      }
      knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      const dead = d < 6 ? 0 : 1;
      touchInput.x = (dx / MAX) * dead;
      touchInput.y = (dy / MAX) * dead;
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = null;
      base.classList.remove('on');
      touchInput.active = false;
      touchInput.x = touchInput.y = 0;
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
  }

  // ═══════════════════════════ toast ═══════════════════════════
  private toast(msg: string, kind: string): void {
    const el = document.createElement('div');
    el.className = `toast toast-${kind}`;
    el.textContent = msg;
    this.toasts.appendChild(el);
    while (this.toasts.children.length > 4) this.toasts.firstElementChild?.remove();
    setTimeout(() => el.classList.add('out'), 2400);
    setTimeout(() => el.remove(), 2900);
  }

  // ═══════════════════════════ render ═══════════════════════════
  private render(): void {
    const s = this.screen;
    const inRun = s === 'run';
    this.pauseBtn.hidden = !inRun;
    this.acts.hidden = !inRun;
    const zone = document.getElementById('joy-zone')!;
    zone.hidden = !inRun;
    if (!inRun) touchInput.active = false;
    document.body.dataset.screen = s;

    const html: Record<Screen, () => string> = {
      loading: () => `<div class="full center"><div class="loading"></div></div>`,
      menu: () => this.menuHtml(),
      hero: () => this.heroHtml(),
      tier: () => this.tierHtml(),
      mods: () => this.modsHtml(),
      daily: () => this.dailyHtml(),
      records: () => this.recordsHtml(),
      settings: () => this.settingsHtml(),
      run: () => '',
      levelup: () => this.levelUpHtml(),
      core: () => this.coreHtml(),
      pause: () => this.pauseHtml(),
      result: () => this.resultHtml(),
    };
    // รักษาตำแหน่งเลื่อนจอเมื่อ render หน้าเดิมซ้ำ (เช่นกดเปลี่ยนเลเวลในหน้าเลือกฮีโร่บนมือถือ)
    const same = this.renderedScreen === s;
    const scroll = same ? (this.screenEl.querySelector('.full')?.scrollTop ?? 0) : 0;
    // จำปุ่มที่โฟกัสอยู่ (ด้วย data-act + data-arg) เพราะ innerHTML จะทิ้งโฟกัส — สุ่มใหม่/ตัดทิ้งให้ตัวชี้กลับไปที่การ์ด
    const cur = same ? (document.activeElement as HTMLElement | null) : null;
    const act = cur && this.screenEl.contains(cur) ? cur.dataset.act : undefined;
    const keep =
      act && act !== 'reroll' && act !== 'banish'
        ? `button[data-act="${act}"]${cur!.dataset.arg !== undefined ? `[data-arg="${cur!.dataset.arg}"]` : ''}:not([disabled])`
        : '';
    this.screenEl.classList.toggle('enter', !same);
    this.screenEl.innerHTML = html[s]();
    this.renderedScreen = s;
    if (scroll) this.screenEl.querySelector('.full')?.scrollTo(0, scroll);
    // ตัวชี้สีเขียวคือโฟกัสจริงของคีย์บอร์ด: Enter ต้องยิงตัวเลือกที่ตัวชี้อยู่เสมอ
    const target =
      (keep && this.screenEl.querySelector<HTMLElement>(keep)) ||
      this.screenEl.querySelector<HTMLElement>('[data-default]:not([disabled]), .cards > .card:not([disabled])');
    target?.focus({ preventScroll: true });

    const cv = s === 'hero' ? this.screenEl.querySelector<HTMLCanvasElement>('#skill-preview') : null;
    if (cv) this.preview.mount(cv, { hero: HERO_MAP[this.hero], skill: SKILL_MAP[this.pvSkill], level: this.pvLevel });
    else this.preview.stop();
  }

  private renderedScreen: Screen | null = null;

  private heroImg(id: HeroId, cls = 'hero-img'): string {
    const src = this.game.textures.exists(`hero_${id}`) ? this.game.textures.getBase64(`hero_${id}`) : '';
    return src ? `<img class="${cls}" src="${src}" alt="">` : '';
  }

  /** ไอคอนพิกเซล 16×16 จาก data/icons.ts (ขยายเป็นจำนวนเต็มเท่าด้วย CSS, cls "s" = ขนาด 16px ในบรรทัด) */
  private icon(id: string, cls = ''): string {
    return `<img class="ic ${cls}" src="${iconUrl(id)}" alt="">`;
  }

  /** ไอคอนธาตุที่ยืนเดี่ยวโดยไม่มีข้อความกำกับ: ใส่ชื่อธาตุเป็น alt/title ให้อ่านได้ */
  private elIcon(el: Element): string {
    const name = esc(t(ELEMENTS[el].name));
    return `<img class="ic s" src="${iconUrl(el)}" alt="${name}" title="${name}">`;
  }

  /** เน้นค่าที่จะเปลี่ยน: ส่วนหลัง "→" หรือค่า +/− ท้ายบรรทัด */
  private hl(line: string): string {
    const s = esc(line);
    const arrow = s.lastIndexOf('→ ');
    if (arrow >= 0) return `${s.slice(0, arrow + 2)}<b class="gain">${s.slice(arrow + 2)}</b>`;
    return s.replace(/ ([+-]\S+)$/, ' <b class="gain">$1</b>');
  }

  /** แทน "→" ในข้อความ (ที่ escape แล้ว) ด้วยลูกศรพิกเซลแบบเดียวกับตัวชี้ */
  private ar(html: string): string {
    return html.replace(/→/g, '<i class="arr" role="img" aria-label="→"></i>');
  }

  /** จุดบอกเลเวลสกิล: เต็ม = มีแล้ว, เขียว = ที่จะได้จากการ์ดนี้, ช่องท้าย = ร่างปลุกพลัง */
  private pips(cur: number, next: number): string {
    let h = '';
    for (let i = 1; i <= SKILL_MAX_LEVEL; i++) h += `<i class="${i <= cur ? 'd' : i === next ? 'n' : ''}"></i>`;
    return `<span class="pips" aria-hidden="true">${h}<i class="s"></i></span>`;
  }

  /**
   * ฉากหลัง: สไปรต์ชุดเดียวกับในเกม วางบนพื้นสนาม (ตำแหน่งเป็น % ของจอ)
   * menu = ฉากเต็มครึ่งขวาของเมนูหลัก, side = แถบขวาของหน้าที่มีหน้าต่างชิดซ้าย (แสดงเฉพาะจอกว้าง)
   */
  private sceneHtml(kind: 'menu' | 'side' = 'menu', heroes: HeroId[] = ['aster', 'morrow', 'vex']): string {
    const spots: [number, number][] = kind === 'menu' ? [[58, 44], [70, 49], [82, 44]] : heroes.length === 1 ? [[78, 42]] : [[70, 40], [79, 47], [88, 40]];
    const items: [string, number, number][] =
      kind === 'menu'
        ? [['deco_tomb', 56, 14], ['deco_cross', 70, 8], ['deco_tomb', 86, 18], ['deco_cross', 90, 38], ['deco_bush', 62, 70], ['en_bat', 54, 80], ['en_skeleton', 74, 78], ['en_zombie', 90, 72]]
        : [['deco_tomb', 68, 17], ['deco_cross', 84, 13], ['deco_tomb', 91, 60], ['deco_bush', 73, 66], ['en_skeleton', 66, 78], ['en_bat', 83, 76], ['en_zombie', 92, 28]];
    heroes.forEach((id, i) => spots[i] && items.push([`hero_${id}`, ...spots[i]]));
    // ตัวละคร/ศัตรูขยับขึ้นลง 1 พิกเซลสไปรต์สลับจังหวะกัน (ของประดับไม่ขยับ)
    const img = (key: string, x: number, y: number, i: number) => {
      if (!this.game.textures.exists(key)) return '';
      const live = !key.startsWith('deco_');
      return `<img ${live ? 'class="bob"' : ''} style="--x:${x}%;--y:${y}%${live ? `;animation-delay:-${(i * 0.37).toFixed(2)}s` : ''}" src="${this.game.textures.getBase64(key)}" alt="">`;
    };
    // หมายเหตุ: ห้ามใส่คลาส "menu" ที่นี่ — จะชนกับ .menu (คอลัมน์เมนู) แล้วฉากหลุดจากตำแหน่ง absolute
    return `<div class="scene${kind === 'side' ? ' side' : ''}" aria-hidden="true">${items.map((it, i) => img(it[0], it[1], it[2], i)).join('')}</div>`;
  }

  private menuHtml(): string {
    const title = save.equippedTitle ? titleOf(save.equippedTitle) : undefined;
    const other = getLang() === 'th' ? STRINGS.gameTitle.en.toUpperCase() : STRINGS.gameTitle.th;
    return `<div class="full field">
      ${this.sceneHtml()}
      <div class="menu">
        <h1 class="logo">${t('gameTitle')}<small>${other}</small></h1>
        <p class="tagline">${t('gameSubtitle')}</p>
        ${title ? `<p class="title-badge">${this.icon('medal', 's')} ${esc(t(title))}</p>` : ''}
        <nav class="list win">
          <button class="pick primary" data-default data-act="play">${t('play')}</button>
          <button class="pick" data-act="daily">${t('daily')}</button>
          <button class="pick" data-act="records">${t('records')}</button>
          <button class="pick" data-act="settings">${t('settings')}</button>
        </nav>
        <p class="hint">${t(TOUCH ? 'howToTouch' : 'howToMove')}</p>
      </div>
    </div>`;
  }

  private heroHtml(): string {
    const h = HERO_MAP[this.hero];
    const ok = isHeroUnlocked(h);
    const tabs = HEROES.map((x) => {
      const on = x.id === h.id;
      const lock = !isHeroUnlocked(x);
      return `<button class="hero-tab win pick above ${on ? 'on' : ''} ${lock ? 'locked' : ''}" data-act="view-hero" data-arg="${x.id}" aria-pressed="${on}">
        ${this.heroImg(x.id, 'tab-img')}
        <span><b>${esc(t(x.name))} ${lock ? this.icon('lock', 's') : ''}</b><small>${esc(t(x.role))} · ${t('masteryLv', { n: masteryLevel(save.mastery[x.id] ?? 0) })}</small></span>
      </button>`;
    }).join('');
    return `<div class="full field col hero-screen">
      <header class="bar"><button class="btn small back" data-act="back-menu">${t('back')}</button><h2>${t('chooseHero')}</h2><span></span></header>
      <nav class="hero-tabs">${tabs}</nav>
      <div class="hero-detail">
        <section class="hd-col win">
          <div class="hd-head ${ok ? '' : 'locked'}">
            <div class="hero-portrait cell">${this.heroImg(h.id)}</div>
            <div>
              <h3 class="hd-name">${esc(t(h.name))}</h3>
              <p class="hd-role">${esc(t(h.role))}</p>
              <p class="hd-play">${esc(t(h.playstyle))}</p>
            </div>
          </div>
          <h4>${t('baseStats')}</h4>
          ${this.heroStatsHtml(h)}
          <h4>${t('passive')}: <span class="acc">${esc(t(h.passiveName))}</span></h4>
          <p class="hd-text">${esc(t(h.passiveDesc))}</p>
          <h4>${t('ability')}: <span class="acc">${this.icon(`ult_${h.ability.id}`, 's')} ${esc(t(h.ability.name))}</span></h4>
          <p class="hd-text">${esc(t(h.ability.desc))} (${t('abilityCd', { n: h.ability.cooldown })})</p>
          <p class="note">${this.icon('dash', 's')} ${t('dashNote', { n: DASH.cooldown })}</p>
          ${this.masteryHtml(h)}
          <h4>${t('howAttacks')}</h4>
          <p class="hd-text">${esc(this.attackLine(h))}</p>
          ${this.skillTableHtml(h)}
        </section>
        <section class="hd-col win">${this.skillPreviewHtml(h)}</section>
      </div>
      <div class="hero-confirm">
        ${
          ok
            ? `<div class="cmd"><button class="pick primary" data-default data-act="pick-hero" data-arg="${h.id}">${esc(t('selectHero', { name: t(h.name) }))}</button></div>`
            : `<p class="lock">${this.icon('lock', 's')} ${t('lockedHeroNote', { n: h.unlockTier })}</p>`
        }
      </div>
    </div>`;
  }

  private masteryHtml(h: HeroDef): string {
    const xp = save.mastery[h.id] ?? 0;
    const [have, need] = masteryProgress(xp);
    return `<div class="sbars"><div class="sbar"><span>${t('mastery')}</span><i><em class="up" style="width:${Math.round((have / need) * 100)}%"></em></i><b>Lv ${masteryLevel(xp)}</b></div></div>`;
  }

  /** ค่าพลังเริ่มต้นเป็นตัวเลข + แถบเทียบ (สีเขียว/แดง = ดีกว่า/แย่กว่าค่ากลาง) */
  private heroStatsHtml(h: HeroDef): string {
    const s = { ...BASE_STATS, ...h.stats };
    const bar = (label: string, val: number, base: number, max: number, unit = '') => {
      const cls = val > base ? 'up' : val < base ? 'down' : '';
      const diff = val !== base ? ` <small class="${cls}">(${val > base ? '+' : ''}${Math.round(val - base)})</small>` : '';
      return `<div class="sbar"><span>${label}</span><i><em class="${cls}" style="width:${Math.min(100, (val / max) * 100)}%"></em></i><b>${Math.round(val)}${unit}${diff}</b></div>`;
    };
    const row = (label: string, val: string, cls = '') => `<dt>${label}</dt><dd class="${cls}">${val}</dd>`;
    return `<div class="sbars">
        ${bar('HP', s.maxHp, BASE_STATS.maxHp, 120)}
        ${bar(t('statMove'), BASE_MOVE_SPEED * s.speed, BASE_MOVE_SPEED, 200)}
      </div>
      <dl class="stats compact two inset">
        ${row(statLabel('armor'), `${s.armor}`)}
        ${row(statLabel('regen'), `${s.regen}`)}
        ${row(statLabel('critChance'), `${Math.round(s.critChance * 100)}%`)}
        ${row(statLabel('critMult'), `×${s.critMult}`)}
        ${row(t('statPickup'), `${Math.round(BASE_PICKUP_RANGE * s.pickup)}`)}
        ${s.projectiles ? row(t('statBonusProj'), `+${s.projectiles}`, 'gain') : ''}
      </dl>`;
  }

  private attackLine(h: HeroDef): string {
    const d = SKILL_MAP[h.startSkill];
    const st = d.levels[0];
    const bonus = d.kind === 'projectile' ? h.stats.projectiles ?? 0 : 0;
    const type = ` (${t(d.dmgType === 'phys' ? 'dmgPhys' : 'dmgMagic')})`;
    const vars = { skill: t(d.name), cd: `${st.cooldown}`, n: st.count + bonus, dmg: st.damage, type };
    return `${t(d.kind === 'projectile' ? 'attackLine' : 'attackLineOther', vars)} — ${t(BEHAVIOUR_INFO[d.behaviour])}`;
  }

  /** จำนวนครั้ง/วิ โดยประมาณ สำหรับคอลัมน์ ดาเมจ/วิ≈ */
  private dpsOf(d: SkillDef, st: SkillStats, bonus: number): number {
    const n = st.count + bonus;
    if (d.behaviour === 'orbit') return (st.damage * n * st.speed) / (Math.PI * 2);
    if (d.behaviour === 'aura') return st.damage / st.cooldown;
    return (st.damage * n) / st.cooldown;
  }

  /** ตารางค่าสกิล Lv1–5 + ★ ของสกิลที่กำลังดู (กดแถวเพื่อดูตัวอย่างเลเวลนั้น) */
  private skillTableHtml(h: HeroDef): string {
    const d = SKILL_MAP[this.pvSkill] ?? SKILL_MAP[h.startSkill];
    const bonus = d.kind === 'projectile' ? h.stats.projectiles ?? 0 : 0;
    const rows = [...d.levels, d.evolved]
      .map((st, i) => {
        const lvl = i + 1;
        const evo = lvl > SKILL_MAX_LEVEL;
        const cnt = bonus ? `${st.count}<small class="up">+${bonus}</small>` : `${st.count}`;
        return `<tr class="${lvl === this.pvLevel ? 'on' : ''} ${evo ? 'evo' : ''}" data-act="pv-level" data-arg="${lvl}">
          <td>${evo ? this.icon('evo') : lvl}</td><td>${st.damage}</td><td>${+st.cooldown.toFixed(2)}s</td><td>${cnt}</td>
          <td>${st.pierce >= 999 ? '∞' : st.pierce}</td><td>${Math.round(st.area * 100)}%</td><td><b>${Math.round(this.dpsOf(d, st, bonus))}</b></td>
        </tr>`;
      })
      .join('');
    return `<h4>${t('skillLevels')}: <span class="acc">${this.icon(d.id, 's')} ${esc(t(d.name))}</span></h4>
      <table class="lv-table">
        <thead><tr><th>Lv</th><th>${t('stat_damage')}</th><th>${t('stat_cooldown')}</th><th>${t('stat_count')}</th><th>${t('stat_pierce')}</th><th>${t('stat_area')}</th><th>${t('dpsCol')}</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <p class="note">${this.icon('evo', 's')} ${t('evolvedNote')}</p>
      <p class="note">${t('dpsNote')}</p>`;
  }

  private skillPreviewHtml(h: HeroDef): string {
    const d = SKILL_MAP[this.pvSkill] ?? SKILL_MAP[h.startSkill];
    const bonus = d.kind === 'projectile' ? h.stats.projectiles ?? 0 : 0;
    const isStart = d.id === h.startSkill;
    const bonuses: string[] = [];
    if (bonus) bonuses.push(t('bonusMultishot', { name: t(h.passiveName) }));
    if (h.passive === 'hex' && d.dmgType === 'magic') bonuses.push(t('bonusHex', { name: t(h.passiveName) }));
    if (h.passive === 'hex' && d.dmgType === 'phys') bonuses.push(t('bonusHexPhys', { name: t(h.passiveName), n: Math.round(HEX_PER_STACK * HEX_MAX_STACKS * 100) }));
    if (h.passive === 'mark') bonuses.push(t('bonusMark', { name: t(h.passiveName) }));

    const lvTabs = [1, 2, 3, 4, 5, 6]
      .map((l) => `<button class="lv-tab ${l === this.pvLevel ? 'on' : ''} ${l > 5 ? 'evo' : ''}" data-act="pv-level" data-arg="${l}" aria-pressed="${l === this.pvLevel}">${l > 5 ? this.icon('evo') : `Lv ${l}`}</button>`)
      .join('');

    const others = SKILLS.map(
      (x) =>
        `<button class="sk-chip ${x.id === d.id ? 'on' : ''} ${x.id === h.startSkill ? 'start' : ''}" data-act="pv-skill" data-arg="${x.id}" title="${esc(t(x.name))}"><span class="cell">${this.icon(x.id)}</span><span>${esc(t(x.name))}</span></button>`,
    ).join('');

    const evo = this.pvLevel > SKILL_MAX_LEVEL;
    return `<div class="pv-head">
        <div class="ico cell">${this.icon(d.id)}</div>
        <div>
          <h3>${esc(t(evo ? d.evoName : d.name))} ${isStart ? `<span class="badge-start">${t('startBadge')}</span>` : ''}</h3>
          <p class="tag">${t(d.kind === 'projectile' ? 'projectileKind' : 'otherKind')} · ${this.icon(d.dmgType === 'phys' ? 'phys' : 'magic', 's')} ${t(d.dmgType === 'phys' ? 'dmgPhys' : 'dmgMagic')}</p>
        </div>
      </div>
      <p class="hd-text">${esc(t(evo ? d.evoDesc : d.desc))} — ${esc(t(BEHAVIOUR_INFO[d.behaviour]))}</p>
      ${d.element ? `<p class="note">${this.icon(d.element, 's')} ${esc(t('elementLine', { el: t(ELEMENTS[d.element].name), fx: t(ELEMENTS[d.element].effect) }))}</p>` : ''}
      <p class="note">${this.icon(d.catalyst, 's')} ${esc(t('catalystLine', { item: t(ITEM_MAP[d.catalyst].name) }))}</p>
      ${bonuses.length ? `<p class="hd-bonus">${t('heroBonus')}: ${bonuses.map((b) => this.ar(esc(b))).join(' · ')}</p>` : ''}
      <h4>${t('livePreview')}</h4>
      <canvas id="skill-preview" class="pv-canvas"></canvas>
      <div class="lv-tabs">${lvTabs}</div>
      <h4>${t('otherSkills')}</h4>
      <div class="sk-chips">${others}</div>`;
  }

  private tierHtml(): string {
    const top = Math.max(...TIERS.filter((tr) => isTierUnlocked(tr.tier)).map((tr) => tr.tier));
    const rows = TIERS.map((tr) => {
      const ok = isTierUnlocked(tr.tier);
      const cleared = save.highestCleared >= tr.tier;
      const reward = tr.reward?.title ? `${this.icon('medal', 's')} ${esc(t(tr.reward.title))}` : '';
      return `<button class="tier pick ${tr.tier === top ? 'primary' : ''}" ${tr.tier === top ? 'data-default' : ''} data-act="pick-tier" data-arg="${tr.tier}" aria-label="${t('tier', { n: tr.tier })}" ${ok ? '' : 'disabled'}>
        <span class="tier-no cell">${tr.tier}</span>
        <span class="tier-n">${esc(t(THEMES[tr.theme].name))} ${cleared ? this.icon('check', 's') : ''}</span>
        <span class="tier-mult">HP ×${tr.hp} · DMG ×${tr.dmg} · ${esc(t(ENEMIES[BOSS_BY_THEME[tr.theme]].name))}</span>
        <span class="tier-reward">${ok ? reward : `${this.icon('lock', 's')} ${t('unlockByTier', { n: tr.tier - 1 })}`}</span>
      </button>`;
    }).join('');
    const h = HERO_MAP[this.hero];
    return `<div class="full field col has-scene">
      ${this.sceneHtml('side', [this.hero])}
      <header class="bar"><button class="btn small back" data-act="back-hero">${t('back')}</button><h2>${t('chooseTier')}</h2><span class="bar-end">${
        modsUnlocked() ? `<button class="btn small ${this.modCount() ? 'toggle on' : ''}" data-act="mods">${this.icon('skull')}${t('modsCount', { n: this.modCount() })}</button>` : ''
      }<span class="chip win">${this.heroImg(h.id, 'chip-img')} ${esc(t(h.name))}</span></span></header>
      <div class="tiers list win">${rows}</div>
    </div>`;
  }

  private modCount(): number {
    return save.mods.curses.length + (save.mods.endless ? 1 : 0);
  }

  /** แถวเปิด/ปิดแบบรายการ: ช่องบุ๋มซ้ายมีเครื่องหมายถูกเมื่อเปิด */
  private checkRow(act: string, arg: string, on: boolean, name: string, desc: string, extra: string, first = false): string {
    return `<button class="tier pick ${extra ? '' : 'span'}" ${first ? 'data-default' : ''} data-act="${act}" data-arg="${arg}" role="switch" aria-checked="${on}">
      <span class="tier-no cell">${on ? this.icon('check') : ''}</span>
      <span class="tier-n">${esc(name)}</span>
      <span class="tier-mult">${esc(desc)}</span>
      ${extra ? `<span class="tier-reward">${esc(extra)}</span>` : ''}
    </button>`;
  }

  private modsHtml(): string {
    const m = save.mods;
    const bonus = Math.round(curseBonus(m.curses) * 100);
    const rows =
      this.checkRow('toggle-endless', '', m.endless, t('endless'), t('endlessDesc'), '', true) +
      CURSES.map((c) => this.checkRow('toggle-curse', c.id, m.curses.includes(c.id), t(c.name), t(c.desc), t('bonusMastery', { n: Math.round(c.bonus * 100) }))).join('');
    return `<div class="full field col has-scene">
      ${this.sceneHtml('side', [this.hero])}
      <header class="bar"><button class="btn small back" data-act="back-tier">${t('back')}</button><h2>${t('mods')}</h2><span class="chip win pad">${t('bonusMastery', { n: bonus })}</span></header>
      <div class="tiers list win">${rows}</div>
      <p class="hint">${t('modsHint')}</p>
    </div>`;
  }

  private curseNames(ids: readonly string[]): string {
    return ids.map((id) => t(CURSE_MAP[id as CurseId].name)).join(' · ');
  }

  private dailyHtml(): string {
    const d = dailyConfig();
    const h = HERO_MAP[d.heroId];
    const tr = getTier(d.tier);
    const mine = save.daily.date === d.date ? save.daily : { best: 0, tries: 0 };
    return `<div class="full field center has-scene">
      ${this.sceneHtml('side', [d.heroId])}
      <div class="panel win modal">
        <header class="bar"><button class="btn small back" data-act="back-menu">${t('back')}</button><h2>${t('daily')}</h2><span class="muted">${d.date}</span></header>
        <p class="hd-text">${t('dailyDesc')}</p>
        <dl class="stats inset">
          <dt>${t('heroLabel')}</dt><dd>${esc(t(h.name))}</dd>
          <dt>${t('theme')}</dt><dd>${t('tier', { n: d.tier })} · ${esc(t(THEMES[tr.theme].name))}</dd>
          <dt>${t('curses')}</dt><dd>${esc(this.curseNames(d.curses))}</dd>
          <dt>${t('dailyBest')}</dt><dd>${mine.best || '-'}</dd>
          <dt>${t('dailyTries')}</dt><dd>${mine.tries}</dd>
        </dl>
        <div class="cmd"><button class="pick primary" data-default data-act="start-daily">${t('startDaily')}</button></div>
      </div>
    </div>`;
  }

  private recordsHtml(): string {
    const tab = this.recTab;
    const tabs = (['stats', 'quests', 'bestiary'] as const)
      .map((k) => {
        const label = t(k === 'stats' ? 'tabStats' : k === 'quests' ? 'tabQuests' : 'tabBestiary');
        const n = k === 'quests' ? ` ${save.quests.length}/${QUESTS.length}` : '';
        return `<button class="pick ${k === tab ? 'on' : ''}" ${k === tab ? 'data-default' : ''} data-act="rec-tab" data-arg="${k}" aria-pressed="${k === tab}">${label}${n}</button>`;
      })
      .join('');
    const body = tab === 'stats' ? this.recStatsHtml() : tab === 'quests' ? this.questsHtml() : this.bestiaryHtml();
    return `<div class="full field col ${tab === 'bestiary' ? '' : 'has-scene'}">
      ${tab === 'bestiary' ? '' : this.sceneHtml('side', HEROES.filter((h) => isHeroUnlocked(h)).map((h) => h.id))}
      <header class="bar"><button class="btn small back" data-act="back-menu">${t('back')}</button><h2>${t('records')}</h2><span></span></header>
      <div class="panel win ${tab === 'bestiary' ? 'wide' : ''}">
        <nav class="cmd tabs">${tabs}</nav>
        ${body}
      </div>
    </div>`;
  }

  private recStatsHtml(): string {
    const owned = ownedTitles();
    const titles = owned.length
      ? owned
          .map((id) => {
            const name = titleOf(id);
            if (!name) return '';
            const on = save.equippedTitle === id;
            return `<li><span>${this.icon('medal')} ${esc(t(name))}</span> <button class="btn small" data-act="equip-title" data-arg="${id}" ${on ? 'disabled' : ''}>${on ? t('equipped') : t('equip')}</button></li>`;
          })
          .join('')
      : `<li class="muted">${t('none')}</li>`;
    const mastery = HEROES.map((h) => `<dt>${esc(t(h.name))}</dt><dd>${t('masteryLv', { n: masteryLevel(save.mastery[h.id] ?? 0) })}</dd>`).join('');
    return `<dl class="stats inset">
        <dt>${t('runs')}</dt><dd>${save.runs}</dd>
        <dt>${t('totalKills')}</dt><dd>${save.totalKills}</dd>
        <dt>${t('highestTier')}</dt><dd>${save.highestCleared || '-'}</dd>
        <dt>${t('endlessBest')}</dt><dd>${save.stats.endlessBest ? fmtTime(save.stats.endlessBest) : '-'}</dd>
        ${mastery}
      </dl>
      <h3>${t('titles')}</h3>
      <ul class="titles">${titles}</ul>
      ${save.skinUnlocked ? `<label class="row"><span>${t('spectralSkin')}</span><button class="btn small toggle ${save.useSkin ? 'on' : ''}" data-act="toggle-skin" aria-pressed="${save.useSkin}">${save.useSkin ? t('on') : t('off')}</button></label>` : ''}`;
  }

  private questReward(q: QuestDef): string {
    if (q.item) return t('rewardItem', { name: t(ITEM_MAP[q.item].name) });
    return q.title ? t('rewardTitle', { name: t(q.title) }) : '';
  }

  private questsHtml(): string {
    const rows = QUESTS.map((q) => {
      const done = save.quests.includes(q.id);
      const cur = questProgress(q);
      // เป้าที่เป็นเวลา (วินาที) แสดงเป็น นาที:วินาที
      const fmt = (n: number) => (q.id === 'endless' ? fmtTime(n) : `${Math.floor(n)}`);
      return `<li class="quest ${done ? 'done' : ''}">
        <span class="cell">${this.icon(done ? 'check' : (q.item ?? 'medal'))}</span>
        <span class="q-main"><b>${esc(t(q.name))}</b><small>${esc(t(q.desc))}</small></span>
        <span class="q-side"><b>${fmt(cur)} / ${fmt(q.goal)}</b><small>${esc(this.questReward(q))}</small></span>
      </li>`;
    }).join('');
    return `<ul class="quests">${rows}</ul>`;
  }

  private bestiaryHtml(): string {
    const cards = BESTIARY_ORDER.map((id) => {
      const d = ENEMIES[id];
      const n = save.bestiary[id] ?? 0;
      const src = this.game.textures.exists(d.texture) ? this.game.textures.getBase64(d.texture) : '';
      const img = src ? `<img src="${src}" alt="">` : '';
      if (!n) return `<li class="beast unknown"><span class="cell">${img}</span><span><b>???</b><small>${t('unknownFoe')}</small></span></li>`;
      return `<li class="beast"><span class="cell">${img}</span><span><b>${esc(t(d.name))}</b><small class="acc">${t(d.kind === 'warden' ? 'seenTimes' : 'slain', { n })}</small><small>${esc(t(d.tip))}</small></span></li>`;
    }).join('');
    return `<ul class="beasts">${cards}</ul>`;
  }

  private settingsHtml(): string {
    const tog = (k: 'shake' | 'dmgNumbers' | 'autoPause', label: string) =>
      `<div class="row"><span>${label}</span><button class="btn small toggle ${settings[k] ? 'on' : ''}" data-act="toggle" data-arg="${k}" aria-pressed="${settings[k]}">${settings[k] ? t('on') : t('off')}</button></div>`;
    const vol = Math.round(settings.volume * 100);
    const lang = getLang();
    // เปิดจากเมนูหลัก = อยู่บนพื้นสนามพร้อมฉาก, เปิดระหว่างเล่น = ทับเกมที่หยุดไว้
    const onField = this.settingsReturn !== 'pause';
    return `<div class="full ${onField ? 'field has-scene' : 'dim'} center">
      ${onField ? this.sceneHtml('side') : ''}
      <div class="panel win modal pop">
        <h2>${t('settings')}</h2>
        <div class="row"><span>${t('volume')}</span><span class="range"><input id="vol" type="range" min="0" max="100" value="${vol}" aria-label="${t('volume')}"><b id="vol-val">${vol}%</b></span></div>
        ${tog('shake', t('screenShake'))}
        ${tog('dmgNumbers', t('damageNumbers'))}
        ${tog('autoPause', t('autoPause'))}
        <div class="row"><span>${t('language')}</span><span>
          <button class="btn small toggle ${lang === 'th' ? 'on' : ''}" data-act="lang" data-arg="th" aria-pressed="${lang === 'th'}">ไทย</button>
          <button class="btn small toggle ${lang === 'en' ? 'on' : ''}" data-act="lang" data-arg="en" aria-pressed="${lang === 'en'}">English</button>
        </span></div>
        <div class="cmd"><button class="pick primary" data-default data-act="back-settings">${t('back')}</button></div>
      </div>
    </div>`;
  }

  private offerCard(o: Offer, i: number): string {
    const run = this.run;
    let icon = '';
    let name = '';
    let tag = '';
    let lines: string[] = [];
    let isNew = false;
    let cls = '';
    let pips = '';
    // lines = HTML ที่ escape แล้ว
    switch (o.kind) {
      case 'skill_new':
      case 'skill_up': {
        const d = SKILL_MAP[o.id];
        icon = this.icon(d.id);
        name = t(d.name);
        tag = `${t(d.kind === 'projectile' ? 'projectileKind' : 'otherKind')} · ${t(d.dmgType === 'phys' ? 'dmgPhys' : 'dmgMagic')}`;
        cls = 'c-skill';
        if (o.kind === 'skill_new') {
          isNew = true;
          lines = [esc(t(d.desc))];
          if (d.element) lines.push(this.elementLine(d.element, run));
          lines.push(this.catalystLine(d.catalyst, !!run?.hasCatalyst(d)));
          pips = this.pips(0, 1);
        } else {
          const cur = run?.getSkill(d.id)?.level ?? 1;
          tag = `${t('lv', { n: cur })} → ${cur + 1 >= SKILL_MAX_LEVEL ? t('lvMax') : t('lv', { n: cur + 1 })}`;
          lines = formatSkillDiff(d.levels[cur - 1], d.levels[cur]).map((l) => this.hl(l));
          // ใบที่ทำให้เลเวลเต็ม: บอกไอเทมคู่ที่จะปลุกพลังให้ทันที
          if (cur + 1 >= SKILL_MAX_LEVEL) lines.push(this.catalystLine(d.catalyst, !!run?.hasCatalyst(d)));
          pips = this.pips(cur, cur + 1);
        }
        break;
      }
      case 'item': {
        const it = ITEM_MAP[o.id];
        icon = this.icon(it.id);
        name = t(it.name);
        tag = t('item');
        cls = 'c-item';
        isNew = true;
        lines = formatMods(it.mods).map((l) => this.hl(l));
        if (it.desc) lines.push(esc(t(it.desc)));
        // ไอเทมคู่ของสกิลที่ถืออยู่: ถือไว้แล้วสกิลจะปลุกพลังเองเมื่อเลเวลเต็ม
        const pair = run?.skills.find((sk) => !sk.evolved && sk.def.catalyst === it.id);
        if (pair) lines.push(`<span class="recipe ready">${esc(t('catalystFor', { skill: t(pair.def.name) }))}</span>`);
        const r = recipeFor(it.id);
        if (r) {
          const partner = ITEM_MAP[r.a === it.id ? r.b : r.a];
          const owned = run?.items.includes(partner.id);
          lines.push(`<span class="recipe ${owned ? 'ready' : ''}">${esc(t('combinesWith', { a: t(partner.name), b: t(ITEM_MAP[r.result].name) }))}</span>`);
        }
        break;
      }
      case 'heal':
        icon = this.icon('heal');
        name = t('healOption');
        lines = [esc(t('healDesc'))];
        cls = 'c-misc';
        break;
      case 'might':
        icon = this.icon('might');
        name = t('mightOption');
        lines = [esc(t('mightDesc'))];
        cls = 'c-misc';
        break;
    }
    const canBanish = this.banishMode && (o.kind === 'skill_new' || o.kind === 'item');
    const disabled = this.banishMode && !canBanish;
    return `<button class="card offer win pick above pop ${cls} ${canBanish ? 'banishable' : ''}" data-act="card" data-arg="${i}" ${disabled ? 'disabled' : ''}>
      <span class="key" aria-hidden="true">${i + 1}</span>
      ${isNew ? `<span class="flag">${t('new')}</span>` : ''}
      <span class="ico cell">${icon}</span>
      <h3>${esc(name)}</h3>
      <p class="tag">${this.ar(esc(tag))}</p>
      <ul>${lines.map((l) => `<li>${this.ar(l)}</li>`).join('')}</ul>
      ${pips}
    </button>`;
  }

  private elementLine(el: Element, run: RunState | undefined): string {
    const e = ELEMENTS[el];
    // ใบนี้จะทำให้ธาตุสั่นพ้อง (มีแหล่งธาตุเดียวกันครบ) → เน้นเป็นสีพร้อมใช้
    const willReso = !!run && run.elementSources()[el] + 1 === RESO_NEED;
    const text = willReso ? `${t('resonance')}${t(e.name)}: ${t(e.resonance)}` : t('elementLine', { el: t(e.name), fx: t(e.effect) });
    return `<span class="elem ${willReso ? 'ready' : ''}">${this.icon(el, 's')} ${esc(text)}</span>`;
  }

  private catalystLine(itemId: string, owned: boolean): string {
    return `<span class="recipe ${owned ? 'ready' : ''}">${esc(t('catalystLine', { item: t(ITEM_MAP[itemId].name) }))}</span>`;
  }

  private levelUpHtml(): string {
    const p = this.levelUp;
    if (!p) return '';
    return `<div class="full dim center">
      <div class="levelup">
        <h2>${t('levelUp')}<small>${t('lv', { n: p.level })}</small></h2>
        <p class="sub">${this.banishMode ? t('banishHint') : t('chooseOne')}</p>
        <div class="cards">${p.offers.map((o, i) => this.offerCard(o, i)).join('')}</div>
        <div class="actions">
          <button class="btn small" data-act="reroll" ${p.rerolls > 0 && !this.banishMode ? '' : 'disabled'}>${this.icon('dice')}${t('reroll', { n: p.rerolls })}</button>
          <button class="btn small ${this.banishMode ? 'danger' : ''}" data-act="banish" ${p.banishes > 0 ? '' : 'disabled'}>${this.banishMode ? t('cancel') : `${this.icon('xmark')}${t('banishMode', { n: p.banishes })}`}</button>
        </div>
      </div>
    </div>`;
  }

  private coreHtml(): string {
    const cards = this.coreOptions
      .map((id) => {
        const d = SKILL_MAP[id];
        return `<button class="card offer win pick above pop c-evo" data-act="evolve" data-arg="${id}">
          <span class="ico cell">${this.icon(d.id)}</span>
          <h3>${esc(t(d.evoName))}</h3>
          <p class="tag">${esc(t(d.name))} ${this.ar('→')} ${this.icon('evo', 's')}</p>
          <ul><li>${esc(t(d.evoDesc))}</li>${formatSkillDiff(d.levels[SKILL_MAX_LEVEL - 1], d.evolved)
            .map((l) => `<li>${this.ar(this.hl(l))}</li>`)
            .join('')}</ul>
        </button>`;
      })
      .join('');
    return `<div class="full dim center">
      <div class="levelup">
        <h2>${this.icon('core')}${t('coreTitle')}</h2>
        <p class="sub">${t('coreDesc')}</p>
        <div class="cards">${cards}</div>
      </div>
    </div>`;
  }

  private pauseHtml(): string {
    const run = this.run;
    const skills = run
      ? run.skills
          .map(
            (s) =>
              `<li>${this.icon(s.def.id)} ${esc(t(s.evolved ? s.def.evoName : s.def.name))} <small>${s.evolved ? this.icon('evo', 's') : t('lv', { n: s.level })}</small>${s.def.element ? this.elIcon(s.def.element) : ''}</li>`,
          )
          .join('')
      : '';
    // ธาตุที่มีในบิลด์: จำนวนแหล่ง / จำนวนที่ต้องใช้เพื่อสั่นพ้อง
    const src = run?.elementSources();
    const elems = src
      ? ELEMENT_IDS.filter((el) => src[el] > 0)
          .map((el) => `<span class="${run!.reso[el] ? 'gain' : ''}">${this.elIcon(el)} ${Math.min(src[el], RESO_NEED)}/${RESO_NEED}</span>`)
          .join('')
      : '';
    const curses = run && run.curses.size ? `<p class="note">${this.icon('skull', 's')} ${esc(this.curseNames([...run.curses]))}</p>` : '';
    const items = run ? run.items.map((id) => `<li>${this.icon(id)} ${esc(t(ITEM_MAP[id].name))}</li>`).join('') : '';
    const stats = run
      ? formatStats(run.stats)
          .map((s) => {
            const i = s.lastIndexOf(' ');
            return `<dt>${esc(s.slice(0, i))}</dt><dd>${esc(s.slice(i + 1))}</dd>`;
          })
          .join('')
      : '';
    return `<div class="full dim center">
      <div class="panel win modal wide pop">
        <h2>${t('paused')}</h2>
        <div class="pause-grid">
          <div><h3>${t('skill')}</h3><ul class="plain">${skills}</ul>${elems ? `<p class="elems"><b>${t('resonance')}</b>${elems}</p>` : ''}</div>
          <div><h3>${t('item')}</h3><ul class="plain">${items || `<li class="muted">${t('none')}</li>`}</ul>${curses}</div>
          <div><h3>${t('stats')}</h3><dl class="stats compact inset">${stats}</dl></div>
        </div>
        <div class="cmd">
          <button class="pick primary" data-default data-act="resume">${t('resume')}</button>
          <button class="pick" data-act="settings">${t('settings')}</button>
          <button class="pick danger" data-act="quit">${t('quitRun')}</button>
        </div>
      </div>
    </div>`;
  }

  private resultHtml(): string {
    const r = this.result;
    if (!r) return '';
    const rw = r.rewards;
    const rewards: string[] = [];
    if (rw.newTier) rewards.push(t('unlockedTier', { n: rw.newTier }));
    if (rw.newTier === 2) rewards.push(t('unlockedMods'));
    for (const h of rw.heroes) rewards.push(t('unlockedHero', { name: t(h.name) }));
    for (const ti of rw.titles) rewards.push(t('unlockedTitle', { name: t(ti) }));
    if (rw.skin) rewards.push(t('unlockedSkin'));
    for (const q of rw.quests) rewards.push(`${t('questDone', { name: t(q.name) })} — ${this.questReward(q)}`);
    if (rw.masteryUp) rewards.push(t('masteryUp', { name: t(HERO_MAP[r.heroId].name), n: rw.masteryUp }));
    if (rw.dailyBest) rewards.push(t('newBest'));
    if (rw.endlessBest) rewards.push(t('newEndlessBest'));
    const canNext = r.victory && r.mode !== 'daily' && r.tier < TIERS.length && isTierUnlocked(r.tier + 1);
    // โหมดไม่สิ้นสุดจบด้วยการตายเสมอ: ถ้าล้มบอสได้แล้วถือว่าชนะ แต่หัวข้อบอกว่าคืนนี้จบลง
    const head = r.mode === 'endless' && r.victory ? 'endlessOver' : r.victory ? 'victory' : 'defeat';
    const mode = r.mode === 'endless' ? ` · ${t('endless')}` : r.mode === 'daily' ? ` · ${t('daily')}` : '';
    return `<div class="full dim center">
      <div class="panel win modal pop result ${r.victory ? 'won' : 'lose'}">
        <h2>${this.icon(r.victory ? 'trophy' : 'skull')}${t(head)}</h2>
        <p class="sub">${esc(t(HERO_MAP[r.heroId].name))} · ${t('tier', { n: r.tier })} · ${esc(t(THEMES[getTier(r.tier).theme].name))}${mode}</p>
        ${r.curses.length ? `<p class="note center-text">${this.icon('skull', 's')} ${esc(this.curseNames(r.curses))}</p>` : ''}
        <dl class="stats inset">
          <dt>${t('time')}</dt><dd>${fmtTime(r.time)}</dd>
          <dt>${t('kills')}</dt><dd>${r.kills}</dd>
          <dt>${t('level')}</dt><dd>${r.level}</dd>
          ${rw.score !== undefined ? `<dt>${t('score')}</dt><dd class="gain">${rw.score}</dd>` : ''}
          <dt>${t('mastery')}</dt><dd>+${rw.masteryGain}</dd>
        </dl>
        ${rewards.length ? `<h3>${t('rewards')}</h3><ul class="rewards">${rewards.map((x) => `<li>${this.icon('evo')} ${esc(x)}</li>`).join('')}</ul>` : ''}
        <div class="cmd">
          ${canNext ? `<button class="pick primary" data-default data-act="next-tier">${t('nextTier')}</button>` : ''}
          <button class="pick ${canNext ? '' : 'primary'}" ${canNext ? '' : 'data-default'} data-act="retry">${t('retry')}</button>
          <button class="pick" data-act="result-menu">${t('menu')}</button>
        </div>
      </div>
    </div>`;
  }
}
