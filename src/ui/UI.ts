import type Phaser from 'phaser';
import { BASE_MOVE_SPEED, BASE_PICKUP_RANGE, SKILL_MAX_LEVEL } from '../config';
import { bus } from '../core/events';
import { touchInput } from '../core/input';
import { isHeroUnlocked, isTierUnlocked, persist, save, titleOf } from '../core/save';
import { saveSettings, settings } from '../core/settings';
import { sfx, unlockAudio } from '../core/sfx';
import type { Lang } from '../core/types';
import { ICON_FILES } from '../data/art';
import { getTier, TIERS } from '../data/difficulty';
import { BASE_STATS, HERO_MAP, HEROES, HEX_MAX_STACKS, HEX_PER_STACK, type HeroDef, type HeroId } from '../data/heroes';
import { ITEM_MAP, recipeFor } from '../data/items';
import { BEHAVIOUR_INFO, SKILL_MAP, SKILLS, type SkillDef, type SkillStats } from '../data/skills';
import { THEMES } from '../data/themes';
import { getLang, setLang, t } from '../i18n';
import type { RunEndPayload } from '../scenes/GameScene';
import type { Offer, RunState } from '../systems/RunState';
import { esc, fmtTime, formatMods, formatSkillDiff, formatStats, statLabel } from './format';
import { SkillPreview } from './SkillPreview';

type Screen = 'loading' | 'menu' | 'hero' | 'tier' | 'records' | 'settings' | 'run' | 'levelup' | 'core' | 'pause' | 'result';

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
  private lastRun: { hero: HeroId; tier: number } | null = null;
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
    this.root.innerHTML = `<div id="screen"></div><div id="toasts"></div><button id="pause-btn" class="icon-btn" data-act="pause" aria-label="pause" hidden>❚❚</button>`;
    this.screenEl = this.root.querySelector('#screen')!;
    this.toasts = this.root.querySelector('#toasts')!;
    this.pauseBtn = this.root.querySelector('#pause-btn')!;
    this.preview = new SkillPreview(game);
    setLang(settings.lang);

    this.root.addEventListener('click', (ev) => this.onClick(ev));
    this.root.addEventListener('input', (ev) => this.onInput(ev));
    document.addEventListener('keydown', (ev) => this.onKey(ev));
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

  private startRun(hero: HeroId, tier: number): void {
    this.lastRun = { hero, tier };
    this.result = null;
    this.game.scene.start('Game', { heroId: hero, tier });
    this.show('run');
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
      case 'pick-tier': return this.startRun(this.hero, Number(arg));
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
        if (this.lastRun) this.startRun(this.lastRun.hero, this.lastRun.tier);
        return;
      case 'next-tier':
        if (this.lastRun) this.startRun(this.lastRun.hero, this.lastRun.tier + 1);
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
        save.equippedTitle = Number(arg);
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
    const zone = document.getElementById('joy-zone')!;
    zone.hidden = !inRun;
    if (!inRun) touchInput.active = false;
    document.body.dataset.screen = s;

    const html: Record<Screen, () => string> = {
      loading: () => `<div class="full center"><div class="loading">…</div></div>`,
      menu: () => this.menuHtml(),
      hero: () => this.heroHtml(),
      tier: () => this.tierHtml(),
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
    this.screenEl.innerHTML = html[s]();
    this.renderedScreen = s;
    if (scroll) this.screenEl.querySelector('.full')?.scrollTo(0, scroll);

    const cv = s === 'hero' ? this.screenEl.querySelector<HTMLCanvasElement>('#skill-preview') : null;
    if (cv) this.preview.mount(cv, { hero: HERO_MAP[this.hero], skill: SKILL_MAP[this.pvSkill], level: this.pvLevel });
    else this.preview.stop();
  }

  private renderedScreen: Screen | null = null;

  private heroImg(id: HeroId, cls = 'hero-img'): string {
    const src = this.game.textures.exists(`hero_${id}`) ? this.game.textures.getBase64(`hero_${id}`) : '';
    return src ? `<img class="${cls}" src="${src}" alt="">` : '';
  }

  private icon(id: string, emoji: string): string {
    return ICON_FILES.has(id) ? `<img class="ico-img" src="assets/icons/${id}.svg" alt="">` : `<span class="ico-emoji">${emoji}</span>`;
  }

  private menuHtml(): string {
    const title = save.equippedTitle ? titleOf(save.equippedTitle) : undefined;
    return `<div class="full menu-bg center">
      <div class="menu">
        <h1 class="logo">${t('gameTitle')}</h1>
        <p class="sub">${t('gameSubtitle')}</p>
        ${title ? `<p class="title-badge">🏅 ${esc(t(title))}</p>` : ''}
        <div class="stack">
          <button class="btn primary" data-act="play">${t('play')}</button>
          <button class="btn" data-act="records">${t('records')}</button>
          <button class="btn" data-act="settings">${t('settings')}</button>
        </div>
        <p class="hint">${t('howToMove')}</p>
      </div>
    </div>`;
  }

  private heroHtml(): string {
    const h = HERO_MAP[this.hero];
    const ok = isHeroUnlocked(h);
    const tabs = HEROES.map((x) => {
      const on = x.id === h.id;
      const lock = !isHeroUnlocked(x);
      return `<button class="hero-tab ${on ? 'on' : ''} ${lock ? 'locked' : ''}" data-act="view-hero" data-arg="${x.id}" style="--accent:${this.hex(x.accent)}">
        ${this.heroImg(x.id, 'tab-img')}
        <span><b>${esc(t(x.name))}${lock ? ' 🔒' : ''}</b><small>${esc(t(x.role))}</small></span>
      </button>`;
    }).join('');
    return `<div class="full menu-bg col hero-screen" style="--accent:${this.hex(h.accent)}">
      <header class="bar"><button class="btn small" data-act="back-menu">← ${t('back')}</button><h2>${t('chooseHero')}</h2><span></span></header>
      <nav class="hero-tabs">${tabs}</nav>
      <div class="hero-detail">
        <section class="hd-col">
          <div class="hd-head">
            <div class="hero-portrait">${this.heroImg(h.id)}</div>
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
          <h4>${t('howAttacks')}</h4>
          <p class="hd-text">${esc(this.attackLine(h))}</p>
          ${this.skillTableHtml(h)}
        </section>
        <section class="hd-col">${this.skillPreviewHtml(h)}</section>
      </div>
      <div class="hero-confirm">
        ${
          ok
            ? `<button class="btn primary" data-act="pick-hero" data-arg="${h.id}">${esc(t('selectHero', { name: t(h.name) }))}</button>`
            : `<p class="lock">${t('lockedHeroNote', { n: h.unlockTier })}</p>`
        }
      </div>
    </div>`;
  }

  private hex(n: number): string {
    return `#${n.toString(16).padStart(6, '0')}`;
  }

  /** ค่าพลังเริ่มต้นเป็นตัวเลข + แถบเทียบ (สีเขียว/แดง = ดีกว่า/แย่กว่าค่ากลาง) */
  private heroStatsHtml(h: HeroDef): string {
    const s = { ...BASE_STATS, ...h.stats };
    const bar = (label: string, val: number, base: number, max: number, unit = '') => {
      const cls = val > base ? 'up' : val < base ? 'down' : '';
      const diff = val !== base ? ` <small class="${cls}">(${val > base ? '+' : ''}${Math.round(val - base)})</small>` : '';
      return `<div class="sbar"><span>${label}</span><i><em class="${cls}" style="width:${Math.min(100, (val / max) * 100)}%"></em></i><b>${Math.round(val)}${unit}${diff}</b></div>`;
    };
    const chip = (label: string, val: string, cls = '') => `<span class="schip ${cls}">${label} <b>${val}</b></span>`;
    return `<div class="sbars">
        ${bar('HP', s.maxHp, BASE_STATS.maxHp, 120)}
        ${bar(t('statMove'), BASE_MOVE_SPEED * s.speed, BASE_MOVE_SPEED, 200)}
      </div>
      <div class="schips">
        ${chip(statLabel('armor'), `${s.armor}`)}
        ${chip(statLabel('regen'), `${s.regen}`)}
        ${chip(statLabel('critChance'), `${Math.round(s.critChance * 100)}%`)}
        ${chip(statLabel('critMult'), `×${s.critMult}`)}
        ${chip(t('statPickup'), `${Math.round(BASE_PICKUP_RANGE * s.pickup)}`)}
        ${s.projectiles ? chip(t('statBonusProj'), `+${s.projectiles}`, 'up') : ''}
      </div>`;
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
          <td>${evo ? '★' : lvl}</td><td>${st.damage}</td><td>${+st.cooldown.toFixed(2)}s</td><td>${cnt}</td>
          <td>${st.pierce >= 999 ? '∞' : st.pierce}</td><td>${Math.round(st.area * 100)}%</td><td><b>${Math.round(this.dpsOf(d, st, bonus))}</b></td>
        </tr>`;
      })
      .join('');
    return `<h4>${t('skillLevels')}: <span class="acc">${d.emoji} ${esc(t(d.name))}</span></h4>
      <table class="lv-table">
        <thead><tr><th>Lv</th><th>${t('stat_damage')}</th><th>${t('stat_cooldown')}</th><th>${t('stat_count')}</th><th>${t('stat_pierce')}</th><th>${t('stat_area')}</th><th>${t('dpsCol')}</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <p class="note">${t('evolvedNote')}</p>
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
      .map((l) => `<button class="lv-tab ${l === this.pvLevel ? 'on' : ''} ${l > 5 ? 'evo' : ''}" data-act="pv-level" data-arg="${l}">${l > 5 ? '★' : `Lv ${l}`}</button>`)
      .join('');

    const others = SKILLS.map(
      (x) =>
        `<button class="sk-chip ${x.id === d.id ? 'on' : ''} ${x.id === h.startSkill ? 'start' : ''}" data-act="pv-skill" data-arg="${x.id}" title="${esc(t(x.name))}" style="--c:${this.hex(x.color)}">${this.icon(x.id, x.emoji)}<span>${esc(t(x.name))}</span></button>`,
    ).join('');

    const evo = this.pvLevel > SKILL_MAX_LEVEL;
    return `<div class="pv-head" style="--c:${this.hex(d.color)}">
        <div class="ico">${this.icon(d.id, d.emoji)}</div>
        <div>
          <h3>${esc(t(evo ? d.evoName : d.name))} ${isStart ? `<span class="badge-start">${t('startBadge')}</span>` : ''}</h3>
          <p class="tag">${t(d.kind === 'projectile' ? 'projectileKind' : 'otherKind')} • ${d.dmgType === 'phys' ? '⚔' : '✧'} ${t(d.dmgType === 'phys' ? 'dmgPhys' : 'dmgMagic')}</p>
        </div>
      </div>
      <p class="hd-text">${esc(t(evo ? d.evoDesc : d.desc))} — ${esc(t(BEHAVIOUR_INFO[d.behaviour]))}</p>
      ${bonuses.length ? `<p class="hd-bonus">${t('heroBonus')}: ${bonuses.map(esc).join(' • ')}</p>` : ''}
      <h4>${t('livePreview')}</h4>
      <canvas id="skill-preview" class="pv-canvas"></canvas>
      <div class="lv-tabs">${lvTabs}</div>
      <h4>${t('otherSkills')}</h4>
      <div class="sk-chips">${others}</div>`;
  }

  private tierHtml(): string {
    const rows = TIERS.map((tr) => {
      const ok = isTierUnlocked(tr.tier);
      const cleared = save.highestCleared >= tr.tier;
      const th = THEMES[tr.theme];
      const reward = tr.reward?.title ? `🏅 ${esc(t(tr.reward.title))}` : '';
      return `<button class="tier ${ok ? '' : 'locked'} ${cleared ? 'cleared' : ''}" data-act="pick-tier" data-arg="${tr.tier}" ${ok ? '' : 'disabled'}
          style="--bg:#${th.ground[1].toString(16).padStart(6, '0')}">
        <span class="tier-n">${t('tier', { n: tr.tier })}${cleared ? ' ✓' : ''}</span>
        <span class="tier-theme">${esc(t(th.name))}</span>
        <span class="tier-mult">HP ×${tr.hp} • DMG ×${tr.dmg}</span>
        <span class="tier-reward">${ok ? reward : `🔒 ${t('unlockByTier', { n: tr.tier - 1 })}`}</span>
      </button>`;
    }).join('');
    const h = HERO_MAP[this.hero];
    return `<div class="full menu-bg col">
      <header class="bar"><button class="btn small" data-act="back-hero">← ${t('back')}</button><h2>${t('chooseTier')}</h2><span class="chip">${this.heroImg(h.id, 'chip-img')} ${esc(t(h.name))}</span></header>
      <div class="tiers">${rows}</div>
    </div>`;
  }

  private recordsHtml(): string {
    const titles = save.titles.length
      ? save.titles
          .map((n) => {
            const name = titleOf(n);
            if (!name) return '';
            const on = save.equippedTitle === n;
            return `<li>🏅 ${esc(t(name))} <button class="btn small" data-act="equip-title" data-arg="${n}" ${on ? 'disabled' : ''}>${on ? t('equipped') : t('equip')}</button></li>`;
          })
          .join('')
      : `<li class="muted">${t('none')}</li>`;
    return `<div class="full menu-bg col">
      <header class="bar"><button class="btn small" data-act="back-menu">← ${t('back')}</button><h2>${t('records')}</h2><span></span></header>
      <div class="panel">
        <dl class="stats">
          <dt>${t('runs')}</dt><dd>${save.runs}</dd>
          <dt>${t('totalKills')}</dt><dd>${save.totalKills}</dd>
          <dt>${t('highestTier')}</dt><dd>${save.highestCleared || '-'}</dd>
        </dl>
        <h3>${t('titles')}</h3>
        <ul class="titles">${titles}</ul>
        ${save.skinUnlocked ? `<label class="row"><span>${t('spectralSkin')}</span><button class="btn small" data-act="toggle-skin">${save.useSkin ? t('on') : t('off')}</button></label>` : ''}
      </div>
    </div>`;
  }

  private settingsHtml(): string {
    const tog = (k: 'shake' | 'dmgNumbers' | 'autoPause', label: string) =>
      `<div class="row"><span>${label}</span><button class="btn small toggle ${settings[k] ? 'on' : ''}" data-act="toggle" data-arg="${k}">${settings[k] ? t('on') : t('off')}</button></div>`;
    const vol = Math.round(settings.volume * 100);
    const lang = getLang();
    return `<div class="full dim center">
      <div class="panel modal">
        <h2>${t('settings')}</h2>
        <div class="row"><span>${t('volume')}</span><span class="range"><input id="vol" type="range" min="0" max="100" value="${vol}"><b id="vol-val">${vol}%</b></span></div>
        ${tog('shake', t('screenShake'))}
        ${tog('dmgNumbers', t('damageNumbers'))}
        ${tog('autoPause', t('autoPause'))}
        <div class="row"><span>${t('language')}</span><span>
          <button class="btn small toggle ${lang === 'th' ? 'on' : ''}" data-act="lang" data-arg="th">ไทย</button>
          <button class="btn small toggle ${lang === 'en' ? 'on' : ''}" data-act="lang" data-arg="en">English</button>
        </span></div>
        <button class="btn primary" data-act="back-settings">${t('back')}</button>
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
    switch (o.kind) {
      case 'skill_new':
      case 'skill_up': {
        const d = SKILL_MAP[o.id];
        icon = this.icon(d.id, d.emoji);
        name = t(d.name);
        tag = `${t(d.kind === 'projectile' ? 'projectileKind' : 'otherKind')} • ${d.dmgType === 'phys' ? '⚔' : '✧'}`;
        cls = 'c-skill';
        if (o.kind === 'skill_new') {
          isNew = true;
          lines = [t(d.desc)];
        } else {
          const cur = run?.getSkill(d.id)?.level ?? 1;
          tag = `${t('lv', { n: cur })} → ${cur + 1 >= SKILL_MAX_LEVEL ? t('lvMax') : t('lv', { n: cur + 1 })}`;
          lines = formatSkillDiff(d.levels[cur - 1], d.levels[cur]);
        }
        break;
      }
      case 'item': {
        const it = ITEM_MAP[o.id];
        icon = this.icon(it.id, it.emoji);
        name = t(it.name);
        tag = t('item');
        cls = 'c-item';
        isNew = true;
        lines = formatMods(it.mods);
        const r = recipeFor(it.id);
        if (r) {
          const partner = ITEM_MAP[r.a === it.id ? r.b : r.a];
          const owned = run?.items.includes(partner.id);
          lines.push(`<span class="recipe ${owned ? 'ready' : ''}">${esc(t('combinesWith', { a: t(partner.name), b: t(ITEM_MAP[r.result].name) }))}</span>`);
        }
        break;
      }
      case 'heal':
        icon = '<span class="ico-emoji">🏮</span>';
        name = t('healOption');
        lines = [t('healDesc')];
        cls = 'c-misc';
        break;
      case 'might':
        icon = '<span class="ico-emoji">🌑</span>';
        name = t('mightOption');
        lines = [t('mightDesc')];
        cls = 'c-misc';
        break;
    }
    const canBanish = this.banishMode && (o.kind === 'skill_new' || o.kind === 'item');
    const disabled = this.banishMode && !canBanish;
    return `<button class="card offer ${cls} ${canBanish ? 'banishable' : ''}" data-act="card" data-arg="${i}" ${disabled ? 'disabled' : ''}>
      <span class="key">${i + 1}</span>
      ${isNew ? `<span class="badge">${t('new')}</span>` : ''}
      <div class="ico">${icon}</div>
      <h3>${esc(name)}</h3>
      <p class="tag">${esc(tag)}</p>
      <ul>${lines.map((l) => `<li>${l.startsWith('<span') ? l : esc(l)}</li>`).join('')}</ul>
    </button>`;
  }

  private levelUpHtml(): string {
    const p = this.levelUp;
    if (!p) return '';
    return `<div class="full dim center">
      <div class="levelup">
        <h2 class="glow-text">${t('levelUp')} <small>${t('lv', { n: p.level })}</small></h2>
        <p class="sub">${this.banishMode ? t('banishHint') : t('chooseOne')}</p>
        <div class="cards">${p.offers.map((o, i) => this.offerCard(o, i)).join('')}</div>
        <div class="actions">
          <button class="btn small" data-act="reroll" ${p.rerolls > 0 && !this.banishMode ? '' : 'disabled'}>🎲 ${t('reroll', { n: p.rerolls })}</button>
          <button class="btn small ${this.banishMode ? 'danger' : ''}" data-act="banish" ${p.banishes > 0 ? '' : 'disabled'}>${this.banishMode ? t('cancel') : `✖ ${t('banishMode', { n: p.banishes })}`}</button>
        </div>
      </div>
    </div>`;
  }

  private coreHtml(): string {
    const cards = this.coreOptions
      .map((id) => {
        const d = SKILL_MAP[id];
        return `<button class="card offer c-evo" data-act="evolve" data-arg="${id}">
          <div class="ico">${this.icon(d.id, d.emoji)}</div>
          <h3>${esc(t(d.evoName))}</h3>
          <p class="tag">${esc(t(d.name))} → ★</p>
          <ul><li>${esc(t(d.evoDesc))}</li>${formatSkillDiff(d.levels[SKILL_MAX_LEVEL - 1], d.evolved)
            .map((l) => `<li>${esc(l)}</li>`)
            .join('')}</ul>
        </button>`;
      })
      .join('');
    return `<div class="full dim center">
      <div class="levelup">
        <h2 class="glow-text evo">◈ ${t('coreTitle')}</h2>
        <p class="sub">${t('coreDesc')}</p>
        <div class="cards">${cards}</div>
      </div>
    </div>`;
  }

  private pauseHtml(): string {
    const run = this.run;
    const skills = run
      ? run.skills.map((s) => `<li>${s.def.emoji} ${esc(t(s.evolved ? s.def.evoName : s.def.name))} <small>${s.evolved ? '★' : t('lv', { n: s.level })}</small></li>`).join('')
      : '';
    const items = run ? run.items.map((id) => `<li>${ITEM_MAP[id].emoji} ${esc(t(ITEM_MAP[id].name))}</li>`).join('') : '';
    const stats = run ? formatStats(run.stats) : [];
    return `<div class="full dim center">
      <div class="panel modal wide">
        <h2>${t('paused')}</h2>
        <div class="pause-grid">
          <div><h3>${t('skill')}</h3><ul class="plain">${skills}</ul><h3>${t('item')}</h3><ul class="plain">${items || `<li class="muted">-</li>`}</ul></div>
          <div><ul class="plain stats-list">${stats.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></div>
        </div>
        <div class="stack row-btns">
          <button class="btn primary" data-act="resume">${t('resume')}</button>
          <button class="btn" data-act="settings">${t('settings')}</button>
          <button class="btn danger" data-act="quit">${t('quitRun')}</button>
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
    for (const h of rw.heroes) rewards.push(t('unlockedHero', { name: t(h.name) }));
    for (const ti of rw.titles) rewards.push(t('unlockedTitle', { name: t(ti) }));
    if (rw.skin) rewards.push(t('unlockedSkin'));
    const canNext = r.victory && r.tier < TIERS.length && isTierUnlocked(r.tier + 1);
    return `<div class="full dim center">
      <div class="panel modal result ${r.victory ? 'win' : 'lose'}">
        <h2>${r.victory ? `🏆 ${t('victory')}` : `☠ ${t('defeat')}`}</h2>
        <p class="sub">${esc(t(HERO_MAP[r.heroId].name))} • ${t('tier', { n: r.tier })} • ${esc(t(THEMES[getTier(r.tier).theme].name))}</p>
        <dl class="stats">
          <dt>${t('time')}</dt><dd>${fmtTime(r.time)}</dd>
          <dt>${t('kills')}</dt><dd>${r.kills}</dd>
          <dt>${t('level')}</dt><dd>${r.level}</dd>
        </dl>
        ${rewards.length ? `<h3>${t('rewards')}</h3><ul class="rewards">${rewards.map((x) => `<li>✨ ${esc(x)}</li>`).join('')}</ul>` : ''}
        <div class="stack row-btns">
          ${canNext ? `<button class="btn primary" data-act="next-tier">${t('nextTier')} →</button>` : ''}
          <button class="btn ${canNext ? '' : 'primary'}" data-act="retry">${t('retry')}</button>
          <button class="btn" data-act="result-menu">${t('menu')}</button>
        </div>
      </div>
    </div>`;
  }
}
