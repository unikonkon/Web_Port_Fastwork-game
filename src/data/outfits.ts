import type { L } from '../core/types';
import type { HeroId } from './heroes';

/**
 * ชุดแต่งตัว: สีของชุด สีรอยตอนพุ่ง และอาวุธในมือ — หน้าตาล้วน ไม่เปลี่ยนค่าพลัง
 * ชุดสีปลดล็อกด้วยความสำเร็จเฉพาะฮีโร่ (data/feats.ts) อาวุธปลดล็อกด้วยความชำนาญ
 */
export interface OutfitDef {
  id: string;
  hero: HeroId;
  name: L;
  /** สีของสไปรต์ฮีโร่ในเกม → สีใหม่ */
  swap: Record<string, string>;
  /** สีรอยตอนพุ่ง */
  trail: number;
}

const o = (hero: HeroId, id: string, th: string, en: string, trail: number, swap: Record<string, string>): OutfitDef => ({ id: `${hero}_${id}`, hero, name: { th, en }, swap, trail });

export const OUTFITS: OutfitDef[] = [
  o('aster', 'dawn', 'รุ่งอรุณ', 'Daybreak', 0xfeae34, { '#9b4ca3': '#c8382f', '#d176d0': '#feae34' }),
  o('aster', 'frost', 'ดาวเหมันต์', 'Winter Star', 0x8fd3ff, { '#9b4ca3': '#2f6fb5', '#d176d0': '#8fd3ff' }),
  o('aster', 'grove', 'ดาวป่าช้า', 'Grave Star', 0x69ffd4, { '#9b4ca3': '#25956a', '#d176d0': '#69ffd4' }),
  o('morrow', 'blood', 'คำสาปโลหิต', 'Blood Hex', 0xff706d, { '#9b4ca3': '#a52a3a', '#d176d0': '#ff706d' }),
  o('morrow', 'moon', 'แสงจันทร์', 'Moonlit', 0xc0cbdc, { '#9b4ca3': '#52607c', '#d176d0': '#c0cbdc' }),
  o('morrow', 'gold', 'แม่หมอทอง', 'Gilded Seer', 0xfee761, { '#9b4ca3': '#b8741a', '#d176d0': '#fee761' }),
  o('vex', 'crimson', 'เงาชาด', 'Crimson Shade', 0xff706d, { '#25956a': '#b5322f', '#43e1b3': '#ff706d' }),
  o('vex', 'violet', 'เงาม่วง', 'Violet Shade', 0xd176d0, { '#25956a': '#7a3f9a', '#43e1b3': '#d176d0' }),
  o('vex', 'sand', 'เงาทราย', 'Sand Shade', 0xfee761, { '#25956a': '#c98a1c', '#43e1b3': '#fee761' }),
  o('sable', 'ash', 'เถ้ากระดูก', 'Bone Ash', 0xc0cbdc, { '#bd6c4a': '#8b9bb4', '#763b36': '#52607c' }),
  o('sable', 'moss', 'ตะไคร่หลุมศพ', 'Grave Moss', 0x69ffd4, { '#bd6c4a': '#25956a', '#763b36': '#14533e' }),
  o('sable', 'royal', 'ราชาซากศพ', 'Corpse King', 0xd176d0, { '#bd6c4a': '#7a3f9a', '#763b36': '#47235c' }),
  o('bram', 'gold', 'หมวกเขาทอง', 'Golden Horns', 0xfee761, { '#69ffd4': '#fee761', '#43e1b3': '#feae34', '#25956a': '#b8741a' }),
  o('bram', 'ember', 'หมวกเขาเพลิง', 'Ember Horns', 0xff706d, { '#69ffd4': '#ff9a8a', '#43e1b3': '#e84537', '#25956a': '#8f2a2a' }),
  o('bram', 'dusk', 'หมวกเขาสนธยา', 'Dusk Horns', 0xd176d0, { '#69ffd4': '#e6b3ff', '#43e1b3': '#b46cff', '#25956a': '#6b3fa0' }),
];

export const OUTFIT_MAP: Record<string, OutfitDef> = Object.fromEntries(OUTFITS.map((x) => [x.id, x]));

export type WeaponId = 'none' | 'knife' | 'axe' | 'hammer' | 'staff';

export interface WeaponDef {
  id: WeaponId;
  name: L;
}

export const WEAPONS: WeaponDef[] = [
  { id: 'staff', name: { th: 'ไม้เท้า', en: 'Staff' } },
  { id: 'knife', name: { th: 'มีด', en: 'Knife' } },
  { id: 'axe', name: { th: 'ขวาน', en: 'Axe' } },
  { id: 'hammer', name: { th: 'ค้อน', en: 'Hammer' } },
  { id: 'none', name: { th: 'มือเปล่า', en: 'Empty-handed' } },
];

/** อาวุธประจำตัว: ใช้ได้ทันทีและถือตั้งแต่เริ่ม */
export const HERO_WEAPON: Record<HeroId, WeaponId> = { aster: 'staff', morrow: 'staff', vex: 'knife', sable: 'axe', bram: 'hammer' };

/** ระดับความชำนาญของฮีโร่ที่ต้องมีเพื่อถืออาวุธนี้ (อาวุธประจำตัวและมือเปล่า = 1, ที่เหลือทีละระดับตามลำดับ) */
export function weaponUnlock(hero: HeroId, id: WeaponId): number {
  if (id === 'none' || id === HERO_WEAPON[hero]) return 1;
  return 2 + WEAPONS.filter((w) => w.id !== 'none' && w.id !== HERO_WEAPON[hero]).findIndex((w) => w.id === id);
}

export interface Outfit {
  /** id ชุดสี ('' = ชุดเดิม) */
  skin: string;
  weapon: WeaponId;
}

/** ชุดที่ใส่ได้จริง (ตัดของที่ยังไม่ปลดล็อกออก) */
export function cleanOutfit(hero: HeroId, w: Partial<Outfit> | undefined, mastery: number, feats: readonly string[]): Outfit {
  const skin = OUTFIT_MAP[w?.skin ?? ''];
  const weapon = WEAPONS.find((x) => x.id === w?.weapon);
  return {
    skin: skin?.hero === hero && feats.includes(skin.id) ? skin.id : '',
    weapon: weapon && mastery >= weaponUnlock(hero, weapon.id) ? weapon.id : HERO_WEAPON[hero],
  };
}
