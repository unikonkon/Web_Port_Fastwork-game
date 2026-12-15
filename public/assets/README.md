# public/assets

ไฟล์ในโฟลเดอร์นี้จะถูกเสิร์ฟที่ `assets/...` ตรง ๆ

- `kenney_tiny-dungeon/` — Kenney Tiny Dungeon (CC0) ใช้ไฟล์ `Tilemap/tilemap_packed.png` การจับคู่ frame → texture อยู่ใน `src/data/art.ts` (`SPRITE_OVERRIDES`)
- `icons/<id>.svg` — ไอคอนจาก game-icons.net ตั้งชื่อไฟล์ตาม id ของสกิล/ไอเทม (เช่น `arcane_bolt.svg`, `whetstone.svg`)
  แล้วเพิ่ม id ลงใน `ICON_FILES` ใน `src/data/art.ts`

อย่าลืมบันทึกที่มาใน `CREDITS.md` ทุกครั้ง
