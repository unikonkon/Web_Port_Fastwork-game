/** สถานะจอยสติ๊กบนจอ (DOM) ที่ GameScene อ่านทุกเฟรม */
export const touchInput = { x: 0, y: 0, active: false };

/** เล็งเอง: คลิกขวาค้าง (held) และตำแหน่งเมาส์ล่าสุดในหน่วย client px — GameScene แปลงเป็นพิกัดสนามเอง */
export const aimInput = { held: false, x: 0, y: 0 };
