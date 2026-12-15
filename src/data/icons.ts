/**
 * ไอคอนพิกเซล 16×16 ของสกิล ไอเทม และสัญลักษณ์ UI (แทน emoji)
 *
 * - `frame` = ใช้ช่องจาก Kenney Tiny Dungeon โดยตรง (เลขช่องแบบเดียวกับ data/art.ts)
 * - `px`    = วาดเองเป็นตาราง 16 แถว แถวละ 16 ตัวอักษร ใช้สีจาก ICON_COLORS ('.' = โปร่งใส)
 * - `swap`  = เปลี่ยนสีของ `px` (เช่นใช้รูปหัวใจเดิมแต่เป็นสีม่วง)
 *
 * สีทั้งหมดเป็นสีเดียวกับในชีตสไปรต์ เพื่อให้ไอคอนที่วาดเองกลืนกับของ Kenney
 * เพิ่มไอคอน: เพิ่ม entry ที่นี่ โดยใช้ id เดียวกับสกิล/ไอเทม
 */
export const ICON_COLORS: Record<string, string> = {
  o: '#3f2631', // เส้นขอบ
  w: '#ffffff',
  l: '#c0cbdc',
  g: '#8b9bb4',
  d: '#5a6988',
  n: '#262b44',
  b: '#bd6c4a',
  s: '#eaa56c',
  k: '#763b36',
  r: '#e84537',
  p: '#ff706d',
  G: '#25956a',
  t: '#43e1b3',
  T: '#69ffd4',
  u: '#0099db',
  c: '#75e3ff',
  v: '#9b4ca3',
  m: '#d176d0',
  y: '#feae34',
  Y: '#fee761',
};

export interface IconDef {
  frame?: number;
  px?: string[];
  swap?: Record<string, string>;
}

const STAR = [
  '................',
  '.......oo.......',
  '......occo......',
  '......occo......',
  '.....occcco.....',
  '..ooooccccoooo..',
  '.occccwwwwcccco.',
  '.occccwwwwcccco.',
  '..ooooccccoooo..',
  '.....occcco.....',
  '......occo......',
  '......occo......',
  '.......oo.......',
];

const WISP = [
  '................',
  '.......oo.......',
  '......otto......',
  '.....ottto......',
  '.....otTtto.....',
  '....ottTTto.....',
  '....otTTTtto....',
  '...ottTwTTto....',
  '...otTTwwTto....',
  '...otTwwwTto....',
  '...ottTwwtto....',
  '....otttttto....',
  '....ooGGGGoo....',
  '.....oooooo.....',
];

const BOLT = [
  '................',
  '.......ooooo....',
  '......oYYYYo....',
  '......oYYYo.....',
  '.....oYYYo......',
  '.....oYYoooo....',
  '....oYYYYYYo....',
  '....ooooYYo.....',
  '.......oYYo.....',
  '......oYYo......',
  '......oYo.......',
  '.....oYo........',
  '.....oo.........',
];

const SKULL = [
  '................',
  '....oooooooo....',
  '...ollllllllo...',
  '..ollllllllllo..',
  '..ollllllllllo..',
  '..olooollooolo..',
  '..olooollooolo..',
  '..ollllolllllo..',
  '..olllloolllgo..',
  '...olllllllgo...',
  '....ololololo...',
  '....ololololo...',
  '.....ooooooo....',
];

const NOVA = [
  '................',
  '.....oooooo.....',
  '...oommmmmmoo...',
  '..ommoooooommo..',
  '..omo......omo..',
  '.omo...oo...omo.',
  '.omo..owwo..omo.',
  '.omo..owwo..omo.',
  '.omo...oo...omo.',
  '..omo......omo..',
  '..ommoooooommo..',
  '...oommmmmmoo...',
  '.....oooooo.....',
];

const SMITE = [
  '.......oooo.....',
  '......owwwo.....',
  '.....owwwo......',
  '....owwwoooo....',
  '....owwwwwwo....',
  '....oooowwwo....',
  '......owwwo.....',
  '.....owwwo......',
  '.....owwo.......',
  '.....owo........',
  '..o..oo...o.....',
  '.oYo.....oYo....',
  '.oYYoooooYYo....',
  '..oYYYYYYYo.....',
  '...ooooooo......',
];

const STONE = [
  '................',
  '................',
  '................',
  '.....ooooooooo..',
  '....owlllllllgo.',
  '...owlllllllgdo.',
  '..owlllllllgddo.',
  '..oggggggggdddo.',
  '..oddddddddddo..',
  '..ooooooooooo...',
];

const GEM = [
  '................',
  '................',
  '....oooooooo....',
  '...ommmmmmmmo...',
  '..omwwmmmmmmvo..',
  '..omwmmmmmmvvo..',
  '..ovvvvvvvvvvo..',
  '...ovvmvvvvvo...',
  '....ovvmvvvo....',
  '.....ovvvvo.....',
  '......ovvo......',
  '.......oo.......',
];

const BOOT = [
  '................',
  '................',
  '.....oooooo.....',
  '.....osssbo.....',
  '.....osbbbo.....',
  '.....osbbbo.....',
  '.....osbbbo.....',
  '.....osbbboooo..',
  '....oosbbbbbbbo.',
  '...osssbbbbbbbo.',
  '...okkkkkkkkkko.',
  '...oooooooooooo.',
];

const HEART = [
  '................',
  '................',
  '...ooo....ooo...',
  '..orrro..orrro..',
  '.oprrrroorrrrro.',
  '.oprrrrrrrrrrro.',
  '.orrrrrrrrrrrro.',
  '..orrrrrrrrrro..',
  '...orrrrrrrro...',
  '....orrrrrro....',
  '.....orrrro.....',
  '......orro......',
  '.......oo.......',
];

const HOURGLASS = [
  '................',
  '...oooooooooo...',
  '...obbbbbbbbo...',
  '...oooooooooo...',
  '....olllllgo....',
  '....olssssgo....',
  '.....olssgo.....',
  '......olgo......',
  '......olgo......',
  '.....ollsgo.....',
  '....ollssgoo....',
  '....olssssgo....',
  '...oooooooooo...',
  '...obbbbbbbbo...',
  '...oooooooooo...',
];

const MAGNET = [
  '................',
  '....oooooooo....',
  '...orrrrrrrro...',
  '..orpprrrrrrro..',
  '..orprooooorro..',
  '..orrro..orrro..',
  '..orrro..orrro..',
  '..orrro..orrro..',
  '..ooooo..ooooo..',
  '..olllo..olllo..',
  '..olllo..olllo..',
  '..ooooo..ooooo..',
];

const EYE = [
  '................',
  '................',
  '................',
  '.....oooooo.....',
  '...oowwwwwwoo...',
  '..owwwuuuuwwwo..',
  '.owwwucnnuuwwwo.',
  '.owwwunnnnuwwwo.',
  '..owwwuuuuwwwo..',
  '...oowwwwwwoo...',
  '.....oooooo.....',
];

const MOSS = [
  '................',
  '..........ooo...',
  '.........ottGo..',
  '....ooo.ottGGo..',
  '...ottGootGGo...',
  '..ottGGoGGoo....',
  '..otGGGoGo......',
  '...oGGooGoooo...',
  '....oooGGottGo..',
  '......oGootGGo..',
  '......oGoGGGo...',
  '.....oGGoooo....',
  '.....oGo........',
  '......o.........',
];

const TOME = [
  '................',
  '................',
  '..ooooooooooo...',
  '..ovvvvvvvvvoo..',
  '..ovvvvvvvvvowo.',
  '..ovvoyyyovvowo.',
  '..ovvyyoyyvvowo.',
  '..ovvoyyyovvowo.',
  '..ovvvvvvvvvowo.',
  '..ovvvvvvvvvowo.',
  '..ovvvvvvvvvoo..',
  '..ooooooooooo...',
];

const PRISM = [
  '................',
  '.......oo.......',
  '......occo......',
  '.....occcuo.....',
  '....occwcuuo....',
  '...occwccuuuo...',
  '..occcccuuuuuo..',
  '...ouuuuuuuuo...',
  '....ouuuuuuo....',
  '.....ouuuuo.....',
  '......ouuo......',
  '.......oo.......',
];

const CLOAK = [
  '................',
  '......oooo......',
  '.....ottTTo.....',
  '....oyyyyyyo....',
  '...ottGGGGtto...',
  '...otGGGGGGto...',
  '..ottGGGGGGtto..',
  '..otGGGGGGGGto..',
  '..otGGGGGGGGto..',
  '.ottGGGGGGGGtto.',
  '.otGGoGGGGoGGto.',
  '.ooooooooooooo..',
];

const MOON = [
  '................',
  '.....oooooo.....',
  '...oovvvvvvoo...',
  '..ovvvvooovvvo..',
  '..ovvvo...ovo...',
  '.ovvvo.....o....',
  '.ovvvo..........',
  '.ovvvo..........',
  '.ovvvvo....o....',
  '..ovvvvooooovo..',
  '..oovvvvvvvvoo..',
  '....oovvvvoo....',
  '......oooo......',
];

const LOCK = [
  '................',
  '.....oooooo.....',
  '....oggggggo....',
  '...oggooooggo...',
  '...ogo....ogo...',
  '...ogo....ogo...',
  '..oooooooooooo..',
  '..oyyyyyyyyyyo..',
  '..oyyyyooyyyyo..',
  '..oyyyyooyyyyo..',
  '..oyyyyyyyyyyo..',
  '..oooooooooooo..',
];

const MEDAL = [
  '................',
  '...ooo....ooo...',
  '...oroo..ooro...',
  '....orroorro....',
  '.....orrrro.....',
  '....oooooooo....',
  '...oyYYYYYYyo...',
  '..oyYYYwYYYYyo..',
  '..oyYYwwwYYYyo..',
  '..oyYYYwYYYYyo..',
  '...oyYYYYYYyo...',
  '....oooooooo....',
];

const TROPHY = [
  '................',
  '..oooooooooooo..',
  '.ooyYYYYYYYYyoo.',
  '.oyoYYwYYYYYoyo.',
  '.oyoYYwYYYYYoyo.',
  '..ooyYYYYYYyoo..',
  '....oyYYYYyo....',
  '.....oyYYyo.....',
  '......oyyo......',
  '......oyyo......',
  '....oooyyooo....',
  '....obbbbbbo....',
  '....oooooooo....',
];

const DICE = [
  '................',
  '................',
  '..oooooooooooo..',
  '..owwwwwwwwwwo..',
  '..owoowwwwoowo..',
  '..owoowwwwoowo..',
  '..owwwwoowwwwo..',
  '..owwwwoowwwwo..',
  '..owoowwwwoowo..',
  '..owoowwwwoowo..',
  '..owlllllllllo..',
  '..oooooooooooo..',
];

const XMARK = [
  '................',
  '................',
  '..ooo......ooo..',
  '..orro....orro..',
  '...orro..orro...',
  '....orroorro....',
  '.....orrrro.....',
  '.....orrrro.....',
  '....orroorro....',
  '...orro..orro...',
  '..orro....orro..',
  '..ooo......ooo..',
];

const CHECK = [
  '................',
  '................',
  '...........ooo..',
  '..........otto..',
  '.........otto...',
  '........otto....',
  '..ooo..otto.....',
  '..otto.otto.....',
  '...ottootto.....',
  '....otttto......',
  '.....otto.......',
  '......oo........',
];

/** สี่เหลี่ยมมีจุด — ใช้เมื่อหาไอคอนไม่เจอหรือโหลดชีตไม่ได้ */
export const FALLBACK_ICON = [
  '................',
  '................',
  '...oooooooooo...',
  '...oddddddddo...',
  '...oddddddddo...',
  '...odddlldddo...',
  '...odddlldddo...',
  '...oddddddddo...',
  '...oddddddddo...',
  '...oooooooooo...',
];

export const ICONS: Record<string, IconDef> = {
  // ── สกิล
  arcane_bolt: { px: STAR },
  daggers: { frame: 103 },
  spirit_lance: { frame: 131 },
  bone_scythe: { frame: 119 },
  grave_wisps: { px: WISP },
  storm_chain: { px: BOLT },
  skull_orbit: { px: SKULL },
  blight_aura: { frame: 114 },
  soul_nova: { px: NOVA },
  holy_smite: { px: SMITE },
  // ── ไอเทมพื้นฐาน
  whetstone: { px: STONE },
  focus_gem: { px: GEM },
  swift_boots: { px: BOOT },
  vital_charm: { px: HEART },
  hourglass: { px: HOURGLASS },
  lodestone: { px: MAGNET },
  keen_eye: { px: EYE },
  ward_stone: { frame: 101 },
  grave_moss: { px: MOSS },
  old_tome: { px: TOME },
  // ── ไอเทมผสม
  reapers_edge: { frame: 118 },
  astral_prism: { px: PRISM },
  barrow_heart: { px: HEART, swap: { r: 'v', p: 'm' } },
  wanderer_cloak: { px: CLOAK },
  bulwark_sigil: { frame: 102 },
  // ── ตัวเลือกพิเศษตอนเลเวลอัป
  heal: { frame: 115 },
  might: { px: MOON },
  // ── สัญลักษณ์ UI
  lock: { px: LOCK },
  medal: { px: MEDAL },
  trophy: { px: TROPHY },
  skull: { px: SKULL },
  dice: { px: DICE },
  xmark: { px: XMARK },
  check: { px: CHECK },
  core: { px: PRISM, swap: { c: 'm', u: 'v' } },
  evo: { px: STAR, swap: { c: 'y', w: 'Y' } },
  phys: { frame: 104 },
  magic: { px: STAR, swap: { c: 'm' } },
};
