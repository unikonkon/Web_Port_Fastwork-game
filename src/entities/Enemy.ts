import Phaser from 'phaser';
import { DEPTH } from '../config';
import { CAST, type CastKind } from '../data/prowess';
import { AFFIXES, type Affix, type BossTrait, type EnemyDef } from '../data/enemies';

let nextId = 1;

/** ศัตรู 1 ตัว — ถูกนำกลับมาใช้ซ้ำผ่าน pool (ไม่ new/destroy ระหว่างเล่น) */
export class Enemy {
  id = 0;
  /** ตำแหน่งใน array ศัตรูที่ยังมีชีวิต (ใช้ลบแบบ O(1)) */
  idx = 0;
  readonly sprite: Phaser.GameObjects.Image;
  def!: EnemyDef;
  alive = false;
  x = 0;
  y = 0;
  hp = 0;
  maxHp = 0;
  speed = 0;
  damage = 0;
  radius = 0;
  elite = false;
  /** แรงผลักถอยหลัง */
  kx = 0;
  ky = 0;
  flash = 0;
  hex = 0;
  hexT = 0;
  marked = false;
  /** แทงหลัง (เว็กซ์): เผยหลังจนถึงเวลานี้ */
  openAt = 0;
  slow = 0;
  slowT = 0;
  attackT = 0;
  /** คุณสมบัติสุ่มของอีลิต */
  affix: Affix | null = null;
  // ── สถานะธาตุ
  burnT = 0;
  burnDps = 0;
  chillT = 0;
  shockT = 0;
  poison = 0;
  poisonT = 0;
  poisonDps = 0;
  /** พิษผลึก: เวลาที่เหลือ */
  rimeT = 0;
  /** สกิลที่ติดเผาไหม้/พิษไว้ (สรุปผลนับดาเมจต่อเนื่องให้สกิลนั้น) */
  burnSrc = '';
  poisonSrc = '';
  /** หยุดนิ่ง (ตรึงแข็ง / ท่าไม้ตาย) */
  stunT = 0;
  /** เวลาที่เกิดปฏิกิริยาธาตุได้อีกครั้ง */
  reactAt = 0;
  dotAcc = 0;
  // ── พฤติกรรมพิเศษ: 0 = ปกติ, 1 = ตั้งท่า, 2 = พุ่ง, 3 = พัก
  state = 0;
  stateT = 0;
  dirX = 0;
  dirY = 0;
  aiT = 0;
  /** กำลังร่ายท่าที่ขัดจังหวะได้ ('' = ไม่ได้ร่าย) และร่ายไปแล้วกี่วินาที */
  castKind: CastKind | '' = '';
  castT = 0;
  /** บอส: เฟสปัจจุบัน และลำดับท่าถัดไป */
  phaseIdx = 0;
  atkIdx = 0;
  /** บอส: ด่านกั้นระหว่างเฟสที่กำลังร่าย และเวลาที่เหลือ */
  gate: '' | 'ward' | 'adds' = '';
  gateT = 0;
  /** พุ่งชนต่อเนื่องอีกกี่ครั้ง */
  combo = 0;
  /** พุ่งครั้งนี้ชนพวกเดียวกันไปแล้วกี่ตัว */
  rammed = 0;
  trait: BossTrait | null = null;
  traitT = 0;
  // ── ทำงานเป็นทีม / คุณสมบัติอีลิตชุดใหม่
  /** ได้บัฟจากมือกลองศึก (วินาทีที่เหลือ) */
  buffT = 0;
  /** ม่านกั้นของอีลิต "มีม่านกั้น": รับดาเมจแทน HP */
  wardHp = 0;
  wardMax = 0;
  /** เวลาที่โดนตีล่าสุด (ใช้กับ ฟื้นตัว / ม่านกั้น) */
  lastHit = -99;
  /** รับดาเมจเพิ่มชั่วคราว (กัดกร่อน) */
  vuln = 0;
  vulnT = 0;
  /** ค่าหัว: อีลิตที่ถูกหมายหัว */
  bounty = false;
  // ── ศัตรูประจำฉาก (systems/ThemeAI.ts)
  /** หายจากสนามชั่วคราว (มุดดิน / นอนรอลุก): เวลาที่เหลือ — ไม่โดนตี ไม่ขยับ ไม่ทำดาเมจ */
  hideT = 0;
  hideMode: 'burrow' | 'down' | 'rise' | 'blink' | 'dig' = 'down';
  /** ลุกขึ้นมาแล้วครั้งหนึ่ง (ตัวปรับ "ศพไม่ยอมตาย") */
  risen = false;
  /** ของในฉากที่กำลังมุ่งไป (หลุมศพ / ถัง) และตำแหน่งของมัน */
  prey: Enemy | null = null;
  preyId = 0;
  tx = 0;
  ty = 0;
  /** ขั้นที่โตจากบ่อพิษ */
  soak = 0;
  soakT = 0;
  hunt = false;
  baseHp = 0;
  /** ของในฉาก: รหัสตำแหน่งในระบบภูมิประเทศ */
  propKey = '';
  /** ถังที่ผู้เล่นพุ่งชน: เวลาที่ยังไถลอยู่ (ความเร็วอยู่ใน kx, ky) */
  slideT = 0;
  kicked = false;
  /** อายุ (วินาที) -1 = ไม่จำกัด */
  life = -1;
  phase = 0;
  baseTint = 0xffffff;
  tintKey = -1;
  /** skillId → เวลาที่โดนซ้ำได้ (สำหรับ orbit/aura/boomerang) */
  readonly hitCd = new Map<string, number>();

  constructor(scene: Phaser.Scene) {
    this.sprite = scene.add.image(0, 0, 'dot').setVisible(false).setActive(false).setDepth(DEPTH.enemy);
  }

  spawn(def: EnemyDef, x: number, y: number, hp: number, damage: number, speed: number, elite: boolean, tint: number, affix: Affix | null = null): void {
    this.id = nextId++;
    this.def = def;
    this.alive = true;
    this.x = x;
    this.y = y;
    this.hp = this.maxHp = this.baseHp = hp;
    this.damage = damage;
    this.speed = speed;
    this.elite = elite;
    this.radius = def.radius * (elite ? 1.4 : 1);
    this.kx = this.ky = 0;
    this.flash = 0;
    this.hex = this.hexT = 0;
    this.marked = false;
    this.openAt = 0;
    this.slow = this.slowT = 0;
    this.attackT = def.phases ? def.phases[0].every : 0;
    this.affix = affix;
    this.burnT = this.burnDps = this.chillT = this.shockT = this.poison = this.poisonT = this.poisonDps = this.rimeT = this.stunT = 0;
    this.burnSrc = this.poisonSrc = '';
    this.reactAt = this.dotAcc = 0;
    this.state = this.stateT = this.dirX = this.dirY = 0;
    this.aiT = def.shot ? def.shot.every * (0.4 + Math.random() * 0.6) : def.summon ? def.summon.every * 0.6 : 0.5 + Math.random();
    this.phaseIdx = this.atkIdx = this.gateT = this.combo = this.rammed = 0;
    this.gate = this.castKind = '';
    this.castT = this.slideT = 0;
    this.kicked = false;
    this.trait = null;
    this.traitT = 3;
    this.life = -1;
    this.buffT = this.vuln = this.vulnT = 0;
    this.wardMax = this.wardHp = affix === 'warded' ? hp * 0.35 : 0;
    this.lastHit = -99;
    this.bounty = false;
    this.hideT = this.soak = this.soakT = this.preyId = 0;
    this.risen = this.hunt = false;
    this.prey = null;
    this.propKey = '';
    this.phase = Math.random() * Math.PI * 2;
    this.baseTint = affix ? AFFIXES[affix].tint : elite ? 0xffd36b : (def.tint ?? tint);
    this.tintKey = -1;
    this.hitCd.clear();
    this.sprite
      .setTexture(def.texture)
      .setPosition(x, y)
      .setScale(elite ? 1.4 : 1)
      .setAlpha(1)
      .setAngle(0)
      .setVisible(true)
      .setActive(true)
      .setDepth(def.light ? DEPTH.fog + 1 : def.kind === 'normal' ? DEPTH.enemy : DEPTH.enemy + 1);
  }

  /** ความคืบหน้าของท่าร่าย (0..1) */
  get castF(): number {
    return this.castKind ? this.castT / CAST.time[this.castKind] : 0;
  }

  startCast(kind: CastKind): void {
    this.castKind = kind;
    this.castT = 0;
  }

  kill(): void {
    this.alive = false;
    this.sprite.setVisible(false).setActive(false);
  }
}
