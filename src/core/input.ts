/** สถานะจอยสติ๊กบนจอ (DOM) ที่ GameScene อ่านทุกเฟรม */
export const touchInput = { x: 0, y: 0, active: false };

/**
 * เมาส์: held = คลิกขวาค้าง, on = เปิดโหมดเล็งไว้ (ปุ่มสลับ), x/y = ตำแหน่งล่าสุดในหน่วย client px — GameScene แปลงเป็นพิกัดสนามเอง
 * walk = คลิกซ้ายค้างเพื่อเดิน, live = ขยับเมาส์แล้วและตัวชี้อยู่ในหน้าต่าง (เดินตามตัวชี้ได้)
 */
export const aimInput = { held: false, on: false, x: 0, y: 0, walk: false, live: false };

/** ร่ายเอง (ตราลงมือ): held = กดค้างอยู่ (แป้น เมาส์ หรือปุ่มบนจอ), tap = เพิ่งกด ยังไม่ถูกอ่าน */
export const handInput = { held: false, tap: false };

/** ปล่อยทุกปุ่ม (ออกจากสนาม / หน้าต่างเสียโฟกัส) — โหมดเล็งที่เปิดไว้ยังอยู่ */
export function releaseInput(): void {
  touchInput.active = handInput.held = handInput.tap = aimInput.held = aimInput.walk = false;
}
