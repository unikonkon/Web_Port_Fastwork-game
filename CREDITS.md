# เครดิตและสัญญาอนุญาต

บันทึกทุก asset ที่นำมาใช้ **ก่อน** commit ไฟล์นั้นเข้า repo

| Asset | แหล่งที่มา | สัญญาอนุญาต | ใช้ที่ |
|---|---|---|---|
| ฟอนต์ Kanit | https://fonts.google.com/specimen/Kanit | SIL Open Font License 1.1 | UI ทั้งหมด |
| Phaser 4 | https://phaser.io | MIT | game engine |
| Tiny Dungeon 1.0 โดย Kenney | https://kenney.nl/assets/tiny-dungeon (`public/assets/kenney_tiny-dungeon/`) | CC0 1.0 | ฮีโร่ ศัตรู บอส มีด/หอก/ขวาน หีบ ยา ของประดับฉาก (จับคู่ใน `src/data/art.ts`) |
| พื้น, เม็ด EXP, กระสุนเวท, แก่นวิญญาณ, ผู้คุมวิญญาณ, เอฟเฟกต์ | วาดด้วยโค้ดในโปรเจกต์นี้ (`src/scenes/BootScene.ts`) | ของโปรเจกต์ | ทั้งเกม |
| เสียงเอฟเฟกต์ | สังเคราะห์ด้วยโค้ด (`src/core/sfx.ts`) | ของโปรเจกต์ | ทั้งเกม |
| ไอคอนสกิล/ไอเทม/สัญลักษณ์ UI | วาดเป็นพิกเซล 16×16 ในโค้ด (`src/data/icons.ts`) + เฟรมจากชีต Kenney Tiny Dungeon | ของโปรเจกต์ / CC0 | ทุกหน้า UI และ HUD |

## ที่จะเพิ่มภายหลัง (ตามแผน)

| Asset | แหล่งที่มา | สัญญาอนุญาต | หมายเหตุ |
|---|---|---|---|
| Kenney Particle Pack / Audio (ถ้าต้องการ) | https://kenney.nl | CC0 | ไม่บังคับใส่เครดิต แต่ใส่ไว้เป็นมารยาท |
