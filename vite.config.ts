import { defineConfig } from 'vite';

// base: './' ทำให้ไฟล์ build ใช้ path แบบ relative → อัปโหลดขึ้น itch.io ได้ทันที
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2000,
  },
  server: { host: true },
});
