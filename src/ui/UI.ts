import type Phaser from 'phaser';
import { BASE_MOVE_SPEED, BASE_PICKUP_RANGE, SKILL_MAX_LEVEL, STAGES } from '../config';
import { bus } from '../core/events';
import { iconUrl } from '../core/icons';
import { ACTION_IDS, actionOf, bind, bindable, keyCode, keyName, onlyKeyOf, resetBinds, setMove, type ActionId, type AimMode, type MoveMode } from '../core/controls';
import { aimInput, handInput, releaseInput, touchInput } from '../core/input';
import {
  isHeroUnlocked,
  isTierUnlocked,
  heroTexture,
  loadoutOf,
  outfitOf,
  masteryLevel,
  masteryProgress,
  modsUnlocked,
  ownedTitles,
  persist,
  questProgress,
  save,
  titleOf,
} from '../core/save';
import { saveSettings, settings, type RadarSize } from '../core/settings';
import { sfx, unlockAudio } from '../core/sfx';
import type { Element, Lang } from '../core/types';
import { BOUNTY_REWARDS, type BountyRewardId } from '../data/bounties';
import { CURSE_MAP, curseBonus, CURSES, type CurseId } from '../data/curses';
import { dailyConfig } from '../data/daily';
import { getTier, TIERS } from '../data/difficulty';
import { ELEMENT_IDS, ELEMENTS, REACTION_IDS, REACTIONS, RESO_NEED } from '../data/elements';
import { AFFIX_IDS, AFFIXES, BESTIARY_ORDER, BOSS_BY_THEME, BOSS_TRAITS, ENEMIES, type EnemyDef } from '../data/enemies';
import { BASE_STATS, DASH, DODGE, HERO_MAP, HEROES, HEX_MAX_STACKS, HEX_PER_STACK, HIDE_DMG, LEGION_DMG, LEGION_MINIONS, type HeroDef, type HeroId, type PassiveDef } from '../data/heroes';
import { DRAUGHT } from '../data/healing';
import { HUNT_TOTAL } from '../data/hunt';
import { baseParts, buildPath, holdsItem, ITEM_MAP, RECIPES, SELL_PRICE, type Recipe } from '../data/items';
import { FEAT_MAP } from '../data/feats';
import { OUTFIT_MAP, OUTFITS, WEAPONS, weaponUnlock, type WeaponId } from '../data/outfits';
import { CHARMS, DASHES, DEFAULT_LOADOUT, ULT2_UNLOCK, unlocksAt, type Loadout } from '../data/loadout';
import { applyMutations, MUT_LEVELS, MUT_MAP, MUT_TIERS, mutationsFor, type MutationDef } from '../data/mutations';
import { LEGEND, MARKS } from '../data/mapmarks';
import { PACT_MAP } from '../data/pacts';
import { FLAIR, type BossReport } from '../data/prowess';
import { QUESTS, type QuestDef } from '../data/quests';
import { CHAIN_IDS, CHAIN_MAX, CHAIN_ON, type Chain } from '../data/chains';
import { PAIRS } from '../data/pairs';
import { BEHAVIOUR_INFO, KIND_KEY, SKILL_MAP, SKILLS, type SkillDef, type SkillStats } from '../data/skills';
import { HAND, handCd, ORDERS, STAMP_MAP, STAMP_SLOTS, STAMPS, type StampId } from '../data/stamps';
import { GOAL_BOSS_HP, GOALS, ROUTE_REWARDS, TWISTS, type RouteOption } from '../data/stages';
import { THEMES, type ThemeId } from '../data/themes';
import { getLang, setLang, t } from '../i18n';
import type { StringKey } from '../i18n/strings';
import { STRINGS } from '../i18n/strings';
import type { GameInit, GameScene, MutatePayload, RoutePayload, RunEndPayload } from '../scenes/GameScene';
import { IN_DARK } from '../systems/FieldMap';
import { CORE_HONE, HONE_STEP, VIGOR_HP, type Offer, type OwnedSkill, type RunState, type ShopEntry } from '../systems/RunState';
import { SHRINE_BUFFS, SHRINE_TIME } from '../systems/Terrain';
import { baseDps, skillDps, totalDps } from './estimate';
import { limitCast } from '../data/limits';
import { esc, fmtTime, formatMods, formatStats, skillDiffRows, statDiffRows, statLabel, type DiffRow } from './format';
import { drawMap, drawRadar, MAP_PX, markUrl } from './MapView';
import { SkillPreview } from './SkillPreview';

type Screen =
  | 'loading' | 'menu' | 'hero' | 'tier' | 'loadout' | 'mods' | 'daily' | 'records' | 'settings' | 'controls'
  | 'run' | 'levelup' | 'core' | 'forge' | 'shrine' | 'mutate' | 'route' | 'shop' | 'pact' | 'bounty' | 'stamp' | 'stamps' | 'chain' | 'pause' | 'map' | 'result';
type RecTab = 'stats' | 'quests' | 'bestiary' | 'recipes';
/** หน้าต่างที่เด้งขึ้นกลางรอบ (เกมหยุดรอคำตอบ) — ใช้กันกดพลาดช่วงแรกและปุ่มลัดตัวเลข */
const MODALS: ReadonlySet<Screen> = new Set<Screen>(['levelup', 'core', 'forge', 'shrine', 'mutate', 'route', 'shop', 'pact', 'bounty', 'stamp', 'stamps', 'chain']);
/** สไปรต์ประจำฉาก (การ์ดเลือกเส้นทาง) */
const THEME_ART: Record<ThemeId, string> = { graveyard: 'pp_grave', crypt: 'sd_pillar', bone_marsh: 'sd_stump', necropolis: 'pp_barrel' };
const SHRINE_ICON: Record<string, string> = { fury: 'phys', haste: 'swift_boots', guard: 'bone_ward' };
/** จอสัมผัส: ซ่อนป้ายปุ่มคีย์บอร์ด และใช้คำแนะนำแบบแตะจอ */
const TOUCH = window.matchMedia('(hover: none)').matches;
/** จอที่ไม่มีที่วางจอจำลองเหนือการ์ดเลเวลอัป — จอจำลองลอยทับการ์ดฝั่งตรงข้ามแทน (ต้องตรงกับ media query ใน styles.css) */
const SIM_FLOAT = window.matchMedia('(max-height: 599px), (max-width: 899px)');
/** ขนาดเรดาร์เป็นช่องพิกเซล (× MAP_PX = พิกเซลจอ) — จอเตี้ยใช้ชุดเล็กกว่า; เลขคี่ให้ผู้เล่นอยู่กลางพอดี */
const RADAR_N: Record<'small' | 'large', [normal: number, short: number]> = { small: [55, 43], large: [75, 57] };
/** สูงไม่เกินสัดส่วนนี้ของสนามที่เห็น (มือถือแนวตั้ง: สนามเหลือแถบเตี้ย ๆ กลางจอ) */
const RADAR_MAX = 1 / 3;
/** สัดส่วนจอจำลองในหน้าต่างเลเวลอัป (กว้าง 2 : สูง 1) */
const SIM_ASPECT = 0.5;

/** แถวในบล็อก "หลังเลือก" ของการ์ด: ค่าก่อน → หลัง (pct = ส่วนต่างเป็น % ต่อท้าย) */
interface AfterRow extends DiffRow {
  pct?: string;
}

interface LevelUpPayload {
  offers: Offer[];
  rerolls: number;
  banishes: number;
  level: number;
}

/** ชื่อคำสั่งในหน้าการควบคุม */
const ACT_NAMES: Record<ActionId, StringKey> = { dash: 'loDash', ult: 'loAbility', hand: 'actHand', aim: 'actAim', map: 'actMap' };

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
  /** ปิดแผนที่แล้วกลับไปไหน (เปิดจากเรดาร์/M = เล่นต่อ, จากหน้าหยุดเกม = หน้าหยุดเกม) */
  private mapReturn: 'run' | 'pause' = 'run';
  private readonly radar: HTMLButtonElement;
  private readonly radarCv: HTMLCanvasElement;
  /** ที่ว่างใต้จำนวนเหรียญ (พิกเซลจอ) — HudScene คำนวณให้ */
  private radarAt = { top: 104, right: 12, height: 720 };
  private hero: HeroId = 'aster';
  /** กำลังเลือกฮีโร่/ระดับสำหรับโหมดล่าบอส (ไม่ใช่รอบปกติ) */
  private hunting = false;
  private lastRun: GameInit | null = null;
  private recTab: RecTab = 'stats';
  private readonly acts: HTMLElement;
  private readonly actDash: HTMLButtonElement;
  private readonly actUlt: HTMLButtonElement;
  /** ปุ่มที่สาม: ร่ายเอง (มีเมื่อติดตราลงมือเท่านั้น) */
  private readonly actHand: HTMLButtonElement;
  private levelUp: LevelUpPayload | null = null;
  private banishMode = false;
  private coreOptions: string[] = [];
  private mutate: MutatePayload | null = null;
  private route: RoutePayload | null = null;
  private pactIds: string[] = [];
  private bountyIds: BountyRewardId[] = [];
  private chainOpts: Chain[] = [];
  private stampIds: StampId[] = [];
  /** หน้าติดตรา: ดวงที่เลือกอยู่ (from = '' คืออยู่ในถุง) และเปิดมาจากไหน */
  private stampSel: { id: string; from: string } | null = null;
  private stampsReturn: 'run' | 'pause' = 'run';
  /** ร้านพ่อค้า: ไอเทมที่กดขายครั้งแรกแล้ว รอกดซ้ำเพื่อยืนยัน */
  private sellArm = '';
  private result: RunEndPayload | null = null;
  /** กันกดการ์ดโดยไม่ตั้งใจ (เช่นกำลังลากนิ้วเดินอยู่ตอนหน้าต่างเด้งขึ้น) */
  private modalShownAt = 0;
  /** หน้าเลือกฮีโร่: สกิล/เลเวลที่กำลังดูตัวอย่าง (เลเวล 6 = ร่างปลุกพลัง) */
  private pvSkill = HERO_MAP.aster.startSkill;
  private pvLevel = 1;
  private readonly preview: SkillPreview;
  /** เลเวลอัป: การ์ดที่จอจำลองกำลังแสดง (-1 = ยังไม่แสดง) */
  private simCard = -1;
  /** เลเวลอัปบนจอสัมผัส: การ์ดที่แตะครั้งแรกแล้ว (ดูตัวอย่าง) รอแตะซ้ำเพื่อเลือก */
  private armed = -1;
  /** ชนิดตัวชี้ล่าสุด ('mouse' | 'touch' | 'pen' | 'key') — แยกการแตะจริงออกจากปุ่มลัดตัวเลข */
  private lastPointer = '';
  private rendering = false;
  /** ช่องปุ่มที่กำลังรอให้กดปุ่มใหม่ (หน้าการควบคุม) และข้อความใต้รายการ */
  private binding: { a: ActionId; slot: 0 | 1 } | null = null;
  private bindMsg = '';
  /** ปุ่มที่กดค้างเพื่อร่ายเองอยู่ (แป้น เมาส์ ปุ่มบนจอ) */
  private readonly handBy = new Set<string>();

  constructor(private readonly game: Phaser.Game) {
    this.root = document.getElementById('ui')!;
    const actBtn = (id: ActionId) =>
      `<button id="act-${id}" class="act" tabindex="-1"><img class="ic" alt=""><i class="cd"></i><b class="n" hidden></b>${TOUCH ? '' : `<kbd data-key="${id}"></kbd>`}</button>`;
    this.root.innerHTML = `<div id="screen"></div><div id="toasts"></div><button id="pause-btn" class="icon-btn" data-act="pause" aria-label="pause" hidden></button><button id="radar" tabindex="-1" hidden><canvas></canvas>${TOUCH ? '' : '<kbd data-key="map"></kbd>'}</button><div id="acts" hidden>${actBtn('hand')}${actBtn('ult')}${actBtn('dash')}</div>`;
    this.screenEl = this.root.querySelector('#screen')!;
    this.toasts = this.root.querySelector('#toasts')!;
    this.pauseBtn = this.root.querySelector('#pause-btn')!;
    this.radar = this.root.querySelector('#radar')!;
    this.radarCv = this.radar.querySelector('canvas')!;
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
    // ร่ายเอง: กดค้าง = ชาร์จ, ปล่อย (ที่ไหนก็ได้) = ร่าย
    this.actHand = this.root.querySelector('#act-hand')!;
    this.actHand.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.screen !== 'run') return;
      this.holdHand('screen');
      try {
        this.actHand.setPointerCapture(e.pointerId);
      } catch {
        /* นิ้วยกไปแล้ว */
      }
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) this.actHand.addEventListener(ev, () => this.freeHand('screen'));
    // เรดาร์: เปิดแผนที่ตั้งแต่นิ้วแตะเช่นกัน (นิ้วที่สองระหว่างลากเดินไม่เกิด click)
    this.radar.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.screen !== 'run') return;
      sfx('click');
      this.openMap();
    });
    bus.on('hud:layout', (at: { top: number; right: number; height: number }) => {
      this.radarAt = at;
      this.layoutRadar();
    });
    window.addEventListener('resize', () => this.screen === 'map' && this.paintMap());
    window.setInterval(() => {
      this.tickActs();
      this.tickRadar();
    }, 80);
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
    // เลเวลอัป: จอจำลองตามตัวชี้ (เมาส์ชี้ / ลูกศร / Tab ล้วนย้ายโฟกัสมาที่การ์ด)
    this.root.addEventListener('focusin', (ev) => {
      if (this.screen !== 'levelup' || this.rendering) return;
      const card = (ev.target as HTMLElement).closest<HTMLElement>('.cards > .card');
      if (card) this.showSim(Number(card.dataset.arg));
    });
    this.root.addEventListener('pointerdown', (ev) => (this.lastPointer = ev.pointerType), { capture: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && settings.autoPause && this.screen === 'run') this.openPause();
    });
    window.addEventListener('pointerdown', unlockAudio, { capture: true });
    this.initJoystick();
    this.initAim();
    this.initBinds();
    this.refreshKeys();

    bus.on('boot:ready', () => this.show('menu'));
    bus.on('ui:toast', (msg: string, kind = 'info') => this.toast(msg, kind));
    bus.on('ui:bossGrade', (r: BossReport) => this.pushToast(this.gradeHtml(r), 'grade', 5000));
    bus.on('ui:levelup', (p: LevelUpPayload) => {
      this.levelUp = p;
      this.banishMode = false;
      this.show('levelup');
    });
    bus.on('ui:core', (opts: string[]) => {
      this.coreOptions = opts;
      this.show('core');
    });
    bus.on('ui:mutate', (p: MutatePayload) => {
      this.mutate = p;
      this.show('mutate');
    });
    bus.on('ui:route', (p: RoutePayload) => {
      this.route = p;
      this.show('route');
    });
    // ร้านเปิดค้างไว้: ทุกครั้งที่ซื้อ/ขาย/เปลี่ยนของ เกมส่งสัญญาณเดิมมาให้วาดใหม่จากสถานะล่าสุด
    bus.on('ui:shop', () => this.show('shop'));
    bus.on('ui:forge', () => this.show('forge'));
    bus.on('ui:shrine', () => this.show('shrine'));
    bus.on('ui:pact', (ids: string[]) => {
      this.pactIds = ids;
      this.show('pact');
    });
    bus.on('ui:bounty', (ids: BountyRewardId[]) => {
      this.bountyIds = ids;
      this.show('bounty');
    });
    bus.on('ui:chain', (list: Chain[]) => {
      this.chainOpts = list;
      this.show('chain');
    });
    bus.on('ui:stamp', (ids: StampId[]) => {
      this.stampIds = ids;
      this.show('stamp');
    });
    // หน้าติดตราเปิดค้างไว้: ย้ายแล้วเกมส่งสัญญาณเดิมกลับมา (id = ดวงที่เพิ่งขยับ, on = สกิลที่มันอยู่ตอนนี้)
    bus.on('ui:stamps', (id: string, on = '') => {
      this.stampSel = { id, from: on };
      this.show('stamps');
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
    if ((MODALS.has(s) || s === 'map') && this.screen !== s) this.modalShownAt = performance.now();
    this.screen = s;
    this.render();
  }

  private get scene(): Partial<Pick<GameScene, 'run' | 'actions' | 'theme' | 'map' | 'mode' | 'huntN' | 'cleared' | 'endlessCycle' | 'skills'>> | null {
    return this.game.scene.getScene('Game') as GameScene | null;
  }

  private get run(): RunState | undefined {
    return this.scene?.run;
  }

  private startRun(cfg: GameInit): void {
    // ชุดเตรียม: รอบปกติใช้ชุดที่ผู้เล่นตั้งไว้ของฮีโร่นั้น (ด่านประจำวันส่งชุดมาตรฐานมาเอง ทุกคนจึงเล่นเงื่อนไขเดียวกัน)
    const lo = cfg.loadout ?? loadoutOf(cfg.heroId);
    cfg = { ...cfg, loadout: lo };
    this.lastRun = cfg;
    this.result = null;
    aimInput.live = false; // เดินตามตัวชี้: รอให้ขยับเมาส์ก่อน (ตัวชี้ยังค้างอยู่ที่ปุ่มเมนู)
    this.game.scene.start('Game', cfg);
    const h = HERO_MAP[cfg.heroId];
    const ab = lo.ult === 1 ? h.ability2 : h.ability;
    const dash = DASHES.find((d) => d.id === lo.dash) ?? DASHES[0];
    this.actDash.querySelector('img')!.src = iconUrl(`dash_${dash.id}`);
    this.actDash.setAttribute('aria-label', t(dash.name));
    this.actUlt.querySelector('img')!.src = iconUrl(`ult_${ab.id}`);
    this.actUlt.setAttribute('aria-label', t(ab.name));
    this.show('run');
    // รอให้ข้อความชื่อด่านหายก่อน (จอเตี้ยซ้อนสองแถวแล้วบังตัวละคร)
    if (lo.hand) window.setTimeout(() => this.screen === 'run' && this.toast(TOUCH ? t('handTouchHint') : t('handStart', { key: this.keyOf('hand'), aim: this.keyOf('aim') }), 'info'), 2600);
  }

  /** รอบปกติจากหน้าเลือกระดับ: ใช้ตัวปรับรอบที่ตั้งไว้ (ถ้าปลดล็อกแล้ว) */
  private startTier(tier: number): void {
    const on = modsUnlocked();
    // ล่าบอสไม่ใช้ตัวปรับรอบ: คำสาปส่วนใหญ่มีผลกับฝูงศัตรูซึ่งโหมดนี้ไม่มี และสถิติต้องเทียบกันได้
    if (this.hunting) return this.startRun({ heroId: this.hero, tier, mode: 'hunt', curses: [] });
    this.startRun({ heroId: this.hero, tier, mode: on && save.mods.endless ? 'endless' : 'normal', curses: on ? [...save.mods.curses] : [] });
  }

  private startDaily(): void {
    const d = dailyConfig();
    this.startRun({ heroId: d.heroId, tier: d.tier, mode: 'daily', curses: d.curses, seed: d.seed, dailyDate: d.date, loadout: { ...DEFAULT_LOADOUT } });
  }

  /** เติมระดับคูลดาวน์ลงปุ่มพุ่งหลบ/ท่าไม้ตาย (อ่านจาก GameScene ทุก 80 มิลลิวินาทีระหว่างเล่น) */
  private tickActs(): void {
    if (this.screen !== 'run') return;
    const a = this.scene?.actions;
    if (!a) return;
    const set = (el: HTMLElement, left: number, max: number) => {
      const f = max > 0 ? Math.min(1, left / max) : 0;
      el.style.setProperty('--cd', f.toFixed(3));
      el.classList.toggle('ready', f <= 0);
    };
    // พุ่งหลบแบบเก็บได้หลายครั้ง: ยังเหลือครั้งให้ใช้ = พร้อม (ม่านคูลดาวน์แสดงการชาร์จครั้งถัดไป) และมีตัวเลขบอกจำนวนที่เหลือ
    set(this.actDash, a.dashT, a.dashMax);
    this.actDash.classList.toggle('ready', a.charges > 0);
    this.actDash.classList.toggle('gold', a.linkOpen);
    this.actUlt.classList.toggle('gold', a.comboReady);
    const n = this.actDash.querySelector<HTMLElement>('.n')!;
    n.hidden = a.maxCharges < 2;
    if (!n.hidden && n.textContent !== String(a.charges)) n.textContent = String(a.charges);
    set(this.actUlt, a.ultT, a.ultMax);
    const run = this.run;
    const s = run?.handSkill;
    this.actHand.hidden = !s;
    if (!run || !s) return;
    set(this.actHand, Math.max(0, s.timer), handCd(s.def, s.st.cooldown) * run.stats.cooldown);
    this.actHand.classList.toggle('gold', this.scene?.skills?.hand.phase === 'gold');
    if (this.actHand.dataset.skill === s.def.id) return;
    this.actHand.dataset.skill = s.def.id;
    this.actHand.querySelector('img')!.src = iconUrl(s.def.id);
    this.actHand.setAttribute('aria-label', t('castSkill', { skill: t(s.def.name) }));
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

  // ═══════════════════════════ เรดาร์ / แผนที่ ═══════════════════════════
  private layoutRadar(): void {
    const size = settings.radar;
    this.radar.hidden = this.screen !== 'run' || size === 'off';
    if (size === 'off') return;
    const { height } = this.radarAt;
    const cap = Math.floor((height * RADAR_MAX) / MAP_PX / 2) * 2 + 1;
    const n = Math.min(RADAR_N[size][height <= 520 ? 1 : 0], cap);
    if (this.radarCv.width !== n) {
      this.radarCv.width = this.radarCv.height = n;
      this.radarCv.style.width = this.radarCv.style.height = `${n * MAP_PX}px`;
    }
    // ปุ่มหยุดเกม (มุมขวาบน กว้าง 44 ห่างขอบ 12) อยู่แนวเดียวกัน: ลงไปต่อใต้ปุ่ม
    const { top, right } = this.radarAt;
    this.radar.style.top = `${Math.round(right < 56 + 6 ? Math.max(top, 54 + 44 + 8) : top)}px`;
    this.radar.style.right = `${Math.round(right)}px`;
    this.radar.setAttribute('aria-label', t('mapOpen'));
  }

  private tickRadar(): void {
    if (this.radar.hidden || this.screen !== 'run') return;
    const map = this.scene?.map;
    if (map) drawRadar(this.radarCv, map);
  }

  /** เปิดแผนที่ที่สำรวจแล้ว (เกมหยุดรอ) */
  private openMap(): void {
    if (this.screen !== 'run' && this.screen !== 'pause') return;
    this.mapReturn = this.screen;
    if (this.screen === 'run') bus.emit('game:pause');
    this.show('map');
  }

  private closeMap(): void {
    if (this.mapReturn === 'pause') this.show('pause');
    else this.resume();
  }

  private mapHtml(): string {
    const run = this.run;
    const theme = this.scene?.theme;
    const where = run ? `${t('stageOf', { n: run.stage + 1, max: STAGES })}${theme ? ` · ${esc(t(theme.name))}` : ''}` : '';
    const dim = !!this.scene?.map?.dim;
    // แตะตรงไหนก็ปิดได้: ปุ่มเดียวกับที่ใช้เปิดบนมือถืออยู่ใต้หน้าต่างนี้
    return `<div class="full dim center" data-act="map-close">
      <div class="panel win map-panel pop">
        <div class="map-view"><canvas id="map-cv"></canvas><div id="map-tags"></div></div>
        <div class="map-side">
          <h2>${t('map')}</h2>
          <p class="sub">${where}</p>
          <ul class="legend">${LEGEND.filter((k) => !dim || k === 'you' || IN_DARK.has(k)).map((k) => `<li><img src="${markUrl(k)}" alt="">${esc(t(MARKS[k].name))}</li>`).join('')}</ul>
          ${dim ? `<p class="note">${t('mapDim')}</p>` : ''}
          <div class="cmd"><button class="pick primary" data-default data-act="map-close">${t(this.mapReturn === 'pause' ? 'mapBack' : 'mapClose')}</button></div>
        </div>
      </div>
    </div>`;
  }

  /** วาดแผนที่ให้เต็มกรอบที่ CSS จัดไว้ แล้ววางป้ายชื่อ */
  private paintMap(): void {
    const map = this.scene?.map;
    const cv = this.screenEl.querySelector<HTMLCanvasElement>('#map-cv');
    const tags = this.screenEl.querySelector<HTMLElement>('#map-tags');
    if (!map || !cv || !tags) return;
    const box = cv.parentElement!;
    cv.width = Math.floor(box.clientWidth / MAP_PX);
    cv.height = Math.floor(box.clientHeight / MAP_PX);
    cv.style.width = `${cv.width * MAP_PX}px`;
    cv.style.height = `${cv.height * MAP_PX}px`;
    const placed = drawMap(cv, map);
    tags.replaceChildren();
    // ป้ายที่ชนกันเลื่อนลงทีละบรรทัด; ใกล้ขอบขวาให้พลิกไปอยู่ซ้ายของสัญลักษณ์
    const used: DOMRect[] = [];
    for (const o of placed.reverse()) {
      const el = document.createElement('span');
      el.textContent = t(o.mark.name!);
      el.className = `k-${o.mark.kind}`;
      tags.append(el);
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const x = o.x * MAP_PX;
      const left = x + 12 + w > box.clientWidth ? x - 12 - w : x + 12;
      let top = Math.min(Math.max(o.y * MAP_PX - h / 2, 0), box.clientHeight - h);
      const hit = (y: number) => used.some((r) => left < r.right && left + w > r.left && y < r.bottom && y + h > r.top);
      for (let i = 0; i < 6 && hit(top); i++) top += top + h * 2 > box.clientHeight ? -h * (i + 1) : h;
      used.push(new DOMRect(left, top, w, h));
      el.style.left = `${left}px`;
      el.style.top = `${top}px`;
    }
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
    if ((MODALS.has(this.screen) || this.screen === 'map') && performance.now() - this.modalShownAt < 350) return;
    sfx('click');
    switch (act) {
      case 'play':
      case 'hunt':
        this.hunting = act === 'hunt';
        this.viewHero(isHeroUnlocked(HERO_MAP[this.hero]) ? this.hero : 'aster');
        return this.show('hero');
      case 'records': return this.show('records');
      case 'daily': return this.show('daily');
      case 'start-daily': return this.startDaily();
      case 'mods': return this.show('mods');
      case 'back-tier': return this.show('tier');
      case 'loadout': return this.show('loadout');
      case 'set-loadout': {
        const [k, v] = arg.split(':');
        const lo: Loadout = { ...loadoutOf(this.hero) };
        if (k === 'ult') lo.ult = v === '1' ? 1 : 0;
        else if (k === 'dash') lo.dash = v as Loadout['dash'];
        else if (k === 'passive') lo.passive = v === '1' ? 1 : 0;
        else if (k === 'charm') lo.charm = v;
        else if (k === 'hand') lo.hand = v === '1';
        else save.outfit[this.hero] = { ...outfitOf(this.hero), ...(k === 'skin' ? { skin: v } : { weapon: v as WeaponId }) };
        save.loadout[this.hero] = lo;
        persist();
        return this.render();
      }
      case 'mutate':
        this.show('run');
        bus.emit('mutate:choose', arg);
        return;
      case 'route':
        this.show('run');
        bus.emit('route:choose', Number(arg));
        return;
      case 'forge': return void bus.emit('game:forge');
      case 'forge-swap': {
        const [id, tier] = arg.split(':');
        return void bus.emit('forge:swap', id, Number(tier));
      }
      case 'forge-hone':
        this.show('run');
        bus.emit('forge:hone', arg);
        return;
      case 'forge-close':
        this.show('run');
        bus.emit('forge:close');
        return;
      case 'shrine':
        this.show('run');
        bus.emit('shrine:choose', arg);
        return;
      case 'pact':
        this.show('run');
        bus.emit('pact:choose', arg);
        return;
      case 'bounty':
        this.show('run');
        bus.emit('bounty:choose', arg);
        return;
      case 'chain':
        this.show('run');
        bus.emit('chain:choose', Number(arg));
        return;
      case 'stamp':
        bus.emit('stamp:choose', arg);
        return;
      case 'stamps':
        this.stampsReturn = 'pause';
        this.stampSel = null;
        return this.show('stamps');
      case 'stamp-sel': {
        const [id, from] = arg.split(':');
        this.stampSel = { id, from };
        return this.render();
      }
      case 'stamp-to': {
        const sel = this.stampSel;
        if (sel) bus.emit('stamp:move', sel.id, sel.from, arg);
        return;
      }
      case 'stamps-close':
        if (this.stampsReturn === 'pause') {
          this.stampsReturn = 'run';
          return this.show('pause');
        }
        this.show('run');
        bus.emit('stamp:close');
        return;
      case 'shop-buy':
        this.sellArm = '';
        return void bus.emit('shop:buy', Number(arg));
      case 'shop-sell':
        // ขายแล้วเอาคืนไม่ได้: กดครั้งแรก = ถามยืนยันในแถวเดิม, กดซ้ำ = ขาย
        if (this.sellArm !== arg) {
          this.sellArm = arg;
          return this.render();
        }
        this.sellArm = '';
        return void bus.emit('shop:sell', arg);
      case 'shop-reroll':
        this.sellArm = '';
        return void bus.emit('shop:reroll');
      case 'shop-close': return this.closeShop();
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
      case 'controls':
        this.bindMsg = '';
        return this.show('controls');
      case 'back-controls': return this.show('settings');
      case 'move':
        this.bindMsg = setMove(arg as MoveMode) ? t('bindMoved') : '';
        saveSettings();
        return this.render();
      case 'aim-mode':
        settings.aim = arg as AimMode;
        saveSettings();
        return this.render();
      case 'bind': {
        const [a, slot] = arg.split(':');
        this.binding = { a: a as ActionId, slot: slot === '1' ? 1 : 0 };
        this.bindMsg = t('bindAsk');
        return this.render();
      }
      case 'bind-reset':
        resetBinds();
        this.bindMsg = '';
        saveSettings();
        return this.render();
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
        // จอสัมผัสไม่มีการชี้: แตะครั้งแรก = ดูตัวอย่างของใบนั้น, แตะใบเดิมซ้ำ = เลือก
        else if (this.lastPointer === 'touch' && this.armed !== i && this.screenEl.querySelector('.lv-sim')) this.armCard(i);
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
      case 'map': return this.openMap();
      case 'map-close': return this.closeMap();
      case 'radar':
        settings.radar = arg as RadarSize;
        saveSettings();
        return this.render();
      // เกมส่งหน้าสรุปผลกลับมาเอง (ถ้าเพิ่งล้มพอดี ก็รอผลของรอบนั้นตามปกติ)
      case 'end-run': return void bus.emit('game:retire');
      case 'retry':
        if (this.lastRun) this.startRun(this.lastRun);
        return;
      case 'next-tier':
        if (this.lastRun) this.startRun({ ...this.lastRun, tier: this.lastRun.tier + 1 });
        return;
      case 'result-menu': return this.quitToMenu();
      case 'toggle': {
        const k = arg as 'shake' | 'dmgNumbers' | 'autoPause' | 'moveArrow';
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

  private closeShop(): void {
    this.sellArm = '';
    this.show('run');
    bus.emit('shop:close');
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
    this.lastPointer = 'key';
    if (k === 'Escape' || k === 'p' || k === 'P') {
      if (this.screen === 'run') this.openPause();
      else if (this.screen === 'pause') this.resume();
      else if (this.screen === 'map') this.closeMap();
      else if (this.screen === 'settings') this.show(this.settingsReturn);
      else if (this.screen === 'controls') this.show('settings');
      // หน้าต่างกลางรอบ: Esc ออกจากร้าน / ปฏิเสธพันธสัญญา (หน้าต่างอื่นต้องเลือก)
      else if (MODALS.has(this.screen)) {
        if (k === 'Escape' && performance.now() - this.modalShownAt >= 350) this.screenEl.querySelector<HTMLElement>('[data-esc]')?.click();
      }
      // หน้าที่มีปุ่ม "กลับ" (เลือกฮีโร่ / ระดับ / สถิติ): Esc = กลับ
      else if (k === 'Escape') this.screenEl.querySelector<HTMLElement>('.btn.back')?.click();
      return;
    }
    // ใช้ตำแหน่งปุ่ม ไม่ใช่ตัวอักษร: แป้นภาษาไทยก็กดได้
    if (this.screen !== 'levelup' && actionOf(keyCode(ev.code)) === 'map' && !ev.repeat && !ev.ctrlKey && !ev.metaKey) {
      if (this.screen === 'map') this.closeMap();
      else this.openMap();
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
      if (MODALS.has(this.screen) && performance.now() - this.modalShownAt < 350) return;
      if (this.screen === 'shop' || this.screen === 'forge' || this.screen === 'stamps') return this.shopNav(k, focused);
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
      // รายการแนวตั้งหลายกลุ่มในหน้าเดียว (ชุดเตรียม) = เลื่อนต่อเนื่องข้ามกลุ่มเหมือนเป็นรายการเดียว
      const rows = vertical ? all.flatMap(rowsOf) : rowsOf(group);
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
    if (MODALS.has(this.screen) && ['1', '2', '3', '4'].includes(k)) {
      this.screenEl.querySelectorAll<HTMLElement>('.cards > .card')[Number(k) - 1]?.click();
    } else if (this.screen === 'levelup' && (k === 'r' || k === 'R')) {
      (this.root.querySelector('[data-act="reroll"]') as HTMLElement | null)?.click();
    }
  }

  /**
   * ร้านพ่อค้ามีรายการ 2 คอลัมน์ (ของบนแผง / ของเรา) เหนือแถบคำสั่ง:
   * ขึ้น-ลง = เลื่อนในคอลัมน์ (สุดล่าง → แถบคำสั่ง), ซ้าย-ขวา = สลับคอลัมน์ หรือเลื่อนในแถบคำสั่ง
   */
  private shopNav(k: string, focused: HTMLElement | null): void {
    const rowsOf = (g: HTMLElement | null) => (g ? [...g.querySelectorAll<HTMLElement>(':scope > button:not([disabled])')] : []);
    const lists = [...this.screenEl.querySelectorAll<HTMLElement>('.list')].map(rowsOf).filter((r) => r.length);
    const cmd = rowsOf(this.screenEl.querySelector<HTMLElement>('.cmd'));
    const vertical = k === 'ArrowUp' || k === 'ArrowDown';
    const d = k === 'ArrowDown' || k === 'ArrowRight' ? 1 : -1;
    const li = focused ? lists.findIndex((r) => r.includes(focused)) : -1;
    const ci = focused ? cmd.indexOf(focused) : -1;
    let target: HTMLElement | undefined;
    if (li >= 0) {
      const i = lists[li].indexOf(focused!);
      if (vertical) target = lists[li][i + d] ?? (d > 0 ? (cmd.find((b) => b.hasAttribute('data-default')) ?? cmd[0]) : undefined);
      else target = lists[li + d]?.[Math.min(i, lists[li + d].length - 1)];
    } else if (ci >= 0) {
      if (vertical) target = d < 0 ? lists[0]?.[lists[0].length - 1] : undefined;
      else target = cmd[(ci + d + cmd.length) % cmd.length];
    } else target = lists[0]?.[0] ?? cmd[0];
    target?.focus();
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
      // เมาส์: ลากเดินแบบจอยได้เฉพาะโหมดแป้นพิมพ์ และเมื่อคลิกซ้ายไม่ได้มีหน้าที่อื่นอยู่
      if (id !== null || (e.pointerType === 'mouse' && (e.button !== 0 || settings.move !== 'keys' || aimInput.on || actionOf('Mouse0')))) return;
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

  /** เล็งเอง (คลิกขวาค้าง) และล็อกเป้า (แตะสั้น ๆ ที่ศัตรู — นิ้วที่สองแตะได้ระหว่างนิ้วแรกลากเดิน) */
  private initAim(): void {
    // ฟัง mousedown ไม่ใช่ pointerdown: กดปุ่มที่สองขณะปุ่มแรกค้างอยู่ pointerdown จะไม่เกิด
    // แตะจอแล้วเบราว์เซอร์จำลองเหตุการณ์เมาส์ตามมา: จำชนิดตัวชี้ล่าสุดไว้แยกออก
    let touch = false;
    window.addEventListener('pointerdown', (e) => (touch = e.pointerType !== 'mouse'), { capture: true });
    const field = (e: MouseEvent) => !(e.target as HTMLElement).closest?.('button');
    window.addEventListener('mousedown', (e) => {
      if (touch) return;
      if (e.button === 1 || e.button > 2) e.preventDefault(); // เลื่อนหน้าอัตโนมัติ / ย้อนหน้าเว็บ
      if (this.binding) return;
      [aimInput.x, aimInput.y] = [e.clientX, e.clientY];
      if (e.button !== 0) {
        if (e.button !== 2) return void (this.act(`Mouse${e.button}`) || (this.screen === 'map' && actionOf(`Mouse${e.button}`) === 'map' && this.closeMap()));
        if (this.screen !== 'run') return;
        if (settings.aim === 'toggle') aimInput.on = !aimInput.on;
        else aimInput.held = true;
        return;
      }
      if (this.screen !== 'run' || !field(e)) return;
      // คลิกซ้าย: คำสั่งที่ผู้เล่นผูกไว้ > ร่ายเองระหว่างเล็ง > กดค้างเพื่อเดิน
      if (this.act('Mouse0')) return;
      if (aimInput.held || (aimInput.on && settings.move !== 'hold')) this.holdHand('Mouse0');
      else if (settings.move === 'hold') aimInput.walk = true;
    });
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      // ปล่อยปุ่มนอกหน้าต่าง
      if (!(e.buttons & 2)) aimInput.held = false;
      if (!(e.buttons & 1)) aimInput.walk = false;
      [aimInput.x, aimInput.y, aimInput.live] = [e.clientX, e.clientY, true];
    });
    let freed = -1e9;
    window.addEventListener('mouseup', (e) => {
      if (e.button > 2) e.preventDefault();
      this.freeHand(`Mouse${e.button}`);
      if (e.button === 0) aimInput.walk = false;
      if (e.button !== 2) return;
      aimInput.held = false;
      freed = performance.now();
    });
    // ตัวชี้ออกนอกหน้าต่าง: หยุดเดินตาม
    document.documentElement.addEventListener('pointerleave', () => (aimInput.live = false));
    window.addEventListener('blur', () => {
      aimInput.held = aimInput.walk = aimInput.live = false;
      this.handBy.clear();
      releaseInput();
    });
    // Windows เปิดเมนูคลิกขวาตอนปล่อยปุ่ม ซึ่งอาจเป็นตอนที่หน้าต่างเลเวลอัปขึ้นมาแล้ว
    document.addEventListener('contextmenu', (e) => {
      if (this.screen === 'run' || this.screen === 'controls' || aimInput.held || performance.now() - freed < 200) e.preventDefault();
    });

    const zone = document.getElementById('joy-zone')!;
    const taps = new Map<number, { x: number; y: number; at: number }>();
    zone.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse') taps.set(e.pointerId, { x: e.clientX, y: e.clientY, at: performance.now() });
    });
    zone.addEventListener('pointerup', (e) => {
      const d = taps.get(e.pointerId);
      taps.delete(e.pointerId);
      if (!d || this.screen !== 'run' || performance.now() - d.at > 220 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10) return;
      bus.emit('act:mark', e.clientX, e.clientY);
    });
    zone.addEventListener('pointercancel', (e) => taps.delete(e.pointerId));
  }

  // ═══════════════════════════ ปุ่มที่ตั้งเองได้ (core/controls.ts) ═══════════════════════════
  private holdHand(by: string): void {
    this.handBy.add(by);
    handInput.held = handInput.tap = true;
  }

  private freeHand(by: string): void {
    if (this.handBy.delete(by) && !this.handBy.size) handInput.held = false;
  }

  /** กดปุ่มนี้ระหว่างเล่น — คืน false ถ้าไม่มีคำสั่งผูกไว้ */
  private act(code: string): boolean {
    const a = this.screen === 'run' ? actionOf(code) : undefined;
    if (!a) return false;
    if (a === 'dash') bus.emit('act:dash');
    else if (a === 'ult') bus.emit('act:ult');
    else if (a === 'hand') this.holdHand(code);
    else if (a === 'aim') aimInput.on = !aimInput.on;
    else this.openMap();
    return true;
  }

  private initBinds(): void {
    // หน้าการควบคุมกำลังรอปุ่ม: รับปุ่มนั้นก่อนทุกอย่าง และไม่ให้ทำหน้าที่เดิม
    let eat = false;
    window.addEventListener(
      'keydown',
      (ev) => {
        if (!this.binding) return;
        ev.preventDefault();
        ev.stopImmediatePropagation();
        if (!ev.repeat) this.setBind(keyCode(ev.code));
      },
      { capture: true },
    );
    window.addEventListener(
      'mousedown',
      (ev) => {
        if (!this.binding) return;
        ev.preventDefault();
        ev.stopImmediatePropagation();
        eat = ev.button === 0;
        this.setBind(`Mouse${ev.button}`);
      },
      { capture: true },
    );
    window.addEventListener(
      'click',
      (ev) => {
        if (eat) ev.stopImmediatePropagation(); // คลิกที่เพิ่งใช้เป็นปุ่มใหม่ ต้องไม่กดปุ่มในหน้าด้วย
      },
      { capture: true },
    );
    window.addEventListener('mouseup', () => window.setTimeout(() => (eat = false)));
    document.addEventListener('keydown', (ev) => {
      if (ev.ctrlKey && ev.code.startsWith('Key')) return; // ปุ่มลัดของเบราว์เซอร์
      const code = keyCode(ev.code);
      // แผนที่เปิดปิดได้จากหลายหน้า: อยู่ใน onKey
      if (this.screen !== 'run' || actionOf(code) === 'map' || !actionOf(code)) return;
      ev.preventDefault();
      if (!ev.repeat) this.act(code);
    });
    document.addEventListener('keyup', (ev) => this.freeHand(keyCode(ev.code)));
  }

  /** รับปุ่มใหม่ของช่องที่เลือกไว้: Esc = ยกเลิก, Delete/Backspace = ปล่อยว่าง */
  private setBind(code: string): void {
    const { a, slot } = this.binding!;
    const clear = code === 'Delete' || code === 'Backspace';
    if (code !== 'Escape') {
      if (clear ? !settings.binds[a][slot ? 0 : 1] : !bindable(code)) {
        this.bindMsg = t(clear ? 'bindLast' : code === 'Mouse0' ? 'bindWalk' : 'bindTaken', { key: this.keyLabel(code) });
        return this.render();
      }
      const only = clear ? undefined : onlyKeyOf(a, slot, code);
      if (only) {
        this.bindMsg = t('bindOnly', { key: this.keyLabel(code), name: t(ACT_NAMES[only]) });
        return this.render();
      }
      bind(a, slot, clear ? '' : code);
      saveSettings();
      sfx('click');
    }
    this.binding = null;
    this.bindMsg = '';
    this.render();
    this.screenEl.querySelector<HTMLElement>(`[data-arg="${a}:${slot}"]`)?.focus();
  }

  private keyLabel(code: string): string {
    return keyName(code, (n) => t(n === 0 ? 'mouseL' : n === 1 ? 'mouseM' : n === 2 ? 'mouseR' : 'mouseX', { n: n + 1 }));
  }

  /** ปุ่มหลักของคำสั่งนี้ (ช่องแรกที่ไม่ว่าง) */
  private keyOf(a: ActionId): string {
    const code = settings.binds[a].find(Boolean);
    return code ? this.keyLabel(code) : t('bindNone');
  }

  /** ป้ายปุ่มบนปุ่มท่าและเรดาร์ ตามปุ่มที่ตั้งไว้ */
  private refreshKeys(): void {
    for (const k of this.root.querySelectorAll<HTMLElement>('kbd[data-key]')) {
      const s = this.keyOf(k.dataset.key as ActionId);
      if (k.textContent !== s) k.textContent = s;
    }
  }

  // ═══════════════════════════ toast ═══════════════════════════
  private toast(msg: string, kind: string): void {
    this.pushToast(esc(msg), kind, 2400);
  }

  /** ผลงานสู้บอสหนึ่งตัว: ตราเกรด + ชื่อ + ตัวเลข (ใช้ทั้งข้อความกลางรอบและหน้าสรุปผล) */
  private gradeHtml(r: BossReport): string {
    const line = t('gradeLine', { t: fmtTime(r.time), h: r.hits, d: r.dodges, b: r.breaks });
    return `<b class="grade grade-${r.grade}" role="img" aria-label="${t('gradeOf', { g: r.grade })}">${r.grade}</b><span class="g-main"><b>${esc(t(ENEMIES[r.id].name))}</b><small>${line}</small></span>`;
  }

  private pushToast(html: string, kind: string, ms: number): void {
    const el = document.createElement('div');
    el.className = `toast toast-${kind}`;
    el.innerHTML = html;
    this.toasts.appendChild(el);
    while (this.toasts.children.length > 4) this.toasts.firstElementChild?.remove();
    setTimeout(() => el.classList.add('out'), ms);
    setTimeout(() => el.remove(), ms + 500);
  }

  // ═══════════════════════════ render ═══════════════════════════
  private render(): void {
    const s = this.screen;
    const inRun = s === 'run';
    this.pauseBtn.hidden = !inRun;
    this.acts.hidden = !inRun;
    this.layoutRadar();
    const zone = document.getElementById('joy-zone')!;
    zone.hidden = !inRun;
    if (!inRun) {
      this.handBy.clear();
      releaseInput();
    } else this.refreshKeys();
    if (s !== 'controls') this.binding = null;
    document.body.dataset.screen = s;

    const html: Record<Screen, () => string> = {
      loading: () => `<div class="full center"><div class="loading"></div></div>`,
      menu: () => this.menuHtml(),
      hero: () => this.heroHtml(),
      tier: () => this.tierHtml(),
      loadout: () => this.loadoutHtml(),
      controls: () => this.controlsHtml(),
      mods: () => this.modsHtml(),
      daily: () => this.dailyHtml(),
      records: () => this.recordsHtml(),
      settings: () => this.settingsHtml(),
      run: () => '',
      levelup: () => this.levelUpHtml(),
      core: () => this.coreHtml(),
      forge: () => this.forgeHtml(),
      shrine: () => this.shrineHtml(),
      mutate: () => this.mutateHtml(),
      route: () => this.routeHtml(),
      shop: () => this.shopHtml(),
      pact: () => this.pactHtml(),
      bounty: () => this.bountyHtml(),
      stamp: () => this.stampHtml(),
      stamps: () => this.stampsHtml(),
      chain: () => this.chainHtml(),
      pause: () => this.pauseHtml(),
      map: () => this.mapHtml(),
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
    // ร้านค้า: แถวที่เพิ่งซื้อ/ขายจะหายหรือกดไม่ได้ — ตัวชี้ต้องอยู่ในรายการเดิม (แถวลำดับเดียวกัน) ไม่กระโดดไปปุ่ม "ออกจากร้าน"
    const shopRow = act === 'shop-buy' || act === 'shop-sell' || act === 'stamp-sel' || act === 'stamp-to' ? act : '';
    const shopIdx = shopRow ? [...this.screenEl.querySelectorAll(`button[data-act="${shopRow}"]:not([disabled])`)].indexOf(cur!) : -1;
    this.screenEl.classList.toggle('enter', !same);
    this.screenEl.innerHTML = html[s]();
    this.renderedScreen = s;
    if (scroll) this.screenEl.querySelector('.full')?.scrollTo(0, scroll);
    // ตัวชี้สีเขียวคือโฟกัสจริงของคีย์บอร์ด: Enter ต้องยิงตัวเลือกที่ตัวชี้อยู่เสมอ
    const shopRows = shopRow ? [...this.screenEl.querySelectorAll<HTMLElement>(`button[data-act="${shopRow}"]:not([disabled])`)] : [];
    const target =
      (keep && this.screenEl.querySelector<HTMLElement>(keep)) ||
      shopRows[Math.min(Math.max(shopIdx, 0), shopRows.length - 1)] ||
      this.screenEl.querySelector<HTMLElement>('[data-default]:not([disabled]), .cards > .card:not([disabled])');
    this.rendering = true;
    target?.focus({ preventScroll: true });
    this.rendering = false;

    if (s === 'map') this.paintMap();
    const cv = s === 'hero' ? this.screenEl.querySelector<HTMLCanvasElement>('#skill-preview') : null;
    this.simCard = this.armed = -1;
    if (cv) this.preview.mount(cv, { hero: HERO_MAP[this.hero], passive: this.passiveOf(HERO_MAP[this.hero]), heroTex: heroTexture(this.hero), skill: SKILL_MAP[this.pvSkill], level: this.pvLevel });
    else if (s === 'levelup' && !SIM_FLOAT.matches) {
      // จอใหญ่: จอจำลองอยู่เหนือการ์ดตลอด — เริ่มที่ใบที่ตัวชี้อยู่
      const on = target?.matches('.cards > .card') ? Number(target.dataset.arg) : 0;
      this.showSim(on);
    } else this.preview.stop();
  }

  // ═══════════════════════════ level-up preview ═══════════════════════════
  /**
   * สกิลที่จอจำลองแสดงเมื่อชี้การ์ดใบหนึ่ง (จากสถานะรอบหลังเลือกใบนั้น):
   * การ์ดสกิล = สกิลใบนั้น, การ์ดอื่น = สกิลที่เพิ่งปลุกพลัง > สกิลที่ดาเมจ/วิเพิ่มมากที่สุด > สกิลที่แรงที่สุดของบิลด์
   */
  private simSkill(o: Offer, run: RunState, next: RunState): OwnedSkill | undefined {
    if (o.kind === 'skill_new' || o.kind === 'skill_up' || o.kind === 'hone') return next.getSkill(o.id);
    const woke = next.skills.find((s) => s.evolved && !run.getSkill(s.def.id)?.evolved);
    if (woke) return woke;
    let best: OwnedSkill | undefined;
    let top = 0.05;
    for (const s of next.skills) {
      const was = run.getSkill(s.def.id);
      const gain = skillDps(next, s) - (was ? skillDps(run, was) : 0);
      if (gain > top) [best, top] = [s, gain];
    }
    if (best) return best;
    top = -1;
    for (const s of next.skills) {
      const v = skillDps(next, s);
      if (v > top) [best, top] = [s, v];
    }
    return best;
  }

  /** ย้ายจอจำลองไปแสดงการ์ดใบที่ i: จำลองสกิลด้วยบิลด์หลังเลือกใบนั้น (ค่าสกิล + กลายพันธุ์ + ไอเทม + พร) */
  private showSim(i: number): void {
    const run = this.run;
    const o = this.levelUp?.offers[i];
    const box = this.screenEl.querySelector<HTMLElement>('.lv-sim');
    const cv = box?.querySelector<HTMLCanvasElement>('canvas');
    const cap = box?.querySelector<HTMLElement>('.lv-cap');
    if (!run || !o || !box || !cv || !cap || i === this.simCard) return;
    const next = run.whatIf(o);
    const s = this.simSkill(o, run, next);
    if (!s) return;
    this.simCard = i;
    // จอลอย: ไปอยู่ฝั่งตรงข้ามกับใบที่ดู จะได้ไม่บังใบนั้น
    const r = this.screenEl.querySelectorAll<HTMLElement>('.cards > .card')[i]?.getBoundingClientRect();
    box.classList.toggle('left', !!r && r.left + r.width / 2 > window.innerWidth / 2);
    box.classList.add('show');
    const isSkill = o.kind === 'skill_new' || o.kind === 'skill_up' || o.kind === 'hone';
    // การ์ดที่ไม่ใช่สกิลแต่ทำให้สกิลปลุกพลังทันที (ไอเทมคู่ของสกิลเลเวลเต็ม): จอแสดงร่างปลุกพลังนั้น
    const woke = s.evolved && !run.getSkill(s.def.id)?.evolved;
    const picked = o.kind === 'item' ? t(ITEM_MAP[o.id].name) : o.kind === 'heal' ? t('healOption') : o.kind === 'vigor' ? t('vigorOption') : t('mightOption');
    cap.innerHTML = `<h3>${t('simTitle')}</h3>
      <div class="pv-head">
        <span class="ico cell">${this.icon(s.def.id)}</span>
        <div><b>${esc(t(s.evolved ? s.def.evoName : s.def.name))}</b><p class="tag">${s.evolved ? this.icon('evo', 's') + esc(t('simEvolved')) : t('lv', { n: s.level })}</p></div>
      </div>
      <p class="hint">${esc(isSkill ? t('simSkill') : t(woke ? 'simWoke' : 'simMain', { name: picked }))}</p>
      ${TOUCH ? '' : `<p class="hint how">${t('simHow')}</p>`}`;
    const stats = { ...next.stats, critChance: Math.min(1, next.stats.critChance + (s.flags.crit ?? 0)) };
    this.preview.mount(cv, {
      hero: run.hero,
      passive: run.passive,
      heroTex: heroTexture(run.hero.id),
      skill: s.def,
      level: s.level,
      // สัดส่วนจริงของกรอบบนจอ (ขอบ 3px ทำให้ไม่ใช่ 2:1 เป๊ะ) — ภาพจะไม่ถูกบีบ
      aspect: cv.clientWidth ? cv.clientHeight / cv.clientWidth : SIM_ASPECT,
      build: { cast: next.cast(s), evolved: s.evolved, stats, summonMul: 1 + next.fx.minionDmg },
    });
  }

  /** จอสัมผัส: แตะครั้งแรก — ติดป้าย "แตะอีกครั้งเพื่อเลือก" ที่ใบนั้นและย้ายจอจำลองมา */
  private armCard(i: number): void {
    this.armed = i;
    const cards = this.screenEl.querySelectorAll<HTMLElement>('.cards > .card');
    cards.forEach((c, k) => c.classList.toggle('armed', k === i));
    // Safari บน iOS ไม่ย้ายโฟกัสให้ปุ่มที่แตะ — ย้ายเอง ตัวชี้จะได้อยู่ใบเดียวกับที่แตะ
    cards[i]?.focus({ preventScroll: true });
    this.showSim(i);
  }

  private renderedScreen: Screen | null = null;

  private heroImg(id: HeroId, cls = 'hero-img'): string {
    return this.texImg(heroTexture(id), cls);
  }

  private texImg(key: string, cls: string): string {
    const src = this.game.textures.exists(key) ? this.game.textures.getBase64(key) : '';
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
  private hl(line: string, worse = false): string {
    const s = esc(line);
    const arrow = s.lastIndexOf('→ ');
    if (arrow >= 0) return `${s.slice(0, arrow + 2)}<b class="${worse ? 'loss' : 'gain'}">${s.slice(arrow + 2)}</b>`;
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
    heroes.forEach((id, i) => spots[i] && items.push([heroTexture(id), ...spots[i]]));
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
          ${modsUnlocked() ? `<button class="pick" data-act="hunt">${t('hunt')}</button>` : `<button class="pick" disabled>${this.icon('lock', 's')} ${t('huntLocked')}</button>`}
          <button class="pick" data-act="records">${t('records')}</button>
          <button class="pick" data-act="settings">${t('settings')}</button>
        </nav>
        <p class="hint">${this.howTo()}</p>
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
          <h4>${t('passive2')}: <span class="acc">${esc(t(h.passive2.name))}</span></h4>
          <p class="hd-text">${esc(t(h.passive2.desc))}${
            save.feats.includes(`${h.id}_passive`) ? '' : ` <span class="lockline">${this.icon('lock', 's')} ${esc(t(FEAT_MAP[`${h.id}_passive`].desc))}</span>`
          }</p>
          <h4>${t('ability')}: <span class="acc">${this.icon(`ult_${h.ability.id}`, 's')} ${esc(t(h.ability.name))}</span></h4>
          <p class="hd-text">${esc(t(h.ability.desc))} (${t('abilityCd', { n: h.ability.cooldown })})<br><small>${esc(t('comboDesc', { d: t(h.ability.combo) }))}</small></p>
          <h4>${t('ability2')}: <span class="acc">${this.icon(`ult_${h.ability2.id}`, 's')} ${esc(t(h.ability2.name))}</span></h4>
          <p class="hd-text">${esc(t(h.ability2.desc))} (${t('abilityCd', { n: h.ability2.cooldown })})${
            masteryLevel(save.mastery[h.id] ?? 0) >= ULT2_UNLOCK ? '' : ` <span class="lockline">${this.icon('lock', 's')} ${t('needMastery', { n: ULT2_UNLOCK })}</span>`
          }</p>
          <p class="hd-text"><small>${esc(t('comboDesc', { d: t(h.ability2.combo) }))}</small></p>
          <p class="note">${this.icon('dash', 's')} ${t('dashNote', { n: DASH.cooldown, u: DODGE.ult, c: DODGE.crit })}</p>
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
    const bonus = this.bonusCount(h, d);
    const type = ` (${t(d.dmgType === 'phys' ? 'dmgPhys' : 'dmgMagic')})`;
    const vars = { skill: t(d.name), cd: `${st.cooldown}`, n: st.count + bonus, dmg: st.damage, type };
    return `${t(d.kind === 'projectile' ? 'attackLine' : 'attackLineOther', vars)} — ${t(BEHAVIOUR_INFO[d.behaviour])}`;
  }

  /** จำนวนที่ฮีโร่ได้เพิ่มเองตั้งแต่เริ่ม: กระสุนของสายยิง / ลูกสมุนของสายอัญเชิญ */
  private bonusCount(h: HeroDef, d: SkillDef): number {
    const p = this.passiveOf(h);
    if (d.kind === 'projectile') return (h.stats.projectiles ?? 0) + (p.mods?.projectiles ?? 0);
    return d.kind === 'summon' && p.id === 'legion' ? LEGION_MINIONS : 0;
  }

  /** ความสามารถติดตัวที่เลือกไว้ในชุดเตรียม */
  private passiveOf(h: HeroDef): PassiveDef {
    return loadoutOf(h.id).passive === 1 ? h.passive2 : { id: h.passive, name: h.passiveName, desc: h.passiveDesc };
  }

  /** การกลายพันธุ์ทั้ง 3 กิ่งของสกิล (หน้าเลือกฮีโร่) */
  private mutListHtml(d: SkillDef): string {
    const rows = MUT_TIERS
      .map((tier) => {
        const opts = mutationsFor(d.id, tier);
        if (!opts.length) return '';
        return `<dt>${tier === 3 ? this.icon('evo', 's') + esc(t('mutEvo')) : `Lv ${MUT_LEVELS[tier - 1]}`}</dt><dd>${opts.map((m) => `<span><b>${esc(t(m.name))}</b> ${esc(t(m.desc))}</span>`).join('')}</dd>`;
      })
      .join('');
    return rows ? `<h4>${this.icon('mutate', 's')} ${t('mutations')}</h4><dl class="muts inset">${rows}</dl>` : '';
  }

  /** จำนวนครั้ง/วิ โดยประมาณ สำหรับคอลัมน์ ดาเมจ/วิ≈ */
  private dpsOf(d: SkillDef, st: SkillStats, bonus: number): number {
    const c = limitCast(d.behaviour, st, bonus).st;
    return baseDps(d, c, c.count);
  }

  /** ตารางค่าสกิล Lv1–5 + ★ ของสกิลที่กำลังดู (กดแถวเพื่อดูตัวอย่างเลเวลนั้น) */
  private skillTableHtml(h: HeroDef): string {
    const d = SKILL_MAP[this.pvSkill] ?? SKILL_MAP[h.startSkill];
    const bonus = this.bonusCount(h, d);
    const rows = [...d.levels, d.evolved]
      .map((st, i) => {
        const lvl = i + 1;
        const evo = lvl > SKILL_MAX_LEVEL;
        // ค่าที่ใช้จริง: จำนวนหลังชนเพดาน ส่วนเกินรวมอยู่ในดาเมจแล้ว
        const c = limitCast(d.behaviour, st, bonus);
        return `<tr class="${lvl === this.pvLevel ? 'on' : ''} ${evo ? 'evo' : ''}" data-act="pv-level" data-arg="${lvl}">
          <td>${evo ? this.icon('evo') : lvl}</td><td>${c.st.damage}</td><td>${+st.cooldown.toFixed(2)}s</td><td>${c.st.count}</td>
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
    const p = this.passiveOf(h);
    const bonus = d.kind === 'projectile' ? this.bonusCount(h, d) : 0;
    const isStart = d.id === h.startSkill;
    const bonuses: string[] = [];
    if (bonus) bonuses.push(t('bonusMultishot', { name: t(p.name) }));
    if (p.id === 'hex' && d.dmgType === 'magic') bonuses.push(t('bonusHex', { name: t(p.name) }));
    if (p.id === 'hex' && d.dmgType === 'phys') bonuses.push(t('bonusHexPhys', { name: t(p.name), n: Math.round(HEX_PER_STACK * HEX_MAX_STACKS * 100) }));
    if (p.id === 'mark') bonuses.push(t('bonusMark', { name: t(p.name) }));
    if (p.id === 'hide' && d.kind === 'other') bonuses.push(t('bonusHide', { name: t(p.name), pct: Math.round(HIDE_DMG * 100) }));
    if (p.id === 'legion' && d.kind === 'summon') bonuses.push(t('bonusLegion', { name: t(p.name), n: LEGION_MINIONS, pct: Math.round(LEGION_DMG * 100) }));
    if (loadoutOf(h.id).passive === 1) bonuses.push(`${t(p.name)} — ${t(p.desc)}`);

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
          <p class="tag">${t(KIND_KEY[d.kind])} · ${this.icon(d.dmgType === 'phys' ? 'phys' : 'magic', 's')} ${t(d.dmgType === 'phys' ? 'dmgPhys' : 'dmgMagic')}</p>
        </div>
      </div>
      <p class="hd-text">${esc(t(evo ? d.evoDesc : d.desc))} — ${esc(t(BEHAVIOUR_INFO[d.behaviour]))}</p>
      ${d.element ? `<p class="note">${this.icon(d.element, 's')} ${esc(t('elementLine', { el: t(ELEMENTS[d.element].name), fx: t(ELEMENTS[d.element].effect) }))}</p>` : ''}
      <p class="note">${this.icon(d.catalyst, 's')} ${esc(t('catalystLine', { item: t(ITEM_MAP[d.catalyst].name) }))}</p>
      ${bonuses.length ? `<p class="hd-bonus">${t('heroBonus')}: ${bonuses.map((b) => this.ar(esc(b))).join(' · ')}</p>` : ''}
      <h4>${t('livePreview')}</h4>
      <canvas id="skill-preview" class="pv-canvas"></canvas>
      <div class="lv-tabs">${lvTabs}</div>
      ${this.mutListHtml(d)}
      <h4>${t('otherSkills')}</h4>
      <div class="sk-chips">${others}</div>`;
  }

  private tierHtml(): string {
    const top = Math.max(...TIERS.filter((tr) => isTierUnlocked(tr.tier)).map((tr) => tr.tier));
    const rows = TIERS.map((tr) => {
      const ok = isTierUnlocked(tr.tier);
      const cleared = save.highestCleared >= tr.tier;
      const best = save.hunt[tr.tier];
      const reward = this.hunting
        ? best ? t('huntBestRow', { n: best.n, max: HUNT_TOTAL, t: fmtTime(best.t) }) : t('huntNone')
        : tr.reward?.title ? `${this.icon('medal', 's')} ${esc(t(tr.reward.title))}` : '';
      return `<button class="tier pick ${tr.tier === top ? 'primary' : ''}" ${tr.tier === top ? 'data-default' : ''} data-act="pick-tier" data-arg="${tr.tier}" aria-label="${t('tier', { n: tr.tier })}" ${ok ? '' : 'disabled'}>
        <span class="tier-no cell">${tr.tier}</span>
        <span class="tier-n">${esc(t(THEMES[tr.theme].name))} ${cleared ? this.icon('check', 's') : ''}</span>
        <span class="tier-mult">HP ×${tr.hp} · DMG ×${tr.dmg}${this.hunting ? '' : ` · ${t('tierStages', { n: STAGES })}`}</span>
        <span class="tier-reward">${ok ? reward : `${this.icon('lock', 's')} ${t('unlockByTier', { n: tr.tier - 1 })}`}</span>
      </button>`;
    }).join('');
    const h = HERO_MAP[this.hero];
    return `<div class="full field col has-scene">
      ${this.sceneHtml('side', [this.hero])}
      <header class="bar"><button class="btn small back" data-act="back-hero">${t('back')}</button><h2>${this.hunting ? `${this.icon('skull')}${t('hunt')}` : t('chooseTier')}</h2><span class="bar-end"><button class="btn small" data-act="loadout">${this.icon('scroll')}${t('loadout')}</button>${
        modsUnlocked() && !this.hunting ? `<button class="btn small ${this.modCount() ? 'toggle on' : ''}" data-act="mods">${this.icon('skull')}${t('modsCount', { n: this.modCount() })}</button>` : ''
      }<span class="chip win">${this.heroImg(h.id, 'chip-img')} ${esc(t(h.name))}</span></span></header>
      <div class="tiers list win">${rows}</div>
      ${this.hunting ? `<p class="hint">${t('huntDesc', { n: HUNT_TOTAL })}</p>` : ''}
    </div>`;
  }

  /** ชุดเตรียมก่อนรอบ: ท่าไม้ตาย / การพุ่ง / เครื่องราง — ปลดล็อกด้วยความชำนาญของฮีโร่ตัวนั้น */
  private loadoutHtml(): string {
    const h = HERO_MAP[this.hero];
    const lv = masteryLevel(save.mastery[h.id] ?? 0);
    const lo = loadoutOf(h.id);
    // need = ระดับความชำนาญที่ต้องมี หรือ id ความสำเร็จที่ต้องทำ, icon = ชื่อไอคอน หรือ texture ของฮีโร่
    const row = (arg: string, on: boolean, need: number | string, icon: string, name: string, desc: string, extra: string, def = false) => {
      const ok = typeof need === 'string' ? !need || save.feats.includes(need) : lv >= need;
      const side = ok ? extra : `${this.icon('lock', 's')} ${typeof need === 'string' ? '' : t('needMastery', { n: need })}`;
      return `<button class="tier pick ${side ? '' : 'span'}" ${def ? 'data-default' : ''} data-act="set-loadout" data-arg="${arg}" role="radio" aria-checked="${on}" ${ok ? '' : 'disabled'}>
        <span class="tier-no cell">${on ? this.icon('check') : ''}</span>
        <span class="tier-n">${icon.startsWith('hero_') ? this.texImg(icon, 'ic s') : this.icon(icon, 's')} ${esc(name)}</span>
        <span class="tier-mult">${esc(ok || typeof need === 'number' ? desc : `${desc ? `${desc} — ` : ''}${t('unlockBy', { how: t(FEAT_MAP[need].desc) })}`)}</span>
        ${side ? `<span class="tier-reward">${side}</span>` : ''}
      </button>`;
    };
    const ults = [h.ability, h.ability2]
      .map((a, i) => row(`ult:${i}`, lo.ult === i, i ? ULT2_UNLOCK : 1, `ult_${a.id}`, t(a.name), `${t(a.desc)}\n${t('comboDesc', { d: t(a.combo) })}`, t('abilityCd', { n: a.cooldown })))
      .join('');
    const dashes = DASHES.map((d) =>
      row(`dash:${d.id}`, lo.dash === d.id, d.unlock, `dash_${d.id}`, t(d.name), t(d.desc), `${t('dashCd', { n: +(DASH.cooldown * d.cdMul).toFixed(1) })}${d.charges > 1 ? ` · ${t('dashCharges', { n: d.charges })}` : ''}`),
    ).join('');
    const charms = CHARMS.map((c) => row(`charm:${c.id}`, lo.charm === c.id, c.unlock, `charm_${c.id}`, t(c.name), t(c.desc), '')).join('');
    const start = SKILL_MAP[h.startSkill];
    const casts = [
      row('hand:0', !lo.hand, 1, start.id, t('castAuto'), t('castAutoDesc', { skill: t(start.name) }), ''),
      row('hand:1', lo.hand, 1, 'stamp_hand', t('castHand'), `${t('castHandDesc', { skill: t(start.name), tap: HAND.tap, gold: HAND.gold })}${ORDERS[start.behaviour] ? ` — ${t(ORDERS[start.behaviour]!.desc)}` : ''}`, ''),
    ].join('');
    const passives = [{ name: h.passiveName, desc: h.passiveDesc }, h.passive2]
      .map((p, i) => row(`passive:${i}`, lo.passive === i, i ? `${h.id}_passive` : '', i ? 'mutate' : 'evo', t(p.name), t(p.desc), '', lo.passive === i))
      .join('');
    const fit = outfitOf(h.id);
    const skins = [row('skin:', !fit.skin, '', `hero_${h.id}`, t('skinBase'), '', '')]
      .concat(OUTFITS.filter((x) => x.hero === h.id).map((x) => row(`skin:${x.id}`, fit.skin === x.id, x.id, `hero_${x.id}`, t(x.name), '', '')))
      .join('');
    const weapons = WEAPONS.map((w) => row(`weapon:${w.id}`, fit.weapon === w.id, weaponUnlock(h.id, w.id), `wp_${w.id}`, t(w.name), '', '')).join('');
    const group = (key: string, label: string, rows: string) => `<h4 class="list-h" id="lo-${key}">${esc(label)}</h4><div class="list" role="radiogroup" aria-labelledby="lo-${key}">${rows}</div>`;
    return `<div class="full field col has-scene">
      ${this.sceneHtml('side', [this.hero])}
      <header class="bar"><button class="btn small back" data-act="back-tier">${t('back')}</button><h2>${t('loadout')}</h2><span class="chip win">${this.heroImg(h.id, 'chip-img')} ${esc(t(h.name))} · ${t('masteryLv', { n: lv })}</span></header>
      <div class="tiers win loadout">${group('passive', t('passive'), passives)}${group('ult', t('loAbility'), ults)}${group('dash', t('loDash'), dashes)}${group('hand', t('loHand'), casts)}${group('charm', t('loCharm'), charms)}${group('skin', t('loSkin'), skins)}${group('weapon', t('loWeapon'), weapons)}</div>
      <p class="hint">${t('loadoutHint')}</p>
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
    const tabs = (['stats', 'quests', 'bestiary', 'recipes'] as const)
      .map((k) => {
        const label = t(k === 'stats' ? 'tabStats' : k === 'quests' ? 'tabQuests' : k === 'bestiary' ? 'tabBestiary' : 'tabRecipes');
        const n = k === 'quests' ? ` ${save.quests.length}/${QUESTS.length}` : '';
        return `<button class="pick ${k === tab ? 'on' : ''}" ${k === tab ? 'data-default' : ''} data-act="rec-tab" data-arg="${k}" aria-pressed="${k === tab}">${label}${n}</button>`;
      })
      .join('');
    const body = tab === 'stats' ? this.recStatsHtml() : tab === 'quests' ? this.questsHtml() : tab === 'bestiary' ? this.bestiaryHtml() : this.recipesHtml();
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
        <dt>${t('huntBest')}</dt><dd>${this.huntRecord()}</dd>
        ${mastery}
      </dl>
      <h3>${t('titles')}</h3>
      <ul class="titles">${titles}</ul>
      ${save.skinUnlocked ? `<label class="row"><span>${t('spectralSkin')}</span><button class="btn small toggle ${save.useSkin ? 'on' : ''}" data-act="toggle-skin" aria-pressed="${save.useSkin}">${save.useSkin ? t('on') : t('off')}</button></label>` : ''}`;
  }

  /** สถิติล่าบอสของระดับสูงสุดที่เคยเล่น */
  private huntRecord(): string {
    const top = Math.max(0, ...Object.keys(save.hunt).map(Number));
    const r = save.hunt[top];
    return r ? `${t('tier', { n: top })} · ${r.n}/${HUNT_TOTAL} · ${fmtTime(r.t)}` : '-';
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
      const wk = this.weakHtml(d);
      return `<li class="beast"><span class="cell">${img}</span><span><b>${esc(t(d.name))}</b><small class="acc">${t(d.kind === 'warden' ? 'seenTimes' : 'slain', { n })}</small>${wk ? `<small class="wk">${wk}</small>` : ''}<small>${esc(t(d.tip))}</small></span></li>`;
    }).join('');
    // คุณสมบัติของอีลิต: สีของกรอบ = สีที่ตัวอีลิตถูกย้อมในสนาม
    const affixes = AFFIX_IDS.map((id) => {
      const a = AFFIXES[id];
      return `<li><i class="swatch" style="background:#${a.tint.toString(16).padStart(6, '0')}"></i><b>${esc(t(a.name))}</b><small>${esc(t(a.desc))}</small></li>`;
    }).join('');
    return `<ul class="beasts">${cards}</ul><h3>${t('affixes')}</h3><ul class="affixes">${affixes}</ul>`;
  }

  /** "แพ้ ไฟ · ต้าน พิษ" ของศัตรู (ว่าง = ไม่มีทั้งคู่) */
  private weakHtml(d: EnemyDef): string {
    const part = (label: string, el?: Element) => (el ? `${label} ${this.icon(el, 's')} ${esc(t(ELEMENTS[el].name))}` : '');
    return [part(t('weakTo'), d.weak), part(t('resists'), d.resist)].filter(Boolean).join(' · ');
  }

  /** ปฏิกิริยาธาตุ 6 แบบ และสูตรผสมทั้งหมด: ผล ← วัตถุดิบ 2 ชิ้น (ขั้น 2 ก่อน แล้วตามด้วยวัตถุโบราณ) */
  private recipesHtml(): string {
    const part = (id: string) => `<span class="rp">${this.icon(id, 's')} ${esc(t(ITEM_MAP[id].name))}</span>`;
    const rows = RECIPES.map((r: Recipe) => {
      const res = ITEM_MAP[r.result];
      const fx = [...formatMods(res.mods), ...(res.desc ? [t(res.desc)] : [])].join(' · ');
      return `<li class="quest recipe-row t${res.tier}">
        <span class="cell">${this.icon(res.id)}</span>
        <span class="q-main"><b>${esc(t(res.name))} <small class="acc">${t('itemTier', { n: res.tier })}</small></b><small>${esc(fx)}</small></span>
        <span class="q-side">${part(r.a)}<span class="rp">+ ${this.icon(r.b, 's')} ${esc(t(ITEM_MAP[r.b].name))}</span></span>
      </li>`;
    }).join('');
    // ปฏิกิริยาธาตุ: คู่ธาตุ → ผล (กรอบสีเดียวกับเอฟเฟกต์ในสนาม)
    const reacts = REACTION_IDS.map((id) => {
      const r = REACTIONS[id];
      const [a, b] = r.pair;
      const el = (x: Element) => `<span class="rp">${this.icon(x, 's')} ${esc(t(ELEMENTS[x].name))}</span>`;
      return `<li class="quest recipe-row react-row">
        <span class="cell" style="--rc:#${r.color.toString(16).padStart(6, '0')}">${this.icon(a, 's')}${this.icon(b, 's')}</span>
        <span class="q-main"><b>${esc(t(r.name))}</b><small>${esc(t(r.desc))}</small></span>
        <span class="q-side">${el(a)}<span class="rp">+ ${this.icon(b, 's')} ${esc(t(ELEMENTS[b].name))}</span></span>
      </li>`;
    }).join('');
    const sk = (id: string) => `${this.icon(id, 's')} ${esc(t(SKILL_MAP[id].name))}`;
    const pairs = PAIRS.map(
      (p) => `<li class="quest recipe-row react-row"><span class="cell" style="--rc:#feae34">${this.icon(p.a, 's')}${this.icon(p.b, 's')}</span>
        <span class="q-main"><b>${esc(t(p.name))}</b><small>${esc(t(p.desc))}</small></span>
        <span class="q-side"><span class="rp">${sk(p.a)}</span><span class="rp">+ ${sk(p.b)}</span></span></li>`,
    ).join('');
    const chains = CHAIN_IDS.map(
      (id) => `<li class="quest done"><span class="cell">${this.icon(CHAIN_ON[id].icon)}</span><span class="q-main"><b>${esc(t(CHAIN_ON[id].name))}</b><small>${esc(t(CHAIN_ON[id].desc, { skill: t('chainAny') }))}</small></span><span></span></li>`,
    ).join('');
    return `<h3>${t('reactionsTitle')}</h3><p class="note">${t('reactionsHint')}</p><ul class="quests">${reacts}</ul>
      <h3>${t('pairs')}</h3><p class="note">${t('pairsHint')}</p><ul class="quests">${pairs}</ul>
      <h3>${t('chains')}</h3><p class="note">${t('chainsHint')}</p><ul class="quests">${chains}</ul>
      <h3>${t('flair')}</h3><p class="note">${t('flairHint', { n: FLAIR.hold })}</p>
      <h3>${t('stamps')}</h3><p class="note">${t('stampsHint', { n: STAMP_SLOTS })}</p>${this.stampListHtml()}
      <h3>${t('itemRecipes')}</h3><p class="note">${t('recipesHint')}</p><ul class="quests">${rows}</ul>`;
  }

  /** วิธีเล่นบรรทัดเดียว ตามโหมดเดินและปุ่มที่ตั้งไว้ */
  private howTo(): string {
    if (TOUCH) return t('howToTouch');
    return esc(t('howToMove', { move: t(settings.move === 'follow' ? 'moveByFollow' : settings.move === 'hold' ? 'moveByHold' : 'moveByKeys'), dash: this.keyOf('dash'), ult: this.keyOf('ult'), map: this.keyOf('map') }));
  }

  private handHint(): string {
    return TOUCH ? t('handTouchHint') : esc(t('handKeyHint', { key: this.keyOf('hand') }));
  }

  /** การควบคุม: เดินด้วยอะไร เล็งแบบไหน และปุ่มของแต่ละคำสั่ง (ช่องละปุ่ม คำสั่งละ 2 ช่อง) */
  private controlsHtml(): string {
    const pick = <T extends string>(act: string, cur: T, list: readonly (readonly [T, StringKey])[]) =>
      `<span class="opts" role="radiogroup">${list.map(([v, k]) => `<button class="btn small toggle ${cur === v ? 'on' : ''}" data-act="${act}" data-arg="${v}" role="radio" aria-checked="${cur === v}">${t(k)}</button>`).join('')}</span>`;
    const names = ACT_NAMES;
    const slot = (a: ActionId, i: 0 | 1) => {
      const wait = this.binding?.a === a && this.binding.slot === i;
      const code = settings.binds[a][i];
      return `<button class="btn small key ${wait ? 'wait' : ''}" data-act="bind" data-arg="${a}:${i}" aria-label="${esc(`${t(names[a])} ${i + 1}: ${code ? this.keyLabel(code) : t('bindNone')}`)}">${wait ? '…' : code ? esc(this.keyLabel(code)) : '—'}</button>`;
    };
    const onField = this.settingsReturn !== 'pause';
    const about = settings.move === 'follow' ? 'moveFollowDesc' : settings.move === 'hold' ? 'moveHoldDesc' : 'moveKeysDesc';
    return `<div class="full ${onField ? 'field has-scene' : 'dim'} center">
      ${onField ? this.sceneHtml('side') : ''}
      <div class="panel win modal pop controls">
        <h2>${t('controls')}</h2>
        <div class="row"><span>${t('moveMode')}</span>${pick('move', settings.move, [['keys', 'moveKeys'], ['follow', 'moveFollow'], ['hold', 'moveHold']])}</div>
        <p class="note">${t(about)}</p>
        <div class="row"><span>${t('aimMode')}</span>${pick('aim-mode', settings.aim, [['hold', 'aimHold'], ['toggle', 'aimToggle']])}</div>
        <div class="row"><span>${t('moveArrow')}</span><button class="btn small toggle ${settings.moveArrow ? 'on' : ''}" data-act="toggle" data-arg="moveArrow" aria-pressed="${settings.moveArrow}">${settings.moveArrow ? t('on') : t('off')}</button></div>
        <p class="note bind-note" role="status">${esc(this.bindMsg || t('bindHint'))}</p>
        ${ACTION_IDS.map((a) => `<div class="row"><span>${t(names[a])}</span><span class="opts">${slot(a, 0)}${slot(a, 1)}</span></div>`).join('')}
        <div class="cmd"><button class="pick primary" data-default data-act="back-controls">${t('back')}</button><button class="pick" data-act="bind-reset">${t('bindReset')}</button></div>
      </div>
    </div>`;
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
        <div class="row"><span>${t('radar')}</span><span>
          ${(['off', 'small', 'large'] as const).map((r) => `<button class="btn small toggle ${settings.radar === r ? 'on' : ''}" data-act="radar" data-arg="${r}" aria-pressed="${settings.radar === r}">${t(r === 'off' ? 'off' : r === 'small' ? 'radarSmall' : 'radarLarge')}</button>`).join('\n          ')}
        </span></div>
        ${TOUCH ? '' : `<div class="row"><span>${t('controls')}</span><button class="btn small" data-act="controls">${t('controlsOpen')}</button></div>`}
        <div class="row"><span>${t('language')}</span><span>
          <button class="btn small toggle ${lang === 'th' ? 'on' : ''}" data-act="lang" data-arg="th" aria-pressed="${lang === 'th'}">ไทย</button>
          <button class="btn small toggle ${lang === 'en' ? 'on' : ''}" data-act="lang" data-arg="en" aria-pressed="${lang === 'en'}">English</button>
        </span></div>
        <div class="cmd"><button class="pick primary" data-default data-act="back-settings">${t('back')}</button></div>
      </div>
    </div>`;
  }

  /** แถว "ก่อน → หลัง" ของดาเมจ/วิรวมทั้งบิลด์ (ค่าประมาณ) — ไม่คืนอะไรถ้าไม่เปลี่ยน */
  private dpsRow(run: RunState, next: RunState): AfterRow | null {
    const a = totalDps(run);
    const b = totalDps(next);
    if (Math.abs(b - a) < 0.05) return null;
    const f = (v: number) => (v < 10 ? `${+v.toFixed(1)}` : `${Math.round(v)}`);
    const pct = a > 0 ? Math.round((b / a - 1) * 100) : 0;
    return { label: t('dpsEst'), from: f(a), to: f(b), worse: b < a, pct: pct ? `${pct > 0 ? '+' : '−'}${Math.abs(pct)}%` : '' };
  }

  /** บล็อก "หลังเลือก": ค่าที่จะเปลี่ยนแบบก่อน → หลัง ตามด้วยสิ่งที่จะเกิดทันที (ผสมไอเทม / ปลุกพลัง) */
  private afterHtml(rows: AfterRow[], notes: string[]): string {
    if (!rows.length && !notes.length) return '';
    const r = rows
      .map(
        (x) =>
          `<span class="af-row"><span>${esc(x.label)}</span><span class="v">${esc(x.from)}${this.ar('→')}<b class="${x.worse ? 'loss' : 'gain'}">${esc(x.to)}</b>${x.pct ? `<em class="${x.worse ? 'loss' : ''}">${esc(x.pct)}</em>` : ''}</span></span>`,
      )
      .join('');
    return `<span class="after inset"><small>${t('afterPick')}</small>${r}${notes.map((n) => `<span class="recipe ready">${esc(n)}</span>`).join('')}</span>`;
  }

  private offerCard(o: Offer, i: number): string {
    const run = this.run;
    // สถานะรอบถ้าเลือกใบนี้ — ทุกค่าในบล็อก "หลังเลือก" คำนวณจากคู่นี้
    const next = run?.whatIf(o);
    let icon = '';
    let name = '';
    let tag = '';
    // lines / foot = HTML ที่ escape แล้ว, rows / notes = ข้อความดิบ
    let lines: string[] = [];
    const rows: AfterRow[] = [];
    const notes: string[] = [];
    let foot = '';
    let isNew = false;
    let cls = '';
    const dps = run && next ? this.dpsRow(run, next) : null;
    // สกิลที่จะปลุกพลังเองทันทีเมื่อเลือกใบนี้ (เลเวลเต็ม + มีไอเทมคู่)
    for (const s of next?.skills ?? []) {
      if (s.evolved && !run?.getSkill(s.def.id)?.evolved) notes.push(t('evolvesNow', { skill: t(s.def.name), name: t(s.def.evoName) }));
    }
    switch (o.kind) {
      case 'skill_new':
      case 'skill_up': {
        const d = SKILL_MAP[o.id];
        icon = this.icon(d.id);
        name = t(d.name);
        tag = `${t(KIND_KEY[d.kind])} · ${t(d.dmgType === 'phys' ? 'dmgPhys' : 'dmgMagic')}`;
        cls = 'c-skill';
        if (o.kind === 'skill_new') {
          isNew = true;
          lines = [this.ar(esc(t(d.desc)))];
          if (d.element) lines.push(this.elementLine(d.element, run));
          for (const p of PAIRS) {
            const other = p.a === d.id ? p.b : p.b === d.id ? p.a : '';
            if (other && run?.getSkill(other)) lines.push(`<span class="recipe ready">${esc(t('pairWith', { skill: t(SKILL_MAP[other].name), name: t(p.name) }))}</span>`);
          }
          lines.push(this.catalystLine(d.catalyst, !!run?.hasCatalyst(d)));
          if (dps) rows.push(dps);
          if (run && next) rows.push({ label: t('rowSkillSlots'), from: `${run.skills.length}/${run.skillSlots}`, to: `${next.skills.length}/${next.skillSlots}`, worse: false });
          foot = this.pips(0, 1);
        } else {
          const own = run?.getSkill(d.id);
          const after = next?.getSkill(d.id);
          const cur = own?.level ?? 1;
          tag = `${t('lv', { n: cur })} → ${cur + 1 >= SKILL_MAX_LEVEL ? t('lvMax') : t('lv', { n: cur + 1 })}`;
          // ค่าที่แสดง = ตัวเลขจริงในสนาม (รวมการกลายพันธุ์ที่เลือกไว้ และร่างปลุกพลังถ้าใบนี้ทำให้ปลุกทันที)
          rows.push(...(run && next && own && after ? skillDiffRows(run.shown(own), next.shown(after)) : skillDiffRows(d.levels[cur - 1], d.levels[cur])));
          if (dps) rows.push(dps);
          const branch = MUT_LEVELS.indexOf(cur + 1 as 3 | 5);
          if (branch >= 0 && mutationsFor(d.id, (branch + 1) as 1 | 2).length) lines.push(`<span class="recipe ready">${this.icon('mutate', 's')} ${esc(t('mutNext'))}</span>`);
          // ใบที่ทำให้เลเวลเต็มแต่ยังไม่มีไอเทมคู่: บอกว่าต้องหาชิ้นไหน
          if (cur + 1 >= SKILL_MAX_LEVEL && !after?.evolved) lines.push(this.catalystLine(d.catalyst, false));
          foot = this.pips(cur, cur + 1);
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
        const held = run?.items ?? [];
        // มีคู่ผสมอยู่แล้ว: ชิ้นนี้หายไปกลายเป็นของขั้นสูงทันที — ค่าที่แสดงคือผลหลังผสม
        const result = next && !next.items.includes(it.id) ? ITEM_MAP[next.items[next.items.length - 1]] : undefined;
        const desc = result?.desc ?? it.desc;
        // เพิ่มลูกสมุนทั้งที่สกิลอัญเชิญชนเพดานจำนวนแล้ว: บอกว่าได้เป็นดาเมจแทน (จอเตี้ยซ่อน — แถวดาเมจ/วิบอกผลอยู่แล้ว)
        const full = !!run && !!next && next.fx.minions > run.fx.minions && run.skills.some((s) => s.def.kind === 'summon' && run.cast(s).full);
        if (desc) lines.push(esc(t(desc)) + (full ? ` <span class="tall-only">(${esc(t('capNote'))})</span>` : ''));
        if (run && next) {
          rows.push(...statDiffRows(run.stats, next.stats));
          if (dps) rows.push(dps);
          if (next.items.length !== held.length) rows.push({ label: t('rowItemSlots'), from: `${held.length}/${next.itemSlots}`, to: `${next.items.length}/${next.itemSlots}`, worse: false });
        } else lines.push(...formatMods(it.mods).map((l) => this.hl(l)));
        const partnerId = run?.partnerHeld(it.id);
        if (result && partnerId) notes.unshift(t('combinesNow', { a: t(ITEM_MAP[partnerId].name), b: t(result.name) }));
        // ไอเทมคู่ของสกิลที่ถืออยู่แต่เลเวลยังไม่เต็ม: ถือไว้แล้วสกิลจะปลุกพลังเองเมื่อเลเวลเต็ม
        const pair = run?.skills.find((sk) => !sk.evolved && sk.def.catalyst === it.id);
        if (pair && !next?.getSkill(pair.def.id)?.evolved) lines.push(`<span class="recipe ready">${esc(t('catalystFor', { skill: t(pair.def.name) }))}</span>`);
        const r = buildPath(it.id)[0];
        if (r) {
          const partner = ITEM_MAP[r.a === it.id ? r.b : r.a];
          // ยังไม่มีคู่: บอกชื่อชิ้นที่ต้องหา (มีคู่แล้วบอกในบล็อก "หลังเลือก" แทน)
          if (!result) foot += `<span class="recipe">${this.ar(esc(t('combinesWith', { a: t(partner.name), b: t(ITEM_MAP[r.result].name) })))}</span>`;
          foot += this.pathHtml(it.id, held, false);
        }
        break;
      }
      case 'heal':
        icon = this.icon('heal');
        name = t('healOption');
        lines = [esc(t('healDesc', { n: Math.round((run?.potion(DRAUGHT.card) ?? DRAUGHT.card) * 100) }))];
        cls = 'c-misc';
        if (run && next) rows.push({ label: 'HP', from: `${Math.round(run.hp)}/${Math.round(run.stats.maxHp)}`, to: `${Math.round(next.hp)}/${Math.round(next.stats.maxHp)}`, worse: false });
        if (run && next && next.guard > run.guard) rows.push({ label: t('guardLabel'), from: `${Math.round(run.guard)}`, to: `${Math.round(next.guard)}`, worse: false });
        break;
      case 'might':
        icon = this.icon('might');
        name = t('mightOption');
        lines = [esc(t('mightDesc'))];
        cls = 'c-misc';
        if (run && next) rows.push(...statDiffRows(run.stats, next.stats));
        if (dps) rows.push(dps);
        break;
      case 'vigor':
        icon = this.icon('vital_charm');
        name = t('vigorOption');
        lines = [esc(t('vigorDesc', { n: VIGOR_HP }))];
        cls = 'c-misc';
        if (run && next) rows.push(...statDiffRows(run.stats, next.stats));
        break;
      case 'hone': {
        const own = run?.getSkill(o.id);
        const after = next?.getSkill(o.id);
        if (!own || !after) break;
        icon = this.icon(o.id);
        name = t(own.def.evoName);
        tag = t('honeTag', { n: own.hone, m: after.hone });
        cls = 'c-evo';
        lines = [esc(t('honeDesc', { pct: Math.round(HONE_STEP * 100) }))];
        rows.push(...skillDiffRows(run!.shown(own), next!.shown(after)));
        if (dps) rows.push(dps);
        break;
      }
    }
    const canBanish = this.banishMode && (o.kind === 'skill_new' || o.kind === 'item');
    const disabled = this.banishMode && !canBanish;
    return `<button class="card offer lv win pick above pop ${cls} ${canBanish ? 'banishable' : ''}" data-act="card" data-arg="${i}" ${disabled ? 'disabled' : ''}>
      <span class="key" aria-hidden="true">${i + 1}</span>
      ${isNew ? `<span class="flag">${t('new')}</span>` : ''}
      <span class="head"><span class="ico cell">${icon}</span><span class="ttl"><h3>${esc(name)}</h3><p class="tag">${this.ar(esc(tag))}</p></span></span>
      ${lines.length ? `<ul>${lines.map((l) => `<li>${l}</li>`).join('')}</ul>` : ''}
      ${this.afterHtml(rows, notes)}
      <span class="foot">${foot}</span>
      <span class="again">${t('tapAgain')}</span>
    </button>`;
  }

  /**
   * เส้นทางผสมของไอเทมจนสุดสาย: ชิ้นนี้ + คู่ → ผล (+ คู่ → วัตถุโบราณ)
   * กรอบทอง = ถืออยู่, กรอบส้ม = ถือวัตถุดิบของมันอยู่บางส่วน, กรอบเขียว = ชิ้นที่กำลังเสนอ
   */
  private pathHtml(itemId: string, held: readonly string[], own: boolean): string {
    const steps = buildPath(itemId);
    if (!steps.length) return '';
    const chip = (id: string, cls: string) => `<i class="pc ${cls}"><img class="ic s" src="${iconUrl(id)}" alt=""></i>`;
    const state = (id: string) => (held.includes(id) ? 'own' : baseParts(id).some((p) => holdsItem(held, p)) ? 'part' : '');
    const words: string[] = [];
    let cur = itemId;
    let h = chip(cur, own ? 'own' : 'new');
    for (const r of steps) {
      const partner = r.a === cur ? r.b : r.a;
      h += `<i class="plus">+</i>${chip(partner, state(partner))}<i class="arr"></i>${chip(r.result, '')}`;
      words.push(t('pathStep', { a: t(ITEM_MAP[partner].name), b: t(ITEM_MAP[r.result].name) }));
      cur = r.result;
    }
    const label = `${t('buildPath')}: ${t(ITEM_MAP[itemId].name)} ${words.join(' ')}`;
    return `<span class="path" role="img" aria-label="${esc(label)}" title="${esc(label)}">${h}<b>${esc(t(ITEM_MAP[cur].name))}</b></span>`;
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
      <div class="levelup lvup">
        <div class="lv-title">
          <h2>${t('levelUp')}<small>${t('lv', { n: p.level })}</small></h2>
          <p class="sub">${this.banishMode ? t('banishHint') : t(TOUCH ? 'simHowTouch' : 'chooseOne')}</p>
        </div>
        <div class="lv-sim"><canvas class="pv-canvas"></canvas><div class="lv-cap" aria-live="polite"></div></div>
        <div class="cards">${p.offers.map((o, i) => this.offerCard(o, i)).join('')}</div>
        <div class="actions">
          <button class="btn small" data-act="reroll" ${p.rerolls > 0 && !this.banishMode ? '' : 'disabled'}>${this.icon('dice')}${t('reroll', { n: p.rerolls })}</button>
          <button class="btn small ${this.banishMode ? 'danger' : ''}" data-act="banish" ${p.banishes > 0 ? '' : 'disabled'}>${this.banishMode ? t('cancel') : `${this.icon('xmark')}${t('banishMode', { n: p.banishes })}`}</button>
        </div>
      </div>
    </div>`;
  }

  private coreHtml(): string {
    const run = this.run;
    // ค่าจริงของสกิลนี้ในรอบ (รวมกิ่งที่เลือกไว้) ก่อน → หลังปลุกพลัง
    const diff = (id: string) => {
      const own = run?.getSkill(id);
      const d = SKILL_MAP[id];
      return own && run ? skillDiffRows(run.shown(own), run.shown(own, { evolved: true })) : skillDiffRows(d.levels[SKILL_MAX_LEVEL - 1], d.evolved);
    };
    const cards = this.coreOptions
      .map((id) => {
        const d = SKILL_MAP[id];
        return `<button class="card offer win pick above pop c-evo" data-act="evolve" data-arg="${id}">
          <span class="ico cell">${this.icon(d.id)}</span>
          <h3>${esc(t(d.evoName))}</h3>
          <p class="tag">${esc(t(d.name))} ${this.ar('→')} ${this.icon('evo', 's')}</p>
          <ul><li>${esc(t(d.evoDesc))}</li>${diff(id)
            .map((r) => `<li>${this.ar(this.hl(r.text, r.worse))}</li>`)
            .join('')}<li><span class="recipe ready">${this.icon('mutate', 's')} ${esc(t('mutNextEvo'))}</span></li></ul>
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

  /** โครงหน้าต่างการ์ดกลางรอบ (หัวข้อ + คำอธิบาย + การ์ด + ปุ่มใต้การ์ด) */
  private cardsModal(icon: string, title: string, sub: string, cards: string, actions = ''): string {
    return `<div class="full dim center">
      <div class="levelup">
        <h2>${this.icon(icon)}${title}</h2>
        <p class="sub">${sub}</p>
        <div class="cards">${cards}</div>
        ${actions ? `<div class="actions">${actions}</div>` : ''}
      </div>
    </div>`;
  }

  /** หลอมแก่นวิญญาณ: ซ้าย = กิ่งที่เปลี่ยนได้, ขวา = สกิลที่ลับคมได้ (โครงเดียวกับร้านพ่อค้า) */
  private forgeHtml(): string {
    const run = this.run;
    if (!run) return '';
    const swaps = run.skills
      .flatMap((s) =>
        MUT_TIERS.flatMap((tier) => {
          const m = s.muts.find((x) => x.tier === tier);
          if (!m) return [];
          const branch = tier === 3 ? t('mutEvo') : `Lv ${MUT_LEVELS[tier - 1]}`;
          return `<button class="shop-row pick" data-act="forge-swap" data-arg="${s.def.id}:${tier}">
            <span class="cell">${this.icon(s.def.id)}</span>
            <span class="sr-main"><b>${esc(t(m.name))}</b><small>${esc(t(s.evolved ? s.def.evoName : s.def.name))} · ${esc(t(m.desc))}</small></span>
            <span class="sr-price">${esc(branch)}</span>
          </button>`;
        }),
      )
      .join('');
    const hones = run
      .honable()
      .map((s) => {
        const to = run.shown(s, { hone: s.hone + CORE_HONE }).damage;
        return `<button class="shop-row pick" data-act="forge-hone" data-arg="${s.def.id}">
          <span class="cell">${this.icon(s.def.id)}</span>
          <span class="sr-main"><b>${esc(t(s.def.evoName))}</b><small>${this.ar(esc(t('shop_hone_d', { a: run.shown(s).damage, b: to })))}</small></span>
          <span class="sr-price gain">${this.ar(esc(`${s.hone} → ${s.hone + CORE_HONE}`))}</span>
        </button>`;
      })
      .join('');
    const col = (title: string, rows: string, none: string) => `<section><h3>${title}</h3>${rows ? `<div class="list shop-list">${rows}</div>` : `<p class="muted">${none}</p>`}</section>`;
    return `<div class="full dim center">
      <div class="panel win modal wide pop shop">
        <header class="bar"><span></span><h2>${this.icon('core')}${t('forgeTitle')}</h2><span class="chip win pad purse" aria-label="${t('coreTitle')} ${run.cores}">${this.icon('core', 's')} ${run.cores}</span></header>
        <p class="sub">${t('forgeSub')}</p>
        <div class="shop-grid">
          ${col(t('forgeHone', { n: CORE_HONE }), hones, t('forgeNoHone'))}
          ${col(t('forgeSwap'), swaps, t('forgeNoSwap'))}
        </div>
        <div class="cmd"><button class="pick primary" data-default data-esc data-act="forge-close">${t('forgeKeep')}</button></div>
      </div>
    </div>`;
  }

  /** ศาลเจ้า: ถวายเหรียญเลือกพรเอง หรือรับแบบสุ่มฟรี */
  private shrineHtml(): string {
    const cost = this.run?.shrineCost ?? 0;
    const cards = SHRINE_BUFFS.map(
      ({ id }, i) => `<button class="card offer win pick above pop c-misc" data-act="shrine" data-arg="${id}">
        <span class="key" aria-hidden="true">${i + 1}</span>
        <span class="ico cell">${this.icon(SHRINE_ICON[id])}</span>
        <h3>${esc(t(`shrine_${id}` as 'shrine_fury'))}</h3>
        <ul><li>${esc(t(`shrine_${id}_fx` as 'shrine_fury_fx'))}</li><li class="cost">${this.icon('coin', 's')} ${cost}</li></ul>
      </button>`,
    ).join('');
    return this.cardsModal('magic', t('shrineTitle'), esc(t('shrineSub', { n: cost, t: SHRINE_TIME })), cards, `<button class="btn small" data-esc data-act="shrine" data-arg="">${this.icon('dice')}${t('shrineRandom')}</button>`);
  }

  private mutateHtml(): string {
    const p = this.mutate;
    if (!p) return '';
    const run = this.run;
    const d = SKILL_MAP[p.skillId];
    const own = run?.getSkill(d.id);
    // กิ่งที่ 3 เปิดตอนปลุกพลัง ไม่ผูกกับเลเวล
    const lvl = p.tier === 3 ? SKILL_MAX_LEVEL : MUT_LEVELS[p.tier - 1];
    const base = p.tier === 3 ? d.evolved : d.levels[lvl - 1];
    const have: MutationDef[] = own?.muts ?? [];
    const stats = (muts: MutationDef[]) => (run && own ? run.shown(own, { muts }) : applyMutations(base, muts));
    const before = stats(have);
    // เปลี่ยนกิ่ง: แบบใหม่แทนที่แบบเดิมของกิ่งเดียวกัน
    const withMut = (m: MutationDef) => (p.swap ? have.map((x) => (x.id === p.swap ? m : x)) : [...have, m]);
    const cards = p.options
      .map((id, i) => {
        const m = MUT_MAP[id];
        const lines = [esc(t(m.desc)), ...skillDiffRows(before, stats(withMut(m))).map((r) => this.hl(r.text, r.worse))];
        const el = m.flags?.element;
        if (el) lines.push(`<span class="elem">${this.icon(el, 's')} ${esc(t('elementLine', { el: t(ELEMENTS[el].name), fx: t(ELEMENTS[el].effect) }))}</span>`);
        return `<button class="card offer win pick above pop c-mut" data-act="mutate" data-arg="${id}">
          <span class="key" aria-hidden="true">${i + 1}</span>
          <span class="ico cell">${this.icon(d.id)}</span>
          <h3>${esc(t(m.name))}</h3>
          <p class="tag">${esc(t(own?.evolved ? d.evoName : d.name))} · ${p.tier === 3 ? t('mutBranchEvo') : t('mutBranch', { n: p.tier, lv: lvl })}</p>
          <ul>${lines.map((l) => `<li>${this.ar(l)}</li>`).join('')}</ul>
        </button>`;
      })
      .join('');
    const cur = p.swap ? MUT_MAP[p.swap] : undefined;
    if (cur) {
      const skill = t(own?.evolved ? d.evoName : d.name);
      return this.cardsModal('core', t('forgeSwap'), esc(t('swapSub', { name: t(cur.name), skill })), cards, `<button class="btn small" data-esc data-act="mutate" data-arg="">${t('cancel')}</button>`);
    }
    const sub = p.tier === 3 ? t('mutateSubEvo', { skill: t(d.evoName) }) : t('mutateSub', { skill: t(d.name), n: lvl });
    return this.cardsModal('mutate', t('mutateTitle'), esc(sub), cards);
  }

  private routeHtml(): string {
    const p = this.route;
    if (!p) return '';
    const final = p.stage >= STAGES;
    const card = (o: RouteOption, i: number) => {
      const th = THEMES[o.theme];
      const tw = TWISTS[o.twist];
      const boss = ENEMIES[o.boss ?? BOSS_BY_THEME[o.theme]];
      const trait = o.trait && BOSS_TRAITS[o.trait];
      const rw = ROUTE_REWARDS[o.reward];
      const goal = GOALS[o.goal];
      const wk = this.weakHtml(boss);
      const art = this.game.textures.exists(THEME_ART[o.theme]) ? `<img class="spr" src="${this.game.textures.getBase64(THEME_ART[o.theme])}" alt="">` : '';
      return `<button class="card offer win pick above pop c-route" data-act="route" data-arg="${i}">
        <span class="key" aria-hidden="true">${i + 1}</span>
        <span class="ico cell">${art}</span>
        <h3>${esc(t(th.name))}</h3>
        <p class="tag ${tw.danger ? 'risk' : ''}">${this.icon('skull', 's').repeat(tw.danger)} ${esc(t(tw.name))}${tw.danger ? ` — ${esc(t(tw.desc))}` : ''}</p>
        <ul>
          <li class="goal">${this.icon(goal.icon, 's')} <b>${esc(t(goal.name))}</b> — ${esc(t(goal.desc))}</li>
          <li class="mech">${esc(t(th.mechanic))}</li>
          <li>${esc(t(th.shift))}</li>
          <li>${esc(t(final ? 'routeBossFinal' : 'routeBossStage', { name: t(boss.name) }))}${trait ? ` <b class="trait">${esc(t(trait.name))}</b> <span class="trait-d">(${esc(t(trait.desc))})</span>` : ''}${wk ? `<small class="wk">${wk}</small>` : ''}</li>
          <li><span class="recipe ready">${this.icon(rw.icon, 's')} ${esc(t('routeReward', { name: t(rw.name) }))}</span></li>
        </ul>
      </button>`;
    };
    const stage = p.cycle ? t('endlessRoute', { n: p.cycle }) : t('stageOf', { n: p.stage, max: STAGES });
    return this.cardsModal('scroll', t('routeTitle'), esc(t('routeSub', { stage, pct: Math.round((1 - GOAL_BOSS_HP) * 100) })), p.options.map(card).join(''));
  }

  private shopRow(e: ShopEntry, i: number, run: RunState): string {
    let icon: string;
    let name: string;
    let info: string;
    let path = '';
    if (e.kind === 'item') {
      const it = ITEM_MAP[e.id];
      icon = this.icon(it.id);
      name = t(it.name);
      info = [...formatMods(it.mods), ...(it.desc ? [t(it.desc)] : [])].join(' · ');
      path = this.pathHtml(it.id, run.items, false);
    } else if (e.kind === 'hone') {
      const s = run.getSkill(e.id)!;
      icon = this.icon(e.id);
      name = t('shop_hone', { name: t(s.def.evoName) });
      info = t('shop_hone_d', { a: run.shown(s).damage, b: run.shown(s, { hone: s.hone + 1 }).damage });
    } else {
      const k = e.kind;
      icon = this.icon(k === 'reroll' ? 'dice' : k === 'banish' ? 'xmark' : k);
      name = t(`shop_${k}`);
      info = t(`shop_${k}_d`, { n: Math.round(run.potion(DRAUGHT.heal) * 100) });
    }
    // ช่องเต็มยังซื้อได้ ถ้าชิ้นนี้ผสมกับของที่ถืออยู่ทันที
    const full = e.kind === 'item' && run.items.length >= run.itemSlots && !run.partnerHeld(e.id);
    const poor = run.coins < e.price;
    const sated = (e.kind === 'heal' || e.kind === 'elixir') && !run.canDrink;
    const side = e.sold ? t('shopSoldOut') : full ? t('shopFull') : sated ? t('shopHpFull') : `${e.price} ${this.icon('coin', 's')}`;
    return `<button class="shop-row pick ${e.sold ? 'sold' : ''}" data-act="shop-buy" data-arg="${i}" ${e.sold || full || sated || poor ? 'disabled' : ''}>
      <span class="cell">${icon}</span>
      <span class="sr-main"><b>${esc(name)}</b><small>${this.ar(esc(info))}</small>${path}</span>
      <span class="sr-price ${!e.sold && (full || sated || poor) ? 'poor' : ''}">${side}</span>
    </button>`;
  }

  private shopHtml(): string {
    const run = this.run;
    if (!run) return '';
    const stock = run.shop.map((e, i) => this.shopRow(e, i, run)).join('');
    const mine = run.items
      .map((id) => {
        const it = ITEM_MAP[id];
        const arm = this.sellArm === id;
        return `<button class="shop-row pick ${arm ? 'arm' : ''}" data-act="shop-sell" data-arg="${id}">
          <span class="cell">${this.icon(id)}</span>
          <span class="sr-main"><b>${esc(t(it.name))}</b><small>${arm ? esc(t('shopConfirm')) : t('itemTier', { n: it.tier })}</small>${arm ? '' : this.pathHtml(id, run.items, true)}</span>
          <span class="sr-price gain">+${SELL_PRICE[it.tier]} ${this.icon('coin', 's')}</span>
        </button>`;
      })
      .join('');
    const cost = run.shopRerollCost;
    return `<div class="full dim center">
      <div class="panel win modal wide pop shop">
        <header class="bar"><span></span><h2>${this.icon('merchant')}${t('shopTitle')}</h2><span class="chip win pad purse" aria-label="${t('coins')} ${run.coins}">${this.icon('coin', 's')} ${run.coins}</span></header>
        <div class="shop-grid">
          <section><h3>${t('shopStock')}</h3><div class="list shop-list">${stock}</div></section>
          <section><h3>${t('shopYours')} <small>${run.items.length}/${run.itemSlots}</small></h3>${mine ? `<div class="list shop-list">${mine}</div>` : `<p class="muted">${t('shopNoItems')}</p>`}</section>
        </div>
        <div class="cmd">
          <button class="pick" data-act="shop-reroll" ${run.coins >= cost ? '' : 'disabled'}>${t('shopReroll')} · ${cost} ${this.icon('coin', 's')}</button>
          <button class="pick primary" data-default data-esc data-act="shop-close">${t('shopLeave')}</button>
        </div>
      </div>
    </div>`;
  }

  private pactHtml(): string {
    const cards = this.pactIds
      .map((id, i) => {
        const p = PACT_MAP[id];
        return `<button class="card offer win pick above pop c-pact" data-act="pact" data-arg="${id}">
          <span class="key" aria-hidden="true">${i + 1}</span>
          <span class="ico cell">${this.icon('pact')}</span>
          <h3>${esc(t(p.name))}</h3>
          <ul>
            <li class="boon"><small>${t('pactBoon')}</small>${esc(t(p.boon))}</li>
            <li class="cost"><small>${t('pactCost')}</small>${esc(t(p.cost))}</li>
          </ul>
        </button>`;
      })
      .join('');
    return this.cardsModal('pact', t('pactTitle'), t('pactSub'), cards, `<button class="btn small" data-esc data-act="pact" data-arg="">${t('pactDecline')}</button>`);
  }

  private bountyHtml(): string {
    const cards = this.bountyIds
      .map((id, i) => {
        const r = BOUNTY_REWARDS[id];
        return `<button class="card offer win pick above pop c-misc" data-act="bounty" data-arg="${id}">
          <span class="key" aria-hidden="true">${i + 1}</span>
          <span class="ico cell">${this.icon(r.icon)}</span>
          <h3>${esc(t(r.name))}</h3>
          <ul><li>${esc(t(r.desc))}</li></ul>
        </button>`;
      })
      .join('');
    return this.cardsModal('trophy', t('bountyTitle'), t('bountySub'), cards);
  }

  // ═══════════════════════════ ตราประทับ ═══════════════════════════
  private skillName(s: OwnedSkill): string {
    return t(s.evolved ? s.def.evoName : s.def.name);
  }

  /** ตราที่ติดสกิลนี้ (ใช้ในหน้าหยุดเกมและหน้าสรุปผล) */
  private stampLine(s: OwnedSkill): string {
    return s.stamps.length ? `<li class="sub-li">${s.stamps.map((x) => `${this.icon(`stamp_${x.id}`, 's')} ${esc(t(x.name))}`).join(' · ')}</li>` : '';
  }

  /** ได้ตรามา: เลือก 1 ใบ (บอกด้วยว่าติดสกิลไหนที่ถืออยู่ได้) */
  private stampHtml(): string {
    const run = this.run;
    const cards = this.stampIds
      .map((id, i) => {
        const d = STAMP_MAP[id];
        const fits = run?.skills.filter((s) => !run.stampBar(id, s)).map((s) => this.skillName(s)) ?? [];
        const how = id === 'hand' ? `<li class="elem">${this.handHint()}</li>` : '';
        return `<button class="card offer win pick above pop c-misc" data-act="stamp" data-arg="${id}">
          <span class="key" aria-hidden="true">${i + 1}</span>
          <span class="ico cell">${this.icon(`stamp_${id}`)}</span>
          <h3>${esc(t(d.name))}</h3>
          <ul><li>${esc(t(d.desc))}</li>${how}<li><span class="recipe">${esc(t('stampFits', { list: fits.join(' · ') }))}</span></li></ul>
        </button>`;
      })
      .join('');
    return this.cardsModal('stamp', t('stampTitle'), t('stampSub'), cards);
  }

  /** ติด/ย้ายตรา: ซ้าย = ตราทั้งหมด, ขวา = สกิล (บอกดาเมจ/วิก่อน → หลัง และดวงที่จะถูกดันออก) */
  private stampsHtml(): string {
    const run = this.run;
    if (!run) return '';
    const all = [
      ...run.stampBag.map((id) => ({ id: id as string, on: undefined as OwnedSkill | undefined })),
      ...run.skills.flatMap((s) => s.stamps.map((x) => ({ id: x.id as string, on: s as OwnedSkill | undefined }))),
    ];
    let sel = this.stampSel;
    if (!sel || !all.some((x) => x.id === sel!.id && (x.on?.def.id ?? '') === sel!.from)) sel = all.length ? { id: all[0].id, from: all[0].on?.def.id ?? '' } : null;
    this.stampSel = sel;
    const left = all
      .map(({ id, on }) => {
        const d = STAMP_MAP[id];
        const from = on?.def.id ?? '';
        const cur = sel?.id === id && sel.from === from;
        return `<button class="shop-row pick ${cur ? 'on' : ''}" data-act="stamp-sel" data-arg="${id}:${from}" aria-pressed="${cur}">
          <span class="cell">${this.icon(`stamp_${id}`)}</span>
          <span class="sr-main"><b>${esc(t(d.name))}</b><small class="${on ? '' : 'acc'}">${esc(on ? t('stampOn', { skill: this.skillName(on) }) : t('stampFree'))}</small></span>
          <span></span>
        </button>`;
      })
      .join('');
    const f = (v: number) => (v < 10 ? `${+v.toFixed(1)}` : `${Math.round(v)}`);
    // ดวงที่เพิ่งได้: ตัวชี้เริ่มที่สกิลแรกที่ติดได้เลย
    const first = sel && !sel.from ? run.skills.find((s) => !run.stampBar(sel!.id, s)) : undefined;
    const right = sel
      ? run.skills
          .map((s) => {
            const bar = run.stampBar(sel!.id, s);
            const { next, out } = run.stampsAfter(sel!.id, s);
            const have = s.stamps.map((x) => this.icon(`stamp_${x.id}`, 's')).join('');
            const why = bar === 'timed' ? 'stampNoTimed' : bar === 'near' ? 'stampNoNear' : bar === 'dash' ? 'stampNoDash' : '';
            // ตราลงมือบนสกิลที่ทำงานตลอดเวลา: บอกว่ากดแล้วได้อะไร
            const order = sel!.id === 'hand' && ORDERS[s.def.behaviour];
            const info = why ? t(why) : order ? t(order.desc) : bar ? t('stampHere') : out.length ? t('stampSwap', { name: out.map((x) => t(x.name)).join(' · ') }) : '';
            const dps = (o: OwnedSkill) => f(skillDps(run, o));
            const after = bar ? '' : this.ar(esc(`${dps(s)} → ${dps(run.withStamps(s, next))}`));
            return `<button class="shop-row pick" ${s === first ? 'data-default' : ''} data-act="stamp-to" data-arg="${s.def.id}" ${bar ? 'disabled' : ''}>
              <span class="cell">${this.icon(s.def.id)}</span>
              <span class="sr-main"><b>${esc(this.skillName(s))} <span class="st-slots">${have}${'<i></i>'.repeat(STAMP_SLOTS - s.stamps.length)}</span></b>${info ? `<small>${esc(info)}</small>` : ''}</span>
              <span class="sr-price">${after}</span>
            </button>`;
          })
          .join('') + (sel.from ? `<button class="shop-row pick" data-act="stamp-to" data-arg=""><span class="cell">${this.icon('xmark')}</span><span class="sr-main"><b>${t('stampOff')}</b></span><span></span></button>` : '')
      : '';
    const hint = sel ? `<p class="note stamp-note">${this.icon(`stamp_${sel.id}`, 's')} ${esc(t(STAMP_MAP[sel.id].desc))}${sel.id === 'hand' ? ` — ${this.handHint()}` : ''}</p>` : '';
    return `<div class="full dim center">
      <div class="panel win modal wide pop shop">
        <header class="bar"><span></span><h2>${this.icon('stamp')}${t('stamps')}</h2><span></span></header>
        <p class="sub">${t('stampsSub', { n: STAMP_SLOTS })}</p>
        ${hint}
        <div class="shop-grid stamp-grid">
          <section><h3>${t('stampsOwned')}</h3><div class="list shop-list">${left}</div></section>
          <section><h3>${t('stampsTo')} <small>${t('dpsEst')}${sel && STAMP_MAP[sel.id].flags?.element ? ` · ${t('dpsNoStatus')}` : ''}</small></h3><div class="list shop-list">${right}</div></section>
        </div>
        <div class="cmd"><button class="pick primary" data-default data-esc data-act="stamps-close">${t('stampDone')}</button></div>
      </div>
    </div>`;
  }

  /** รายชื่อตราทั้งหมด (แท็บสูตรผสม) */
  private stampListHtml(): string {
    return `<ul class="quests">${STAMPS.map(
      (d) => `<li class="quest done"><span class="cell">${this.icon(`stamp_${d.id}`)}</span><span class="q-main"><b>${esc(t(d.name))}</b><small>${esc(t(d.desc))}</small></span><span></span></li>`,
    ).join('')}</ul>`;
  }

  // ═══════════════════════════ โซ่สกิล / สกิลคู่ ═══════════════════════════
  private chainHtml(): string {
    const run = this.run;
    const cards = this.chainOpts
      .map((c, i) => {
        const on = CHAIN_ON[c.on];
        const s = run?.getSkill(c.skill);
        const name = s ? this.skillName(s) : '';
        return `<button class="card offer win pick above pop c-skill" data-act="chain" data-arg="${i}">
          <span class="key" aria-hidden="true">${i + 1}</span>
          <span class="ico cell">${this.icon(c.skill)}</span>
          <h3>${esc(t(on.name))} ${this.ar('→')} ${esc(name)}</h3>
          <ul><li>${esc(t(on.desc, { skill: name }))}</li></ul>
        </button>`;
      })
      .join('');
    return this.cardsModal('chain', t('chainTitle'), t('chainSub', { n: CHAIN_MAX }), cards);
  }

  /** สกิลคู่และโซ่ที่ทำงานอยู่ (หน้าหยุดเกมและหน้าสรุปผล) */
  private linksHtml(run: RunState): string {
    const pairs = run.pairs.map((p) => `<li>${this.icon('evo', 's')} <span>${esc(t(p.name))}</span></li><li class="sub-li">${esc(t(SKILL_MAP[p.a].name))} + ${esc(t(SKILL_MAP[p.b].name))}</li>`);
    const chains = run.chains.map((c) => {
      const s = run.getSkill(c.skill);
      return `<li>${this.icon('chain', 's')} ${esc(t(CHAIN_ON[c.on].name))} ${this.ar('→')} ${esc(s ? this.skillName(s) : '')}</li>`;
    });
    return [...pairs, ...chains].join('');
  }

  /** ตำแหน่งในรอบ: ด่าน / รอบของโหมดไม่สิ้นสุด / บอสตัวที่เท่าไร */
  private whereLabel(run: RunState): string {
    const g = this.scene;
    if (g?.mode === 'hunt') return t('huntOf', { n: Math.min((g.huntN ?? 0) + 1, HUNT_TOTAL), max: HUNT_TOTAL });
    if (g?.cleared) return t('endlessRoute', { n: g.endlessCycle ?? 1 });
    return t('stageOf', { n: run.stage + 1, max: STAGES });
  }

  private pauseHtml(): string {
    const run = this.run;
    const skills = run
      ? run.skills
          .map((s) => {
            const el = run.elementOf(s);
            const muts = s.muts.length ? `<li class="sub-li">${this.icon('mutate', 's')} ${s.muts.map((m) => esc(t(m.name))).join(' · ')}</li>` : '';
            return `<li>${this.icon(s.def.id)} ${esc(t(s.evolved ? s.def.evoName : s.def.name))} <small>${s.evolved ? this.icon('evo', 's') : t('lv', { n: s.level })}${s.hone ? ` ${t('honed', { n: s.hone })}` : ''}</small>${el ? this.elIcon(el) : ''}</li>${muts}${this.stampLine(s)}`;
          })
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
    // ไอเทม: บรรทัดล่างของแต่ละชิ้น = เส้นทางผสมที่ยังไปต่อได้ (ชิ้นขั้นสูงสุดบอกว่าสุดสายแล้ว)
    const items = run
      ? run.items
          .map((id) => {
            const path = this.pathHtml(id, run.items, true);
            return `<li>${this.icon(id)} ${esc(t(ITEM_MAP[id].name))} <small>${t('itemTier', { n: ITEM_MAP[id].tier })}</small></li>${path ? `<li class="sub-li">${path}</li>` : ''}`;
          })
          .join('')
      : '';
    const pacts = run?.pacts.length
      ? `<h3>${t('pacts')}</h3><ul class="plain">${run.pacts.map((p) => `<li>${this.icon('pact')} ${esc(t(p.name))}</li><li class="sub-li">${esc(t(p.boon))} / <span class="down">${esc(t(p.cost))}</span></li>`).join('')}</ul>`
      : '';
    const charm = run && run.charm.id !== 'none' ? `<p class="note">${this.icon(`charm_${run.charm.id}`, 's')} ${esc(t('charmOf', { name: t(run.charm.name), desc: t(run.charm.desc) }))}</p>` : '';
    const theme = this.scene?.theme;
    const where = run
      ? `${this.whereLabel(run)}${theme ? ` · ${esc(t(theme.name))}` : ''}${run.twist !== 'calm' ? ` · ${esc(t(TWISTS[run.twist].name))}` : ''} · ${this.icon('coin', 's')} ${run.coins}`
      : '';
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
        ${where ? `<p class="sub">${where}</p>` : ''}
        <div class="pause-grid">
          <div><h3>${t('skill')} <small>${run ? `${run.skills.length}/${run.skillSlots}` : ''}${run && run.skillSlots < run.maxSkillSlots ? ` ${this.icon('lock', 's')}${run.maxSkillSlots - run.skillSlots}` : ''}</small></h3><ul class="plain">${skills}${run ? this.linksHtml(run) : ''}</ul>${elems ? `<p class="elems"><b>${t('resonance')}</b>${elems}</p>` : ''}</div>
          <div><h3>${t('item')} <small>${run ? `${run.items.length}/${run.itemSlots}` : ''}</small></h3><ul class="plain">${items || `<li class="muted">${t('none')}</li>`}</ul>${pacts}${charm}${curses}</div>
          <div><h3>${t('stats')}</h3><dl class="stats compact inset">${stats}</dl></div>
        </div>
        <div class="cmd">
          <button class="pick primary" data-default data-act="resume">${t('resume')}</button>
          ${run?.canForge ? `<button class="pick" data-act="forge">${t('forge', { n: run.cores })}</button>` : ''}
          ${run?.hasStamps ? `<button class="pick" data-act="stamps">${t('stamps')}${run.stampBag.length ? ` (${run.stampBag.length})` : ''}</button>` : ''}
          <button class="pick" data-act="map">${t('map')}</button>
          <button class="pick" data-act="settings">${t('settings')}</button>
          <button class="pick danger" data-act="end-run">${t('endRun')}</button>
        </div>
      </div>
    </div>`;
  }

  /** สรุปผล: ดาเมจตามแหล่ง มากไปน้อย (สกิลที่ถืออยู่แต่ไม่ได้ทำดาเมจก็แสดง — จะได้รู้ว่าช่องไหนเสียเปล่า) */
  private dealtHtml(run: RunState): string {
    const label = (id: string): [string, string] => {
      if (id === 'ult') return [`ult_${run.ability.id}`, t(run.ability.name)];
      if (id === 'dash') return [`dash_${run.dashDef.id}`, t('srcDash')];
      if (id === 'grudge') return ['charm_iron', t(run.hero.passive2.name)];
      if (id === 'thorns') return ['poison', t('srcThorns')];
      if (id === 'corpse') return ['corpse_fuse', t('srcCorpse')];
      if (id === 'cart') return ['grave_moss', t('srcCart')];
      if (id === 'barrel') return ['corpse_fuse', t('srcBarrel')];
      if (id === 'clash') return ['skull', t('srcClash')];
      const own = run.getSkill(id);
      return [id, t(own?.evolved ? own.def.evoName : SKILL_MAP[id].name)];
    };
    const ids = new Set([...run.skills.map((s) => s.def.id), ...Object.keys(run.dealt)]);
    const rows = [...ids].map((id) => ({ id, v: run.dealt[id] ?? 0 })).sort((a, b) => b.v - a.v);
    const total = rows.reduce((a, r) => a + r.v, 0) || 1;
    return `<ul class="dealt">${rows
      .map(({ id, v }) => {
        const [icon, name] = label(id);
        const share = (v / total) * 100;
        return `<li>${this.icon(icon, 's')}<span class="d-name">${esc(name)}</span><b>${Math.round(v).toLocaleString('en-US')}</b><small>${share > 0 && share < 1 ? '<1' : Math.round(share)}%</small><i class="d-bar"><i style="width:${((v / (rows[0].v || 1)) * 100).toFixed(1)}%"></i></i></li>`;
      })
      .join('')}</ul>`;
  }

  /** สรุปผล: สกิล (เลเวล + กิ่งที่เลือก) ไอเทม และพันธสัญญาตอนจบรอบ */
  private buildHtml(run: RunState): string {
    const skills = run.skills
      .map((s) => {
        const muts = s.muts.length ? `<li class="sub-li">${this.icon('mutate', 's')} ${s.muts.map((m) => esc(t(m.name))).join(' · ')}</li>` : '';
        return `<li>${this.icon(s.def.id)} ${esc(t(s.evolved ? s.def.evoName : s.def.name))} <small>${s.evolved ? this.icon('evo', 's') : t('lv', { n: s.level })}${s.hone ? ` ${t('honed', { n: s.hone })}` : ''}</small></li>${muts}${this.stampLine(s)}`;
      })
      .join('');
    const items = run.items.map((id) => `<li>${this.icon(id)} ${esc(t(ITEM_MAP[id].name))} <small>${t('itemTier', { n: ITEM_MAP[id].tier })}</small></li>`).join('');
    const pacts = run.pacts.map((p) => `<li>${this.icon('pact')} ${esc(t(p.name))}</li>`).join('');
    return `<ul class="plain">${skills}${this.linksHtml(run)}${items}${pacts}</ul>`;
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
    for (const f of rw.feats) {
      const name = OUTFIT_MAP[f.id]?.name ?? HERO_MAP[r.heroId].passive2.name;
      rewards.push(`${t('unlockedLoadout', { name: t(name) })} — ${t(f.desc)}`);
    }
    if (rw.masteryUp) {
      rewards.push(t('masteryUp', { name: t(HERO_MAP[r.heroId].name), n: rw.masteryUp }));
      // ระดับความชำนาญใหม่เปิดตัวเลือกในชุดเตรียม
      const opened = [...unlocksAt(rw.masteryUp), ...(rw.masteryUp === ULT2_UNLOCK ? [HERO_MAP[r.heroId].ability2.name] : [])];
      for (const n of opened) rewards.push(t('unlockedLoadout', { name: t(n) }));
    }
    if (rw.dailyBest) rewards.push(t('newBest'));
    if (rw.endlessBest) rewards.push(t('newEndlessBest'));
    if (rw.huntBest) rewards.push(t('newHuntBest'));
    const canNext = r.victory && r.mode !== 'daily' && r.tier < TIERS.length && isTierUnlocked(r.tier + 1);
    // โหมดไม่สิ้นสุดจบด้วยการตายเสมอ: ถ้าล้มบอสได้แล้วถือว่าชนะ แต่หัวข้อบอกว่าคืนนี้จบลง
    const head = r.mode === 'hunt' && r.victory ? 'huntWon' : r.mode === 'endless' && r.victory ? 'endlessOver' : r.victory ? 'victory' : r.retired ? 'runEnded' : 'defeat';
    const killer = r.run.killer;
    const mode = r.mode === 'endless' ? ` · ${t('endless')}` : r.mode === 'daily' ? ` · ${t('daily')}` : r.mode === 'hunt' ? ` · ${t('hunt')}` : '';
    return `<div class="full dim center">
      <div class="panel win modal wide pop result ${r.victory ? 'won' : r.retired ? '' : 'lose'}">
        <h2>${this.icon(r.victory ? 'trophy' : r.retired ? 'scroll' : 'skull')}${t(head)}</h2>
        <p class="sub">${esc(t(HERO_MAP[r.heroId].name))} · ${t('tier', { n: r.tier })} · ${esc(t(THEMES[getTier(r.tier).theme].name))}${mode}</p>
        ${r.curses.length ? `<p class="note center-text">${this.icon('skull', 's')} ${esc(this.curseNames(r.curses))}</p>` : ''}
        <div class="pause-grid">
        <div><dl class="stats compact inset">
          ${killer ? `<dt>${t('slainBy')}</dt><dd class="down">${esc(t(killer))}</dd>` : ''}
          ${
            r.hunt
              ? `<dt>${t('huntFelled')}</dt><dd class="${r.victory ? 'gain' : ''}">${r.hunt.n}/${HUNT_TOTAL}</dd><dt>${t('huntTime')}</dt><dd>${fmtTime(r.hunt.t)}</dd>`
              : `<dt>${t('time')}</dt><dd>${fmtTime(r.time)}</dd><dt>${t('stageReached')}</dt><dd>${Math.min(r.stage, STAGES)}/${STAGES}</dd>`
          }
          <dt>${t('kills')}</dt><dd>${r.kills}</dd>
          <dt>${t('level')}</dt><dd>${r.level}</dd>
          <dt>${t('closeCalls')}</dt><dd>${r.run.perfects}</dd>
          ${r.run.combos ? `<dt>${t('comboUlts')}</dt><dd>${r.run.combos}</dd>` : ''}
          ${r.run.flair.best ? `<dt>${t('flairBest')}</dt><dd class="gain">${FLAIR.ranks[r.run.flair.best - 1].id}</dd>` : ''}
          ${rw.score !== undefined ? `<dt>${t('score')}</dt><dd class="gain">${rw.score}</dd>` : ''}
          <dt>${t('mastery')}</dt><dd>+${rw.masteryGain}</dd>
        </dl>
        ${r.run.bossLog.length ? `<h3>${t('bossGrades')}</h3><ul class="grades">${r.run.bossLog.map((b) => `<li>${this.gradeHtml(b)}</li>`).join('')}</ul>` : ''}
        ${rewards.length ? `<h3>${t('rewards')}</h3><ul class="rewards">${rewards.map((x) => `<li>${this.icon('evo')} ${esc(x)}</li>`).join('')}</ul>` : ''}</div>
        <div><h3>${t('dmgBySource')}</h3>${this.dealtHtml(r.run)}</div>
        <div><h3>${t('finalBuild')}</h3>${this.buildHtml(r.run)}</div>
        </div>
        <div class="cmd">
          ${canNext ? `<button class="pick primary" data-default data-act="next-tier">${t('nextTier')}</button>` : ''}
          <button class="pick ${canNext ? '' : 'primary'}" ${canNext ? '' : 'data-default'} data-act="retry">${t('retry')}</button>
          <button class="pick" data-act="result-menu">${t('menu')}</button>
        </div>
      </div>
    </div>`;
  }
}
