# คืนสุสาน (Grave Night)

มินิเกมเอาตัวรอดแนว survivor-like บนเว็บ — ตัวละครโจมตีอัตโนมัติ ผู้เล่นบังคับทิศทาง เก็บ EXP อัปเลเวล เลือกสกิล/ไอเทม
เอาตัวรอด 10 นาที ปราบมินิบอส (นาทีที่ 4 และ 8) และบอสใหญ่ตอนจบ

> ตัวละคร ชื่อ ภาพ และเนื้อเรื่องทั้งหมดเป็นของเกมนี้เอง ไม่ใช้ทรัพย์สินทางปัญญาของเกมอื่น

## เริ่มใช้งาน

```bash
npm install
npm run dev        # เปิด http://localhost:5173
npm run build      # typecheck + build ไปที่ dist/
npm run preview    # ทดสอบไฟล์ build
```

ต้องใช้ Node 20+ (ทดสอบกับ Node 24)

## การควบคุม

| อุปกรณ์ | ปุ่ม |
|---|---|
| คีย์บอร์ด | WASD / ลูกศร = เดิน, ESC หรือ P = หยุดเกม, 1-3 = เลือกการ์ด, R = สุ่มการ์ดใหม่ |
| มือถือ (แนวนอน) | แตะค้างตรงไหนก็ได้แล้วลาก = จอยสติ๊กลอย, ปุ่ม ❚❚ มุมขวาบน = หยุดเกม |

## เทคโนโลยี

- **Phaser 4** + **TypeScript** + **Vite**
- เกมเขียนแบบ OOP + object pool (ไม่สร้าง/ทำลายวัตถุระหว่างเล่น) + spatial grid สำหรับการชน
- HUD ในเกมวาดด้วย Phaser / เมนู การ์ด ตั้งค่า ใช้ HTML/CSS ซ้อนบน canvas (ภาษาไทยแสดงผลถูกต้อง)
- ตัวละคร ศัตรู และของในฉากใช้ **Kenney Tiny Dungeon (CC0)** ส่วนพื้น เอฟเฟกต์ และกระสุนเวทวาดด้วยโค้ด / เสียงสังเคราะห์ด้วย WebAudio
- ฟอนต์ Kanit จาก Google Fonts
- บันทึกความคืบหน้า/ตั้งค่าใน `localStorage`

## โครงสร้างโปรเจกต์

```
src/
  main.ts              จุดเริ่ม: สร้าง Phaser.Game + UI
  config.ts            ค่าคงที่หลัก (ความยาวรอบ, เวลามินิบอส, จำนวนศัตรูสูงสุด ...)
  data/                ★ ข้อมูลเกมทั้งหมด — ปรับสมดุลที่นี่ ไม่ต้องแตะ logic
    heroes.ts          ฮีโร่ 3 ตัว + ความสามารถติดตัว
    skills.ts          สกิล (ตารางเลเวล 1-5 + ร่างปลุกพลัง)
    items.ts           ไอเทมพื้นฐาน + ไอเทมผสม + สูตร
    enemies.ts         ศัตรู มินิบอส บอส ผู้คุมวิญญาณ
    waves.ts           ตารางการเกิดศัตรูรายนาที
    difficulty.ts      ระดับความยาก 1-7 + รางวัล
    themes.ts          ธีมฉาก (เปลี่ยนตามระดับ)
    art.ts             จุดเสียบ sprite จริง (Kenney)
    icons.ts           ไอคอนพิกเซล 16×16 ของสกิล/ไอเทม/สัญลักษณ์ UI (วาดในโค้ด + เฟรมจากชีต Kenney)
  scenes/
    BootScene.ts       วาด texture ทั้งหมดด้วยโค้ด / โหลด sprite จริงถ้าตั้งค่าไว้
    GameScene.ts       loop หลัก: ผู้เล่น ศัตรู กระสุน ของดรอป ดาเมจ
    HudScene.ts        HUD (EXP, เวลา, ช่องสกิล/ไอเทม, HP บอส)
  systems/             RunState (logic ล้วน), SkillSystem, Effects, DamageNumbers, Decor
  entities/            Enemy, Projectile, Pickup (ใช้ผ่าน pool)
  ui/                  UI ฝั่ง HTML/CSS
  core/                event bus, save, settings, เสียง, spatial grid
  i18n/                ข้อความไทย/อังกฤษ
docs/GAME_DESIGN.md    เอกสารออกแบบเกม + สิ่งที่ตัดสินใจแล้ว + สิ่งที่ยังต้องทำ
```

## เพิ่มเนื้อหา

- **สกิลใหม่** ที่ใช้ behaviour เดิม (bolt, fan, lance, boomerang, homing, chain, orbit, aura, nova, smite): เพิ่ม entry ใน `src/data/skills.ts` อย่างเดียว
- **ไอเทม/สูตรผสมใหม่**: เพิ่มใน `src/data/items.ts`
- **ศัตรูใหม่**: เพิ่มใน `src/data/enemies.ts` + วาด texture ใน `BootScene.ts` + ใส่ใน `waves.ts`
- **เปลี่ยน sprite**: แก้เลข frame ใน `src/data/art.ts` (ถ้าลบ entry ออก เกมจะกลับไปใช้ภาพที่วาดด้วยโค้ด)

## Deploy

`npm run build` แล้วอัปโหลดโฟลเดอร์ `dist/` (บีบเป็น zip) ขึ้น itch.io แบบ HTML game
— ตั้ง `base: './'` ไว้แล้ว จึงใช้ path แบบ relative ได้ทันที
