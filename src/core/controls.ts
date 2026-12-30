import { defaultBinds, settings } from './settings';

/** ปุ่มกดที่ผู้เล่นเปลี่ยนได้ (ปุ่มเดิน WASD/ลูกศร, Esc และคลิกขวา = เล็ง เป็นค่าคงที่) */
export type ActionId = 'dash' | 'ult' | 'hand' | 'aim' | 'map';
export const ACTION_IDS: readonly ActionId[] = ['dash', 'ult', 'hand', 'aim', 'map'];
/** ปุ่มละ 2 ช่อง ('' = ว่าง): KeyboardEvent.code หรือ 'Mouse0', 'Mouse1', 'Mouse3', 'Mouse4' */
export type Binds = Record<ActionId, [string, string]>;
/** เดินด้วย: แป้นอย่างเดียว / ตามตัวชี้ตลอด / กดคลิกซ้ายค้าง (แป้นใช้ได้เสมอทุกแบบ) */
export type MoveMode = 'keys' | 'follow' | 'hold';
/** คลิกขวาเพื่อเล็ง: กดค้าง / กดหนึ่งครั้งเพื่อเปิดและอีกครั้งเพื่อปิด */
export type AimMode = 'hold' | 'toggle';

/** ปุ่มที่ใช้กับอย่างอื่นอยู่: เดิน หยุดเกม และเล็ง */
const RESERVED = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Escape', 'KeyP', 'Enter', 'Mouse2']);

/** ปุ่มสำรองเมื่อคำสั่งเสียคลิกซ้ายไปและปุ่มตั้งต้นไม่ว่าง (มากกว่าจำนวนคำสั่ง จึงเหลือว่างเสมอ) */
const SPARE = ['KeyC', 'KeyV', 'KeyX', 'KeyZ', 'KeyG', 'KeyT', 'KeyB', 'KeyN', 'KeyH', 'KeyJ', 'KeyK'];

/** ปุ่มซ้าย/ขวาของแป้นเดียวกันนับเป็นปุ่มเดียว */
export const keyCode = (code: string): string => code.replace(/^(Shift|Control|Alt|Meta)(Left|Right)$/, '$1');

/** ใช้ปุ่มนี้ได้ไหมในโหมดเดินปัจจุบัน (กดค้างเพื่อเดิน = คลิกซ้ายไม่ว่าง) */
export function bindable(code: string): boolean {
  if (!code || RESERVED.has(code) || code.startsWith('Meta') || /^F\d+$/.test(code)) return false;
  return code !== 'Mouse0' || settings.move !== 'hold';
}

export function actionOf(code: string): ActionId | undefined {
  return bindable(code) ? ACTION_IDS.find((a) => settings.binds[a].includes(code)) : undefined;
}

/** คำสั่งอื่นที่จะไม่เหลือปุ่มเลยถ้าย้ายปุ่มนี้มาใส่ช่องว่าง */
export function onlyKeyOf(a: ActionId, slot: 0 | 1, code: string): ActionId | undefined {
  if (!code || settings.binds[a][slot]) return undefined;
  return ACTION_IDS.find((o) => o !== a && settings.binds[o].includes(code) && settings.binds[o].filter(Boolean).length === 1);
}

/** ผูกปุ่มเข้าช่อง: ปุ่มที่ใช้กับอย่างอื่นอยู่จะสลับที่กัน จึงไม่มีคำสั่งไหนหายไปโดยไม่รู้ตัว */
export function bind(a: ActionId, slot: 0 | 1, code: string): boolean {
  if ((code && !bindable(code)) || onlyKeyOf(a, slot, code)) return false;
  const old = settings.binds[a][slot];
  if (code) {
    for (const o of ACTION_IDS) {
      const i = settings.binds[o].indexOf(code);
      if (i >= 0) settings.binds[o][i] = old;
    }
  }
  settings.binds[a][slot] = code;
  return true;
}

export function resetBinds(): void {
  settings.binds = defaultBinds();
}

/** เปลี่ยนโหมดเดิน: แบบกดค้างยึดคลิกซ้ายไป คำสั่งที่ใช้คลิกซ้ายอยู่จึงกลับไปเป็นปุ่มตั้งต้น — คืน true ถ้าต้องย้าย */
export function setMove(m: MoveMode): boolean {
  settings.move = m;
  if (m !== 'hold') return false;
  let moved = false;
  for (const a of ACTION_IDS) {
    const i = settings.binds[a].indexOf('Mouse0');
    if (i < 0) continue;
    moved = true;
    const free = (c: string) => c !== '' && !ACTION_IDS.some((o) => settings.binds[o].includes(c));
    const own = defaultBinds()[a];
    settings.binds[a][i] = '';
    // ไม่เหลือปุ่มอื่น: ใช้ปุ่มตั้งต้นช่องไหนก็ได้ หรือปุ่มสำรองที่ว่าง
    const pool = settings.binds[a].some(Boolean) ? [own[i]] : [own[i], ...own, ...SPARE];
    settings.binds[a][i] = pool.find(free) ?? '';
  }
  return moved;
}

const NAMES: Record<string, string> = {
  Space: 'Space', Escape: 'Esc', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/',
  Control: 'Ctrl', CapsLock: 'Caps', PageUp: 'PgUp', PageDown: 'PgDn', Insert: 'Ins', Backspace: '⌫',
};

/** ชื่อสั้นของปุ่ม (คำของปุ่มเมาส์มาจากไฟล์ข้อความ) */
export function keyName(code: string, mouse: (n: number) => string): string {
  if (code.startsWith('Mouse')) return mouse(Number(code.slice(5)));
  return NAMES[code] ?? code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
}
