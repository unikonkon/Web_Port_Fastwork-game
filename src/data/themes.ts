import type { L } from '../core/types';

export type ThemeId = 'graveyard' | 'crypt' | 'bone_marsh' | 'necropolis';

export interface ThemeDef {
  id: ThemeId;
  name: L;
  bg: number;
  ground: [number, number];
  speck: number;
  decor: number;
  decorKinds: string[]; // texture keys
  enemyTint: number;
  vignette: number;
}

/** ธีมจะเปลี่ยนไปตามระดับความยาก — ผ่านด่านแล้วฉากถัดไปจะเปลี่ยน */
export const THEMES: Record<ThemeId, ThemeDef> = {
  graveyard: {
    id: 'graveyard',
    name: { th: 'สุสานร้าง', en: 'Forsaken Graveyard' },
    bg: 0x1b2418,
    ground: [0x243020, 0x2a3725],
    speck: 0x3b4a2f,
    decor: 0x7d8288,
    decorKinds: ['deco_tomb', 'deco_cross', 'deco_tomb', 'deco_bush'],
    enemyTint: 0xffffff,
    vignette: 0x030604,
  },
  crypt: {
    id: 'crypt',
    name: { th: 'สุสานใต้ดิน', en: 'Sunken Crypt' },
    bg: 0x1d1a22,
    ground: [0x29252f, 0x2f2a36],
    speck: 0x463f50,
    decor: 0x9a8f78,
    decorKinds: ['deco_pillar', 'deco_bones', 'deco_skull', 'deco_tomb'],
    enemyTint: 0xe8deff,
    vignette: 0x06040a,
  },
  bone_marsh: {
    id: 'bone_marsh',
    name: { th: 'บึงกระดูก', en: 'Bone Marsh' },
    bg: 0x172224,
    ground: [0x1f2e2a, 0x243630],
    speck: 0x4f6544,
    decor: 0xd8d0b4,
    decorKinds: ['deco_bones', 'deco_skull', 'deco_bush', 'deco_bones'],
    enemyTint: 0xd6ffd6,
    vignette: 0x010604,
  },
  necropolis: {
    id: 'necropolis',
    name: { th: 'นครแห่งความตาย', en: 'Crimson Necropolis' },
    bg: 0x200f14,
    ground: [0x2c1318, 0x34171d],
    speck: 0x5c2430,
    decor: 0xa8434e,
    decorKinds: ['deco_pillar', 'deco_skull', 'deco_cross', 'deco_tomb'],
    enemyTint: 0xffd2d2,
    vignette: 0x0a0103,
  },
};
